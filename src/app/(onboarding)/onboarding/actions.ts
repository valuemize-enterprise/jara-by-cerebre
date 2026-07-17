"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";

export type OnboardingResult = { ok: boolean; error?: string };

export type SocialLinksInput = {
  linkedin?: string;
  youtube?: string;
  instagram?: string;
  x?: string;
  facebook?: string;
  website?: string;
};

export async function completeOnboardingAction(input: {
  brandName: string;
  logoLightUrl: string | null;
  logoDarkUrl: string | null;
  colorPrimary: string;
  colorAccent: string;
  colorDark: string;
  colorLight: string;
  colorMuted: string;
  sendingDomain: string;
  legalDisclaimer: string;
  footerAddress: string;
  socialLinks: SocialLinksInput;
}): Promise<OnboardingResult> {
  const session = await requireRole("manage_brand");
  const workspaceId = session.user.workspaceId!;

  const existing = await prisma.brandKit.findUnique({ where: { workspaceId } });
  if (existing) {
    return { ok: false, error: "This workspace has already finished onboarding." };
  }

  if (!input.brandName.trim()) {
    return { ok: false, error: "Give your brand a name." };
  }
  if (!input.legalDisclaimer.trim()) {
    return { ok: false, error: "A legal disclaimer is required — it's included on every email." };
  }

  const cleanedSocialLinks = Object.fromEntries(
    Object.entries(input.socialLinks).filter(([, v]) => v && v.trim())
  );

  await prisma.brandKit.create({
    data: {
      workspaceId,
      brandName: input.brandName.trim(),
      logoLightUrl: input.logoLightUrl,
      logoDarkUrl: input.logoDarkUrl,
      colorPrimary: input.colorPrimary,
      colorAccent: input.colorAccent,
      colorDark: input.colorDark,
      colorLight: input.colorLight,
      colorMuted: input.colorMuted,
      sendingDomain: input.sendingDomain.trim() || null,
      legalDisclaimer: input.legalDisclaimer.trim(),
      footerAddress: input.footerAddress.trim() || null,
      socialLinks: Object.keys(cleanedSocialLinks).length > 0 ? cleanedSocialLinks : undefined,
    },
  });

  await prisma.auditLog.create({
    data: {
      workspaceId,
      userId: session.user.id,
      action: "workspace.onboarded",
      entityType: "BrandKit",
      metadata: { brandName: input.brandName.trim() },
    },
  });

  revalidatePath("/dashboard");
  revalidatePath("/onboarding");
  return { ok: true };
}
