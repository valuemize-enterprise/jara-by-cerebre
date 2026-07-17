"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { slugify } from "@/lib/slug";
import type { CustomFieldType } from "@prisma/client";

export type FieldFormState = { error: string | null };

const ALLOWED_TYPES: CustomFieldType[] = ["TEXT", "NUMBER", "DATE"];

export async function createFieldAction(
  _prev: FieldFormState,
  formData: FormData
): Promise<FieldFormState> {
  const session = await requireRole("manage_contacts");
  const workspaceId = session.user.workspaceId!;

  const label = String(formData.get("label") ?? "").trim();
  const fieldType = String(formData.get("fieldType") ?? "TEXT") as CustomFieldType;

  if (!label) {
    return { error: "Give the field a name." };
  }
  if (!ALLOWED_TYPES.includes(fieldType)) {
    return { error: "Choose a valid field type." };
  }

  const key = slugify(label);
  if (!key) {
    return { error: "That name can't be turned into a usable field key — try adding a letter or number." };
  }

  const existing = await prisma.customFieldDefinition.findUnique({
    where: { workspaceId_key: { workspaceId, key } },
  });
  if (existing) {
    return { error: "A field with that name already exists." };
  }

  const def = await prisma.customFieldDefinition.create({
    data: { workspaceId, key, label, fieldType },
  });

  await prisma.auditLog.create({
    data: {
      workspaceId,
      userId: session.user.id,
      action: "custom_field.created",
      entityType: "CustomFieldDefinition",
      entityId: def.id,
      metadata: { label, key, fieldType },
    },
  });

  revalidatePath("/contacts/fields");
  return { error: null };
}

export async function deleteFieldAction(fieldId: string) {
  const session = await requireRole("manage_contacts");
  const workspaceId = session.user.workspaceId!;

  const def = await prisma.customFieldDefinition.findFirst({
    where: { id: fieldId, workspaceId },
  });
  if (!def) return;

  // Cascades to CustomFieldValue rows via the schema's onDelete: Cascade —
  // deleting a field deletes every contact's value for it. Irreversible;
  // the UI confirms before calling this.
  await prisma.customFieldDefinition.delete({ where: { id: fieldId } });

  await prisma.auditLog.create({
    data: {
      workspaceId,
      userId: session.user.id,
      action: "custom_field.deleted",
      entityType: "CustomFieldDefinition",
      entityId: fieldId,
      metadata: { label: def.label, key: def.key },
    },
  });

  revalidatePath("/contacts/fields");
}
