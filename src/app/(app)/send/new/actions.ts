"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/session";
import { can } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import {
  extractRequiredTags,
  buildContactTagValues,
  checkUnresolvedTags,
} from "@/lib/send/resolve-merge-tags";
import { sendCampaignNow, sendTestEmail } from "@/lib/send/send-campaign";
import { buildCampaignPreview } from "@/lib/send/preview";

export type CreateCampaignResult = { error: string | null; campaignId: string | null };

export async function createCampaignAction(
  templateId: string,
  name: string,
  subject: string
): Promise<CreateCampaignResult> {
  const session = await requireRole("create_campaign");
  const workspaceId = session.user.workspaceId!;

  if (!name.trim()) return { error: "Give the campaign a name.", campaignId: null };
  if (!subject.trim()) return { error: "Write a subject line.", campaignId: null };

  const template = await prisma.template.findFirst({ where: { id: templateId, workspaceId } });
  if (!template) return { error: "That template couldn't be found.", campaignId: null };

  const campaign = await prisma.campaign.create({
    data: {
      workspaceId,
      name: name.trim(),
      templateId,
      subject: subject.trim(),
      fieldValues: {},
      status: "DRAFT",
      createdById: session.user.id,
    },
  });

  await prisma.auditLog.create({
    data: {
      workspaceId,
      userId: session.user.id,
      action: "campaign.created",
      entityType: "Campaign",
      entityId: campaign.id,
      metadata: { name: campaign.name },
    },
  });

  revalidatePath("/send");
  return { error: null, campaignId: campaign.id };
}

export type RecipientPreview = {
  totalActive: number;
  eligible: number;
  unresolvedCount: number;
  sampleUnresolvedTags: string[];
};

export async function previewRecipientsAction(
  campaignId: string,
  groupId: string | null
): Promise<RecipientPreview> {
  const session = await requireRole("create_campaign");
  const workspaceId = session.user.workspaceId!;

  await prisma.campaign.update({
    where: { id: campaignId, workspaceId },
    data: { groupId },
  });

  const campaign = await prisma.campaign.findFirst({
    where: { id: campaignId, workspaceId },
    include: { template: true },
  });
  if (!campaign) return { totalActive: 0, eligible: 0, unresolvedCount: 0, sampleUnresolvedTags: [] };

  const contacts = groupId
    ? await prisma.contact.findMany({
        where: { groups: { some: { groupId } }, status: "ACTIVE", workspaceId },
        include: { customFieldValues: { include: { definition: { select: { key: true } } } } },
      })
    : await prisma.contact.findMany({
        where: { workspaceId, status: "ACTIVE" },
        include: { customFieldValues: { include: { definition: { select: { key: true } } } } },
      });

  const requiredTags = extractRequiredTags(campaign.template.compiledHtml);
  const unresolvedTagsSeen = new Set<string>();
  let unresolvedCount = 0;

  for (const contact of contacts) {
    const values = buildContactTagValues(
      contact,
      contact.customFieldValues.map((v: { value: string; definition: { key: string } }) => ({
        key: v.definition.key,
        value: v.value,
      }))
    );
    values.unsubscribe_url = "pending";
    const unresolved = checkUnresolvedTags(requiredTags, values);
    if (unresolved.length > 0) {
      unresolvedCount++;
      unresolved.forEach((t) => unresolvedTagsSeen.add(t));
    }
  }

  return {
    totalActive: contacts.length,
    eligible: contacts.length - unresolvedCount,
    unresolvedCount,
    sampleUnresolvedTags: Array.from(unresolvedTagsSeen).slice(0, 5),
  };
}

export type { CampaignPreviewResult as CampaignPreview } from "@/lib/send/preview";

export async function getCampaignPreviewAction(campaignId: string) {
  const session = await requireRole("create_campaign");
  return buildCampaignPreview(campaignId, session.user.workspaceId!);
}

export async function sendTestAction(campaignId: string): Promise<{ ok: boolean; error?: string }> {
  const session = await requireRole("create_campaign");
  if (!session.user.email) return { ok: false, error: "Your account has no email address on file." };
  return sendTestEmail(campaignId, session.user.email, session.user.name ?? "there");
}

export type FinalizeResult = { ok: boolean; error?: string; summary?: string };

/** True if this session is allowed to actually trigger a send for
 * this campaign — either they hold send_campaign directly (Admin),
 * or someone else already approved this specific campaign and this
 * is the person who originally requested it. See DECISIONS.md for
 * why the second path exists: without it, "approval" would just be
 * a status label with nothing anyone could actually do once granted. */
async function canTriggerSend(
  role: Parameters<typeof can>[0],
  userId: string,
  campaign: { status: string; createdById: string | null }
): Promise<boolean> {
  if (can(role, "send_campaign")) return true;
  return campaign.status === "APPROVED" && campaign.createdById === userId;
}

export async function sendCampaignAction(campaignId: string): Promise<FinalizeResult> {
  const session = await requireRole("create_campaign");
  const campaign = await prisma.campaign.findFirst({
    where: { id: campaignId, workspaceId: session.user.workspaceId! },
  });
  if (!campaign) return { ok: false, error: "Campaign not found." };
  if (campaign.status === "SENT" || campaign.status === "SENDING") {
    return { ok: false, error: "This campaign has already been sent." };
  }

  if (!(await canTriggerSend(session.user.role, session.user.id, campaign))) {
    return { ok: false, error: "This needs to be sent by an Admin, or approved first." };
  }

  const summary = await sendCampaignNow(campaignId);
  if (summary.blockers.length > 0 && summary.sent === 0) {
    return { ok: false, error: summary.blockers.join(" ") };
  }

  revalidatePath("/send");
  return {
    ok: true,
    summary: `Sent to ${summary.sent} recipient${summary.sent === 1 ? "" : "s"}${
      summary.skipped > 0 ? `, skipped ${summary.skipped}` : ""
    }${summary.failed > 0 ? `, ${summary.failed} failed` : ""}.`,
  };
}

export async function scheduleCampaignAction(
  campaignId: string,
  scheduledAt: string
): Promise<{ ok: boolean; error?: string }> {
  const session = await requireRole("create_campaign");
  const campaign = await prisma.campaign.findFirst({
    where: { id: campaignId, workspaceId: session.user.workspaceId! },
  });
  if (!campaign) return { ok: false, error: "Campaign not found." };

  if (!(await canTriggerSend(session.user.role, session.user.id, campaign))) {
    return { ok: false, error: "This needs to be scheduled by an Admin, or approved first." };
  }

  const date = new Date(scheduledAt);
  if (isNaN(date.getTime()) || date.getTime() <= Date.now()) {
    return { ok: false, error: "Choose a valid future date and time." };
  }

  await prisma.campaign.update({
    where: { id: campaignId },
    data: { status: "SCHEDULED", scheduledAt: date },
  });

  await prisma.auditLog.create({
    data: {
      workspaceId: session.user.workspaceId!,
      userId: session.user.id,
      action: "campaign.scheduled",
      entityType: "Campaign",
      entityId: campaignId,
      metadata: { scheduledAt: date.toISOString() },
    },
  });

  revalidatePath("/send");
  return { ok: true };
}

export async function submitForApprovalAction(campaignId: string): Promise<{ ok: boolean; error?: string }> {
  const session = await requireRole("create_campaign");
  const workspaceId = session.user.workspaceId!;

  const campaign = await prisma.campaign.findFirst({ where: { id: campaignId, workspaceId } });
  if (!campaign) return { ok: false, error: "Campaign not found." };

  await prisma.$transaction([
    prisma.campaign.update({ where: { id: campaignId }, data: { status: "PENDING_APPROVAL" } }),
    prisma.approvalRequest.upsert({
      where: { campaignId },
      update: {
        status: "PENDING",
        requestedById: session.user.id,
        requestedAt: new Date(),
        decidedById: null,
        decidedAt: null,
        comments: null,
      },
      create: { campaignId, requestedById: session.user.id, status: "PENDING" },
    }),
    prisma.auditLog.create({
      data: {
        workspaceId,
        userId: session.user.id,
        action: "campaign.submitted_for_approval",
        entityType: "Campaign",
        entityId: campaignId,
      },
    }),
  ]);

  revalidatePath("/send");
  revalidatePath("/approvals");
  return { ok: true };
}
