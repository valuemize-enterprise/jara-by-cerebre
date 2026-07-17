import { prisma } from "@/lib/prisma";
import { getLicenceState } from "@/lib/licence";
import { WorkspacesTable } from "./WorkspacesTable";

export default async function CerebrePage() {
  const [workspaces, tiers] = await Promise.all([
    prisma.workspace.findMany({
      orderBy: { name: "asc" },
      include: { licence: { include: { tier: true } }, brandKit: { select: { id: true } } },
    }),
    prisma.licenceTier.findMany({ orderBy: { aiGenerationsPerMonth: "asc" } }),
  ]);

  const rows = workspaces.map(
    (w: {
      id: string;
      name: string;
      licence: { expiresAt: Date; status: string; tier: { name: string } } | null;
      brandKit: { id: string } | null;
    }) => {
      const hasCompletedOnboarding = w.brandKit !== null;
      if (!w.licence) {
        return { id: w.id, name: w.name, licenceStatus: "none" as const, tierName: null, expiresAt: null, hasCompletedOnboarding };
      }
      const state = getLicenceState(w.licence.expiresAt, w.licence.status as never);
      return {
        id: w.id,
        name: w.name,
        licenceStatus: (state.isRestricted ? "restricted" : "active") as "restricted" | "active",
        tierName: w.licence.tier.name,
        expiresAt: w.licence.expiresAt.toISOString(),
        hasCompletedOnboarding,
      };
    }
  );

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <div>
        <h1 className="font-display text-[22px] font-semibold text-white">Workspaces</h1>
        <p className="mt-1 text-[13.5px] text-white/50">
          Every client workspace and its licence status. Issue a new code or grant a top-up from
          here — activation itself happens on their side.
        </p>
      </div>

      <WorkspacesTable
        workspaces={rows}
        tiers={tiers.map((t: { id: string; name: string }) => ({ id: t.id, name: t.name }))}
      />
    </div>
  );
}
