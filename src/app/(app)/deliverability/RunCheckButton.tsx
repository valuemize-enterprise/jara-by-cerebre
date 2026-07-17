"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { runDeliverabilityCheckAction } from "./actions";
import { Button } from "@/components/ui/Button";
import { IconShield } from "@/components/ui/icons";

export function RunCheckButton() {
  const router = useRouter();
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleClick() {
    setIsRunning(true);
    setError(null);
    try {
      const result = await runDeliverabilityCheckAction();
      setIsRunning(false);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.refresh();
    } catch {
      setError("Something went wrong. Please try again.");
      setIsRunning(false);
    }
  }

  return (
    <div>
      <Button variant="secondary" size="sm" onClick={handleClick} disabled={isRunning}>
        <IconShield className="h-3.5 w-3.5" /> {isRunning ? "Checking…" : "Run check now"}
      </Button>
      {error && <p className="mt-2 text-[12px] text-danger">{error}</p>}
    </div>
  );
}
