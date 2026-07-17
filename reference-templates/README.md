# reference-templates/

Source material for Phase 3's block-library extraction. Two folders,
because not everything here should be treated the same way.

## `outlook-safe-corpus/` — extract blocks from these

Eight files, all genuinely table-based, inline-styled, Outlook-safe
markup — this is the actual structural DNA the Block model (Phase 0
schema) should be built from.

- `rmb_generic_emails_newsletter-template_01.html` and `_02.html` —
  RMB's own official agency-built newsletter templates. These are
  the ground truth for section structure: header band, banner image,
  heading/body block, and the alternating colour-block sections
  (orange / white / black / grey) with a CTA row under each. Template
  02 is the 5-section variant; 01 is the shorter 3-section variant —
  worth modelling both as compositions of the same underlying blocks
  rather than two different block types.
- `RMB_Virtual_Accounts_Email_Classic_Deploy.html`,
  `_Dark_Deploy.html`, `_Editorial_Deploy.html` — the three style
  presets built earlier in this project, already mapped onto the
  blueprint's three AI style names (Classic → **Modern**, Dark →
  **Luxurious**, Editorial → **Simple & Sophisticated**). Each is a
  live example of the same content (account details, benefits list,
  CTA, sign-off) rendered three structurally different ways — exactly
  the shape Phase 5's AI generator needs to reproduce.
- `rmb-virtual-accounts-hero.jpg`, `rmb-logo-white.png`,
  `rmb-logo-black.png` — the actual image assets those three
  templates reference. Useful as placeholder/seed images for the
  Design Studio's image library (Phase 4) and BrandKit seeding.

## `superseded-design-reference-only/` — do NOT extract structural blocks from these

Three files — earlier iterations of the Virtual Accounts email, sent
back over email as part of a client thread (hence the folder they
came from). These use flexbox, CSS custom properties, and embedded
base64 images — the exact patterns Phase 0/1's design work
deliberately moved away from because they don't survive Outlook.

They're kept only because they carry useful copy and visual-hierarchy
decisions (what got emphasised, what the client reacted well to) —
if Phase 3 wants a *design* reference for tone, these are fine to
glance at. If Phase 3 is extracting a `Block.htmlPartial`, the
corpus folder is the only correct source.
