import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, FileText, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { Modal } from '@/components/ui/Modal';
import { FormField } from '@/components/ui/FormField';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { Pagination } from '@/components/ui/Pagination';
import { Badge } from '@/components/ui/Badge';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { documentsApi, type Document } from '@/api/documents';
import { useOrganisationsForSelect } from '@/hooks/useOrganisations';
import { useProjetsForSelect } from '@/hooks/useProjets';
import { toast } from '@/lib/toast';
import { formatDate } from '@/lib/format';

const PAGE_SIZE = 25;

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} Ko`;
  return `${(bytes / 1024 / 1024).toFixed(1)} Mo`;
}

export function DocumentsListPage() {
  const qc = useQueryClient();
  const [q, setQ] = useState('');
  const [categorie, setCategorie] = useState('');
  const [page, setPage] = useState(1);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Document | null>(null);

  const query = useQuery({
    queryKey: ['documents', { q, categorie, page }],
    queryFn: () =>
      documentsApi.list({
        q: q || undefined,
        categorie: categorie || undefined,
        page,
        pageSize: PAGE_SIZE,
      }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => documentsApi.remove(id),
    onSuccess: () => {
      toast.success('Document supprimé');
      qc.invalidateQueries({ queryKey: ['documents'] });
      setDeleteTarget(null);
    },
    onError: (err) => {
      toast.error('Suppression impossible', err instanceof Error ? err.message : 'Erreur');
    },
  });

  const columns: Column<Document>[] = [
    {
      key: 'nom',
      header: 'Document',
      cell: (d) => (
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 shrink-0 text-ink-400" />
            <span className="truncate font-medium text-ink-900">{d.nom}</span>
          </div>
          <div className="mt-0.5 truncate pl-6 text-xs text-ink-500">{d.nomFichier}</div>
        </div>
      ),
    },
    {
      key: 'categorie',
      header: 'Catégorie',
      width: '140px',
      cell: (d) =>
        d.categorie ? (
          <Badge tone="neutral">{d.categorie}</Badge>
        ) : (
          <span className="text-ink-400">—</span>
        ),
    },
    {
      key: 'taille',
      header: 'Taille',
      width: '90px',
      cell: (d) => <span className="text-ink-600">{formatSize(d.tailleOctets)}</span>,
    },
    {
      key: 'date',
      header: 'Ajouté le',
      width: '110px',
      cell: (d) => <span className="text-ink-600">{formatDate(d.dateCreation)}</span>,
    },
    {
      key: 'actions',
      header: '',
      width: '90px',
      cell: (d) => (
        <div className="flex items-center justify-end gap-1">
          <a
            href={documentsApi.downloadUrl(d.idDocument)}
            className="rounded p-1 text-ink-400 hover:bg-brand-50 hover:text-brand-600"
            aria-label="Télécharger"
            title="Télécharger"
          >
            <Download className="h-4 w-4" />
          </a>
          <button
            onClick={(e) => {
              e.stopPropagation();
              setDeleteTarget(d);
            }}
            className="rounded p-1 text-ink-400 hover:bg-red-50 hover:text-red-600"
            aria-label="Supprimer"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-ink-900">Documents</h1>
          <p className="text-sm text-ink-500">
            {query.data
              ? `${query.data.total} document${query.data.total > 1 ? 's' : ''}`
              : 'Chargement…'}
          </p>
        </div>
        <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setUploadOpen(true)}>
          Ajouter
        </Button>
      </div>

      <div className="card-base flex flex-wrap items-end gap-3 p-3">
        <div className="min-w-[220px] flex-1">
          <Input
            placeholder="Rechercher (nom, description, fichier)…"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <div className="min-w-[160px]">
          <Input
            placeholder="Filtrer par catégorie"
            value={categorie}
            onChange={(e) => {
              setCategorie(e.target.value);
              setPage(1);
            }}
          />
        </div>
      </div>

      <DataTable<Document>
        columns={columns}
        rows={query.data?.items}
        loading={query.isLoading}
        rowKey={(d) => d.idDocument}
        emptyState={
          <EmptyState
            icon={<FileText className="h-8 w-8" />}
            title="Aucun document"
            description="Stocke ici tes contrats, factures, CV, et autres fichiers importants."
            action={
              <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setUploadOpen(true)}>
                Ajouter un document
              </Button>
            }
          />
        }
      />

      {query.data && query.data.total > PAGE_SIZE ? (
        <Pagination
          page={query.data.page}
          pageSize={query.data.pageSize}
          total={query.data.total}
          onPageChange={setPage}
        />
      ) : null}

      <UploadModal open={uploadOpen} onClose={() => setUploadOpen(false)} />

      <ConfirmDialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.idDocument)}
        title="Supprimer ce document ?"
        description={
          deleteTarget
            ? `« ${deleteTarget.nom} » et son fichier seront définitivement supprimés.`
            : ''
        }
        confirmLabel="Supprimer"
        tone="danger"
        loading={deleteMutation.isPending}
      />
    </div>
  );
}

function UploadModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [nom, setNom] = useState('');
  const [description, setDescription] = useState('');
  const [categorie, setCategorie] = useState('');
  const [projetAssocie, setProjetAssocie] = useState('');
  const [organisationAssociee, setOrganisationAssociee] = useState('');

  const orgsQuery = useOrganisationsForSelect();
  const projetsQuery = useProjetsForSelect();

  const reset = () => {
    setFile(null);
    setNom('');
    setDescription('');
    setCategorie('');
    setProjetAssocie('');
    setOrganisationAssociee('');
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const uploadMutation = useMutation({
    mutationFn: () =>
      documentsApi.upload({
        fichier: file!,
        nom: nom.trim() || undefined,
        description: description.trim() || undefined,
        categorie: categorie.trim() || undefined,
        projetAssocie: projetAssocie ? Number(projetAssocie) : undefined,
        organisationAssociee: organisationAssociee
          ? Number(organisationAssociee)
          : undefined,
      }),
    onSuccess: () => {
      toast.success('Document ajouté');
      qc.invalidateQueries({ queryKey: ['documents'] });
      handleClose();
    },
    onError: (err) => {
      toast.error('Upload impossible', err instanceof Error ? err.message : 'Erreur');
    },
  });

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Ajouter un document"
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={handleClose} disabled={uploadMutation.isPending}>
            Annuler
          </Button>
          <Button
            onClick={() => uploadMutation.mutate()}
            disabled={!file}
            loading={uploadMutation.isPending}
          >
            Téléverser
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <FormField label="Fichier" required>
          <input
            type="file"
            onChange={(e) => {
              const f = e.target.files?.[0] ?? null;
              setFile(f);
              if (f && !nom) setNom(f.name.replace(/\.[^.]+$/, ''));
            }}
            className="block w-full text-sm text-ink-700 file:mr-3 file:rounded-md file:border-0 file:bg-brand-600 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-white hover:file:bg-brand-700"
          />
        </FormField>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Nom">
            <Input value={nom} onChange={(e) => setNom(e.target.value)} />
          </FormField>
          <FormField label="Catégorie" hint="Contrat, facture, CV…">
            <Input value={categorie} onChange={(e) => setCategorie(e.target.value)} />
          </FormField>
        </div>
        <FormField label="Description">
          <Textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </FormField>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Projet lié">
            <Select
              value={projetAssocie}
              onChange={(e) => setProjetAssocie(e.target.value)}
              disabled={projetsQuery.isLoading}
            >
              <option value="">— Aucun —</option>
              {projetsQuery.data?.items.map((p) => (
                <option key={p.idProjet} value={p.idProjet}>
                  {p.nomProjet}
                </option>
              ))}
            </Select>
          </FormField>
          <FormField label="Organisation liée">
            <Select
              value={organisationAssociee}
              onChange={(e) => setOrganisationAssociee(e.target.value)}
              disabled={orgsQuery.isLoading}
            >
              <option value="">— Aucune —</option>
              {orgsQuery.data?.items.map((o) => (
                <option key={o.idOrganisation} value={o.idOrganisation}>
                  {o.nomOrganisation}
                </option>
              ))}
            </Select>
          </FormField>
        </div>
      </div>
    </Modal>
  );
}
