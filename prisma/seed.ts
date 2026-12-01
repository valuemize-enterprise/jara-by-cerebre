import "dotenv/config"; // tsx doesn't auto-load .env the way `next dev` does — needed for LICENCE_SIGNING_PRIVATE_KEY below
import { PrismaClient } from "@prisma/client";
import type { Role } from "@prisma/client";
import bcrypt from "bcryptjs";
import { compileTemplate, type CompositionBlock } from "@/lib/template-renderer";
import type { TemplateCategory, StylePreset } from "@prisma/client";
import { generateLicenceCode } from "@/lib/licensing/sign";

const prisma = new PrismaClient();

/**
 * Seeds exactly enough to exercise Phase 1 end-to-end: sign in as
 * each role, see the licence banner behave correctly, and manage
 * users. Run with `npm run prisma:seed` after `prisma migrate dev`.
 *
 * Passwords are printed to the console at the end — this script is
 * for local/dev setup only, never run it against a real production
 * database with these fixed credentials.
 */

// SEED_PASSWORD (set in Vercel for the live database) replaces the
// public dev password, which is fine only for a local database.
const DEV_PASSWORD = process.env.SEED_PASSWORD || "JaraDev!2026";

async function main() {
  const passwordHash = await bcrypt.hash(DEV_PASSWORD, 12);

  // ── Licence tiers (the three packages from the v3 blueprint) ──
  const [essential, professional, enterprise] = await Promise.all([
    prisma.licenceTier.upsert({
      where: { name: "Essential" },
      update: {},
      create: {
        name: "Essential",
        aiGenerationsPerMonth: 10,
        maxUsers: 5,
        maxEmailsPerMonth: 5000,
        maxContacts: 2500,
        features: { complianceAssistant: false, sandbox: false, insightsAI: false },
      },
    }),
    prisma.licenceTier.upsert({
      where: { name: "Professional" },
      update: {},
      create: {
        name: "Professional",
        aiGenerationsPerMonth: 30,
        maxUsers: 15,
        maxEmailsPerMonth: 20000,
        maxContacts: 10000,
        features: { complianceAssistant: true, sandbox: true, insightsAI: false },
      },
    }),
    prisma.licenceTier.upsert({
      where: { name: "Enterprise" },
      update: {},
      create: {
        name: "Enterprise",
        aiGenerationsPerMonth: 60,
        maxUsers: null,
        maxEmailsPerMonth: 75000,
        maxContacts: null,
        features: { complianceAssistant: true, sandbox: true, insightsAI: true },
      },
    }),
  ]);

  // ── RMB workspace ──
  const workspace = await prisma.workspace.upsert({
    where: { slug: "rmb-nigeria" },
    update: {},
    create: {
      name: "RMB Nigeria Asset Management",
      slug: "rmb-nigeria",
      status: "ACTIVE",
    },
  });

  // ── Their BrandKit — the actual RMB palette from the templates built earlier ──
  const brandKit = await prisma.brandKit.upsert({
    where: { workspaceId: workspace.id },
    update: {},
    create: {
      workspaceId: workspace.id,
      brandName: "RMB Nigeria Asset Management",
      logoLightUrl: "/seed-assets/rmb-logo-white.png",
      logoDarkUrl: "/seed-assets/rmb-logo-black.png",
      colorPrimary: "#0c0c0d",
      colorAccent: "#fa9d1e",
      colorDark: "#000000",
      colorLight: "#ffffff",
      colorMuted: "#a6aeb4",
      fontStack: "Arial, Helvetica Neue, Helvetica, sans-serif",
      sendingDomain: "updates.rmb.com.ng",
      legalDisclaimer:
        '<strong><span style="font-size:10.5pt">RMB</span></strong> is a division of FirstRand Bank Limited, an Authorised Financial Services Provider and Credit Provider NCRCP20. <a href="https://www.rmb.co.za/page/terms-and-conditions" style="color:#a6aeb4;">T&amp;Cs apply</a>.',
      socialLinks: {
        linkedin: "https://www.linkedin.com/company/rand-merchant-bank",
        youtube: "https://www.youtube.com/user/RandMerchantBank",
        instagram: "https://www.instagram.com/rmb_cib/",
        x: "https://twitter.com/RMBCIB",
        facebook: "https://www.facebook.com/RMBCIB/",
        website: "https://www.rmb.co.za",
      },
    },
  });

  // ── An active Professional licence, one year out — genuinely
  // signed with the dev keypair from .env.example, not a placeholder
  // string. If LICENCE_SIGNING_PRIVATE_KEY isn't set (e.g. seed run
  // without copying .env.example's dev keys), falls back to a
  // clearly-labelled placeholder so seeding doesn't hard-fail over a
  // licensing detail unrelated to what most of this script tests. ──
  const oneYearFromNow = new Date();
  oneYearFromNow.setFullYear(oneYearFromNow.getFullYear() + 1);
  const issuedAt = new Date();

  let signedCode: string;
  try {
    signedCode = generateLicenceCode({
      workspaceId: workspace.id,
      tierName: professional.name,
      expiresAt: oneYearFromNow.toISOString(),
      issuedAt: issuedAt.toISOString(),
    });
  } catch {
    signedCode = "DEV-SEED-LICENCE-SIGNING-KEY-NOT-CONFIGURED";
  }

  await prisma.licence.upsert({
    where: { workspaceId: workspace.id },
    update: {},
    create: {
      workspaceId: workspace.id,
      tierId: professional.id,
      signedCode,
      expiresAt: oneYearFromNow,
      status: "ACTIVE",
    },
  });

  // ────────────────────────────────────────────────────────────
  // Block library — extracted from reference-templates/outlook-safe-corpus/.
  // Every htmlPartial is a <tr> fragment (composeTemplate wraps the
  // outer <table> once); every colour/logo/disclaimer reference is a
  // {{brand.*}} token so the exact same block set re-skins instantly
  // for any future client's BrandKit. See src/lib/template-renderer.ts
  // for the placeholder syntax this relies on.
  // ────────────────────────────────────────────────────────────

  const BLOCK_DEFINITIONS: { type: string; label: string; slotSchema: object; htmlPartial: string }[] = [
    {
      type: "header_band",
      label: "Header — logo on dark band",
      slotSchema: {},
      htmlPartial: `
            <tr>
              <td bgcolor="{{brand.dark}}" style="padding: 24px 30px; text-align: center;">
                <img src="{{brand.logoLightUrl}}" alt="{{brand.brandName}}" width="120" style="display:block; margin: 0 auto; border:0;" />
              </td>
            </tr>`,
    },
    {
      type: "banner_image",
      label: "Full-width banner image",
      slotSchema: { imageUrl: "image", altText: "text" },
      htmlPartial: `
            <tr>
              <td valign="top" style="line-height:0; font-size:0;">
                <img src="{{slot.imageUrl}}" width="600" alt="{{slot.altText}}" style="display:block; width:100%; border:0;" />
              </td>
            </tr>`,
    },
    {
      type: "eyebrow_headline",
      label: "Eyebrow + heading + subcopy",
      slotSchema: { eyebrow: "text", heading: "text", subcopy: "text" },
      htmlPartial: `
            <tr>
              <td style="padding: 40px 40px 10px 40px;">
                <table width="100%" cellpadding="0" cellspacing="0" border="0"><tbody>
                  <tr><td style="font-family: Arial, Helvetica Neue, Helvetica, sans-serif; font-size: 11px; font-weight: 700; letter-spacing: 1.5px; text-transform: uppercase; color: {{brand.accent}}; padding-bottom: 10px;">{{slot.eyebrow}}</td></tr>
                  <tr><td style="font-family: Arial, Helvetica Neue, Helvetica, sans-serif; font-size: 22px; font-weight: 800; color: {{brand.primary}}; line-height: 130%; padding-bottom: 8px;">{{slot.heading}}</td></tr>
                  <tr><td style="font-family: Arial, Helvetica Neue, Helvetica, sans-serif; font-size: 14px; color: #6b7280; line-height: 160%;">{{slot.subcopy}}</td></tr>
                </tbody></table>
              </td>
            </tr>`,
    },
    {
      type: "body_copy",
      label: "Body paragraph",
      slotSchema: { text: "richtext" },
      htmlPartial: `
            <tr>
              <td style="padding: 0 40px 20px 40px; font-family: Arial, Helvetica Neue, Helvetica, sans-serif; font-size: 15px; line-height: 175%; color: #000000;">
                {{{slot.text}}}
              </td>
            </tr>`,
    },
    {
      type: "detail_card",
      label: "Detail card (label/value rows)",
      slotSchema: { title: "text", rows: "array:label,value" },
      htmlPartial: `
            <tr>
              <td bgcolor="{{brand.accent}}" style="padding: 28px 40px;">
                <table width="100%" cellpadding="0" cellspacing="0" border="0"><tbody>
                  <tr><td style="font-family: Arial, Helvetica Neue, Helvetica, sans-serif; font-size: 13pt; font-weight: 700; color: #000000; padding-bottom: 14px;">{{slot.title}}</td></tr>
                  {{#each slot.rows}}
                  <tr>
                    <td style="padding: 10px 0; border-bottom: 1px solid rgba(0,0,0,0.12);">
                      <table width="100%" cellpadding="0" cellspacing="0" border="0"><tbody><tr>
                        <td style="font-family: Arial, Helvetica Neue, Helvetica, sans-serif; font-size: 9pt; font-weight:700; color:#5a3e00; text-transform:uppercase; letter-spacing:0.5px;">{{this.label}}</td>
                        <td align="right" style="font-family: Arial, Helvetica Neue, Helvetica, sans-serif; font-size: 11pt; font-weight:700; color:#000000;">{{this.value}}</td>
                      </tr></tbody></table>
                    </td>
                  </tr>
                  {{/each}}
                </tbody></table>
              </td>
            </tr>`,
    },
    {
      type: "benefit_list",
      label: "Numbered benefit list",
      slotSchema: { title: "text", items: "array:heading,body" },
      htmlPartial: `
            <tr>
              <td bgcolor="#ffffff" style="padding: 28px 40px;">
                <table width="100%" cellpadding="0" cellspacing="0" border="0"><tbody>
                  <tr><td style="font-family: Arial, Helvetica Neue, Helvetica, sans-serif; font-size: 13pt; font-weight:700; color:#000000; padding-bottom:14px;">{{slot.title}}</td></tr>
                  {{#each slot.items}}
                  <tr><td style="font-family: Arial, Helvetica Neue, Helvetica, sans-serif; font-size: 11pt; line-height:175%; color:#000000; padding-bottom:10px;"><strong>{{this.heading}}</strong><br/>{{this.body}}</td></tr>
                  {{/each}}
                </tbody></table>
              </td>
            </tr>`,
    },
    {
      type: "cta_band",
      label: "CTA band (dark, with button)",
      slotSchema: { heading: "text", body: "richtext", buttonLabel: "text", buttonUrl: "url" },
      htmlPartial: `
            <tr>
              <td bgcolor="{{brand.dark}}" style="padding: 28px 40px;">
                <table width="100%" cellpadding="0" cellspacing="0" border="0"><tbody>
                  <tr><td style="font-family: Arial, Helvetica Neue, Helvetica, sans-serif; font-size: 13pt; font-weight:700; color:#ffffff; padding-bottom:10px;">{{slot.heading}}</td></tr>
                  <tr><td style="font-family: Arial, Helvetica Neue, Helvetica, sans-serif; font-size: 11pt; color:#cccccc; line-height:175%;">{{{slot.body}}}</td></tr>
                  <tr><td style="padding-top:16px;"><a href="{{slot.buttonUrl}}" style="display:inline-block; background:{{brand.accent}}; color:#1a1305; font-family: Arial, Helvetica Neue, Helvetica, sans-serif; font-weight:700; font-size:13px; padding:12px 26px; border-radius:6px; text-decoration:none;">{{slot.buttonLabel}}</a></td></tr>
                </tbody></table>
              </td>
            </tr>`,
    },
    {
      type: "sign_off",
      label: "Closing paragraph + signature",
      slotSchema: { body: "richtext" },
      htmlPartial: `
            <tr>
              <td bgcolor="#ffffff" style="padding: 28px 40px 36px 40px; font-family: Arial, Helvetica Neue, Helvetica, sans-serif; font-size: 11pt; line-height:175%; color:#000000;">
                {{{slot.body}}}
              </td>
            </tr>`,
    },
    {
      type: "social_footer",
      label: "Social links footer (dark)",
      slotSchema: {},
      htmlPartial: `
            <tr>
              <td bgcolor="{{brand.dark}}">
                <table width="100%" cellpadding="20" cellspacing="0" border="0"><tbody><tr>
                  <td align="center"><a href="{{brand.social_linkedin}}" style="color:{{brand.accent}}; font-family: Arial, Helvetica Neue, Helvetica, sans-serif; font-size:11px; text-decoration:none;">LinkedIn</a></td>
                  <td align="center"><a href="{{brand.social_youtube}}" style="color:{{brand.accent}}; font-family: Arial, Helvetica Neue, Helvetica, sans-serif; font-size:11px; text-decoration:none;">YouTube</a></td>
                  <td align="center"><a href="{{brand.social_instagram}}" style="color:{{brand.accent}}; font-family: Arial, Helvetica Neue, Helvetica, sans-serif; font-size:11px; text-decoration:none;">Instagram</a></td>
                  <td align="center"><a href="{{brand.social_x}}" style="color:{{brand.accent}}; font-family: Arial, Helvetica Neue, Helvetica, sans-serif; font-size:11px; text-decoration:none;">X</a></td>
                  <td align="center"><a href="{{brand.social_facebook}}" style="color:{{brand.accent}}; font-family: Arial, Helvetica Neue, Helvetica, sans-serif; font-size:11px; text-decoration:none;">Facebook</a></td>
                </tr></tbody></table>
              </td>
            </tr>`,
    },
    {
      type: "legal_disclaimer",
      label: "Legal disclaimer (from brand kit)",
      slotSchema: {},
      htmlPartial: `
            <tr>
              <td style="padding: 20px 30px; font-family: Arial, Helvetica Neue, Helvetica, sans-serif; font-size: 9pt; color: #a6aeb4; text-align:left;">
                {{brand.legalDisclaimer}}
              </td>
            </tr>`,
    },
    {
      // Uses {{unsubscribe_url}} — a bare merge tag with no brand./slot.
      // prefix, resolved at send time by the send engine (Phase 6),
      // not at template-compile time like every other token in this
      // file. See src/lib/send/resolve-merge-tags.ts and
      // send-campaign.ts for where the real value comes from. Every
      // seeded composition includes this block — content-lint.ts
      // hard-blocks any send whose compiled HTML has no unsubscribe
      // link at all, per Gmail/Yahoo bulk-sender requirements.
      type: "unsubscribe_footer",
      label: "Unsubscribe link",
      slotSchema: {},
      htmlPartial: `
            <tr>
              <td style="padding: 16px 30px; text-align:center; font-family: Arial, Helvetica Neue, Helvetica, sans-serif; font-size: 8pt; color: #a6aeb4;">
                <a href="{{unsubscribe_url}}" style="color: #a6aeb4; text-decoration: underline;">Unsubscribe</a> from these emails.
              </td>
            </tr>`,
    },
  ];

  const blockIdByType = new Map<string, string>();
  for (const def of BLOCK_DEFINITIONS) {
    const existing = await prisma.block.findFirst({ where: { type: def.type } });
    const block = existing
      ? await prisma.block.update({ where: { id: existing.id }, data: def })
      : await prisma.block.create({ data: def });
    blockIdByType.set(def.type, block.id);
  }

  // ────────────────────────────────────────────────────────────
  // Two real composed templates, so the Template Bank isn't empty
  // on day one and actually demonstrates what the block library is
  // for — one recreates the RMB Virtual Accounts notice built
  // earlier in this project, the other shows the same blocks
  // assembled into a shorter, different-shaped email.
  // ────────────────────────────────────────────────────────────

  const b = (type: string) => blockIdByType.get(type)!;

  const virtualAccountsComposition: CompositionBlock[] = [
    { blockId: b("header_band"), slotValues: {} },
    { blockId: b("banner_image"), slotValues: { imageUrl: "/seed-assets/rmb-virtual-accounts-hero.jpg", altText: "Client reviewing investments" } },
    {
      blockId: b("eyebrow_headline"),
      slotValues: {
        eyebrow: "RMBN Money Market Fund",
        heading: "Introducing Virtual Accounts",
        subcopy: "A faster, simpler way to subscribe — anytime, anywhere.",
      },
    },
    {
      blockId: b("body_copy"),
      slotValues: {
        text: "Dear {{first_name}},<br/><br/>We are pleased to introduce <strong>Virtual Accounts</strong> — a faster, simpler way to subscribe to the RMBN Money Market Fund. With Virtual Accounts, you can now make fund subscriptions directly and securely, with immediate posting to your account.",
      },
    },
    {
      blockId: b("detail_card"),
      slotValues: {
        title: "Your Virtual Account Details",
        rows: [
          { label: "Account Name", value: "{{account_name}}" },
          { label: "Account Number", value: "{{account_number}}" },
          { label: "Bank", value: "Stanbic IBTC Bank" },
        ],
      },
    },
    {
      blockId: b("benefit_list"),
      slotValues: {
        title: "Why Virtual Accounts?",
        items: [
          { heading: "1. Instant Access", body: "Subscribe to the fund anytime, without paperwork." },
          { heading: "2. Immediate Posting", body: "Your subscription reflects directly in your account." },
          { heading: "3. Real-Time Tracking", body: "Monitor all your subscriptions via the client portal." },
          { heading: "4. Secure Transactions", body: "Every transaction is protected by enhanced security." },
        ],
      },
    },
    {
      blockId: b("cta_band"),
      slotValues: {
        heading: "Get started today",
        body: "Your Virtual Account is ready to use. Simply initiate a transfer using the account details above.",
        buttonLabel: "Email Us to Get Started",
        buttonUrl: "mailto:assetmanagement@rmb.com.ng",
      },
    },
    {
      blockId: b("sign_off"),
      slotValues: {
        body: "Thank you for choosing RMB Nigeria Asset Management as your trusted investment partner.<br/><br/>Warm regards,<br/><strong>RMB Nigeria Asset Management Team</strong>",
      },
    },
    { blockId: b("social_footer"), slotValues: {} },
    { blockId: b("legal_disclaimer"), slotValues: {} },
    { blockId: b("unsubscribe_footer"), slotValues: {} },
  ];

  const generalUpdateComposition: CompositionBlock[] = [
    { blockId: b("header_band"), slotValues: {} },
    {
      blockId: b("eyebrow_headline"),
      slotValues: {
        eyebrow: "Client Update",
        heading: "A quick update for you",
        subcopy: "",
      },
    },
    {
      blockId: b("body_copy"),
      slotValues: {
        text: "Dear {{first_name}},<br/><br/>We wanted to keep you informed on the latest from RMB Nigeria Asset Management. [Write your update here.]",
      },
    },
    {
      blockId: b("sign_off"),
      slotValues: {
        body: "Kind regards,<br/><strong>RMB Nigeria Asset Management Team</strong>",
      },
    },
    { blockId: b("social_footer"), slotValues: {} },
    { blockId: b("legal_disclaimer"), slotValues: {} },
    { blockId: b("unsubscribe_footer"), slotValues: {} },
  ];

  const blockHtmlById = new Map(
    BLOCK_DEFINITIONS.map((def) => [blockIdByType.get(def.type)!, { htmlPartial: def.htmlPartial }])
  );

  const templatesToSeed: {
    name: string;
    category: TemplateCategory;
    stylePreset: StylePreset | null;
    composition: CompositionBlock[];
  }[] = [
    {
      name: "RMB Virtual Accounts Notification",
      category: "CLIENT_NOTICE",
      stylePreset: "MODERN",
      composition: virtualAccountsComposition,
    },
    {
      name: "General Client Update",
      category: "GENERAL",
      stylePreset: "SIMPLE_SOPHISTICATED",
      composition: generalUpdateComposition,
    },
  ];

  for (const t of templatesToSeed) {
    const compiledHtml = compileTemplate(t.composition, blockHtmlById, brandKit);
    const existing = await prisma.template.findFirst({
      where: { workspaceId: workspace.id, name: t.name },
    });
    if (existing) {
      await prisma.template.update({
        where: { id: existing.id },
        data: { composition: t.composition as any, compiledHtml },
      });
    } else {
      await prisma.template.create({
        data: {
          workspaceId: workspace.id,
          name: t.name,
          category: t.category,
          stylePreset: t.stylePreset,
          status: "PUBLISHED",
          source: "MANUAL",
          composition: t.composition as any,
          compiledHtml,
        },
      });
    }
  }

  // ── One user per role, so Phase 1's permission matrix is testable ──
  const usersToSeed: { name: string; email: string; role: Role; workspaceId: string | null }[] = [
    { name: "Cerebre Super Admin", email: "superadmin@cerebremedia.africa", role: "SUPER_ADMIN", workspaceId: null },
    { name: "Kalu Kalu Kingsley", email: "admin@rmb-demo.jara.africa", role: "ADMIN", workspaceId: workspace.id },
    { name: "Ada Editor", email: "editor@rmb-demo.jara.africa", role: "EDITOR", workspaceId: workspace.id },
    { name: "Sam Sender", email: "sender@rmb-demo.jara.africa", role: "SENDER", workspaceId: workspace.id },
    { name: "Vera Viewer", email: "viewer@rmb-demo.jara.africa", role: "VIEWER", workspaceId: workspace.id },
  ];

  for (const u of usersToSeed) {
    await prisma.user.upsert({
      where: { email: u.email },
      update: {},
      create: { ...u, passwordHash, status: "ACTIVE" },
    });
  }

  console.log("\n✅ Seed complete.\n");
  console.log("Workspace: RMB Nigeria Asset Management (Professional tier)");
  console.log(`Block library: ${BLOCK_DEFINITIONS.length} blocks`);
  console.log(`Template Bank: ${templatesToSeed.length} published templates\n`);
  console.log("Test accounts (all use the same password):");
  console.log(process.env.SEED_PASSWORD ? "  Password: the value of SEED_PASSWORD\n" : `  Password: ${DEV_PASSWORD}\n`);
  usersToSeed.forEach((u) => console.log(`  ${u.role.padEnd(12)} ${u.email}`));
  console.log("\nSign in at /login. SUPER_ADMIN lands on the Cerebre portal holding screen (Phase 9 builds it out).\n");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
