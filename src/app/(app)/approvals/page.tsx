import Link from "next/link";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { IconCheckCircle } from "@/components/ui/icons";

export default async function ApprovalsPage() {
  const session = await requireRole("approve_campaign");

  const pending = await prisma.approvalRequest.findMany({
    where: { campaign: { workspaceId: session.user.workspaceId! }, status: "PENDING" },
    orderBy: { requestedAt: "asc" },
    include: {
      campaign: { include: { template: { select: { name: true } } } },
      requestedBy: { select: { name: true } },
    },
  });

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <div>
        <h1 className="font-display text-[24px] font-semibold tracking-tightest text-ink-900">
          Approvals
        </h1>
        <p className="mt-1 text-[13.5px] text-mist-700">
          Campaigns waiting for your review before they can go out.
        </p>
      </div>

      <Card>
        {pending.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <IconCheckCircle className="mx-auto h-6 w-6 text-signal-500" />
            <p className="mt-3 text-[13.5px] text-mist-500">Nothing waiting for review.</p>
          </div>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b border-mist-300/25 text-left text-[11.5px] font-semibold uppercase tracking-wide text-mist-500">
                <th className="px-6 py-4">Campaign</th>
                <th className="px-0 py-4">Submitted by</th>
                <th className="px-0 py-4">Template</th>
                <th className="px-6 py-4 text-right">Submitted</th>
              </tr>
            </thead>
            <tbody>
              {pending.map(
                (r: {
                  id: string;
                  campaignId: string;
                  requestedAt: Date;
                  campaign: { name: string; template: { name: string } };
                  requestedBy: { name: string };
                }) => (
                  <tr key={r.id} className="border-b border-mist-300/20 last:border-0 hover:bg-paper-100">
                    <td className="px-6 py-4">
                      <Link href={`/send/${r.campaignId}`} className="text-[13.5px] font-medium text-ink-900 hover:text-brass-700">
                        {r.campaign.name}
                      </Link>
                    </td>
                    <td className="px-0 py-4 text-[13px] text-mist-600">{r.requestedBy.name}</td>
                    <td className="px-0 py-4">
                      <Badge tone="mist">{r.campaign.template.name}</Badge>
                    </td>
                    <td className="px-6 py-4 text-right text-[12.5px] text-mist-500">
                      {new Date(r.requestedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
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
