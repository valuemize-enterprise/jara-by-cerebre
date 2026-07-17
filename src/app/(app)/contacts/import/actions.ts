"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { isValidEmailFormat, checkMxRecord, type MxCheckResult } from "@/lib/validation";
import { IMPORT_LIMITS, validateFileBeforeParsing } from "@/lib/import-limits";
import { parseSpreadsheetBuffer } from "@/lib/spreadsheet-parser";
import { slugify } from "@/lib/slug";
import type { ColumnMapping } from "./types";

export type ParseResult =
  | { ok: true; headers: string[]; rows: string[][] }
  | { ok: false; error: string };

/**
 * Reads an uploaded file with the exceljs-based parser (Phase 11 —
 * replaced xlsx, which had unpatched high-severity vulnerabilities
 * on this exact untrusted-file-parsing path; see
 * src/lib/spreadsheet-parser.ts). Every check here still happens
 * BEFORE the file reaches the parser — the size/shape limits are an
 * independent layer of defense, not something the library swap
 * replaces.
 */
export async function parseImportFileAction(formData: FormData): Promise<ParseResult> {
  await requireRole("import_contacts");

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return { ok: false, error: "No file was uploaded." };
  }

  const fileError = validateFileBeforeParsing(file);
  if (fileError) return { ok: false, error: fileError };

  let headerRow: string[];
  let dataRows: string[][];
  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const parsed = await parseSpreadsheetBuffer(buffer, file.name);
    headerRow = parsed.headers.map((h) => h.trim());
    dataRows = parsed.rows;
  } catch {
    return { ok: false, error: "Couldn't read that file — make sure it's a valid CSV or Excel file." };
  }

  if (headerRow.length === 0) return { ok: false, error: "That file appears to be empty." };
  if (headerRow.length > IMPORT_LIMITS.MAX_COLUMNS) {
    return { ok: false, error: `Too many columns — limit is ${IMPORT_LIMITS.MAX_COLUMNS}.` };
  }
  if (dataRows.length > IMPORT_LIMITS.MAX_ROWS) {
    return { ok: false, error: `Too many rows — limit is ${IMPORT_LIMITS.MAX_ROWS} per import.` };
  }

  return { ok: true, headers: headerRow, rows: dataRows };
}

export type ImportSummary = {
  error: string | null;
  created: number;
  updated: number;
  skippedInvalidEmail: number;
  noMxWarning: number;
  duplicatesInFile: number;
};

function emptySummary(error: string): ImportSummary {
  return { error, created: 0, updated: 0, skippedInvalidEmail: 0, noMxWarning: 0, duplicatesInFile: 0 };
}

export async function commitImportAction(
  headers: string[],
  rows: string[][],
  mapping: ColumnMapping[]
): Promise<ImportSummary> {
  const session = await requireRole("import_contacts");
  const workspaceId = session.user.workspaceId!;

  if (rows.length > IMPORT_LIMITS.MAX_ROWS) {
    return emptySummary(`Too many rows — limit is ${IMPORT_LIMITS.MAX_ROWS}.`);
  }
  if (mapping.length !== headers.length) {
    return emptySummary("Column mapping doesn't match the file — please re-upload and map again.");
  }

  const emailColIndex = mapping.findIndex((m) => m.type === "email");
  if (emailColIndex === -1) {
    return emptySummary("Map one column to Email before importing.");
  }
  const firstNameColIndex = mapping.findIndex((m) => m.type === "firstName");
  const lastNameColIndex = mapping.findIndex((m) => m.type === "lastName");

  // Resolve every mapped custom field up front — creating new ones
  // where requested — so the row loop below is pure data writes.
  const resolvedDefIds: (string | null)[] = [];
  for (const m of mapping) {
    if (m.type === "newField") {
      const key = slugify(m.label);
      if (!key) {
        resolvedDefIds.push(null);
        continue;
      }
      const def = await prisma.customFieldDefinition.upsert({
        where: { workspaceId_key: { workspaceId, key } },
        update: {},
        create: { workspaceId, key, label: m.label, fieldType: "TEXT" },
      });
      resolvedDefIds.push(def.id);
    } else if (m.type === "existingField") {
      resolvedDefIds.push(m.definitionId);
    } else {
      resolvedDefIds.push(null);
    }
  }

  const mxCache = new Map<string, MxCheckResult>();
  const seenInFile = new Set<string>();
  let created = 0;
  let updated = 0;
  let skippedInvalidEmail = 0;
  let noMxWarning = 0;
  let duplicatesInFile = 0;

  for (const row of rows) {
    try {
      const emailRaw = (row[emailColIndex] ?? "").trim().toLowerCase();
      if (!emailRaw || !isValidEmailFormat(emailRaw)) {
        skippedInvalidEmail++;
        continue;
      }
      if (seenInFile.has(emailRaw)) {
        duplicatesInFile++;
        continue;
      }
      seenInFile.add(emailRaw);

      const domain = emailRaw.split("@")[1] ?? "";
      let mx = mxCache.get(domain);
      if (mx === undefined) {
        mx = await checkMxRecord(emailRaw);
        mxCache.set(domain, mx);
      }
      if (mx === "no_mx") noMxWarning++;

      const firstName = firstNameColIndex >= 0 ? row[firstNameColIndex]?.trim() || undefined : undefined;
      const lastName = lastNameColIndex >= 0 ? row[lastNameColIndex]?.trim() || undefined : undefined;

      const existing = await prisma.contact.findUnique({
        where: { workspaceId_email: { workspaceId, email: emailRaw } },
      });

      const contact = existing
        ? await prisma.contact.update({
            where: { id: existing.id },
            data: {
              firstName: firstName ?? existing.firstName,
              lastName: lastName ?? existing.lastName,
            },
          })
        : await prisma.contact.create({
            data: { workspaceId, email: emailRaw, firstName, lastName },
          });

      existing ? updated++ : created++;

      for (let i = 0; i < mapping.length; i++) {
        const defId = resolvedDefIds[i];
        if (!defId) continue;
        const value = (row[i] ?? "").trim();
        if (!value) continue;
        await prisma.customFieldValue.upsert({
          where: { contactId_definitionId: { contactId: contact.id, definitionId: defId } },
          update: { value },
          create: { contactId: contact.id, definitionId: defId, value },
        });
      }
    } catch {
      skippedInvalidEmail++;
    }
  }

  await prisma.auditLog.create({
    data: {
      workspaceId,
      userId: session.user.id,
      action: "contacts.imported",
      entityType: "Contact",
      metadata: { created, updated, skippedInvalidEmail, duplicatesInFile, noMxWarning, totalRows: rows.length },
    },
  });

  revalidatePath("/contacts");
  return { error: null, created, updated, skippedInvalidEmail, noMxWarning, duplicatesInFile };
}
