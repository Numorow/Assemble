import "server-only";
import type Anthropic from "@anthropic-ai/sdk";
import { createClient } from "@/lib/supabase/server";

export type AttachmentRef = {
  /** Storage path inside the agent-attachments bucket: {uid}/{conversationId}/{file}. */
  path: string;
  name: string;
  mediaType: string;
};

export const MAX_ATTACHMENTS = 3;
/** Total binary budget across one turn's attachments (base64 grows ~4/3). */
const MAX_TOTAL_BYTES = 8 * 1024 * 1024;

const IMAGE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
]);

/**
 * Downloads uploaded files from the agent-attachments bucket (the caller's
 * RLS limits access to their own {uid}/ folder; the prefix check here is
 * defense in depth) and converts them to Anthropic content blocks:
 * PDFs → document blocks, images → image blocks, anything text-ish →
 * fenced text blocks. Document/image blocks go BEFORE the prompt text.
 */
export async function loadAttachmentBlocks(
  userId: string,
  refs: AttachmentRef[],
): Promise<Anthropic.ContentBlockParam[]> {
  if (!refs.length) return [];
  if (refs.length > MAX_ATTACHMENTS) {
    throw new Error(`Too many attachments (max ${MAX_ATTACHMENTS})`);
  }
  const supabase = await createClient();
  const blocks: Anthropic.ContentBlockParam[] = [];
  let totalBytes = 0;

  for (const ref of refs) {
    if (!ref.path.startsWith(`${userId}/`)) {
      throw new Error("Attachment path doesn't belong to you");
    }
    const { data, error } = await supabase.storage
      .from("agent-attachments")
      .download(ref.path);
    if (error || !data) {
      throw new Error(`Couldn't read attachment "${ref.name}"`);
    }
    const buf = Buffer.from(await data.arrayBuffer());
    totalBytes += buf.byteLength;
    if (totalBytes > MAX_TOTAL_BYTES) {
      throw new Error("Attachments too large (8 MB total limit)");
    }

    if (ref.mediaType === "application/pdf") {
      blocks.push({
        type: "document",
        source: {
          type: "base64",
          media_type: "application/pdf",
          data: buf.toString("base64"),
        },
      });
    } else if (IMAGE_TYPES.has(ref.mediaType)) {
      blocks.push({
        type: "image",
        source: {
          type: "base64",
          media_type: ref.mediaType as
            | "image/png"
            | "image/jpeg"
            | "image/webp"
            | "image/gif",
          data: buf.toString("base64"),
        },
      });
    } else {
      // .eml / .txt / unknown-but-textual — inline as a labelled text block.
      const text = buf.toString("utf8");
      blocks.push({
        type: "text",
        text: `<attached_file name="${ref.name}">\n${text.slice(0, 200_000)}\n</attached_file>`,
      });
    }
  }
  return blocks;
}
