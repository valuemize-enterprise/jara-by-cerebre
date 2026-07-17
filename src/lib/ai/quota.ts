import { prisma } from "@/lib/prisma";
import { getLicenceState, type LicenceState } from "@/lib/licence";

export type AIQuotaStatus = {
  used: number;
  limit: number;
  remaining: number;
  licenceState: LicenceState | null;
  canGenerate: boolean;
  blockedReason: string | null;
};

export async function getAIQuotaStatus(workspaceId: string): Promise<AIQuotaStatus> {
  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    include: { licence: { include: { tier: true } } },
  });

  if (!workspace?.licence) {
    return {
      used: 0,
      limit: 0,
      remaining: 0,
      licenceState: null,
      canGenerate: false,
      blockedReason: "This workspace doesn't have an active licence yet.",
    };
  }

  const licenceState = getLicenceState(workspace.licence.expiresAt, workspace.licence.status);

  const used = await prisma.aIGeneration.count({
    where: {
      workspaceId,
      createdAt: { gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1) },
    },
  });

  const limit = workspace.licence.tier.aiGenerationsPerMonth + workspace.licence.bonusAiGenerations;
  const remaining = Math.max(0, limit - used);

  if (licenceState.isRestricted) {
    return {
      used,
      limit,
      remaining,
      licenceState,
      canGenerate: false,
      blockedReason:
        "Your licence has expired. Renew it to unlock AI generation again — your existing templates stay fully accessible.",
    };
  }

  if (remaining <= 0) {
    return {
      used,
      limit,
      remaining: 0,
      licenceState,
      canGenerate: false,
      blockedReason: `You've used all ${limit} AI generations included this month. It resets on the 1st, or contact Cerebre about a top-up.`,
    };
  }

  return { used, limit, remaining, licenceState, canGenerate: true, blockedReason: null };
}
