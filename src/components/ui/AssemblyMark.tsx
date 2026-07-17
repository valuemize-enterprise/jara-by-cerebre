/**
 * AssemblyMark
 * ─────────────────────────────────────────────────────────────
 * JARA's signature element. A grid of brand-locked blocks, a few
 * of them "selected" for this composition, resolving into an
 * envelope with a delivered mark.
 *
 * This isn't decoration — it's a literal diagram of how JARA
 * works: the AI never freehands a layout, it selects from a
 * fixed library of approved blocks and assembles them into a
 * message that is guaranteed to render and guaranteed to arrive.
 */
export function AssemblyMark({ className = "" }: { className?: string }) {
  const cols = 5;
  const rows = 5;
  const size = 24;
  const gap = 13;
  const step = size + gap;
  const startX = 8;
  const startY = 8;

  const active: Record<string, "brass" | "signal"> = {
    "0,2": "brass",
    "1,4": "signal",
    "2,1": "brass",
    "3,3": "signal",
    "4,0": "brass",
  };

  const blocks: { x: number; y: number; key: string }[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      blocks.push({ x: startX + c * step, y: startY + r * step, key: `${r},${c}` });
    }
  }

  const fillFor = (key: string) => {
    if (active[key] === "brass") return "#C9A24B";
    if (active[key] === "signal") return "#2FAE83";
    return "#8A93A6";
  };
  const opacityFor = (key: string) => (active[key] ? 0.95 : 0.14);

  return (
    <svg
      viewBox="0 0 520 320"
      fill="none"
      className={className}
      role="img"
      aria-label="Approved message blocks assembling into a delivered email"
    >
      {/* connector signal lines — data in transit, dashed like a transmitted signal */}
      <path d="M 78 60 C 220 40, 300 70, 372 130" stroke="#C9A24B" strokeOpacity="0.55" strokeWidth="1.5" strokeDasharray="3 6" fill="none" />
      <path d="M 116 176 C 240 190, 320 160, 372 150" stroke="#C9A24B" strokeOpacity="0.4" strokeWidth="1.5" strokeDasharray="3 6" fill="none" />
      <path d="M 154 268 C 260 250, 330 200, 372 170" stroke="#2FAE83" strokeOpacity="0.45" strokeWidth="1.5" strokeDasharray="3 6" fill="none" />

      {/* block grid */}
      {blocks.map((b) => (
        <rect
          key={b.key}
          x={b.x}
          y={b.y}
          width={size}
          height={size}
          rx={6}
          fill={fillFor(b.key)}
          fillOpacity={opacityFor(b.key)}
        />
      ))}

      {/* assembled envelope */}
      <rect x="372" y="92" width="132" height="96" rx="10" stroke="#C9A24B" strokeWidth="2" fill="#101B33" fillOpacity="0.55" />
      <path d="M372 100 L438 148 L504 100" stroke="#C9A24B" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />

      {/* delivered mark */}
      <circle cx="486" cy="196" r="15" fill="#2FAE83" />
      <path d="M479 196 L484 201 L493 190" stroke="#0B1220" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
