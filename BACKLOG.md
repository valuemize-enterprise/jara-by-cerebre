# BACKLOG.md

Ideas and improvements that surface during a build session but
aren't in scope for the phase underway. This is the last phase
(Phase 11 — hardening & deployment), so what's below is the honest,
complete list of what's still a placeholder, a simplification, or a
known limitation across all eleven phases — not "someday" ideas,
genuinely the state of things. `DEPLOYMENT.md` has the ordered
checklist for going live; this file is the detail behind each item.

---

## From Phase 11

- **Real rate limiting infrastructure.** Public routes (webhooks,
  unsubscribe, media) are correctly reachable as of this phase's
  middleware fix, but have no rate limiting — a naive in-memory
  limiter was deliberately rejected as worse than none on a
  serverless target (see DECISIONS.md). Needs a real shared store
  (Redis, Upstash, Vercel KV) this project has never been asked to
  provision.

- **Next.js 14 → 16 major version migration**, to close the
  remaining `next`/`postcss` advisories that don't have a same-major
  fix. A real, separate project with its own breaking-change
  surface — see DECISIONS.md for why this wasn't attempted inside a
  hardening pass.

- **A stricter, nonce-based CSP**, once there's a live environment
  to confirm it doesn't break the scaled-iframe preview components
  that currently rely on `'unsafe-inline'` styles.

- **The enum-shim → real `@prisma/client` types cleanup.** Confirmed
  (not just assumed) this sandbox can't reach `binaries.prisma.sh` —
  see DECISIONS.md. First thing to do once a real environment can
  run `prisma generate` successfully.

- **Live end-to-end verification, full stop.** The single most
  repeated item across all eleven phases' DECISIONS.md entries.
  `DEPLOYMENT.md` §6 is the ordered checklist.

## From Phase 10

- **Live end-to-end verification of the onboarding path.**

- **A distinct dark-mode logo upload.**

- **Edit BrandKit after onboarding.**

- **Resume onboarding mid-wizard.**

## From Phase 9

- **Self-serve top-up payment.**

- **Licence renewal reminder emails.**

- **Grace-mode UI polish.**

## From Phase 8

- **Cursor-based audit log pagination.**

- **Raise (or make configurable) the 5,000-row audit CSV export
  cap.**

- **Edit-and-resubmit for rejected campaigns.**

- **A real AI-reviewed compliance check.**

## From Phase 7

- **Repeated-soft-bounce auto-suppression.**

- **DKIM selector detection.**

- **A formatted PDF compliance export.**

- **Trend charts for the Analytics page.**

## From Phase 6

- **Resume a mid-wizard draft campaign.**

- **A precise "domain verified at" timestamp for warm-up ramping.**

- **Batch/parallelize the per-recipient send loop.**

## From Phase 5

- **Background job / streaming for AI generation.**

- **Template deletion UI.**

- **Category editing in the Design Studio.**

- **DOCX upload**, if genuinely needed.

## From Phase 4

- **A real rich-text input.**

- **Cursor-position merge tag insertion.**

- **Drag-and-drop block reordering.**

- **Swap image storage for real object storage before production
  scale.**

## From Phase 3

- **Responsive thumbnail scaling.**

- **Validate merge tags against real custom fields at authoring
  time.**

## From Phase 2

- **Batch the import writes.**

- **Real pagination and server-side search for Contacts.**

- **A true dry-run preview before committing an import.**

- **Typed custom field values.**

## From Phase 1

- **Account menu / dropdown.**

- **Password reset flow.**

