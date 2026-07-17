"use client";

import { useFormState, useFormStatus } from "react-dom";
import { loginAction, type LoginState } from "./actions";
import { Button } from "@/components/ui/Button";

const initialState: LoginState = { error: null };

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="primary" size="lg" className="w-full" disabled={pending}>
      {pending ? "Signing in…" : "Sign in"}
    </Button>
  );
}

export function LoginForm() {
  const [state, formAction] = useFormState(loginAction, initialState);

  return (
    <form action={formAction} className="space-y-5">
      <div>
        <label
          htmlFor="email"
          className="mb-1.5 block text-[13px] font-medium text-ink-700"
        >
          Work email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          placeholder="you@rmb.com.ng"
          className="w-full rounded-xl border border-mist-300/60 bg-white px-4 py-3 text-[14.5px] text-ink-900 placeholder:text-mist-500 focus:border-brass focus:outline-none focus:ring-2 focus:ring-brass/25"
        />
      </div>

      <div>
        <label
          htmlFor="password"
          className="mb-1.5 block text-[13px] font-medium text-ink-700"
        >
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          placeholder="••••••••••"
          className="w-full rounded-xl border border-mist-300/60 bg-white px-4 py-3 text-[14.5px] text-ink-900 placeholder:text-mist-500 focus:border-brass focus:outline-none focus:ring-2 focus:ring-brass/25"
        />
      </div>

      {state.error && (
        <div className="rounded-xl border border-danger/30 bg-danger/5 px-4 py-3 text-[13px] text-danger">
          {state.error}
        </div>
      )}

      <SubmitButton />

      <p className="pt-1 text-center text-[12.5px] text-mist-500">
        Access is provisioned by your workspace admin. No self-service
        sign-up on a banking platform — as it should be.
      </p>
    </form>
  );
}
