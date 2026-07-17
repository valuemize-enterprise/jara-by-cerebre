import { prisma } from "@/lib/prisma";
import type { SuppressionReason } from "@prisma/client";

/**
 * Same shape as Phase 2's manual suppressContactAction, triggered
 * automatically by a real delivery signal (hard bounce, spam
 * complaint) instead of a person clicking a button. Idempotent —
 * upserting the SuppressionEntry means a contact that bounces twice
 * doesn't create duplicate rows or throw.
 */
export async function suppressContactAutomatically(
  contactId: string,
  reason: SuppressionReason
): Promise<void> {
  const contact = await prisma.contact.findUnique({ where: { id: contactId } });
  if (!contact || contact.status !== "ACTIVE") return; // already suppressed/unsubscribed — nothing to do

  await prisma.$transaction([
    prisma.contact.update({
      where: { id: contactId },
      data: { status: reason === "SPAM_COMPLAINT" ? "SUPPRESSED" : reason === "UNSUBSCRIBED" ? "UNSUBSCRIBED" : "BOUNCED" },
    }),
    prisma.suppressionEntry.upsert({
      where: { workspaceId_email: { workspaceId: contact.workspaceId, email: contact.email } },
      update: { reason },
      create: { workspaceId: contact.workspaceId, email: contact.email, reason },
    }),
  ]);
}
