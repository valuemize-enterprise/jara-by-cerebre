import { convert } from "html-to-text";

/**
 * Every send needs a plain-text alternative alongside the HTML —
 * its absence is one of the more reliable spam signals a legitimate
 * sender can accidentally trip. This runs on the fully
 * merge-tag-resolved HTML (the exact thing being sent), not the
 * template's compiled-but-unresolved form.
 */
export function generatePlainTextAlternative(resolvedHtml: string): string {
  return convert(resolvedHtml, {
    wordwrap: 100,
    selectors: [
      { selector: "img", format: "skip" },
      { selector: "a", options: { hideLinkHrefIfSameAsText: true } },
    ],
  }).trim();
}
