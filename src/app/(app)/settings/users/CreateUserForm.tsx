"use client";

import { useFormState, useFormStatus } from "react-dom";
import { useState } from "react";
import { createUserAction, type CreateUserState } from "./actions";
import { Button } from "@/components/ui/Button";
import { IconPlus, IconCheckCircle } from "@/components/ui/icons";

const initialState: CreateUserState = {
  error: null,
  createdTempPassword: null,
  createdEmail: null,
  inviteEmailSent: false,
};

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="primary" size="sm" disabled={pending}>
      {pending ? "Adding…" : "Add user"}
    </Button>
  );
}

export function CreateUserForm() {
  const [state, formAction] = useFormState(createUserAction, initialState);
  const [open, setOpen] = useState(false);

  if (state.createdTempPassword) {
    return (
      <div className="rounded-2xl border border-signal-300/50 bg-signal-50 p-6">
        <div className="flex items-center gap-2.5 text-signal-700">
          <IconCheckCircle className="h-5 w-5" />
          <span className="font-display text-[14.5px] font-semibold">
            {state.createdEmail} was added
          </span>
        </div>
        <p className="mt-3 text-[13px] leading-relaxed text-ink-700">
          {state.inviteEmailSent ? (
            <>
              An invite email with this password was sent to {state.createdEmail}. You can also
              share it directly — it won&rsquo;t be shown again.
            </>
          ) : (
            <>
              The invite email couldn&rsquo;t be sent — share this temporary password with them
              directly instead. It won&rsquo;t be shown again.
            </>
          )}{" "}
          They&rsquo;ll be prompted to set their own password on first sign-in.
        </p>
        <div className="mt-3 inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2.5 font-mono text-[13.5px] text-ink-900">
          {state.createdTempPassword}
        </div>
        <div className="mt-4">
          <Button variant="secondary" size="sm" onClick={() => window.location.reload()}>
            Done
          </Button>
        </div>
      </div>
    );
  }

  if (!open) {
    return (
      <Button variant="primary" size="sm" onClick={() => setOpen(true)}>
        <IconPlus className="h-4 w-4" /> Add user
      </Button>
    );
  }

  return (
    <form action={formAction} className="rounded-2xl border border-mist-300/30 bg-white p-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <label className="mb-1.5 block text-[12.5px] font-medium text-ink-700">Name</label>
          <input
            name="name"
            required
            placeholder="Ada Obi"
            className="w-full rounded-lg border border-mist-300/60 px-3.5 py-2.5 text-[13.5px] focus:border-brass focus:outline-none focus:ring-2 focus:ring-brass/25"
          />
        </div>
        <div>
          <label className="mb-1.5 block text-[12.5px] font-medium text-ink-700">Email</label>
          <input
            name="email"
            type="email"
            required
            placeholder="ada@rmb.com.ng"
            className="w-full rounded-lg border border-mist-300/60 px-3.5 py-2.5 text-[13.5px] focus:border-brass focus:outline-none focus:ring-2 focus:ring-brass/25"
          />
        </div>
        <div>
          <label className="mb-1.5 block text-[12.5px] font-medium text-ink-700">Role</label>
          <select
            name="role"
            defaultValue="SENDER"
            className="w-full rounded-lg border border-mist-300/60 bg-white px-3.5 py-2.5 text-[13.5px] focus:border-brass focus:outline-none focus:ring-2 focus:ring-brass/25"
          >
            <option value="ADMIN">Admin</option>
            <option value="EDITOR">Editor</option>
            <option value="SENDER">Sender</option>
            <option value="VIEWER">Viewer</option>
          </select>
        </div>
      </div>

      {state.error && (
        <div className="mt-4 rounded-lg border border-danger/30 bg-danger/5 px-3.5 py-2.5 text-[12.5px] text-danger">
          {state.error}
        </div>
      )}

      <div className="mt-5 flex items-center gap-3">
        <SubmitButton />
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="text-[12.5px] font-medium text-mist-700 hover:text-ink-900"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
