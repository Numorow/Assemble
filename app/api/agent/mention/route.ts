import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/auth";
import { getRoom, listMessages } from "@/lib/queries/chat";
import { getEvent } from "@/lib/queries/events";
import {
  buildScopedSystemPrompt,
  buildContextBlock,
} from "@/lib/agent/system-prompt";
import { SCOPED_TOOL_DEFS } from "@/lib/agent/tools/defs";
import { runAgentLoop } from "@/lib/agent/run";
import { awstDayKey, formatAwstDate } from "@/lib/time/awst";

// NOTE: /api/* is NOT middleware-gated. Any signed-in room member may trigger
// this, so every check happens here with the CALLER's RLS client — the model
// only ever sees data that caller could already read, and the reply is
// written by the post_agent_message RPC (which re-checks membership itself).
export const runtime = "nodejs";
export const maxDuration = 300;

const MENTION = /@kyro(n)?\b/i;
const FRESH_WINDOW_MS = 2 * 60 * 1000;
/** Instance-local debounce; good enough to stop double-fires per room. */
const lastRunByRoom = new Map<string, number>();
const DEBOUNCE_MS = 10_000;

function silent(): Response {
  // Deliberately unrevealing — probing this route tells you nothing.
  return Response.json({ ok: false });
}

export async function POST(req: Request): Promise<Response> {
  const user = await getSessionUser();
  if (!user) return silent();

  let roomId: string;
  try {
    const body = (await req.json()) as { roomId?: string };
    if (!body.roomId || typeof body.roomId !== "string") return silent();
    roomId = body.roomId;
  } catch {
    return silent();
  }

  const supabase = await createClient();

  // Global kill-switch + bot membership (SECURITY DEFINER accessors).
  const [{ data: enabled }, { data: botInRoom }, { data: botId }] =
    await Promise.all([
      supabase.rpc("agent_is_enabled"),
      supabase.rpc("agent_is_room_member", { p_room_id: roomId }),
      supabase.rpc("agent_profile_id"),
    ]);
  if (enabled !== true || botInRoom !== true || !botId) return silent();

  // Caller must be able to read the room (RLS returns null otherwise).
  const room = await getRoom(roomId);
  if (!room || room.is_archived) return silent();

  // There must be a fresh, human @kyro mention.
  const recent = await listMessages(roomId, 30);
  const trigger = [...recent]
    .reverse()
    .find(
      (m) =>
        m.sender_id !== botId &&
        m.body &&
        MENTION.test(m.body) &&
        Date.now() - new Date(m.created_at).getTime() < FRESH_WINDOW_MS,
    );
  if (!trigger) return silent();

  const last = lastRunByRoom.get(roomId) ?? 0;
  if (Date.now() - last < DEBOUNCE_MS) return silent();
  lastRunByRoom.set(roomId, Date.now());

  // Scoped context: the room's event (if any) + a short transcript.
  const event = room.event_id ? await getEvent(room.event_id) : null;
  const transcript = recent
    .map((m) => {
      const name =
        m.sender_id === botId
          ? "Kyro"
          : (m.sender?.preferred_name ?? m.sender?.full_name ?? "Someone");
      return `${name}: ${(m.body ?? "").slice(0, 500)}`;
    })
    .join("\n");

  const nowIso = new Date().toISOString();
  const context = buildContextBlock({
    todayLine: `${formatAwstDate(nowIso)} ${awstDayKey(nowIso).slice(0, 4)} (${awstDayKey(nowIso)}, AWST)`,
    extra: event ? `This room's event id: ${event.id}` : undefined,
  });

  try {
    const produced: never[] = [];
    const { finalText } = await runAgentLoop({
      system: buildScopedSystemPrompt(room.name, event?.name ?? null),
      tools: SCOPED_TOOL_DEFS,
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `<chat_transcript room="${room.name}">\n${transcript}\n</chat_transcript>\n\nThe latest message mentioning you (reply to this): "${trigger.body}"`,
            },
            { type: "text", text: context },
          ],
        },
      ],
      ctx: {
        user,
        scope: { kind: "room", roomId, eventId: room.event_id },
      },
      emit: () => {},
      outMessages: produced,
      maxIterations: 6,
    });

    const reply = finalText.trim();
    if (!reply) return silent();
    // The posting secret proves this is the app server — room members can't
    // call the RPC directly to put words in Kyro's mouth.
    const { error } = await supabase.rpc("post_agent_message", {
      p_room_id: roomId,
      p_body: reply.slice(0, 4000),
      p_secret: process.env.AGENT_POST_SECRET ?? "",
    });
    if (error) {
      console.error("post_agent_message failed:", error.message);
      return silent();
    }
  } catch (e) {
    console.error("agent mention run failed:", e);
    return silent();
  }

  return Response.json({ ok: true });
}
