"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { isValidEmailFormat } from "@/lib/validation";

export type ContactFormState = { error: string | null; success?: boolean };

/**
 * Bound with `.bind(null, contactId)` from the client — see
 * ContactForm.tsx. `contactId` is `null` for create, a real id for
 * edit. Group membership is synced by full replace (delete-then-
 * recreate) rather than diffed, which is simplest-correct for the
 * handful of groups a contact realistically belongs to.
 */
export async function upsertContactAction(
  contactId: string | null,
  _prev: ContactFormState,
  formData: FormData
): Promise<ContactFormState> {
  const session = await requireRole("manage_contacts");
  const workspaceId = session.user.workspaceId!;

  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const firstName = String(formData.get("firstName") ?? "").trim() || null;
  const lastName = String(formData.get("lastName") ?? "").trim() || null;
  const groupIds = formData.getAll("groupIds").map(String).filter(Boolean);
  const consentSource = String(formData.get("consentSource") ?? "").trim();
  const consentDateRaw = String(formData.get("consentDate") ?? "");

  if (!email || !isValidEmailFormat(email)) {
    return { error: "Enter a valid email address." };
  }

  if (!contactId) {
    const existing = await prisma.contact.findUnique({
      where: { workspaceId_email: { workspaceId, email } },
    });
    if (existing) {
      return { error: "A contact with that email already exists." };
    }
  } else {
    const existingContact = await prisma.contact.findFirst({
      where: { id: contactId, workspaceId },
    });
    if (!existingContact) {
      return { error: "Contact not found in this workspace." };
    }
    if (existingContact.email !== email) {
      const duplicate = await prisma.contact.findUnique({
        where: { workspaceId_email: { workspaceId, email } },
      });
      if (duplicate) {
        return { error: "A contact with that email already exists." };
      }
    }
  }

  const contact = contactId
    ? await prisma.contact.update({
        where: { id: contactId },
        data: { email, firstName, lastName },
      })
    : await prisma.contact.create({
        data: { workspaceId, email, firstName, lastName },
      });

  await prisma.contactGroupMembership.deleteMany({ where: { contactId: contact.id } });
  if (groupIds.length) {
    await prisma.contactGroupMembership.createMany({
      data: groupIds.map((groupId) => ({ contactId: contact.id, groupId })),
      skipDuplicates: true,
    });
  }

  const definitions = await prisma.customFieldDefinition.findMany({
    where: { workspaceId },
  });
  for (const def of definitions) {
    const raw = formData.get(`cf_${def.id}`);
    if (raw === null) continue;
    const value = String(raw).trim();
    if (!value) {
      await prisma.customFieldValue.deleteMany({
        where: { contactId: contact.id, definitionId: def.id },
      });
      continue;
    }
    await prisma.customFieldValue.upsert({
      where: { contactId_definitionId: { contactId: contact.id, definitionId: def.id } },
      update: { value },
      create: { contactId: contact.id, definitionId: def.id, value },
    });
  }

  if (consentSource) {
    await prisma.consentRecord.create({
      data: {
        contactId: contact.id,
        source: consentSource,
        channel: "email",
        consentedAt: consentDateRaw ? new Date(consentDateRaw) : new Date(),
      },
    });
  }

  await prisma.auditLog.create({
    data: {
      workspaceId,
      userId: session.user.id,
      action: contactId ? "contact.updated" : "contact.created",
      entityType: "Contact",
      entityId: contact.id,
      metadata: { email },
    },
  });

  revalidatePath("/contacts");
  return { error: null, success: true };
}

/** Manual suppression — distinct from a bounce or unsubscribe, both
 * of which Phase 6/7 will write automatically from Resend webhooks. */
export async function suppressContactAction(contactId: string) {
  const session = await requireRole("manage_contacts");
  const workspaceId = session.user.workspaceId!;

  const contact = await prisma.contact.findFirst({ where: { id: contactId, workspaceId } });
  if (!contact) return;

  await prisma.$transaction([
    prisma.contact.update({ where: { id: contactId }, data: { status: "SUPPRESSED" } }),
    prisma.suppressionEntry.upsert({
      where: { workspaceId_email: { workspaceId, email: contact.email } },
      update: { reason: "MANUAL" },
      create: { workspaceId, email: contact.email, reason: "MANUAL" },
    }),
    prisma.auditLog.create({
      data: {
        workspaceId,
        userId: session.user.id,
        action: "contact.suppressed",
        entityType: "Contact",
        entityId: contactId,
      },
    }),
  ]);

  revalidatePath("/contacts");
}

export async function reactivateContactAction(contactId: string) {
  const session = await requireRole("manage_contacts");
  const workspaceId = session.user.workspaceId!;

  const contact = await prisma.contact.findFirst({ where: { id: contactId, workspaceId } });
  if (!contact) return;

  await prisma.$transaction([
    prisma.contact.update({ where: { id: contactId }, data: { status: "ACTIVE" } }),
    prisma.suppressionEntry.deleteMany({ where: { workspaceId, email: contact.email } }),
    prisma.auditLog.create({
      data: {
        workspaceId,
        userId: session.user.id,
        action: "contact.reactivated",
        entityType: "Contact",
        entityId: contactId,
      },
    }),
  ]);

  revalidatePath("/contacts");
}
