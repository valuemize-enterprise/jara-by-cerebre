"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { parseImportFileAction, commitImportAction, type ImportSummary } from "./actions";
import type { ColumnMapping } from "./types";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { IconUpload, IconCheckCircle } from "@/components/ui/icons";

type Step = "upload" | "map" | "committing" | "done";

export function ImportWizard({
  existingFields,
}: {
  existingFields: { id: string; key: string; label: string }[];
}) {
  const router = useRouter();
  const [step, setStep] = useState<Step>("upload");
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<ColumnMapping[]>([]);
  const [summary, setSummary] = useState<ImportSummary | null>(null);

  async function handleFileSelected(file: File) {
    setError(null);
    setIsBusy(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const result = await parseImportFileAction(fd);

      if (!result.ok) {
        setError(result.error);
        return;
      }

      setHeaders(result.headers);
      setRows(result.rows);
      setMapping(
        result.headers.map((h): ColumnMapping => {
          const norm = h.toLowerCase().trim();
          if (norm.includes("email")) return { type: "email" };
          if (norm === "first name" || norm === "firstname") return { type: "firstName" };
          if (norm === "last name" || norm === "lastname" || norm === "surname")
            return { type: "lastName" };
          const existing = existingFields.find((f) => f.key === norm.replace(/[^a-z0-9]+/g, "_"));
          if (existing) return { type: "existingField", definitionId: existing.id };
          return { type: "skip" };
        })
      );
      setStep("map");
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setIsBusy(false);
    }
  }

  function updateMapping(index: number, next: ColumnMapping) {
    setMapping((prev) => prev.map((m, i) => (i === index ? next : m)));
  }

  async function handleImport() {
    const blankNewField = mapping.find((m) => m.type === "newField" && !m.label.trim());
    if (blankNewField) {
      setError("Give the new field a name, or change that column's mapping to Skip.");
      return;
    }
    setIsBusy(true);
    setStep("committing");
    try {
      const result = await commitImportAction(headers, rows, mapping);
      if (result.error) {
        setError(result.error);
        setStep("map");
        return;
      }
      setSummary(result);
      setStep("done");
    } catch {
      setError("Something went wrong. Please try again.");
      setStep("map");
    } finally {
      setIsBusy(false);
    }
  }

  const emailMapped = mapping.some((m) => m.type === "email");

  return (
    <div className="space-y-6">
      {/* Step indicator */}
      <div className="flex items-center gap-2 text-[12px] font-medium text-mist-500">
        {(["upload", "map", "done"] as const).map((s, i) => (
          <span key={s} className="flex items-center gap-2">
            <span
              className={`flex h-5 w-5 items-center justify-center rounded-full text-[10.5px] ${
                step === s || (s === "done" && step === "committing")
                  ? "bg-brass text-ink-900"
                  : "bg-mist-300/30 text-mist-500"
              }`}
            >
              {i + 1}
            </span>
            {s === "upload" ? "Upload" : s === "map" ? "Map columns" : "Import"}
            {i < 2 && <span className="mx-1 text-mist-300">—</span>}
          </span>
        ))}
      </div>

      {error && (
        <div className="rounded-lg border border-danger/30 bg-danger/5 px-4 py-3 text-[13px] text-danger">
          {error}
        </div>
      )}

      {step === "upload" && (
        <Card className="p-10">
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-mist-300/60 py-14 text-center transition-colors hover:border-brass hover:bg-brass-50/40">
            <IconUpload className="h-8 w-8 text-mist-500" />
            <span className="mt-4 text-[14px] font-medium text-ink-900">
              {isBusy ? "Reading file…" : "Click to choose a CSV or Excel file"}
            </span>
            <span className="mt-1.5 text-[12.5px] text-mist-500">
              .csv, .xlsx, or .xls — up to 5MB, up to 10,000 rows
            </span>
            <input
              type="file"
              accept=".csv,.xlsx,.xls"
              className="hidden"
              disabled={isBusy}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFileSelected(file);
              }}
            />
          </label>
        </Card>
      )}

      {step === "map" && (
        <Card>
          <div className="border-b border-mist-300/25 px-6 py-4">
            <p className="text-[13.5px] font-medium text-ink-900">
              {rows.length} rows found — match each column to a field
            </p>
            <p className="mt-0.5 text-[12.5px] text-mist-500">
              One column must be mapped to Email. Anything left as
              &ldquo;Skip&rdquo; is ignored.
            </p>
          </div>
          <div className="divide-y divide-mist-300/20">
            {headers.map((header, i) => (
              <div key={i} className="flex items-center gap-4 px-6 py-3.5">
                <div className="w-40 flex-shrink-0 truncate text-[13px] font-medium text-ink-900">
                  {header || <span className="text-mist-500 italic">(blank header)</span>}
                </div>
                <div className="text-[11px] text-mist-500">e.g. &ldquo;{rows[0]?.[i] || "—"}&rdquo;</div>
                <div className="ml-auto">
                  <MappingSelect
                    value={mapping[i]}
                    existingFields={existingFields}
                    onChange={(next) => updateMapping(i, next)}
                  />
                </div>
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between border-t border-mist-300/25 px-6 py-4">
            <button
              onClick={() => setStep("upload")}
              className="text-[12.5px] font-medium text-mist-700 hover:text-ink-900"
            >
              ← Choose a different file
            </button>
            <Button variant="primary" size="sm" disabled={!emailMapped || isBusy} onClick={handleImport}>
              Import {rows.length} contacts
            </Button>
          </div>
        </Card>
      )}

      {step === "committing" && (
        <Card className="p-14 text-center">
          <p className="text-[13.5px] text-mist-700">Importing — this can take a moment for larger files…</p>
        </Card>
      )}

      {step === "done" && summary && (
        <Card className="p-8">
          <div className="flex items-center gap-2.5 text-signal-700">
            <IconCheckCircle className="h-5 w-5" />
            <span className="font-display text-[16px] font-semibold">Import complete</span>
          </div>
          <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Stat label="Created" value={summary.created} tone="signal" />
            <Stat label="Updated" value={summary.updated} tone="brass" />
            <Stat label="Invalid email" value={summary.skippedInvalidEmail} tone="mist" />
            <Stat label="Duplicates in file" value={summary.duplicatesInFile} tone="mist" />
          </div>
          {summary.noMxWarning > 0 && (
            <div className="mt-5 rounded-lg border border-brass-300/50 bg-brass-50 px-4 py-3 text-[12.5px] text-brass-700">
              {summary.noMxWarning} contact{summary.noMxWarning === 1 ? "" : "s"} had an email domain
              with no mail server found. They were still imported — worth a manual check before
              sending to them.
            </div>
          )}
          <div className="mt-6">
            <Button variant="primary" size="sm" onClick={() => router.push("/contacts")}>
              View contacts
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: number; tone: "signal" | "brass" | "mist" }) {
  return (
    <div>
      <div className="font-display text-[24px] font-semibold text-ink-900">{value}</div>
      <div className="mt-0.5">
        <Badge tone={tone}>{label}</Badge>
      </div>
    </div>
  );
}

function MappingSelect({
  value,
  existingFields,
  onChange,
}: {
  value: ColumnMapping;
  existingFields: { id: string; key: string; label: string }[];
  onChange: (next: ColumnMapping) => void;
}) {
  const selectValue =
    value.type === "existingField"
      ? `existing:${value.definitionId}`
      : value.type === "newField"
        ? "new"
        : value.type;

  return (
    <div className="flex items-center gap-2">
      <select
        value={selectValue}
        onChange={(e) => {
          const v = e.target.value;
          if (v === "skip") onChange({ type: "skip" });
          else if (v === "email") onChange({ type: "email" });
          else if (v === "firstName") onChange({ type: "firstName" });
          else if (v === "lastName") onChange({ type: "lastName" });
          else if (v === "new") onChange({ type: "newField", label: "" });
          else if (v.startsWith("existing:"))
            onChange({ type: "existingField", definitionId: v.replace("existing:", "") });
        }}
        className="rounded-lg border border-mist-300/60 bg-white px-3 py-2 text-[13px] text-ink-900 focus:border-brass focus:outline-none focus:ring-2 focus:ring-brass/25"
      >
        <option value="skip">Skip</option>
        <option value="email">Email</option>
        <option value="firstName">First name</option>
        <option value="lastName">Last name</option>
        {existingFields.map((f) => (
          <option key={f.id} value={`existing:${f.id}`}>
            {f.label}
          </option>
        ))}
        <option value="new">+ Create new field…</option>
      </select>
      {value.type === "newField" && (
        <input
          autoFocus
          placeholder="Field name"
          value={value.label}
          onChange={(e) => onChange({ type: "newField", label: e.target.value })}
          className="w-40 rounded-lg border border-mist-300/60 px-3 py-2 text-[13px] focus:border-brass focus:outline-none focus:ring-2 focus:ring-brass/25"
        />
      )}
    </div>
  );
}
