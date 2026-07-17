import { prisma } from "@/lib/prisma";

/**
 * Retention policy
 * ─────────────────────────────────────────────────────────────
 * The v3 blueprint's compliance rails call for a retention policy
 * job, with a default 6-year retention period discussed for audit
 * data. Configurable via env var rather than hardcoded — different
 * clients may have different regulatory retention requirements.
 *
 * In practice, this will almost never delete anything for a young
 * workspace — that's expected, not a sign it isn't working. The
 * mechanism existing and being correct matters more than it firing
 * often.
 */

const DEFAULT_RETENTION_YEARS = 6;

function getRetentionCutoff(): Date {
  const raw = Number(process.env.AUDIT_LOG_RETENTION_YEARS);
  const years = Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : DEFAULT_RETENTION_YEARS;
  const cutoff = new Date();
  cutoff.setFullYear(cutoff.getFullYear() - years);
  return cutoff;
}

export async function applyRetentionPolicy(): Promise<{ deletedAuditLogs: number; cutoff: Date }> {
  const cutoff = getRetentionCutoff();

  const result = await prisma.auditLog.deleteMany({
    where: { createdAt: { lt: cutoff } },
  });

  return { deletedAuditLogs: result.count, cutoff };
}
