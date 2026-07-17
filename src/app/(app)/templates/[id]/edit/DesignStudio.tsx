"use client";

import { useMemo, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  compileTemplate,
  type CompositionBlock,
  type BrandKitLike,
} from "@/lib/template-renderer";
import { parseSlotSchema, isFullyLockedBlock } from "@/lib/slot-schema";
import { TemplatePreviewFrame } from "@/components/ui/TemplatePreviewFrame";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { SlotEditor } from "./SlotEditor";
import { ImageLibraryModal } from "./ImageLibraryModal";
import { saveTemplateAction, saveAsNewTemplateAction } from "./actions";
import {
  IconLayers,
  IconPlus,
  IconChevronDown,
  IconCheckCircle,
} from "@/components/ui/icons";

export type BlockDef = {
  id: string;
  type: string;
  label: string;
  slotSchema: unknown;
  htmlPartial: string;
};

export function DesignStudio({
  templateId,
  templateName,
  initialComposition,
  allBlocks,
  brand,
  customFields,
}: {
  templateId: string;
  templateName: string;
  initialComposition: CompositionBlock[];
  allBlocks: BlockDef[];
  brand: BrandKitLike;
  customFields: { key: string; label: string }[];
}) {
  const router = useRouter();
  const [composition, setComposition] = useState<CompositionBlock[]>(initialComposition);
  const [imagePickerFor, setImagePickerFor] = useState<number | null>(null); // composition index whose image slot is being picked, with slot key tracked separately
  const [imagePickerSlotKey, setImagePickerSlotKey] = useState<string | null>(null);
  const [addBlockType, setAddBlockType] = useState<string>("");
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState(false);
  const [versionNote, setVersionNote] = useState("");
  const [saveAsNewOpen, setSaveAsNewOpen] = useState(false);

  useEffect(() => {
    if (!saveAsNewOpen) return;
    function onKey(e: KeyboardEvent) { if (e.key === "Escape") setSaveAsNewOpen(false); }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [saveAsNewOpen]);
  const [newName, setNewName] = useState(`${templateName} (Copy)`);
  const [isSavingAsNew, setIsSavingAsNew] = useState(false);
  const [saveAsNewError, setSaveAsNewError] = useState<string | null>(null);

  const blockMap = useMemo(() => new Map(allBlocks.map((b) => [b.id, b])), [allBlocks]);
  const blockDefMap = useMemo(
    () => new Map(allBlocks.map((b) => [b.id, { htmlPartial: b.htmlPartial }])),
    [allBlocks]
  );

  const previewHtml = useMemo(
    () => compileTemplate(composition, blockDefMap, brand),
    [composition, blockDefMap, brand]
  );

  function updateSlotValue(index: number, key: string, value: unknown) {
    setComposition((prev) =>
      prev.map((entry, i) =>
        i === index ? { ...entry, slotValues: { ...entry.slotValues, [key]: value } } : entry
      )
    );
  }

  function moveBlock(index: number, direction: -1 | 1) {
    setComposition((prev) => {
      const next = [...prev];
      const target = index + direction;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  function removeBlock(index: number) {
    if (!confirm("Remove this block from the template?")) return;
    setComposition((prev) => prev.filter((_, i) => i !== index));
  }

  function addBlock() {
    const def = allBlocks.find((b) => b.id === addBlockType);
    if (!def) return;
    const descriptors = parseSlotSchema(def.slotSchema);
    const defaults: Record<string, unknown> = {};
    for (const d of descriptors) {
      defaults[d.key] = d.kind === "array" ? [] : "";
    }
    setComposition((prev) => [...prev, { blockId: def.id, slotValues: defaults }]);
    setAddBlockType("");
  }

  async function handleSave() {
    setIsSaving(true);
    setSaveError(null);
    setJustSaved(false);
    try {
      const result = await saveTemplateAction(templateId, composition, versionNote);
      if (result.error) {
        setSaveError(result.error);
        return;
      }
      setVersionNote("");
      setJustSaved(true);
      setTimeout(() => setJustSaved(false), 3000);
    } catch {
      setSaveError("Something went wrong. Please try again.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleSaveAsNew() {
    setIsSavingAsNew(true);
    setSaveAsNewError(null);
    try {
      const result = await saveAsNewTemplateAction(templateId, newName, composition);
      if (result.error) {
        setSaveAsNewError(result.error);
        return;
      }
      if (result.newTemplateId) {
        router.push(`/templates/${result.newTemplateId}/edit`);
      }
    } catch {
      setSaveAsNewError("Something went wrong. Please try again.");
    } finally {
      setIsSavingAsNew(false);
    }
  }

  const availableToAdd = allBlocks.filter((b) => !isFullyLockedBlock(b.slotSchema));

  return (
    <div className="flex h-full flex-col">
      {/* Top bar */}
      <div className="flex items-center justify-between border-b border-mist-300/25 bg-white px-6 py-3.5">
        <div className="flex items-center gap-3">
          <Link href={`/templates/${templateId}`} className="text-[12.5px] font-medium text-mist-500 hover:text-ink-900">
            ← Exit
          </Link>
          <span className="h-4 w-px bg-mist-300/40" />
          <span className="font-display text-[14.5px] font-semibold text-ink-900">
            {templateName}
          </span>
        </div>
        <div className="flex items-center gap-3">
          {justSaved && (
            <span className="flex items-center gap-1.5 text-[12.5px] font-medium text-signal-700">
              <IconCheckCircle className="h-4 w-4" /> Saved
            </span>
          )}
          <Button variant="secondary" size="sm" onClick={() => setSaveAsNewOpen(true)}>
            Save as new
          </Button>
          <Button variant="primary" size="sm" onClick={handleSave} disabled={isSaving}>
            {isSaving ? "Saving…" : "Save changes"}
          </Button>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* Left panel — editing */}
        <div className="w-[440px] flex-shrink-0 overflow-y-auto border-r border-mist-300/25 bg-paper-100 p-5">
          <div className="mb-4">
            <input
              value={versionNote}
              onChange={(e) => setVersionNote(e.target.value)}
              placeholder="What changed? (optional note for version history)"
              className="w-full rounded-lg border border-mist-300/50 bg-white px-3 py-2 text-[12.5px] focus:border-brass focus:outline-none focus:ring-2 focus:ring-brass/25"
            />
            {saveError && (
              <div className="mt-2 rounded-lg border border-danger/30 bg-danger/5 px-3 py-2 text-[12px] text-danger">
                {saveError}
              </div>
            )}
          </div>

          <div className="space-y-4">
            {composition.length === 0 && (
              <div className="rounded-xl border border-dashed border-mist-300/60 bg-white p-8 text-center">
                <IconLayers className="mx-auto h-6 w-6 text-mist-400" />
                <p className="mt-3 text-[13px] text-mist-500">
                  No blocks yet — add one below to start building.
                </p>
              </div>
            )}

            {composition.map((entry, index) => {
              const def = blockMap.get(entry.blockId);
              if (!def) {
                return (
                  <div key={index} className="rounded-xl border border-danger/30 bg-danger/5 p-4 text-[12.5px] text-danger">
                    Unknown block — it may have been removed from the library.
                  </div>
                );
              }
              const locked = isFullyLockedBlock(def.slotSchema);
              const descriptors = parseSlotSchema(def.slotSchema);

              return (
                <div key={index} className="overflow-hidden rounded-xl border border-mist-300/40 bg-white">
                  <div className="flex items-center justify-between border-b border-mist-300/25 bg-paper-100 px-4 py-2.5">
                    <span className="text-[12.5px] font-semibold text-ink-900">{def.label}</span>
                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => moveBlock(index, -1)}
                        disabled={index === 0}
                        className="text-mist-500 hover:text-ink-900 disabled:opacity-30"
                        title="Move up"
                      >
                        ↑
                      </button>
                      <button
                        onClick={() => moveBlock(index, 1)}
                        disabled={index === composition.length - 1}
                        className="text-mist-500 hover:text-ink-900 disabled:opacity-30"
                        title="Move down"
                      >
                        ↓
                      </button>
                      <button
                        onClick={() => removeBlock(index)}
                        disabled={locked}
                        title={locked ? "Brand and compliance blocks can't be removed" : undefined}
                        className="text-[11.5px] font-medium text-mist-500 hover:text-danger disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:text-mist-500"
                      >
                        Remove
                      </button>
                    </div>
                  </div>

                  {locked ? (
                    <div className="flex items-center gap-3 p-4">
                      <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-mist-300/15 text-mist-500">
                        🔒
                      </span>
                      <p className="text-[12px] leading-relaxed text-mist-500">
                        Controlled by your brand settings — logo, colours, and
                        footer links come from Settings, not this template.
                        Compliance-required blocks like the disclaimer and
                        unsubscribe link can&rsquo;t be removed here.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4 p-4">
                      {descriptors.map((d) => (
                        <SlotEditor
                          key={d.key}
                          descriptor={d}
                          value={entry.slotValues[d.key]}
                          onChange={(v) => updateSlotValue(index, d.key, v)}
                          customFields={customFields}
                          onRequestImagePicker={
                            d.kind === "image"
                              ? () => {
                                  setImagePickerFor(index);
                                  setImagePickerSlotKey(d.key);
                                }
                              : undefined
                          }
                        />
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Add a block */}
          <div className="mt-5 rounded-xl border border-dashed border-mist-300/60 bg-white p-4">
            <p className="mb-2.5 text-[12px] font-medium text-ink-700">Add a block</p>
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <select
                  value={addBlockType}
                  onChange={(e) => setAddBlockType(e.target.value)}
                  className="w-full appearance-none rounded-lg border border-mist-300/60 bg-white px-3 py-2 pr-8 text-[13px] focus:border-brass focus:outline-none focus:ring-2 focus:ring-brass/25"
                >
                  <option value="">Choose a block…</option>
                  {availableToAdd.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.label}
                    </option>
                  ))}
                </select>
                <IconChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-mist-500" />
              </div>
              <Button variant="secondary" size="sm" onClick={addBlock} disabled={!addBlockType}>
                <IconPlus className="h-3.5 w-3.5" /> Add
              </Button>
            </div>
          </div>
        </div>

        {/* Right panel — live preview */}
        <div className="flex-1 overflow-y-auto bg-paper-100 py-8">
          <TemplatePreviewFrame html={previewHtml} />
        </div>
      </div>

      {imagePickerFor !== null && imagePickerSlotKey && (
        <ImageLibraryModal
          onClose={() => {
            setImagePickerFor(null);
            setImagePickerSlotKey(null);
          }}
          onSelect={(url) => {
            updateSlotValue(imagePickerFor, imagePickerSlotKey, url);
          }}
        />
      )}

      {saveAsNewOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-900/60 p-6" onClick={() => setSaveAsNewOpen(false)}>
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-elevated" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-display text-[15px] font-semibold text-ink-900">
              Save as a new template
            </h3>
            <p className="mt-1.5 text-[12.5px] text-mist-500">
              This keeps the original untouched and creates a new draft with
              your current changes.
            </p>
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="mt-4 w-full rounded-lg border border-mist-300/60 px-3.5 py-2.5 text-[13.5px] focus:border-brass focus:outline-none focus:ring-2 focus:ring-brass/25"
            />
            {saveAsNewError && (
              <div className="mt-3 rounded-lg border border-danger/30 bg-danger/5 px-3.5 py-2.5 text-[12px] text-danger">
                {saveAsNewError}
              </div>
            )}
            <div className="mt-5 flex items-center gap-3">
              <Button variant="primary" size="sm" onClick={handleSaveAsNew} disabled={isSavingAsNew}>
                {isSavingAsNew ? "Creating…" : "Create copy"}
              </Button>
              <button
                onClick={() => setSaveAsNewOpen(false)}
                className="text-[12.5px] font-medium text-mist-700 hover:text-ink-900"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
