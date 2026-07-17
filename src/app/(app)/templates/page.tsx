import Link from "next/link";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { TemplateGallery } from "./TemplateGallery";
import { isRecentlyPublished } from "@/lib/template-labels";
import { can } from "@/lib/permissions";
import { Button } from "@/components/ui/Button";
import { IconPlus, IconSparkles } from "@/components/ui/icons";
import type { TemplateCategory, StylePreset, TemplateStatus } from "@prisma/client";

export default async function TemplatesPage() {
  const session = await requireRole("view_templates");

  // Published templates are what everyone browses; a workspace's own
  // drafts show up too (with a Draft badge — see TemplateGallery) so
  // creating a new template never feels like it vanished. Archived
  // templates are excluded — they're retired, not misplaced.
  const templates = await prisma.template.findMany({
    where: { workspaceId: session.user.workspaceId!, status: { not: "ARCHIVED" } },
    orderBy: { updatedAt: "desc" },
  });

  const cards = templates.map(
    (t: {
      id: string;
      name: string;
      category: TemplateCategory;
      stylePreset: StylePreset | null;
      status: TemplateStatus;
      compiledHtml: string;
      updatedAt: Date;
    }) => ({
      id: t.id,
      name: t.name,
      category: t.category,
      stylePreset: t.stylePreset,
      status: t.status,
      compiledHtml: t.compiledHtml,
      isNew: isRecentlyPublished(t.updatedAt),
    })
  );

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-[24px] font-semibold tracking-tightest text-ink-900">
            Template Bank
          </h1>
          <p className="mt-1 text-[13.5px] text-mist-700">
            Ready-to-send, on-brand emails. Pick one to see exactly what it
            looks like and what details it needs.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {can(session.user.role, "generate_ai_template") && (
            <Link href="/ai-studio">
              <Button variant="secondary" size="sm">
                <IconSparkles className="h-4 w-4" /> Generate with AI
              </Button>
            </Link>
          )}
          {can(session.user.role, "create_template") && (
            <Link href="/templates/new">
              <Button variant="primary" size="sm">
                <IconPlus className="h-4 w-4" /> New template
              </Button>
            </Link>
          )}
        </div>
      </div>

      <TemplateGallery templates={cards} />
    </div>
  );
}
