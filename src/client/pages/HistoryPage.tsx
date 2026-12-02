import { useCallback, useEffect, useState } from 'react';
import { Download, Link2, Search, Trash2 } from 'lucide-react';
import { AppShell } from '../components/AppShell.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { apiRequest, downloadProtectedFile } from '../lib/api.ts';
import { useRouter } from '../lib/router.tsx';
import type { PdfGeneration } from '../types.ts';

export function HistoryPage() {
  const { notify } = useToast();
  const { navigate } = useRouter();

  const [generations, setGenerations] = useState<PdfGeneration[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'active' | 'expired'>('all');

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

  const handleDelete = async (gen: PdfGeneration) => {
    try {
      await apiRequest(`/api/v1/pdfs/${gen.id}`, { method: 'DELETE' });
      setGenerations((prev) => prev.filter((item) => item.id !== gen.id));
      notify('Document supprimé', 'success');
    } catch (err) {
      notify('Suppression impossible', 'error', err instanceof Error ? err.message : undefined);
    }
  };

  return (
    <AppShell
      breadcrumb="Historique des générations"
      primaryAction={{ label: 'Nouveau PDF', onClick: () => navigate('/generate') }}
    >
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filtrer par titre ou nom de fichier..."
              className="w-full pl-9 pr-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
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
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  filter === val ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {loading ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-10 bg-slate-100 rounded animate-pulse" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-12 text-center">
              <p className="text-sm font-medium text-slate-900">Aucun document dans cet historique</p>
              <p className="text-xs text-slate-500 mt-1">
                Les PDF générés depuis l’interface ou l’API REST apparaîtront ici jusqu’à leur expiration.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs text-slate-500">
                    <th className="py-3 px-4 font-medium">Document</th>
                    <th className="py-3 px-4 font-medium">Source & Moteur</th>
                    <th className="py-3 px-4 font-medium text-right">Taille</th>
                    <th className="py-3 px-4 font-medium text-right">Durée</th>
                    <th className="py-3 px-4 font-medium">Date</th>
                    <th className="py-3 px-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filtered.map((gen) => (
                    <tr key={gen.id} className="hover:bg-slate-50/80">
                      <td className="py-3 px-4">
                        <p className="font-medium text-slate-900 truncate max-w-[240px]">{gen.title}</p>
                        <p className="text-xs font-mono text-slate-500 truncate max-w-[240px]">
                          {gen.fileName}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {gen.sourceType === 'template' ? 'Modèle' : 'HTML'} ·{' '}
                        <span className="font-mono">{gen.engine}</span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                        {(gen.fileSizeBytes / 1024).toFixed(1)} Ko
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                        {gen.durationMs} ms
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 tabular-nums whitespace-nowrap">
                        {new Date(gen.createdAt).toLocaleString('fr-FR')}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {!gen.isExpired ? (
                            <>
                              <button
                                type="button"
                                onClick={() => handleDownload(gen)}
                                title="Télécharger"
                                className="p-1.5 text-blue-600 hover:bg-blue-50 rounded"
                              >
                                <Download className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleShare(gen)}
                                title="Copier un lien temporaire"
                                className="p-1.5 text-slate-600 hover:bg-slate-100 rounded"
                              >
                                <Link2 className="w-4 h-4" />
                              </button>
                            </>
                          ) : (
                            <span className="text-xs text-slate-400 mr-2">Expiré</span>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDelete(gen)}
                            title="Supprimer"
                            className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
