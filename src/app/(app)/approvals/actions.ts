"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";

export type DecisionResult = { ok: boolean; error?: string };

export async function approveCampaignAction(campaignId: string, comments: string): Promise<DecisionResult> {
  const session = await requireRole("approve_campaign");
  const workspaceId = session.user.workspaceId!;

  const campaign = await prisma.campaign.findFirst({ where: { id: campaignId, workspaceId } });
  if (!campaign) return { ok: false, error: "Campaign not found." };
  if (campaign.status !== "PENDING_APPROVAL") {
    return { ok: false, error: "This campaign isn't waiting for approval." };
  }

  await prisma.$transaction([
    prisma.campaign.update({ where: { id: campaignId }, data: { status: "APPROVED" } }),
    prisma.approvalRequest.updateMany({
      where: { campaignId },
      data: {
        status: "APPROVED",
        decidedById: session.user.id,
        decidedAt: new Date(),
        comments: comments.trim() || null,
      },
    }),
    prisma.auditLog.create({
      data: {
        workspaceId,
        userId: session.user.id,
        action: "campaign.approved",
        entityType: "Campaign",
        entityId: campaignId,
      },
    }),
  ]);

  revalidatePath("/approvals");
  revalidatePath(`/send/${campaignId}`);
  return { ok: true };
}

export async function rejectCampaignAction(campaignId: string, comments: string): Promise<DecisionResult> {
  const session = await requireRole("approve_campaign");
  const workspaceId = session.user.workspaceId!;

  if (!comments.trim()) {
    return { ok: false, error: "Add a reason so the person who submitted this knows what to fix." };
  }

  const campaign = await prisma.campaign.findFirst({ where: { id: campaignId, workspaceId } });
  if (!campaign) return { ok: false, error: "Campaign not found." };
  if (campaign.status !== "PENDING_APPROVAL") {
    return { ok: false, error: "This campaign isn't waiting for approval." };
  }

  await prisma.$transaction([
    prisma.campaign.update({ where: { id: campaignId }, data: { status: "REJECTED" } }),
    prisma.approvalRequest.updateMany({
      where: { campaignId },
      data: {
        status: "REJECTED",
        decidedById: session.user.id,
        decidedAt: new Date(),
        comments: comments.trim(),
      },
    }),
    prisma.auditLog.create({
      data: {
        workspaceId,
        userId: session.user.id,
        action: "campaign.rejected",
        entityType: "Campaign",
        entityId: campaignId,
        metadata: { comments: comments.trim() },
      },
    }),
  ]);

  revalidatePath("/approvals");
  revalidatePath(`/send/${campaignId}`);
  return { ok: true };
}
