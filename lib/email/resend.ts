import "server-only";

const RESEND_ENDPOINT = "https://api.resend.com/emails";
// kyronassemble.app is the app's primary domain — it must be verified in
// Resend for sends to go through. Override per-environment with RESEND_FROM.
const DEFAULT_FROM = "Assemble <team@kyronassemble.app>";

export type SendResult = { ok: boolean; error?: string };

/** Send a single transactional email via Resend. Server-only; reads RESEND_API_KEY / RESEND_FROM from env. */
export async function sendEmail(input: {
  to: string;
  subject: string;
  text: string;
  html?: string;
}): Promise<SendResult> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM || DEFAULT_FROM;
  if (!apiKey)
    return { ok: false, error: "Email isn't configured (RESEND_API_KEY missing)" };

  try {
    const res = await fetch(RESEND_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [input.to],
        subject: input.subject,
        text: input.text,
        ...(input.html ? { html: input.html } : {}),
      }),
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { message?: string };
      return { ok: false, error: body.message || `Resend error ${res.status}` };
    }
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Email send failed" };
  }
}

export function isEmailConfigured(): boolean {
  return !!process.env.RESEND_API_KEY;
}
