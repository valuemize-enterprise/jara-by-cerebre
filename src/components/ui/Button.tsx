import { ButtonHTMLAttributes, forwardRef } from "react";

type Variant = "primary" | "secondary" | "ghost" | "dark";
type Size = "sm" | "md" | "lg";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

const variantClasses: Record<Variant, string> = {
  primary:
    "bg-brass text-ink-900 hover:bg-brass-600 shadow-glow border border-brass-600/40",
  secondary:
    "bg-white text-ink-900 border border-mist-300 hover:border-ink-800 hover:bg-paper-100",
  ghost: "bg-transparent text-ink-900 hover:bg-ink-900/5",
  dark: "bg-ink-900 text-paper hover:bg-ink-800 border border-white/10",
};

const sizeClasses: Record<Size, string> = {
  sm: "text-[13px] px-3.5 py-2 rounded-lg gap-1.5",
  md: "text-sm px-5 py-2.5 rounded-xl gap-2",
  lg: "text-[15px] px-7 py-3.5 rounded-xl gap-2.5",
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = "primary", size = "md", className = "", children, ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={`inline-flex items-center justify-center font-medium font-body transition-all duration-150 active:scale-[0.98] disabled:opacity-40 disabled:pointer-events-none ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
        {...props}
      >
        {children}
      </button>
    );
  }
);
Button.displayName = "Button";
