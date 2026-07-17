"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";

export type GroupFormState = { error: string | null };

export async function createGroupAction(
  _prev: GroupFormState,
  formData: FormData
): Promise<GroupFormState> {
  const session = await requireRole("manage_contacts");
  const workspaceId = session.user.workspaceId!;

  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim() || null;

  if (!name) {
    return { error: "Give the group a name." };
  }

  const group = await prisma.contactGroup.create({
    data: { workspaceId, name, description },
  });

  await prisma.auditLog.create({
    data: {
      workspaceId,
      userId: session.user.id,
      action: "contact_group.created",
      entityType: "ContactGroup",
      entityId: group.id,
      metadata: { name },
    },
  });

  revalidatePath("/contacts/groups");
  return { error: null };
}

export async function deleteGroupAction(groupId: string) {
  const session = await requireRole("manage_contacts");
  const workspaceId = session.user.workspaceId!;

  const group = await prisma.contactGroup.findFirst({ where: { id: groupId, workspaceId } });
  if (!group) return;

  await prisma.contactGroup.delete({ where: { id: groupId } });

  await prisma.auditLog.create({
    data: {
      workspaceId,
      userId: session.user.id,
      action: "contact_group.deleted",
      entityType: "ContactGroup",
      entityId: groupId,
      metadata: { name: group.name },
    },
  });

  revalidatePath("/contacts/groups");
}
