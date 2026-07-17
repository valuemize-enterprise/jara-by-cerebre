import type { TemplateCategory, StylePreset } from "@prisma/client";

export const CATEGORY_LABELS: Record<TemplateCategory, string> = {
  CLIENT_NOTICE: "Client Notice",
  NEWSLETTER: "Newsletter",
  PRODUCT_LAUNCH: "Product Launch",
  INTERNAL_MEMO: "Internal Memo",
  SEASONAL: "Seasonal",
  COMPLIANCE_NOTICE: "Compliance Notice",
  GENERAL: "General",
};

export const STYLE_PRESET_LABELS: Record<StylePreset, string> = {
  SIMPLE_SOPHISTICATED: "Simple & Sophisticated",
  MODERN: "Modern",
  LUXURIOUS: "Luxurious",
};

/** "account_number" → "Account Number" — for showing merge tags to
 * someone who has never heard the words "merge tag" or "snake_case." */
export function friendlyTagLabel(tag: string): string {
  return tag
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

/** Known slot keys across the seeded block library, given a nicer
 * label than a raw camelCase-to-words conversion would produce. */
const SLOT_KEY_LABELS: Record<string, string> = {
  imageUrl: "Image",
  altText: "Image Description",
  eyebrow: "Eyebrow Label",
  heading: "Heading",
  subcopy: "Subheading",
  text: "Body Text",
  title: "Title",
  body: "Body Text",
  buttonLabel: "Button Text",
  buttonUrl: "Button Link",
  label: "Label",
  value: "Value",
  rows: "Rows",
  items: "Items",
};

/** "buttonUrl" → "Button Link" if known, else "buttonUrl" → "Button Url" */
export function friendlySlotLabel(key: string): string {
  if (SLOT_KEY_LABELS[key]) return SLOT_KEY_LABELS[key];
  return key
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .split(/[\s_]+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

/** A template published or updated within this many days shows a "New" badge. */
export const NEW_BADGE_WINDOW_DAYS = 14;

export function isRecentlyPublished(updatedAt: Date): boolean {
  const msPerDay = 1000 * 60 * 60 * 24;
  const diffMs = Date.now() - updatedAt.getTime();
  if (diffMs < 0) return false;
  const daysAgo = diffMs / msPerDay;
  return daysAgo <= NEW_BADGE_WINDOW_DAYS;
}
