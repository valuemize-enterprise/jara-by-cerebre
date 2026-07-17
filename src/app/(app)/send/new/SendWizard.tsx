"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  createCampaignAction,
  previewRecipientsAction,
  getCampaignPreviewAction,
  sendTestAction,
  sendCampaignAction,
  scheduleCampaignAction,
  submitForApprovalAction,
  type RecipientPreview,
  type CampaignPreview,
} from "./actions";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { TemplateThumbnail } from "@/components/ui/TemplateThumbnail";
import { TemplatePreviewFrame } from "@/components/ui/TemplatePreviewFrame";
import { IconCheckCircle, IconSend } from "@/components/ui/icons";

type TemplateOption = { id: string; name: string; compiledHtml: string; suggestedSubject: string | null };
type GroupOption = { id: string; name: string };

type Step = 1 | 2 | 3 | 4 | 5;

export function SendWizard({
  templates,
  groups,
  canSend,
  preselectedTemplateId,
}: {
  templates: TemplateOption[];
  groups: GroupOption[];
  canSend: boolean;
  preselectedTemplateId?: string | null;
}) {
  const router = useRouter();
  const [step, setStep] = useState<Step>(1);
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const [selectedTemplate, setSelectedTemplate] = useState<TemplateOption | null>(null);
  const [campaignName, setCampaignName] = useState("");
  const [subject, setSubject] = useState("");
  const [campaignId, setCampaignId] = useState<string | null>(null);

  const [groupId, setGroupId] = useState<string | null>(null);
  const [recipientPreview, setRecipientPreview] = useState<RecipientPreview | null>(null);

  const [campaignPreview, setCampaignPreview] = useState<CampaignPreview | null>(null);
  const [hasTestSent, setHasTestSent] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);

  const [scheduledAt, setScheduledAt] = useState("");
  const [finalResult, setFinalResult] = useState<string | null>(null);

  useEffect(() => {
    if (!preselectedTemplateId) return;
    const match = templates.find((t) => t.id === preselectedTemplateId);
    if (match) {
      setSelectedTemplate(match);
      setSubject(match.suggestedSubject ?? "");
      setStep(2);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function goToStep2() {
    if (!selectedTemplate) return;
    setSubject(selectedTemplate.suggestedSubject ?? "");
    setStep(2);
  }

  async function goToStep3() {
    if (!selectedTemplate) return;
    setError(null);
    setIsBusy(true);
    try {
      const result = await createCampaignAction(selectedTemplate.id, campaignName, subject);
      setIsBusy(false);
      if (result.error) {
        setError(result.error);
        return;
      }
      setCampaignId(result.campaignId);
      setStep(3);
    } catch {
      setError("Something went wrong. Please try again.");
      setIsBusy(false);
    }
  }

  async function selectRecipients(nextGroupId: string | null) {
    if (!campaignId) return;
    setGroupId(nextGroupId);
    setIsBusy(true);
    try {
      const preview = await previewRecipientsAction(campaignId, nextGroupId);
      setIsBusy(false);
      setRecipientPreview(preview);
    } catch {
      setError("Something went wrong. Please try again.");
      setIsBusy(false);
    }
  }

  async function goToStep4() {
    if (!campaignId) return;
    setIsBusy(true);
    try {
      const preview = await getCampaignPreviewAction(campaignId);
      setIsBusy(false);
      setCampaignPreview(preview);
      setStep(4);
    } catch {
      setError("Something went wrong. Please try again.");
      setIsBusy(false);
    }
  }

  async function handleSendTest() {
    if (!campaignId) return;
    setIsBusy(true);
    setTestResult(null);
    try {
      const result = await sendTestAction(campaignId);
      setIsBusy(false);
      if (result.ok) {
        setHasTestSent(true);
        setTestResult("Test sent — check your inbox.");
      } else {
        setTestResult(result.error ?? "Couldn't send the test.");
      }
    } catch {
      setError("Something went wrong. Please try again.");
      setIsBusy(false);
    }
  }

  async function handleSendNow() {
    if (!campaignId) return;
    setIsBusy(true);
    setError(null);
    try {
      const result = await sendCampaignAction(campaignId);
      setIsBusy(false);
      if (!result.ok) {
        setError(result.error ?? "Something went wrong.");
        return;
      }
      setFinalResult(result.summary ?? "Sent.");
    } catch {
      setError("Something went wrong. Please try again.");
      setIsBusy(false);
    }
  }

  async function handleSchedule() {
    if (!campaignId || !scheduledAt) return;
    setIsBusy(true);
    setError(null);
    try {
      const result = await scheduleCampaignAction(campaignId, scheduledAt);
      setIsBusy(false);
      if (!result.ok) {
        setError(result.error ?? "Something went wrong.");
        return;
      }
      setFinalResult(`Scheduled for ${new Date(scheduledAt).toLocaleString()}.`);
    } catch {
      setError("Something went wrong. Please try again.");
      setIsBusy(false);
    }
  }

  async function handleSubmitForApproval() {
    if (!campaignId) return;
    setIsBusy(true);
    setError(null);
    try {
      const result = await submitForApprovalAction(campaignId);
      setIsBusy(false);
      if (!result.ok) {
        setError(result.error ?? "Something went wrong.");
        return;
      }
      setFinalResult(
        "Submitted for approval — an Admin will review it and either send it or send it back with comments. You'll find it in the Send Centre either way."
      );
    } catch {
      setError("Something went wrong. Please try again.");
      setIsBusy(false);
    }
  }

  const bodyBlockers = campaignPreview?.bodyIssues.filter((i) => i.severity === "blocker") ?? [];
  const subjectBlockers = campaignPreview?.subjectIssues.filter((i) => i.severity === "blocker") ?? [];
  const complianceIssues = campaignPreview?.complianceIssues ?? [];
  const allWarnings = [
    ...(campaignPreview?.bodyIssues ?? []),
    ...(campaignPreview?.subjectIssues ?? []),
  ].filter((i) => i.severity === "warning");

  if (finalResult) {
    return (
      <Card className="flex flex-col items-center px-8 py-16 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-signal-50 text-signal-700">
          <IconCheckCircle className="h-7 w-7" />
        </div>
        <p className="mt-6 font-display text-[17px] font-semibold text-ink-900">All set</p>
        <p className="mt-2 max-w-sm text-[13.5px] text-mist-600">{finalResult}</p>
        <div className="mt-6">
          <Button variant="primary" size="sm" onClick={() => router.push("/send")}>
            Back to Send Centre
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Step indicator */}
      <div className="flex items-center gap-1.5 text-[11.5px] font-medium text-mist-500">
        {(["Template", "Personalize", "Recipients", "Review", "Send"] as const).map((label, i) => (
          <div key={label} className="flex items-center gap-1.5">
            <span
              className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] ${
                step === i + 1 ? "bg-brass text-ink-900" : i + 1 < step ? "bg-signal-500 text-white" : "bg-mist-300/30 text-mist-500"
              }`}
            >
              {i + 1 < step ? "✓" : i + 1}
            </span>
            {label}
            {i < 4 && <span className="mx-1 text-mist-300">—</span>}
          </div>
        ))}
      </div>

      {error && (
        <div className="rounded-lg border border-danger/30 bg-danger/5 px-4 py-3 text-[13px] text-danger">{error}</div>
      )}

      {/* STEP 1 — Template */}
      {step === 1 && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
            {templates.map((t) => (
              <button
                key={t.id}
                onClick={() => setSelectedTemplate(t)}
                className={`overflow-hidden rounded-2xl border-2 bg-white text-left transition-all ${
                  selectedTemplate?.id === t.id ? "border-brass shadow-glow" : "border-transparent shadow-card hover:border-mist-300/50"
                }`}
              >
                <TemplateThumbnail html={t.compiledHtml} />
                <div className="p-4">
                  <p className="truncate text-[13px] font-semibold text-ink-900">{t.name}</p>
                </div>
              </button>
            ))}
          </div>
          <Button variant="primary" size="md" onClick={goToStep2} disabled={!selectedTemplate}>
            Continue
          </Button>
        </div>
      )}

      {/* STEP 2 — Personalize */}
      {step === 2 && (
        <Card className="max-w-lg p-6">
          <div className="space-y-4">
            <div>
              <label className="mb-1.5 block text-[12.5px] font-medium text-ink-700">Campaign name</label>
              <input
                value={campaignName}
                onChange={(e) => setCampaignName(e.target.value)}
                placeholder="e.g. October Fund Update"
                className="w-full rounded-lg border border-mist-300/60 px-3.5 py-2.5 text-[13.5px] focus:border-brass focus:outline-none focus:ring-2 focus:ring-brass/25"
              />
              <p className="mt-1 text-[11.5px] text-mist-500">Internal only — recipients never see this.</p>
            </div>
            <div>
              <label className="mb-1.5 block text-[12.5px] font-medium text-ink-700">Subject line</label>
              <input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full rounded-lg border border-mist-300/60 px-3.5 py-2.5 text-[13.5px] focus:border-brass focus:outline-none focus:ring-2 focus:ring-brass/25"
              />
            </div>
          </div>
          <div className="mt-6 flex items-center gap-3">
            <Button variant="primary" size="sm" onClick={goToStep3} disabled={isBusy}>
              {isBusy ? "Saving…" : "Continue"}
            </Button>
            <button onClick={() => setStep(1)} className="text-[12.5px] font-medium text-mist-700 hover:text-ink-900">
              ← Back
            </button>
          </div>
        </Card>
      )}

      {/* STEP 3 — Recipients */}
      {step === 3 && (
        <Card className="max-w-lg p-6">
          <p className="mb-3 text-[12.5px] font-medium text-ink-700">Who should receive this?</p>
          <div className="space-y-2">
            <RecipientOption
              label="All active contacts"
              active={groupId === null && recipientPreview !== null}
              onClick={() => selectRecipients(null)}
            />
            {groups.map((g) => (
              <RecipientOption
                key={g.id}
                label={g.name}
                active={groupId === g.id}
                onClick={() => selectRecipients(g.id)}
              />
            ))}
          </div>

          {isBusy && <p className="mt-4 text-[12.5px] text-mist-500">Checking recipients…</p>}

          {recipientPreview && !isBusy && (
            <div className="mt-5 rounded-xl border border-mist-300/40 bg-paper-100 p-4">
              <div className="flex justify-between text-[13px]">
                <span className="text-mist-600">Active contacts</span>
                <span className="font-semibold text-ink-900">{recipientPreview.totalActive}</span>
              </div>
              <div className="mt-2 flex justify-between text-[13px]">
                <span className="text-mist-600">Ready to send to</span>
                <span className="font-semibold text-signal-700">{recipientPreview.eligible}</span>
              </div>
              {recipientPreview.unresolvedCount > 0 && (
                <div className="mt-3 rounded-lg border border-brass-300/50 bg-brass-50 px-3 py-2.5 text-[12px] text-brass-700">
                  {recipientPreview.unresolvedCount} contact{recipientPreview.unresolvedCount === 1 ? "" : "s"}{" "}
                  will be skipped — missing {recipientPreview.sampleUnresolvedTags.join(", ")}.
                </div>
              )}
            </div>
          )}

          <div className="mt-6 flex items-center gap-3">
            <Button
              variant="primary"
              size="sm"
              onClick={goToStep4}
              disabled={!recipientPreview || recipientPreview.eligible === 0}
            >
              Continue
            </Button>
            <button onClick={() => setStep(2)} className="text-[12.5px] font-medium text-mist-700 hover:text-ink-900">
              ← Back
            </button>
          </div>
        </Card>
      )}

      {/* STEP 4 — Review */}
      {step === 4 && campaignPreview && (
        <div className="space-y-5">
          {(subjectBlockers.length > 0 || bodyBlockers.length > 0 || complianceIssues.length > 0) && (
            <div className="rounded-xl border border-danger/30 bg-danger/5 px-4 py-3 text-[13px] text-danger">
              <p className="font-semibold">This can't be sent yet:</p>
              <ul className="mt-1 list-inside list-disc">
                {[...subjectBlockers, ...bodyBlockers].map((b, i) => (
                  <li key={`lint-${i}`}>{b.message}</li>
                ))}
                {complianceIssues.map((c, i) => (
                  <li key={`compliance-${i}`}>{c.message}</li>
                ))}
              </ul>
            </div>
          )}
          {allWarnings.length > 0 && (
            <div className="rounded-xl border border-brass-300/50 bg-brass-50 px-4 py-3 text-[12.5px] text-brass-700">
              {allWarnings.map((w, i) => (
                <p key={i}>{w.message}</p>
              ))}
            </div>
          )}

          <Card className="overflow-hidden">
            <div className="border-b border-mist-300/25 bg-paper-100 px-6 py-3">
              <p className="text-[12.5px] font-medium text-ink-700">
                Preview — merged with a real recipient&rsquo;s details
              </p>
            </div>
            <div className="bg-paper-100 py-6">
              <TemplatePreviewFrame html={campaignPreview.html} />
            </div>
          </Card>

          <Card className="p-5">
            <p className="text-[13px] font-medium text-ink-900">Send yourself a test first</p>
            <p className="mt-1 text-[12.5px] text-mist-500">
              Required before this can go out — see exactly what a recipient will see.
            </p>
            <div className="mt-3 flex items-center gap-3">
              <Button variant="secondary" size="sm" onClick={handleSendTest} disabled={isBusy}>
                {isBusy ? "Sending…" : "Send test to myself"}
              </Button>
              {testResult && (
                <span className={`text-[12.5px] ${hasTestSent ? "text-signal-700" : "text-danger"}`}>
                  {testResult}
                </span>
              )}
            </div>
          </Card>

          <div className="flex items-center gap-3">
            <Button
              variant="primary"
              size="sm"
              onClick={() => setStep(5)}
              disabled={!hasTestSent || subjectBlockers.length > 0 || bodyBlockers.length > 0 || complianceIssues.length > 0}
            >
              Continue
            </Button>
            <button onClick={() => setStep(3)} className="text-[12.5px] font-medium text-mist-700 hover:text-ink-900">
              ← Back
            </button>
          </div>
        </div>
      )}

      {/* STEP 5 — Send or Schedule */}
      {step === 5 && (
        <Card className="max-w-lg p-6">
          {!canSend ? (
            <div>
              <p className="text-[13.5px] font-medium text-ink-900">Submit for approval</p>
              <p className="mt-1.5 text-[12.5px] text-mist-500">
                Your role can prepare campaigns but not send them — an Admin needs to review and
                approve this first. They&rsquo;ll see exactly what you&rsquo;ve built, including
                your test send.
              </p>
              <div className="mt-5">
                <Button variant="primary" size="sm" onClick={handleSubmitForApproval} disabled={isBusy}>
                  {isBusy ? "Submitting…" : "Submit for approval"}
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div>
                <p className="text-[13.5px] font-medium text-ink-900">Send now</p>
                <Button variant="primary" size="sm" className="mt-2.5" onClick={handleSendNow} disabled={isBusy}>
                  <IconSend className="h-3.5 w-3.5" /> {isBusy ? "Sending…" : "Send to everyone"}
                </Button>
              </div>
              <div className="border-t border-mist-300/25 pt-5">
                <p className="text-[13.5px] font-medium text-ink-900">Or schedule for later</p>
                <div className="mt-2.5 flex items-center gap-3">
                  <input
                    type="datetime-local"
                    value={scheduledAt}
                    onChange={(e) => setScheduledAt(e.target.value)}
                    className="rounded-lg border border-mist-300/60 px-3 py-2 text-[13px] focus:border-brass focus:outline-none focus:ring-2 focus:ring-brass/25"
                  />
                  <Button variant="secondary" size="sm" onClick={handleSchedule} disabled={isBusy || !scheduledAt}>
                    Schedule
                  </Button>
                </div>
              </div>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}

function RecipientOption({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`w-full rounded-lg border px-4 py-3 text-left text-[13px] font-medium transition-colors ${
        active ? "border-brass bg-brass-50 text-brass-700" : "border-mist-300/50 text-ink-700 hover:border-ink-800"
      }`}
    >
      {label}
    </button>
  );
}
