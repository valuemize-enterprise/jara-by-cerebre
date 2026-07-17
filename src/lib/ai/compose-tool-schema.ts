import type Anthropic from "@anthropic-ai/sdk";

export type BlockLibraryEntry = {
  type: string;
  label: string;
  slotSchema: unknown;
};

const TOOL_NAME = "compose_email_variants";

/**
 * The tool's input_schema deliberately can't fully constrain
 * `slotValues`'s shape per block type in JSON Schema without a
 * `oneOf`/`if-then` per block (real complexity for marginal gain,
 * since a well-behaved model still needs the block library
 * described in the system prompt to know what to put there). The
 * real safety net is `parseAndValidateVariants` in
 * generate-variants.ts, which checks every `blockType` the model
 * returns against the actual Block table and drops anything that
 * doesn't match — never trust a schema alone to constrain a model's
 * output; verify the output itself.
 */
export function buildComposeTool(): Anthropic.Tool {
  return {
    name: TOOL_NAME,
    description:
      "Compose three email template variants from the given source material, each assembled entirely from the approved block library described in the system prompt.",
    input_schema: {
      type: "object",
      properties: {
        variants: {
          type: "array",
          minItems: 3,
          maxItems: 3,
          items: {
            type: "object",
            properties: {
              stylePreset: {
                type: "string",
                enum: ["SIMPLE_SOPHISTICATED", "MODERN", "LUXURIOUS"],
              },
              templateName: {
                type: "string",
                description: "A short internal name, e.g. \"Q3 Fund Update — Modern\".",
              },
              subjectLine: {
                type: "string",
                description: "Email subject line, ideally under 60 characters.",
              },
              previewText: {
                type: "string",
                description: "Inbox preview snippet, ideally under 100 characters.",
              },
              blocks: {
                type: "array",
                description:
                  "Ordered list of blocks composing this variant. blockType must exactly match one of the approved block type identifiers from the system prompt — never invent a new one.",
                items: {
                  type: "object",
                  properties: {
                    blockType: { type: "string" },
                    slotValues: {
                      type: "object",
                      description:
                        "Keys must exactly match that block type's declared slots from the system prompt.",
                    },
                  },
                  required: ["blockType", "slotValues"],
                },
              },
            },
            required: ["stylePreset", "templateName", "subjectLine", "blocks"],
          },
        },
      },
      required: ["variants"],
    },
  };
}

export function buildSystemPrompt(brandName: string, blocks: BlockLibraryEntry[]): string {
  const blockDescriptions = blocks
    .map((b) => `- "${b.type}" (${b.label}): slots = ${describeSlotSchema(b.slotSchema)}`)
    .join("\n");

  return `You compose email templates for ${brandName} by selecting and filling blocks from an approved library — you never write raw HTML, and you never invent a block type or slot key that isn't listed below.

APPROVED BLOCKS:
${blockDescriptions}

A few blocks (like the header and footer) have no slots at all — they're entirely controlled by brand settings. Don't include them in your composition; they're added automatically to every email.

For "richtext" slots, simple <br/> tags are the only formatting available — no other HTML tags.
For "array" slots, provide a JSON array of objects with exactly the fields named.
For "image" slots, leave the value as an empty string — the person building the email will choose a real image themselves; never invent an image URL.

Produce exactly three variants from the same source material, one per style preset. Since every variant uses the same brand colours and fonts (colour is never something you control), the three should differ in STRUCTURE and TONE, not in visual styling:

- SIMPLE_SOPHISTICATED: the fewest blocks that do the job well — a heading, one or two short paragraphs, a sign-off. Understated, no decorative sections, nothing that isn't essential.
- MODERN: a fuller composition that makes real use of structured sections — a detail card or benefit list where the source material supports one, a clear call-to-action band. Confident and structured.
- LUXURIOUS: fewer, larger sections with more generous, narrative body copy and a single strong call-to-action. Editorial in tone, unhurried.

Every variant must still include a header and footer placement is handled automatically — focus only on the content blocks between them. Write copy in a professional but warm tone appropriate for a financial institution communicating with its clients. Keep the subject line and preview text distinct per variant, matching each one's tone.`;
}

function describeSlotSchema(slotSchema: unknown): string {
  if (!slotSchema || typeof slotSchema !== "object" || Object.keys(slotSchema).length === 0) {
    return "(none — fully brand-controlled)";
  }
  return Object.entries(slotSchema as Record<string, unknown>)
    .map(([key, type]) => `${key}: ${type}`)
    .join(", ");
}
