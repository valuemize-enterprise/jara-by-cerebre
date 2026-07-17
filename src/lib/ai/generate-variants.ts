import type Anthropic from "@anthropic-ai/sdk";
import { prisma } from "@/lib/prisma";
import { getAnthropicClient, getAnthropicModel } from "./anthropic-client";
import { buildComposeTool, buildSystemPrompt, type BlockLibraryEntry } from "./compose-tool-schema";
import { parseAndValidateVariants, type ValidBlockInfo } from "./parse-variants";
import type { CompositionBlock } from "@/lib/template-renderer";

export type GeneratedVariant = {
  stylePreset: "SIMPLE_SOPHISTICATED" | "MODERN" | "LUXURIOUS";
  templateName: string;
  subjectLine: string;
  previewText: string;
  composition: CompositionBlock[];
};

export type GenerateResult = {
  variants: GeneratedVariant[];
  warnings: string[];
};

export async function generateVariantsForWorkspace(
  brandName: string,
  sourceText: string
): Promise<GenerateResult> {
  const blocks = await prisma.block.findMany();

  const libraryEntries: BlockLibraryEntry[] = blocks.map(
    (b: { type: string; label: string; slotSchema: unknown }) => ({
      type: b.type,
      label: b.label,
      slotSchema: b.slotSchema,
    })
  );

  const blockIdByType = new Map<string, ValidBlockInfo>(
    blocks.map((b: { id: string; type: string; slotSchema: unknown }) => [
      b.type,
      { id: b.id, slotSchema: b.slotSchema },
    ])
  );

  const client = getAnthropicClient();
  const tool = buildComposeTool();
  const systemPrompt = buildSystemPrompt(brandName, libraryEntries);

  const response = await client.messages.create({
    model: getAnthropicModel(),
    max_tokens: 4096,
    system: systemPrompt,
    tools: [tool],
    tool_choice: { type: "tool", name: tool.name },
    messages: [
      {
        role: "user",
        content: `Here is the source material to compose the three email variants from:\n\n${sourceText}`,
      },
    ],
  });

  const toolUseBlock = response.content.find(
    (block): block is Anthropic.ToolUseBlock => block.type === "tool_use"
  );

  if (!toolUseBlock) {
    return { variants: [], warnings: ["The AI didn't return a structured response — please try again."] };
  }

  const { variants: parsedVariants, warnings } = parseAndValidateVariants(
    toolUseBlock.input,
    blockIdByType
  );

  // The system prompt tells the AI not to bother listing the header,
  // footer, disclaimer, or unsubscribe link — "they're added
  // automatically." This is that automatic step. Every AI-generated
  // composition gets the same brand-driven frame the two seeded
  // templates have by hand, most importantly the unsubscribe block —
  // content-lint.ts hard-blocks any send with no unsubscribe link,
  // and without this wrapping, every AI-generated template would
  // fail that check the moment someone tried to send it.
  const FRAME_START: string[] = ["header_band"];
  const FRAME_END: string[] = ["social_footer", "legal_disclaimer", "unsubscribe_footer"];

  function frameBlocks(types: string[]): CompositionBlock[] {
    return types
      .filter((t) => blockIdByType.has(t))
      .map((t) => ({ blockId: blockIdByType.get(t)!.id, slotValues: {} }));
  }

  const variants: GeneratedVariant[] = parsedVariants.map((pv) => ({
    stylePreset: pv.stylePreset,
    templateName: pv.templateName,
    subjectLine: pv.subjectLine,
    previewText: pv.previewText,
    composition: [
      ...frameBlocks(FRAME_START),
      ...pv.blocks.map((b) => ({
        blockId: blockIdByType.get(b.blockType)!.id,
        slotValues: b.slotValues,
      })),
      ...frameBlocks(FRAME_END),
    ],
  }));

  return { variants, warnings };
}
