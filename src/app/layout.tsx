import type { Metadata } from "next";
import { Space_Grotesk, Inter, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";

// Display face — headlines, wordmark. Geometric, confident, a little
// unusual — not the serif every "premium fintech" deck reaches for.
const display = Space_Grotesk({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-display",
  display: "swap",
});

// Body face — UI copy, dashboard text. Quiet and legible at small sizes.
const body = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-body",
  display: "swap",
});

// Utility face — data, licence codes, account numbers, quota counters.
// Reinforces "this is infrastructure" wherever precision matters.
const mono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "JARA by Cerebre — Email infrastructure for African financial institutions",
  description:
    "AI-composed, brand-locked, Outlook-safe email campaigns. Built for banks. Never scatters, always accountable.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${mono.variable}`}>
      <body className="bg-paper text-ink font-body antialiased">{children}</body>
    </html>
  );
}
