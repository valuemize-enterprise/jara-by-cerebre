"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { compileForWorkspace } from "@/lib/template-compile-service";
import { validateImageBeforeUpload } from "@/lib/media-limits";
import type { CompositionBlock } from "@/lib/template-renderer";
import type { TemplateCategory } from "@prisma/client";

export type SaveResult = { error: string | null };

/** legal_disclaimer and unsubscribe_footer are compliance-required
 * on every template — the UI already disables removing them (see
 * DesignStudio.tsx), but a client-side restriction is UX, not
 * enforcement. This is the real check. Note this isn't the *only*
 * backstop — content-lint.ts has hard-blocked sending anything with
 * no unsubscribe link since Phase 6 regardless of what happens here.
 * This just catches the problem at save time instead of send time. */
async function assertComplianceBlocksPresent(composition: CompositionBlock[]): Promise<string | null> {
  const requiredBlocks = await prisma.block.findMany({
    where: { type: { in: ["legal_disclaimer", "unsubscribe_footer"] } },
  });
  const presentBlockIds = new Set(composition.map((c) => c.blockId));
  const missing = requiredBlocks.filter((b: { id: string; label: string }) => !presentBlockIds.has(b.id));
  if (missing.length === 0) return null;
  return `This template is missing required blocks: ${missing.map((b: { label: string }) => b.label).join(", ")}. These can't be removed.`;
}

export async function saveTemplateAction(
  templateId: string,
  composition: CompositionBlock[],
  note: string
): Promise<SaveResult> {
  const session = await requireRole("edit_template");
  const workspaceId = session.user.workspaceId!;

  const template = await prisma.template.findFirst({ where: { id: templateId, workspaceId } });
  if (!template) return { error: "That template couldn't be found." };

  const complianceError = await assertComplianceBlocksPresent(composition);
  if (complianceError) return { error: complianceError };

  const compiledHtml = await compileForWorkspace(workspaceId, composition);

  await prisma.$transaction([
    prisma.template.update({
      where: { id: templateId },
      data: { composition: composition as any, compiledHtml },
    }),
    prisma.templateVersion.create({
      data: {
        templateId,
        composition: composition as any,
        compiledHtml,
        note: note.trim() || null,
      },
    }),
    prisma.auditLog.create({
      data: {
        workspaceId,
        userId: session.user.id,
        action: "template.edited",
        entityType: "Template",
        entityId: templateId,
      },
    }),
  ]);

  revalidatePath(`/templates/${templateId}`);
  revalidatePath(`/templates/${templateId}/edit`);
  revalidatePath("/templates");
  return { error: null };
}

export type SaveAsNewResult = { error: string | null; newTemplateId: string | null };

export async function saveAsNewTemplateAction(
  sourceTemplateId: string,
  newName: string,
  composition: CompositionBlock[]
): Promise<SaveAsNewResult> {
  const session = await requireRole("create_template");
  const workspaceId = session.user.workspaceId!;

  const name = newName.trim();
  if (!name) return { error: "Give the new template a name.", newTemplateId: null };

  const source = await prisma.template.findFirst({
    where: { id: sourceTemplateId, workspaceId },
  });
  if (!source) return { error: "The original template couldn't be found.", newTemplateId: null };

  const compiledHtml = await compileForWorkspace(workspaceId, composition);

  const created = await prisma.template.create({
    data: {
      workspaceId,
      name,
      category: source.category,
      stylePreset: source.stylePreset,
      status: "DRAFT",
      source: "MANUAL",
      composition: composition as any,
      compiledHtml,
      createdById: session.user.id,
    },
  });

  await prisma.auditLog.create({
    data: {
      workspaceId,
      userId: session.user.id,
      action: "template.duplicated",
      entityType: "Template",
      entityId: created.id,
      metadata: { fromTemplateId: sourceTemplateId, name },
    },
  });

  revalidatePath("/templates");
  return { error: null, newTemplateId: created.id };
}

export type CreateBlankResult = { error: string | null; newTemplateId: string | null };

export async function createBlankTemplateAction(
  name: string,
  category: TemplateCategory
): Promise<CreateBlankResult> {
  const session = await requireRole("create_template");
  const workspaceId = session.user.workspaceId!;

  const trimmedName = name.trim();
  if (!trimmedName) return { error: "Give the template a name.", newTemplateId: null };

  const compiledHtml = await compileForWorkspace(workspaceId, []);

  const created = await prisma.template.create({
    data: {
      workspaceId,
      name: trimmedName,
      category: category,
      status: "DRAFT",
      source: "MANUAL",
      composition: [],
      compiledHtml,
      createdById: session.user.id,
    },
  });

  await prisma.auditLog.create({
    data: {
      workspaceId,
      userId: session.user.id,
      action: "template.created",
      entityType: "Template",
      entityId: created.id,
      metadata: { name: trimmedName },
    },
  });

  revalidatePath("/templates");
  return { error: null, newTemplateId: created.id };
}

export type MediaSummary = {
  id: string;
  filename: string;
  mimeType: string;
  size: number;
  altText: string | null;
  createdAt: string;
};

export async function listMediaAction(): Promise<MediaSummary[]> {
  const session = await requireRole("edit_template");
  const assets = await prisma.mediaAsset.findMany({
    where: { workspaceId: session.user.workspaceId! },
    orderBy: { createdAt: "desc" },
    select: { id: true, filename: true, mimeType: true, size: true, altText: true, createdAt: true },
  });
  return assets.map((a: { id: string; filename: string; mimeType: string; size: number; altText: string | null; createdAt: Date }) => ({
    ...a,
    createdAt: a.createdAt.toISOString(),
  }));
}

export type UploadMediaResult =
  | { ok: true; asset: MediaSummary }
  | { ok: false; error: string };

export async function uploadMediaAction(formData: FormData): Promise<UploadMediaResult> {
  const session = await requireRole("edit_template");
  const workspaceId = session.user.workspaceId!;

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return { ok: false, error: "No file was uploaded." };
  }

  const validationError = validateImageBeforeUpload(file);
  if (validationError) return { ok: false, error: validationError };

  const altText = String(formData.get("altText") ?? "").trim() || null;
  const buffer = Buffer.from(await file.arrayBuffer());

  const asset = await prisma.mediaAsset.create({
    data: {
      workspaceId,
      filename: file.name,
      mimeType: file.type,
      data: buffer,
      size: file.size,
      altText,
    },
    select: { id: true, filename: true, mimeType: true, size: true, altText: true, createdAt: true },
  });

  await prisma.auditLog.create({
    data: {
      workspaceId,
      userId: session.user.id,
      action: "media.uploaded",
      entityType: "MediaAsset",
      entityId: asset.id,
      metadata: { filename: asset.filename, size: asset.size },
    },
  });

  return { ok: true, asset: { ...asset, createdAt: asset.createdAt.toISOString() } };
}
