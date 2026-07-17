"use client";

import { useFormState, useFormStatus } from "react-dom";
import { useTransition } from "react";
import { createFieldAction, deleteFieldAction, type FieldFormState } from "./actions";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import type { CustomFieldType } from "@prisma/client";

const initialState: FieldFormState = { error: null };

const TYPE_LABELS: Record<CustomFieldType, string> = {
  TEXT: "Text",
  NUMBER: "Number",
  DATE: "Date",
};

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="primary" size="sm" disabled={pending}>
      {pending ? "Adding…" : "Add field"}
    </Button>
  );
}

export function FieldsManager({
  fields,
}: {
  fields: { id: string; key: string; label: string; fieldType: CustomFieldType }[];
}) {
  const [state, formAction] = useFormState(createFieldAction, initialState);
  const [isPending, startTransition] = useTransition();

  return (
    <div className="space-y-6">
      <form
        action={formAction}
        className="rounded-2xl border border-mist-300/30 bg-white p-6"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_160px_auto]">
          <div>
            <label className="mb-1.5 block text-[12.5px] font-medium text-ink-700">
              Field name
            </label>
            <input
              name="label"
              required
              placeholder="e.g. Account Number, Fund Type, Relationship Manager"
              className="w-full rounded-lg border border-mist-300/60 px-3.5 py-2.5 text-[13.5px] focus:border-brass focus:outline-none focus:ring-2 focus:ring-brass/25"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-[12.5px] font-medium text-ink-700">Type</label>
            <select
              name="fieldType"
              defaultValue="TEXT"
              className="w-full rounded-lg border border-mist-300/60 bg-white px-3.5 py-2.5 text-[13.5px] focus:border-brass focus:outline-none focus:ring-2 focus:ring-brass/25"
            >
              <option value="TEXT">Text</option>
              <option value="NUMBER">Number</option>
              <option value="DATE">Date</option>
            </select>
          </div>
          <div className="flex items-end">
            <SubmitButton />
          </div>
        </div>
        {state.error && (
          <div className="mt-4 rounded-lg border border-danger/30 bg-danger/5 px-3.5 py-2.5 text-[12.5px] text-danger">
            {state.error}
          </div>
        )}
      </form>

      <Card>
        {fields.length === 0 ? (
          <div className="px-6 py-10 text-center text-[13.5px] text-mist-500">
            No custom fields yet. Add one above — Account Number and Fund
            Type are common starting points for RMB.
          </div>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b border-mist-300/25 text-left text-[11.5px] font-semibold uppercase tracking-wide text-mist-500">
                <th className="px-6 py-4">Field</th>
                <th className="px-0 py-4">Merge tag</th>
                <th className="px-0 py-4">Type</th>
                <th className="px-6 py-4 text-right">&nbsp;</th>
              </tr>
            </thead>
            <tbody>
              {fields.map((f) => (
                <tr key={f.id} className="border-b border-mist-300/20 last:border-0">
                  <td className="py-4 pl-6 pr-4 font-medium text-ink-900">{f.label}</td>
                  <td className="py-4 pr-4">
                    <code className="rounded bg-paper-100 px-2 py-1 font-mono text-[12px] text-ink-700">
                      {`{{${f.key}}}`}
                    </code>
                  </td>
                  <td className="py-4 pr-4">
                    <Badge tone="mist">{TYPE_LABELS[f.fieldType]}</Badge>
                  </td>
                  <td className="py-4 pr-6 text-right">
                    <button
                      disabled={isPending}
                      onClick={() => {
                        if (confirm(`Delete "${f.label}"? This removes it from every contact.`)) {
                          startTransition(() => deleteFieldAction(f.id));
                        }
                      }}
                      className="text-[12.5px] font-medium text-mist-700 hover:text-danger disabled:opacity-40"
                    >
                      Delete
                    </button>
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
