import type { LicenceState } from "@/lib/licence";
import { IconShield } from "@/components/ui/icons";

const COPY: Record<LicenceState["band"], { tone: string; message: (days: number) => string } | null> = {
  ACTIVE: null,
  RENEWAL_90: {
    tone: "bg-mist-300/15 border-mist-300/40 text-ink-700",
    message: (d) => `Your JARA licence renews in ${d} days. No action needed yet.`,
  },
  RENEWAL_30: {
    tone: "bg-brass-50 border-brass-300/60 text-brass-700",
    message: (d) => `Your JARA licence renews in ${d} days — renewal codes are issued by Cerebre.`,
  },
  RENEWAL_7: {
    tone: "bg-danger/10 border-danger/30 text-danger",
    message: (d) =>
      d >= 0
        ? `Only ${d} days left on your licence. Renew now to avoid any interruption to sending.`
        : `Your licence expired ${Math.abs(d)} days ago.`,
  },
  RESTRICTED: {
    tone: "bg-danger/10 border-danger/30 text-danger",
    message: () =>
      "Your JARA licence has expired. All your data is still here and fully exportable — but sending and AI generation are locked until you enter a new licence code.",
  },
};

export function LicenceBanner({ state }: { state: LicenceState }) {
  const entry = COPY[state.band];
  if (!entry) return null;

  return (
    <div className={`flex items-center gap-3 border-b px-7 py-2.5 text-[12.5px] font-medium ${entry.tone}`}>
      <IconShield className="h-4 w-4 flex-shrink-0" />
      <span>{entry.message(state.daysRemaining)}</span>
    </div>
  );
}
