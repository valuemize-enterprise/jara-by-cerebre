import { prisma } from "@/lib/prisma";

/**
 * Warm-up ramp
 * ─────────────────────────────────────────────────────────────
 * A brand-new sending domain that suddenly sends thousands of
 * emails looks exactly like a compromised account to receiving
 * servers. Ramping volume gradually over the first few weeks is
 * standard deliverability practice — this is the mechanism, not
 * a decoration.
 *
 * Domain age is approximated from `Workspace.createdAt`, since
 * there's no dedicated "domain first verified at" timestamp in the
 * schema yet — Phase 7's deliverability dashboard is the natural
 * place to track a real DNS-verification date if this approximation
 * ever needs to be more precise. For a workspace's actual first few
 * weeks, the two dates are the same thing anyway.
 */

const RAMP_STAGES: { maxDayInclusive: number; dailyCap: number }[] = [
  { maxDayInclusive: 3, dailyCap: 50 },
  { maxDayInclusive: 7, dailyCap: 200 },
  { maxDayInclusive: 14, dailyCap: 500 },
  { maxDayInclusive: 21, dailyCap: 1500 },
];

const FULLY_WARMED_CAP = 10_000; // effectively "not the limiting factor" beyond week 3 — the licence tier's monthly cap governs instead

export function getDailySendCap(domainAgeDays: number): number {
  for (const stage of RAMP_STAGES) {
    if (domainAgeDays <= stage.maxDayInclusive) return stage.dailyCap;
  }
  return FULLY_WARMED_CAP;
}

export type WarmupStatus = { dailyCap: number; sentToday: number; remainingToday: number };

export async function getWarmupStatus(workspaceId: string): Promise<WarmupStatus> {
  const workspace = await prisma.workspace.findUniqueOrThrow({
    where: { id: workspaceId },
    select: { createdAt: true },
  });

  const domainAgeDays = Math.floor((Date.now() - workspace.createdAt.getTime()) / (1000 * 60 * 60 * 24));
  const dailyCap = getDailySendCap(domainAgeDays);

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const sentToday = await prisma.sendRecord.count({
    where: {
      campaign: { workspaceId },
      createdAt: { gte: startOfToday },
      status: { in: ["SENT", "DELIVERED"] },
    },
  });

  return { dailyCap, sentToday, remainingToday: Math.max(0, dailyCap - sentToday) };
}
