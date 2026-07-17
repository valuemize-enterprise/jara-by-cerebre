"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { createWorkspaceAction } from "./actions";
import { Button } from "@/components/ui/Button";

export function NewWorkspaceModal({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [workspaceName, setWorkspaceName] = useState("");
  const [adminName, setAdminName] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    function onKey(e: KeyboardEvent) { if (e.key === "Escape") onClose(); }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function handleCreate() {
    setIsBusy(true);
    setError(null);
    try {
      const result = await createWorkspaceAction(workspaceName, adminName, adminEmail);
      if (!result.ok) {
        setError(result.error ?? "Something went wrong.");
        return;
      }
      setSuccess(true);
      router.refresh();
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-900/70 p-6" onClick={onClose}>
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-elevated" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h3 className="font-display text-[16px] font-semibold text-ink-900">New workspace</h3>
          <button onClick={onClose} className="text-[13px] font-medium text-mist-500 hover:text-ink-900">
            Close
          </button>
        </div>

        {success ? (
          <div className="mt-5">
            <p className="text-[13px] text-signal-700">
              Workspace created. A welcome email with a temporary password went to {adminEmail} —
              they&rsquo;ll be guided through setting up their brand on first sign-in.
            </p>
            <div className="mt-4">
              <Button variant="primary" size="sm" onClick={onClose}>
                Done
              </Button>
            </div>
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            <div>
              <label className="mb-1.5 block text-[12.5px] font-medium text-ink-700">Workspace name</label>
              <input
                value={workspaceName}
                onChange={(e) => setWorkspaceName(e.target.value)}
                placeholder="e.g. Acme Capital"
                className="w-full rounded-lg border border-mist-300/60 px-3.5 py-2.5 text-[13.5px] focus:border-brass focus:outline-none focus:ring-2 focus:ring-brass/25"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-[12.5px] font-medium text-ink-700">First Admin&rsquo;s name</label>
              <input
                value={adminName}
                onChange={(e) => setAdminName(e.target.value)}
                className="w-full rounded-lg border border-mist-300/60 px-3.5 py-2.5 text-[13.5px] focus:border-brass focus:outline-none focus:ring-2 focus:ring-brass/25"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-[12.5px] font-medium text-ink-700">Their email</label>
              <input
                type="email"
                value={adminEmail}
                onChange={(e) => setAdminEmail(e.target.value)}
                className="w-full rounded-lg border border-mist-300/60 px-3.5 py-2.5 text-[13.5px] focus:border-brass focus:outline-none focus:ring-2 focus:ring-brass/25"
              />
            </div>
            {error && (
              <div className="rounded-lg border border-danger/30 bg-danger/5 px-3.5 py-2.5 text-[12.5px] text-danger">
                {error}
              </div>
            )}
            <Button
              variant="primary"
              size="sm"
              onClick={handleCreate}
              disabled={isBusy || !workspaceName.trim() || !adminName.trim() || !adminEmail.trim()}
            >
              {isBusy ? "Creating…" : "Create workspace"}
            </Button>
            <p className="text-[11.5px] text-mist-500">
              No licence is issued yet — do that separately once the workspace exists.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
