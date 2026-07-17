/**
 * Licence code format
 * ─────────────────────────────────────────────────────────────
 * A licence code is `base64url(payload_json).base64url(signature)`
 * — a compact, pasteable string, structurally similar to a JWT
 * (same idea: a signed, self-describing token) but hand-rolled with
 * Ed25519 rather than pulling in a JWT library for a format this
 * narrow. Verification needs only the public key and never touches
 * the network — this is what makes it work identically whether
 * JARA is Cerebre-hosted or genuinely self-hosted by a client, per
 * the v3 blueprint's licensing design.
 */

export type LicencePayload = {
  workspaceId: string;
  tierName: string;
  expiresAt: string; // ISO 8601
  issuedAt: string; // ISO 8601
};

export function encodePayload(payload: LicencePayload): Buffer {
  return Buffer.from(JSON.stringify(payload), "utf-8");
}

export function decodePayload(buffer: Buffer): LicencePayload | null {
  try {
    const parsed = JSON.parse(buffer.toString("utf-8"));
    if (
      typeof parsed?.workspaceId === "string" &&
      typeof parsed?.tierName === "string" &&
      typeof parsed?.expiresAt === "string" &&
      typeof parsed?.issuedAt === "string"
    ) {
      return parsed as LicencePayload;
    }
    return null;
  } catch {
    return null;
  }
}

export function splitCode(code: string): { payloadB64: string; signatureB64: string } | null {
  const parts = code.trim().split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
  return { payloadB64: parts[0], signatureB64: parts[1] };
}
