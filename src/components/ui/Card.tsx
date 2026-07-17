export function Card({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-2xl border border-mist-300/30  shadow-card ${className}`}
    >
      {children}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center px-8 py-16">
      {icon && (
        <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-brass-50 text-brass-600">
          {icon}
        </div>
      )}
      <h3 className="font-display text-[17px] font-semibold text-ink-900">{title}</h3>
      <p className="mt-2 max-w-sm text-[13.5px] leading-relaxed text-mist-700">
        {description}
      </p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
