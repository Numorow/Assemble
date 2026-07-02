import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Liveness probe — proves the Next.js server itself is up and responding.
 * No auth, no dependency calls (keep it instant for frequent external pings).
 * For a dependency check (Supabase reachability), see /api/health/deep.
 */
export function GET() {
  return NextResponse.json(
    { status: "ok", timestamp: new Date().toISOString() },
    { headers: { "Cache-Control": "no-store" } },
  );
}
