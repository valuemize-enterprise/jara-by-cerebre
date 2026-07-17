import crypto from "crypto";
import { encodePayload, type LicencePayload } from "./format";

export class LicenceSigningNotConfiguredError extends Error {
  constructor() {
    super(
      "Licence issuance isn't available in this deployment — LICENCE_SIGNING_PRIVATE_KEY is missing. This is expected for a normal client deployment; only Cerebre's own issuance environment should have this key."
    );
    this.name = "LicenceSigningNotConfiguredError";
  }
}

function loadPrivateKey(): crypto.KeyObject {
  const pem = process.env.LICENCE_SIGNING_PRIVATE_KEY;
  if (!pem) throw new LicenceSigningNotConfiguredError();
  // Env vars can't hold real newlines cleanly — PEM is stored with
  // literal "\n" sequences and unescaped here, a standard pattern
  // for keeping PEM material in a single env var line.
  // Handle both literal \n (two chars) and real newlines.
  const clean = pem.replace(/\\n/g, "\n").replace(/\r\n/g, "\n");
  return crypto.createPrivateKey(clean);
}

/** Produces a real, cryptographically signed licence code —
 * `base64url(payload).base64url(signature)`. Ed25519's `sign()` in
 * Node takes a null algorithm parameter deliberately; the hash is
 * built into the Ed25519 signing process itself, unlike RSA/ECDSA
 * where you'd specify one separately. */
export function generateLicenceCode(payload: LicencePayload): string {
  const privateKey = loadPrivateKey();
  const payloadBuffer = encodePayload(payload);
  const signature = crypto.sign(null, payloadBuffer, privateKey);

  return `${payloadBuffer.toString("base64url")}.${signature.toString("base64url")}`;
}
