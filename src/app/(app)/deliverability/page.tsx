import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { RunCheckButton } from "./RunCheckButton";
import { reputationLabel } from "@/lib/deliverability/reputation";
import { IconCheckCircle, IconShield } from "@/components/ui/icons";
import type { DnsCheckStatus } from "@prisma/client";

const STATUS_LABEL: Record<DnsCheckStatus, string> = {
  VERIFIED: "Verified",
  PENDING: "Checking…",
  FAILED: "Not found",
};

const STATUS_TONE: Record<DnsCheckStatus, "signal" | "brass" | "danger"> = {
  VERIFIED: "signal",
  PENDING: "brass",
  FAILED: "danger",
};

export default async function DeliverabilityPage() {
  const session = await requireRole("view_analytics");
  const workspaceId = session.user.workspaceId!;

  const [brandKit, latestCheck] = await Promise.all([
    prisma.brandKit.findUnique({ where: { workspaceId } }),
    prisma.deliverabilityCheck.findFirst({ where: { workspaceId }, orderBy: { checkedAt: "desc" } }),
  ]);

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-[24px] font-semibold tracking-tightest text-ink-900">
            Deliverability
          </h1>
          <p className="mt-1 max-w-lg text-[13.5px] text-mist-700">
            Every known cause of spam-foldering, engineered out and checked live — not a promise of
            inbox placement, which no platform can guarantee, but proof that everything within our
            control is in order.
          </p>
        </div>
        <RunCheckButton />
      </div>

      {!brandKit?.sendingDomain ? (
        <Card className="px-6 py-10 text-center">
          <p className="text-[13.5px] text-mist-500">
            No sending domain configured yet for this workspace — add one in Settings before
            running a check.
          </p>
        </Card>
      ) : (
        <>
          <Card className="p-6">
            <div className="mb-5 flex items-center justify-between">
              <span className="text-[13px] font-medium text-ink-700">
                Checking <span className="font-mono text-ink-900">{brandKit.sendingDomain}</span>
              </span>
              {latestCheck && (
                <span className="text-[12px] text-mist-500">
                  Last checked {new Date(latestCheck.checkedAt).toLocaleString("en-GB")}
                </span>
              )}
            </div>

            {!latestCheck ? (
              <p className="text-[13px] text-mist-500">
                No check has been run yet — click &ldquo;Run check now&rdquo; above.
              </p>
            ) : (
              <div className="space-y-4">
                {(
                  [
                    ["SPF", latestCheck.spfStatus],
                    ["DKIM", latestCheck.dkimStatus],
                    ["DMARC", latestCheck.dmarcStatus],
                  ] as [string, DnsCheckStatus][]
                ).map(([label, status]) => (
                  <div key={label} className="flex items-center justify-between border-b border-mist-300/20 pb-4 last:border-0 last:pb-0">
                    <span className="text-[13.5px] font-medium text-ink-900">{label}</span>
                    <Badge tone={STATUS_TONE[status]}>
                      {status === "VERIFIED" && <IconCheckCircle className="h-3 w-3" />}
                      {STATUS_LABEL[status]}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {latestCheck?.reputationScore !== null && latestCheck?.reputationScore !== undefined && (
            <Card className="p-6">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brass-50 text-brass-600">
                  <IconShield className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-display text-[22px] font-semibold text-ink-900">
                    {latestCheck.reputationScore}
                    <span className="text-[14px] font-normal text-mist-500">/100</span>
                  </p>
                  <p className="text-[12.5px] text-mist-600">
                    {reputationLabel(latestCheck.reputationScore)} — based on your own bounce and
                    complaint rates
                  </p>
                </div>
              </div>
              <p className="mt-4 text-[12px] leading-relaxed text-mist-500">
                This isn&rsquo;t a score from Gmail, Outlook, or any inbox provider — JARA has no
                access to those. It&rsquo;s computed from what we can see: how many of your own
                sends bounced or were marked spam. Treat it as a health check on your list quality,
                not a guarantee of where your mail lands.
              </p>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
