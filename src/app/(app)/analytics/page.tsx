import Link from "next/link";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { IconSend, IconInbox, IconCheckCircle, IconSparkles } from "@/components/ui/icons";

export default async function AnalyticsPage() {
  const session = await requireRole("view_analytics");
  const workspaceId = session.user.workspaceId!;

  const startOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);

  const [sentThisMonth, sentAllTime, deliveredAllTime, openedAllTime, campaigns] = await Promise.all([
    prisma.sendRecord.count({
      where: { campaign: { workspaceId }, createdAt: { gte: startOfMonth }, status: { in: ["SENT", "DELIVERED"] } },
    }),
    prisma.sendRecord.count({ where: { campaign: { workspaceId }, status: { in: ["SENT", "DELIVERED", "BOUNCED"] } } }),
    prisma.emailEvent.count({ where: { campaign: { workspaceId }, type: "DELIVERED" } }),
    prisma.emailEvent.count({ where: { campaign: { workspaceId }, type: "OPENED" } }),
    prisma.campaign.findMany({
      where: { workspaceId, status: "SENT" },
      include: { _count: { select: { sendRecords: true } } },
      orderBy: { sentAt: "desc" },
      take: 10,
    }),
  ]);

  const avgOpenRate = deliveredAllTime > 0 ? Math.round((openedAllTime / deliveredAllTime) * 100) : null;

  const campaignOpenCounts = await Promise.all(
    campaigns.map((c: { id: string }) => prisma.emailEvent.count({ where: { campaignId: c.id, type: "OPENED" } }))
  );

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-[24px] font-semibold tracking-tightest text-ink-900">
            Analytics
          </h1>
          <p className="mt-1 text-[13.5px] text-mist-700">
            How your campaigns are performing, across your whole workspace.
          </p>
        </div>
        <Link href="/deliverability" className="text-[12.5px] font-medium text-mist-700 hover:text-ink-900">
          View deliverability →
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-5 sm:grid-cols-4">
        <Card className="p-5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brass-50 text-brass-600">
            <IconSend className="h-4 w-4" />
          </div>
          <p className="mt-3 font-display text-[26px] font-semibold text-ink-900">{sentThisMonth}</p>
          <p className="text-[12px] text-mist-500">Sent this month</p>
        </Card>
        <Card className="p-5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brass-50 text-brass-600">
            <IconInbox className="h-4 w-4" />
          </div>
          <p className="mt-3 font-display text-[26px] font-semibold text-ink-900">{sentAllTime}</p>
          <p className="text-[12px] text-mist-500">Sent all-time</p>
        </Card>
        <Card className="p-5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-signal-50 text-signal-700">
            <IconCheckCircle className="h-4 w-4" />
          </div>
          <p className="mt-3 font-display text-[26px] font-semibold text-ink-900">
            {avgOpenRate !== null ? `${avgOpenRate}%` : "—"}
          </p>
          <p className="text-[12px] text-mist-500">Average open rate</p>
        </Card>
        <Card className="p-5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brass-50 text-brass-600">
            <IconSparkles className="h-4 w-4" />
          </div>
          <p className="mt-3 font-display text-[26px] font-semibold text-ink-900">{campaigns.length}</p>
          <p className="text-[12px] text-mist-500">Campaigns sent</p>
        </Card>
      </div>

      <Card>
        <div className="border-b border-mist-300/25 px-6 py-4">
          <p className="text-[13px] font-medium text-ink-900">Recent campaigns</p>
        </div>
        {campaigns.length === 0 ? (
          <div className="px-6 py-14 text-center text-[13px] text-mist-500">
            Nothing sent yet — analytics will show up here after your first campaign.
          </div>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b border-mist-300/25 text-left text-[11.5px] font-semibold uppercase tracking-wide text-mist-500">
                <th className="px-6 py-3">Campaign</th>
                <th className="px-0 py-3">Recipients</th>
                <th className="px-0 py-3">Opens</th>
                <th className="px-6 py-3 text-right">Sent</th>
              </tr>
            </thead>
            <tbody>
              {campaigns.map((c: { id: string; name: string; sentAt: Date | null; _count: { sendRecords: number } }, i: number) => (
                <tr key={c.id} className="border-b border-mist-300/20 last:border-0 hover:bg-paper-100">
                  <td className="px-6 py-3">
                    <Link href={`/send/${c.id}`} className="text-[13px] font-medium text-ink-900 hover:text-brass-700">
                      {c.name}
                    </Link>
                  </td>
                  <td className="px-0 py-3 font-mono text-[13px] text-ink-700">{c._count.sendRecords}</td>
                  <td className="px-0 py-3">
                    <Badge tone="mist">{campaignOpenCounts[i]}</Badge>
                  </td>
                  <td className="px-6 py-3 text-right text-[12.5px] text-mist-500">
                    {c.sentAt ? new Date(c.sentAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
