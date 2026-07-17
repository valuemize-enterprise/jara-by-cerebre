"use client";

import { useEffect } from "react";
import { useFormState, useFormStatus } from "react-dom";
import { upsertContactAction, type ContactFormState } from "./actions";
import { Button } from "@/components/ui/Button";
import type { CustomFieldType } from "@prisma/client";

const initialState: ContactFormState = { error: null };

function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="primary" size="sm" disabled={pending}>
      {pending ? "Saving…" : label}
    </Button>
  );
}

export function ContactForm({
  contact,
  fields,
  groups,
  onClose,
}: {
  contact?: {
    id: string;
    email: string;
    firstName: string | null;
    lastName: string | null;
    groupIds: string[];
    customValues: Record<string, string>; // definitionId -> value
  };
  fields: { id: string; key: string; label: string; fieldType: CustomFieldType }[];
  groups: { id: string; name: string }[];
  onClose: () => void;
}) {
  const boundAction = upsertContactAction.bind(null, contact?.id ?? null);
  const [state, formAction] = useFormState(boundAction, initialState);

  useEffect(() => {
    if (state.success) onClose();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  return (
    <form action={formAction} className="rounded-2xl border border-mist-300/30 bg-white p-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <label className="mb-1.5 block text-[12.5px] font-medium text-ink-700">Email</label>
          <input
            name="email"
            type="email"
            required
            defaultValue={contact?.email}
            placeholder="client@company.com"
            className="w-full rounded-lg border border-mist-300/60 px-3.5 py-2.5 text-[13.5px] focus:border-brass focus:outline-none focus:ring-2 focus:ring-brass/25"
          />
        </div>
        <div />
        <div>
          <label className="mb-1.5 block text-[12.5px] font-medium text-ink-700">
            First name
          </label>
          <input
            name="firstName"
            defaultValue={contact?.firstName ?? ""}
            className="w-full rounded-lg border border-mist-300/60 px-3.5 py-2.5 text-[13.5px] focus:border-brass focus:outline-none focus:ring-2 focus:ring-brass/25"
          />
        </div>
        <div>
          <label className="mb-1.5 block text-[12.5px] font-medium text-ink-700">
            Last name
          </label>
          <input
            name="lastName"
            defaultValue={contact?.lastName ?? ""}
            className="w-full rounded-lg border border-mist-300/60 px-3.5 py-2.5 text-[13.5px] focus:border-brass focus:outline-none focus:ring-2 focus:ring-brass/25"
          />
        </div>
      </div>

      {fields.length > 0 && (
        <div className="mt-5 border-t border-mist-300/25 pt-5">
          <p className="mb-3 text-[11.5px] font-semibold uppercase tracking-wide text-mist-500">
            Custom fields
          </p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {fields.map((f) => (
              <div key={f.id}>
                <label className="mb-1.5 block text-[12.5px] font-medium text-ink-700">
                  {f.label}
                </label>
                <input
                  name={`cf_${f.id}`}
                  type={f.fieldType === "DATE" ? "date" : f.fieldType === "NUMBER" ? "number" : "text"}
                  defaultValue={contact?.customValues[f.id] ?? ""}
                  className="w-full rounded-lg border border-mist-300/60 px-3.5 py-2.5 text-[13.5px] focus:border-brass focus:outline-none focus:ring-2 focus:ring-brass/25"
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {groups.length > 0 && (
        <div className="mt-5 border-t border-mist-300/25 pt-5">
          <p className="mb-3 text-[11.5px] font-semibold uppercase tracking-wide text-mist-500">
            Groups
          </p>
          <div className="flex flex-wrap gap-3">
            {groups.map((g) => (
              <label
                key={g.id}
                className="flex items-center gap-2 rounded-lg border border-mist-300/50 px-3 py-2 text-[13px] text-ink-700 has-[:checked]:border-brass has-[:checked]:bg-brass-50 has-[:checked]:text-brass-700"
              >
                <input
                  type="checkbox"
                  name="groupIds"
                  value={g.id}
                  defaultChecked={contact?.groupIds.includes(g.id)}
                  className="accent-brass"
                />
                {g.name}
              </label>
            ))}
          </div>
        </div>
      )}

      <div className="mt-5 border-t border-mist-300/25 pt-5">
        <p className="mb-1 text-[11.5px] font-semibold uppercase tracking-wide text-mist-500">
          Consent record
        </p>
        <p className="mb-3 text-[12px] text-mist-500">
          Where and when this contact agreed to receive email — required
          under NDPA. Leave blank if you&rsquo;re not recording a new
          consent event right now.
        </p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-[12.5px] font-medium text-ink-700">
              Source
            </label>
            <input
              name="consentSource"
              placeholder="e.g. Account opening form"
              className="w-full rounded-lg border border-mist-300/60 px-3.5 py-2.5 text-[13.5px] focus:border-brass focus:outline-none focus:ring-2 focus:ring-brass/25"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-[12.5px] font-medium text-ink-700">Date</label>
            <input
              name="consentDate"
              type="date"
              className="w-full rounded-lg border border-mist-300/60 px-3.5 py-2.5 text-[13.5px] focus:border-brass focus:outline-none focus:ring-2 focus:ring-brass/25"
            />
          </div>
        </div>
      </div>

      {state.error && (
        <div className="mt-5 rounded-lg border border-danger/30 bg-danger/5 px-3.5 py-2.5 text-[12.5px] text-danger">
          {state.error}
        </div>
      )}

      <div className="mt-6 flex items-center gap-3">
        <SubmitButton label={contact ? "Save changes" : "Add contact"} />
        <button
          type="button"
          onClick={onClose}
          className="text-[12.5px] font-medium text-mist-700 hover:text-ink-900"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
