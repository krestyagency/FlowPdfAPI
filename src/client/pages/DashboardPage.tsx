import { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Download,
  FileCode2,
  FilePlus2,
  KeyRound,
} from 'lucide-react';
import { AppShell } from '../components/AppShell.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { apiRequest, downloadProtectedFile } from '../lib/api.ts';
import { useRouter } from '../lib/router.tsx';
import type { ApiKeyItem, PdfGeneration, PdfTemplate } from '../types.ts';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} Mo`;
}

export function DashboardPage() {
  const { user, refreshUser } = useAuth();
  const { notify } = useToast();
  const { navigate } = useRouter();

  const [templates, setTemplates] = useState<PdfTemplate[]>([]);
  const [generations, setGenerations] = useState<PdfGeneration[]>([]);
  const [apiKeys, setApiKeys] = useState<ApiKeyItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [tplRes, genRes, keyRes] = await Promise.all([
          apiRequest<{ templates: PdfTemplate[] }>('/api/templates'),
          apiRequest<{ generations: PdfGeneration[] }>('/api/v1/pdfs'),
          apiRequest<{ apiKeys: ApiKeyItem[] }>('/api/keys'),
        ]);
        if (!active) return;
        setTemplates(tplRes.templates);
        setGenerations(genRes.generations);
        setApiKeys(keyRes.apiKeys);
        await refreshUser();
      } catch (err) {
        if (active) {
          notify('Impossible de charger le tableau de bord', 'error', err instanceof Error ? err.message : undefined);
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [notify, refreshUser]);

  const activeKeysCount = apiKeys.filter((k) => !k.revokedAt).length;
  const monthlyUsed = user?.monthlyUsed ?? generations.length;
  const monthlyQuota = user?.monthlyQuota ?? 250;
  const usagePct = Math.min(100, Math.round((monthlyUsed / Math.max(1, monthlyQuota)) * 100));

  const handleDownload = async (gen: PdfGeneration) => {
    try {
      await downloadProtectedFile(`/api/v1/pdfs/${gen.id}/download`, gen.fileName);
    } catch (err) {
      notify('Téléchargement impossible', 'error', err instanceof Error ? err.message : undefined);
    }
  };

  return (
    <AppShell
      breadcrumb="Tableau de bord"
      primaryAction={{ label: 'Nouveau modèle', onClick: () => navigate('/templates/new') }}
    >
      <div className="space-y-8">
        {/* Welcome & Quota Bar */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900">
              Bonjour, {user?.fullName}
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              {user?.company ? `${user.company} · ` : ''}
              Rôle {user?.role === 'admin' ? 'Administrateur' : 'Utilisateur'} · Quota mensuel actif
            </p>
          </div>
          <div className="w-full md:w-72">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-slate-600 font-medium">Générations ce mois</span>
              <span className="font-mono tabular-nums text-slate-900 font-semibold">
                {monthlyUsed} / {monthlyQuota}
              </span>
            </div>
            <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all ${usagePct > 90 ? 'bg-amber-500' : 'bg-blue-600'}`}
                style={{ width: `${usagePct}%` }}
              />
            </div>
          </div>
        </div>

        {/* KPI Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">Modèles enregistrés</p>
            <p className="font-display text-2xl font-bold text-slate-900 mt-2 tabular-nums">
              {loading ? '—' : templates.length}
            </p>
            <button
              type="button"
              onClick={() => navigate('/templates')}
              className="mt-3 text-xs font-medium text-blue-600 hover:underline inline-flex items-center gap-1"
            >
              <span>Gérer les modèles</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">Documents générés</p>
            <p className="font-display text-2xl font-bold text-slate-900 mt-2 tabular-nums">
              {loading ? '—' : generations.length}
            </p>
            <button
              type="button"
              onClick={() => navigate('/history')}
              className="mt-3 text-xs font-medium text-blue-600 hover:underline inline-flex items-center gap-1"
            >
              <span>Voir l’historique</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">Clés API actives</p>
            <p className="font-display text-2xl font-bold text-slate-900 mt-2 tabular-nums">
              {loading ? '—' : activeKeysCount}
            </p>
            <button
              type="button"
              onClick={() => navigate('/settings')}
              className="mt-3 text-xs font-medium text-blue-600 hover:underline inline-flex items-center gap-1"
            >
              <span>Configurer les clés</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">Temps moyen de rendu</p>
            <p className="font-display text-2xl font-bold text-slate-900 mt-2 tabular-nums">
              {loading || generations.length === 0
                ? '—'
                : `${Math.round(
                    generations.reduce((acc, g) => acc + g.durationMs, 0) / generations.length
                  )} ms`}
            </p>
            <button
              type="button"
              onClick={() => navigate('/api-docs')}
              className="mt-3 text-xs font-medium text-blue-600 hover:underline inline-flex items-center gap-1"
            >
              <span>Tester l’API REST</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* Two-column main content */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* Recent generations table */}
          <section className="lg:col-span-2 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-slate-900">
                Générations récentes
              </h3>
              <button
                type="button"
                onClick={() => navigate('/history')}
                className="text-xs font-medium text-blue-600 hover:underline"
              >
                Tout afficher
              </button>
            </div>

            {loading ? (
              <div className="p-6 space-y-3">
                <div className="h-9 bg-slate-100 rounded animate-pulse" />
                <div className="h-9 bg-slate-100 rounded animate-pulse" />
                <div className="h-9 bg-slate-100 rounded animate-pulse" />
              </div>
            ) : generations.length === 0 ? (
              <div className="p-10 text-center">
                <p className="text-sm font-medium text-slate-900">Aucun PDF généré pour le moment</p>
                <p className="text-xs text-slate-500 mt-1">
                  Sélectionnez l’un de vos modèles ou envoyez du HTML pour générer votre premier document.
                </p>
                <button
                  type="button"
                  onClick={() => navigate('/generate')}
                  className="mt-4 inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
                >
                  <FilePlus2 className="w-3.5 h-3.5" />
                  <span>Générer un premier PDF</span>
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs text-slate-500 bg-slate-50/70">
                      <th className="py-2.5 px-4 font-medium">Document</th>
                      <th className="py-2.5 px-4 font-medium">Source</th>
                      <th className="py-2.5 px-4 font-medium text-right">Taille</th>
                      <th className="py-2.5 px-4 font-medium text-right">Durée</th>
                      <th className="py-2.5 px-4 font-medium text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {generations.slice(0, 6).map((gen) => (
                      <tr key={gen.id} className="hover:bg-slate-50/80">
                        <td className="py-3 px-4">
                          <p className="font-medium text-slate-900 truncate max-w-[220px]">
                            {gen.title}
                          </p>
                          <p className="text-xs text-slate-500 font-mono truncate max-w-[220px]">
                            {gen.fileName}
                          </p>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                          {gen.sourceType === 'template' ? 'Modèle' : 'HTML direct'}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                          {formatBytes(gen.fileSizeBytes)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                          {gen.durationMs} ms
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {gen.isExpired ? (
                            <span className="text-xs text-slate-400">Expiré</span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleDownload(gen)}
                              className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 hover:text-blue-800"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>Télécharger</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Quick Actions & Starter Templates */}
          <aside className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900">Actions rapides</h3>
              <div className="mt-3 space-y-2">
                <button
                  type="button"
                  onClick={() => navigate('/generate')}
                  className="w-full flex items-center justify-between px-3.5 py-2.5 text-sm font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors"
                >
                  <span className="flex items-center gap-2.5">
                    <FilePlus2 className="w-4 h-4 text-blue-600" />
                    <span>Générer un document</span>
                  </span>
                  <ArrowRight className="w-4 h-4 text-slate-400" />
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/templates/new')}
                  className="w-full flex items-center justify-between px-3.5 py-2.5 text-sm font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors"
                >
                  <span className="flex items-center gap-2.5">
                    <FileCode2 className="w-4 h-4 text-blue-600" />
                    <span>Créer un modèle HTML</span>
                  </span>
                  <ArrowRight className="w-4 h-4 text-slate-400" />
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/settings')}
                  className="w-full flex items-center justify-between px-3.5 py-2.5 text-sm font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors"
                >
                  <span className="flex items-center gap-2.5">
                    <KeyRound className="w-4 h-4 text-blue-600" />
                    <span>Créer une clé d’API</span>
                  </span>
                  <ArrowRight className="w-4 h-4 text-slate-400" />
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/api-docs')}
                  className="w-full flex items-center justify-between px-3.5 py-2.5 text-sm font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors"
                >
                  <span className="flex items-center gap-2.5">
                    <BookOpen className="w-4 h-4 text-blue-600" />
                    <span>Exemples cURL & API</span>
                  </span>
                  <ArrowRight className="w-4 h-4 text-slate-400" />
                </button>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </AppShell>
  );
}
