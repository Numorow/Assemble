import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const TIMEOUT_MS = 5000;

async function checkSupabase(): Promise<boolean> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const apikey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !apikey) return false;
  try {
    // Supabase's gateway requires an apikey header on every route it fronts,
    // including /health — the anon key is public, so this is safe to send.
    const res = await fetch(`${url}/auth/v1/health`, {
      headers: { apikey },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Readiness probe — confirms Supabase is reachable, for a monitor that wants
 * more than "the Next.js process is alive" (see /api/health for that).
 * No auth; reports pass/fail only, never response bodies from the dependency.
 */
export async function GET() {
  const supabaseOk = await checkSupabase();
  const status = supabaseOk ? "ok" : "degraded";

  return NextResponse.json(
    { status, checks: { supabase: supabaseOk ? "ok" : "error" }, timestamp: new Date().toISOString() },
    { status: supabaseOk ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
