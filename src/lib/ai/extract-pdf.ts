import { PDFParse } from "pdf-parse";

/**
 * Extracts plain text from an uploaded PDF. Used only for the AI
 * Template Studio's "upload a PDF" input path — the extracted text
 * is what gets sent to Claude, never the PDF bytes themselves.
 */
export async function extractTextFromPdf(buffer: Buffer): Promise<string> {
  const parser = new PDFParse({ data: buffer });
  try {
    const result = await parser.getText();
    return result.text;
  } finally {
    await parser.destroy();
  }
}
