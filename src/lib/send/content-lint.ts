/**
 * Content linting
 * ─────────────────────────────────────────────────────────────
 * Deliberately framed as "engineer out every known cause of
 * spam-foldering," never "guaranteed inbox" — see the JARA
 * blueprint's commercial framing on this exact point. Nothing here
 * can promise inbox placement; receiving servers make that call.
 * What this can do is catch the specific, well-documented signals
 * that push a legitimate email toward spam, before it's sent.
 *
 * Warnings are shown but don't block sending — a person should be
 * able to override a false positive. Blockers are reserved for the
 * handful of things severe enough that sending anyway is very
 * unlikely to be intentional.
 */

export type LintIssue = { message: string; severity: "warning" | "blocker" };

const SPAM_TRIGGER_PHRASES = [
  "act now",
  "risk-free",
  "100% free",
  "click here now",
  "guaranteed",
  "no obligation",
  "limited time only",
  "cash bonus",
  "winner",
  "congratulations you",
];

function isMostlyUppercase(text: string): boolean {
  const letters = text.replace(/[^a-zA-Z]/g, "");
  if (letters.length < 8) return false;
  const uppercase = letters.replace(/[^A-Z]/g, "");
  return uppercase.length / letters.length > 0.6;
}

export function lintSubjectLine(subject: string): LintIssue[] {
  const issues: LintIssue[] = [];
  const trimmed = subject.trim();

  if (!trimmed) {
    issues.push({ message: "The subject line is empty.", severity: "blocker" });
    return issues;
  }

  if (isMostlyUppercase(trimmed)) {
    issues.push({
      message: "The subject line is mostly capital letters — a strong spam signal to most inboxes.",
      severity: "warning",
    });
  }

  const exclamationCount = (trimmed.match(/!/g) ?? []).length;
  if (exclamationCount >= 3) {
    issues.push({
      message: `The subject line has ${exclamationCount} exclamation marks — consider trimming that back.`,
      severity: "warning",
    });
  }

  const lower = trimmed.toLowerCase();
  const matchedPhrases = SPAM_TRIGGER_PHRASES.filter((phrase) => lower.includes(phrase));
  if (matchedPhrases.length >= 2) {
    issues.push({
      message: `The subject line contains multiple spam-associated phrases (${matchedPhrases.join(", ")}) — this combination is likely to be filtered.`,
      severity: "blocker",
    });
  } else if (matchedPhrases.length === 1) {
    issues.push({
      message: `The subject line contains a spam-associated phrase ("${matchedPhrases[0]}") — worth rewording.`,
      severity: "warning",
    });
  }

  if (trimmed.length > 78) {
    issues.push({
      message: "The subject line is long enough that most inboxes will truncate it.",
      severity: "warning",
    });
  }

  return issues;
}

export function lintBodyContent(compiledHtml: string): LintIssue[] {
  const issues: LintIssue[] = [];

  const imageCount = (compiledHtml.match(/<img\b/gi) ?? []).length;
  const textOnly = compiledHtml.replace(/<[^>]*>/g, " ");
  const wordCount = textOnly.split(/\s+/).filter(Boolean).length;

  if (imageCount > 0 && wordCount < 40) {
    issues.push({
      message: "This email is mostly images with very little text — a common spam-filter signal.",
      severity: "warning",
    });
  }

  const imagesWithoutAlt = (compiledHtml.match(/<img\b(?![^>]*\balt=)[^>]*>/gi) ?? []).length;
  if (imagesWithoutAlt > 0) {
    issues.push({
      message: `${imagesWithoutAlt} image${imagesWithoutAlt === 1 ? "" : "s"} missing descriptive text — affects both accessibility and spam signals.`,
      severity: "warning",
    });
  }

  const hasUnsubscribeLink = /<a\b[^>]*href="[^"]*unsubscribe[^"]*"/i.test(compiledHtml);
  if (!hasUnsubscribeLink) {
    issues.push({
      message: "No unsubscribe link found — required for marketing email under Gmail/Yahoo bulk-sender rules.",
      severity: "blocker",
    });
  }

  return issues;
}

export function hasBlockers(issues: LintIssue[]): boolean {
  return issues.some((i) => i.severity === "blocker");
}
