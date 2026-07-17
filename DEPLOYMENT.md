# DEPLOYMENT.md

A practical checklist for taking this from "builds and type-checks
cleanly in a sandbox with no live services" to an actual production
deployment. Cross-references `DECISIONS.md` throughout — that file
explains *why* each item is unverified; this one is just the
ordered list of what to actually do about it.

## 1. Database

- Provision a real Postgres instance (the blueprint's own choice was
  Supabase, `af-south-1` — anything Postgres-compatible works).
- Set `DATABASE_URL` in your environment.
- Run `npx prisma migrate deploy` (production) or
  `npx prisma migrate dev` (first-time local setup) — this project's
  migrations have never been applied to a real database in any build
  session; this is genuinely the first time.
- Run `npx prisma generate` for real. This sandbox could never reach
  `binaries.prisma.sh` (confirmed directly in Phase 11 — a 403, not
  an assumption) to download the query engine, which is why every
  `.ts` file in this repo importing enum types imports them from
  `src/types/schema-enums.ts` (a hand-maintained shim) instead of
  `@prisma/client` directly. **Once `prisma generate` succeeds for
  real, delete `schema-enums.ts` and repoint every file that imports
  from it to `@prisma/client` instead** — every such import is
  marked with a `// TEMP:` comment explaining exactly this, so a
  project-wide search for that comment finds all of them.
- Run `npm run prisma:seed` — creates the RMB workspace, the real
  block library, two real seeded templates, and a genuinely signed
  licence (using the dev keypair in `.env.example` unless you've
  already replaced it — see §3). **Never run this against a
  database with real client data in it** — it's written for a clean
  first run, not idempotent against production state.

## 2. External services

| Service | What it's for | Where it's checked |
|---|---|---|
| Anthropic API key | AI Template Studio (Phase 5) | `ANTHROPIC_API_KEY` |
| Resend API key | Sending, invites, welcome emails (Phases 6, 10) | `RESEND_API_KEY` |
| Resend webhook secret | Delivery/open/click/bounce events (Phase 7) | `RESEND_WEBHOOK_SECRET` — register `https://yourdomain.com/api/webhooks/resend` in the Resend dashboard first, it gives you this value |
| Sending domain | Verified in Resend, referenced by `SEND_FROM_ADDRESS` and `BrandKit.sendingDomain` | Set up via onboarding (Phase 10) or Settings once live |

None of these have been called for real in any build session — see
each phase's `DECISIONS.md` entry for exactly what *was* verified
(the request/response shapes, the safety logic around each call)
versus what's only been type-checked. Test each one individually
against a real account before assuming the whole pipeline works:
generate one AI template, send one test campaign, confirm one
webhook event arrives.

## 3. Licence signing keys

`.env.example` currently ships a **real but throwaway** Ed25519
keypair so local development and `prisma:seed` produce a genuinely
valid signed licence out of the box. Before any real client
workspace exists:

```bash
node -e "const c=require('crypto');const{publicKey,privateKey}=c.generateKeyPairSync('ed25519');console.log(privateKey.export({type:'pkcs8',format:'pem'}).toString().trim().replace(/\n/g,'\\\\n'));console.log(publicKey.export({type:'spki',format:'pem'}).toString().trim().replace(/\n/g,'\\\\n'));"
```

- `LICENCE_SIGNING_PRIVATE_KEY` — belongs ONLY in Cerebre's own
  issuance deployment. A client's environment, self-hosted or
  otherwise, should never have this value.
- `LICENCE_PUBLIC_KEY` — safe everywhere, including a client's own
  self-hosted deployment; it's what lets a licence be verified fully
  offline.

## 4. Cron jobs

`vercel.json` in this repo defines the three scheduled jobs this
project has built (`process-scheduled-campaigns`,
`apply-retention-policy`, `send-health-ping`) if deploying to
Vercel. Vercel's documented convention is to automatically send
`Authorization: Bearer $CRON_SECRET` when it invokes a route, if a
`CRON_SECRET` environment variable is set — which is exactly the
header shape every `/api/cron/*` route in this project already
checks. **This wasn't verified against a live Vercel deployment in
any build session — confirm it against Vercel's current
documentation before relying on it.** Deploying somewhere else
(a container platform, a VM with system cron) needs an equivalent
external trigger hitting the same routes with the same header.

## 5. Dependency & security status (as of Phase 11)

Checked via `npm audit`, resolved where a real fix existed:

- **`next` and `next-auth`** — bumped to the latest patched versions
  within their current major lines (`14.2.35`, `5.0.0-beta.31`).
  A handful of `next`/`postcss` advisories remain that only resolve
  via a Next.js **major** version upgrade (14 → 16) — a real,
  separate migration project with its own breaking-change surface,
  not something to fold into a hardening pass without a live
  environment to test against. Tracked, not ignored.
- **`xlsx` → `exceljs`** — Phase 2's `xlsx` dependency had known,
  unpatched high-severity vulnerabilities (prototype pollution,
  ReDoS) directly on the untrusted-file-upload path. Replaced this
  phase with `exceljs`, verified with a real write-then-read round
  trip (not a mock) before shipping. `exceljs` isn't spotless either
  — a moderate-severity issue via a pinned `uuid` dependency — but
  that's a genuine improvement (high → moderate) on the exact code
  path that matters. Full reasoning in `DECISIONS.md`.
- **Security headers** — added in `next.config.js`: HSTS, MIME-sniffing
  protection, clickjacking protection, a conservative referrer
  policy, and a baseline CSP. The CSP is deliberately not maximally
  strict (`'unsafe-inline'` for scripts and styles) — a stricter,
  nonce-based CSP is a real future improvement, held back
  specifically because this sandbox has no live environment to
  confirm it wouldn't silently break something that currently works.

## 6. First real end-to-end pass

Once §1-4 are done, this is the single highest-value session to
run, because it's the first time this project's phases actually
touch each other for real:

1. Sign in as the seeded SUPER_ADMIN, create a second workspace from
   `/cerebre`.
2. Sign in as that workspace's temp-password Admin — confirm the
   welcome email arrived, complete the onboarding wizard.
3. Issue that workspace a licence, activate it from
   Settings → Licence.
4. Generate an AI template, edit it in the Design Studio, send a
   test campaign to yourself, then a real one to a small internal
   group.
5. Confirm a webhook event (delivered, opened) shows up on that
   campaign's detail page.
6. Run a deliverability check against a domain with real SPF/DKIM/
   DMARC records in place.

If all six work, this project has, for the first time, been
exercised as one connected system rather than nine phases of
individually-verified pieces.
