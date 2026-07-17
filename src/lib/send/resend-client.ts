import { Resend } from "resend";

export class SendingNotConfiguredError extends Error {
  constructor() {
    super("Sending isn't configured yet — RESEND_API_KEY is missing from the environment.");
    this.name = "SendingNotConfiguredError";
  }
}

let cachedClient: Resend | null = null;

export function getResendClient(): Resend {
  if (cachedClient) return cachedClient;

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    throw new SendingNotConfiguredError();
  }

  cachedClient = new Resend(apiKey);
  return cachedClient;
}

/** The verified sending address — see DECISIONS.md on why this is a
 * dedicated subdomain, not the workspace's main corporate domain. */
export function getSendFromAddress(): string {
  return process.env.SEND_FROM_ADDRESS || "JARA <notifications@updates.example.com>";
}
