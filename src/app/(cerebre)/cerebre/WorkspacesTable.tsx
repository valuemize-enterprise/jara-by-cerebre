"use client";

import { useState } from "react";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { IconPlus } from "@/components/ui/icons";
import { IssueLicenceModal } from "./IssueLicenceModal";
import { NewWorkspaceModal } from "./NewWorkspaceModal";

type WorkspaceRow = {
  id: string;
  name: string;
  licenceStatus: "none" | "active" | "restricted";
  tierName: string | null;
  expiresAt: string | null;
  hasCompletedOnboarding: boolean;
};

type Tier = { id: string; name: string };

export function WorkspacesTable({ workspaces, tiers }: { workspaces: WorkspaceRow[]; tiers: Tier[] }) {
  const [openFor, setOpenFor] = useState<WorkspaceRow | null>(null);
  const [creatingNew, setCreatingNew] = useState(false);

  return (
    <>
      <div className="mb-4 flex justify-end">
        <Button variant="primary" size="sm" onClick={() => setCreatingNew(true)}>
          <IconPlus className="h-4 w-4" /> New workspace
        </Button>
      </div>

      <Card className="bg-black">
        <table className="w-full">
          <thead>
            <tr className="border-b border-white/10 text-left text-[11.5px] font-semibold uppercase tracking-wide text-white/40">
              <th className="px-6 py-4">Workspace</th>
              <th className="px-0 py-4">Setup</th>
              <th className="px-0 py-4">Tier</th>
              <th className="px-0 py-4">Status</th>
              <th className="px-0 py-4">Expires</th>
              <th className="px-6 py-4 text-right">&nbsp;</th>
            </tr>
          </thead>
          <tbody>
            {workspaces.map((w) => (
              <tr key={w.id} className="border-b border-white/10 last:border-0">
                <td className="px-6 py-4 text-[13.5px] font-medium text-white">{w.name}</td>
                <td className="px-0 py-4">
                  <Badge tone={w.hasCompletedOnboarding ? "signal" : "brass"}>
                    {w.hasCompletedOnboarding ? "Complete" : "Pending"}
                  </Badge>
                </td>
                <td className="px-0 py-4">
                  {w.tierName ? <Badge tone="brass">{w.tierName}</Badge> : <span className="text-[12.5px] text-white/40">—</span>}
                </td>
                <td className="px-0 py-4">
                  <Badge tone={w.licenceStatus === "active" ? "signal" : w.licenceStatus === "restricted" ? "danger" : "mist"}>
                    {w.licenceStatus === "active" ? "Active" : w.licenceStatus === "restricted" ? "Restricted" : "No licence"}
                  </Badge>
                </td>
                <td className="px-0 py-4 text-[12.5px] text-white/60">
                  {w.expiresAt ? new Date(w.expiresAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—"}
                </td>
                <td className="px-6 py-4 text-right">
                  <Button variant="secondary" size="sm" onClick={() => setOpenFor(w)}>
                    Manage
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      {openFor && (
        <IssueLicenceModal
          workspaceId={openFor.id}
          workspaceName={openFor.name}
          tiers={tiers}
          onClose={() => setOpenFor(null)}
        />
      )}

      {creatingNew && <NewWorkspaceModal onClose={() => setCreatingNew(false)} />}
    </>
  );
}
