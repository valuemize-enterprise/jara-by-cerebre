import Link from "next/link";
import { Card, EmptyState } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { TemplateThumbnail } from "@/components/ui/TemplateThumbnail";
import { requireSession } from "@/lib/session";
import { can } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { getAIQuotaStatus } from "@/lib/ai/quota";
import { reputationLabel } from "@/lib/deliverability/reputation";
import {
  IconSend,
  IconCheckCircle,
  IconSparkles,
  IconLayers,
  IconInbox,
  IconPlus,
} from "@/components/ui/icons";
import type { DnsCheckStatus } from "@prisma/client";

export default async function DashboardPage() {
  const session = await requireSession();
  const workspaceId = session.user.workspaceId;
  const firstName = (session.user.name ?? "there").split(" ")[0];

  if (!workspaceId) {
    // SUPER_ADMIN never reaches this far — the (app) layout already
    // intercepts that case — but keeps this page honest if it ever did.
    return null;
  }

  const startOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);

  const canCreateCampaign = can(session.user.role, "create_campaign");
  const canGenerateAI = can(session.user.role, "generate_ai_template");
  const canCreateTemplate = can(session.user.role, "create_template");

  const [
    workspace,
    recentTemplates,
    sentThisMonth,
    deliveredThisMonth,
    openedThisMonth,
    pendingApprovals,
    quota,
    recentCampaigns,
    latestDeliverabilityCheck,
  ] = await Promise.all([
    prisma.workspace.findUniqueOrThrow({
      where: { id: workspaceId },
      include: { brandKit: { select: { brandName: true } } },
    }),
    prisma.template.findMany({
      where: { workspaceId, status: "PUBLISHED" },
      orderBy: { updatedAt: "desc" },
      take: 3,
    }),
    prisma.sendRecord.count({
      where: { campaign: { workspaceId }, createdAt: { gte: startOfMonth }, status: { in: ["SENT", "DELIVERED"] } },
    }),
    prisma.emailEvent.count({
      where: { campaign: { workspaceId }, type: "DELIVERED", occurredAt: { gte: startOfMonth } },
    }),
    prisma.emailEvent.count({
      where: { campaign: { workspaceId }, type: "OPENED", occurredAt: { gte: startOfMonth } },
    }),
    prisma.approvalRequest.count({ where: { campaign: { workspaceId }, status: "PENDING" } }),
    getAIQuotaStatus(workspaceId),
    prisma.campaign.findMany({
      where: { workspaceId, status: "SENT" },
      orderBy: { sentAt: "desc" },
      take: 4,
      include: { _count: { select: { sendRecords: true } } },
    }),
    prisma.deliverabilityCheck.findFirst({ where: { workspaceId }, orderBy: { checkedAt: "desc" } }),
  ]);

  const openRate = deliveredThisMonth > 0 ? Math.round((openedThisMonth / deliveredThisMonth) * 100) : null;

  const STATS = [
    { label: "Sent this month", value: String(sentThisMonth), hint: sentThisMonth === 0 ? "Awaiting first campaign" : "This calendar month", icon: IconSend },
    { label: "Open rate", value: openRate !== null ? `${openRate}%` : "—", hint: openRate !== null ? "This month" : "No data yet", icon: IconInbox },
    { label: "Pending approvals", value: String(pendingApprovals), hint: pendingApprovals === 0 ? "All clear" : "Awaiting review", icon: IconCheckCircle },
    ...(canGenerateAI
      ? [{ label: "AI generations left", value: String(quota.remaining), hint: `of ${quota.limit} this month`, icon: IconSparkles }]
      : []),
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-[24px] font-semibold tracking-tightest text-ink-900">
            Good afternoon, {firstName}
          </h1>
          <p className="mt-1 text-[13.5px] text-mist-700">
            Here&rsquo;s what&rsquo;s happening across {workspace.brandKit?.brandName ?? workspace.name}.
          </p>
        </div>
        {canCreateCampaign && (
          <Link href="/send/new">
            <Button variant="primary">
              <IconPlus className="h-4 w-4" /> New campaign
            </Button>
          </Link>
        )}
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {STATS.map(({ label, value, hint, icon: Icon }) => (
          <Card key={label} className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-[12.5px] font-medium text-mist-700">{label}</span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brass-50 text-brass-600">
                <Icon className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-3 font-display text-[28px] font-semibold text-ink-900">
              {value}
            </div>
            <div className="mt-1 text-[12px] text-mist-500">{hint}</div>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Recent campaigns */}
        <Card className="lg:col-span-2">
          <div className="flex items-center justify-between border-b border-mist-300/25 px-6 py-5">
            <h2 className="font-display text-[15px] font-semibold text-ink-900">
              Recent campaigns
            </h2>
            <Link href="/analytics" className="text-[12.5px] font-medium text-mist-700 hover:text-ink-900">
              View all →
            </Link>
          </div>
          {recentCampaigns.length === 0 ? (
            <EmptyState
              icon={<IconSend className="h-5 w-5" />}
              title="No campaigns sent yet"
              description={
                canCreateCampaign
                  ? "Once you send your first campaign through the Send Centre, it'll show up here with live delivery and engagement stats."
                  : "Once your team sends a campaign, it'll show up here with live delivery and engagement stats."
              }
              action={
                canCreateCampaign ? (
                  <Link href="/send">
                    <Button variant="secondary" size="sm">
                      Go to Send Centre
                    </Button>
                  </Link>
                ) : undefined
              }
            />
          ) : (
            <div className="divide-y divide-mist-300/20">
              {recentCampaigns.map((c: { id: string; name: string; sentAt: Date | null; _count: { sendRecords: number } }) => (
                <Link
                  key={c.id}
                  href={`/send/${c.id}`}
                  className="flex items-center justify-between px-6 py-4 transition-colors hover:bg-paper-100"
                >
                  <div>
                    <p className="text-[13.5px] font-medium text-ink-900">{c.name}</p>
                    <p className="text-[12px] text-mist-500">
                      {c.sentAt ? new Date(c.sentAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "—"}
                    </p>
                  </div>
                  <Badge tone="mist">{c._count.sendRecords} sent</Badge>
                </Link>
              ))}
            </div>
          )}
        </Card>

        {/* Deliverability mini panel */}
        <Card>
          <div className="flex items-center justify-between border-b border-mist-300/25 px-6 py-5">
            <h2 className="font-display text-[15px] font-semibold text-ink-900">
              Deliverability
            </h2>
            {latestDeliverabilityCheck?.reputationScore != null && (
              <span className="flex items-center gap-1.5 text-[11.5px] font-semibold text-signal-700">
                <span className="h-1.5 w-1.5 rounded-full bg-signal" />
                {reputationLabel(latestDeliverabilityCheck.reputationScore)}
              </span>
            )}
          </div>
          <div className="space-y-4 px-6 py-6">
            {!latestDeliverabilityCheck ? (
              <p className="text-[12.5px] text-mist-500">
                No check has been run yet.
              </p>
            ) : (
              (
                [
                  ["SPF", latestDeliverabilityCheck.spfStatus],
                  ["DKIM", latestDeliverabilityCheck.dkimStatus],
                  ["DMARC", latestDeliverabilityCheck.dmarcStatus],
                ] as [string, DnsCheckStatus][]
              ).map(([label, status]) => (
                <div key={label} className="flex items-center justify-between">
                  <span className="text-[13px] text-ink-700">{label}</span>
                  <span
                    className={`text-[12px] font-medium ${
                      status === "VERIFIED" ? "text-signal-700" : status === "PENDING" ? "text-brass-700" : "text-danger"
                    }`}
                  >
                    {status === "VERIFIED" ? "Verified" : status === "PENDING" ? "Checking…" : "Not found"}
                  </span>
                </div>
              ))
            )}
            <Link href="/deliverability" className="block pt-1 text-[12px] font-medium text-brass-700 hover:text-brass-600">
              View full report →
            </Link>
          </div>
        </Card>
      </div>

      {/* Template bank */}
      <Card>
        <div className="flex items-center justify-between border-b border-mist-300/25 px-6 py-5">
          <h2 className="font-display text-[15px] font-semibold text-ink-900">
            Template Bank
          </h2>
          <Link href="/templates" className="text-[12.5px] font-medium text-mist-700 hover:text-ink-900">
            View all →
          </Link>
        </div>
        {recentTemplates.length === 0 ? (
          <EmptyState
            icon={<IconLayers className="h-5 w-5" />}
            title="Your template library is empty"
            description={
              canGenerateAI || canCreateTemplate
                ? "Generate three on-brand variants from a paste or a PDF, or build one from scratch in the Design Studio."
                : "Your team hasn't published a template yet — check back soon."
            }
            action={
              canGenerateAI || canCreateTemplate ? (
                <div className="flex gap-3">
                  {canGenerateAI && (
                    <Link href="/ai-studio">
                      <Button variant="primary" size="sm">
                        <IconSparkles className="h-4 w-4" /> Generate with AI
                      </Button>
                    </Link>
                  )}
                  {canCreateTemplate && (
                    <Link href="/templates/new">
                      <Button variant="secondary" size="sm">
                        New template
                      </Button>
                    </Link>
                  )}
                </div>
              ) : undefined
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 p-6 sm:grid-cols-3">
            {recentTemplates.map((t: { id: string; name: string; compiledHtml: string }) => (
              <Link
                key={t.id}
                href={`/templates/${t.id}`}
                className="group overflow-hidden rounded-xl border border-mist-300/30 transition-shadow hover:shadow-elevated"
              >
                <TemplateThumbnail html={t.compiledHtml} />
                <div className="p-3.5">
                  <p className="truncate text-[13px] font-medium text-ink-900 group-hover:text-brass-700">
                    {t.name}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
