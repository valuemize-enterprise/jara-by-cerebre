import Link from "next/link";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { ImportWizard } from "./ImportWizard";

export default async function ImportPage() {
  const session = await requireRole("import_contacts");

  const fields = await prisma.customFieldDefinition.findMany({
    where: { workspaceId: session.user.workspaceId! },
    orderBy: { createdAt: "asc" },
  });

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div>
        <Link href="/contacts" className="text-[12.5px] font-medium text-mist-500 hover:text-ink-900">
          ← Back to contacts
        </Link>
        <h1 className="mt-3 font-display text-[24px] font-semibold tracking-tightest text-ink-900">
          Import from spreadsheet
        </h1>
        <p className="mt-1 text-[13.5px] text-mist-700">
          Upload a CSV or Excel file, match its columns to your contact
          fields, and JARA takes care of the rest — including catching
          invalid or duplicate emails before anything gets sent to them.
        </p>
      </div>

      <ImportWizard
        existingFields={fields.map((f: { id: string; key: string; label: string }) => ({
          id: f.id,
          key: f.key,
          label: f.label,
        }))}
      />
    </div>
  );
}
