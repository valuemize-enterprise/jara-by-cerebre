import dns from "dns";

/**
 * Deliberately conservative regex — not RFC 5322-complete (nothing
 * practical is), just enough to catch the obvious junk a pasted
 * spreadsheet column accumulates: missing @, stray spaces, no TLD.
 */
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isValidEmailFormat(email: string): boolean {
  return EMAIL_RE.test(email.trim());
}

export type MxCheckResult = "has_mx" | "no_mx" | "unknown";

/**
 * Resolves MX records for the email's domain. This is a hygiene
 * signal, not a hard gate — a domain can accept mail via an A
 * record with no MX (rare but valid), and DNS lookups can fail for
 * transient reasons that have nothing to do with the address being
 * bad. Treat "no_mx" as a warning surfaced to the importing admin,
 * never as an automatic rejection.
 *
 * Note for whoever runs this outside the build sandbox: DNS
 * resolution needs real network access, which this sandbox's egress
 * allowlist doesn't grant for arbitrary domains — this function is
 * type-checked and logically verified here, but hasn't been
 * exercised against a live domain in this environment. See
 * DECISIONS.md.
 */
export async function checkMxRecord(email: string, timeoutMs = 3000): Promise<MxCheckResult> {
  const domain = email.split("@")[1];
  if (!domain) return "unknown";

  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve("unknown"), timeoutMs);
    dns.resolveMx(domain, (err, addresses) => {
      clearTimeout(timer);
      if (err) {
        resolve("unknown");
        return;
      }
      resolve(addresses && addresses.length > 0 ? "has_mx" : "no_mx");
    });
  });
}
