import type { Config } from "tailwindcss";

// ─────────────────────────────────────────────────────────────
// JARA design tokens
//
// JARA is infrastructure, not a marketing product — the palette
// avoids the three "AI-generated" defaults (cream+serif+terracotta,
// near-black+neon, broadsheet hairlines). Instead: a deep indigo
// base (trust, precision, night-sky-over-Lagos), a brass accent
// (premium, African, warm — not the expected lime/lime-green
// fintech cliché), and a signal-green reserved ONLY for delivery/
// success states, because JARA's entire pitch is "it arrives."
// ─────────────────────────────────────────────────────────────

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: {
          DEFAULT: "#0B1220",   // primary text, darkest surface
          900: "#0B1220",
          800: "#101B33",       // hero / dark surface
          700: "#182642",
          600: "#24365A",
        },
        brass: {
          DEFAULT: "#C9A24B",   // signature accent — premium, warm
          50: "#FBF6E9",
          100: "#F3E5BF",
          300: "#DDBD7C",
          500: "#C9A24B",
          600: "#A8813A",
          700: "#7D5F29",
        },
        signal: {
          DEFAULT: "#2FAE83",   // reserved for delivered/success only
          50: "#E9F8F2",
          300: "#7FD1B4",
          500: "#2FAE83",
          700: "#1F7C5D",
        },
        paper: {
          DEFAULT: "#F7F5F0",   // warm off-white surface
          50: "#FCFBF8",
          100: "#F7F5F0",
          200: "#EDE9DF",
        },
        mist: {
          DEFAULT: "#8A93A6",   // muted text, borders
          300: "#C7CCD8",
          500: "#8A93A6",
          700: "#5B637A",
        },
        danger: "#C24C3D",
      },
      fontFamily: {
        display: ["var(--font-display)", "system-ui", "sans-serif"],
        body: ["var(--font-body)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      letterSpacing: {
        tightest: "-0.04em",
        widest2: "0.28em",
      },
      boxShadow: {
        card: "0 1px 2px rgba(11,18,32,0.04), 0 8px 24px -8px rgba(11,18,32,0.10)",
        elevated: "0 24px 60px -20px rgba(11,18,32,0.35)",
        glow: "0 0 0 1px rgba(201,162,75,0.16), 0 12px 32px -12px rgba(201,162,75,0.35)",
      },
      borderRadius: {
        xl2: "1.25rem",
      },
      backgroundImage: {
        "grid-fade":
          "linear-gradient(180deg, rgba(201,162,75,0.08) 0%, rgba(201,162,75,0) 60%)",
      },
    },
  },
  plugins: [],
};

export default config;
