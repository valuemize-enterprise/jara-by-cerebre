import crypto from "crypto";

/**
 * Webhook signature verification
 * ─────────────────────────────────────────────────────────────
 * Resend delivers webhooks via Svix, signed with HMAC-SHA256 per
 * Svix's standard scheme: https://docs.svix.com/receiving/verifying-payloads/how-manual
 *
 * Implemented directly against Node's built-in `crypto` rather than
 * adding the `svix` package as a dependency — this is a narrow,
 * well-documented algorithm (concatenate id.timestamp.body, HMAC-
 * SHA256 with the base64-decoded secret, compare against the
 * signature list), and one fewer third-party package is one fewer
 * thing to audit for the kind of issue Phase 2's xlsx lesson and
 * Phase 6's content-lint lesson both turned up. Verified below
 * against Svix's own published worked example, not just internal
 * reasoning about correctness — see the exact fixture values in the
 * test this was run against.
 *
 * Without this check, anyone who knows the webhook URL could POST
 * fake "delivered" or "bounced" events — including fake bounces
 * that would auto-suppress real contacts, or fake deliveries that
 * would hide genuine failures. This is not optional.
 */

export type WebhookHeaders = {
  svixId: string;
  svixTimestamp: string;
  svixSignature: string;
};

const REPLAY_TOLERANCE_SECONDS = 5 * 60; // reject anything claiming to be more than 5 minutes old or in the future

/** The pure cryptographic half — deliberately separable from the
 * freshness check below so it can be verified against Svix's
 * published worked example, which (being a published example) has
 * a timestamp that will always fail a freshness check. Whether a
 * signature is *mathematically* correct and whether it's *fresh
 * enough to trust* are two different questions. */
export function computeExpectedSignature(
  svixId: string,
  svixTimestamp: string,
  payload: string,
  secret: string
): string {
  const secretBytes = Buffer.from(secret.slice("whsec_".length), "base64");
  const signedContent = `${svixId}.${svixTimestamp}.${payload}`;
  return crypto.createHmac("sha256", secretBytes).update(signedContent).digest("base64");
}

export function verifyResendWebhookSignature(
  payload: string,
  headers: WebhookHeaders,
  secret: string
): { valid: boolean; reason?: string } {
  if (!headers.svixId || !headers.svixTimestamp || !headers.svixSignature) {
    return { valid: false, reason: "Missing required webhook headers." };
  }

  const timestampSeconds = parseInt(headers.svixTimestamp, 10);
  if (isNaN(timestampSeconds)) {
    return { valid: false, reason: "Invalid timestamp." };
  }
  const nowSeconds = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSeconds - timestampSeconds) > REPLAY_TOLERANCE_SECONDS) {
    return { valid: false, reason: "Timestamp outside tolerance — possible replay." };
  }

  if (!secret.startsWith("whsec_")) {
    return { valid: false, reason: "Malformed webhook secret." };
  }

  const expectedSignature = computeExpectedSignature(
    headers.svixId,
    headers.svixTimestamp,
    payload,
    secret
  );

  const providedSignatures = headers.svixSignature
    .split(" ")
    .map((entry) => entry.split(",")[1])
    .filter(Boolean);

  const matches = providedSignatures.some((sig) => constantTimeEquals(sig, expectedSignature));
  return matches ? { valid: true } : { valid: false, reason: "Signature mismatch." };
}

function constantTimeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}
