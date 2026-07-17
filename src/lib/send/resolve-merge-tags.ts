/**
 * Merge tag resolution
 * ─────────────────────────────────────────────────────────────
 * Phase 3's renderer deliberately left contact merge tags
 * (`{{first_name}}`, `{{account_number}}`, etc.) untouched in
 * `Template.compiledHtml` — a template compiles once and serves
 * every recipient in a campaign, so per-recipient values can't
 * resolve until there's an actual recipient. This is that moment.
 *
 * Two responsibilities, kept separate on purpose:
 *   1. `checkUnresolvedTags` — a yes/no gate, run BEFORE attempting
 *      to send to a given contact. If it returns anything, that
 *      contact's send is blocked, full stop. This is the literal
 *      implementation of the blueprint's rule: "unresolved tag =
 *      send blocked — never let 'Dear {{first_name}}' reach a
 *      client." An empty value counts the same as a missing one —
 *      a blank first name is exactly as broken as the literal
 *      string "{{first_name}}" showing up in someone's inbox.
 *   2. `resolveMergeTagsInHtml` — the actual substitution, only
 *      ever called after step 1 has passed clean for that contact.
 *
 * Both are pure — no Prisma, no network — so they're unit-tested
 * directly against realistic and adversarial contact data.
 */

export type TagValueMap = Record<string, string>;

const MERGE_TAG_RE = /\{\{([a-zA-Z_][a-zA-Z0-9_]*)\}\}/g;

export function extractRequiredTags(compiledHtml: string): string[] {
  const found = new Set<string>();
  let match: RegExpExecArray | null;
  const re = new RegExp(MERGE_TAG_RE);
  while ((match = re.exec(compiledHtml)) !== null) {
    found.add(match[1]);
  }
  return Array.from(found).sort();
}

/** Contact shape kept minimal and Prisma-free deliberately, so this
 * whole file stays testable without a database. */
export interface ContactForMerge {
  firstName: string | null;
  lastName: string | null;
  email: string;
}

export function buildContactTagValues(
  contact: ContactForMerge,
  customFieldValues: { key: string; value: string }[]
): TagValueMap {
  const values: TagValueMap = {};

  if (contact.firstName) values.first_name = contact.firstName;
  if (contact.lastName) values.last_name = contact.lastName;
  values.email = contact.email;

  for (const { key, value } of customFieldValues) {
    if (value) values[key] = value;
  }

  return values;
}

/** Returns the list of required tags this contact has no value for.
 * Empty array means clear to send. */
export function checkUnresolvedTags(requiredTags: string[], tagValues: TagValueMap): string[] {
  return requiredTags.filter((tag) => !tagValues[tag] || tagValues[tag].trim() === "");
}

/** Only call once checkUnresolvedTags has returned an empty array
 * for this contact — this function does not itself guard against
 * missing values, by design, so the two responsibilities can't be
 * silently conflated by a future caller skipping the check. */
export function resolveMergeTagsInHtml(compiledHtml: string, tagValues: TagValueMap): string {
  return compiledHtml.replace(MERGE_TAG_RE, (fullMatch, tag: string) => {
    const value = tagValues[tag];
    return value !== undefined ? escapeHtml(value) : fullMatch;
  });
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
