# JARA by Cerebre — Final Build Blueprint v3
**Status: BUILD-READY. All decisions locked. No open items.**
**Supersedes v1 and v2. This is the document the code gets built from.**

---

## 1. Locked decisions (the answers to v2's open items)

**D1 — Hosting: Cerebre-cloud, multi-tenant, African region.**
JARA v1 ships as Cerebre-hosted SaaS on cloud infrastructure with the database in AWS `af-south-1` (Cape Town) for African data residency. Why this is the win-win: RMB gets a managed, always-updated, CISO-documentable service with NDPA-aligned residency and zero internal IT burden; Cerebre keeps a recurring **hosting & managed-service margin inside every licence**, retains upgrade control (one codebase to maintain, not one per client), and every future client onboards onto infrastructure that already exists. On-premise remains on the price list as a quotable Enterprise+ option (higher setup fee, the licence-key system already supports offline verification) — offered, not defaulted. If RMB's CISO pushes, the fallback that usually satisfies banks is a **dedicated single-tenant cloud instance** (their own database + subdomain, still Cerebre-managed) — priced between shared cloud and on-premise. All three postures run the same codebase; only config differs.

**D2 — Sending domain: dedicated subdomain, finalised at onboarding, never a build blocker.**
The build treats the sending domain as workspace config, not code. Recommendation to put to RMB: `updates.rmb.com.ng` (transactional/client notices) — a dedicated subdomain isolates JARA's sender reputation from their corporate mail so nothing JARA sends can ever affect their staff Outlook reputation, and vice versa. The onboarding wizard (§5) walks their IT through the three DNS records (SPF, DKIM, DMARC) with live verification checks. Until verified, JARA runs in test mode against a Cerebre sandbox domain — so the build, the demo, and staff training all proceed with zero dependency on their DNS timeline.

**D3 — Style presets: FINAL.** UI names: **Simple & Sophisticated · Modern · Luxurious.** Mapped respectively to the Editorial, Classic, and Dark design systems already validated with RMB in this project.

**D4 — AI quotas & packages: locked per your numbers — 10 / 30 / 60 generations per month.** Full package structure in §2.

---

## 2. The JARA packages (product = pricing = build spec)

Tiers are enforced by the licence key (quotas encoded in the signed code). Every number below is a `LicenceTier` field in the schema, so tiers are data, not code — Cerebre can create custom tiers for any client without a deploy.

| | **JARA Essential** | **JARA Professional** | **JARA Enterprise** |
|---|---|---|---|
| AI generations / month | **10** | **30** | **60** |
| Users | 5 | 15 | Unlimited |
| Emails / month | 5,000 | 20,000 | 75,000 |
| Contacts | 2,500 | 10,000 | Unlimited |
| Template Bank | ✔ | ✔ | ✔ |
| Design Studio + image library | ✔ | ✔ | ✔ |
| Excel import + custom fields | ✔ | ✔ | ✔ |
| Approval workflow | ✔ | ✔ | ✔ |
| Audit log & compliance exports | ✔ | ✔ | ✔ |
| Deliverability dashboard | ✔ | ✔ | ✔ |
| Tone & compliance AI assistant | — | ✔ | ✔ |
| PDF report summariser | — | ✔ | ✔ |
| Send-time optimisation + insights AI | — | — | ✔ |
| Sandbox training workspace | — | ✔ | ✔ |
| Dedicated single-tenant instance | — | — | Optional add-on |
| Support | Email, 48h | Email + call, 24h | Priority, 8h + quarterly review |

**Add-ons (Cerebre's additional income lines, all data-driven, no code changes):**
- **Extra AI generations:** top-up packs (e.g. +10 generations) purchasable mid-month — quota exhaustion becomes revenue, not frustration.
- **JARA Plus:** human-designed template drops from Cerebre (N templates/quarter) + custom template request SLA. This preserves your design-service revenue as a productised line.
- **Managed Campaigns:** Cerebre runs their sends for them (full-service tier for clients who want hands-off).
- **On-premise / dedicated instance:** premium setup fee + higher annual.
- **Annual Communication Report + strategy session:** bundled into Enterprise, sellable to lower tiers.
- **New-brand onboarding fee:** every future client pays setup (§5 makes this nearly pure margin).

RMB's recommended entry point: **Professional** (30 generations, approval workflow needs, compliance assistant included) — with Enterprise as the natural upgrade once adoption spreads across departments.

---

## 3. Multi-brand architecture (the resale engine)

**Principle: a new client is a row in the database, not a new build.** Everything brand-specific lives in one place — the **BrandKit** — and everything else is shared platform.

**BrandKit (per workspace) contains:**
- Identity: brand name, logos (light + dark variants), favicon
- Palette: primary, accent, dark, light, muted (hex values — the block renderer consumes these as variables at compile time)
- Typography: email-safe font stack selection
- Structural config: header band style, footer composition, social links, legal disclaimer text (locked block content), physical address
- Sending config: domain, from-name, reply-to
- Regulatory pack: disclaimer variants per email category, retention period, consent text
- App theming: the JARA UI itself re-skins from the same palette (client sees "their" tool)

**What this means concretely in the build:** blocks never hardcode `#fa9d1e` — they reference `brand.accent`. The AI composes against the block library + whichever BrandKit the workspace carries. The five-template RMB corpus becomes the *structural* library; colours and identity resolve per brand at render time. Deploying for Bank #2 = run the onboarding wizard, upload their logos, enter their hex codes and disclaimer, verify their DNS — **zero code, same afternoon.** Custom functionality requests are the only thing that touches code, and those are quoted separately (another income line).

RMB is workspace #1 and the reference implementation — but from the first line of code, nothing RMB-specific is ever hardcoded.

---

## 4. Everything carried forward (unchanged, still binding)

From v1/v2, all still in force: Next.js 14 + Prisma/Postgres (Supabase, `af-south-1`) + Auth.js (2FA, five roles incl. SUPER_ADMIN) + Resend + Anthropic API · block-based templates compiled to Outlook-safe table HTML (the never-scatter guarantee) · AI assembles compositions, never raw HTML · contacts with client-defined custom fields + Excel import wizard with column mapping · merge tags with unresolved-tag send blocking · suppression list + consent records · approval workflow with rendered-preview approvals · immutable audit log (6-year retention) · locked disclaimer blocks · one-click unsubscribe + List-Unsubscribe headers · the full deliverability subsystem (auth wizard, content linting, plain-text multipart, warm-up throttling, hygiene, live dashboard) · licence keys: signed codes, 90/30/7 banners, grace mode (data readable/exportable forever; sending + AI lock on expiry) · Cerebre portal: licence manager, anonymous health pings, upgrade delivery · sales framing: "every known cause of spam-foldering engineered out and monitored live" — never "guaranteed inbox."

---

## 5. Onboarding wizard (built once, sells every future client)

A guided flow the Cerebre team (or eventually the client's admin) completes for any new deployment:

1. **Brand** — name, logos, palette hexes, font stack → live preview of a sample email re-rendering in their brand as they type
2. **Legal & compliance** — disclaimer text per category, regulator line, retention period, consent wording
3. **Sending domain** — enter subdomain → wizard displays the exact SPF/DKIM/DMARC records → live verification check → test mode until green
4. **Team** — invite users, assign roles, enforce 2FA
5. **Contacts** — first Excel import with field mapping
6. **Licence** — paste the signed licence code → tier activates
7. **First send** — guided test campaign to their own team

Steps 1–2 are what make "deploy for another financial institution easily" literal: the wizard *is* the deployment.

---

## 6. Final build phases (what we execute, in order)

- **Phase 0 — Foundation & schema.** Scaffold; full Prisma schema including Workspace, BrandKit, LicenceTier/Licence (signed-key verification), Block, Template(+versions), Contact(+CustomFieldDef/Value), Group, Campaign, SendRecord, EmailEvent, SuppressionEntry, ConsentRecord, ApprovalRequest, AuditLog, AIGeneration (quota ledger), DeliverabilityCheck. Brand-variable design baked into the block model from line one.
- **Phase 1 — Auth, roles, workspace isolation, licence middleware.** Five roles, 2FA-ready, workspace scoping, grace-mode gating on send/AI routes.
- **Phase 2 — Contacts engine.** CRUD, custom field definitions, groups, Excel import wizard (map → validate → import), suppression, consent, MX validation.
- **Phase 3 — Block library & rendering.** The structural blocks extracted from the five-template corpus, brand-variable compilation to Outlook-safe HTML, Template Bank UI, version history, the Outlook-safety linter.
- **Phase 4 — Design Studio.** Split-view editor, text slots, image library + upload/crop + CDN, merge-tag picker, locked-element affordances, save-to-bank.
- **Phase 5 — AI Template Studio.** Paste/PDF/doc extraction → structured composition via Anthropic API → 3 variants (Simple & Sophisticated / Modern / Luxurious) → Design Studio handoff. Quota ledger enforcement per licence tier. Subject-line generator rides along here (same call pattern).
- **Phase 6 — Send engine + deliverability.** Send wizard, per-recipient merge, tag blocking, suppression skip, plain-text multipart, spam-content linting, warm-up throttling, Resend batching, scheduling cron.
- **Phase 7 — Events, analytics, deliverability dashboard.** Signed webhooks, auto-suppression, campaign + aggregate analytics, live SPF/DKIM/DMARC + reputation dashboard, compliance exports.
- **Phase 8 — Approvals, audit, compliance AI.** Approval queue, immutable audit middleware, locked disclaimers, unsubscribe enforcement, retention jobs, tone & compliance assistant (Professional+ gate).
- **Phase 9 — Licensing system + Cerebre portal.** Key generation/signing CLI + portal, in-app activation, grace mode, renewal banners, tier-gated features, health pings, Cerebre licence-manager dashboard, top-up pack purchases.
- **Phase 10 — Onboarding wizard, dashboards, white-label theming, polish.** The §5 wizard, both home dashboards, UI theming from BrandKit, empty/loading/error states.
- **Phase 11 — Hardening & deployment.** 2FA enforcement, rate limiting, IP allowlisting, field-level AES-256 on PII, security headers, CISO security pack, Resend domain verification, deploy + ops runbook.

Each phase = one session, ends committable, dependencies only flow forward. Phases 0–7 produce the sellable demo; 8–11 close procurement.

---

## 7. Build-session ground rules

1. v3 is the single source of truth; deviations get noted in the code's `DECISIONS.md`, not debated mid-phase.
2. Any idea that arrives mid-build goes to a `BACKLOG.md` for post-v1 — nothing new enters scope until Phase 11 ships.
3. Every phase ends with: migrations applied, app runs, phase features demonstrable, committed.

**Nothing left to decide. Next session: Phase 0.**
