"use client";

import { useMemo, useState, useTransition } from "react";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { IconPlus } from "@/components/ui/icons";
import { ContactForm } from "./ContactForm";
import { suppressContactAction, reactivateContactAction } from "./actions";
import type { ContactStatus, CustomFieldType } from "@prisma/client";

type ContactRow = {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  status: ContactStatus;
  groupIds: string[];
  groupNames: string[];
  customValues: Record<string, string>;
};

export function ContactsTable({
  contacts,
  fields,
  groups,
}: {
  contacts: ContactRow[];
  fields: { id: string; key: string; label: string; fieldType: CustomFieldType }[];
  groups: { id: string; name: string }[];
}) {
  const [query, setQuery] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [addingNew, setAddingNew] = useState(false);
  const [isPending, startTransition] = useTransition();

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return contacts;
    return contacts.filter((c) =>
      [c.email, c.firstName, c.lastName, ...c.groupNames]
        .filter(Boolean)
        .some((v) => v!.toLowerCase().includes(q))
    );
  }, [contacts, query]);

  const editingContact = contacts.find((c) => c.id === editingId);

  return (
    <div className="space-y-6">
      {addingNew && (
        <ContactForm fields={fields} groups={groups} onClose={() => setAddingNew(false)} />
      )}
      {editingContact && (
        <ContactForm
          key={editingContact.id}
          contact={editingContact}
          fields={fields}
          groups={groups}
          onClose={() => setEditingId(null)}
        />
      )}

      {!addingNew && !editingContact && (
        <div className="flex items-center justify-between gap-4">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, email, or group…"
            className="w-full max-w-sm rounded-lg border border-mist-300/60 px-3.5 py-2.5 text-[13.5px] focus:border-brass focus:outline-none focus:ring-2 focus:ring-brass/25"
          />
          <Button variant="primary" size="sm" onClick={() => setAddingNew(true)}>
            <IconPlus className="h-4 w-4" /> Add contact
          </Button>
        </div>
      )}

      <Card>
        {filtered.length === 0 ? (
          <div className="px-6 py-14 text-center text-[13.5px] text-mist-500">
            {contacts.length === 0
              ? "No contacts yet. Add one, or import a spreadsheet."
              : "No contacts match that search."}
          </div>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b border-mist-300/25 text-left text-[11.5px] font-semibold uppercase tracking-wide text-mist-500">
                <th className="px-6 py-4">Contact</th>
                <th className="px-0 py-4">Groups</th>
                <th className="px-0 py-4">Status</th>
                <th className="px-6 py-4 text-right">&nbsp;</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((c) => (
                <tr key={c.id} className="border-b border-mist-300/20 last:border-0">
                  <td className="py-4 pl-6 pr-4">
                    <div className="font-medium text-ink-900">
                      {[c.firstName, c.lastName].filter(Boolean).join(" ") || (
                        <span className="text-mist-500">No name</span>
                      )}
                    </div>
                    <div className="text-[12.5px] text-mist-500">{c.email}</div>
                  </td>
                  <td className="py-4 pr-4">
                    <div className="flex flex-wrap gap-1.5">
                      {c.groupNames.length === 0 ? (
                        <span className="text-[12px] text-mist-500">—</span>
                      ) : (
                        c.groupNames.map((name) => (
                          <Badge key={name} tone="mist">
                            {name}
                          </Badge>
                        ))
                      )}
                    </div>
                  </td>
                  <td className="py-4 pr-4">
                    <Badge tone={c.status === "ACTIVE" ? "signal" : c.status === "SUPPRESSED" ? "mist" : "danger"}>
                      {c.status === "ACTIVE"
                        ? "Active"
                        : c.status === "SUPPRESSED"
                          ? "Suppressed"
                          : c.status === "UNSUBSCRIBED"
                            ? "Unsubscribed"
                            : "Bounced"}
                    </Badge>
                  </td>
                  <td className="py-4 pr-6 text-right">
                    <div className="flex items-center justify-end gap-4">
                      <button
                        onClick={() => setEditingId(c.id)}
                        className="text-[12.5px] font-medium text-mist-700 hover:text-ink-900"
                      >
                        Edit
                      </button>
                      {c.status === "ACTIVE" ? (
                        <button
                          disabled={isPending}
                          onClick={() =>
                            confirm(`Suppress ${c.email}? They'll be excluded from all future sends.`) &&
                            startTransition(() => suppressContactAction(c.id))
                          }
                          className="text-[12.5px] font-medium text-mist-700 hover:text-danger disabled:opacity-40"
                        >
                          Suppress
                        </button>
                      ) : (
                        <button
                          disabled={isPending}
                          onClick={() => startTransition(() => reactivateContactAction(c.id))}
                          className="text-[12.5px] font-medium text-signal-700 hover:text-signal-500 disabled:opacity-40"
                        >
                          Reactivate
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
