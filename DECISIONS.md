# DECISIONS.md

Per the v3 blueprint's build ground rules: this file is where any
deviation from the blueprint gets recorded, so we never re-litigate
a call mid-phase. Newest entries at the top.

---

## Phase 11

**The most significant thing this project's entire hardening pass
found: every public, unauthenticated API route had been silently
unreachable since the phase that built it — a real, live-breaking
bug, not a theoretical risk.** `auth.config.ts`'s middleware
`authorized()` callback only ever allowlisted `/`, `/login`, and
`/api/auth/*`. Every other route this project built —
`/api/media/[id]` (Phase 4), `/api/unsubscribe/[sendRecordId]` and
`/api/webhooks/resend` (Phases 6-7), `/api/health` and every
`/api/cron/*` route (Phases 9-10) — was being rejected by
middleware's session check *before the route handler ever ran*,
because none of them are ever visited by someone with a JARA login
session by design: a recipient's email client loading an embedded
image has no session; Resend's own servers calling a webhook have no
session; an external cron scheduler has no session. Every one of
those routes already had its own correct, independent auth logic
(webhook signature verification, cron bearer tokens, or
deliberately no auth at all) — none of it mattered, because
middleware turned every request away first.

**Why nine phases of rigorous per-feature verification never caught
this:** every prior phase's validation loop was schema linter → full
`tsc --noEmit` → a two-pass `next build`. All three check that code
is *structurally* correct — it compiles, types check, routes are
correctly classified as dynamic. None of them execute a request
*through* middleware, because doing that needs a running server
handling real HTTP traffic, which this sandbox has never had. This
is exactly the class of bug that only surfaces at the integration
level, which is precisely what "hardening" as a dedicated final
phase is supposed to catch that isn't visible phase-by-phase — and
exactly why this file keeps insisting that "type-checks cleanly"
and "is correct" are not the same claim.

**Fixed and verified directly, not just patched and hoped.**
`PUBLIC_PATH_PREFIXES` now allowlists `/api/media`, `/api/unsubscribe`,
`/api/webhooks`, `/api/health`, and `/api/cron` alongside the
existing `/api/auth` — each still fully owns its own internal auth
logic; middleware only stops blocking them before that logic gets a
chance to run. Verified with a standalone test calling the actual
`authorized()` callback directly (not a re-implementation of its
logic) against eleven public-route cases and nine protected-route
cases, checking both "reachable with no session" and "still requires
a session where one is actually needed" — twenty assertions, all
passing, including a check that an invented, non-existent
`/api/some-hypothetical-protected-route` still correctly requires
auth, confirming the new prefixes don't accidentally over-match.

**`xlsx` was finally replaced, not just perpetually mitigated.**
Phase 2 flagged `xlsx`'s unpatched high-severity vulnerabilities
(prototype pollution, ReDoS) directly on the untrusted-file-upload
path and shipped hard size/row/column limits as a stopgap, with a
standing instruction that Phase 11 needed to either get a patched
build or replace the library. `exceljs` was evaluated properly, not
assumed safe: installed in an isolated scratch directory and audited
independently before touching the real project, which surfaced that
it isn't spotless either — a moderate-severity issue via a pinned
`uuid` dependency. That's still a real improvement (high → moderate)
on the exact code path that parses files a workspace's own Admin
uploads, which is what actually matters. The replacement
(`src/lib/spreadsheet-parser.ts`) was verified with a genuine XLSX
write-then-read round trip using `exceljs`'s own writer — not a
mock, not a fixture — plus real CSV parsing and a check that a
malformed buffer fails cleanly rather than crashing. Nine assertions,
all passing. Phase 2's hard limits in `import-limits.ts` are
unchanged and remain the primary defense; this is a second,
independent improvement layered on top, not a replacement for them.

**`next` and `next-auth` were bumped to their latest patched versions
within their current major lines** (`14.2.5` → `14.2.35`,
`5.0.0-beta.25` → `5.0.0-beta.31`), resolving the critical/moderate
advisories `npm audit` had flagged since roughly Phase 2. A residual
set of `next`/`postcss` advisories only resolve via a Next.js
**major** version upgrade (14 → 16) — genuinely out of scope for a
hardening pass: that's a real migration project with its own
breaking-change surface across an 80-plus-file App Router codebase,
and attempting it without a live environment to catch regressions
would be irresponsible, not thorough. Tracked explicitly in
`DEPLOYMENT.md`, not silently dropped.

**Confirmed, not just assumed, that `prisma generate` cannot run in
this sandbox.** Every phase since Phase 0 has carried a `// TEMP:`
comment asserting this; Phase 11 is the first time it was actually
attempted rather than inferred from the original binary-download
failure. Result: a 403 from `binaries.prisma.sh`, which isn't on
this sandbox's network allowlist. The `schema-enums.ts` shim — and
every file's `// TEMP:` comment pointing at it — remains necessary
and correct until a real environment can attempt this and succeed.

**Real security headers were added, deliberately not maximally
strict.** HSTS, MIME-sniffing protection, clickjacking protection, a
conservative referrer policy, and a baseline CSP, all in
`next.config.js`. The CSP allows `'unsafe-inline'` for scripts and
styles rather than attempting a nonce-based strict policy — this
codebase uses inline `style={{...}}` throughout (every scaled-iframe
preview component depends on it) and Next's own hydration commonly
needs script flexibility. A stricter CSP is a real, worthwhile
future tightening, held back specifically because getting it wrong
with no live environment to verify against risks silently breaking
image previews or template rendering — the same "verify or clearly
flag as unverified" standard applied everywhere else in this
project, applied here too.

**Rate limiting on public routes was deliberately NOT implemented,
rather than implemented badly.** `/api/webhooks/resend`,
`/api/unsubscribe/[id]`, and `/api/media/[id]` are now correctly
reachable (see the middleware fix above) and genuinely public by
design. A naive in-memory rate limiter was considered and rejected:
on a serverless deployment target (Vercel, the blueprint's own
assumption), in-memory state doesn't persist across invocations or
instances, so an in-memory limiter would provide close to zero real
protection while looking like a real safeguard — worse than no
limiter, because it creates false confidence. Real rate limiting
needs a shared store (Redis, Upstash, Vercel KV) this project has no
credentials for and has never been asked to provision. Logged
honestly in `BACKLOG.md` as infrastructure this needs, not
quietly worked around.

**Deployment configuration artifacts were written even though there
is no live deployment target to test them against.** `vercel.json`
defines the three cron schedules this project has built across
Phases 6, 8, and 9. `DEPLOYMENT.md` documents Vercel's own
convention of auto-sending `Authorization: Bearer $CRON_SECRET` to
cron routes when that env var is set — which happens to exactly
match what every `/api/cron/*` route already checks — but this is
stated as something to *confirm against Vercel's current docs*, not
as a verified fact, because it never ran against a real Vercel
deployment in this sandbox.

---

## Phase 10

**Real invite emails — a backlog item open since Phase 1, finally
closed now that Resend has actually worked since Phase 6.**
`src/lib/email/transactional.ts` is deliberately separate from
`src/lib/send/send-campaign.ts` — these are staff account emails,
not contact-facing marketing sends, and carry none of the
deliverability machinery (warm-up caps, content linting, unsubscribe
links) that marketing sends need and account emails don't.
Failures are swallowed by design at the call site: creating a user
account (or a workspace) still succeeds even if the welcome email
happens to fail, with the temp password still shown on-screen as a
fallback and the failure logged to the audit trail. An account
existing matters more than an email arriving.

**Onboarding detection reuses the existing nullable `BrandKit`
relation rather than adding a new schema field.** `Workspace.brandKit`
has been optional since Phase 0. A workspace with no `BrandKit` row
is, by construction, a workspace that hasn't finished setup — no new
`onboardingCompleted` boolean needed, one less piece of state that
could drift out of sync with reality.

**The onboarding wizard is its own route group, same reasoning as
the Cerebre portal in Phase 9.** `(app)/layout.tsx` is what detects
a missing `BrandKit` and redirects there — nesting the onboarding
page inside that same layout would mean every render of `/onboarding`
immediately redirects back to itself. A genuinely separate layout
with its own guard sidesteps the loop entirely rather than requiring
a pathname check inside shared code.

**Workspace creation is a Cerebre-side action, not public self-serve
signup.** This matches how the business actually works — Cerebre
sells and onboards clients, the same model that put RMB on the
platform — rather than building a public registration flow this
project has never been asked for and has no payment processor to
gate behind anyway. A new workspace starts genuinely unlicensed;
issuing and activating a licence (Phase 9) stays a deliberately
separate step from creating the workspace itself.

**"Theming" was scoped down from "let each workspace reskin the
whole app" to "show each workspace's own logo in their own
chrome" — a deliberate, considered narrowing, not a shortcut.**
JARA's indigo/brass/signal palette is JARA's own product identity,
established in Phase 0 specifically to avoid "AI-cliché aesthetics."
Comparable real products don't reskin their own admin UI per
customer — Gmail doesn't restyle per Google Workspace tenant, and
doing that here would mean re-architecting a static Tailwind colour
system into runtime CSS custom properties throughout, for a "slim"
phase, at real risk to visual consistency. What ships instead is
real and visible: a workspace's uploaded logo now appears in their
own Sidebar in place of the generic JARA mark. `BrandKit` continues
to fully control the one surface where full reskinning always
mattered — the emails a workspace actually sends.

**A real bug was introduced and caught within this same phase's own
work — worth documenting as another example of the verification
discipline this project has tried to hold itself to throughout.**
An edit to `Sidebar.tsx` (adding the logo prop) landed with a
duplicated function signature — a `str_replace` matched less of the
file than intended, leaving two `export function Sidebar({` blocks.
The very next `tsc --noEmit` run (routine, not a special check)
caught it immediately, before it was ever bundled or packaged. Fixed
before moving on. Nothing about this project's rigor works if
mistakes made *during* a phase don't get caught with the same care
as mistakes from phases before it.

**The dashboard's greeting no longer hardcodes "RMB Nigeria Asset
Management."** A small, real correctness gap from every phase since
the dashboard was first built in Phase 0 — it always showed RMB's
name literally, regardless of which workspace was actually signed
in. Now reads `workspace.brandKit?.brandName ?? workspace.name`,
consistent with how the Topbar has handled this since Phase 1.

**Dashboard sections are now genuinely role-conditional, not just
permission-gated at the route level.** The "AI generations" stat
card, the "New campaign" button, and the Template Bank's action
buttons only render for roles that actually hold the matching
permission (`generate_ai_template`, `create_campaign`,
`create_template`) — a VIEWER's dashboard no longer offers actions
a VIEWER can't take. This is a real, if modest, interpretation of
"dashboards" from the v3 blueprint's phase description — full
separate per-role page architectures would have been a heavier
build than the one-size-fits-all page's actual problems justified.

**Still no live database exercised in this sandbox — and this
phase's onboarding path is a meaningfully large piece of untested
orchestration.** `completeOnboardingAction`'s `BrandKit.create`,
the cross-route-group reuse of `uploadMediaAction` and
`createUserAction` from within the onboarding wizard, and the
now-real `sendWorkspaceWelcomeEmail`/`sendInviteEmail` calls have
all been type-checked and reviewed but never run against a live
database or a real Resend key together, end to end. **Action for
whoever has both first:** create a workspace from `/cerebre`, sign
in as its temp-password Admin, complete all three onboarding steps
including a teammate invite, and confirm both the welcome email and
the invite email actually arrive — this is this phase's single
largest piece of newly-written orchestration.

---

## Phase 9

**Licence signing uses a real Ed25519 keypair, and the sign/verify
round trip was proven with genuine cryptographic material, not just
internal logic review.** `src/lib/licensing/{sign,verify}.ts`
implement the same "hand-roll a narrow, well-documented algorithm
rather than add a dependency" discipline as Phase 7's webhook
verification. There's no third-party published fixture for this one
— it's JARA's own protocol, not a standard like Svix's — so instead
a fresh keypair was generated with Node's own `crypto.generateKeyPairSync`
and the full lifecycle exercised for real: sign a payload, verify it
succeeds; tamper with the payload (simulate someone editing a
"Professional" tier to "Enterprise" without a valid signature) and
confirm it's rejected; verify with the *wrong* public key and
confirm a genuinely valid code from a different keypair is rejected;
feed it garbage input and confirm it fails cleanly rather than
crashing. Eleven assertions, all passing. Separately, the exact code
path `prisma/seed.ts` uses — loading the dev keypair via `dotenv`,
signing, then verifying — was run standalone and confirmed to
produce a genuinely valid code, not just proven correct in the
abstract.

**A real (throwaway) keypair is committed to `.env.example`, clearly
labeled, with the exact command to generate a production one.**
Consistent with how the project has handled every other dev secret
(the seed script's fixed test-account password, the Resend webhook
secret placeholder) — a working local setup matters more than
pretending a real secret belongs in a public example file. The
comment above it is explicit that Cerebre's actual production
private key must never be this one, and must never live outside
Cerebre's own issuance environment.

**`dotenv` was added so `prisma/seed.ts` can actually read the
signing key.** `next dev`/`next build` load `.env` automatically;
a plain `tsx` script does not, and this phase is the first time
`seed.ts` needed a *real* environment value rather than a hardcoded
string. Checked against `npm audit` before adding, same as every
other dependency this project has picked up — no new flagged
vulnerability.

**The Cerebre portal is its own route group with its own layout and
guard, not retrofitted into `(app)/layout.tsx`.** That layout is
built entirely around a workspace existing — it fetches BrandKit,
Licence, and more for `user.workspaceId`, none of which a
SUPER_ADMIN session has. Phase 1 already established the principle
that SUPER_ADMIN gets no access to client workspace *content*;
keeping the portal in genuinely separate code (`src/app/(cerebre)/`)
makes that boundary literal rather than a runtime `if` inside
otherwise-shared code. `(app)/layout.tsx`'s old holding screen —
which, worth noting, actually *returned before rendering
`{children}` at all*, meaning no SUPER_ADMIN page could ever have
displayed through it — is now a plain redirect to `/cerebre`.

**Viewing workspace names and licence status from the Cerebre portal
is billing metadata, not client content — worth being explicit about
why that's not a privacy contradiction.** The original design
promise has always been "Cerebre doesn't see your data," meaning
contacts, templates, campaign content — never "Cerebre doesn't know
you exist as a paying customer." A licence issuer needs to know
which workspace is on which tier and when it expires to do its one
job; that's categorically different from reading someone's contact
list.

**Issuing a licence code and activating it are deliberately two
separate moments — issuance does NOT write to the `Licence` table.**
`issueLicenceAction` generates and signs a code, logs that it
happened, and hands the code back to the Cerebre operator to send to
the client through whatever channel makes sense (email, a support
ticket, anything) — it never touches the workspace's actual
`Licence` row. Activation only happens when someone on the client's
side pastes that code into their own Settings → Licence screen
(`src/app/(app)/settings/licence/actions.ts`). This matters for the
same reason the AI Studio never silently appends a header block a
client didn't ask for: a workspace's licence should never change
without someone on that workspace's side taking a visible action.

**Top-up packs are a real, working mechanism — the payment behind
them is not, and that's an honest scope line, not an oversight.**
`Licence.bonusAiGenerations` genuinely increases a workspace's
effective monthly AI quota the moment Cerebre grants it
(`grantTopUpAction`), and `getAIQuotaStatus` (Phase 5) already
includes it in the limit calculation — verified by inspection of
the arithmetic, consistent with how quota math was unit-tested in
Phase 5. What's not built: any actual payment collection. A real
top-up purchase flow needs a payment processor this project has no
credentials for and was never asked to integrate; granting one today
is a manual Cerebre action, matching how licence issuance itself
works. "Quota exhaustion becomes revenue" is a commercial workflow
Cerebre can execute today by hand — the self-serve checkout is
future scope, logged in BACKLOG.md.

**Health pings only make sense for a genuinely self-hosted
deployment — reconsidered from the blueprint's literal wording to
match how this system actually gets deployed.** The v3 blueprint
describes "anonymous health pings... app up/down, error rates,
licence status" without fully specifying the direction. For a normal
Cerebre-hosted workspace (the default, and RMB's actual deployment),
Cerebre already has direct database access to every workspace it
hosts — there's nothing to ping *for*. The mechanism only earns its
place for a deployment that's actually running somewhere Cerebre
can't already see into. Built accordingly: `/api/health` is a
minimal, public, workspace-agnostic uptime/DB-connectivity check —
deliberately not where licence data lives, so it can't leak
per-workspace status to an unauthenticated caller. `sendHealthPing()`
is the real "phone home" — an outbound call, no-op unless
`CEREBRE_TELEMETRY_URL` is deliberately configured, which is
precisely the self-hosted opt-in case.

**Still no live database exercised in this sandbox — but this phase
proved more of its own correctness directly than most.** The
signing/verification core doesn't need a database at all and was
tested end-to-end with real cryptographic material, including the
exact path the seed script uses. What remains unverified: the
`Licence.upsert` behavior in `activateLicenceAction` against a real
Postgres instance (particularly the `bonusAiGenerations: 0` reset on
reactivation — logically correct, never run against a live row), and
whether `prisma/seed.ts`'s full run — now genuinely signing a code
as one of its steps — completes without a surprise the type checker
couldn't catch. **Action for whoever has a database first:** run
`npm run prisma:seed` for real (this project's first true end-to-end
seed run across all nine phases), confirm the printed licence is a
real signed code, then paste that exact code into
Settings → Licence as a test and confirm activation succeeds.

---

## Phase 8

**A real, blueprint-explicit requirement was never actually
enforced until this phase — worth stating plainly rather than
quietly fixing.** The v3 blueprint's compliance rails call for "a
locked legal disclaimer block that senders cannot remove." Phase 4's
Design Studio correctly made the disclaimer's *content* uneditable
(the padlock affordance), but the block itself had an active
"Remove" button like every other block — so a user could delete the
whole disclaimer, and the unsubscribe link along with it, and JARA
would have let them. Fixed with two layers: the UI now disables
removal for fully-locked blocks (`DesignStudio.tsx`), and
`saveTemplateAction` independently verifies the disclaimer and
unsubscribe blocks are still present before accepting any save,
because a client-side restriction is UX, not enforcement. Worth
noting this isn't the *only* backstop that existed — `content-lint.ts`
has hard-blocked sending anything with no unsubscribe link since
Phase 6 regardless of what happened at the editing stage. This phase
closes the gap where someone could edit it away and only discover
the problem later at send time, rather than immediately.

**The compliance checker is a pattern-based scan, not another live
AI call — and its own test caught a real bug before it shipped.**
The v3 blueprint's "tone & compliance assistant" idea is scoped here
to a fast, deterministic check for financial-promise red flags
("guaranteed returns," "risk-free investment") — the same
"verify, don't just call an API and hope" discipline as every other
safety mechanism in this project. While writing the phrase list, the
first version had both singular and plural forms of the same
phrase ("guaranteed return" and "guaranteed returns") as separate
list entries — since the singular is already a substring of the
plural, a single mention of "guaranteed returns" produced two
duplicate findings instead of one. The test written to prove
duplicate-free detection caught this immediately; fixed by removing
the redundant plural entries. Five assertions total, including a
deliberate check that "risk management" (a completely legitimate
phrase containing the word "risk") does *not* false-positive.

**Gated behind the licence tier's `complianceAssistant` feature
flag** (Professional and above, per the v3 blueprint's package
table) — checked in two places for the same defense-in-depth reason
as the content lint: once in the shared preview builder (what the
wizard and approvers see) and independently in `sendCampaignNow`
(the actual send path), so an Essential-tier workspace never pays
the cost of a check it isn't entitled to, and a Professional+
workspace can't have the check bypassed by skipping the preview
step.

**The approval workflow's central design decision: approving hands
send capability back to the original requester, not to the
approver.** An Admin approving someone's campaign doesn't send it on
their behalf — it flips `Campaign.status` to `APPROVED`, and the
person who originally built it (tracked via `createdById`) can now
trigger the send themselves, one time, on that specific approved
campaign. This was worth getting right rather than the simpler
"Admin sends everything" version: without it, "approval" would be a
status label with no actual capability attached, and the whole
workflow would just be Phase 6's "only Admins send" rule with extra
steps. `canTriggerSend()` in `send/new/actions.ts` is the one place
this logic lives — either the caller holds `send_campaign` directly,
or the campaign is `APPROVED` and they're its creator.

**The merged-recipient preview logic was duplicated across three
call sites before this phase — now it's one function.** The Send
Centre wizard's Review step, the campaign detail page, and the new
Approval panel all need to show "this campaign, merged with a real
contact's data, with every content check applied" — and an approver
specifically needs to see *exactly* what the requester saw, not an
abbreviated summary. Extracted into `src/lib/send/preview.ts`
(`buildCampaignPreview`), replacing what had grown into two
near-identical copies of the same merge-and-lint logic in
`send/new/actions.ts`.

**Retention policy is a real mechanism that will almost certainly
delete nothing during this project's lifetime — that's expected, not
a sign it's broken.** `applyRetentionPolicy()` deletes `AuditLog`
rows older than a configurable cutoff (default 6 years, per the
original blueprint conversation). For a workspace created this year,
there's nothing yet old enough to qualify. The mechanism being
correct matters more than it firing — same category as the warm-up
ramp's later stages (Phase 6), which mostly won't matter for a
while either.

**Audit log pagination is basic offset-based paging, and CSV export
is capped at 5,000 rows.** Both are honest, deliberate scope
limits — a workspace generating enough audit events to need cursor-
based pagination or a >5,000-row export is a real scale point Phase
11 hardening should revisit, not something worth over-engineering
into a Phase 8 that already has a lot of ground to cover.

**Still no live database or external API exercised in this
sandbox — but more of this phase's logic was directly testable
without one than in most previous phases.** The compliance checker,
the merged-preview builder's core resolution logic (already proven
in Phase 6), and the locked-block enforcement's *rule* are all pure
or schema-shaped enough to verify without a live connection. What's
still unverified: the actual approval transaction sequence (does
`ApprovalRequest.campaignId`'s unique constraint behave correctly
under `upsert` against a real Postgres instance), and the retention
job's `deleteMany` against real aged data. **Action for whoever has
a database first:** submit a campaign for approval as a non-Admin
test account, approve it as the Admin account, and confirm the
original requester can then complete the send from the campaign
detail page — that end-to-end path is the one piece of this phase's
logic that's genuinely new orchestration, not a recombination of
already-proven pieces.

---

## Phase 7

**Webhook signature verification was checked against an
independently-published test vector, not just internal reasoning —
the strongest verification standard used in this project so far.**
Every other safety-critical function in this codebase (merge-tag
resolution, the AI output validator, content linting) was tested
against scenarios *I* constructed. This one didn't have to be:
Svix's own documentation publishes a complete worked example — a
specific secret, payload, message id, and timestamp, together with
the exact signature their own systems would produce. `computeExpectedSignature`
was run against those exact inputs and produced a byte-for-byte
match with Svix's published output before this was trusted with
anything. Six further tests cover what that fixture doesn't: a
tampered payload, a wrong secret, missing headers, stale timestamps
(replay protection), and a signature buried among several others in
the header (Svix sends a space-delimited list).

**Implemented with Node's built-in `crypto`, not the `svix`
package.** The algorithm is narrow and fully documented (concatenate
id.timestamp.body, HMAC-SHA256, compare against a list of base64
signatures). Every dependency added this project has gone through a
real vulnerability check before being trusted (see the xlsx entry in
Phase 2 for why that scrutiny isn't optional) — one fewer package is
one fewer thing that needs it, for a mechanism narrow enough that
reimplementing it correctly was the lower-risk choice. Verified
against Svix's own fixture specifically because "we didn't use their
library" needed to come with proof it's still correct.

**`BrandKit.sendingDomain` was added this phase — a small, necessary
schema change, not scope creep.** The deliverability dashboard needs
a real domain to check SPF/DKIM/DMARC against, and nothing in the
schema tracked one before now (Phase 10's onboarding wizard was
always the intended place to *capture* it — this phase just needed
somewhere for that value to eventually live). Seeded to
`updates.rmb.com.ng`, matching the dedicated-subdomain guidance from
the blueprint's deliverability section.

**The reputation score shown on the dashboard is explicitly not a
real third-party reputation score — and says so, in the UI, not
just in this file.** JARA has no integration with Google Postmaster
Tools or Microsoft SNDS, the actual systems that determine how Gmail
or Outlook treat a sending domain. Pretending to show that number
would be exactly the "guaranteed inbox" overclaiming the v3
blueprint's commercial framing warned against from the start.
What's shown instead is computed from JARA's own bounce and
complaint data — directionally useful, honestly labeled, unit-tested
(8 assertions, including that a single spam complaint weighs far
more than a single bounce, matching how real inbox providers
actually weight these two signals).

**Soft (transient) bounces are logged but not auto-suppressed yet.**
Hard bounces suppress immediately, unambiguously — every reference
checked agreed on this. Soft bounces are a genuinely softer signal
(a full inbox, a temporary server issue) that real-world practice
handles by counting repeated occurrences before suppressing — the
schema already has `SuppressionReason.SOFT_BOUNCE_REPEATED` sitting
ready for exactly this. Implementing the threshold logic correctly
needs either a Prisma JSON-path query (real syntax risk, unverified
against a live database like everything else this phase touches) or
a second counting query per bounce event — both reasonable, neither
worth rushing this phase. Logged in BACKLOG.md with the schema
already prepared for it.

**Compliance export is CSV, not a formatted PDF.** The v3
blueprint's feature list describes a "regulator-ready PDF." A CSV of
every recipient, their delivery status, and timestamp answers the
actual compliance question — "who received this and when" —
completely, without pulling in a PDF-rendering library for a single
report format. A polished PDF layout is a reasonable enhancement,
not a functional gap.

**A retroactive Phase 6 improvement: the unsubscribe route now
writes a real `EmailEvent`.** Phase 6 updated `Contact.status` and
`SuppressionEntry` when someone unsubscribed, but `EmailEvent` didn't
exist as a concept yet, so that path was invisible to any event log.
Now that Phase 7 introduces the event log properly, a one-click
unsubscribe writes an `UNSUBSCRIBED` event alongside everything it
already did — the campaign detail page's stats and the audit trail
are both more complete for it.

**DKIM checking only tests Resend's documented default selector
("resend").** DKIM selectors aren't standardized — a domain using a
custom or rotated selector would show FAILED here even with DKIM
genuinely configured correctly. A real limitation of any generic
DKIM check, not a bug; flagged in BACKLOG.md as worth revisiting if
Resend's setup flow ever surfaces which selector a given domain
actually uses.

**Still no live Resend webhook secret or real DNS resolution
exercised in this sandbox — same honest gap as every external-
service phase, this time split across two different root causes.**
The DNS checks (SPF/DKIM/DMARC) hit the same network-egress
allowlist restriction as Phase 2's MX check — Node's `dns` module is
used correctly, but no live domain has actually been resolved here.
The webhook path is different: the *cryptographic verification* was
proven correct against Svix's real published fixture (see above),
but the full request-handling flow — an actual POST from Resend,
correlating a real `email_id` back to a `SendRecord`, the
auto-suppression transaction firing — has never executed end to
end. **Action for whoever has real credentials first:** register
`/api/webhooks/resend` in the Resend dashboard, send a real test
campaign, and confirm a `DELIVERED` (or `OPENED`, once you open it)
`EmailEvent` shows up on the campaign detail page; separately, run
a deliverability check against a domain with real DNS records in
place and confirm the SPF/DKIM/DMARC statuses come back correctly
rather than PENDING.

---

## Phase 6

**The merge-tag resolution safety net is verified against the exact
scenario the blueprint named by name.** `src/lib/send/resolve-merge-tags.ts`
is what finally resolves `{{first_name}}`-style tags per recipient —
and `checkUnresolvedTags` is what blocks a send when a contact is
missing one. Tested standalone: a contact with no first name on file
correctly gets flagged as unresolved rather than silently sending
"Dear ,". A hostile contact name containing a `<script>` tag comes
out HTML-escaped on substitution. An unresolved tag that somehow
reaches `resolveMergeTagsInHtml` anyway (a caller skipping the check
it shouldn't skip) is left visibly as `{{last_name}}` rather than
silently blanked — deliberately, so a mistake stays visible instead
of quietly shipping broken. Six assertions, all passing.

**A real weakness in the unsubscribe-link content check was caught
by its own test, not by inspection — worth noting exactly how.**
The first version of `lintBodyContent`'s unsubscribe check was a bare
substring match: does the compiled HTML contain the word
"unsubscribe" anywhere. A test written to prove a *missing* link
gets blocked accidentally included the word "unsubscribe" in its own
padding text (talking *about* the requirement, not containing a
link) — and the lint check let it through, because the word existed
somewhere in the content. That's exactly the false-negative shape a
real template could hit: body copy that mentions "you can unsubscribe
by contacting us" with no actual link. Tightened to require a real
`<a href="...unsubscribe...">` pattern, added a second test proving
the tightened version distinguishes "mentions the word" from "has a
real link," confirmed both pass. Kept in here deliberately as an
example of what "verified" is supposed to mean in this project.

**A Phase 5 gap got fixed here, because Phase 6 is what made it
matter.** The AI Studio's system prompt has always told Claude "the
header, footer, and disclaimer are added automatically — don't
bother listing them." Nothing in Phase 5's code actually did that.
It didn't matter yet because nothing checked for a header or an
unsubscribe link in Phase 5. It matters now: `content-lint.ts`
hard-blocks any send with no unsubscribe link, and every AI-generated
composition would have failed that check the moment someone tried
to send one. Fixed in `src/lib/ai/generate-variants.ts` — every
AI-generated composition now gets `header_band` prepended and
`social_footer` / `legal_disclaimer` / `unsubscribe_footer` appended
automatically, matching what the prompt already promised.

**The unsubscribe link is a new block (`unsubscribe_footer`), added
to the seed data this phase, and both seeded templates were updated
to include it.** Its href is `{{unsubscribe_url}}` — a bare merge
tag with no `brand.`/`slot.` prefix, resolved at send time by the
same mechanism as `{{first_name}}`, not at template-compile time
like every other token in a block. The actual URL is built from a
`SendRecord`'s own id (`src/lib/send/unsubscribe.ts`) — cuids are
unique and effectively unguessable, so this needed no separate
token model. One real ordering constraint worth knowing: the
per-recipient loop in `send-campaign.ts` has to create the
`SendRecord` row (to get a real id) *before* it can compute the
unsubscribe URL and do final tag resolution — so `unresolved`-tag
checking runs once with a placeholder `unsubscribe_url` value first
(to make sure it never itself counts as "unresolved," since it's a
system-provided tag, not contact data), then the real URL gets
substituted in afterward.

**Warm-up domain age is approximated from `Workspace.createdAt`.**
There's no dedicated "DNS actually verified at" timestamp anywhere
in the schema yet — `DeliverabilityCheck.checkedAt` tracks individual
check runs, not a single "verified since" date. For a workspace's
real first few weeks the two dates are the same thing anyway; this
stops being precise only if a workspace exists for a long time
before its sending domain gets verified, which Phase 7's
deliverability dashboard is the natural place to track properly if
it ever matters.

**Approval routing is a deliberate stand-in, not Phase 8 pulled
forward.** `send_campaign` (ADMIN only, unchanged since Phase 1's
matrix) gates the final step of the wizard. Someone without it can
build a campaign all the way through Review — including the
mandatory test send — and hits a plain message at the end: this is
saved as a draft, an Admin needs to send it. There's no notification,
no queue, no approve/reject UI — that's genuinely Phase 8's job.
This phase just makes sure the permission boundary holds today
rather than leaving `send_campaign` unenforced until Phase 8 ships.

**Scheduling exists as a mechanism, not a running service.**
`/api/cron/process-scheduled-campaigns` finds due campaigns and
sends them, protected by a shared-secret bearer token — but nothing
in this codebase calls that route on a timer. Next.js doesn't run
background jobs by itself. Wiring an actual trigger (Vercel Cron, a
scheduled GitHub Action, anything that can hit a URL periodically)
is a deployment-configuration step, not a code gap — logged in
BACKLOG.md as the specific action needed.

**No live Resend API key in this sandbox — same honest gap as every
external-service phase before it.** What *was* verified: the SDK's
exact request/response shape was confirmed against its real type
definitions before writing a single line of integration code (not
assumed from memory); the merge-tag safety net (6 assertions); the
content linter including the fix above (7 assertions); the warm-up
ramp's staged caps (10 assertions); and a full build pass with a
dummy Resend key confirming the integration doesn't break module
loading. What's unverified: an actual `resend.emails.send()` call
has never executed. **Action for whoever has a real key first:**
send a real test campaign to a small internal group and confirm a
`SendRecord` ends up with a real `resendMessageId`, the plain-text
part renders sensibly in a real client, and the `List-Unsubscribe`
header actually shows up (most email clients hide this from the
normal view — check via "view source" or a header inspector).

**The wizard persists a real `Campaign` row starting at step 2, not
just at the final step.** This was necessary, not just tidy: the
mandatory test-send and the Review step's merged preview both need
a real `campaignId` to operate on (`sendTestEmail` and
`getCampaignPreviewAction` both take one). Each subsequent step
updates that same row rather than holding everything in client
state until one big final submit — which also means an abandoned
mid-wizard session leaves a real `DRAFT` campaign behind rather than
losing the work entirely, visible in the Send Centre's list.

**`previewRecipientsAction` has a write side effect — it updates
`Campaign.groupId` as part of computing a "preview."** Slightly odd
naming given what it does, kept this way because the Review step
needs `campaign.groupId` to already be persisted when it runs its
own queries, and introducing a separate explicit "confirm recipient
selection" action for one field felt like more ceremony than the
step warranted. Flagging it here so it doesn't look like an
oversight if someone goes looking for why a "preview" function
writes to the database.

---

## Phase 5

**The real safety mechanism is the post-hoc validator, not the JSON
Schema sent to the API — and this is verified, not assumed.** A
tool's `input_schema` describes shape, not truth: a model can return
perfectly well-formed JSON that still references a block type that
doesn't exist, or smuggle raw HTML into a field. The actual boundary
is `parseAndValidateVariants` in `src/lib/ai/parse-variants.ts`,
which checks every single block the model returns against the real
`Block` table and silently drops anything that doesn't match. This
was tested directly, standalone, with a payload containing a
hallucinated `raw_html_injector` block carrying an embedded
`<script>` tag alongside one legitimate block — confirmed the fake
block was dropped, a warning was recorded, and the real block
survived untouched. Fifteen assertions in total, covering
hallucinated block types, invalid style presets, malformed
top-level input (null, a string, non-array `variants`), a variant
left with zero valid blocks after filtering (dropped entirely rather
than persisted empty), and non-object `slotValues` (coerced to `{}`
rather than crashing). This is the single most important thing this
phase built — everything else is UI around a boundary that has to
hold.

**Still no live API key in this sandbox — same honest gap as every
"needs a real external service" phase before it, different service.**
`ANTHROPIC_API_KEY` isn't set here, so the actual round-trip call to
Claude has never executed in this build. What *was* verified: the
tool schema and system prompt builders produce correct output
against a fake block library (7 assertions — brand name present,
correct slot descriptions per block, all three style presets
explained, explicit instructions against inventing block types or
image URLs); the parsing/validation safety net (above); and a full
build pass with a dummy API key confirming nothing about the
integration breaks module loading or the build pipeline. **Action
for whoever has a real key first:** paste some real source text into
`/ai-studio`, generate, and confirm the three resulting templates
render correctly in the Design Studio before trusting this phase's
AI integration is fully proven — the code path from "Claude returns
a tool_use block" to "three Template rows exist" has only been
exercised with synthetic data standing in for that block, not a real
response.

**DOCX upload was scoped out — paste and PDF only, not the third
format the blueprint mentioned in passing.** Adding a Word-document
parser (mammoth or similar) is a real third dependency with its own
security surface to evaluate (see the xlsx and pdf-parse entries in
this file for why that evaluation isn't optional) for a format that
came up once in the original conversation versus PDF's repeated,
specific mentions. A defensible cut, not an oversight — logged in
BACKLOG.md if it turns out DOCX is actually needed.

**AI-generated templates default to category GENERAL.** The model
composes structure and copy; it was deliberately not asked to also
classify the result into one of the seven `TemplateCategory` values,
since getting that wrong would be a worse experience than a
sensible, honest default a person can change themselves once
category editing exists in the Design Studio (currently a Phase 4
gap — see that phase's BACKLOG entry).

**Three variants become three separate DRAFT `Template` rows, not
three versions of one template.** This matches the actual mental
model — "give me three options, I'll pick one" — and, just as
importantly, means the AI Studio's results screen could reuse the
exact `TemplateThumbnail` component the Template Bank already uses,
rather than inventing a parallel preview mechanism. Consistency here
isn't decoration — it's what makes the product feel like one
coherent system instead of five features bolted together. The two
variants nobody picks stay as drafts in the Bank rather than getting
silently deleted; a person can remove them once template deletion
has a UI (currently `delete_template` exists in the permission
matrix with nothing wired to it — logged in BACKLOG.md).

**Generation is one synchronous Server Action call, not a background
job.** Three complete templates from one API call realistically
takes anywhere from several seconds to under a minute. A synchronous
await is the simplest correct implementation and was the right call
for this phase — but it's a real production concern on a serverless
host with a hard function-timeout ceiling (Vercel's default is far
short of "under a minute" on some plans). The loading screen's
staged messages are honest about this taking a while; they don't
solve the timeout risk. Worth a background-job or streaming
architecture before this sees real production volume — logged in
BACKLOG.md, explicitly flagged as higher-priority than most items on
that list.

**`AIGeneration.inputSummary` is truncated to 200 characters,
never the full source text.** The schema comment from Phase 0
already said this was the intent ("truncated/redacted record...for
audit — not full PII"); this phase is where that promise actually
gets kept in code. Whatever an admin pastes or uploads — which could
be a client's real financial update — is not retained in full
anywhere the audit trail can surface it.

**The quota indicator in the topbar is real now, not decorative.**
Phase 1 built `prisma.aIGeneration.count(...)` into the layout as a
forward-looking primitive with nothing yet writing to that table.
This phase is what makes the number it shows actually mean
something — every generation call, successful or not (quota and
licence checks happen before any row is written), is reflected
there by the next page load.

---

## Phase 4

**Images are stored as bytes in Postgres, not real object storage —
a deliberate, swappable placeholder, not the final answer.** The
blueprint's intended architecture is Supabase Storage or S3 behind a
CDN. This sandbox has no credentials for either and can't reach
them over the network even if it did. The `MediaAsset` model stores
image bytes directly (`data Bytes`) and `/api/media/[id]` serves
them with a one-year cache header. This works identically in local
dev and on a serverless host with a read-only filesystem — which a
"save to `public/uploads/`" approach would NOT have — at the real
cost of every uploaded image living in the database rather than a
proper CDN. **The swap path stays small:** replace `uploadMediaAction`'s
write with a call to the real storage provider's upload API, store
the returned URL instead of bytes, and delete the `data` column in a
migration. Nothing about the Design Studio, the renderer, or
`Block.htmlPartial`'s `{{slot.imageUrl}}` references needs to
change — they only ever see a URL.

**The media-serving route is deliberately public, no session
check.** This is the one place in the whole app that intentionally
has no auth gate, and it's worth being direct about why: every image
a template uses ends up embedded in an email sent to someone
outside JARA entirely — their inbox has no session cookie and never
will. Gating this route would mean every image in every sent email
shows broken the moment it leaves the platform. The practical
consequence, stated plainly in the route's own comment: treat
anything uploaded through the Image Library as something that will
eventually be public. cuid IDs make URLs hard to guess, which is
obscurity, not access control — don't mistake the two.

**Merge tags insert by appending to a field's current value, not at
cursor position.** Real cursor-position insertion needs tracking
selection state across re-renders and is a meaningfully harder
problem than it looks for a plain scope call. Appending is a smaller,
fully reliable interaction — the person can still move the tag with
normal text editing afterward. Precise insertion is a BACKLOG item,
not a defect.

**Block reordering uses up/down buttons, not drag-and-drop.**
Consistent with "premium doesn't mean maximal engineering" — a DnD
library adds a real dependency, pointer-event edge cases, and
accessibility work (keyboard reordering needs its own affordance
regardless) for a workflow up/down buttons handle correctly today,
with zero new dependencies and full keyboard/screen-reader support
for free. Revisit if real usage shows people reordering long
compositions often enough that this feels slow.

**"Add a block" always appends to the end.** No insert-at-position
UI — add the block, then use the existing up/down controls to move
it where it belongs. One fewer interaction pattern to learn, and the
two controls compose to do everything insert-at-position would.

**Rich text is still a plain textarea with `<br/>` for line
breaks — now directly exposed to non-technical users, not just seed
data, and that's a real gap.** Phase 3 flagged this as a backlog
item when only a developer was writing seed content by hand; Phase 4
makes it a live editing surface, which raises the stakes on the same
unresolved gap. `SlotEditor.tsx`'s richtext field says as much in
its own hint text rather than pretending otherwise. A real rich-text
input (bold/italic/line breaks through an actual toolbar, not typed
markup) belongs in a near-term follow-up — this isn't a "someday"
item anymore now that real users touch it directly.

**Drafts now show in the Template Bank.** Caught while wiring "New
template" and "Save as new": the Bank's query only fetched
`status: PUBLISHED`, which would have made a freshly created draft
look like it vanished the moment you navigated back to the gallery.
Fixed to show everything except `ARCHIVED`, with a Draft badge
(`TemplateGallery.tsx`) so published and draft templates stay
visually distinct. This is a genuine behavior fix caught during this
phase's work, not scope creep — worth flagging because it's the
kind of thing that's easy to miss until you actually use the flow
you built.

**Still no live database test — same constraint, now covering
substantially more Prisma-touching code.** This phase added a new
model (`MediaAsset`), five new server actions, and a client
component (`DesignStudio.tsx`) that calls two of them directly. What
*was* verified: the schema linter (23 models now, still clean), a
full `tsc --noEmit` pass, the two-pass build check, and a standalone
test of `parseSlotSchema`/`isFullyLockedBlock` against the real
seeded block shapes — confirming array-type slots parse their
`itemFields` correctly and fully-brand-driven blocks are correctly
detected as locked. What's still unverified until a real database
exists: whether the Design Studio's actual save flow — compile,
transaction-write the Template + TemplateVersion + AuditLog rows —
behaves as expected end to end. **Action for whoever has a database
first:** open a seeded template in the Studio, edit a text field,
upload an image, save, and confirm a new row appears under
"Version history" on the detail page before trusting this phase is
fully proven.

---

## Phase 3

**Template creation is deliberately NOT built this phase.** The
blueprint splits "Block library & template rendering" (Phase 3) from
"Design Studio" (Phase 4 — the actual editor) for a reason: this
phase's job is proving the rendering engine and giving RMB something
real to browse, not building an authoring UI that Phase 4 would
immediately need to redo properly. Templates exist in this phase
because `prisma/seed.ts` composes two real ones from the block
library directly — there's no "New Template" button anywhere yet.
The Template Bank's "Use this template" button is present but
disabled, with a plain-language note that sending arrives with the
Send Centre. Don't read the missing create-button as an oversight —
it's the phase boundary working as intended.

**The renderer is a small hand-written templating engine, not a
library.** `src/lib/template-renderer.ts` implements exactly four
placeholder patterns — `{{brand.X}}`, `{{slot.X}}`, `{{{slot.X}}}`
(unescaped), and `{{#each slot.X}}...{{/each}}` — via regex
substitution, not a dependency like Handlebars or Mustache. This was
a deliberate scope call: the block library only needs these four
patterns (verified against all ten seeded blocks), and pulling in a
general-purpose templating engine would mean auditing its own
security surface (see the xlsx entry in this file's Phase 2 section
for why that scrutiny matters) for capabilities this system will
never use. If Phase 4 or 5 discover a real need for something the
mini-engine can't express, that's the point to reconsider — not
before.

**Escaping convention: `{{slot.X}}` escapes, `{{{slot.X}}}` doesn't,
`{{brand.X}}` never does.** This needed a real decision, not a
default. Brand fields are trusted Admin-entered config and some of
them deliberately contain markup (the legal disclaimer has a real
`<a>` tag in it) — escaping them would break the disclaimer.
Short-text slots (headings, button labels) escape by default because
nothing about them should ever contain markup, and this is what
stops a stray `<` in AI-generated or admin-typed copy from breaking
the table structure it sits inside. The triple-brace raw variant
exists only for the two places that legitimately need it — body
copy and sign-off — and is visually distinct in the block
definitions specifically so a future reader doesn't add a third raw
slot without noticing the pattern and asking whether it needs to.
**Verified, not assumed:** a standalone test script fed the renderer
a deliberately hostile heading (`<script>alert(1)</script>`)
alongside a legitimate raw body — confirmed the script tag came out
HTML-entity-escaped in the heading and the intentional `<strong>` in
the body rendered untouched. See the test transcript in this
session; the script itself wasn't kept in the repo (it was a
throwaway `.ts` file run via `tsx` and deleted after).

**Contact merge tags (`{{first_name}}`, `{{account_number}}`, etc.)
are deliberately left unresolved by this phase's renderer.** They
have no `brand.` or `slot.` prefix, so none of the four regex
patterns touch them — they pass through `compileTemplate` untouched
and land in `Template.compiledHtml` exactly as written. This is
correct: a template compiles once and serves every recipient in a
campaign, so per-recipient values can't resolve until Phase 6's send
engine has an actual recipient in hand. `extractMergeTags()` exists
specifically so the Template Bank can tell a non-technical user what
a template needs *before* Phase 6 exists to fill it in — verified
against the real seeded Virtual Accounts composition, which
extracted to exactly `account_name`, `account_number`, `first_name`
and nothing else.

**No live database test in this phase — same constraint as before,
different mitigation.** `prisma/seed.ts` composes two real templates
from the block library and calls `compileTemplate` at seed time, but
this sandbox can't run `prisma migrate dev` or `prisma db seed`
against a real Postgres instance — no database is reachable here at
all, not just the engine-binary issue from Phase 0. What *was*
verified directly: the rendering engine itself, standalone, fed data
structurally identical to what the seed script builds (see above).
What's unverified until this runs somewhere with a real database:
that the Prisma queries in `seed.ts` and the three new page/action
files execute without a runtime surprise the type checker can't
catch (a wrong compound-unique-key name, for instance — Phase 1 and
2's equivalent code has now run cleanly in this same pattern twice,
which is reassuring but not proof). **Action for whoever has a
database first:** run `npm run prisma:seed` and confirm the two
templates appear correctly in `/templates` before assuming this
phase is fully proven.

**Template thumbnails use a fixed scale factor (0.467), not a
responsive one.** `TemplateThumbnail.tsx` renders the real
`compiledHtml` in an iframe and scales it down with a hardcoded CSS
transform tuned for a ~280px card — it does not recalculate per
breakpoint. At the grid's widest column width the thumbnail sits
slightly left-of-center with a bit of extra background showing
rather than filling the card edge-to-edge. This was a deliberate
simplicity-over-precision call — a JS-measured responsive version is
a BACKLOG item, not a defect, and the visual cost is minor.

**Merge tags on the detail page are the recipient's data, not the
sender's.** Worth being explicit: `friendlyTagLabel()` turns
`account_number` into "Account Number" purely as a string
transform — it has no idea whether a tag is real or something an
admin typo'd into a block's slot content. Garbage in, garbage
labelled. Validating that merge tags actually correspond to real
`CustomFieldDefinition` keys is Phase 6's job (the send engine
already has a documented rule for this from the v3 blueprint:
unresolved tags block the send outright).

**`view_templates` added to the permission matrix.** All four
workspace roles (ADMIN, EDITOR, SENDER, VIEWER) can browse the
Template Bank — browsing is lighter than any of the existing
content-editing actions (`create_template` etc., still ADMIN/EDITOR
only), and a Sender genuinely needs to see what's available before
Phase 6 lets them use one, same for a Viewer/compliance role auditing
what RMB sends. This is additive — nothing existing was narrowed.

---

## Phase 2

**`xlsx` (SheetJS) has known, currently unpatched vulnerabilities on
the npm registry version — read this before touching the import
wizard.** `npm audit` flags two: a prototype-pollution issue
(GHSA-4r6h-8v6p-xvw6) and a regular-expression denial-of-service
(GHSA-5pgg-2g8v-p4x9), both triggerable by a maliciously crafted
uploaded file — which is exactly what this feature accepts from
users. SheetJS's actual fix is published to their own CDN
(cdn.sheetjs.com), not npm, and that domain isn't in this sandbox's
network allowlist, so it couldn't be installed here.

Mitigation shipped now, in `src/lib/import-limits.ts`: hard caps on
file size (5MB), row count (10,000), and column count (50), plus a
file-extension/MIME allowlist — all enforced *before* a file reaches
the parser, specifically to shrink what a hostile file could do even
running against the vulnerable version. This is a real reduction in
attack surface, not a formality, but it is not the same thing as
running patched code.

**Action for Phase 11 (security hardening) — do not skip this:**
Before this touches real production traffic, either (a) install xlsx
from `https://cdn.sheetjs.com/xlsx-latest/xlsx-latest.tgz` per
SheetJS's own instructions, or (b) replace it with a narrower,
actively-maintained CSV/XLSX parser if a suitable one exists by
then. Re-run `npm audit` after either change to confirm.

**MX-record checking (`src/lib/validation.ts`) is written and
type-correct but unexercised in this sandbox.** Real DNS resolution
needs network access this build environment's egress allowlist
doesn't grant for arbitrary domains. Same caveat pattern as Phase
0/1's Prisma binary issue, different root cause: this one is a live
network call, not a missing local binary, so it will simply start
working the first time this runs anywhere with normal DNS access —
nothing to swap or clean up, unlike the Prisma enum shim.

**Import commits row-by-row inside a single loop, not batched.**
Every contact upsert, group sync, and custom-field-value write in
`import/actions.ts` happens as a sequential `await` per row. This is
the correct choice for *correctness* — each row's upsert-or-create
needs to see the effect of the row before it if the same email
appears twice with different data — but it means a full 10,000-row
import makes on the order of 10,000+ round trips to the database.
Fine for Phase 2's real-world usage; worth batching with chunked
transactions if a client's list size makes this noticeably slow.
Logged in BACKLOG.md.

**Contacts page loads the 200 most recent contacts, full stop — no
pagination yet.** Same reasoning as the import row limit: correct
and honest for Phase 2, not built for a workspace with 50,000
contacts. Real pagination and server-side search are a backlog item,
deliberately deferred rather than half-built now.

**Group membership sync is delete-then-recreate, not diffed.** On
every contact save, `upsertContactAction` deletes all of that
contact's `ContactGroupMembership` rows and recreates them from the
submitted list. Simplest-correct for the handful of groups a real
contact belongs to; would need to change if group membership ever
carries its own metadata (e.g. "added to this group on X date"),
which nothing in the current schema does.

**Custom field values are stored as strings regardless of
`fieldType`.** `CustomFieldValue.value` is `String @db.Text` in the
schema (Phase 0), and Phase 2 doesn't add type coercion or
validation beyond choosing the right HTML input type (`date`,
`number`, `text`) in the form. A "Number" field storing `"12,500"`
and a "Date" field storing whatever a spreadsheet cell happened to
serialize to a string are both accepted as-is. This is fine for
display and merge-tag substitution (Phase 5/6 just need the string);
it would need real typed parsing if a later phase ever needs to sort
or filter contacts numerically by a custom field.

---

## Phase 1

**Prisma Client is stubbed in this sandbox — read this before touching Role/UserStatus/LicenceStatus.**
Phase 0's note about `prisma validate` needing a blocked binary
turned out to be the smaller problem. `prisma generate` needs the
same blocked binary, and *without* it, `@prisma/client` doesn't just
lose validation — it falls back to an untyped stub
(`export declare const PrismaClient: any`) that exports **no enum
types at all**. Phase 1's code is fundamentally about roles and
licence status, so this was a real blocker, not a nice-to-have.

Fix: `src/types/schema-enums.ts` — a small hand-written file that
mirrors `Role`, `UserStatus`, and `LicenceStatus` from
`prisma/schema.prisma` exactly, as plain union types. Every file that
needs one of these imports it from there instead of `@prisma/client`,
tagged with `// TEMP: swap to "@prisma/client" once prisma generate
has run`. This is safe specifically because **nothing in this
codebase uses these as runtime values** (no `Role.ADMIN`-style
access anywhere) — only as type annotations — so swapping the import
back to the real generated enum later is a pure find-and-replace,
zero logic changes.

**Action for the first session with real internet access:**
1. `npx prisma generate`
2. Find every `from "@/types/schema-enums"` import (grep for it —
   each is commented) and change it to `from "@prisma/client"`.
3. Delete `src/types/schema-enums.ts`.
4. Run `npx tsc --noEmit`. If the two enum sources ever drifted
   while sandbox-built, this is exactly where it would surface.

**Verified anyway, in three layers, because "trust me" isn't good
enough for a codebase like this:**
1. `schema_lint.py` (from Phase 0) re-run clean after this phase's
   one schema change (see `maxUsers` note below).
2. `npx tsc --noEmit` — zero errors, using the real Role/UserStatus/
   LicenceStatus shapes via the shim above.
3. `next build` — verified in two passes. First pass, real
   `src/lib/prisma.ts`: compiled and bundled cleanly, then failed
   exactly where expected — `new PrismaClient()` throwing at
   "Collect page data" for `/dashboard`, because that step actually
   *executes* each page's module graph, and there's still no real
   engine to construct. Second pass, with `prisma.ts` swapped for an
   inert mock (reverted immediately after, diffed byte-for-byte to
   confirm): all 7 routes built clean, `/dashboard` and
   `/settings/users` correctly classified dynamic (they read
   session data), `/login` and `/` correctly static, and — this one
   matters — the middleware bundle compiled at 77.3kB with no
   edge-runtime errors, which is the real proof that the
   `auth.config.ts` / `auth.ts` split (see below) actually keeps
   Prisma and bcrypt out of the Edge bundle rather than just
   type-checking as if it does.

**`maxUsers` on `LicenceTier` changed from `Int` to `Int?`.**
Caught while writing the seed script: `maxContacts` was already
nullable for "unlimited" (Enterprise tier), but `maxUsers` wasn't,
forcing an ugly `999999` sentinel for Enterprise's unlimited seats.
Fixed for consistency before any real licence row depends on the old
shape — a one-line schema correction, not a scope change.

**Auth.js config is split into `auth.config.ts` + `auth.ts` — don't
recombine these for convenience.** Next.js Middleware runs on the
Edge runtime, which can't load Prisma's engine or bcrypt's crypto
calls. `auth.config.ts` holds the route-gating logic and JWT/session
shape with zero Node-only imports, and is what `middleware.ts` uses
directly. `auth.ts` spreads that config and adds the Credentials
provider (which needs Prisma + bcrypt), and is what every Server
Component, Route Handler, and Server Action uses instead. If a later
phase adds a callback that touches the database, it belongs in
`auth.ts`; if middleware needs to know about it, that's a sign it
shouldn't be middleware's job.

**No public sign-up.** Users are created from Settings → Users by an
Admin (or by `prisma/seed.ts` for the first account in a new
workspace). A temporary password is generated, shown once, and
never logged or stored in plaintext. This is deliberate for a B2B
banking product, not a placeholder for a missing feature — see
`LoginForm.tsx`'s copy, which says so directly to anyone who lands
on the login page looking for a "create account" link.

**Invite emails don't send yet — the temp password is shown
on-screen instead.** Resend isn't wired until Phase 6. Rather than
block user creation on an email feature four phases away, the Admin
sees the generated password once and shares it manually. `BACKLOG.md`
has the follow-up: once Phase 6 lands, this becomes a real emailed
invite and the on-screen display goes away.

**`LicenceStatus.GRACE` (the database enum) and "grace mode" (the
blueprint's user-facing term for what happens after expiry) are two
different things — see the header comment in `src/lib/licence.ts`.**
GRACE-the-enum is a manual Cerebre override for mid-renewal
extensions and behaves as fully active. What the blueprint calls
"grace mode" — data readable, sending and AI locked — is what this
codebase calls the `RESTRICTED` band, computed from `expiresAt`
having passed. Worth flagging because the naming collision is exactly
the kind of thing that causes a bug six months from now if whoever's
reading this assumes they're the same state.

**SUPER_ADMIN gets a holding screen, not a broken dashboard.** The
schema comment from Phase 0 says SUPER_ADMIN is "licence + platform
management only, no workspace content access" — that's not just a
permissions-matrix entry, it's a real UX boundary now. A SUPER_ADMIN
session has `workspaceId: null`, and `(app)/layout.tsx` checks for
that before querying any workspace data, showing a plain "Cerebre
Portal — lands in Phase 9" screen instead. This is what makes the
privacy promise to RMB ("we don't see your data") a property of the
code, not just a policy.

---

## Phase 0

**Stack pins.** Next.js 14.2.5, React 18.3.1, Prisma 5.18.0, Tailwind
3.4.7 — pinned exact versions rather than `^ranges`, so a future
`npm install` in a new session reproduces this exact build. Bump
deliberately, not accidentally, in a later phase.

**Schema validated structurally, not via `prisma validate`.** The
sandbox this was built in cannot reach `binaries.prisma.sh` (outside
its network allowlist), so the official Prisma engine binary can't
download here. A custom structural linter (`schema_lint.py` — not
shipped in the repo, sandbox-only tooling) confirmed: braces
balanced, all 22 models' field types resolve to a real model/enum/
scalar, every `@relation`/`@@unique`/`@@index` reference points to a
real field, every model has a primary key. **Action for you:** the
first time you run this on a machine with normal internet access,
run `npx prisma generate` and `npx prisma validate` — they should
pass clean, but treat that as the real confirmation, not this note.

**Build verified with a stand-in `layout.tsx`.** Same root cause:
`fonts.googleapis.com` isn't reachable from the sandbox, so
`next/font/google` couldn't fetch Space Grotesk / Inter / IBM Plex
Mono during `npm run build`. Swapped in a temporary font-free layout,
confirmed `next build` compiles and prerenders both routes with zero
errors, then restored the real `layout.tsx` byte-for-byte (diffed to
confirm). This will build normally on Vercel or any machine with
normal internet access — Google Fonts is a standard, reliable
dependency, not a risk.

**No auth yet — Phase 0 is schema + shell only.** `User.passwordHash`
and role fields exist in the schema so Phase 1 doesn't need a
migration to add them, but there's no login flow, no session
handling, and the dashboard route is unprotected. Don't point real
data at this yet.

**Contact custom fields modeled as EAV (`CustomFieldValue` rows),
not a JSON blob on `Contact`.** Slightly more query overhead, but it
means each client-defined field (Account Number, Fund Type, etc.) is
independently indexable, typed, and reportable — worth it for a
system whose entire pitch is "your data, organised."

**`SendRecord.renderedHtmlSnapshot` stores the full rendered HTML per
recipient, not just a reference.** This is deliberate duplication —
storage is cheap, and "show me exactly what Client X received on
this date" needs to be answerable years later without depending on
template edits since then. This is what makes the compliance-export
feature (v3 §8) actually trustworthy.

**Brand colours live only in `BrandKit`, never in `Block.htmlPartial`
as literals.** Blocks store `{{brand.accent}}`-style placeholders.
This is the single decision that makes multi-brand deployment (v3
§3) a data change instead of a code change — don't compromise it in
a later phase for convenience.

**Icons hand-authored, not a library dependency.** Phase 0 needed
~15 icons; pulling in `lucide-react` for that felt premature before
the Design Studio (Phase 4) has real icon-heavy needs. Revisit if
Phase 4 needs a much larger icon surface.

**Design tokens: indigo/brass/signal palette, not the AI-generated
defaults.** See `tailwind.config.ts` header comment — deliberately
avoided cream+serif+terracotta, near-black+neon-green, and
broadsheet-hairline defaults. Brass is JARA's platform identity;
it's separate from and unrelated to any client's `BrandKit` (RMB's
black/orange lives only in their BrandKit record, once seeded).
