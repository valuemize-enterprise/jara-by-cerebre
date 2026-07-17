import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/permissions";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { ExportCsvButton } from "./ExportCsvButton";
import { ApprovalPanel } from "./ApprovalPanel";
import { SendApprovedButton } from "./SendApprovedButton";
import { TemplatePreviewFrame } from "@/components/ui/TemplatePreviewFrame";
import { buildCampaignPreview } from "@/lib/send/preview";
import { IconSend, IconInbox, IconCheckCircle } from "@/components/ui/icons";
import type { SendRecordStatus, CampaignStatus } from "@prisma/client";

function rate(numerator: number, denominator: number): string {
  if (denominator === 0) return "—";
  return `${Math.round((numerator / denominator) * 100)}%`;
}

const STATUS_LABEL: Record<CampaignStatus, string> = {
  DRAFT: "Draft",
  PENDING_APPROVAL: "Pending approval",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  SCHEDULED: "Scheduled",
  SENDING: "Sending",
  SENT: "Sent",
  FAILED: "Failed",
};

const STATUS_TONE: Record<CampaignStatus, "signal" | "brass" | "mist" | "danger"> = {
  DRAFT: "mist",
  PENDING_APPROVAL: "brass",
  APPROVED: "brass",
  REJECTED: "danger",
  SCHEDULED: "brass",
  SENDING: "brass",
  SENT: "signal",
  FAILED: "danger",
};

export default async function CampaignDetailPage({ params }: { params: { id: string } }) {
  const session = await requireRole("view_analytics");

  const campaign = await prisma.campaign.findFirst({
    where: { id: params.id, workspaceId: session.user.workspaceId! },
    include: {
      template: { select: { name: true } },
      sendRecords: { include: { contact: { select: { email: true, firstName: true, lastName: true } } } },
      approvalRequest: { include: { requestedBy: { select: { name: true } }, decidedBy: { select: { name: true } } } },
    },
  });

  if (!campaign) notFound();

  const status = campaign.status as CampaignStatus;
  const notYetSent = !["SENT", "SENDING"].includes(status);

  const [delivered, opened, clicked, bounced, complained, preview] = await Promise.all([
    prisma.emailEvent.count({ where: { campaignId: campaign.id, type: "DELIVERED" } }),
    prisma.emailEvent.count({ where: { campaignId: campaign.id, type: "OPENED" } }),
    prisma.emailEvent.count({ where: { campaignId: campaign.id, type: "CLICKED" } }),
    prisma.emailEvent.count({ where: { campaignId: campaign.id, type: "BOUNCED" } }),
    prisma.emailEvent.count({ where: { campaignId: campaign.id, type: "COMPLAINED" } }),
    notYetSent ? buildCampaignPreview(campaign.id, session.user.workspaceId!) : null,
  ]);

  const sent = campaign.sendRecords.length;
  const isCreator = campaign.createdById === session.user.id;
  const canApprove = can(session.user.role, "approve_campaign");

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <div className="flex items-start justify-between gap-4">
        <div>
          <Link href="/send" className="text-[12.5px] font-medium text-mist-500 hover:text-ink-900">
            ← Back to Send Centre
          </Link>
          <div className="mt-3 flex items-center gap-3">
            <h1 className="font-display text-[24px] font-semibold tracking-tightest text-ink-900">
              {campaign.name}
            </h1>
            <Badge tone={STATUS_TONE[status]}>{STATUS_LABEL[status]}</Badge>
          </div>
          <p className="mt-1 text-[13.5px] text-mist-600">
            {campaign.template.name} · {campaign.subject}
          </p>
        </div>
        {sent > 0 && <ExportCsvButton campaignId={campaign.id} campaignName={campaign.name} />}
      </div>

      {/* Approval workflow surfaces */}
      {status === "PENDING_APPROVAL" && canApprove && <ApprovalPanel campaignId={campaign.id} />}

      {status === "PENDING_APPROVAL" && !canApprove && (
        <div className="rounded-xl border border-brass-300/50 bg-brass-50 px-4 py-3 text-[13px] text-brass-700">
          Submitted to {campaign.approvalRequest ? "an Admin" : "review"} — waiting on a decision.
        </div>
      )}

      {status === "APPROVED" && isCreator && (
        <Card className="p-5">
          <p className="text-[13px] font-medium text-ink-900">Approved — ready to send</p>
          {campaign.approvalRequest?.comments && (
            <p className="mt-1 text-[12.5px] text-mist-500">
              Note from {campaign.approvalRequest.decidedBy?.name}: &ldquo;{campaign.approvalRequest.comments}&rdquo;
            </p>
          )}
          <div className="mt-3">
            <SendApprovedButton campaignId={campaign.id} />
          </div>
        </Card>
      )}

      {status === "REJECTED" && (
        <div className="rounded-xl border border-danger/30 bg-danger/5 px-4 py-3 text-[13px] text-danger">
          <p className="font-semibold">Sent back for changes</p>
          {campaign.approvalRequest?.comments && (
            <p className="mt-1">
              {campaign.approvalRequest.decidedBy?.name}: &ldquo;{campaign.approvalRequest.comments}&rdquo;
            </p>
          )}
          <p className="mt-2 text-[12.5px]">
            Build a new campaign from the Template Bank with the changes addressed.
          </p>
        </div>
      )}

      {/* Content preview + checks, shown until it's actually been sent */}
      {preview && (
        <>
          {(preview.subjectIssues.some((i) => i.severity === "blocker") ||
            preview.bodyIssues.some((i) => i.severity === "blocker") ||
            preview.complianceIssues.length > 0) && (
            <div className="rounded-xl border border-danger/30 bg-danger/5 px-4 py-3 text-[13px] text-danger">
              <p className="font-semibold">This can&rsquo;t be sent yet:</p>
              <ul className="mt-1 list-inside list-disc">
                {[...preview.subjectIssues, ...preview.bodyIssues]
                  .filter((i) => i.severity === "blocker")
                  .map((issue, i) => (
                    <li key={`lint-${i}`}>{issue.message}</li>
                  ))}
                {preview.complianceIssues.map((issue, i) => (
                  <li key={`compliance-${i}`}>{issue.message}</li>
                ))}
              </ul>
            </div>
          )}
          <Card className="overflow-hidden">
            <div className="border-b border-mist-300/25 bg-paper-100 px-6 py-3">
              <p className="text-[12.5px] font-medium text-ink-700">
                Preview — merged with a real recipient&rsquo;s details
              </p>
            </div>
            <div className="bg-paper-100 py-6">
              <TemplatePreviewFrame html={preview.html} />
            </div>
          </Card>
        </>
      )}

      {sent > 0 && (
        <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-5">
          <StatCard icon={IconSend} label="Sent" value={sent} />
          <StatCard icon={IconInbox} label="Delivered" value={delivered} sub={rate(delivered, sent)} />
          <StatCard icon={IconCheckCircle} label="Opened" value={opened} sub={rate(opened, delivered)} />
          <StatCard icon={IconCheckCircle} label="Clicked" value={clicked} sub={rate(clicked, delivered)} />
          <StatCard icon={IconInbox} label="Bounced" value={bounced} sub={rate(bounced, sent)} tone="danger" />
        </div>
      )}

      {complained > 0 && (
        <div className="rounded-xl border border-danger/30 bg-danger/5 px-4 py-3 text-[13px] text-danger">
          {complained} recipient{complained === 1 ? "" : "s"} marked this as spam — they&rsquo;ve
          been automatically suppressed from future sends.
        </div>
      )}

      {sent > 0 && (
        <Card>
          <div className="border-b border-mist-300/25 px-6 py-4">
            <p className="text-[13px] font-medium text-ink-900">Recipients</p>
          </div>
          <table className="w-full">
            <thead>
              <tr className="border-b border-mist-300/25 text-left text-[11.5px] font-semibold uppercase tracking-wide text-mist-500">
                <th className="px-6 py-3">Recipient</th>
                <th className="px-0 py-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {campaign.sendRecords.map(
                (r: {
                  id: string;
                  status: SendRecordStatus;
                  contact: { email: string; firstName: string | null; lastName: string | null };
                }) => (
                  <tr key={r.id} className="border-b border-mist-300/20 last:border-0">
                    <td className="px-6 py-3">
                      <div className="text-[13px] font-medium text-ink-900">
                        {[r.contact.firstName, r.contact.lastName].filter(Boolean).join(" ") || "—"}
                      </div>
                      <div className="text-[12px] text-mist-500">{r.contact.email}</div>
                    </td>
                    <td className="px-0 py-3">
                      <Badge tone={r.status === "BOUNCED" || r.status === "FAILED" ? "danger" : r.status === "DELIVERED" || r.status === "SENT" ? "signal" : "mist"}>
                        {r.status}
                      </Badge>
                    </td>
                  </tr>
                )
              )}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  sub,
  tone = "brass",
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: number;
  sub?: string;
  tone?: "brass" | "danger";
}) {
  return (
    <Card className="p-4">
      <div className={`flex h-8 w-8 items-center justify-center rounded-lg ${tone === "danger" ? "bg-danger/10 text-danger" : "bg-brass-50 text-brass-600"}`}>
        <Icon className="h-4 w-4" />
      </div>
      <p className="mt-3 font-display text-[22px] font-semibold text-ink-900">{value}</p>
      <p className="text-[11.5px] text-mist-500">
        {label} {sub && <span className="text-mist-400">· {sub}</span>}
      </p>
    </Card>
  );
}
