"use client";

/**
 * Renders a real, accurate preview — not a screenshot, not a mock.
 * The iframe holds the exact compiledHtml that would be sent, scaled
 * down to fit a card. Because it's the genuine markup, a template
 * always looks in the gallery exactly how it looks everywhere else —
 * there's no separate preview-generation step to fall out of sync.
 *
 * The scale factor is tuned for this grid's card width at its most
 * common breakpoint (~280px), not computed responsively — a
 * deliberate simplicity tradeoff. See DECISIONS.md.
 */
const EMAIL_WIDTH = 600;
const SCALE = 0.467; // 280 / 600
const THUMBNAIL_HEIGHT = 200;
const IFRAME_PEEK_HEIGHT = 760; // how much of the top of the email we render before cropping

export function TemplateThumbnail({ html }: { html: string }) {
  return (
    <div
      className="relative flex justify-center overflow-hidden bg-paper-100"
      style={{ height: THUMBNAIL_HEIGHT }}
    >
      <div
        style={{
          width: EMAIL_WIDTH,
          height: IFRAME_PEEK_HEIGHT,
          transform: `scale(${SCALE})`,
          transformOrigin: "top center",
        }}
      >
        <iframe
          srcDoc={html}
          title="Template preview"
          scrolling="no"
          tabIndex={-1}
          style={{
            width: EMAIL_WIDTH,
            height: IFRAME_PEEK_HEIGHT,
            border: "none",
            pointerEvents: "none",
          }}
        />
      </div>
      {/* Fade at the crop line signals "there's more below" rather than looking abruptly cut off */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-paper-100 to-transparent" />
    </div>
  );
}
