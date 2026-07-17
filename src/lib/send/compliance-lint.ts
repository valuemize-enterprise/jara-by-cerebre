/**
 * Compliance content check
 * ─────────────────────────────────────────────────────────────
 * The v3 blueprint's "tone & compliance assistant" idea, scoped
 * deliberately as a pattern-based check rather than another live AI
 * call: this is fast, deterministic, testable without an API key,
 * and catches the exact category of problem the blueprint named by
 * example — a financial institution promising "guaranteed returns"
 * is a real regulatory red flag (SEC Nigeria / CBN), not a
 * stylistic nitpick. A full AI-reviewed version that catches subtler
 * overpromising is a reasonable future upgrade; this catches the
 * unambiguous cases outright, every time, with no external call.
 *
 * Gated behind the licence tier's `complianceAssistant` feature flag
 * (Professional and above) — see send-campaign.ts for where that's
 * checked before this runs.
 */

export type ComplianceIssue = { message: string; phrase: string };

const RISK_PHRASES = [
  "guaranteed return", // also matches "guaranteed returns" as a substring — no separate plural entry needed
  "guaranteed profit", // also matches "guaranteed profits"
  "risk-free investment",
  "risk free investment",
  "no risk",
  "zero risk",
  "assured return", // also matches "assured returns"
  "assured profit",
  "cannot lose",
  "can't lose",
  "certain profit",
  "100% safe investment",
];

export function checkComplianceIssues(text: string): ComplianceIssue[] {
  const lower = text.toLowerCase();
  const issues: ComplianceIssue[] = [];

  for (const phrase of RISK_PHRASES) {
    if (lower.includes(phrase)) {
      issues.push({
        phrase,
        message: `"${phrase}" is a regulatory red flag for a financial institution — investment returns can't be promised as guaranteed or risk-free. Reword before sending.`,
      });
    }
  }

  return issues;
}
