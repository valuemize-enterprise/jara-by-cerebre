import Link from "next/link";
import { requireRole } from "@/lib/session";
import { NewTemplateForm } from "./NewTemplateForm";

export default async function NewTemplatePage() {
  await requireRole("create_template");

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div>
        <Link href="/templates" className="text-[12.5px] font-medium text-mist-500 hover:text-ink-900">
          ← Back to Template Bank
        </Link>
        <h1 className="mt-3 font-display text-[24px] font-semibold tracking-tightest text-ink-900">
          New template
        </h1>
        <p className="mt-1 text-[13.5px] text-mist-700">
          Give it a name and a category — the Design Studio opens next.
        </p>
      </div>

      <NewTemplateForm />
    </div>
  );
}
