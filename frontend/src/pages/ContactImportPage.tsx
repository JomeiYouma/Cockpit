import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Papa from 'papaparse';
import { ArrowLeft, Upload, AlertCircle, CheckCircle2, FileSpreadsheet } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Select } from '@/components/ui/Select';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { FullScreenLoading } from '@/components/ui/LoadingSkeleton';
import { useEntitySchema } from '@/hooks/useSchema';
import { useContactsList, useCreateContact, useUpdateContact } from '@/hooks/useContacts';
import { useOrganisationsForSelect } from '@/hooks/useOrganisations';
import { useUsersList } from '@/hooks/useUsers';
import { ApiError } from '@/api/client';
import { contactsApi } from '@/api/contacts';
import { toast } from '@/lib/toast';
import {
  autoMatch,
  buildCrmFields,
  buildPayload,
  prepareRows,
  type CrmField,
  type PreparedRow,
} from '@/lib/contactImport';

type Step = 'upload' | 'mapping' | 'preview' | 'executing' | 'done';

type DupAction = 'keep' | 'replace' | 'skip' | 'clone';

interface RunResult {
  created: number;
  updated: number;
  skipped: number;
  errors: { rowIndex: number; message: string }[];
}

export function ContactImportPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>('upload');
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<Record<string, string>[]>([]);
  const [mapping, setMapping] = useState<Record<string, string | null>>({});
  const [prepared, setPrepared] = useState<PreparedRow[]>([]);
  const [dupActions, setDupActions] = useState<Record<number, DupAction>>({});
  const [result, setResult] = useState<RunResult | null>(null);

  const schemaQuery = useEntitySchema('contacts');
  const orgsQuery = useOrganisationsForSelect();
  const usersQuery = useUsersList();
  // On précharge tous les contacts pour détecter les doublons (pageSize large)
  const existingQuery = useContactsList({ pageSize: 10_000, actif: 'all' });

  const crmFields: CrmField[] = useMemo(
    () => buildCrmFields(schemaQuery.data?.schema),
    [schemaQuery.data],
  );

  const handleFile = (file: File) => {
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (res) => {
        const fields = res.meta.fields ?? [];
        setHeaders(fields);
        setRows(res.data);
        // Auto-mapping
        const auto: Record<string, string | null> = {};
        for (const h of fields) auto[h] = autoMatch(h, crmFields);
        setMapping(auto);
        setStep('mapping');
      },
      error: (err) => {
        toast.error('Parsing CSV impossible', err.message);
      },
    });
  };

  const goToPreview = () => {
    if (!orgsQuery.data || !usersQuery.data || !existingQuery.data) {
      toast.error('Données pas encore chargées, réessaie dans une seconde');
      return;
    }
    const prep = prepareRows(rows, mapping, {
      organisations: orgsQuery.data.items,
      users: usersQuery.data.users,
      existingContacts: existingQuery.data.items,
      crmFields,
    });
    setPrepared(prep);
    // Init dup actions: tous sur "skip" par défaut
    const init: Record<number, DupAction> = {};
    for (const r of prep) {
      if (r.dupContact) init[r.rowIndex] = 'skip';
    }
    setDupActions(init);
    setStep('preview');
  };

  if (schemaQuery.isLoading || orgsQuery.isLoading || usersQuery.isLoading || existingQuery.isLoading) {
    return <FullScreenLoading />;
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div className="flex items-start justify-between">
        <div>
          <Link to="/contacts" className="inline-flex items-center gap-1 text-sm text-ink-500 hover:text-ink-700">
            <ArrowLeft className="h-4 w-4" />
            Retour aux contacts
          </Link>
          <h1 className="mt-2 text-2xl font-semibold text-ink-900">Importer des contacts</h1>
        </div>
        <StepIndicator step={step} />
      </div>

      {step === 'upload' && <UploadStep onFile={handleFile} />}

      {step === 'mapping' && (
        <MappingStep
          headers={headers}
          mapping={mapping}
          setMapping={setMapping}
          crmFields={crmFields}
          rowCount={rows.length}
          onBack={() => setStep('upload')}
          onNext={goToPreview}
        />
      )}

      {step === 'preview' && (
        <PreviewStep
          prepared={prepared}
          dupActions={dupActions}
          setDupActions={setDupActions}
          onBack={() => setStep('mapping')}
          onConfirm={() => setStep('executing')}
        />
      )}

      {step === 'executing' && (
        <ExecuteStep
          prepared={prepared}
          dupActions={dupActions}
          onDone={(r) => {
            setResult(r);
            setStep('done');
          }}
        />
      )}

      {step === 'done' && result && (
        <DoneStep result={result} onRestart={() => navigate('/contacts')} />
      )}
    </div>
  );
}

function StepIndicator({ step }: { step: Step }) {
  const steps: { key: Step; label: string }[] = [
    { key: 'upload', label: '1. Upload' },
    { key: 'mapping', label: '2. Mapping' },
    { key: 'preview', label: '3. Aperçu' },
    { key: 'executing', label: '4. Import' },
    { key: 'done', label: '5. Fini' },
  ];
  const idx = steps.findIndex((s) => s.key === step);
  return (
    <div className="hidden gap-1 text-xs md:flex">
      {steps.map((s, i) => (
        <span
          key={s.key}
          className={`rounded px-2 py-1 ${
            i === idx
              ? 'bg-brand-600 text-white font-medium'
              : i < idx
              ? 'bg-brand-100 text-brand-700'
              : 'bg-ink-100 text-ink-500'
          }`}
        >
          {s.label}
        </span>
      ))}
    </div>
  );
}

// ----- Step 1 : Upload -----

function UploadStep({ onFile }: { onFile: (file: File) => void }) {
  const [dragging, setDragging] = useState(false);

  return (
    <Card className="space-y-4">
      <div className="flex items-start gap-3 rounded-md border border-ink-200 bg-ink-50/50 p-3 text-sm text-ink-700">
        <FileSpreadsheet className="mt-0.5 h-5 w-5 text-ink-500" />
        <div>
          <strong>Format attendu</strong> : CSV avec une ligne d'en-tête. Séparateur `,` ou `;`.
          Si tu as une colonne <code>idContact</code>, les contacts existants seront mis à jour.
          Sinon ils sont créés (avec détection de doublon par email).
        </div>
      </div>

      <label
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const f = e.dataTransfer.files[0];
          if (f) onFile(f);
        }}
        className={`flex cursor-pointer flex-col items-center gap-2 rounded-md border-2 border-dashed p-12 text-center transition-colors ${
          dragging ? 'border-brand-500 bg-brand-50' : 'border-ink-300 hover:border-brand-400'
        }`}
      >
        <Upload className="h-8 w-8 text-ink-400" />
        <div className="text-sm font-medium text-ink-700">
          Glisse-dépose un fichier CSV ici, ou clique pour parcourir
        </div>
        <input
          type="file"
          accept=".csv,.tsv,.txt"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onFile(f);
          }}
        />
      </label>
    </Card>
  );
}

// ----- Step 2 : Mapping -----

function MappingStep({
  headers,
  mapping,
  setMapping,
  crmFields,
  rowCount,
  onBack,
  onNext,
}: {
  headers: string[];
  mapping: Record<string, string | null>;
  setMapping: (m: Record<string, string | null>) => void;
  crmFields: CrmField[];
  rowCount: number;
  onBack: () => void;
  onNext: () => void;
}) {
  return (
    <Card className="space-y-4">
      <div className="text-sm text-ink-700">
        <strong>{rowCount}</strong> ligne{rowCount > 1 ? 's' : ''} détectée
        {rowCount > 1 ? 's' : ''}. Vérifie le mapping ci-dessous.
      </div>

      <div className="divide-y divide-ink-100 rounded-md border border-ink-200">
        {headers.map((h) => (
          <div key={h} className="flex items-center gap-3 px-3 py-2">
            <div className="flex-1 truncate text-sm font-medium text-ink-700">{h}</div>
            <div className="text-ink-400">→</div>
            <div className="w-72">
              <Select
                value={mapping[h] ?? ''}
                onChange={(e) =>
                  setMapping({ ...mapping, [h]: e.target.value === '' ? null : e.target.value })
                }
              >
                <option value="">— Ignorer cette colonne —</option>
                <optgroup label="Champs natifs">
                  {crmFields
                    .filter((f) => f.source === 'native')
                    .map((f) => (
                      <option key={f.key} value={f.key}>
                        {f.label} ({f.key})
                      </option>
                    ))}
                </optgroup>
                <optgroup label="Champs personnalisés">
                  {crmFields
                    .filter((f) => f.source === 'custom')
                    .map((f) => (
                      <option key={f.key} value={f.key}>
                        {f.label} ({f.key})
                      </option>
                    ))}
                </optgroup>
              </Select>
            </div>
          </div>
        ))}
      </div>

      <div className="flex justify-between">
        <Button variant="secondary" onClick={onBack}>
          Précédent
        </Button>
        <Button onClick={onNext}>Aperçu</Button>
      </div>
    </Card>
  );
}

// ----- Step 3 : Preview -----

function PreviewStep({
  prepared,
  dupActions,
  setDupActions,
  onBack,
  onConfirm,
}: {
  prepared: PreparedRow[];
  dupActions: Record<number, DupAction>;
  setDupActions: (d: Record<number, DupAction>) => void;
  onBack: () => void;
  onConfirm: () => void;
}) {
  const createsClean = prepared.filter(
    (r) => r.operation === 'create' && !r.dupContact && r.errors.length === 0,
  );
  const updates = prepared.filter((r) => r.operation === 'update' && r.errors.length === 0);
  const dups = prepared.filter((r) => r.dupContact && r.errors.length === 0);
  const errors = prepared.filter((r) => r.errors.length > 0);

  const canLaunch = errors.length === 0;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard tone="success" count={createsClean.length} label="Créations" />
        <StatCard tone="info" count={updates.length} label="Mises à jour" />
        <StatCard tone="warning" count={dups.length} label="Doublons" />
        <StatCard tone="danger" count={errors.length} label="Erreurs" />
      </div>

      {errors.length > 0 && (
        <Card className="space-y-2 border-red-200 bg-red-50/30">
          <h3 className="text-sm font-semibold text-red-800">
            Erreurs de validation — corrige ton CSV et relance
          </h3>
          <ul className="max-h-64 space-y-1 overflow-y-auto text-xs text-red-700">
            {errors.map((r) => (
              <li key={r.rowIndex}>
                Ligne {r.rowIndex + 2} : {r.errors.join(' · ')}
              </li>
            ))}
          </ul>
        </Card>
      )}

      {dups.length > 0 && (
        <Card className="space-y-2 border-amber-200 bg-amber-50/30">
          <h3 className="text-sm font-semibold text-amber-800">
            {dups.length} doublon{dups.length > 1 ? 's' : ''} détecté{dups.length > 1 ? 's' : ''} (matching par email)
          </h3>
          <div className="space-y-2">
            {dups.map((r) => (
              <div key={r.rowIndex} className="rounded border border-amber-200 bg-white p-2 text-xs">
                <div className="font-medium text-ink-700">
                  Ligne {r.rowIndex + 2} · CSV : {r.rawValues['emailPrincipal'] ?? '(sans email)'} ·{' '}
                  Existant :{' '}
                  <Link to={`/contacts/${r.dupContact!.idContact}`} target="_blank" className="text-brand-700 hover:underline">
                    #{r.dupContact!.idContact} {r.dupContact!.nomComplet}
                  </Link>
                </div>
                <div className="mt-1 flex gap-3 text-ink-600">
                  {(['keep', 'replace', 'skip', 'clone'] as DupAction[]).map((opt) => (
                    <label key={opt} className="flex items-center gap-1">
                      <input
                        type="radio"
                        name={`dup-${r.rowIndex}`}
                        checked={dupActions[r.rowIndex] === opt}
                        onChange={() => setDupActions({ ...dupActions, [r.rowIndex]: opt })}
                      />
                      {DUP_LABEL[opt]}
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      <div className="flex justify-between">
        <Button variant="secondary" onClick={onBack}>
          Précédent
        </Button>
        <Button onClick={onConfirm} disabled={!canLaunch}>
          {canLaunch ? `Lancer l'import (${createsClean.length + updates.length + dups.length} ops)` : 'Corrige les erreurs'}
        </Button>
      </div>
    </div>
  );
}

const DUP_LABEL: Record<DupAction, string> = {
  keep: 'Garder existant (ignorer CSV)',
  replace: 'Remplacer existant (PATCH)',
  skip: 'Skip (ne rien faire)',
  clone: 'Créer en double (force)',
};

function StatCard({ count, label, tone }: { count: number; label: string; tone: 'success' | 'info' | 'warning' | 'danger' }) {
  const colors = {
    success: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    info: 'border-blue-200 bg-blue-50 text-blue-800',
    warning: 'border-amber-200 bg-amber-50 text-amber-800',
    danger: 'border-red-200 bg-red-50 text-red-800',
  }[tone];
  return (
    <div className={`rounded-md border p-3 ${colors}`}>
      <div className="text-2xl font-bold">{count}</div>
      <div className="text-xs">{label}</div>
    </div>
  );
}

// ----- Step 4 : Executing -----

function ExecuteStep({
  prepared,
  dupActions,
  onDone,
}: {
  prepared: PreparedRow[];
  dupActions: Record<number, DupAction>;
  onDone: (r: RunResult) => void;
}) {
  const createMutation = useCreateContact();
  const updateMutation = useUpdateContact();
  const [progress, setProgress] = useState(0);
  const [running, setRunning] = useState(true);
  const [errorDialog, setErrorDialog] = useState<{ rowIndex: number; message: string } | null>(null);

  // On filtre les ops à exécuter (skip dup=keep/skip + errors)
  const ops = useMemo(() => {
    return prepared.filter((r) => {
      if (r.errors.length > 0) return false;
      if (r.dupContact) {
        const act = dupActions[r.rowIndex];
        if (act === 'keep' || act === 'skip') return false;
      }
      return true;
    });
  }, [prepared, dupActions]);

  useEffect(() => {
    let cancelled = false;
    const result: RunResult = { created: 0, updated: 0, skipped: 0, errors: [] };
    // Pré-compte les skips (dup keep/skip)
    for (const r of prepared) {
      if (r.errors.length > 0) {
        result.errors.push({ rowIndex: r.rowIndex, message: r.errors.join(' · ') });
        continue;
      }
      if (r.dupContact && (dupActions[r.rowIndex] === 'keep' || dupActions[r.rowIndex] === 'skip')) {
        result.skipped++;
      }
    }

    (async () => {
      for (let i = 0; i < ops.length; i++) {
        if (cancelled) return;
        // Attendre que l'utilisateur ait répondu si erreurDialog est ouvert
        while (errorDialog && !cancelled) {
          await new Promise((r) => setTimeout(r, 100));
        }
        const r = ops[i]!;
        try {
          await runOne(r, dupActions[r.rowIndex]);
          if (r.operation === 'update' || (r.dupContact && dupActions[r.rowIndex] === 'replace')) {
            result.updated++;
          } else {
            result.created++;
          }
        } catch (err) {
          const message = err instanceof ApiError ? `${err.code}: ${err.message}` : (err as Error).message;
          // Pause : ouvrir dialog
          const decision = await askContinue(r.rowIndex, message, setErrorDialog);
          if (decision === 'cancel') {
            result.errors.push({ rowIndex: r.rowIndex, message });
            if (!cancelled) onDone(result);
            return;
          }
          result.errors.push({ rowIndex: r.rowIndex, message });
        }
        setProgress(i + 1);
      }
      if (!cancelled) {
        setRunning(false);
        onDone(result);
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function runOne(r: PreparedRow, dupAct?: DupAction): Promise<void> {
    const payload = buildPayload(r);
    if (r.operation === 'update' && r.targetId) {
      await updateMutation.mutateAsync({ id: r.targetId, patch: payload });
      return;
    }
    // create
    if (r.dupContact && dupAct === 'replace') {
      await updateMutation.mutateAsync({ id: r.dupContact.idContact, patch: payload });
      return;
    }
    if (r.dupContact && dupAct === 'clone') {
      await contactsApi.create(payload, true); // force=true bypass dedup
      return;
    }
    await createMutation.mutateAsync({ input: payload });
  }

  return (
    <Card className="space-y-4">
      <h2 className="text-base font-semibold text-ink-900">
        {running ? 'Import en cours…' : 'Terminé'}
      </h2>
      <div className="space-y-1">
        <div className="h-2 w-full overflow-hidden rounded-full bg-ink-200">
          <div
            className="h-full bg-brand-600 transition-all"
            style={{ width: `${ops.length ? (progress / ops.length) * 100 : 100}%` }}
          />
        </div>
        <div className="text-xs text-ink-500">
          {progress} / {ops.length} opérations
        </div>
      </div>

      {errorDialog && (
        <ConfirmDialog
          open
          onClose={() => {
            setErrorDialog(null);
            (window as unknown as { __importDecision?: 'cancel' }).__importDecision = 'cancel';
          }}
          onConfirm={() => {
            (window as unknown as { __importDecision?: 'continue' }).__importDecision = 'continue';
            setErrorDialog(null);
          }}
          title={`Erreur ligne ${errorDialog.rowIndex + 2}`}
          description={`${errorDialog.message}\n\nContinuer l'import ou annuler ?`}
          confirmLabel="Continuer"
          tone="danger"
        />
      )}
    </Card>
  );
}

function askContinue(
  rowIndex: number,
  message: string,
  setErrorDialog: (e: { rowIndex: number; message: string } | null) => void,
): Promise<'continue' | 'cancel'> {
  return new Promise((resolve) => {
    setErrorDialog({ rowIndex, message });
    const id = setInterval(() => {
      const d = (window as unknown as { __importDecision?: 'continue' | 'cancel' }).__importDecision;
      if (d) {
        delete (window as unknown as { __importDecision?: 'continue' | 'cancel' }).__importDecision;
        clearInterval(id);
        resolve(d);
      }
    }, 150);
  });
}

// ----- Step 5 : Done -----

function DoneStep({ result, onRestart }: { result: RunResult; onRestart: () => void }) {
  return (
    <Card className="space-y-4">
      <div className="flex items-center gap-2">
        {result.errors.length === 0 ? (
          <CheckCircle2 className="h-6 w-6 text-emerald-600" />
        ) : (
          <AlertCircle className="h-6 w-6 text-amber-600" />
        )}
        <h2 className="text-lg font-semibold text-ink-900">Import terminé</h2>
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard tone="success" count={result.created} label="Créés" />
        <StatCard tone="info" count={result.updated} label="Mis à jour" />
        <StatCard tone="warning" count={result.skipped} label="Skippés" />
        <StatCard tone="danger" count={result.errors.length} label="Erreurs" />
      </div>
      {result.errors.length > 0 && (
        <details className="rounded border border-ink-200 bg-ink-50 p-3 text-xs">
          <summary className="cursor-pointer font-medium text-ink-700">
            Voir les {result.errors.length} erreur{result.errors.length > 1 ? 's' : ''}
          </summary>
          <ul className="mt-2 space-y-1 text-ink-600">
            {result.errors.map((e, i) => (
              <li key={i}>Ligne {e.rowIndex + 2} : {e.message}</li>
            ))}
          </ul>
        </details>
      )}
      <div className="flex justify-end">
        <Button onClick={onRestart}>Retour à la liste</Button>
      </div>
    </Card>
  );
}

