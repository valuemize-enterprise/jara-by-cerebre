"use client";

import { useState, useRef, useEffect } from "react";
import { IconSparkles } from "@/components/ui/icons";

export type MergeTagOption = { key: string; label: string };

const BUILT_IN_TAGS: MergeTagOption[] = [
  { key: "first_name", label: "First Name" },
  { key: "last_name", label: "Last Name" },
  { key: "email", label: "Email Address" },
];

export function MergeTagPicker({
  customFields,
  onInsert,
}: {
  customFields: { key: string; label: string }[];
  onInsert: (tag: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  const allTags: MergeTagOption[] = [
    ...BUILT_IN_TAGS,
    ...customFields.map((f) => ({ key: f.key, label: f.label })),
  ];

  return (
    <div ref={ref} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1 rounded-md border border-mist-300/50 bg-white px-2 py-1 text-[11.5px] font-medium text-brass-700 hover:border-brass"
      >
        <IconSparkles className="h-3 w-3" /> Insert detail
      </button>
      {open && (
        <div className="absolute right-0 top-full z-20 mt-1.5 w-56 rounded-xl border border-mist-300/40 bg-white py-1.5 shadow-elevated">
          <p className="px-3 py-1.5 text-[10.5px] font-semibold uppercase tracking-wide text-mist-500">
            Fills in per recipient
          </p>
          {allTags.map((tag) => (
            <button
              key={tag.key}
              type="button"
              onClick={() => {
                onInsert(`{{${tag.key}}}`);
                setOpen(false);
              }}
              className="block w-full px-3 py-2 text-left text-[13px] text-ink-700 hover:bg-paper-100"
            >
              {tag.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
