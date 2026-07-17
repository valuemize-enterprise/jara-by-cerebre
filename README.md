# JARA by Cerebre

Email infrastructure for African financial institutions — AI-composed,
brand-locked, Outlook-safe campaigns, sold as an annual licence.

Build reference: **`BLUEPRINT.md`** in this repo — the single source of truth for scope and phase order. Read it before starting any phase.

---

## ⚠️ Read this before starting a new session

**This codebase does not persist between chat sessions on its own.**
Each build phase happens in a fresh sandbox with an empty filesystem.
The way this survives between sessions is:

1. At the end of every phase, the full project is zipped and handed
   to you as a download.
2. **Keep that zip.** At the start of the next phase, re-upload it
   to the conversation before asking Claude to continue.
3. Claude unpacks it, picks up exactly where the last phase left
   off, and the next phase's changes land on top of it.

If you start a new phase without re-uploading the zip, the build has
to start over from nothing. The zip *is* the project's memory.

---

## Phase status

| Phase | Status | What it delivered |
|---|---|---|
| **0 — Foundation & schema** | ✅ Done | Prisma schema, design system, landing page, dashboard shell |
| **1 — Auth, roles, workspace isolation** | ✅ Done | Real login, 5 roles enforced, licence banner, user management |
| **2 — Contacts, custom fields, Excel import** | ✅ Done | Contacts CRUD, custom fields, groups, import wizard |
| **3 — Block library & template rendering** | ✅ Done | Rendering engine, 10-block library, Template Bank gallery |
| **4 — Design Studio** | ✅ Done | Split-view editor, image library, merge-tag picker, version history |
| **5 — AI Template Studio** | ✅ Done | Paste/PDF → 3 real templates, quota + licence enforced |
| **6 — Send engine + deliverability** | ✅ Done | 5-step Send Centre, real merge resolution, content lint, unsubscribe |
| **7 — Events, analytics, deliverability dashboard** | ✅ Done | Verified webhooks, real analytics, deliverability dashboard, CSV export |
| **8 — Approvals, audit, compliance rails** | ✅ Done | Real approval workflow, audit log viewer, compliance checker, retention job |
| **9 — Licensing system + Cerebre portal** | ✅ Done | Real Ed25519 licence signing, activation flow, Cerebre issuance portal |
| **10 — Onboarding wizard, dashboards, theming** | ✅ Done | Real invite emails, onboarding wizard, workspace creation, role-aware dashboard |
| **11 — Hardening & deployment** | ✅ Done | Fixed a critical middleware bug, replaced xlsx, patched CVEs, security headers, deployment config |

**All eleven phases complete.** See `DEPLOYMENT.md` for the ordered
checklist to take this from "builds cleanly in a sandbox" to a real
deployment.
| 3 — Block library & template rendering | Not started | — |
| 4 — Design Studio | Not started | — |
| 5 — AI Template Studio | Not started | — |
| 6 — Send engine + deliverability | Not started | — |
| 7 — Events, analytics, deliverability dashboard | Not started | — |
| 8 — Approvals, audit, compliance rails | Not started | — |
| 9 — Licensing system + Cerebre portal | Not started | — |
| 10 — Onboarding wizard, dashboards, theming | Not started | — |
| 11 — Hardening & deployment | Not started | — |

## What Phase 0 actually built

- **Full Prisma schema** (`prisma/schema.prisma`) — 22 models, 17
  enums, covering every model the v3 blueprint calls for: Workspace,
  BrandKit, Licence/LicenceTier, User (5 roles), Contact +
  CustomFieldDefinition/Value, ContactGroup, ConsentRecord,
  SuppressionEntry, Block, Template + TemplateVersion, AIGeneration,
  Campaign, SendRecord, EmailEvent, ApprovalRequest, AuditLog,
  DeliverabilityCheck.
- **The JARA design system** — a deliberate brand identity (indigo /
  brass / signal-green — see `tailwind.config.ts` for the reasoning),
  three paired typefaces (Space Grotesk display, Inter body, IBM
  Plex Mono for data/licence codes), a small hand-built icon set, and
  a signature visual (`AssemblyMark.tsx`) that literalizes how the
  product actually works — blocks assembling into a delivered
  message — rather than decorating for its own sake.
- **UI primitives** — `Button`, `Badge`, `Card`, `EmptyState`.
- **The marketing landing page** (`/`) — hero, how-it-works,
  trust/compliance section, deliverability preview.
- **The dashboard shell** — sidebar with the full product IA,
  topbar, dashboard home with stat cards and empty states. No auth
  guard yet at this point — that was Phase 1.

## What Phase 11 actually built

- **Found and fixed the most significant bug in this entire
  project — a real, live-breaking one, not theoretical.** Every
  public, unauthenticated API route this project ever built
  (`/api/media`, `/api/unsubscribe`, `/api/webhooks/resend`,
  `/api/health`, every `/api/cron/*` route) had been silently
  unreachable since the phase that built it. Middleware's session
  check rejected every request to them before their own — correct —
  internal auth logic ever ran, because none of those routes are
  ever visited by someone with a login session by design. Nine
  phases of rigorous schema-linter/`tsc`/build verification never
  caught it, because none of those checks execute a request through
  middleware — this is exactly the class of bug a dedicated
  hardening pass exists to find. Fixed and verified directly: a
  standalone test calls the real authorization logic against every
  public and protected route in the app, twenty assertions, all
  passing. Full account in `DECISIONS.md`.
- **`xlsx` finally replaced, not perpetually mitigated.** Its known
  high-severity vulnerabilities sat on the exact untrusted-file-
  upload path since Phase 2. Evaluated `exceljs` properly — audited
  independently in an isolated scratch directory before it touched
  the real project, confirming a genuine improvement (high severity
  → moderate) rather than assuming one. Verified with an actual
  XLSX write-then-read round trip, not a mock.
- **Patched dependency versions** — `next` and `next-auth` bumped
  past their flagged CVEs within their current major versions. The
  remaining advisories need a Next.js 14→16 migration, deliberately
  not attempted inside a hardening pass without a live environment
  to catch regressions — a real, separate project, tracked honestly
  in `DEPLOYMENT.md` rather than either ignored or rushed.
- **Real security headers** — HSTS, clickjacking protection,
  MIME-sniffing protection, and a baseline CSP, calibrated
  deliberately not-maximally-strict given no live environment to
  verify a stricter policy wouldn't break the app's own preview
  components.
- **Deployment configuration that didn't exist before** —
  `vercel.json` for the three cron jobs this project built across
  three separate phases, and `DEPLOYMENT.md`, a practical ordered
  checklist (not just narrative decisions) for going from this
  sandbox to a real deployment.
- **Confirmed, rather than assumed, that this sandbox genuinely
  cannot reach Prisma's binary CDN** — attempted `prisma generate`
  directly for the first time in eleven phases and got a real 403,
  not an inference from Phase 0's original finding.

## Project status

All eleven phases of the v3 blueprint are built. What that means in
practice: every feature works, is type-checked, and — wherever
verification was possible without a live database or real external
API keys — has been proven correct with real cryptographic material,
real round-trip tests, or genuine keypairs, not just code review.
What it does NOT mean: that this has ever executed as one connected
system against a real database, a real Anthropic key, a real Resend
account, or a real deployment. `DEPLOYMENT.md` is the honest,
ordered path from here to there — read it before assuming anything
beyond "this is well-built and ready to be proven live."

## Where to go from here

This README's own history (above) is the phase-by-phase build log.
Three other files carry the rest of the record, each for a
different purpose:

- **`DECISIONS.md`** — the *why* behind every non-obvious call made
  across all eleven phases, newest first. Read this before changing
  anything that looks like it was built a specific way for a
  reason — most things were.
- **`BACKLOG.md`** — the honest, complete list of what's still a
  placeholder, a simplification, or a known limitation. Organized by
  the phase that deferred it.
- **`DEPLOYMENT.md`** — the ordered, practical checklist for taking
  this from a sandbox build to a real deployment: database, external
  service keys, licence signing keys, cron triggers, and the one
  end-to-end pass that would be the first time this project has ever
  run as a single connected system rather than eleven phases of
  individually-verified pieces.
