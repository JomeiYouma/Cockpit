import { useEffect, useMemo, useRef, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { Database, Copy, Check, ZoomIn, ZoomOut, RotateCcw, Download } from 'lucide-react';
import mermaid from 'mermaid';
import { useQuery } from '@tanstack/react-query';
import { adminDbApi, type DbSchema } from '@/api/adminDb';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { FullScreenLoading } from '@/components/ui/LoadingSkeleton';
import { useMe } from '@/hooks/useAuth';

mermaid.initialize({
  startOnLoad: false,
  theme: 'default',
  securityLevel: 'loose',
  er: { useMaxWidth: false },
});

function buildMermaid(schema: DbSchema): string {
  const lines: string[] = ['erDiagram'];
  for (const fk of schema.foreignKeys) {
    lines.push(`  ${fk.toTable} ||--o{ ${fk.fromTable} : "${fk.fromColumn}"`);
  }
  for (const t of schema.tables) {
    lines.push(`  ${t.name} {`);
    for (const c of t.columns) {
      // Mermaid n'aime pas certains types ; on simplifie
      const type = c.type.replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_]/g, '');
      const marks: string[] = [];
      if (c.isPk) marks.push('PK');
      if (c.isFk) marks.push('FK');
      const suffix = marks.length ? ` ${marks.join(',')}` : '';
      lines.push(`    ${type} ${c.name}${suffix}`);
    }
    lines.push('  }');
  }
  return lines.join('\n');
}

export function AdminDbPage() {
  const { data: meData, isLoading: meLoading } = useMe();
  const schemaQuery = useQuery({
    queryKey: ['admin', 'db', 'schema'],
    queryFn: adminDbApi.getSchema,
    staleTime: 5 * 60 * 1000,
  });

  const mermaidCode = useMemo(
    () => (schemaQuery.data ? buildMermaid(schemaQuery.data) : ''),
    [schemaQuery.data],
  );

  const [svg, setSvg] = useState<string>('');
  const [renderError, setRenderError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [exporting, setExporting] = useState(false);
  const diagramRef = useRef<HTMLDivElement>(null);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const panStart = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);

  const handleMouseDown = (e: React.MouseEvent) => {
    // Bouton gauche uniquement, et pas sur un lien
    if (e.button !== 0) return;
    setIsPanning(true);
    panStart.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
    e.preventDefault();
  };

  useEffect(() => {
    if (!isPanning) return;
    const onMove = (e: MouseEvent) => {
      if (!panStart.current) return;
      const dx = e.clientX - panStart.current.x;
      const dy = e.clientY - panStart.current.y;
      setPan({ x: panStart.current.panX + dx, y: panStart.current.panY + dy });
    };
    const onUp = () => {
      setIsPanning(false);
      panStart.current = null;
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [isPanning]);

  // React `onWheel` est passif → preventDefault ne marche pas. On attache un
  // listener natif non-passif pour bloquer le scroll de la page.
  useEffect(() => {
    const el = diagramRef.current;
    if (!el) return;
    const handler = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const cx = e.clientX - rect.left;
      const cy = e.clientY - rect.top;
      const factor = e.deltaY > 0 ? 0.9 : 1.1;
      setZoom((prev) => {
        const next = Math.max(0.2, Math.min(4, prev * factor));
        const ratio = next / prev;
        setPan((p) => ({ x: cx - (cx - p.x) * ratio, y: cy - (cy - p.y) * ratio }));
        return next;
      });
    };
    el.addEventListener('wheel', handler, { passive: false });
    return () => el.removeEventListener('wheel', handler);
  }, [svg]);

  const resetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const res = await fetch('/api/admin/db/export', { credentials: 'include' });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.error?.message ?? `HTTP ${res.status}`);
      }
      const blob = await res.blob();
      const disposition = res.headers.get('content-disposition') ?? '';
      const m = disposition.match(/filename="([^"]+)"/);
      const filename = m?.[1] ?? `crm_a21_backup_${Date.now()}.sql`;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (err) {
      // Toast import disponible dans le projet
      const { toast } = await import('@/lib/toast');
      toast.error('Export impossible', err instanceof Error ? err.message : 'Erreur');
    } finally {
      setExporting(false);
    }
  };

  useEffect(() => {
    if (!mermaidCode) return;
    let cancelled = false;
    setRenderError(null);
    mermaid
      .render(`er-${Date.now()}`, mermaidCode)
      .then((result) => {
        if (!cancelled) setSvg(result.svg);
      })
      .catch((err) => {
        if (!cancelled) {
          setRenderError(err instanceof Error ? err.message : 'Erreur rendu');
          setSvg('');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [mermaidCode]);

  if (meLoading) return <FullScreenLoading />;
  if (meData?.user?.role !== 'admin') return <Navigate to="/" replace />;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(mermaidCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* ignore */
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-ink-900">Modèle de base de données</h1>
          <p className="text-sm text-ink-500">
            Diagramme entité-relation des tables et de leurs clés étrangères. Généré dynamiquement
            depuis <code className="font-mono">information_schema</code>.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            size="sm"
            leftIcon={<Download className="h-4 w-4" />}
            onClick={handleExport}
            loading={exporting}
          >
            Exporter
          </Button>
          <Button
            size="sm"
            variant="secondary"
            leftIcon={<ZoomOut className="h-4 w-4" />}
            onClick={() => setZoom((z) => Math.max(0.2, z - 0.15))}
          >
            -
          </Button>
          <Button
            size="sm"
            variant="secondary"
            leftIcon={<ZoomIn className="h-4 w-4" />}
            onClick={() => setZoom((z) => Math.min(4, z + 0.15))}
          >
            +
          </Button>
          <Button
            size="sm"
            variant="ghost"
            leftIcon={<RotateCcw className="h-4 w-4" />}
            onClick={resetView}
          >
            Reset
          </Button>
        </div>
      </div>

      <Card className="border-ink-200 bg-ink-50/50">
        <div className="flex items-start gap-3">
          <Database className="mt-0.5 h-5 w-5 text-ink-500" />
          <div className="text-sm text-ink-700">
            <strong>Tables :</strong> {schemaQuery.data?.tables.length ?? '—'} ·{' '}
            <strong>Relations FK :</strong> {schemaQuery.data?.foreignKeys.length ?? '—'} ·{' '}
            Pour des requêtes ad-hoc, Adminer reste disponible sur{' '}
            <a
              href="http://localhost:8080"
              target="_blank"
              rel="noreferrer"
              className="font-medium text-brand-700 hover:underline"
            >
              localhost:8080
            </a>
            .
          </div>
        </div>
      </Card>

      <Card className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-ink-900">Diagramme</h2>
          <Button
            size="sm"
            variant="secondary"
            leftIcon={copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            onClick={handleCopy}
          >
            {copied ? 'Copié !' : 'Copier Mermaid'}
          </Button>
        </div>

        {schemaQuery.isLoading ? (
          <div className="p-8 text-center text-sm text-ink-500">Introspection en cours…</div>
        ) : renderError ? (
          <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            <strong>Erreur de rendu :</strong> {renderError}
          </div>
        ) : (
          <div
            ref={diagramRef}
            className="relative h-[70vh] overflow-hidden rounded-md border border-ink-200 bg-white"
            onMouseDown={handleMouseDown}
            style={{ cursor: isPanning ? 'grabbing' : 'grab', userSelect: 'none' }}
          >
            <div
              style={{
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                transformOrigin: 'top left',
                display: 'inline-block',
                pointerEvents: 'none',
                padding: '1rem',
              }}
              dangerouslySetInnerHTML={{ __html: svg }}
            />
            <div className="pointer-events-none absolute bottom-2 right-3 rounded bg-ink-900/70 px-2 py-1 text-[10px] text-white">
              Drag pour panner · Molette pour zoomer · {Math.round(zoom * 100)}%
            </div>
          </div>
        )}
      </Card>

      <details className="rounded-md border border-ink-200 bg-surface">
        <summary className="cursor-pointer px-3 py-2 text-sm font-medium text-ink-700 hover:bg-ink-50">
          Voir le code Mermaid
        </summary>
        <pre className="overflow-x-auto border-t border-ink-200 bg-ink-50 p-3 text-xs text-ink-700">
          {mermaidCode}
        </pre>
      </details>
    </div>
  );
}
