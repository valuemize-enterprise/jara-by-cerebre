"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { approveCampaignAction, rejectCampaignAction } from "../../approvals/actions";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

export function ApprovalPanel({ campaignId }: { campaignId: string }) {
  const router = useRouter();
  const [comments, setComments] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleApprove() {
    setIsBusy(true);
    setError(null);
    try {
      const result = await approveCampaignAction(campaignId, comments);
      setIsBusy(false);
      if (!result.ok) {
        setError(result.error ?? "Something went wrong.");
        return;
      }
      router.refresh();
    } catch {
      setError("Something went wrong. Please try again.");
      setIsBusy(false);
    }
  }

  async function handleReject() {
    setIsBusy(true);
    setError(null);
    try {
      const result = await rejectCampaignAction(campaignId, comments);
      setIsBusy(false);
      if (!result.ok) {
        setError(result.error ?? "Something went wrong.");
        return;
      }
      router.refresh();
    } catch {
      setError("Something went wrong. Please try again.");
      setIsBusy(false);
    }
  }

  return (
    <Card className="p-5">
      <p className="text-[13px] font-medium text-ink-900">Waiting for your review</p>
      <p className="mt-1 text-[12.5px] text-mist-500">
        Approving lets the person who submitted this send it themselves. Rejecting needs a reason.
      </p>
      <textarea
        value={comments}
        onChange={(e) => setComments(e.target.value)}
        placeholder="Optional note when approving, required when rejecting…"
        rows={3}
        className="mt-3 w-full rounded-lg border border-mist-300/60 px-3.5 py-2.5 text-[13px] focus:border-brass focus:outline-none focus:ring-2 focus:ring-brass/25"
      />
      {error && <p className="mt-2 text-[12px] text-danger">{error}</p>}
      <div className="mt-4 flex items-center gap-3">
        <Button variant="primary" size="sm" onClick={handleApprove} disabled={isBusy}>
          {isBusy ? "Working…" : "Approve"}
        </Button>
        <Button variant="secondary" size="sm" onClick={handleReject} disabled={isBusy || !comments.trim()}>
          Reject
        </Button>
      </div>
    </Card>
  );
}
