"use server";

import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";

/**
 * A straightforward CSV of every send record for a campaign —
 * recipient, status, timestamp. This is the compliance-export
 * capability from the v3 blueprint's feature list, scoped to CSV
 * rather than a formatted PDF: a regulator or auditor asking "who
 * received this and when" is answered completely by this export
 * without pulling in a PDF-rendering dependency for a single report
 * format. A polished PDF layout is a reasonable future enhancement,
 * not a functional gap — see BACKLOG.md.
 */
export async function exportCampaignCsvAction(campaignId: string): Promise<string> {
  const session = await requireRole("view_analytics");

  const campaign = await prisma.campaign.findFirst({
    where: { id: campaignId, workspaceId: session.user.workspaceId! },
  });
  if (!campaign) return "Error: Campaign not found or access denied";

  const records = await prisma.sendRecord.findMany({
    where: { campaignId },
    include: { contact: { select: { email: true, firstName: true, lastName: true } } },
    orderBy: { createdAt: "asc" },
  });

  const header = "Email,First Name,Last Name,Status,Sent At\n";
  const rows = records
    .map((r: {
      contact: { email: string; firstName: string | null; lastName: string | null };
      status: string;
      createdAt: Date;
    }) => {
      const escape = (v: string) => `"${v.replace(/"/g, '""')}"`;
      return [
        escape(r.contact.email),
        escape(r.contact.firstName ?? ""),
        escape(r.contact.lastName ?? ""),
        escape(r.status),
        escape(r.createdAt.toISOString()),
      ].join(",");
    })
    .join("\n");

  return header + rows;
}
