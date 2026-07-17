import dns from "dns";
import type { DnsCheckStatus } from "@prisma/client";

/**
 * Real DNS TXT record lookups for the three authentication records
 * a sending domain needs. Same honest caveat as Phase 2's MX check:
 * this sandbox's network egress is restricted to a fixed allowlist
 * and can't resolve arbitrary domains, so these have never been
 * exercised against a live DNS record here — but the lookups
 * themselves use Node's standard `dns` module the same way any
 * working deployment would, and every failure path returns
 * "PENDING" rather than crashing or reporting a false "FAILED,"
 * since a transient DNS hiccup should never look identical to a
 * genuinely misconfigured domain.
 */

function resolveTxt(hostname: string, timeoutMs = 5000): Promise<string[][] | null> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), timeoutMs);
    dns.resolveTxt(hostname, (err, records) => {
      clearTimeout(timer);
      if (err) {
        resolve(null);
        return;
      }
      resolve(records);
    });
  });
}

function flattenTxt(records: string[][]): string[] {
  return records.map((chunks) => chunks.join(""));
}

export async function checkSpf(domain: string): Promise<DnsCheckStatus> {
  const records = await resolveTxt(domain);
  if (records === null) return "PENDING";
  const flat = flattenTxt(records);
  return flat.some((r) => r.startsWith("v=spf1")) ? "VERIFIED" : "FAILED";
}

export async function checkDmarc(domain: string): Promise<DnsCheckStatus> {
  const records = await resolveTxt(`_dmarc.${domain}`);
  if (records === null) return "PENDING";
  const flat = flattenTxt(records);
  return flat.some((r) => r.startsWith("v=DMARC1")) ? "VERIFIED" : "FAILED";
}

/**
 * DKIM is the trickiest of the three to check generically — the
 * selector (the subdomain prefix before `._domainkey.`) is chosen
 * by the sending provider, not standardized. Resend's own
 * documented default selector is "resend" — this checks that one.
 * A domain using a custom or rotated selector would show FAILED
 * here even if DKIM is actually configured correctly; that's a
 * real limitation of a generic check, not a bug — flagged in
 * BACKLOG.md as worth revisiting if Resend's setup flow ever
 * surfaces the actual selector being used per domain.
 */
export async function checkDkim(domain: string, selector = "resend"): Promise<DnsCheckStatus> {
  const records = await resolveTxt(`${selector}._domainkey.${domain}`);
  if (records === null) return "PENDING";
  const flat = flattenTxt(records);
  return flat.some((r) => r.includes("v=DKIM1")) ? "VERIFIED" : "FAILED";
}

export type DnsCheckResult = {
  spfStatus: DnsCheckStatus;
  dkimStatus: DnsCheckStatus;
  dmarcStatus: DnsCheckStatus;
};

export async function runDnsChecks(domain: string): Promise<DnsCheckResult> {
  const [spfStatus, dkimStatus, dmarcStatus] = await Promise.all([
    checkSpf(domain),
    checkDkim(domain),
    checkDmarc(domain),
  ]);
  return { spfStatus, dkimStatus, dmarcStatus };
}
