"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { TemplateThumbnail } from "@/components/ui/TemplateThumbnail";
import { CATEGORY_LABELS, STYLE_PRESET_LABELS } from "@/lib/template-labels";
import type { TemplateCategory, StylePreset, TemplateStatus } from "@prisma/client";

type TemplateCard = {
  id: string;
  name: string;
  category: TemplateCategory;
  stylePreset: StylePreset | null;
  status: TemplateStatus;
  compiledHtml: string;
  isNew: boolean;
};

export function TemplateGallery({ templates }: { templates: TemplateCard[] }) {
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<TemplateCategory | "ALL">("ALL");

  const categoriesPresent = useMemo(() => {
    const set = new Set(templates.map((t) => t.category));
    return Array.from(set);
  }, [templates]);

  const filtered = useMemo(() => {
    return templates.filter((t) => {
      const matchesCategory = activeCategory === "ALL" || t.category === activeCategory;
      const matchesQuery = t.name.toLowerCase().includes(query.trim().toLowerCase());
      return matchesCategory && matchesQuery;
    });
  }, [templates, query, activeCategory]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          <FilterPill
            active={activeCategory === "ALL"}
            onClick={() => setActiveCategory("ALL")}
            label={`All (${templates.length})`}
          />
          {categoriesPresent.map((cat) => (
            <FilterPill
              key={cat}
              active={activeCategory === cat}
              onClick={() => setActiveCategory(cat)}
              label={CATEGORY_LABELS[cat]}
            />
          ))}
        </div>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search templates…"
          className="w-full max-w-xs rounded-lg border border-mist-300/60 px-3.5 py-2.5 text-[13.5px] focus:border-brass focus:outline-none focus:ring-2 focus:ring-brass/25"
        />
      </div>

      {filtered.length === 0 ? (
        <Card className="px-6 py-16 text-center">
          <p className="text-[13.5px] text-mist-500">
            {templates.length === 0
              ? "No templates published yet."
              : "No templates match your search."}
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((t) => (
            <Link
              key={t.id}
              href={`/templates/${t.id}`}
              className="group overflow-hidden rounded-2xl border border-mist-300/30 bg-white shadow-card transition-all hover:-translate-y-0.5 hover:shadow-elevated"
            >
              <TemplateThumbnail html={t.compiledHtml} />
              <div className="p-5">
                <div className="mb-2 flex items-start justify-between gap-2">
                  <h3 className="font-display text-[14.5px] font-semibold leading-snug text-ink-900 group-hover:text-brass-700">
                    {t.name}
                  </h3>
                  {t.status === "DRAFT" ? (
                    <Badge tone="brass">Draft</Badge>
                  ) : (
                    t.isNew && <Badge tone="signal">New</Badge>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Badge tone="mist">{CATEGORY_LABELS[t.category]}</Badge>
                  {t.stylePreset && <Badge tone="brass">{STYLE_PRESET_LABELS[t.stylePreset]}</Badge>}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function FilterPill({
  active,
  onClick,
  label,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      onClick={onClick}
      className={`rounded-full border px-3.5 py-1.5 text-[12.5px] font-medium transition-colors ${
        active
          ? "border-ink-900 bg-ink-900 text-white"
          : "border-mist-300/60 bg-white text-ink-700 hover:border-ink-800"
      }`}
    >
      {label}
    </button>
  );
}
