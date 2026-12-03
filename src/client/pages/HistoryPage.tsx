import { useCallback, useEffect, useState } from 'react';
import { Download, History as HistoryIcon, Link2, Search, Trash2 } from 'lucide-react';
import { AppShell } from '../components/AppShell.tsx';
import { ConfirmModal, EmptyState, INPUT_CLASS, SectionCard } from '../components/ui/Primitives.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { apiRequest, downloadProtectedFile } from '../lib/api.ts';
import type { PdfGeneration } from '../types.ts';

export function HistoryPage() {
  const { notify } = useToast();

  const [generations, setGenerations] = useState<PdfGeneration[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'active' | 'expired'>('all');
  const [docToDelete, setDocToDelete] = useState<PdfGeneration | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ generations: PdfGeneration[] }>('/api/v1/pdfs');
      setGenerations(res.generations);
    } catch (err) {
      notify('Impossible de charger l’historique', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const filtered = generations.filter((g) => {
    if (filter === 'active' && g.isExpired) return false;
    if (filter === 'expired' && !g.isExpired) return false;
    const q = search.trim().toLowerCase();
    return !q || g.title.toLowerCase().includes(q) || g.fileName.toLowerCase().includes(q);
  });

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

  const confirmDelete = async () => {
    if (!docToDelete) return;
    setDeleting(true);
    try {
      await apiRequest(`/api/v1/pdfs/${docToDelete.id}`, { method: 'DELETE' });
      setGenerations((prev) => prev.filter((item) => item.id !== docToDelete.id));
      notify('Document supprimé', 'success');
      setDocToDelete(null);
    } catch (err) {
      notify('Suppression impossible', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AppShell breadcrumb="Historique des générations">
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              strokeWidth={1.75}
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filtrer par titre ou fichier..."
              className={`${INPUT_CLASS} pl-9`}
            />
          </div>

          <div className="flex items-center gap-0.5 p-0.5 bg-slate-100 border border-slate-200 rounded-lg w-fit">
            {(
              [
                ['all', 'Tous'],
                ['active', 'Disponibles'],
                ['expired', 'Expirés'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setFilter(val)}
                className={`h-7 px-2.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  filter === val
                    ? 'bg-white text-slate-900 border border-slate-200/80'
                    : 'text-slate-600 hover:text-slate-900 border border-transparent'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <SectionCard noPadding>
          {loading ? (
            <div className="p-4 space-y-2.5">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-9 bg-slate-100 rounded-lg animate-pulse" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <EmptyState
              icon={<HistoryIcon className="w-4 h-4" strokeWidth={1.75} />}
              title="Aucun document dans cet historique"
              description="Les PDF générés depuis l’interface ou l’API REST apparaîtront ici jusqu’à leur expiration."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-medium text-slate-500">
                    <th className="py-2.5 px-4 font-medium">Document</th>
                    <th className="py-2.5 px-4 font-medium">Source</th>
                    <th className="py-2.5 px-4 font-medium text-right">Taille</th>
                    <th className="py-2.5 px-4 font-medium text-right">Durée</th>
                    <th className="py-2.5 px-4 font-medium">Date</th>
                    <th className="py-2.5 px-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filtered.map((gen) => (
                    <tr key={gen.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-2.5 px-4">
                        <p className="text-sm font-medium text-slate-900 truncate max-w-[240px]">
                          {gen.title}
                        </p>
                        <p className="text-[11px] font-mono text-slate-500 truncate max-w-[240px]">
                          {gen.fileName}
                        </p>
                      </td>
                      <td className="py-2.5 px-4 text-slate-600 whitespace-nowrap">
                        {gen.sourceType === 'template' ? 'Modèle' : 'HTML'} ·{' '}
                        <span className="font-mono text-slate-700">{gen.engine}</span>
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap">
                        {(gen.fileSizeBytes / 1024).toFixed(1)} Ko
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap">
                        {gen.durationMs} ms
                      </td>
                      <td className="py-2.5 px-4 text-slate-600 tabular-nums whitespace-nowrap">
                        {new Date(gen.createdAt).toLocaleString('fr-FR')}
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-0.5">
                          {!gen.isExpired ? (
                            <>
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
                          ) : (
                            <span className="text-[11px] text-slate-400 mr-1.5">Expiré</span>
                          )}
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
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>
      </div>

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
