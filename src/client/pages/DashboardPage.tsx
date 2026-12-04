import { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Download,
  Eye,
  FileCode2,
  FilePlus2,
  FileText,
  KeyRound,
} from 'lucide-react';
import { AppShell } from '../components/AppShell.tsx';
import { PdfPreviewModal } from '../components/PdfPreviewModal.tsx';
import { AlertBanner, Button, EmptyState, SectionCard } from '../components/ui/Primitives.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { apiRequest, downloadProtectedFile } from '../lib/api.ts';
import { useRouter } from '../lib/router.tsx';
import type { ApiKeyItem, PaginationMeta, PdfGeneration, PdfTemplate } from '../types.ts';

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
  const [totalGenerations, setTotalGenerations] = useState(0);
  const [apiKeys, setApiKeys] = useState<ApiKeyItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [previewDoc, setPreviewDoc] = useState<PdfGeneration | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [tplRes, genRes, keyRes] = await Promise.all([
          apiRequest<{ templates: PdfTemplate[] }>('/api/templates'),
          apiRequest<{ generations: PdfGeneration[]; pagination?: PaginationMeta }>(
            '/api/v1/pdfs?limit=12'
          ),
          apiRequest<{ apiKeys: ApiKeyItem[] }>('/api/keys'),
        ]);
        if (!active) return;
        setTemplates(tplRes.templates);
        setGenerations(genRes.generations);
        setTotalGenerations(genRes.pagination?.total ?? genRes.generations.length);
        setApiKeys(keyRes.apiKeys);
        await refreshUser();
      } catch (err) {
        if (active) {
          notify(
            'Impossible de charger le tableau de bord',
            'error',
            err instanceof Error ? err.message : undefined
          );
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
  const avgDuration =
    generations.length > 0
      ? Math.round(generations.reduce((acc, g) => acc + g.durationMs, 0) / generations.length)
      : null;

  const handleDownload = async (gen: PdfGeneration) => {
    try {
      await downloadProtectedFile(`/api/v1/pdfs/${gen.id}/download`, gen.fileName);
    } catch (err) {
      notify('Téléchargement impossible', 'error', err instanceof Error ? err.message : undefined);
    }
  };

  const kpis = [
    {
      label: 'Modèles enregistrés',
      value: loading ? '—' : String(templates.length),
      actionLabel: 'Gérer les modèles',
      path: '/templates',
    },
    {
      label: 'Documents générés',
      value: loading ? '—' : String(totalGenerations),
      actionLabel: 'Voir l’historique',
      path: '/history',
    },
    {
      label: 'Clés API actives',
      value: loading ? '—' : String(activeKeysCount),
      actionLabel: 'Configurer les clés',
      path: '/settings',
    },
    {
      label: 'Temps moyen de rendu',
      value: loading || avgDuration === null ? '—' : `${avgDuration} ms`,
      actionLabel: 'Documentation API',
      path: '/api-docs',
    },
  ];

  const quickActions = [
    {
      label: 'Générer un document PDF',
      sub: 'HTML brut ou modèle enregistré',
      path: '/generate',
      icon: FilePlus2,
    },
    {
      label: 'Créer un modèle HTML',
      sub: 'Variables JSON et mise en page',
      path: '/templates/new',
      icon: FileCode2,
    },
    {
      label: 'Gérer les clés d’API',
      sub: 'Authentification Bearer REST',
      path: '/settings',
      icon: KeyRound,
    },
    {
      label: 'Exemples cURL & n8n',
      sub: 'Intégration workflow automatisé',
      path: '/api-docs',
      icon: BookOpen,
    },
  ];

  return (
    <AppShell breadcrumb="Tableau de bord">
      <div className="space-y-5">
        {/* Expired trial notice */}
        {user?.trial?.isExpired && (
          <AlertBanner variant="warning" title="Essai gratuit de 7 jours expiré">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span>
                Votre période d’essai s’est terminée le{' '}
                <strong className="font-mono">
                  {new Date(user.trial.endsAt).toLocaleDateString('fr-FR')}
                </strong>
                . Vos documents existants restent consultables, mais la création de nouveaux PDF est
                bloquée.
              </span>
              <Button
                variant="primary"
                size="sm"
                onClick={() => navigate('/tarifs')}
                className="shrink-0"
              >
                Voir les offres
              </Button>
            </div>
          </AlertBanner>
        )}

        {/* Compact summary & quota bar */}
        <div className="bg-white border border-slate-200 rounded-[10px] px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="font-display text-base font-semibold text-slate-900 truncate">
              Bonjour, {user?.fullName}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 truncate">
              {user?.company ? `${user.company} · ` : ''}
              {user?.role === 'admin' ? 'Administrateur' : 'Utilisateur'} ·{' '}
              {user?.trial ? (
                user.trial.isExpired ? (
                  <span className="text-amber-700 font-medium">
                    Essai expiré le {new Date(user.trial.endsAt).toLocaleDateString('fr-FR')}
                  </span>
                ) : (
                  <span>
                    Essai gratuit actif ({user.trial.daysRemaining} j restant
                    {user.trial.daysRemaining > 1 ? 's' : ''} · fin le{' '}
                    {new Date(user.trial.endsAt).toLocaleDateString('fr-FR')})
                  </span>
                )
              ) : (
                'Quota mensuel actif'
              )}
            </p>
          </div>

          <div className="w-full md:w-72 shrink-0">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-slate-600 font-medium">Générations ce mois</span>
              <span className="font-mono tabular-nums text-slate-900 font-semibold">
                {monthlyUsed} / {monthlyQuota}
              </span>
            </div>
            <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all ${usagePct > 90 ? 'bg-amber-500' : 'bg-blue-600'}`}
                style={{ width: `${usagePct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Single divided KPI strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-[10px] divide-y sm:divide-y-0 sm:divide-x divide-slate-200 overflow-hidden">
          {kpis.map((item) => (
            <div key={item.label} className="p-4 flex flex-col justify-between gap-2">
              <p className="text-xs font-medium text-slate-500">{item.label}</p>
              <p className="font-display text-2xl font-bold text-slate-900 tabular-nums tracking-[-0.02em]">
                {item.value}
              </p>
              <button
                type="button"
                onClick={() => navigate(item.path)}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 w-fit"
              >
                <span>{item.actionLabel}</span>
                <ArrowRight className="w-3 h-3" strokeWidth={1.75} />
              </button>
            </div>
          ))}
        </div>

        {/* Two-column workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
          <SectionCard
            title="Générations récentes"
            className="lg:col-span-2"
            noPadding
            headerRight={
              <button
                type="button"
                onClick={() => navigate('/history')}
                className="text-xs font-medium text-blue-600 hover:text-blue-700"
              >
                Tout afficher
              </button>
            }
          >
            {loading ? (
              <div className="p-4 space-y-2.5">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n} className="h-9 bg-slate-100 rounded-lg animate-pulse" />
                ))}
              </div>
            ) : generations.length === 0 ? (
              <EmptyState
                icon={<FileText className="w-4 h-4" strokeWidth={1.75} />}
                title="Aucun PDF généré pour le moment"
                description="Utilisez un modèle enregistré ou envoyez du HTML brut pour générer votre premier document."
                action={
                  <Button variant="primary" size="sm" onClick={() => navigate('/generate')}>
                    <FilePlus2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Générer un premier PDF</span>
                  </Button>
                }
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
                      <th className="py-2.5 px-4 font-medium text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {generations.slice(0, 6).map((gen) => (
                      <tr key={gen.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-2.5 px-4">
                          <p className="text-sm font-medium text-slate-900 truncate max-w-[220px]">
                            {gen.title}
                          </p>
                          <p className="text-[11px] text-slate-500 font-mono truncate max-w-[220px]">
                            {gen.fileName}
                          </p>
                        </td>
                        <td className="py-2.5 px-4 text-slate-600 whitespace-nowrap">
                          {gen.sourceType === 'template'
                            ? 'Modèle'
                            : gen.sourceType === 'url'
                              ? 'URL'
                              : 'HTML direct'}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap">
                          {formatBytes(gen.fileSizeBytes)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap">
                          {gen.durationMs} ms
                        </td>
                        <td className="py-2.5 px-4 text-right whitespace-nowrap">
                          {gen.status === 'failed' ? (
                            <span className="text-red-600 font-medium">Échec</span>
                          ) : gen.isExpired ? (
                            <span className="text-slate-400">Expiré</span>
                          ) : (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setPreviewDoc(gen)}
                                title="Aperçu intégré"
                                className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-slate-900"
                              >
                                <Eye className="w-3.5 h-3.5" strokeWidth={1.75} />
                                <span>Aperçu</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDownload(gen)}
                                className="inline-flex items-center gap-1 font-medium text-blue-600 hover:text-blue-700"
                              >
                                <Download className="w-3.5 h-3.5" strokeWidth={1.75} />
                                <span>Télécharger</span>
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>

          <SectionCard title="Actions rapides" noPadding>
            <div className="divide-y divide-slate-100">
              {quickActions.map((action) => {
                const Icon = action.icon;
                return (
                  <button
                    key={action.path}
                    type="button"
                    onClick={() => navigate(action.path)}
                    className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50/80 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4 text-blue-600" strokeWidth={1.75} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-slate-900 truncate">{action.label}</p>
                        <p className="text-[11px] text-slate-500 truncate">{action.sub}</p>
                      </div>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" strokeWidth={1.75} />
                  </button>
                );
              })}
            </div>
          </SectionCard>
        </div>
      </div>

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
    </AppShell>
  );
}
