"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { sendCampaignAction } from "../new/actions";
import { Button } from "@/components/ui/Button";
import { IconSend } from "@/components/ui/icons";

export function SendApprovedButton({ campaignId }: { campaignId: string }) {
  const router = useRouter();
  const [isBusy, setIsBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSend() {
    setIsBusy(true);
    setError(null);
    try {
      const res = await sendCampaignAction(campaignId);
      setIsBusy(false);
      if (!res.ok) {
        setError(res.error ?? "Something went wrong.");
        return;
      }
      setResult(res.summary ?? "Sent.");
      router.refresh();
    } catch {
      setError("Something went wrong. Please try again.");
      setIsBusy(false);
    }
  }

  if (result) {
    return <p className="text-[13px] font-medium text-signal-700">{result}</p>;
  }

  return (
    <div>
      <Button variant="primary" size="sm" onClick={handleSend} disabled={isBusy}>
        <IconSend className="h-3.5 w-3.5" /> {isBusy ? "Sending…" : "Send now — approved"}
      </Button>
      {error && <p className="mt-2 text-[12px] text-danger">{error}</p>}
    </div>
  );
}
