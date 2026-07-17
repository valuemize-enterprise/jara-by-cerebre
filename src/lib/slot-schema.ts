/**
 * Slot schema parsing
 * ─────────────────────────────────────────────────────────────
 * Each Block's `slotSchema` (seeded in prisma/seed.ts) is a small
 * JSON object mapping a slot key to a type string — "text",
 * "richtext", "image", "url", or "array:field1,field2". This file
 * turns those strings into a structured descriptor the Design
 * Studio uses to decide which input to render.
 */

export type SlotFieldDescriptor =
  | { kind: "text"; key: string }
  | { kind: "richtext"; key: string }
  | { kind: "image"; key: string }
  | { kind: "url"; key: string }
  | { kind: "array"; key: string; itemFields: string[] };

export function parseSlotSchema(slotSchema: unknown): SlotFieldDescriptor[] {
  if (!slotSchema || typeof slotSchema !== "object") return [];

  return Object.entries(slotSchema as Record<string, unknown>).map(([key, raw]) => {
    const value = String(raw);
    if (value.startsWith("array:")) {
      const itemFields = value
        .slice("array:".length)
        .split(",")
        .map((f) => f.trim())
        .filter(Boolean);
      return { kind: "array", key, itemFields };
    }
    if (value === "richtext" || value === "image" || value === "url") {
      return { kind: value, key };
    }
    return { kind: "text", key };
  });
}

/** True for blocks with no editable slots at all — fully brand-driven
 * (header, footer, disclaimer). The Studio shows these as locked. */
export function isFullyLockedBlock(slotSchema: unknown): boolean {
  return parseSlotSchema(slotSchema).length === 0;
}
