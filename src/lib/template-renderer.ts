/**
 * Template renderer
 * ─────────────────────────────────────────────────────────────
 * The single place that turns a Template's `composition` (an
 * ordered list of block references + slot values) into real,
 * Outlook-safe HTML. This is what makes the AI generator (Phase 5)
 * and the Design Studio (Phase 4) safe by construction: neither one
 * ever emits raw HTML. They emit a composition. This file is the
 * only thing that knows how to turn that into markup, and every
 * block's `htmlPartial` is itself hand-verified Outlook-safe table
 * markup (see reference-templates/) — so nothing downstream of this
 * function can produce a layout that scatters.
 *
 * Placeholder conventions inside a block's htmlPartial:
 *
 *   {{brand.KEY}}        — resolved from the workspace's BrandKit
 *                           at compile time. Never escaped — brand
 *                           fields (colours, the legal disclaimer,
 *                           logo URLs) are trusted Admin-entered
 *                           config, and some of them are meant to
 *                           contain real markup (the disclaimer has
 *                           a <a> tag in it).
 *
 *   {{slot.KEY}}          — resolved from the block's slotValues at
 *                           compile time, HTML-escaped. Use this for
 *                           any short plain-text field: headings,
 *                           labels, button text.
 *
 *   {{{slot.KEY}}}        — same as above, NOT escaped. Use only for
 *                           fields that deliberately hold simple
 *                           pre-formatted HTML (paragraph breaks via
 *                           <br>, the odd <strong>) — body copy and
 *                           sign-off text. Triple braces are a
 *                           deliberate, visible signal that this
 *                           field skips escaping; don't add new raw
 *                           slots without a real reason.
 *
 *   {{#each slot.KEY}}...{{this.FIELD}}...{{/each}}
 *                          — expands an array-typed slot (e.g.
 *                           DetailCard's rows, BenefitList's items)
 *                           into repeated markup, one iteration per
 *                           array item. `{{this.FIELD}}` is always
 *                           HTML-escaped.
 *
 *   {{first_name}}, {{account_number}}, etc. (no brand./slot. prefix)
 *                          — contact merge tags. Deliberately left
 *                           untouched here — they resolve per
 *                           recipient at send time (Phase 6), not at
 *                           template-compile time, because the same
 *                           compiled template serves every recipient
 *                           in a campaign.
 */

export type SlotValues = Record<string, unknown>;

export interface CompositionBlock {
  blockId: string;
  slotValues: SlotValues;
}

export interface BrandKitLike {
  brandName: string;
  logoLightUrl: string | null;
  logoDarkUrl: string | null;
  colorPrimary: string;
  colorAccent: string;
  colorDark: string;
  colorLight: string;
  colorMuted: string;
  fontStack: string;
  footerAddress: string | null;
  legalDisclaimer: string;
  socialLinks: unknown; // JSON — shape: { linkedin?, youtube?, instagram?, x?, facebook?, website? }
}

function escapeHtml(value: unknown): string {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Flattens a BrandKit row into the flat `{{brand.KEY}}` token map every block draws from. */
export function buildBrandTokens(brand: BrandKitLike): Record<string, string> {
  const social = (brand.socialLinks ?? {}) as Record<string, string | undefined>;
  return {
    brandName: brand.brandName,
    logoLightUrl: brand.logoLightUrl ?? "",
    logoDarkUrl: brand.logoDarkUrl ?? "",
    primary: brand.colorPrimary,
    accent: brand.colorAccent,
    dark: brand.colorDark,
    light: brand.colorLight,
    muted: brand.colorMuted,
    fontStack: brand.fontStack,
    footerAddress: brand.footerAddress ?? "",
    legalDisclaimer: brand.legalDisclaimer,
    social_linkedin: social.linkedin ?? "#",
    social_youtube: social.youtube ?? "#",
    social_instagram: social.instagram ?? "#",
    social_x: social.x ?? "#",
    social_facebook: social.facebook ?? "#",
    social_website: social.website ?? "#",
  };
}

const EACH_RE = /\{\{#each slot\.(\w+)\}\}([\s\S]*?)\{\{\/each\}\}/g;
// IMPORTANT: RAW_SLOT_RE must be applied BEFORE ESCAPED_SLOT_RE —
// triple-brace {{{slot.X}}} must not be consumed by the double-brace
// pattern. The regexes are non-overlapping by design ({3 vs {2),
// but the order matters if this file is ever refactored.
const RAW_SLOT_RE = /\{\{\{slot\.(\w+)\}\}\}/g;
const ESCAPED_SLOT_RE = /\{\{slot\.(\w+)\}\}/g;
const BRAND_RE = /\{\{brand\.(\w+)\}\}/g;

/** Renders a single block's htmlPartial against its slot values and the workspace's brand tokens. */
export function renderBlock(
  htmlPartial: string,
  slotValues: SlotValues,
  brandTokens: Record<string, string>
): string {
  let output = htmlPartial;

  // 1. Repeatable sections first — {{#each slot.rows}}...{{this.field}}...{{/each}}
  output = output.replace(EACH_RE, (_match, key: string, innerTpl: string) => {
    const arr = slotValues[key];
    if (!Array.isArray(arr)) return "";
    return arr
      .map((item) =>
        innerTpl.replace(/\{\{this\.(\w+)\}\}/g, (_m, field: string) => {
          const val = (item as Record<string, unknown>)?.[field];
          return val !== undefined ? escapeHtml(val) : "";
        })
      )
      .join("");
  });

  // 2. Raw (unescaped) scalar slots — {{{slot.body}}}
  output = output.replace(RAW_SLOT_RE, (_m, key: string) => {
    const val = slotValues[key];
    if (val === undefined || Array.isArray(val)) return "";
    return String(val);
  });

  // 3. Escaped scalar slots — {{slot.heading}}
  output = output.replace(ESCAPED_SLOT_RE, (_m, key: string) => {
    const val = slotValues[key];
    if (val === undefined || Array.isArray(val)) return "";
    return escapeHtml(val);
  });

  // 4. Brand tokens — never escaped, see file header for why
  output = output.replace(BRAND_RE, (_m, key: string) => brandTokens[key] ?? "");

  // 5. Contact merge tags ({{first_name}} etc.) are deliberately left
  //    untouched — they have no brand./slot. prefix, so none of the
  //    patterns above match them.

  return output;
}

/**
 * Compiles a full template: renders every block in order and wraps
 * the result in the standard Outlook-safe outer shell (the same
 * 600px table wrapper every template in reference-templates/ uses).
 */
export function compileTemplate(
  composition: CompositionBlock[],
  blockMap: Map<string, { htmlPartial: string }>,
  brand: BrandKitLike
): string {
  const brandTokens = buildBrandTokens(brand);

  const bodyRows = composition
    .map(({ blockId, slotValues }) => {
      const block = blockMap.get(blockId);
      if (!block) return "";
      return renderBlock(block.htmlPartial, slotValues, brandTokens);
    })
    .join("\n");

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${escapeHtml(brand.brandName)}</title>
</head>
<body style="margin:0;padding:0;background-color:#F4F4F4;">
<table width="100%" border="0" cellspacing="0" cellpadding="0" bgcolor="#F4F4F4">
  <tbody>
    <tr>
      <td>
        <table width="600" border="0" align="center" cellpadding="0" cellspacing="0" bgcolor="#ffffff">
          <tbody>
${bodyRows}
          </tbody>
        </table>
      </td>
    </tr>
  </tbody>
</table>
</body>
</html>`;
}

/**
 * Scans a compiled template for contact merge tags — anything
 * `{{like_this}}` with no brand./slot. prefix and no #each/this
 * syntax. Used by the Template Bank preview to show a non-technical
 * user exactly what a template expects before they try to send it.
 */
export function extractMergeTags(compiledHtml: string): string[] {
  const found = new Set<string>();
  const re = /\{\{([a-zA-Z_][a-zA-Z0-9_]*)\}\}/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(compiledHtml)) !== null) {
    found.add(match[1]);
  }
  return Array.from(found).sort();
}
