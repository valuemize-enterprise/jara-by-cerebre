"use client";

import Image from "next/image";
import type { SlotFieldDescriptor } from "@/lib/slot-schema";
import { friendlySlotLabel } from "@/lib/template-labels";
import { MergeTagPicker } from "./MergeTagPicker";
import { IconImage } from "@/components/ui/icons";

type ArrayItem = Record<string, string>;

export function SlotEditor({
  descriptor,
  value,
  onChange,
  customFields,
  onRequestImagePicker,
}: {
  descriptor: SlotFieldDescriptor;
  value: unknown;
  onChange: (next: unknown) => void;
  customFields: { key: string; label: string }[];
  onRequestImagePicker?: () => void;
}) {
  const label = friendlySlotLabel(descriptor.key);

  if (descriptor.kind === "text" || descriptor.kind === "url") {
    const strValue = typeof value === "string" ? value : "";
    return (
      <Field label={label}>
        <div className="flex items-center gap-2">
          <input
            value={strValue}
            onChange={(e) => onChange(e.target.value)}
            placeholder={descriptor.kind === "url" ? "https://…" : undefined}
            className="w-full rounded-lg border border-mist-300/60 px-3.5 py-2.5 text-[13.5px] focus:border-brass focus:outline-none focus:ring-2 focus:ring-brass/25"
          />
          <MergeTagPicker
            customFields={customFields}
            onInsert={(tag) => onChange(strValue + tag)}
          />
        </div>
      </Field>
    );
  }

  if (descriptor.kind === "richtext") {
    const strValue = typeof value === "string" ? value : "";
    return (
      <Field
        label={label}
        hint="Use <br/> to start a new line — full formatting tools arrive in a future update."
      >
        <div className="space-y-2">
          <textarea
            value={strValue}
            onChange={(e) => onChange(e.target.value)}
            rows={4}
            className="w-full rounded-lg border border-mist-300/60 px-3.5 py-2.5 text-[13.5px] leading-relaxed focus:border-brass focus:outline-none focus:ring-2 focus:ring-brass/25"
          />
          <MergeTagPicker
            customFields={customFields}
            onInsert={(tag) => onChange(strValue + tag)}
          />
        </div>
      </Field>
    );
  }

  if (descriptor.kind === "image") {
    const url = typeof value === "string" ? value : "";
    return (
      <Field label={label}>
        <button
          type="button"
          onClick={onRequestImagePicker}
          className="flex w-full items-center gap-3 rounded-lg border border-dashed border-mist-300/60 p-3 text-left transition-colors hover:border-brass hover:bg-brass-50/30"
        >
          {url ? (
            <div className="relative h-14 w-20 flex-shrink-0 overflow-hidden rounded-md bg-paper-100">
              <Image src={url} alt="" fill className="object-cover" unoptimized />
            </div>
          ) : (
            <div className="flex h-14 w-20 flex-shrink-0 items-center justify-center rounded-md bg-paper-100 text-mist-500">
              <IconImage className="h-5 w-5" />
            </div>
          )}
          <span className="text-[13px] font-medium text-ink-700">
            {url ? "Change image" : "Choose an image"}
          </span>
        </button>
      </Field>
    );
  }

  // array
  const items: ArrayItem[] = Array.isArray(value) ? (value as ArrayItem[]) : [];
  return (
    <Field label={label}>
      <div className="space-y-3">
        {items.map((item, i) => (
          <div key={i} className="rounded-lg border border-mist-300/40 p-3">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {descriptor.itemFields.map((field) => (
                <div key={field}>
                  <label className="mb-1 block text-[11px] font-medium text-mist-500">
                    {friendlySlotLabel(field)}
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      value={item[field] ?? ""}
                      onChange={(e) => {
                        const next = items.map((it, idx) =>
                          idx === i ? { ...it, [field]: e.target.value } : it
                        );
                        onChange(next);
                      }}
                      className="w-full rounded-md border border-mist-300/60 px-2.5 py-2 text-[13px] focus:border-brass focus:outline-none focus:ring-2 focus:ring-brass/25"
                    />
                    <MergeTagPicker
                      customFields={customFields}
                      onInsert={(tag) => {
                        const next = items.map((it, idx) =>
                          idx === i ? { ...it, [field]: (it[field] ?? "") + tag } : it
                        );
                        onChange(next);
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => onChange(items.filter((_, idx) => idx !== i))}
              className="mt-2 text-[11.5px] font-medium text-mist-500 hover:text-danger"
            >
              Remove row
            </button>
          </div>
        ))}
        <button
          type="button"
          onClick={() => {
            const blank = Object.fromEntries(descriptor.itemFields.map((f) => [f, ""]));
            onChange([...items, blank]);
          }}
          className="w-full rounded-lg border border-dashed border-mist-300/60 py-2.5 text-[12.5px] font-medium text-mist-700 hover:border-brass hover:text-brass-700"
        >
          + Add row
        </button>
      </div>
    </Field>
  );
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="mb-1.5 block text-[12.5px] font-medium text-ink-700">{label}</label>
      {children}
      {hint && <p className="mt-1 text-[11px] text-mist-500">{hint}</p>}
    </div>
  );
}
