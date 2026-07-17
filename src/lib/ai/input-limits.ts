export const AI_INPUT_LIMITS = {
  MIN_TEXT_LENGTH: 20, // below this, there's nothing meaningful to compose from
  MAX_TEXT_LENGTH: 20_000, // ~4-5 pages — generous for a client notice or update, not a novel
  MAX_PDF_SIZE_BYTES: 5 * 1024 * 1024, // 5MB, same cap as the Excel import for consistency
  ALLOWED_PDF_MIME_TYPES: ["application/pdf"],
} as const;

export function validatePastedText(text: string): string | null {
  const trimmed = text.trim();
  if (trimmed.length < AI_INPUT_LIMITS.MIN_TEXT_LENGTH) {
    return "Add a bit more detail — a sentence or two isn't enough to work with.";
  }
  if (trimmed.length > AI_INPUT_LIMITS.MAX_TEXT_LENGTH) {
    return `That's a lot of text — keep it under ${AI_INPUT_LIMITS.MAX_TEXT_LENGTH.toLocaleString()} characters, or upload it as a PDF instead.`;
  }
  return null;
}

export function validatePdfFile(file: File): string | null {
  if (file.size > AI_INPUT_LIMITS.MAX_PDF_SIZE_BYTES) {
    return `PDF is too large — the limit is ${AI_INPUT_LIMITS.MAX_PDF_SIZE_BYTES / 1024 / 1024}MB.`;
  }
  if (!AI_INPUT_LIMITS.ALLOWED_PDF_MIME_TYPES.includes(file.type as (typeof AI_INPUT_LIMITS.ALLOWED_PDF_MIME_TYPES)[number])) {
    return "That doesn't look like a PDF file.";
  }
  return null;
}
