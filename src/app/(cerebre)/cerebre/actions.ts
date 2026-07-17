"use server";

import crypto from "crypto";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { generateLicenceCode, LicenceSigningNotConfiguredError } from "@/lib/licensing/sign";
import { sendWorkspaceWelcomeEmail } from "@/lib/email/transactional";

export type IssueResult = { ok: boolean; error?: string; code?: string };

export async function issueLicenceAction(
  workspaceId: string,
  tierId: string,
  durationMonths: number
): Promise<IssueResult> {
  // Deliberately requireRole, not a workspace-scoped check — this
  // is the one action in the whole app that operates across
  // workspaces, and it's gated by SUPER_ADMIN's sole permission.
  const session = await requireRole("issue_licence");

  const [workspace, tier] = await Promise.all([
    prisma.workspace.findUnique({ where: { id: workspaceId } }),
    prisma.licenceTier.findUnique({ where: { id: tierId } }),
  ]);
  if (!workspace) return { ok: false, error: "Workspace not found." };
  if (!tier) return { ok: false, error: "Tier not found." };

  const issuedAt = new Date();
  const expiresAt = new Date(issuedAt);
  expiresAt.setMonth(expiresAt.getMonth() + durationMonths);

  let code: string;
  try {
    code = generateLicenceCode({
      workspaceId,
      tierName: tier.name,
      expiresAt: expiresAt.toISOString(),
      issuedAt: issuedAt.toISOString(),
    });
  } catch (err) {
    if (err instanceof LicenceSigningNotConfiguredError) {
      return { ok: false, error: err.message };
    }
    return { ok: false, error: "Something went wrong generating the licence code." };
  }

  // Deliberately NOT written to the Licence table here — issuing a
  // code and activating it are two different moments, matching how
  // this actually works: Cerebre generates the code and sends it to
  // the client, who pastes it into their own Activate screen
  // (src/app/(app)/settings/licence/actions.ts). Writing it directly
  // here would mean a workspace's licence changes without anyone on
  // their side taking an action — the activation step is deliberate.

  await prisma.auditLog.create({
    data: {
      workspaceId,
      userId: session.user.id,
      action: "licence.issued",
      entityType: "Licence",
      metadata: { tierName: tier.name, durationMonths, expiresAt: expiresAt.toISOString() },
    },
  });

  revalidatePath("/cerebre");
  return { ok: true, code };
}

export async function grantTopUpAction(workspaceId: string, extraGenerations: number): Promise<IssueResult> {
  const session = await requireRole("issue_licence");

  if (extraGenerations <= 0) {
    return { ok: false, error: "Enter a positive number of generations to grant." };
  }

  const licence = await prisma.licence.findUnique({ where: { workspaceId } });
  if (!licence) return { ok: false, error: "This workspace has no active licence to top up." };

  await prisma.licence.update({
    where: { workspaceId },
    data: { bonusAiGenerations: { increment: extraGenerations } },
  });

  await prisma.auditLog.create({
    data: {
      workspaceId,
      userId: session.user.id,
      action: "licence.topped_up",
      entityType: "Licence",
      metadata: { extraGenerations },
    },
  });

  revalidatePath("/cerebre");
  return { ok: true };
}

export type CreateWorkspaceResult = { ok: boolean; error?: string; workspaceId?: string };

function generateTempPassword(): string {
  return crypto.randomBytes(12).toString("base64url");
}

function slugifyWorkspaceName(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Creates a bare Workspace and its first Admin user — deliberately
 * WITHOUT a BrandKit. That absence is the signal the onboarding
 * wizard (Phase 10) looks for: a workspace with no BrandKit yet is
 * a workspace that hasn't finished setup, and (app)/layout.tsx
 * redirects its Admin there automatically. Licence issuance is a
 * separate, later step from here — see issueLicenceAction — a brand-
 * new workspace starts genuinely unlicensed until Cerebre issues one
 * and the client activates it themselves.
 */
export async function createWorkspaceAction(
  workspaceName: string,
  adminName: string,
  adminEmail: string
): Promise<CreateWorkspaceResult> {
  const session = await requireRole("issue_licence");

  const trimmedName = workspaceName.trim();
  const trimmedAdminName = adminName.trim();
  const trimmedEmail = adminEmail.trim().toLowerCase();

  if (!trimmedName || !trimmedAdminName || !trimmedEmail) {
    return { ok: false, error: "Fill in the workspace name and the first Admin's details." };
  }

  const baseSlug = slugifyWorkspaceName(trimmedName);
  if (!baseSlug) {
    return { ok: false, error: "That workspace name can't be turned into a usable identifier." };
  }

  const existingSlug = await prisma.workspace.findUnique({ where: { slug: baseSlug } });
  if (existingSlug) {
    return { ok: false, error: "A workspace with a matching name already exists." };
  }

  const existingUser = await prisma.user.findUnique({ where: { email: trimmedEmail } });
  if (existingUser) {
    return { ok: false, error: "A user with that email already exists." };
  }

  const tempPassword = generateTempPassword();
  const passwordHash = await bcrypt.hash(tempPassword, 12);

  const workspace = await prisma.workspace.create({
    data: {
      name: trimmedName,
      slug: baseSlug,
      status: "ACTIVE",
      users: {
        create: {
          name: trimmedAdminName,
          email: trimmedEmail,
          passwordHash,
          role: "ADMIN",
          status: "ACTIVE",
        },
      },
    },
  });

  await prisma.auditLog.create({
    data: {
      workspaceId: workspace.id,
      userId: session.user.id,
      action: "workspace.created",
      entityType: "Workspace",
      entityId: workspace.id,
      metadata: { name: trimmedName, adminEmail: trimmedEmail },
    },
  });

  const emailResult = await sendWorkspaceWelcomeEmail({
    to: trimmedEmail,
    recipientName: trimmedAdminName,
    workspaceName: trimmedName,
    tempPassword,
  });
  if (!emailResult.ok) {
    await prisma.auditLog.create({
      data: {
        workspaceId: workspace.id,
        userId: session.user.id,
        action: "workspace.welcome_email_failed",
        entityType: "Workspace",
        entityId: workspace.id,
        metadata: { reason: emailResult.error },
      },
    });
  }

  revalidatePath("/cerebre");
  return { ok: true, workspaceId: workspace.id };
}
