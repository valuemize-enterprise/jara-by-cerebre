import ExcelJS from "exceljs";
import { Readable } from "stream";

/**
 * Spreadsheet parsing
 * ─────────────────────────────────────────────────────────────
 * Replaces `xlsx` (SheetJS), used since Phase 2, which has known
 * unpatched high-severity vulnerabilities (prototype pollution,
 * ReDoS) on the npm registry version — see that phase's
 * DECISIONS.md entry, and this phase's entry for why the swap
 * happened now rather than staying a permanent mitigation-only
 * item. `exceljs` isn't spotless either — it carries a moderate-
 * severity issue via a pinned `uuid` dependency — but that's a real
 * improvement (high → moderate) on the exact code path that parses
 * untrusted, user-uploaded files, which is what actually matters
 * here. The hard size/row/column limits from Phase 2's
 * import-limits.ts are unchanged and still the primary defense —
 * this swap is a second, independent improvement on top of them,
 * not a replacement for them.
 */

export type ParsedSpreadsheet = { headers: string[]; rows: string[][] };

/** Handles ExcelJS's various cell value shapes (rich text, formula
 * results, dates, hyperlinks) — anything else collapses to "". */
function cellToString(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "object") {
    if ("richText" in value && Array.isArray((value as { richText: { text: string }[] }).richText)) {
      return (value as { richText: { text: string }[] }).richText.map((rt) => rt.text).join("");
    }
    if ("result" in value) return String((value as { result: unknown }).result ?? "");
    if ("text" in value) return String((value as { text: unknown }).text ?? "");
    return "";
  }
  return String(value).trim();
}

function worksheetToRows(worksheet: ExcelJS.Worksheet): ParsedSpreadsheet {
  const headerRow = worksheet.getRow(1);
  const columnCount = worksheet.actualColumnCount || headerRow.cellCount;

  const headers: string[] = [];
  for (let col = 1; col <= columnCount; col++) {
    headers.push(cellToString(headerRow.getCell(col).value));
  }

  const rows: string[][] = [];
  worksheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return; // header
    const values: string[] = [];
    for (let col = 1; col <= columnCount; col++) {
      values.push(cellToString(row.getCell(col).value));
    }
    // Skip fully-blank rows — a trailing empty row is common in
    // real-world exports and shouldn't count as a data row.
    if (values.some((v) => v !== "")) {
      rows.push(values);
    }
  });

  return { headers, rows };
}

export async function parseXlsxBuffer(buffer: Buffer): Promise<ParsedSpreadsheet> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  const worksheet = workbook.worksheets[0];
  if (!worksheet) return { headers: [], rows: [] };
  return worksheetToRows(worksheet);
}

export async function parseCsvBuffer(buffer: Buffer): Promise<ParsedSpreadsheet> {
  const workbook = new ExcelJS.Workbook();
  const worksheet = await workbook.csv.read(Readable.from(buffer));
  return worksheetToRows(worksheet);
}

export async function parseSpreadsheetBuffer(buffer: Buffer, filename: string): Promise<ParsedSpreadsheet> {
  const isCsv = filename.toLowerCase().endsWith(".csv");
  return isCsv ? parseCsvBuffer(buffer) : parseXlsxBuffer(buffer);
}
