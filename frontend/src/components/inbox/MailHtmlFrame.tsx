import { useEffect, useRef, useState } from 'react';

interface MailHtmlFrameProps {
  html: string;
}

/**
 * Displays an e-mail's HTML in a sandboxed iframe. Fully isolates the
 * e-mail's styles and scripts from the app's styles. Links open in a new tab
 * (thanks to `<base target="_blank">`). The height is measured after load
 * through `contentDocument.body.scrollHeight` (allowed by
 * `allow-same-origin`).
 */
export function MailHtmlFrame({ html }: MailHtmlFrameProps) {
  const ref = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(200);

  // srcDoc: wrap the HTML with base styles (font, colour, max-width on
  // images to avoid overflow) and `<base target="_blank">`.
  const srcDoc = `<!doctype html>
<html><head><meta charset="utf-8"><base target="_blank">
<style>
  html, body { margin: 0; padding: 12px; background: #ffffff; color: #0f172a; font: 14px/1.5 Inter, system-ui, -apple-system, sans-serif; }
  body { overflow-wrap: anywhere; }
  img, video, iframe { max-width: 100%; height: auto; }
  a { color: rgb(37 99 235); }
  blockquote { border-left: 3px solid rgb(203 213 225); padding-left: 12px; margin: 12px 0; color: rgb(71 85 105); }
  table { max-width: 100% !important; }
</style></head><body>${html}</body></html>`;

  const measure = () => {
    const doc = ref.current?.contentDocument;
    if (doc?.body) {
      // +4 avoids a tiny inner scrollbar caused by rounding.
      setHeight(doc.body.scrollHeight + 4);
    }
  };

  useEffect(() => {
    // If images load after the initial onLoad, measure again.
    const doc = ref.current?.contentDocument;
    if (!doc) return;
    const imgs = Array.from(doc.images);
    const handlers = imgs.map((img) => {
      const cb = () => measure();
      img.addEventListener('load', cb);
      img.addEventListener('error', cb);
      return { img, cb };
    });
    return () => {
      for (const { img, cb } of handlers) {
        img.removeEventListener('load', cb);
        img.removeEventListener('error', cb);
      }
    };
  }, [html]);

  return (
    <iframe
      ref={ref}
      srcDoc={srcDoc}
      onLoad={measure}
      sandbox="allow-popups allow-popups-to-escape-sandbox allow-same-origin"
      title="Contenu du mail"
      className="block w-full border-0 bg-white"
      style={{ height: `${height}px` }}
    />
  );
}
