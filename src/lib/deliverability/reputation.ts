/**
 * Reputation proxy
 * ─────────────────────────────────────────────────────────────
 * This is NOT a real sender-reputation score from Google Postmaster
 * Tools, Microsoft SNDS, or any inbox provider — JARA has no
 * integration with those services, and pretending to show one would
 * be exactly the "guaranteed inbox" overclaiming the v3 blueprint's
 * commercial framing explicitly warns against. What this actually
 * is: a directionally-useful number computed from JARA's own
 * bounce and complaint data, the two signals every inbox provider's
 * real reputation systems weigh most heavily. High confidence this
 * trends the right direction; zero claim that it equals what Gmail
 * or Outlook actually think of the domain.
 *
 * Pure function, deliberately — takes counts, not a database
 * connection, so it's testable without a live DeliverabilityCheck
 * row or any network access.
 */

export type ReputationInputs = {
  sentCount: number;
  bouncedCount: number;
  complainedCount: number;
};

/** 0-100. 100 = no bounces or complaints observed. Complaints weigh
 * far more heavily than bounces — a single spam complaint is a much
 * stronger negative signal to real inbox providers than a bounce. */
export function computeReputationProxy({ sentCount, bouncedCount, complainedCount }: ReputationInputs): number {
  if (sentCount === 0) return 100; // nothing sent yet — nothing to penalize

  const bounceRate = bouncedCount / sentCount;
  const complaintRate = complainedCount / sentCount;

  const score = 100 - bounceRate * 100 * 2 - complaintRate * 100 * 15;
  return Math.max(0, Math.min(100, Math.round(score)));
}

export function reputationLabel(score: number): "Excellent" | "Good" | "Fair" | "Needs attention" {
  if (score >= 95) return "Excellent";
  if (score >= 85) return "Good";
  if (score >= 70) return "Fair";
  return "Needs attention";
}
