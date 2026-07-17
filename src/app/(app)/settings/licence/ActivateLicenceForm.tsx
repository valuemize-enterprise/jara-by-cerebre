"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { activateLicenceAction } from "./actions";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

export function ActivateLicenceForm() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  async function handleActivate() {
    setIsBusy(true);
    setError(null);
    try {
      const result = await activateLicenceAction(code);
      if (!result.ok) {
        setError(result.error ?? "Something went wrong.");
        return;
      }
      setSuccess(true);
      setCode("");
      router.refresh();
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <Card className="p-6">
      <p className="text-[13px] font-medium text-ink-900">Activate a licence code</p>
      <p className="mt-1 text-[12.5px] text-mist-500">
        Paste the code Cerebre sent you — this verifies and activates instantly, no waiting.
      </p>
      <textarea
        value={code}
        onChange={(e) => setCode(e.target.value)}
        rows={3}
        placeholder="Paste your licence code here…"
        className="mt-3 w-full rounded-lg border border-mist-300/60 px-3.5 py-2.5 font-mono text-[12.5px] focus:border-brass focus:outline-none focus:ring-2 focus:ring-brass/25"
      />
      {error && (
        <div className="mt-3 rounded-lg border border-danger/30 bg-danger/5 px-3.5 py-2.5 text-[12.5px] text-danger">
          {error}
        </div>
      )}
      {success && (
        <div className="mt-3 rounded-lg border border-signal-300/50 bg-signal-50 px-3.5 py-2.5 text-[12.5px] text-signal-700">
          Licence activated.
        </div>
      )}
      <div className="mt-4">
        <Button variant="primary" size="sm" onClick={handleActivate} disabled={isBusy || !code.trim()}>
          {isBusy ? "Verifying…" : "Activate"}
        </Button>
      </div>
    </Card>
  );
}
