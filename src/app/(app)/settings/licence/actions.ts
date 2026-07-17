"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { verifyLicenceCode } from "@/lib/licensing/verify";

export type ActivateResult = { ok: boolean; error?: string };

export async function activateLicenceAction(code: string): Promise<ActivateResult> {
  const session = await requireRole("activate_licence");
  const workspaceId = session.user.workspaceId!;

  if (!code.trim()) {
    return { ok: false, error: "Paste your licence code first." };
  }

  const result = verifyLicenceCode(code.trim());
  if (!result.valid) {
    return { ok: false, error: result.reason };
  }

  if (result.payload.workspaceId !== workspaceId) {
    return { ok: false, error: "This licence code was issued for a different workspace." };
  }

  const tier = await prisma.licenceTier.findUnique({ where: { name: result.payload.tierName } });
  if (!tier) {
    return { ok: false, error: `Unknown tier "${result.payload.tierName}" in this licence code.` };
  }

  const expiresAt = new Date(result.payload.expiresAt);
  if (isNaN(expiresAt.getTime())) {
    return { ok: false, error: "This licence code has an invalid expiry date." };
  }

  await prisma.licence.upsert({
    where: { workspaceId },
    update: {
      tierId: tier.id,
      signedCode: code.trim(),
      issuedAt: new Date(result.payload.issuedAt),
      expiresAt,
      status: "ACTIVE",
      bonusAiGenerations: 0, // a fresh activation resets any prior top-up — new cycle, new allowance
    },
    create: {
      workspaceId,
      tierId: tier.id,
      signedCode: code.trim(),
      issuedAt: new Date(result.payload.issuedAt),
      expiresAt,
      status: "ACTIVE",
    },
  });

  await prisma.auditLog.create({
    data: {
      workspaceId,
      userId: session.user.id,
      action: "licence.activated",
      entityType: "Licence",
      metadata: { tierName: tier.name, expiresAt: expiresAt.toISOString() },
    },
  });

  revalidatePath("/settings/licence");
  revalidatePath("/dashboard");
  return { ok: true };
}
