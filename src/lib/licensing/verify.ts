import crypto from "crypto";
import { decodePayload, splitCode, type LicencePayload } from "./format";

export type VerifyResult =
  | { valid: true; payload: LicencePayload }
  | { valid: false; reason: string };

function loadPublicKey(): crypto.KeyObject | null {
  const pem = process.env.LICENCE_PUBLIC_KEY;
  if (!pem) return null;
  return crypto.createPublicKey(pem.replace(/\\n/g, "\n").replace(/\r\n/g, "\n"));
}

/**
 * Verifies a licence code entirely offline — no database, no
 * network call, just the public key already baked into this
 * deployment's environment. This is deliberate: it's what lets a
 * genuinely self-hosted instance validate a renewal without ever
 * phoning home, per the v3 blueprint's design. What this function
 * does NOT check is whether the code has expired, been superseded,
 * or matches the tier currently in the database — it only proves
 * "Cerebre really did sign this exact payload." Expiry banding is
 * `getLicenceState()`'s job (Phase 1), applied after activation.
 */
export function verifyLicenceCode(code: string): VerifyResult {
  const publicKey = loadPublicKey();
  if (!publicKey) {
    return { valid: false, reason: "This deployment has no licence public key configured." };
  }

  const split = splitCode(code);
  if (!split) {
    return { valid: false, reason: "That doesn't look like a valid licence code." };
  }

  let payloadBuffer: Buffer;
  let signatureBuffer: Buffer;
  try {
    payloadBuffer = Buffer.from(split.payloadB64, "base64url");
    signatureBuffer = Buffer.from(split.signatureB64, "base64url");
  } catch {
    return { valid: false, reason: "The licence code is malformed." };
  }

  let signatureValid: boolean;
  try {
    signatureValid = crypto.verify(null, payloadBuffer, publicKey, signatureBuffer);
  } catch {
    return { valid: false, reason: "The licence code signature could not be verified." };
  }

  if (!signatureValid) {
    return { valid: false, reason: "This licence code's signature doesn't match — it may have been altered or wasn't issued by Cerebre." };
  }

  const payload = decodePayload(payloadBuffer);
  if (!payload) {
    return { valid: false, reason: "The licence code's contents are malformed." };
  }

  return { valid: true, payload };
}
