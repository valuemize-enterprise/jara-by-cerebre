"use client";

import { useFormState, useFormStatus } from "react-dom";
import { useTransition } from "react";
import { createGroupAction, deleteGroupAction, type GroupFormState } from "./actions";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

const initialState: GroupFormState = { error: null };

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="primary" size="sm" disabled={pending}>
      {pending ? "Creating…" : "Create group"}
    </Button>
  );
}

export function GroupsManager({
  groups,
}: {
  groups: { id: string; name: string; description: string | null; memberCount: number }[];
}) {
  const [state, formAction] = useFormState(createGroupAction, initialState);
  const [isPending, startTransition] = useTransition();

  return (
    <div className="space-y-6">
      <form action={formAction} className="rounded-2xl border border-mist-300/30 bg-white p-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_1.4fr_auto]">
          <div>
            <label className="mb-1.5 block text-[12.5px] font-medium text-ink-700">Name</label>
            <input
              name="name"
              required
              placeholder="e.g. Institutional Investors"
              className="w-full rounded-lg border border-mist-300/60 px-3.5 py-2.5 text-[13.5px] focus:border-brass focus:outline-none focus:ring-2 focus:ring-brass/25"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-[12.5px] font-medium text-ink-700">
              Description <span className="text-mist-500">(optional)</span>
            </label>
            <input
              name="description"
              placeholder="Who's in this group and why"
              className="w-full rounded-lg border border-mist-300/60 px-3.5 py-2.5 text-[13.5px] focus:border-brass focus:outline-none focus:ring-2 focus:ring-brass/25"
            />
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
        {groups.length === 0 ? (
          <div className="px-6 py-10 text-center text-[13.5px] text-mist-500">
            No groups yet. Create one above, then assign contacts to it
            from their profile.
          </div>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b border-mist-300/25 text-left text-[11.5px] font-semibold uppercase tracking-wide text-mist-500">
                <th className="px-6 py-4">Group</th>
                <th className="px-0 py-4">Members</th>
                <th className="px-6 py-4 text-right">&nbsp;</th>
              </tr>
            </thead>
            <tbody>
              {groups.map((g) => (
                <tr key={g.id} className="border-b border-mist-300/20 last:border-0">
                  <td className="py-4 pl-6 pr-4">
                    <div className="font-medium text-ink-900">{g.name}</div>
                    {g.description && (
                      <div className="text-[12.5px] text-mist-500">{g.description}</div>
                    )}
                  </td>
                  <td className="py-4 pr-4 font-mono text-[13px] text-ink-700">
                    {g.memberCount}
                  </td>
                  <td className="py-4 pr-6 text-right">
                    <button
                      disabled={isPending}
                      onClick={() => {
                        if (confirm(`Delete "${g.name}"? Contacts stay — only the grouping goes.`)) {
                          startTransition(() => deleteGroupAction(g.id));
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
