type Tone = "brass" | "signal" | "mist" | "danger" | "ink";

const toneClasses: Record<Tone, string> = {
  brass: "bg-brass-50 text-brass-700 border-brass-300/60",
  signal: "bg-signal-50 text-signal-700 border-signal-300/60",
  mist: "bg-mist-300/15 text-mist-700 border-mist-300/40",
  danger: "bg-danger/10 text-danger border-danger/30",
  ink: "bg-ink-900 text-paper border-white/10",
};

export function Badge({
  children,
  tone = "mist",
  className = "",
}: {
  children: React.ReactNode;
  tone?: Tone;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide font-body ${toneClasses[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
