"use client";

import { useFormState, useFormStatus } from "react-dom";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createBlankTemplateAction, type CreateBlankResult } from "../[id]/edit/actions";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { CATEGORY_LABELS } from "@/lib/template-labels";
import type { TemplateCategory } from "@prisma/client";

const initialState: CreateBlankResult = { error: null, newTemplateId: null };

const CATEGORIES = Object.keys(CATEGORY_LABELS) as TemplateCategory[];

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="primary" size="md" disabled={pending}>
      {pending ? "Creating…" : "Start building"}
    </Button>
  );
}

async function action(_prev: CreateBlankResult, formData: FormData): Promise<CreateBlankResult> {
  const name = String(formData.get("name") ?? "");
  const category = String(formData.get("category") ?? "GENERAL") as TemplateCategory;
  return createBlankTemplateAction(name, category);
}

export function NewTemplateForm() {
  const [state, formAction] = useFormState(action, initialState);
  const router = useRouter();

  useEffect(() => {
    if (state.newTemplateId) {
      router.push(`/templates/${state.newTemplateId}/edit`);
    }
  }, [state, router]);

  return (
    <Card className="max-w-lg p-7">
      <form action={formAction} className="space-y-5">
        <div>
          <label className="mb-1.5 block text-[12.5px] font-medium text-ink-700">
            Template name
          </label>
          <input
            name="name"
            required
            placeholder="e.g. Quarterly Fund Report"
            className="w-full rounded-lg border border-mist-300/60 px-3.5 py-2.5 text-[13.5px] focus:border-brass focus:outline-none focus:ring-2 focus:ring-brass/25"
          />
        </div>
        <div>
          <label className="mb-1.5 block text-[12.5px] font-medium text-ink-700">Category</label>
          <select
            name="category"
            defaultValue="GENERAL"
            className="w-full rounded-lg border border-mist-300/60 bg-white px-3.5 py-2.5 text-[13.5px] focus:border-brass focus:outline-none focus:ring-2 focus:ring-brass/25"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABELS[c]}
              </option>
            ))}
          </select>
        </div>
        {state.error && (
          <div className="rounded-lg border border-danger/30 bg-danger/5 px-3.5 py-2.5 text-[12.5px] text-danger">
            {state.error}
          </div>
        )}
        <SubmitButton />
        <p className="text-[12px] text-mist-500">
          You&rsquo;ll start with a blank canvas and add blocks from the
          library — header, images, text, account details, and more.
        </p>
      </form>
    </Card>
  );
}
