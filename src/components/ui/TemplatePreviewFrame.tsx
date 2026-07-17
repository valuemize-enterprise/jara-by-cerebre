"use client";

import { useRef, useState } from "react";

export function TemplatePreviewFrame({ html }: { html: string }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(600);

  return (
    <iframe
      ref={ref}
      srcDoc={html}
      title="Template preview"
      onLoad={() => {
        const doc = ref.current?.contentWindow?.document;
        if (doc) setHeight(doc.documentElement.scrollHeight + 24);
      }}
      style={{
        width: "100%",
        maxWidth: 640,
        height,
        border: "none",
        display: "block",
        margin: "0 auto",
      }}
    />
  );
}
