"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { runDnsChecks } from "@/lib/deliverability/dns-check";
import { computeReputationProxy } from "@/lib/deliverability/reputation";

export type RunCheckResult =
  | { ok: true }
  | { ok: false; error: string };

export async function runDeliverabilityCheckAction(): Promise<RunCheckResult> {
  const session = await requireRole("view_analytics");
  const workspaceId = session.user.workspaceId!;

  const brandKit = await prisma.brandKit.findUnique({ where: { workspaceId } });
  if (!brandKit?.sendingDomain) {
    return { ok: false, error: "No sending domain configured yet for this workspace." };
  }

  const dnsResult = await runDnsChecks(brandKit.sendingDomain);

  const [sentCount, bouncedCount, complainedCount] = await Promise.all([
    prisma.sendRecord.count({ where: { campaign: { workspaceId }, status: { in: ["SENT", "DELIVERED", "BOUNCED"] } } }),
    prisma.sendRecord.count({ where: { campaign: { workspaceId }, status: "BOUNCED" } }),
    prisma.emailEvent.count({ where: { campaign: { workspaceId }, type: "COMPLAINED" } }),
  ]);

  const reputationScore = computeReputationProxy({ sentCount, bouncedCount, complainedCount });

  await prisma.deliverabilityCheck.create({
    data: {
      workspaceId,
      spfStatus: dnsResult.spfStatus,
      dkimStatus: dnsResult.dkimStatus,
      dmarcStatus: dnsResult.dmarcStatus,
      reputationScore,
    },
  });

  await prisma.auditLog.create({
    data: {
      workspaceId,
      userId: session.user.id,
      action: "deliverability.checked",
      entityType: "DeliverabilityCheck",
      metadata: dnsResult,
    },
  });

  revalidatePath("/deliverability");
  return { ok: true };
}
