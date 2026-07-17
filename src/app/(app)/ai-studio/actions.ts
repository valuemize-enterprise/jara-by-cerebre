"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { compileForWorkspace } from "@/lib/template-compile-service";
import { generateVariantsForWorkspace } from "@/lib/ai/generate-variants";
import { getAIQuotaStatus } from "@/lib/ai/quota";
import { extractTextFromPdf } from "@/lib/ai/extract-pdf";
import { validatePastedText, validatePdfFile } from "@/lib/ai/input-limits";
import { AIStudioNotConfiguredError } from "@/lib/ai/anthropic-client";
import type { AIInputType, StylePreset } from "@prisma/client";

export type GenerateVariantsResult =
  | {
      ok: true;
      results: { templateId: string; name: string; stylePreset: StylePreset; compiledHtml: string }[];
      warnings: string[];
    }
  | { ok: false; error: string };

export async function generateVariantsAction(formData: FormData): Promise<GenerateVariantsResult> {
  const session = await requireRole("generate_ai_template");
  const workspaceId = session.user.workspaceId!;

  const quota = await getAIQuotaStatus(workspaceId);
  if (!quota.canGenerate) {
    return { ok: false, error: quota.blockedReason ?? "AI generation isn't available right now." };
  }

  const pastedText = String(formData.get("pastedText") ?? "").trim();
  const file = formData.get("file");

  let sourceText: string;
  let inputType: AIInputType;

  if (file instanceof File && file.size > 0) {
    const fileError = validatePdfFile(file);
    if (fileError) return { ok: false, error: fileError };
    try {
      const buffer = Buffer.from(await file.arrayBuffer());
      sourceText = await extractTextFromPdf(buffer);
    } catch {
      return { ok: false, error: "Couldn't read that PDF — it may be scanned, encrypted, or corrupted." };
    }
    inputType = "PDF_UPLOAD";
  } else {
    sourceText = pastedText;
    inputType = "PASTED_TEXT";
  }

  const textError = validatePastedText(sourceText);
  if (textError) return { ok: false, error: textError };

  const brandKit = await prisma.brandKit.findUnique({ where: { workspaceId } });
  if (!brandKit) return { ok: false, error: "This workspace doesn't have brand settings configured yet." };

  let generation;
  try {
    generation = await generateVariantsForWorkspace(brandKit.brandName, sourceText);
  } catch (err) {
    if (err instanceof AIStudioNotConfiguredError) {
      return { ok: false, error: err.message };
    }
    return { ok: false, error: "Something went wrong generating your variants. Please try again." };
  }

  if (generation.variants.length === 0) {
    return {
      ok: false,
      error: generation.warnings[0] ?? "The AI couldn't produce any usable variants from that input — try adding more detail.",
    };
  }

  const created: { templateId: string; name: string; stylePreset: StylePreset; compiledHtml: string }[] = [];

  for (const variant of generation.variants) {
    const compiledHtml = await compileForWorkspace(workspaceId, variant.composition);
    const template = await prisma.template.create({
      data: {
        workspaceId,
        name: variant.templateName,
        category: "GENERAL",
        stylePreset: variant.stylePreset,
        status: "DRAFT",
        source: "AI_GENERATED",
        composition: variant.composition as any,
        compiledHtml,
        suggestedSubject: variant.subjectLine || null,
        suggestedPreviewText: variant.previewText || null,
        createdById: session.user.id,
      },
    });
    created.push({ templateId: template.id, name: template.name, stylePreset: variant.stylePreset, compiledHtml });
  }

  await prisma.aIGeneration.create({
    data: {
      workspaceId,
      inputType,
      // Truncated, never the full source text — this is an audit
      // trail of "AI was used, roughly on what," not a copy of
      // potentially sensitive client communications.
      inputSummary: sourceText.slice(0, 200) + (sourceText.length > 200 ? "…" : ""),
      variantsProduced: created.length,
      stylePresetsUsed: created.map((c) => c.stylePreset),
    },
  });

  await prisma.auditLog.create({
    data: {
      workspaceId,
      userId: session.user.id,
      action: "ai.generated",
      entityType: "Template",
      metadata: { count: created.length, inputType },
    },
  });

  revalidatePath("/templates");
  revalidatePath("/ai-studio");
  revalidatePath("/dashboard");

  return { ok: true, results: created, warnings: generation.warnings };
}
