import { requireRole } from "@/lib/session";
import { getAIQuotaStatus } from "@/lib/ai/quota";
import { AIStudioForm } from "./AIStudioForm";

export default async function AIStudioPage() {
  const session = await requireRole("generate_ai_template");
  const quota = await getAIQuotaStatus(session.user.workspaceId!);

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div>
        <h1 className="font-display text-[24px] font-semibold tracking-tightest text-ink-900">
          AI Template Studio
        </h1>
        <p className="mt-1 text-[13.5px] text-mist-700">
          Paste your message or upload a PDF — you&rsquo;ll get three complete,
          on-brand email templates back, ready to fine-tune in the Design
          Studio.
        </p>
      </div>

      <AIStudioForm quota={quota} />
    </div>
  );
}
