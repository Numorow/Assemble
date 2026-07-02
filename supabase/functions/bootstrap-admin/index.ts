// Tombstone (2026-07-02): bootstrap is complete — a super_admin exists.
// The original endpoint (see index.ts.orig) created the first admin account
// with no JWT; leaving it live was residual risk if role_assignments were
// ever emptied. Restore from index.ts.orig only for a deliberate re-bootstrap.
Deno.serve(() =>
  new Response(
    JSON.stringify({ error: "bootstrap-admin has been retired." }),
    { status: 410, headers: { "Content-Type": "application/json" } },
  )
);
