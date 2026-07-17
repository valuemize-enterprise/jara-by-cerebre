/**
 * Import limits
 * ─────────────────────────────────────────────────────────────
 * `xlsx` (SheetJS) — the library the import wizard uses to parse
 * uploaded files — has known, currently unpatched vulnerabilities
 * on the version published to the public npm registry: prototype
 * pollution and a regular-expression denial-of-service, both
 * triggerable by a maliciously crafted file
 * (GHSA-4r6h-8v6p-xvw6, GHSA-5pgg-2g8v-p4x9). SheetJS's own fix
 * lives on their CDN, not npm — see DECISIONS.md for why this
 * sandbox couldn't install it and what Phase 11 needs to do about
 * it before this goes anywhere near production traffic.
 *
 * Until that's resolved, every constraint below exists specifically
 * to shrink the attack surface: reject anything oversized or
 * malformed before it reaches the parser, rather than trusting the
 * parser to handle hostile input gracefully.
 */

export const IMPORT_LIMITS = {
  MAX_FILE_SIZE_BYTES: 5 * 1024 * 1024, // 5MB
  MAX_ROWS: 10_000,
  MAX_COLUMNS: 50,
  ALLOWED_EXTENSIONS: [".csv", ".xlsx", ".xls"],
  ALLOWED_MIME_TYPES: [
    "text/csv",
    "application/vnd.ms-excel",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ],
} as const;

export function validateFileBeforeParsing(file: File): string | null {
  if (file.size > IMPORT_LIMITS.MAX_FILE_SIZE_BYTES) {
    return `File is too large — the limit is ${IMPORT_LIMITS.MAX_FILE_SIZE_BYTES / 1024 / 1024}MB.`;
  }
  const hasAllowedExtension = IMPORT_LIMITS.ALLOWED_EXTENSIONS.some((ext) =>
    file.name.toLowerCase().endsWith(ext)
  );
  if (!hasAllowedExtension) {
    return `Unsupported file type. Upload a ${IMPORT_LIMITS.ALLOWED_EXTENSIONS.join(", ")} file.`;
  }
  if (file.type && !(IMPORT_LIMITS.ALLOWED_MIME_TYPES as readonly string[]).includes(file.type)) {
    return `Unsupported file type. Upload a ${IMPORT_LIMITS.ALLOWED_EXTENSIONS.join(", ")} file.`;
  }
  return null;
}
