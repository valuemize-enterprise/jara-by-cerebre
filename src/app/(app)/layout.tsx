import { redirect } from "next/navigation";
import { Sidebar } from "@/components/shell/Sidebar";
import { Topbar } from "@/components/shell/Topbar";
import { LicenceBanner } from "@/components/shell/LicenceBanner";
import { requireSession } from "@/lib/session";
import { can } from "@/lib/permissions";
import { getLicenceState } from "@/lib/licence";
import { prisma } from "@/lib/prisma";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await requireSession();
  const { user } = session;

  // Cerebre's own SUPER_ADMIN role is intentionally not tied to a
  // workspace and gets none of this client-facing shell — that
  // boundary is the actual implementation of "Cerebre doesn't see
  // your data." Their real portal (Phase 9) lives in its own route
  // group with its own layout and guard — see src/app/(cerebre)/ —
  // deliberately not nested in this workspace-shaped layout.
  if (!user.workspaceId) {
    redirect("/cerebre");
  }

  const [workspace, monthlyGenerations] = await Promise.all([
    prisma.workspace.findUniqueOrThrow({
      where: { id: user.workspaceId },
      include: { brandKit: true, licence: { include: { tier: true } } },
    }),
    prisma.aIGeneration.count({
      where: {
        workspaceId: user.workspaceId,
        createdAt: { gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1) },
      },
    }),
  ]);

  const licenceState = workspace.licence
    ? getLicenceState(workspace.licence.expiresAt, workspace.licence.status)
    : null;

  // A workspace with no BrandKit yet hasn't finished onboarding —
  // see src/app/(onboarding)/. Only the role that could actually
  // complete it gets redirected; other roles just see the app with
  // Topbar's existing workspace.name fallback until their Admin
  // finishes setup, rather than a special "waiting" state for what
  // should be a brief, rare window.
  if (!workspace.brandKit && can(user.role, "manage_brand")) {
    redirect("/onboarding");
  }

  return (
    <div className="flex h-screen overflow-hidden bg-paper-100">
      <Sidebar
        showSettings={can(user.role, "manage_users")}
        showContacts={can(user.role, "manage_contacts")}
        showTemplates={can(user.role, "view_templates")}
        showAIStudio={can(user.role, "generate_ai_template")}
        showSendCentre={can(user.role, "create_campaign")}
        showAnalytics={can(user.role, "view_analytics")}
        showApprovals={can(user.role, "approve_campaign")}
        showAuditLog={can(user.role, "view_audit_log")}
        workspaceLogoUrl={workspace.brandKit?.logoLightUrl}
      />
      <div className="flex flex-1 flex-col overflow-hidden">
        <Topbar
          workspaceName={workspace.brandKit?.brandName ?? workspace.name}
          tierName={workspace.licence?.tier.name ?? "No licence"}
          userName={user.name ?? user.email ?? "Account"}
          aiUsed={monthlyGenerations}
          aiQuota={workspace.licence?.tier.aiGenerationsPerMonth ?? 0}
        />
        {licenceState && <LicenceBanner state={licenceState} />}
        <main className="flex-1 overflow-y-auto px-8 py-8">{children}</main>
      </div>
    </div>
  );
}
