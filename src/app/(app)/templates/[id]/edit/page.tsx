import { notFound } from "next/navigation";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { DesignStudio, type BlockDef } from "./DesignStudio";
import type { CompositionBlock, BrandKitLike } from "@/lib/template-renderer";

export default async function TemplateEditPage({ params }: { params: { id: string } }) {
  const session = await requireRole("edit_template");
  const workspaceId = session.user.workspaceId!;

  const [template, blocks, brandKit, customFields] = await Promise.all([
    prisma.template.findFirst({ where: { id: params.id, workspaceId } }),
    prisma.block.findMany({ orderBy: { label: "asc" } }),
    prisma.brandKit.findUnique({ where: { workspaceId } }),
    prisma.customFieldDefinition.findMany({ where: { workspaceId }, orderBy: { createdAt: "asc" } }),
  ]);

  if (!template || !brandKit) notFound();

  const blockDefs: BlockDef[] = blocks.map(
    (b: { id: string; type: string; label: string; slotSchema: unknown; htmlPartial: string }) => ({
      id: b.id,
      type: b.type,
      label: b.label,
      slotSchema: b.slotSchema,
      htmlPartial: b.htmlPartial,
    })
  );

  return (
    <div className="-mx-8 -my-8 h-[calc(100vh-4rem)]">
      <DesignStudio
        templateId={template.id}
        templateName={template.name}
        initialComposition={template.composition as unknown as CompositionBlock[]}
        allBlocks={blockDefs}
        brand={brandKit as unknown as BrandKitLike}
        customFields={customFields.map((f: { key: string; label: string }) => ({ key: f.key, label: f.label }))}
      />
    </div>
  );
}
