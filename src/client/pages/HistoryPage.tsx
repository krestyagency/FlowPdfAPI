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
  const { navigate, search: routeSearch } = useRouter();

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
  const [statusFilter, setStatusFilter] = useState<'all' | 'completed' | 'failed'>(() => {
    const param = new URLSearchParams(routeSearch).get('status');
    return param === 'completed' || param === 'failed' ? param : 'all';
  });
  const [availabilityFilter, setAvailabilityFilter] = useState<'all' | 'active' | 'expired'>(() => {
    const param = new URLSearchParams(routeSearch).get('availability');
    return param === 'active' || param === 'expired' ? param : 'all';
  });
  const [page, setPage] = useState(1);

  useEffect(() => {
    const params = new URLSearchParams(routeSearch);
    const nextStatus = params.get('status');
    const nextAvailability = params.get('availability');
    if (nextStatus === 'all' || nextStatus === 'completed' || nextStatus === 'failed') {
      setStatusFilter(nextStatus);
    }
    if (
      nextAvailability === 'all' ||
      nextAvailability === 'active' ||
      nextAvailability === 'expired'
    ) {
      setAvailabilityFilter(nextAvailability);
    }
  }, [routeSearch]);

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
              className="w-4 h-4 text-[#6B888D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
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
            <div className="flex items-center gap-0.5 p-0.5 bg-[#E4EFEF] border border-[#DCE7E7] rounded-xl">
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
                  className={`h-7 px-2.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                    statusFilter === val
                      ? 'bg-white text-[#0B3137] border border-[#D4E2E2]'
                      : 'text-[#527075] hover:text-[#0B3137] border border-transparent'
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

        <SectionCard id="history-table" noPadding>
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
                    <tr className="border-b border-[#DCE7E7] bg-[#F5F9F9] text-[11px] font-medium text-[#527075]">
                      <th className="py-2.5 px-4 font-medium">Document</th>
                      <th className="py-2.5 px-4 font-medium">Statut</th>
                      <th className="py-2.5 px-4 font-medium">Source</th>
                      <th className="py-2.5 px-4 font-medium text-right">Taille</th>
                      <th className="py-2.5 px-4 font-medium text-right">Durée</th>
                      <th className="py-2.5 px-4 font-medium">Date</th>
                      <th className="py-2.5 px-4 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAF1F1] text-xs">
                    {generations.map((gen) => {
                      const canReadFile = gen.status === 'completed' && !gen.isExpired;
                      return (
                        <tr key={gen.id} className="hover:bg-[#F7FAFA] transition-colors">
                          <td className="py-2.5 px-4">
                            <p className="text-sm font-medium text-[#0D2B30] truncate max-w-[230px]">
                              {gen.title}
                            </p>
                            <p className="text-[11px] font-mono text-[#59777C] truncate max-w-[230px]">
                              {gen.fileName}
                            </p>
                          </td>
                          <td className="py-2.5 px-4 whitespace-nowrap">
                            {gen.status === 'failed' ? (
                              <span className="text-[11px] font-semibold text-red-600">
                                Échec
                              </span>
                            ) : gen.isExpired ? (
                              <span className="text-[11px] font-medium text-[#78969B]">
                                Expiré
                              </span>
                            ) : (
                              <span className="text-[11px] font-semibold text-[#0F766E]">
                                Disponible
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-4 text-[#3F6368] whitespace-nowrap">
                            {gen.sourceType === 'template'
                              ? 'Modèle'
                              : gen.sourceType === 'url'
                                ? 'URL'
                                : 'HTML'}{' '}
                            ·{' '}
                            <span className="font-mono text-[#0D2B30]">{gen.engine}</span>
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono text-[#3F6368] tabular-nums whitespace-nowrap">
                            {gen.status === 'failed'
                              ? '—'
                              : `${(gen.fileSizeBytes / 1024).toFixed(1)} Ko`}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono text-[#3F6368] tabular-nums whitespace-nowrap">
                            {gen.durationMs} ms
                          </td>
                          <td className="py-2.5 px-4 text-[#3F6368] tabular-nums whitespace-nowrap">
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
                                    className="p-1.5 text-[#527075] hover:text-[#0B3137] hover:bg-[#EAF2F2] rounded-lg transition-colors"
                                  >
                                    <Eye className="w-4 h-4" strokeWidth={1.75} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDownload(gen)}
                                    title="Télécharger"
                                    aria-label={`Télécharger ${gen.title}`}
                                    className="p-1.5 text-[#0F766E] hover:bg-[#E5F4EF] rounded-lg transition-colors"
                                  >
                                    <Download className="w-4 h-4" strokeWidth={1.75} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleShare(gen)}
                                    title="Copier un lien temporaire"
                                    aria-label={`Partager ${gen.title}`}
                                    className="p-1.5 text-[#527075] hover:text-[#0B3137] hover:bg-[#EAF2F2] rounded-lg transition-colors"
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
                                className="p-1.5 text-[#527075] hover:text-[#0B3137] hover:bg-[#EAF2F2] rounded-lg transition-colors"
                              >
                                <Pencil className="w-4 h-4" strokeWidth={1.75} />
                              </button>
                              <button
                                type="button"
                                onClick={() => openDetailModal(gen)}
                                title="Détails et réutilisation"
                                aria-label={`Détails de ${gen.title}`}
                                className="p-1.5 text-[#527075] hover:text-[#0B3137] hover:bg-[#EAF2F2] rounded-lg transition-colors"
                              >
                                <Info className="w-4 h-4" strokeWidth={1.75} />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDocToDelete(gen)}
                                title="Supprimer"
                                aria-label={`Supprimer ${gen.title}`}
                                className="p-1.5 text-[#527075] hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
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
                <div className="px-4 py-3 border-t border-[#DCE7E7] bg-[#F5F9F9] flex flex-wrap items-center justify-between gap-3 text-xs text-[#527075]">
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
          className="flow-backdrop-in fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#072126]/45 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="rename-modal-title"
          onClick={() => {
            if (!renaming) setRenameDoc(null);
          }}
        >
          <div
            className="flow-modal-in w-full max-w-md bg-white border border-[#DCE7E7] rounded-2xl p-5 space-y-4 shadow-[0_16px_40px_rgba(7,33,38,0.18)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 id="rename-modal-title" className="font-display text-sm font-semibold text-[#0D2B30]">
                Renommer le document
              </h3>
              <button
                type="button"
                disabled={renaming}
                onClick={() => setRenameDoc(null)}
                aria-label="Fermer"
                className="p-1 text-[#6B888D] hover:text-[#0D2B30] rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label htmlFor="rename-input" className="block text-xs font-medium text-[#274B51] mb-1.5">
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
              <p className="text-[11px] text-[#59777C] mt-1.5">
                Le nom de fichier <code className="font-mono">.pdf</code> sera automatiquement mis à jour.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#EAF1F1]">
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
          className="flow-backdrop-in fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#072126]/45 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="detail-modal-title"
          onClick={() => setDetailDoc(null)}
        >
          <div
            className="flow-modal-in w-full max-w-lg bg-white border border-[#DCE7E7] rounded-2xl p-5 space-y-4 max-h-[85vh] overflow-auto shadow-[0_16px_40px_rgba(7,33,38,0.18)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3
                  id="detail-modal-title"
                  className="font-display text-sm font-semibold text-[#0D2B30] truncate"
                >
                  {detailDoc.title}
                </h3>
                <p className="text-[11px] font-mono text-[#59777C] truncate mt-0.5">
                  {detailDoc.fileName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailDoc(null)}
                aria-label="Fermer"
                className="p-1 text-[#6B888D] hover:text-[#0D2B30] rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {detailDoc.status === 'failed' && detailDoc.errorMessage && (
              <AlertBanner variant="error" title="Motif de l’échec">
                {detailDoc.errorMessage}
              </AlertBanner>
            )}

            <dl className="grid grid-cols-2 gap-3 text-xs border border-[#DCE7E7] rounded-xl p-3.5 bg-[#F3F8F8]">
              <div>
                <dt className="text-[#59777C]">Format & orientation</dt>
                <dd className="font-medium text-[#0D2B30] mt-0.5">
                  {detailDoc.pageFormat || 'A4'} ·{' '}
                  {detailDoc.orientation === 'landscape' ? 'Paysage' : 'Portrait'}
                </dd>
              </div>
              <div>
                <dt className="text-[#59777C]">Moteur & durée</dt>
                <dd className="font-mono text-[#0D2B30] mt-0.5">
                  {detailDoc.engine} · {detailDoc.durationMs} ms
                </dd>
              </div>
              <div>
                <dt className="text-[#59777C]">Pages / Taille</dt>
                <dd className="font-mono text-[#0D2B30] mt-0.5">
                  {detailDoc.pageCount} p. · {(detailDoc.fileSizeBytes / 1024).toFixed(1)} Ko
                </dd>
              </div>
              <div>
                <dt className="text-[#59777C]">Expiration</dt>
                <dd className="font-mono text-[#0D2B30] mt-0.5">
                  {new Date(detailDoc.expiresAt).toLocaleString('fr-FR')}
                </dd>
              </div>
            </dl>

            <div>
              <p className="text-xs font-medium text-[#274B51] mb-1.5">Données JSON associées</p>
              {loadingDetail ? (
                <div className="h-20 bg-[#EAF2F2] rounded-xl animate-pulse" />
              ) : (
                <pre className="bg-[#082429] text-[#E6F3F2] p-3 rounded-xl font-mono text-xs overflow-x-auto max-h-48">
                  {JSON.stringify(detailDoc.inputData ?? {}, null, 2)}
                </pre>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#EAF1F1]">
              <Button variant="secondary" size="sm" onClick={() => setDetailDoc(null)}>
                Fermer
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  const id = detailDoc.id;
                  setDetailDoc(null);
                  navigate(`/dashboard/generate?generationId=${id}`);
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
