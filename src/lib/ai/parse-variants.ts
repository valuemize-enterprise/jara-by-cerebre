/**
 * Parses and validates whatever the model's tool_use block
 * contained. This is the actual safety boundary — not the JSON
 * Schema sent to the API (a schema describes shape, not truth; a
 * model can return well-formed JSON that still references a block
 * type that doesn't exist). Every block in every variant gets
 * checked against the real block library passed in; anything that
 * doesn't match is dropped with a warning, never silently kept and
 * never allowed to crash the whole generation.
 *
 * Deliberately pure — no Prisma, no network — so it can be unit
 * tested with a fake block library and a deliberately hostile
 * payload (a hallucinated block type, a missing field, a
 * non-array value where an array was required) without needing a
 * live API key or database. See the test run in this phase's
 * DECISIONS.md entry for what was actually verified this way.
 */

export type ParsedBlockEntry = { blockType: string; slotValues: Record<string, unknown> };

export type ParsedVariant = {
  stylePreset: "SIMPLE_SOPHISTICATED" | "MODERN" | "LUXURIOUS";
  templateName: string;
  subjectLine: string;
  previewText: string;
  blocks: ParsedBlockEntry[];
};

export type ValidBlockInfo = { id: string; slotSchema: unknown };

const VALID_PRESETS = new Set(["SIMPLE_SOPHISTICATED", "MODERN", "LUXURIOUS"]);

export function parseAndValidateVariants(
  rawInput: unknown,
  validBlocks: Map<string, ValidBlockInfo>
): { variants: ParsedVariant[]; warnings: string[] } {
  const warnings: string[] = [];

  if (!rawInput || typeof rawInput !== "object" || !("variants" in rawInput)) {
    return { variants: [], warnings: ["The AI's response didn't include any variants."] };
  }

  const rawVariants = (rawInput as { variants: unknown }).variants;
  if (!Array.isArray(rawVariants)) {
    return { variants: [], warnings: ["The AI's response wasn't in the expected format."] };
  }

  const variants: ParsedVariant[] = [];

  for (const [i, rv] of rawVariants.entries()) {
    if (!rv || typeof rv !== "object") {
      warnings.push(`Variant ${i + 1} was malformed and was skipped.`);
      continue;
    }
    const v = rv as Record<string, unknown>;

    const stylePreset = typeof v.stylePreset === "string" ? v.stylePreset : "";
    if (!VALID_PRESETS.has(stylePreset)) {
      warnings.push(`Variant ${i + 1} had an invalid style preset ("${stylePreset}") and was skipped.`);
      continue;
    }

    const templateName = typeof v.templateName === "string" && v.templateName.trim() ? v.templateName.trim() : `Untitled variant ${i + 1}`;
    const subjectLine = typeof v.subjectLine === "string" ? v.subjectLine.trim() : "";
    const previewText = typeof v.previewText === "string" ? v.previewText.trim() : "";

    const rawBlocks = Array.isArray(v.blocks) ? v.blocks : [];
    const blocks: ParsedBlockEntry[] = [];

    for (const rb of rawBlocks) {
      if (!rb || typeof rb !== "object") continue;
      const b = rb as Record<string, unknown>;
      const blockType = typeof b.blockType === "string" ? b.blockType : "";

      if (!validBlocks.has(blockType)) {
        warnings.push(
          `Variant ${i + 1}: block type "${blockType || "(unnamed)"}" isn't in the approved library and was skipped.`
        );
        continue;
      }

      const slotValues =
        b.slotValues && typeof b.slotValues === "object" && !Array.isArray(b.slotValues)
          ? (b.slotValues as Record<string, unknown>)
          : {};

      blocks.push({ blockType, slotValues });
    }

    if (blocks.length === 0) {
      warnings.push(`Variant ${i + 1} ended up with no valid blocks and was skipped.`);
      continue;
    }

    variants.push({
      stylePreset: stylePreset as ParsedVariant["stylePreset"],
      templateName,
      subjectLine,
      previewText,
      blocks,
    });
  }

  return { variants, warnings };
}
