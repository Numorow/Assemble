import "server-only";

/**
 * Branded Assemble invite email. Table-based layout with inline styles for
 * email-client compatibility; the white A-mark sits on a dark header block
 * (it's a white PNG, invisible on light backgrounds).
 */
export function buildInviteEmail(input: {
  firstName: string;
  link: string;
}): { subject: string; text: string; html: string } {
  const { firstName, link } = input;
  const subject = "You've been invited to Assemble";

  const text = [
    `Hi ${firstName},`,
    "",
    "You've been invited to join the Kyron Events crew on Assemble — the",
    "platform we use for rosters, timesheets and crew chat.",
    "",
    "Accept your invitation and set up your account here:",
    link,
    "",
    "This link is single-use and expires soon. If you weren't expecting this",
    "invitation, you can safely ignore this email.",
    "",
    "— Kyron Events · Assemble · kyronassemble.app",
  ].join("\n");

  const html = `<div style="background:#f4f4f5;padding:32px 16px;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;margin:0 auto">
    <tr>
      <td style="background:#171513;border-radius:12px 12px 0 0;padding:28px;text-align:center">
        <img src="https://kyronassemble.app/assemble-mark.png" width="56" height="56" alt="" style="display:block;margin:0 auto 10px;border:0">
        <div style="color:#ffffff;font-size:16px;font-weight:700;letter-spacing:8px;padding-left:8px">ASSEMBLE</div>
      </td>
    </tr>
    <tr>
      <td style="background:#ffffff;border-radius:0 0 12px 12px;padding:32px 28px">
        <h1 style="margin:0 0 16px;font-size:20px;line-height:1.3;color:#18181b">You're invited to join the crew</h1>
        <p style="margin:0 0 8px;font-size:14px;line-height:1.6;color:#3f3f46">Hi ${escapeHtml(firstName)},</p>
        <p style="margin:0 0 8px;font-size:14px;line-height:1.6;color:#3f3f46">
          You've been invited to join the Kyron Events crew on <strong>Assemble</strong> —
          the platform we use for rosters, timesheets and crew chat.
        </p>
        <table role="presentation" cellpadding="0" cellspacing="0" style="margin:28px auto">
          <tr>
            <td style="border-radius:8px;background:#eab308">
              <a href="${link}" style="display:inline-block;padding:13px 30px;font-size:14px;font-weight:600;color:#1c1917;text-decoration:none">Accept invitation</a>
            </td>
          </tr>
        </table>
        <p style="margin:0 0 8px;font-size:12px;line-height:1.6;color:#71717a">
          If the button doesn't work, copy and paste this link into your browser:<br>
          <a href="${link}" style="color:#71717a;word-break:break-all">${link}</a>
        </p>
        <p style="margin:0;font-size:12px;line-height:1.6;color:#71717a">
          This link is single-use and expires soon.
        </p>
        <hr style="border:none;border-top:1px solid #e4e4e7;margin:24px 0">
        <p style="margin:0;font-size:12px;line-height:1.6;color:#a1a1aa">
          Sent by Kyron Events via Assemble ·
          <a href="https://kyronassemble.app" style="color:#a1a1aa">kyronassemble.app</a><br>
          If you weren't expecting this invitation, you can safely ignore this email.
        </p>
      </td>
    </tr>
  </table>
</div>`;

  return { subject, text, html };
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
