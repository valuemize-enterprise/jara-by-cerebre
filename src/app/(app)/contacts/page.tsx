import Link from "next/link";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { ContactsTable } from "./ContactsTable";
import { IconUpload } from "@/components/ui/icons";

// A straightforward take-200 for Phase 2. Server-side search and
// real pagination are a backlog item once a workspace's contact
// count outgrows what's comfortable to filter client-side — see
// BACKLOG.md.
const CONTACTS_PAGE_SIZE = 200;

export default async function ContactsPage() {
  const session = await requireRole("manage_contacts");
  const workspaceId = session.user.workspaceId!;

  const [contacts, fields, groups] = await Promise.all([
    prisma.contact.findMany({
      where: { workspaceId },
      orderBy: { createdAt: "desc" },
      take: CONTACTS_PAGE_SIZE,
      include: {
        groups: { include: { group: true } },
        customFieldValues: true,
      },
    }),
    prisma.customFieldDefinition.findMany({ where: { workspaceId }, orderBy: { createdAt: "asc" } }),
    prisma.contactGroup.findMany({ where: { workspaceId }, orderBy: { name: "asc" } }),
  ]);

  const contactRows = contacts.map(
    (c: {
      id: string;
      email: string;
      firstName: string | null;
      lastName: string | null;
      status: string;
      groups: { group: { id: string; name: string } }[];
      customFieldValues: { definitionId: string; value: string }[];
    }) => ({
      id: c.id,
      email: c.email,
      firstName: c.firstName,
      lastName: c.lastName,
      status: c.status as "ACTIVE" | "SUPPRESSED" | "UNSUBSCRIBED" | "BOUNCED",
      groupIds: c.groups.map((m) => m.group.id),
      groupNames: c.groups.map((m) => m.group.name),
      customValues: Object.fromEntries(c.customFieldValues.map((v) => [v.definitionId, v.value])),
    })
  );

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-[24px] font-semibold tracking-tightest text-ink-900">
            Contacts
          </h1>
          <p className="mt-1 text-[13.5px] text-mist-700">
            {contacts.length} of your workspace&rsquo;s contacts
            {contacts.length === CONTACTS_PAGE_SIZE ? " (showing the most recent 200)" : ""}.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/contacts/groups"
            className="text-[12.5px] font-medium text-mist-700 hover:text-ink-900"
          >
            Groups
          </Link>
          <Link
            href="/contacts/fields"
            className="text-[12.5px] font-medium text-mist-700 hover:text-ink-900"
          >
            Custom fields
          </Link>
          <Link
            href="/contacts/import"
            className="inline-flex items-center gap-1.5 rounded-xl border border-mist-300/60 bg-white px-4 py-2 text-[13px] font-medium text-ink-900 hover:border-ink-800"
          >
            <IconUpload className="h-3.5 w-3.5" /> Import from Excel
          </Link>
        </div>
      </div>

      <ContactsTable contacts={contactRows} fields={fields} groups={groups} />
    </div>
  );
}
