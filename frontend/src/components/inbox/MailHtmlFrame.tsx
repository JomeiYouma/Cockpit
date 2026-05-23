import { useEffect, useRef, useState } from 'react';

interface MailHtmlFrameProps {
  html: string;
}

/**
 * Affiche le HTML d'un mail dans une iframe sandbox. Isole totalement les
 * styles et scripts du mail des styles de l'app. Les liens s'ouvrent dans un
 * nouvel onglet (grâce à `<base target="_blank">`). La hauteur est mesurée
 * après chargement via `contentDocument.body.scrollHeight` (autorisé par
 * `allow-same-origin`).
 */
export function MailHtmlFrame({ html }: MailHtmlFrameProps) {
  const ref = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(200);

  // srcDoc : on enrobe le HTML avec une base style (police, couleur, max-width
  // sur les images pour éviter les débordements) et `<base target="_blank">`.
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
      // +4 pour éviter une mini-barre de scroll interne due à un arrondi.
      setHeight(doc.body.scrollHeight + 4);
    }
  };

  useEffect(() => {
    // Si des images se chargent après le onLoad initial, on remesure.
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
