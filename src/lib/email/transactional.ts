import { getResendClient, getSendFromAddress, SendingNotConfiguredError } from "@/lib/send/resend-client";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Transactional (not marketing) email — invites, welcomes, licence
 * notices. Deliberately separate from src/lib/send/send-campaign.ts,
 * which is for contact-facing marketing sends and carries real
 * deliverability machinery (warm-up caps, content linting,
 * unsubscribe links) that doesn't apply here: these go to staff
 * JARA itself just created an account for, not to a purchased or
 * imported contact list.
 *
 * Failures are swallowed by design at the call site, not here —
 * see onboarding/actions.ts and settings/users/actions.ts. A user
 * account should still get created even if the welcome email
 * happens to fail to send; the account, not the email, is the
 * thing that actually matters.
 */

function wrapEmailHtml(bodyHtml: string): string {
  return `<!DOCTYPE html>
<html><body style="margin:0;padding:0;background:#F4F4F4;font-family:Arial,Helvetica,sans-serif;">
<table width="100%" bgcolor="#F4F4F4" cellpadding="0" cellspacing="0"><tr><td>
<table width="480" align="center" bgcolor="#ffffff" cellpadding="0" cellspacing="0" style="margin:40px auto;border-radius:12px;overflow:hidden;">
<tr><td style="background:#000000;padding:20px 30px;">
<span style="color:#fa9d1e;font-weight:700;font-size:14px;">JARA by Cerebre</span>
</td></tr>
<tr><td style="padding:30px;font-size:14px;line-height:1.6;color:#1a1a1a;">
${bodyHtml}
</td></tr>
</table>
</td></tr></table>
</body></html>`;
}

export async function sendInviteEmail(params: {
  to: string;
  recipientName: string;
  workspaceName: string;
  tempPassword: string;
  invitedByName: string;
}): Promise<{ ok: boolean; error?: string }> {
  const appUrl = process.env.AUTH_URL || "http://localhost:3000";
  const safeRecipient = escapeHtml(params.recipientName);
  const safeInviter = escapeHtml(params.invitedByName);
  const safeWorkspace = escapeHtml(params.workspaceName);
  const body = `
    <p>Hi ${safeRecipient},</p>
    <p>${safeInviter} has added you to <strong>${safeWorkspace}</strong> on JARA.</p>
    <p style="background:#F4F4F4;border-radius:8px;padding:14px 18px;">
      <strong>Email:</strong> ${escapeHtml(params.to)}<br/>
      <strong>Temporary password:</strong> <code>${escapeHtml(params.tempPassword)}</code>
    </p>
    <p>Sign in at <a href="${appUrl}/login">${appUrl.replace(/^https?:\/\//, "")}/login</a> — you'll be asked to keep or change this password on first login.</p>
  `;

  try {
    const client = getResendClient();
    const result = await client.emails.send({
      from: getSendFromAddress(),
      to: params.to,
      subject: `You've been added to ${safeWorkspace} on JARA`,
      html: wrapEmailHtml(body),
    });
    if (result.error) return { ok: false, error: result.error.message };
    return { ok: true };
  } catch (err) {
    if (err instanceof SendingNotConfiguredError) return { ok: false, error: err.message };
    return { ok: false, error: "Something went wrong sending the invite email." };
  }
}

export async function sendWorkspaceWelcomeEmail(params: {
  to: string;
  recipientName: string;
  workspaceName: string;
  tempPassword: string;
}): Promise<{ ok: boolean; error?: string }> {
  const appUrl = process.env.AUTH_URL || "http://localhost:3000";
  const safeRecipient = escapeHtml(params.recipientName);
  const safeWorkspace = escapeHtml(params.workspaceName);
  const body = `
    <p>Hi ${safeRecipient},</p>
    <p>Your workspace <strong>${safeWorkspace}</strong> is ready on JARA. You're the first Admin —
    sign in and you'll be guided through setting up your brand, sending domain, and team.</p>
    <p style="background:#F4F4F4;border-radius:8px;padding:14px 18px;">
      <strong>Email:</strong> ${escapeHtml(params.to)}<br/>
      <strong>Temporary password:</strong> <code>${escapeHtml(params.tempPassword)}</code>
    </p>
    <p>Sign in at <a href="${appUrl}/login">${appUrl.replace(/^https?:\/\//, "")}/login</a> to get started.</p>
  `;

  try {
    const client = getResendClient();
    const result = await client.emails.send({
      from: getSendFromAddress(),
      to: params.to,
      subject: `Welcome to JARA — ${safeWorkspace} is ready`,
      html: wrapEmailHtml(body),
    });
    if (result.error) return { ok: false, error: result.error.message };
    return { ok: true };
  } catch (err) {
    if (err instanceof SendingNotConfiguredError) return { ok: false, error: err.message };
    return { ok: false, error: "Something went wrong sending the welcome email." };
  }
}
