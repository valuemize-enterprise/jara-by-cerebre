"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { generateVariantsAction, type GenerateVariantsResult } from "./actions";
import type { AIQuotaStatus } from "@/lib/ai/quota";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { TemplateThumbnail } from "@/components/ui/TemplateThumbnail";
import { STYLE_PRESET_LABELS } from "@/lib/template-labels";
import { IconUpload, IconSparkles, IconCheckCircle } from "@/components/ui/icons";
import type { StylePreset } from "@prisma/client";

type Step = "input" | "loading" | "results";

const LOADING_STAGES = [
  "Reading your content…",
  "Drafting Simple & Sophisticated…",
  "Drafting Modern…",
  "Drafting Luxurious…",
  "Polishing the details…",
];

export function AIStudioForm({ quota }: { quota: AIQuotaStatus }) {
  const [step, setStep] = useState<Step>("input");
  const [mode, setMode] = useState<"paste" | "upload">("paste");
  const [pastedText, setPastedText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Extract<GenerateVariantsResult, { ok: true }> | null>(null);
  const [loadingStageIndex, setLoadingStageIndex] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (step !== "loading") return;
    const interval = setInterval(() => {
      setLoadingStageIndex((i) => Math.min(i + 1, LOADING_STAGES.length - 1));
    }, 2600);
    return () => clearInterval(interval);
  }, [step]);

  async function handleGenerate() {
    setError(null);
    setLoadingStageIndex(0);
    setStep("loading");
    try {
      const fd = new FormData();
      if (mode === "paste") {
        fd.append("pastedText", pastedText);
      } else if (file) {
        fd.append("file", file);
      }

      const res = await generateVariantsAction(fd);

      if (!res.ok) {
        setError(res.error);
        setStep("input");
        return;
      }

      setResult(res);
      setStep("results");
    } catch {
      setError("Something went wrong. Please try again.");
      setStep("input");
    }
  }

  function resetForNewGeneration() {
    setStep("input");
    setResult(null);
    setPastedText("");
    setFile(null);
    setError(null);
  }

  if (step === "loading") {
    return (
      <Card className="flex flex-col items-center justify-center px-8 py-20 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brass-50 text-brass-600">
          <IconSparkles className="h-7 w-7 animate-pulse" />
        </div>
        <p className="mt-6 font-display text-[16px] font-semibold text-ink-900">
          {LOADING_STAGES[loadingStageIndex]}
        </p>
        <p className="mt-2 text-[12.5px] text-mist-500">
          This usually takes under a minute — three complete templates take a
          little longer than one.
        </p>
      </Card>
    );
  }

  if (step === "results" && result) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-2.5 rounded-xl border border-signal-300/50 bg-signal-50 px-4 py-3">
          <IconCheckCircle className="h-5 w-5 flex-shrink-0 text-signal-700" />
          <p className="text-[13px] text-signal-700">
            {result.results.length} variant{result.results.length === 1 ? "" : "s"} ready — pick one to
            fine-tune, or generate again with different input.
          </p>
        </div>

        {result.warnings.length > 0 && (
          <div className="rounded-xl border border-brass-300/50 bg-brass-50 px-4 py-3 text-[12.5px] text-brass-700">
            {result.warnings.join(" ")}
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
          {result.results.map((r) => (
            <Link
              key={r.templateId}
              href={`/templates/${r.templateId}/edit`}
              className="group overflow-hidden rounded-2xl border border-mist-300/30 bg-white shadow-card transition-all hover:-translate-y-0.5 hover:shadow-elevated"
            >
              <TemplateThumbnail html={r.compiledHtml} />
              <div className="p-4">
                <p className="truncate text-[13px] font-semibold text-ink-900 group-hover:text-brass-700">
                  {r.name}
                </p>
                <div className="mt-2">
                  <Badge tone="brass">{STYLE_PRESET_LABELS[r.stylePreset as StylePreset]}</Badge>
                </div>
              </div>
            </Link>
          ))}
        </div>

        <Button variant="secondary" size="sm" onClick={resetForNewGeneration}>
          Generate again
        </Button>
      </div>
    );
  }

  const remainingLabel = `${quota.remaining} of ${quota.limit} generations left this month`;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 rounded-full border border-mist-300/40 bg-paper-100 px-4 py-2 text-[12.5px] font-medium text-ink-700">
        <IconSparkles className="h-3.5 w-3.5 text-brass-600" />
        {remainingLabel}
      </div>

      {!quota.canGenerate && quota.blockedReason && (
        <div className="rounded-xl border border-danger/30 bg-danger/5 px-4 py-3 text-[13px] text-danger">
          {quota.blockedReason}
        </div>
      )}

      <Card className="p-6">
        <div className="mb-4 flex gap-2">
          <ModeTab active={mode === "paste"} onClick={() => setMode("paste")} label="Paste text" />
          <ModeTab active={mode === "upload"} onClick={() => setMode("upload")} label="Upload PDF" />
        </div>

        {mode === "paste" ? (
          <div>
            <textarea
              value={pastedText}
              onChange={(e) => setPastedText(e.target.value)}
              rows={10}
              placeholder="Paste your update, announcement, or report here — write it the way you'd explain it to a client. The AI will handle turning it into a properly structured email."
              className="w-full rounded-xl border border-mist-300/60 px-4 py-3 text-[13.5px] leading-relaxed focus:border-brass focus:outline-none focus:ring-2 focus:ring-brass/25"
            />
            <p className="mt-1.5 text-right text-[11.5px] text-mist-500">
              {pastedText.trim().length.toLocaleString()} characters
            </p>
          </div>
        ) : (
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-mist-300/60 py-14 text-center transition-colors hover:border-brass hover:bg-brass-50/40">
            <IconUpload className="h-7 w-7 text-mist-500" />
            <span className="mt-3 text-[13.5px] font-medium text-ink-900">
              {file ? file.name : "Click to upload a PDF"}
            </span>
            <span className="mt-1 text-[12px] text-mist-500">Up to 5MB</span>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf"
              className="hidden"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </label>
        )}

        {error && (
          <div className="mt-4 rounded-lg border border-danger/30 bg-danger/5 px-3.5 py-2.5 text-[12.5px] text-danger">
            {error}
          </div>
        )}

        <div className="mt-5">
          <Button
            variant="primary"
            size="md"
            onClick={handleGenerate}
            disabled={
              !quota.canGenerate ||
              (mode === "paste" && pastedText.trim().length < 20) ||
              (mode === "upload" && !file)
            }
          >
            <IconSparkles className="h-4 w-4" /> Generate 3 variants
          </Button>
        </div>
      </Card>
    </div>
  );
}

function ModeTab({ active, onClick, label }: { active: boolean; onClick: () => void; label: string }) {
  return (
    <button
      onClick={onClick}
      className={`rounded-lg px-3.5 py-2 text-[12.5px] font-medium transition-colors ${
        active ? "bg-ink-900 text-white" : "bg-paper-100 text-ink-700 hover:bg-mist-300/20"
      }`}
    >
      {label}
    </button>
  );
}
