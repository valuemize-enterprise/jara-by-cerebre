import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { TemplatePreviewFrame } from "@/components/ui/TemplatePreviewFrame";
import { CATEGORY_LABELS, STYLE_PRESET_LABELS, friendlyTagLabel } from "@/lib/template-labels";
import { extractMergeTags } from "@/lib/template-renderer";
import { can } from "@/lib/permissions";
import type { TemplateCategory, StylePreset } from "@prisma/client";
import { IconLayers, IconSend, IconWand } from "@/components/ui/icons";

export default async function TemplateDetailPage({ params }: { params: { id: string } }) {
  const session = await requireRole("view_templates");

  const template = await prisma.template.findFirst({
    where: { id: params.id, workspaceId: session.user.workspaceId! },
    include: { versions: { orderBy: { createdAt: "desc" } } },
  });

  if (!template) notFound();

  const category = template.category as TemplateCategory;
  const stylePreset = template.stylePreset as StylePreset | null;
  const mergeTags = extractMergeTags(template.compiledHtml);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <Link href="/templates" className="text-[12.5px] font-medium text-mist-500 hover:text-ink-900">
        ← Back to Template Bank
      </Link>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_320px]">
        {/* Preview */}
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-mist-300/25 bg-paper-100 px-6 py-4">
            <h1 className="font-display text-[18px] font-semibold text-ink-900">{template.name}</h1>
            {can(session.user.role, "edit_template") && (
              <Link href={`/templates/${template.id}/edit`}>
                <Button variant="secondary" size="sm">
                  <IconWand className="h-3.5 w-3.5" /> Edit in Design Studio
                </Button>
              </Link>
            )}
          </div>
          <div className="bg-paper-100 py-8">
            <TemplatePreviewFrame html={template.compiledHtml} />
          </div>
        </Card>

        {/* Metadata sidebar */}
        <div className="space-y-5">
          <Card className="p-5">
            <div className="flex flex-wrap gap-2">
              <Badge tone="mist">{CATEGORY_LABELS[category]}</Badge>
              {stylePreset && (
                <Badge tone="brass">{STYLE_PRESET_LABELS[stylePreset]}</Badge>
              )}
            </div>
            <dl className="mt-4 space-y-3 text-[13px]">
              <div className="flex justify-between">
                <dt className="text-mist-500">Status</dt>
                <dd className="font-medium text-ink-900">
                  {template.status === "PUBLISHED" ? "Published" : template.status === "DRAFT" ? "Draft" : "Archived"}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-mist-500">Last updated</dt>
                <dd className="font-medium text-ink-900">
                  {new Date(template.updatedAt).toLocaleDateString("en-GB", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </dd>
              </div>
            </dl>
          </Card>

          <Card className="p-5">
            <h2 className="mb-1 font-display text-[14px] font-semibold text-ink-900">
              What this needs
            </h2>
            <p className="mb-3 text-[12.5px] text-mist-500">
              These fill in automatically from each recipient&rsquo;s
              contact details when you send.
            </p>
            {mergeTags.length === 0 ? (
              <p className="text-[12.5px] text-mist-500">
                Nothing — this template sends as-is.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {mergeTags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-md bg-paper-100 px-2.5 py-1 font-mono text-[11.5px] text-ink-700"
                  >
                    {friendlyTagLabel(tag)}
                  </span>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-5">
            <Link href={`/send/new?templateId=${template.id}`}>
              <Button variant="primary" size="md" className="w-full">
                <IconSend className="h-4 w-4" /> Use this template
              </Button>
            </Link>
            <p className="mt-2.5 text-center text-[12px] text-mist-500">
              Opens the Send Centre with this template pre-selected.
            </p>
          </Card>

          <Card className="p-5">
            <h2 className="mb-3 font-display text-[14px] font-semibold text-ink-900">
              Version history
            </h2>
            {template.versions.length === 0 ? (
              <div className="flex items-start gap-3 text-[12.5px] text-mist-500">
                <IconLayers className="mt-0.5 h-4 w-4 flex-shrink-0" />
                <span>No revisions yet — edits you save in the Design Studio will show up here.</span>
              </div>
            ) : (
              <ul className="space-y-2 text-[12.5px]">
                {template.versions.map((v: { id: string; createdAt: Date; note: string | null }) => (
                  <li key={v.id} className="flex justify-between text-ink-700">
                    <span>{v.note ?? "Revision"}</span>
                    <span className="text-mist-500">
                      {new Date(v.createdAt).toLocaleDateString("en-GB")}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
