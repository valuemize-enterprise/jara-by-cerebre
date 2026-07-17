import type { LicenceStatus } from "@prisma/client";

/**
 * Licence
 * ─────────────────────────────────────────────────────────────
 * This is the entire self-sufficiency model in one file: a signed
 * annual code determines whether the workspace can send and
 * generate, computed fresh on every check — never cached in a way
 * that could drift from `expiresAt`.
 *
 * A naming note, because it matters: the blueprint's user-facing
 * language calls the post-expiry state "grace mode" (data stays
 * readable, sending + AI lock). The schema separately has a
 * `LicenceStatus.GRACE` enum value. These are NOT the same thing —
 * GRACE in the database is an optional short administrative
 * extension Cerebre can grant manually (e.g. "payment is
 * processing, give them five more days at full access") and is
 * functionally identical to ACTIVE. The user-facing "restricted"
 * behaviour described in the blueprint is what happens once
 * `expiresAt` has actually passed with no such extension — we call
 * that band RESTRICTED here to keep the two concepts from being
 * confused in code. See DECISIONS.md.
 */

export type LicenceBand =
  | "ACTIVE"
  | "RENEWAL_90"
  | "RENEWAL_30"
  | "RENEWAL_7"
  | "RESTRICTED";

export interface LicenceState {
  band: LicenceBand;
  daysRemaining: number; // negative once past expiry
  isRestricted: boolean; // true = sending + AI generation blocked
  showRenewalBanner: boolean;
}

export function getLicenceState(expiresAt: Date, status: LicenceStatus): LicenceState {
  const msPerDay = 1000 * 60 * 60 * 24;
  const daysRemaining = Math.ceil((expiresAt.getTime() - Date.now()) / msPerDay);

  // REVOKED always wins. GRACE is a manual Cerebre override and
  // always behaves as fully active, regardless of the date math —
  // it exists specifically to bypass expiresAt during a renewal in
  // progress. Anything else that isn't ACTIVE is restricted. An
  // ACTIVE licence whose expiresAt has already passed (a scheduled
  // job hasn't flipped the status yet) is treated as restricted too
  // — the date is the source of truth, the status is a cache of it.
  if (status === "REVOKED") {
    return { band: "RESTRICTED", daysRemaining, isRestricted: true, showRenewalBanner: true };
  }
  if (status === "GRACE") {
    return { band: "ACTIVE", daysRemaining, isRestricted: false, showRenewalBanner: false };
  }
  if (status !== "ACTIVE" || daysRemaining < 0) {
    return { band: "RESTRICTED", daysRemaining, isRestricted: true, showRenewalBanner: true };
  }

  if (daysRemaining <= 7) {
    return { band: "RENEWAL_7", daysRemaining, isRestricted: false, showRenewalBanner: true };
  }
  if (daysRemaining <= 30) {
    return { band: "RENEWAL_30", daysRemaining, isRestricted: false, showRenewalBanner: true };
  }
  if (daysRemaining <= 90) {
    return { band: "RENEWAL_90", daysRemaining, isRestricted: false, showRenewalBanner: true };
  }
  return { band: "ACTIVE", daysRemaining, isRestricted: false, showRenewalBanner: false };
}

/**
 * Call this at the top of any send or AI-generation route/action
 * once those exist (Phase 5, Phase 6). Not wired to a real route
 * yet in Phase 1 — this is the primitive those phases build on.
 */
export function assertLicenceAllows(state: LicenceState): void {
  if (state.isRestricted) {
    throw new LicenceRestrictedError();
  }
}

export class LicenceRestrictedError extends Error {
  constructor() {
    super(
      "This workspace's licence has expired. Data remains fully accessible, but sending and AI generation are locked until renewal."
    );
    this.name = "LicenceRestrictedError";
  }
}
