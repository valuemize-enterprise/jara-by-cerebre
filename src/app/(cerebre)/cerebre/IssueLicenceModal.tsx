"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { issueLicenceAction, grantTopUpAction } from "./actions";
import { Button } from "@/components/ui/Button";

type Tier = { id: string; name: string };

export function IssueLicenceModal({
  workspaceId,
  workspaceName,
  tiers,
  onClose,
}: {
  workspaceId: string;
  workspaceName: string;
  tiers: Tier[];
  onClose: () => void;
}) {
  const router = useRouter();
  const [tierId, setTierId] = useState(tiers[0]?.id ?? "");
  const [durationMonths, setDurationMonths] = useState(12);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [generatedCode, setGeneratedCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [topUpAmount, setTopUpAmount] = useState(10);
  const [topUpResult, setTopUpResult] = useState<string | null>(null);

  useEffect(() => {
    function onKey(e: KeyboardEvent) { if (e.key === "Escape") onClose(); }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function handleIssue() {
    setIsBusy(true);
    setError(null);
    try {
      const result = await issueLicenceAction(workspaceId, tierId, durationMonths);
      if (!result.ok) {
        setError(result.error ?? "Something went wrong.");
        return;
      }
      setGeneratedCode(result.code ?? null);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setIsBusy(false);
    }
  }

  async function handleTopUp() {
    setIsBusy(true);
    setError(null);
    try {
      const result = await grantTopUpAction(workspaceId, topUpAmount);
      if (!result.ok) {
        setError(result.error ?? "Something went wrong.");
        return;
      }
      setTopUpResult(`Granted +${topUpAmount} generations.`);
      router.refresh();
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setIsBusy(false);
    }
  }

  function copyCode() {
    if (!generatedCode) return;
    navigator.clipboard.writeText(generatedCode).then(
      () => { setCopied(true); setTimeout(() => setCopied(false), 2000); },
      () => {}
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-900/70 p-6" onClick={onClose}>
      <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-elevated" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h3 className="font-display text-[16px] font-semibold text-ink-900">{workspaceName}</h3>
          <button onClick={onClose} className="text-[13px] font-medium text-mist-500 hover:text-ink-900">
            Close
          </button>
        </div>

        {!generatedCode ? (
          <div className="mt-5 space-y-4">
            <div>
              <label className="mb-1.5 block text-[12.5px] font-medium text-ink-700">Tier</label>
              <select
                value={tierId}
                onChange={(e) => setTierId(e.target.value)}
                className="w-full rounded-lg border border-mist-300/60 bg-white px-3.5 py-2.5 text-[13.5px] focus:border-brass focus:outline-none focus:ring-2 focus:ring-brass/25"
              >
                {tiers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-[12.5px] font-medium text-ink-700">Duration (months)</label>
              <input
                type="number"
                min={1}
                value={durationMonths}
                onChange={(e) => setDurationMonths(Number(e.target.value))}
                className="w-full rounded-lg border border-mist-300/60 px-3.5 py-2.5 text-[13.5px] focus:border-brass focus:outline-none focus:ring-2 focus:ring-brass/25"
              />
            </div>
            {error && (
              <div className="rounded-lg border border-danger/30 bg-danger/5 px-3.5 py-2.5 text-[12.5px] text-danger">
                {error}
              </div>
            )}
            <Button variant="primary" size="sm" onClick={handleIssue} disabled={isBusy || !tierId}>
              {isBusy ? "Signing…" : "Generate licence code"}
            </Button>

            <div className="border-t border-mist-300/25 pt-4">
              <p className="text-[12.5px] font-medium text-ink-700">Or grant a top-up</p>
              <div className="mt-2 flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  value={topUpAmount}
                  onChange={(e) => setTopUpAmount(Number(e.target.value))}
                  className="w-24 rounded-lg border border-mist-300/60 px-3 py-2 text-[13px] focus:border-brass focus:outline-none focus:ring-2 focus:ring-brass/25"
                />
                <span className="text-[12.5px] text-mist-500">extra AI generations this cycle</span>
                <Button variant="secondary" size="sm" onClick={handleTopUp} disabled={isBusy}>
                  Grant
                </Button>
              </div>
              {topUpResult && <p className="mt-2 text-[12.5px] text-signal-700">{topUpResult}</p>}
            </div>
          </div>
        ) : (
          <div className="mt-5">
            <p className="text-[12.5px] text-mist-600">
              Send this code to the client — they activate it themselves from Settings → Licence.
            </p>
            <div className="mt-3 break-all rounded-lg bg-paper-100 p-3 font-mono text-[11.5px] text-ink-900">
              {generatedCode}
            </div>
            <div className="mt-3 flex items-center gap-3">
              <Button variant="primary" size="sm" onClick={copyCode}>
                {copied ? "Copied" : "Copy code"}
              </Button>
              <button onClick={onClose} className="text-[12.5px] font-medium text-mist-700 hover:text-ink-900">
                Done
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
