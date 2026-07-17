import Link from "next/link";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { IconPlus, IconSend } from "@/components/ui/icons";
import type { CampaignStatus } from "@prisma/client";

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

export default async function SendCentrePage() {
  const session = await requireRole("create_campaign");

  const campaigns = await prisma.campaign.findMany({
    where: { workspaceId: session.user.workspaceId! },
    orderBy: { createdAt: "desc" },
    include: { template: { select: { name: true } }, _count: { select: { sendRecords: true } } },
  });

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-[24px] font-semibold tracking-tightest text-ink-900">
            Send Centre
          </h1>
          <p className="mt-1 text-[13.5px] text-mist-700">
            Build, review, and send campaigns to your contacts.
          </p>
        </div>
        <Link href="/send/new">
          <Button variant="primary" size="sm">
            <IconPlus className="h-4 w-4" /> New campaign
          </Button>
        </Link>
      </div>

      <Card>
        {campaigns.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <IconSend className="mx-auto h-6 w-6 text-mist-400" />
            <p className="mt-3 text-[13.5px] text-mist-500">
              No campaigns yet — start one from the Template Bank.
            </p>
          </div>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b border-mist-300/25 text-left text-[11.5px] font-semibold uppercase tracking-wide text-mist-500">
                <th className="px-6 py-4">Campaign</th>
                <th className="px-0 py-4">Template</th>
                <th className="px-0 py-4">Status</th>
                <th className="px-0 py-4">Recipients</th>
                <th className="px-6 py-4 text-right">Created</th>
              </tr>
            </thead>
            <tbody>
              {campaigns.map(
                (c: {
                  id: string;
                  name: string;
                  status: CampaignStatus;
                  createdAt: Date;
                  template: { name: string };
                  _count: { sendRecords: number };
                }) => (
                  <tr key={c.id} className="border-b border-mist-300/20 last:border-0 hover:bg-paper-100">
                    <td className="py-4 pl-6 pr-4 font-medium text-ink-900">
                      <Link href={`/send/${c.id}`} className="hover:text-brass-700">
                        {c.name}
                      </Link>
                    </td>
                    <td className="py-4 pr-4 text-[13px] text-mist-600">{c.template.name}</td>
                    <td className="py-4 pr-4">
                      <Badge tone={STATUS_TONE[c.status]}>{STATUS_LABEL[c.status]}</Badge>
                    </td>
                    <td className="py-4 pr-4 font-mono text-[13px] text-ink-700">
                      {c._count.sendRecords ?? "—"}
                    </td>
                    <td className="py-4 pr-6 text-right text-[12.5px] text-mist-500">
                      {new Date(c.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                    </td>
                  </tr>
                )
              )}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
