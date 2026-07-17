import { AssemblyMark } from "@/components/ui/AssemblyMark";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import Link from "next/link";
import {
  IconLayers,
  IconSparkles,
  IconInbox,
  IconShield,
  IconCheckCircle,
} from "@/components/ui/icons";

export default function LandingPage() {
  return (
    <main className="min-h-screen bg-paper">
      {/* ─────────────────────────  NAV  ───────────────────────── */}
      <header className="sticky top-0 z-30 border-b border-mist-300/25 bg-paper/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6 lg:px-10">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-ink-900">
              <span className="font-display text-[13px] font-bold text-brass">J</span>
            </div>
            <span className="font-display text-[15px] font-semibold tracking-tight">
              JARA <span className="text-mist-500 font-normal">by Cerebre</span>
            </span>
          </div>
          <nav className="hidden items-center gap-8 text-[13.5px] font-medium text-ink-700 md:flex">
            <a href="#how-it-works" className="hover:text-ink-900 transition-colors">How it works</a>
            <a href="#trust" className="hover:text-ink-900 transition-colors">Trust &amp; compliance</a>
            <a href="#packages" className="hover:text-ink-900 transition-colors">Packages</a>
          </nav>
          <div className="flex items-center gap-3">
            <Link href="/login">
              <Button variant="ghost" size="sm">Sign in</Button>
            </Link>
            <Link href="/login">
              <Button variant="primary" size="sm">Request a demo</Button>
            </Link>
          </div>
        </div>
      </header>

      {/* ─────────────────────────  HERO  ───────────────────────── */}
      <section className="relative overflow-hidden bg-ink-800">
        <div className="pointer-events-none absolute inset-0 bg-grid-fade" />
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-16 px-6 py-24 lg:grid-cols-[1.05fr_0.95fr] lg:px-10 lg:py-32">
          <div>
            <div className="mb-7 flex items-center gap-2.5">
              <span className="h-1.5 w-1.5 rounded-full bg-brass" />
              <span className="font-mono text-[11px] font-medium uppercase tracking-widest2 text-brass">
                Email infrastructure for financial institutions
              </span>
            </div>
            <h1 className="text-balance font-display text-[42px] font-semibold leading-[1.08] tracking-tightest text-white sm:text-[54px]">
              Every email arrives.
              <br />
              Every time. <span className="text-brass">On brand.</span>
            </h1>
            <p className="mt-6 max-w-lg text-balance text-[16.5px] leading-relaxed text-white/70">
              JARA replaces the copy-paste-and-pray Outlook workflow with an
              AI system that composes from your locked brand library,
              renders markup that never breaks in an inbox, and proves —
              with a live dashboard — that it landed.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-4">
              <Button variant="primary" size="lg">Request a demo</Button>
              <Button variant="dark" size="lg">See how it works</Button>
            </div>
            <div className="mt-12 flex flex-wrap items-center gap-x-8 gap-y-3 border-t border-white/10 pt-7">
              {["NDPA-aligned", "CBN-conscious controls", "AES-256 at rest", "Full audit trail"].map(
                (item) => (
                  <div key={item} className="flex items-center gap-2 text-[12.5px] text-white/55">
                    <IconShield className="h-3.5 w-3.5 text-brass/80" />
                    {item}
                  </div>
                )
              )}
            </div>
          </div>

          <div className="relative flex justify-center lg:justify-end">
            <div className="relative rounded-2xl border border-white/10 bg-white/[0.03] p-8 backdrop-blur-sm">
              <AssemblyMark className="w-full max-w-md" />
              <p className="mt-2 text-center font-mono text-[11px] text-white/40">
                approved blocks &nbsp;→&nbsp; composed message &nbsp;→&nbsp; delivered
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ─────────────────────  HOW IT WORKS  ─────────────────────── */}
      <section id="how-it-works" className="mx-auto max-w-7xl px-6 py-24 lg:px-10">
        <div className="mb-14 max-w-xl">
          <span className="font-mono text-[11px] font-medium uppercase tracking-widest2 text-brass-600">
            How it works
          </span>
          <h2 className="mt-4 font-display text-[30px] font-semibold tracking-tightest text-ink-900">
            Three steps. Nothing to learn.
          </h2>
        </div>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {[
            {
              icon: IconSparkles,
              step: "01",
              title: "Paste or upload",
              body: "Drop in a write-up or a PDF. JARA reads it and drafts three complete email variants — Simple & Sophisticated, Modern, and Luxurious — every one on-brand by construction.",
            },
            {
              icon: IconLayers,
              step: "02",
              title: "Pick, personalise, approve",
              body: "Choose a variant, adjust text and images in the Design Studio, merge in each recipient's details, and route it through approval before anything leaves the building.",
            },
            {
              icon: IconInbox,
              step: "03",
              title: "Sent, verified, logged",
              body: "JARA sends through an authenticated domain, watches for bounces in real time, and records who received what — a paper trail your compliance team will thank you for.",
            },
          ].map(({ icon: Icon, step, title, body }) => (
            <div
              key={step}
              className="group rounded-2xl border border-mist-300/30 bg-white p-7 shadow-card transition-shadow hover:shadow-elevated"
            >
              <div className="mb-5 flex items-center justify-between">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-ink-900 text-brass">
                  <Icon className="h-5 w-5" />
                </div>
                <span className="font-mono text-[12px] text-mist-500">{step}</span>
              </div>
              <h3 className="font-display text-[16.5px] font-semibold text-ink-900">{title}</h3>
              <p className="mt-2.5 text-[13.5px] leading-relaxed text-mist-700">{body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ─────────────────────────  TRUST  ─────────────────────────── */}
      <section id="trust" className="border-y border-mist-300/25 bg-paper-100">
        <div className="mx-auto max-w-7xl px-6 py-24 lg:px-10">
          <div className="grid grid-cols-1 gap-16 lg:grid-cols-2 lg:items-center">
            <div>
              <span className="font-mono text-[11px] font-medium uppercase tracking-widest2 text-brass-600">
                Built for regulated institutions
              </span>
              <h2 className="mt-4 font-display text-[30px] font-semibold tracking-tightest text-ink-900">
                Your compliance team will actually approve this.
              </h2>
              <p className="mt-5 max-w-md text-[14.5px] leading-relaxed text-mist-700">
                Every send is logged immutably. Every disclaimer is locked
                into the template — no one can send without it. Every
                contact's consent is recorded. JARA was designed with a
                bank&rsquo;s CISO in the room, not added afterward.
              </p>
              <div className="mt-8 flex flex-wrap gap-2.5">
                <Badge tone="brass">NDPA-aligned</Badge>
                <Badge tone="brass">SPF / DKIM / DMARC</Badge>
                <Badge tone="signal">Immutable audit log</Badge>
                <Badge tone="signal">Role-based access + 2FA</Badge>
                <Badge tone="mist">AES-256 at rest</Badge>
                <Badge tone="mist">TLS 1.3 in transit</Badge>
              </div>
            </div>
            <div className="rounded-2xl border border-mist-300/30 bg-white p-8 shadow-card">
              <div className="mb-6 flex items-center justify-between">
                <span className="font-display text-[15px] font-semibold text-ink-900">
                  Deliverability health
                </span>
                <Badge tone="signal">
                  <IconCheckCircle className="h-3 w-3" /> Live
                </Badge>
              </div>
              <div className="space-y-4">
                {[
                  ["SPF", "Verified"],
                  ["DKIM", "Verified"],
                  ["DMARC", "Enforced"],
                  ["Sender reputation", "Excellent"],
                ].map(([label, status]) => (
                  <div
                    key={label}
                    className="flex items-center justify-between border-b border-mist-300/25 pb-4 last:border-0 last:pb-0"
                  >
                    <span className="text-[13.5px] text-ink-700">{label}</span>
                    <span className="flex items-center gap-1.5 text-[12.5px] font-semibold text-signal-700">
                      <span className="h-1.5 w-1.5 rounded-full bg-signal" />
                      {status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─────────────────────────  FOOTER  ─────────────────────────── */}
      <footer className="bg-ink-900">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-6 py-10 lg:flex-row lg:items-center lg:px-10">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-white/10">
              <span className="font-display text-[11px] font-bold text-brass">J</span>
            </div>
            <span className="font-mono text-[11.5px] text-white/45">
              JARA by Cerebre Media Africa — email infrastructure, engineered to arrive.
            </span>
          </div>
          <div className="flex gap-6 text-[12.5px] text-white/40">
            <span>Lagos, Nigeria</span>
            <span>&copy; 2026 Cerebre Media Africa</span>
          </div>
        </div>
      </footer>
    </main>
  );
}
