import { useCallback, useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  History as HistoryIcon,
  Info,
  Link2,
  Pencil,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { AppShell } from '../components/AppShell.tsx';
import { PdfPreviewModal } from '../components/PdfPreviewModal.tsx';
import {
  AlertBanner,
  Button,
  ConfirmModal,
  EmptyState,
  INPUT_CLASS,
  SectionCard,
  SelectInput,
  TextInput,
} from '../components/ui/Primitives.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { apiRequest, downloadProtectedFile } from '../lib/api.ts';
import { useRouter } from '../lib/router.tsx';
import type { PaginationMeta, PdfGeneration } from '../types.ts';

const PAGE_SIZE = 15;

export function HistoryPage() {
  const { notify } = useToast();
  const { navigate } = useRouter();

  const [generations, setGenerations] = useState<PdfGeneration[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: PAGE_SIZE,
    total: 0,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'completed' | 'failed'>('all');
  const [availabilityFilter, setAvailabilityFilter] = useState<'all' | 'active' | 'expired'>('all');
  const [page, setPage] = useState(1);

  const [previewDoc, setPreviewDoc] = useState<PdfGeneration | null>(null);
  const [renameDoc, setRenameDoc] = useState<PdfGeneration | null>(null);
  const [renameTitle, setRenameTitle] = useState('');
  const [renaming, setRenaming] = useState(false);

  const [detailDoc, setDetailDoc] = useState<PdfGeneration | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const [docToDelete, setDocToDelete] = useState<PdfGeneration | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(PAGE_SIZE),
      });
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (availabilityFilter !== 'all') params.set('availability', availabilityFilter);
      if (debouncedQuery) params.set('q', debouncedQuery);

      const res = await apiRequest<{
        generations: PdfGeneration[];
        pagination?: PaginationMeta;
      }>(`/api/v1/pdfs?${params.toString()}`);

      setGenerations(res.generations);
      setPagination(
        res.pagination ?? {
          page,
          limit: PAGE_SIZE,
          total: res.generations.length,
          totalPages: 1,
        }
      );
    } catch (err) {
      notify(
        'Impossible de charger l’historique',
        'error',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, availabilityFilter, debouncedQuery, notify]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleDownload = async (gen: PdfGeneration) => {
    try {
      await downloadProtectedFile(`/api/v1/pdfs/${gen.id}/download`, gen.fileName);
    } catch (err) {
      notify('Téléchargement impossible', 'error', err instanceof Error ? err.message : undefined);
    }
  };

  const handleShare = async (gen: PdfGeneration) => {
    try {
      const res = await apiRequest<{ temporaryShareUrl: string }>(`/api/v1/pdfs/${gen.id}/share`, {
        method: 'POST',
      });
      await navigator.clipboard.writeText(`${window.location.origin}${res.temporaryShareUrl}`);
      notify('Lien temporaire copié', 'success', 'Valide pendant 15 minutes.');
    } catch (err) {
      notify('Partage impossible', 'error', err instanceof Error ? err.message : undefined);
    }
  };

  const openRenameModal = (gen: PdfGeneration) => {
    setRenameDoc(gen);
    setRenameTitle(gen.title);
  };

  const submitRename = async () => {
    if (!renameDoc) return;
    const clean = renameTitle.trim();
    if (!clean) {
      notify('Titre requis', 'error');
      return;
    }
    setRenaming(true);
    try {
      const res = await apiRequest<{ generation: PdfGeneration }>(
        `/api/v1/pdfs/${renameDoc.id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ title: clean }),
        }
      );
      setGenerations((prev) =>
        prev.map((item) => (item.id === res.generation.id ? res.generation : item))
      );
      setRenameDoc(null);
      notify('Document renommé', 'success', res.generation.fileName);
    } catch (err) {
      notify('Renommage impossible', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setRenaming(false);
    }
  };

  const openDetailModal = async (gen: PdfGeneration) => {
    setDetailDoc(gen);
    setLoadingDetail(true);
    try {
      const res = await apiRequest<{ generation: PdfGeneration }>(`/api/v1/pdfs/${gen.id}`);
      setDetailDoc(res.generation);
    } catch {
      // Keep summary record already in modal
    } finally {
      setLoadingDetail(false);
    }
  };

  const confirmDelete = async () => {
    if (!docToDelete) return;
    setDeleting(true);
    try {
      await apiRequest(`/api/v1/pdfs/${docToDelete.id}`, { method: 'DELETE' });
      notify('Document supprimé', 'success');
      setDocToDelete(null);
      await loadHistory();
    } catch (err) {
      notify('Suppression impossible', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AppShell breadcrumb="Historique des générations">
      <div className="space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              strokeWidth={1.75}
            />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Rechercher par titre ou fichier..."
              aria-label="Rechercher dans l'historique"
              className={`${INPUT_CLASS} pl-9`}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-0.5 p-0.5 bg-slate-100 border border-slate-200 rounded-lg">
              {(
                [
                  ['all', 'Tous'],
                  ['completed', 'Réussis'],
                  ['failed', 'Échoués'],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => {
                    setStatusFilter(val);
                    setPage(1);
                  }}
                  className={`h-7 px-2.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    statusFilter === val
                      ? 'bg-white text-slate-900 border border-slate-200/80'
                      : 'text-slate-600 hover:text-slate-900 border border-transparent'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="w-36">
              <SelectInput
                aria-label="Disponibilité"
                value={availabilityFilter}
                onChange={(e) => {
                  setAvailabilityFilter(e.target.value as 'all' | 'active' | 'expired');
                  setPage(1);
                }}
              >
                <option value="all">Tout état fichier</option>
                <option value="active">Disponibles</option>
                <option value="expired">Expirés</option>
              </SelectInput>
            </div>
          </div>
        </div>

        <SectionCard noPadding>
          {loading ? (
            <div className="p-4 space-y-2.5">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-9 bg-slate-100 rounded-lg animate-pulse" />
              ))}
            </div>
          ) : generations.length === 0 ? (
            <EmptyState
              icon={<HistoryIcon className="w-4 h-4" strokeWidth={1.75} />}
              title="Aucun document dans cet historique"
              description="Les PDF générés depuis l’interface ou l’API REST apparaîtront ici avec leur statut et leur aperçu."
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-medium text-slate-500">
                      <th className="py-2.5 px-4 font-medium">Document</th>
                      <th className="py-2.5 px-4 font-medium">Statut</th>
                      <th className="py-2.5 px-4 font-medium">Source</th>
                      <th className="py-2.5 px-4 font-medium text-right">Taille</th>
                      <th className="py-2.5 px-4 font-medium text-right">Durée</th>
                      <th className="py-2.5 px-4 font-medium">Date</th>
                      <th className="py-2.5 px-4 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {generations.map((gen) => {
                      const canReadFile = gen.status === 'completed' && !gen.isExpired;
                      return (
                        <tr key={gen.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-2.5 px-4">
                            <p className="text-sm font-medium text-slate-900 truncate max-w-[230px]">
                              {gen.title}
                            </p>
                            <p className="text-[11px] font-mono text-slate-500 truncate max-w-[230px]">
                              {gen.fileName}
                            </p>
                          </td>
                          <td className="py-2.5 px-4 whitespace-nowrap">
                            {gen.status === 'failed' ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-red-50 text-red-700 border border-red-200">
                                Échec
                              </span>
                            ) : gen.isExpired ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 text-slate-600 border border-slate-200">
                                Expiré
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                                Disponible
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-4 text-slate-600 whitespace-nowrap">
                            {gen.sourceType === 'template'
                              ? 'Modèle'
                              : gen.sourceType === 'url'
                                ? 'URL'
                                : 'HTML'}{' '}
                            ·{' '}
                            <span className="font-mono text-slate-700">{gen.engine}</span>
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap">
                            {gen.status === 'failed'
                              ? '—'
                              : `${(gen.fileSizeBytes / 1024).toFixed(1)} Ko`}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap">
                            {gen.durationMs} ms
                          </td>
                          <td className="py-2.5 px-4 text-slate-600 tabular-nums whitespace-nowrap">
                            {new Date(gen.createdAt).toLocaleString('fr-FR')}
                          </td>
                          <td className="py-2.5 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-0.5">
                              {canReadFile && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => setPreviewDoc(gen)}
                                    title="Aperçu intégré"
                                    aria-label={`Prévisualiser ${gen.title}`}
                                    className="p-1.5 text-slate-600 hover:text-blue-600 hover:bg-blue-50 rounded-md transition-colors"
                                  >
                                    <Eye className="w-4 h-4" strokeWidth={1.75} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDownload(gen)}
                                    title="Télécharger"
                                    aria-label={`Télécharger ${gen.title}`}
                                    className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-md transition-colors"
                                  >
                                    <Download className="w-4 h-4" strokeWidth={1.75} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleShare(gen)}
                                    title="Copier un lien temporaire"
                                    aria-label={`Partager ${gen.title}`}
                                    className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
                                  >
                                    <Link2 className="w-4 h-4" strokeWidth={1.75} />
                                  </button>
                                </>
                              )}
                              <button
                                type="button"
                                onClick={() => openRenameModal(gen)}
                                title="Renommer"
                                aria-label={`Renommer ${gen.title}`}
                                className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
                              >
                                <Pencil className="w-4 h-4" strokeWidth={1.75} />
                              </button>
                              <button
                                type="button"
                                onClick={() => openDetailModal(gen)}
                                title="Détails et réutilisation"
                                aria-label={`Détails de ${gen.title}`}
                                className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
                              >
                                <Info className="w-4 h-4" strokeWidth={1.75} />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDocToDelete(gen)}
                                title="Supprimer"
                                aria-label={`Supprimer ${gen.title}`}
                                className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                              >
                                <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {pagination.totalPages > 1 || pagination.total > 0 ? (
                <div className="px-4 py-3 border-t border-slate-200 bg-slate-50/50 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
                  <span className="tabular-nums">
                    {pagination.total} document(s) · Page {pagination.page} sur{' '}
                    {pagination.totalPages}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={pagination.page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      <ChevronLeft className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>Précédent</span>
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={pagination.page >= pagination.totalPages}
                      onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                    >
                      <span>Suivant</span>
                      <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.75} />
                    </Button>
                  </div>
                </div>
              ) : null}
            </>
          )}
        </SectionCard>
      </div>

      {/* Modale d'aperçu PDF intégré */}
      <PdfPreviewModal
        document={previewDoc}
        onClose={() => setPreviewDoc(null)}
        onRenamed={(updated) => {
          setPreviewDoc(updated);
          setGenerations((prev) =>
            prev.map((item) => (item.id === updated.id ? updated : item))
          );
        }}
      />

      {/* Modale de renommage */}
      {renameDoc && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/35"
          role="dialog"
          aria-modal="true"
          aria-labelledby="rename-modal-title"
          onClick={() => {
            if (!renaming) setRenameDoc(null);
          }}
        >
          <div
            className="w-full max-w-md bg-white border border-slate-200 rounded-[10px] p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 id="rename-modal-title" className="font-display text-sm font-semibold text-slate-900">
                Renommer le document
              </h3>
              <button
                type="button"
                disabled={renaming}
                onClick={() => setRenameDoc(null)}
                aria-label="Fermer"
                className="p-1 text-slate-400 hover:text-slate-700 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label htmlFor="rename-input" className="block text-xs font-medium text-slate-700 mb-1.5">
                Nouveau titre
              </label>
              <TextInput
                id="rename-input"
                value={renameTitle}
                onChange={(e) => setRenameTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') submitRename();
                }}
                autoFocus
              />
              <p className="text-[11px] text-slate-500 mt-1.5">
                Le nom de fichier <code className="font-mono">.pdf</code> sera automatiquement mis à jour.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <Button variant="secondary" size="sm" disabled={renaming} onClick={() => setRenameDoc(null)}>
                Annuler
              </Button>
              <Button variant="primary" size="sm" disabled={renaming} onClick={submitRename}>
                {renaming ? 'Enregistrement...' : 'Enregistrer'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Modale de détail & diagnostic */}
      {detailDoc && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/35"
          role="dialog"
          aria-modal="true"
          aria-labelledby="detail-modal-title"
          onClick={() => setDetailDoc(null)}
        >
          <div
            className="w-full max-w-lg bg-white border border-slate-200 rounded-[10px] p-5 space-y-4 max-h-[85vh] overflow-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3
                  id="detail-modal-title"
                  className="font-display text-sm font-semibold text-slate-900 truncate"
                >
                  {detailDoc.title}
                </h3>
                <p className="text-[11px] font-mono text-slate-500 truncate mt-0.5">
                  {detailDoc.fileName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailDoc(null)}
                aria-label="Fermer"
                className="p-1 text-slate-400 hover:text-slate-700 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {detailDoc.status === 'failed' && detailDoc.errorMessage && (
              <AlertBanner variant="error" title="Motif de l’échec">
                {detailDoc.errorMessage}
              </AlertBanner>
            )}

            <dl className="grid grid-cols-2 gap-3 text-xs border border-slate-200 rounded-lg p-3.5 bg-slate-50/60">
              <div>
                <dt className="text-slate-500">Format & orientation</dt>
                <dd className="font-medium text-slate-900 mt-0.5">
                  {detailDoc.pageFormat || 'A4'} ·{' '}
                  {detailDoc.orientation === 'landscape' ? 'Paysage' : 'Portrait'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Moteur & durée</dt>
                <dd className="font-mono text-slate-900 mt-0.5">
                  {detailDoc.engine} · {detailDoc.durationMs} ms
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Pages / Taille</dt>
                <dd className="font-mono text-slate-900 mt-0.5">
                  {detailDoc.pageCount} p. · {(detailDoc.fileSizeBytes / 1024).toFixed(1)} Ko
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Expiration</dt>
                <dd className="font-mono text-slate-900 mt-0.5">
                  {new Date(detailDoc.expiresAt).toLocaleString('fr-FR')}
                </dd>
              </div>
            </dl>

            <div>
              <p className="text-xs font-medium text-slate-700 mb-1.5">Données JSON associées</p>
              {loadingDetail ? (
                <div className="h-20 bg-slate-100 rounded-lg animate-pulse" />
              ) : (
                <pre className="bg-slate-950 text-slate-100 p-3 rounded-lg font-mono text-xs overflow-x-auto max-h-48">
                  {JSON.stringify(detailDoc.inputData ?? {}, null, 2)}
                </pre>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <Button variant="secondary" size="sm" onClick={() => setDetailDoc(null)}>
                Fermer
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  const id = detailDoc.id;
                  setDetailDoc(null);
                  navigate(`/generate?generationId=${id}`);
                }}
              >
                <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Réutiliser dans le générateur</span>
              </Button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(docToDelete)}
        title="Supprimer ce document ?"
        description={`Le fichier « ${docToDelete?.fileName ?? ''} » sera supprimé de votre historique. Cette action est irréversible.`}
        confirmLabel="Supprimer"
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDocToDelete(null)}
      />
    </AppShell>
  );
}
