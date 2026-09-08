/**
 * Email abstraction. Swap providers by changing env vars only — callers
 * never talk to a specific provider's SDK/API directly.
 *
 * Local development: if EMAIL_PROVIDER is unset (or "console"), emails are
 * printed to the server console instead of sent. This is the documented
 * safe way to obtain a password-reset link while developing — start the
 * dev server, request a reset, and copy the link from the terminal.
 *
 * Production: EMAIL_PROVIDER must be set to a real provider ("resend" is
 * the only one implemented). Sending never silently "succeeds" without
 * actually dispatching the email — a misconfigured production environment
 * throws instead of pretending delivery worked.
 */

export interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
  text: string;
}

async function sendViaResend(input: SendEmailInput): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) {
    throw new Error(
      "EMAIL_PROVIDER=resend requires RESEND_API_KEY and EMAIL_FROM to be set."
    );
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: input.to,
      subject: input.subject,
      html: input.html,
      text: input.text,
    }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Failed to send email via Resend (${res.status}): ${body}`);
  }
}

function logToConsole(input: SendEmailInput): void {
  console.log(
    [
      "",
      "📧  [DEV EMAIL — not actually sent]",
      `    To:      ${input.to}`,
      `    Subject: ${input.subject}`,
      "    ────────────────────────────────────────────────────────",
      input.text,
      "    ────────────────────────────────────────────────────────",
      "",
    ].join("\n")
  );
}

export async function sendEmail(input: SendEmailInput): Promise<void> {
  const provider = process.env.EMAIL_PROVIDER ?? "console";

  if (provider === "console") {
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "EMAIL_PROVIDER=console is not allowed in production — configure a real provider (e.g. EMAIL_PROVIDER=resend)."
      );
    }
    logToConsole(input);
    return;
  }

  if (provider === "resend") {
    await sendViaResend(input);
    return;
  }

  throw new Error(`Unknown EMAIL_PROVIDER: "${provider}"`);
}
