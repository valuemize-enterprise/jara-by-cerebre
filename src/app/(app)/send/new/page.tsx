import Link from "next/link";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/permissions";
import { SendWizard } from "./SendWizard";

export default async function NewCampaignPage({
  searchParams,
}: {
  searchParams: { templateId?: string };
}) {
  const session = await requireRole("create_campaign");
  const workspaceId = session.user.workspaceId!;

  const [templates, groups] = await Promise.all([
    prisma.template.findMany({
      where: { workspaceId, status: { not: "ARCHIVED" } },
      orderBy: { updatedAt: "desc" },
      select: { id: true, name: true, compiledHtml: true, suggestedSubject: true },
    }),
    prisma.contactGroup.findMany({ where: { workspaceId }, orderBy: { name: "asc" } }),
  ]);

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <div>
        <Link href="/send" className="text-[12.5px] font-medium text-mist-500 hover:text-ink-900">
          ← Back to Send Centre
        </Link>
        <h1 className="mt-3 font-display text-[24px] font-semibold tracking-tightest text-ink-900">
          New campaign
        </h1>
      </div>

      <SendWizard
        templates={templates}
        groups={groups.map((g: { id: string; name: string }) => ({ id: g.id, name: g.name }))}
        canSend={can(session.user.role, "send_campaign")}
        preselectedTemplateId={searchParams.templateId ?? null}
      />
    </div>
  );
}
