import Link from "next/link";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { FieldsManager } from "./FieldsManager";

export default async function FieldsPage() {
  const session = await requireRole("manage_contacts");

  const fields = await prisma.customFieldDefinition.findMany({
    where: { workspaceId: session.user.workspaceId! },
    orderBy: { createdAt: "asc" },
  });

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <div>
        <Link href="/contacts" className="text-[12.5px] font-medium text-mist-500 hover:text-ink-900">
          ← Back to contacts
        </Link>
        <h1 className="mt-3 font-display text-[24px] font-semibold tracking-tightest text-ink-900">
          Custom fields
        </h1>
        <p className="mt-1 max-w-xl text-[13.5px] text-mist-700">
          Define the details you track per contact — Account Number, Fund
          Type, Relationship Manager, anything specific to how RMB works.
          Each one becomes a merge tag you can drop straight into a
          template.
        </p>
      </div>

      <FieldsManager fields={fields} />
    </div>
  );
}
