import Link from "next/link";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { getLicenceState } from "@/lib/licence";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { ActivateLicenceForm } from "./ActivateLicenceForm";

export default async function LicenceSettingsPage() {
  const session = await requireRole("activate_licence");
  const workspaceId = session.user.workspaceId!;

  const licence = await prisma.licence.findUnique({
    where: { workspaceId },
    include: { tier: true },
  });

  const state = licence ? getLicenceState(licence.expiresAt, licence.status) : null;

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <div>
        <Link href="/settings/users" className="text-[12.5px] font-medium text-mist-500 hover:text-ink-900">
          ← Settings
        </Link>
        <h1 className="mt-3 font-display text-[24px] font-semibold tracking-tightest text-ink-900">
          Licence
        </h1>
        <p className="mt-1 text-[13.5px] text-mist-700">
          Your subscription status and renewal.
        </p>
      </div>

      <Card className="p-6">
        {!licence ? (
          <p className="text-[13px] text-mist-500">No licence activated yet.</p>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-[13px] text-ink-700">Tier</span>
              <Badge tone="brass">{licence.tier.name}</Badge>
            </div>
            <div className="flex items-center justify-between border-t border-mist-300/20 pt-4">
              <span className="text-[13px] text-ink-700">Status</span>
              <Badge tone={state?.isRestricted ? "danger" : "signal"}>
                {state?.isRestricted ? "Restricted" : "Active"}
              </Badge>
            </div>
            <div className="flex items-center justify-between border-t border-mist-300/20 pt-4">
              <span className="text-[13px] text-ink-700">Expires</span>
              <span className="text-[13px] font-medium text-ink-900">
                {licence.expiresAt.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}
              </span>
            </div>
            <div className="flex items-center justify-between border-t border-mist-300/20 pt-4">
              <span className="text-[13px] text-ink-700">AI generations / month</span>
              <span className="font-mono text-[13px] text-ink-900">
                {licence.tier.aiGenerationsPerMonth}
                {licence.bonusAiGenerations > 0 && (
                  <span className="text-signal-700"> +{licence.bonusAiGenerations} bonus</span>
                )}
              </span>
            </div>
          </div>
        )}
      </Card>

      <ActivateLicenceForm />
    </div>
  );
}
