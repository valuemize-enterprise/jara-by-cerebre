"use server";

import crypto from "crypto";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import type { Role } from "@prisma/client";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { sendInviteEmail } from "@/lib/email/transactional";

export type CreateUserState = {
  error: string | null;
  createdTempPassword: string | null;
  createdEmail: string | null;
  inviteEmailSent: boolean;
};

const ASSIGNABLE_ROLES: Role[] = ["ADMIN", "EDITOR", "SENDER", "VIEWER"];

function generateTempPassword(): string {
  // 12 random bytes → readable base64url string. Shown once to the
  // admin; never logged, never emailed until Phase 6 wires Resend
  // for a proper invite flow.
  return crypto.randomBytes(12).toString("base64url");
}

export async function createUserAction(
  _prev: CreateUserState,
  formData: FormData
): Promise<CreateUserState> {
  const session = await requireRole("manage_users");

  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const role = String(formData.get("role") ?? "") as Role;

  if (!name || !email) {
    return { error: "Name and email are required.", createdTempPassword: null, createdEmail: null, inviteEmailSent: false };
  }
  if (!ASSIGNABLE_ROLES.includes(role)) {
    return { error: "Choose a valid role.", createdTempPassword: null, createdEmail: null, inviteEmailSent: false };
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return { error: "A user with that email already exists.", createdTempPassword: null, createdEmail: null, inviteEmailSent: false };
  }

  const tempPassword = generateTempPassword();
  const passwordHash = await bcrypt.hash(tempPassword, 12);

  const newUser = await prisma.user.create({
    data: {
      workspaceId: session.user.workspaceId!,
      name,
      email,
      passwordHash,
      role,
      status: "ACTIVE",
    },
  });

  await prisma.auditLog.create({
    data: {
      workspaceId: session.user.workspaceId!,
      userId: session.user.id,
      action: "user.created",
      entityType: "User",
      entityId: newUser.id,
      metadata: { email, role },
    },
  });

  // The account is already created at this point — a failure here
  // is logged in the audit trail but never rolls back the account
  // or blocks the Admin from seeing the temp password on-screen as
  // a fallback (see CreateUserForm.tsx).
  const workspace = await prisma.workspace.findUnique({ where: { id: session.user.workspaceId! } });
  const emailResult = await sendInviteEmail({
    to: email,
    recipientName: name,
    workspaceName: workspace?.name ?? "your workspace",
    tempPassword,
    invitedByName: session.user.name ?? "An Admin",
  });

  if (!emailResult.ok) {
    await prisma.auditLog.create({
      data: {
        workspaceId: session.user.workspaceId!,
        userId: session.user.id,
        action: "user.invite_email_failed",
        entityType: "User",
        entityId: newUser.id,
        metadata: { reason: emailResult.error },
      },
    });
  }

  revalidatePath("/settings/users");
  return { error: null, createdTempPassword: tempPassword, createdEmail: email, inviteEmailSent: emailResult.ok };
}

export async function updateUserRoleAction(userId: string, role: Role) {
  const session = await requireRole("manage_users");
  if (!ASSIGNABLE_ROLES.includes(role)) return;

  const target = await prisma.user.findFirst({
    where: { id: userId, workspaceId: session.user.workspaceId! },
  });
  if (!target) return;

  await prisma.user.update({ where: { id: userId }, data: { role } });
  await prisma.auditLog.create({
    data: {
      workspaceId: session.user.workspaceId!,
      userId: session.user.id,
      action: "user.role_changed",
      entityType: "User",
      entityId: userId,
      metadata: { from: target.role, to: role },
    },
  });

  revalidatePath("/settings/users");
}

export async function toggleUserStatusAction(userId: string) {
  const session = await requireRole("manage_users");

  const target = await prisma.user.findFirst({
    where: { id: userId, workspaceId: session.user.workspaceId! },
  });
  if (!target) return;
  if (target.id === session.user.id) return; // can't deactivate yourself

  const nextStatus = target.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
  await prisma.user.update({ where: { id: userId }, data: { status: nextStatus } });
  await prisma.auditLog.create({
    data: {
      workspaceId: session.user.workspaceId!,
      userId: session.user.id,
      action: nextStatus === "SUSPENDED" ? "user.suspended" : "user.reactivated",
      entityType: "User",
      entityId: userId,
    },
  });

  revalidatePath("/settings/users");
}
