import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Download,
  Eye,
  FileCheck2,
  FileCode2,
  FilePlus2,
  FileText,
  KeyRound,
  Search,
} from 'lucide-react';
import { AppShell } from '../components/AppShell.tsx';
import { PdfPreviewModal } from '../components/PdfPreviewModal.tsx';
import {
  AlertBanner,
  Button,
  EmptyState,
  INPUT_CLASS,
  SectionCard,
} from '../components/ui/Primitives.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { apiRequest, downloadProtectedFile } from '../lib/api.ts';
import { useRouter } from '../lib/router.tsx';
import { extractFirstNames } from '../lib/userDisplay.ts';
import type { ApiKeyItem, PaginationMeta, PdfGeneration, PdfTemplate } from '../types.ts';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} Mo`;
}

function getLast7DaysBuckets(generations: PdfGeneration[]) {
  const now = new Date();
  const days: Array<{ key: string; label: string; count: number }> = [];

  for (let offset = 6; offset >= 0; offset -= 1) {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - offset);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const key = `${yyyy}-${mm}-${dd}`;
    const rawLabel = d.toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', '');
    const label = rawLabel.charAt(0).toUpperCase() + rawLabel.slice(1, 3);
    days.push({ key, label, count: 0 });
  }

  const indexByKey = new Map(days.map((d, idx) => [d.key, idx]));
  for (const gen of generations) {
    const dt = new Date(gen.createdAt);
    if (Number.isNaN(dt.getTime())) continue;
    const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
      dt.getDate()
    ).padStart(2, '0')}`;
    const idx = indexByKey.get(key);
    if (idx !== undefined) {
      days[idx].count += 1;
    }
  }

  return days;
}

function MiniSparkBars({ values, accent }: { values: number[]; accent: 'emerald' | 'coral' | 'teal' }) {
  const max = Math.max(1, ...values);
  const fillClass =
    accent === 'coral'
      ? 'bg-[#D97757]'
      : accent === 'teal'
        ? 'bg-[#0F766E]'
        : 'bg-[#10B981]';
  const mutedClass =
    accent === 'coral'
      ? 'bg-[#F5D6CC]'
      : accent === 'teal'
        ? 'bg-[#CCE5E2]'
        : 'bg-[#C7EFE0]';

  return (
    <div className="flex items-end gap-1 h-9 shrink-0" aria-hidden="true">
      {values.map((v, idx) => {
        const pct = v === 0 ? 18 : Math.max(22, Math.round((v / max) * 100));
        const isHighlight = idx === values.length - 1 || v === max;
        return (
          <span
            key={idx}
            style={{ height: `${pct}%`, animationDelay: `${idx * 45}ms` }}
            className={`flow-bar-rise w-1.5 rounded-t-sm transition-all duration-500 ease-out ${
              v === 0 ? 'bg-[#E3ECEC]' : isHighlight ? fillClass : mutedClass
            }`}
          />
        );
      })}
    </div>
  );
}

function SemiGauge({ percent, warning }: { percent: number; warning: boolean }) {
  const clamped = Math.max(0, Math.min(100, percent));
  const r = 74;
  const cx = 100;
  const cy = 94;
  const circumference = Math.PI * r;
  const offset = circumference * (1 - clamped / 100);

  return (
    <svg viewBox="0 0 200 108" className="w-48 h-28 mx-auto overflow-visible" aria-hidden="true">
      <path
        d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
        fill="none"
        stroke="#0D3B42"
        strokeOpacity={0.14}
        strokeWidth="18"
        strokeLinecap="round"
      />
      <path
        d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
        fill="none"
        stroke={warning ? '#D97706' : '#10B981'}
        strokeWidth="18"
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        className="transition-[stroke-dashoffset,stroke] duration-700 ease-out"
      />
    </svg>
  );
}

function RingProgress({
  percent,
  valueLabel,
  dark = false,
}: {
  percent: number;
  valueLabel: string;
  dark?: boolean;
}) {
  const clamped = Math.max(0, Math.min(100, percent));
  const r = 24;
  const circumference = 2 * Math.PI * r;
  const offset = circumference * (1 - clamped / 100);

  return (
    <div className="relative w-14 h-14 shrink-0 flex items-center justify-center">
      <svg viewBox="0 0 60 60" className="w-14 h-14 -rotate-90" aria-hidden="true">
        <circle
          cx="30"
          cy="30"
          r={r}
          fill="none"
          stroke={dark ? 'rgba(255,255,255,0.16)' : '#D3E7E2'}
          strokeWidth="5.5"
        />
        <circle
          cx="30"
          cy="30"
          r={r}
          fill="none"
          stroke={dark ? '#F59E0B' : '#10B981'}
          strokeWidth="5.5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-[stroke-dashoffset] duration-700 ease-out"
        />
      </svg>
      <span
        className={`absolute text-[11px] font-mono font-semibold tabular-nums ${
          dark ? 'text-white' : 'text-[#0D2B30]'
        }`}
      >
        {valueLabel}
      </span>
    </div>
  );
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
  const [tableFilter, setTableFilter] = useState('');
  const [previewDoc, setPreviewDoc] = useState<PdfGeneration | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [tplRes, genRes, keyRes] = await Promise.all([
          apiRequest<{ templates: PdfTemplate[] }>('/api/templates'),
          apiRequest<{ generations: PdfGeneration[]; pagination?: PaginationMeta }>(
            '/api/v1/pdfs?limit=100'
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
  const revokedKeysCount = apiKeys.filter((k) => Boolean(k.revokedAt)).length;
  const monthlyUsed = user?.monthlyUsed ?? generations.length;
  const monthlyQuota = user?.monthlyQuota ?? 250;
  const usagePct = Math.min(100, Math.round((monthlyUsed / Math.max(1, monthlyQuota)) * 100));
  const remainingQuota = Math.max(0, monthlyQuota - monthlyUsed);

  const completedDocs = useMemo(
    () => generations.filter((g) => g.status === 'completed'),
    [generations]
  );
  const failedDocsCount = generations.length - completedDocs.length;
  const successRate =
    generations.length > 0 ? Math.round((completedDocs.length / generations.length) * 100) : null;
  const availableDocsCount = completedDocs.filter((g) => !g.isExpired).length;
  const availabilityPct =
    completedDocs.length > 0
      ? Math.round((availableDocsCount / completedDocs.length) * 100)
      : 0;

  const avgDuration =
    generations.length > 0
      ? Math.round(generations.reduce((acc, g) => acc + g.durationMs, 0) / generations.length)
      : null;

  const dailyBuckets = useMemo(() => getLast7DaysBuckets(generations), [generations]);
  const last7DaysTotal = dailyBuckets.reduce((acc, b) => acc + b.count, 0);

  const sourceBreakdown = useMemo(() => {
    const htmlCount = generations.filter((g) => g.sourceType === 'html').length;
    const tplCount = generations.filter((g) => g.sourceType === 'template').length;
    const urlCount = generations.filter((g) => g.sourceType === 'url').length;
    const total = generations.length;
    return {
      total,
      items: [
        {
          label: 'HTML direct',
          count: htmlCount,
          pct: total > 0 ? Math.round((htmlCount / total) * 100) : 0,
          color: '#0B3137',
        },
        {
          label: 'Modèles JSON',
          count: tplCount,
          pct: total > 0 ? Math.round((tplCount / total) * 100) : 0,
          color: '#10B981',
        },
        {
          label: 'URL publique',
          count: urlCount,
          pct: total > 0 ? Math.round((urlCount / total) * 100) : 0,
          color: '#5EEAD4',
        },
      ],
    };
  }, [generations]);

  const formatBreakdown = useMemo(() => {
    const counts = new Map<string, number>([
      ['A4 · Portrait', 0],
      ['A4 · Paysage', 0],
      ['Letter', 0],
      ['Legal', 0],
    ]);
    for (const g of generations) {
      const fmt = g.pageFormat || 'A4';
      if (fmt === 'A4') {
        const key = g.orientation === 'landscape' ? 'A4 · Paysage' : 'A4 · Portrait';
        counts.set(key, (counts.get(key) ?? 0) + 1);
      } else {
        counts.set(fmt, (counts.get(fmt) ?? 0) + 1);
      }
    }
    const maxVal = Math.max(1, ...counts.values());
    return Array.from(counts.entries()).map(([label, count]) => ({
      label,
      count,
      widthPct: count === 0 ? 0 : Math.max(10, Math.round((count / maxVal) * 100)),
    }));
  }, [generations]);

  const filteredGenerations = useMemo(() => {
    const q = tableFilter.trim().toLowerCase();
    const list = !q
      ? generations
      : generations.filter(
          (g) =>
            g.title.toLowerCase().includes(q) ||
            g.fileName.toLowerCase().includes(q) ||
            g.sourceType.toLowerCase().includes(q)
        );
    return list.slice(0, 6);
  }, [generations, tableFilter]);

  const handleDownload = async (gen: PdfGeneration) => {
    try {
      await downloadProtectedFile(`/api/v1/pdfs/${gen.id}/download`, gen.fileName);
    } catch (err) {
      notify('Téléchargement impossible', 'error', err instanceof Error ? err.message : undefined);
    }
  };

  // Build smooth SVG path for 7-day activity area chart
  const chartGeometry = useMemo(() => {
    const width = 340;
    const height = 128;
    const padX = 16;
    const padTop = 18;
    const padBottom = 16;
    const innerW = width - padX * 2;
    const innerH = height - padTop - padBottom;
    const maxCount = Math.max(1, ...dailyBuckets.map((b) => b.count));

    const pts = dailyBuckets.map((b, i) => {
      const x = padX + (i / Math.max(1, dailyBuckets.length - 1)) * innerW;
      const y = padTop + innerH - (b.count / maxCount) * innerH;
      return { x, y, count: b.count, label: b.label };
    });

    let linePath = '';
    if (pts.length > 0) {
      linePath = `M ${pts[0].x} ${pts[0].y}`;
      for (let i = 1; i < pts.length; i += 1) {
        const prev = pts[i - 1];
        const curr = pts[i];
        const cx = (prev.x + curr.x) / 2;
        linePath += ` C ${cx} ${prev.y}, ${cx} ${curr.y}, ${curr.x} ${curr.y}`;
      }
    }

    const areaPath =
      pts.length > 0
        ? `${linePath} L ${pts[pts.length - 1].x} ${padTop + innerH} L ${pts[0].x} ${padTop + innerH} Z`
        : '';

    let peak = pts[0];
    for (const p of pts) {
      if (p.count >= peak.count) peak = p;
    }

    return { width, height, padTop, innerH, pts, linePath, areaPath, peak, maxCount };
  }, [dailyBuckets]);

  // Build SVG donut segments
  const donutSegments = useMemo(() => {
    const r = 42;
    const circumference = 2 * Math.PI * r;
    const total = sourceBreakdown.total;
    if (total === 0) return [];
    let accumulated = 0;
    return sourceBreakdown.items
      .filter((item) => item.count > 0)
      .map((item) => {
        const fraction = item.count / total;
        const dash = fraction * circumference;
        const offset = -accumulated * circumference;
        accumulated += fraction;
        return {
          ...item,
          dashArray: `${dash} ${circumference}`,
          dashOffset: offset,
        };
      });
  }, [sourceBreakdown]);

  const templateSparkValues = useMemo(() => {
    const byCat = new Map<string, number>();
    for (const t of templates) {
      byCat.set(t.category, (byCat.get(t.category) ?? 0) + 1);
    }
    const vals = Array.from(byCat.values()).slice(0, 6);
    while (vals.length < 6) vals.unshift(0);
    return vals;
  }, [templates]);

  const statusSparkValues = useMemo(() => {
    const recent = generations.slice(0, 7).reverse();
    const vals: number[] = recent.map((g) => (g.status === 'completed' ? 3 : 1));
    while (vals.length < 6) vals.unshift(0);
    return vals;
  }, [generations]);

  const quickActions = [
    {
      label: 'Générer un document PDF',
      sub: 'HTML brut ou modèle enregistré',
      path: '/dashboard/generate#generator-source',
      icon: FilePlus2,
    },
    {
      label: 'Créer un modèle HTML',
      sub: 'Variables JSON et mise en page',
      path: '/dashboard/templates/new#template-editor',
      icon: FileCode2,
    },
    {
      label: 'Gérer les clés d’API',
      sub: 'Authentification Bearer REST',
      path: '/dashboard/settings#api-keys',
      icon: KeyRound,
    },
    {
      label: 'Exemples cURL & n8n',
      sub: 'Intégration workflow automatisé',
      path: '/dashboard/api-docs#n8n',
      icon: BookOpen,
    },
  ];

  return (
    <AppShell breadcrumb="Tableau de bord">
      <div id="overview" className="scroll-mt-24 space-y-5">
        {/* Expired trial notice */}
        {user?.role !== 'admin' && user?.trial?.status !== 'exempt' && user?.trial?.isExpired && (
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
                onClick={() => navigate('/dashboard/subscription')}
                className="shrink-0"
              >
                Activer une offre
              </Button>
            </div>
          </AlertBanner>
        )}

        {/* Greeting & real filter bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="font-display text-2xl font-bold tracking-[-0.02em] text-[#0D2B30] truncate">
              Bonjour, {extractFirstNames(user?.fullName)}
            </h2>
            <p className="text-xs text-[#527075] mt-1 truncate">
              {user?.company ? `${user.company} · ` : ''}
              {user?.role === 'admin' ? 'Administrateur' : 'Utilisateur'} ·{' '}
              {user?.role === 'admin' ? (
                <span>Accès complet permanent (sans période d’essai)</span>
              ) : user?.planId === 'pro' || user?.planId === 'starter' ? (
                <span className="text-[#0F766E] font-medium">
                  {user.planId === 'pro' ? 'Offre professionnelle active' : 'Offre de base active'}
                  {user.planExpiresAt
                    ? ` · renouvellement le ${new Date(user.planExpiresAt).toLocaleDateString('fr-FR')}`
                    : ''}
                </span>
              ) : user?.trial?.status === 'exempt' ? (
                <span>Accès permanent (exempté d’essai)</span>
              ) : user?.trial ? (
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

          <div className="relative w-full md:w-72 shrink-0">
            <Search
              className="w-4 h-4 text-[#6B888D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              strokeWidth={1.75}
            />
            <input
              type="search"
              value={tableFilter}
              onChange={(e) => setTableFilter(e.target.value)}
              placeholder="Filtrer les documents récents..."
              aria-label="Filtrer les documents récents"
              className={`${INPUT_CLASS} pl-9 bg-white`}
            />
          </div>
        </div>

        {/* Top KPI Row (4 cards with sparklines & tinted icon tiles) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {/* KPI 1: Documents générés */}
          <div className="flow-enter flow-card bg-white border border-[#DCE7E7] rounded-2xl p-4 sm:p-5 flex items-end justify-between gap-3">
            <div className="min-w-0 space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="w-7 h-7 rounded-lg bg-[#E2F5EE] text-[#0F766E] flex items-center justify-center shrink-0">
                  <FileText className="w-3.5 h-3.5" strokeWidth={1.9} />
                </span>
                <p className="text-xs font-medium text-[#527075] truncate">Documents générés</p>
              </div>
              <p className="font-display text-2xl font-bold text-[#0D2B30] tabular-nums tracking-[-0.02em]">
                {loading ? '—' : totalGenerations}
              </p>
              <p className="text-[11px] text-[#59777C] tabular-nums">
                {loading ? 'Chargement...' : `${last7DaysTotal} sur les 7 derniers jours`}
              </p>
            </div>
            <MiniSparkBars values={dailyBuckets.map((b) => b.count)} accent="emerald" />
          </div>

          {/* KPI 2: Taux de réussite */}
          <div className="flow-enter flow-enter-delay-1 flow-card bg-white border border-[#DCE7E7] rounded-2xl p-4 sm:p-5 flex items-end justify-between gap-3">
            <div className="min-w-0 space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="w-7 h-7 rounded-lg bg-[#E4F2F6] text-[#0D4A52] flex items-center justify-center shrink-0">
                  <FileCheck2 className="w-3.5 h-3.5" strokeWidth={1.9} />
                </span>
                <p className="text-xs font-medium text-[#527075] truncate">Taux de réussite</p>
              </div>
              <p className="font-display text-2xl font-bold text-[#0D2B30] tabular-nums tracking-[-0.02em]">
                {loading || successRate === null ? '—' : `${successRate} %`}
              </p>
              <p className="text-[11px] text-[#59777C] tabular-nums">
                {loading
                  ? 'Chargement...'
                  : `${completedDocs.length} réussi(s) · ${failedDocsCount} échec(s)`}
              </p>
            </div>
            <MiniSparkBars
              values={statusSparkValues}
              accent={failedDocsCount > 0 ? 'coral' : 'teal'}
            />
          </div>

          {/* KPI 3: Modèles enregistrés */}
          <div className="flow-enter flow-enter-delay-2 flow-card bg-white border border-[#DCE7E7] rounded-2xl p-4 sm:p-5 flex items-end justify-between gap-3">
            <div className="min-w-0 space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="w-7 h-7 rounded-lg bg-[#E2F5EE] text-[#059669] flex items-center justify-center shrink-0">
                  <FileCode2 className="w-3.5 h-3.5" strokeWidth={1.9} />
                </span>
                <p className="text-xs font-medium text-[#527075] truncate">Modèles enregistrés</p>
              </div>
              <p className="font-display text-2xl font-bold text-[#0D2B30] tabular-nums tracking-[-0.02em]">
                {loading ? '—' : templates.length}
              </p>
              <button
                type="button"
                onClick={() => navigate('/dashboard/templates?tab=catalog#templates-library')}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F766E] hover:text-[#0B3137] transition-colors"
              >
                <span>Ouvrir la bibliothèque</span>
                <ArrowRight className="w-3 h-3" strokeWidth={2} />
              </button>
            </div>
            <MiniSparkBars values={templateSparkValues} accent="emerald" />
          </div>

          {/* KPI 4: Clés API actives */}
          <div className="flow-enter flow-enter-delay-3 flow-card bg-white border border-[#DCE7E7] rounded-2xl p-4 sm:p-5 flex items-end justify-between gap-3">
            <div className="min-w-0 space-y-1.5">
              <div className="flex items-center gap-2">
                <span
                  className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                    activeKeysCount === 0 && !loading
                      ? 'bg-amber-100 text-amber-700'
                      : 'bg-[#E5F2F0] text-[#0D4A52]'
                  }`}
                >
                  <KeyRound className="w-3.5 h-3.5" strokeWidth={1.9} />
                </span>
                <p className="text-xs font-medium text-[#527075] truncate">Clés API actives</p>
              </div>
              <p className="font-display text-2xl font-bold text-[#0D2B30] tabular-nums tracking-[-0.02em]">
                {loading ? '—' : activeKeysCount}
              </p>
              <button
                type="button"
                onClick={() => navigate('/dashboard/settings#api-keys')}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F766E] hover:text-[#0B3137] transition-colors"
              >
                <span>
                  {revokedKeysCount > 0
                    ? `${revokedKeysCount} révoquée(s) · Gérer`
                    : 'Configurer les clés'}
                </span>
                <ArrowRight className="w-3 h-3" strokeWidth={2} />
              </button>
            </div>
            <MiniSparkBars
              values={[activeKeysCount, activeKeysCount > 0 ? 2 : 0, revokedKeysCount, activeKeysCount]}
              accent="teal"
            />
          </div>
        </div>

        {/* Middle Visual Analytics Bento (Gauge + Donut + 7-day Trend Area) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch flow-enter flow-enter-delay-1">
          {/* Card 1: Monthly Quota Semi-Circular Gauge */}
          <div className="lg:col-span-3 flow-card bg-white border border-[#DCE7E7] rounded-2xl p-5 flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-semibold text-[#0D2B30]">Quota mensuel</h3>
              <span className="text-[11px] font-mono text-[#59777C] tabular-nums">
                {monthlyUsed} / {monthlyQuota}
              </span>
            </div>

            <div className="text-center space-y-1">
              <p className="font-display text-3xl font-bold text-[#0D2B30] tabular-nums tracking-[-0.02em]">
                {usagePct} %
              </p>
              <SemiGauge percent={usagePct} warning={usagePct > 85} />
              <p className="text-xs text-[#59777C] tabular-nums">
                {remainingQuota} document{remainingQuota > 1 ? 's' : ''} restant
                {remainingQuota > 1 ? 's' : ''} ce mois
              </p>
            </div>

            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigate('/tarifs#comparatif')}
              className="w-full"
            >
              Comparer les offres
            </Button>
          </div>

          {/* Card 2: Source Distribution Donut */}
          <div className="lg:col-span-4 flow-card bg-white border border-[#DCE7E7] rounded-2xl p-5 flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-semibold text-[#0D2B30]">
                Répartition par source
              </h3>
              <span className="text-[11px] text-[#59777C] tabular-nums">
                {sourceBreakdown.total} doc(s)
              </span>
            </div>

            <div className="flex items-center gap-5">
              <div className="relative w-28 h-28 shrink-0 flex items-center justify-center">
                <svg viewBox="0 0 110 110" className="w-28 h-28 -rotate-90" aria-hidden="true">
                  <circle
                    cx="55"
                    cy="55"
                    r="42"
                    fill="none"
                    stroke="#E6EFEF"
                    strokeWidth="16"
                  />
                  {donutSegments.map((seg) => (
                    <circle
                      key={seg.label}
                      cx="55"
                      cy="55"
                      r="42"
                      fill="none"
                      stroke={seg.color}
                      strokeWidth="16"
                      strokeDasharray={seg.dashArray}
                      strokeDashoffset={seg.dashOffset}
                      className="transition-[stroke-dasharray,stroke-dashoffset] duration-700 ease-out"
                    />
                  ))}
                </svg>
                <div className="absolute text-center">
                  <p className="font-display text-base font-bold text-[#0D2B30] tabular-nums leading-none">
                    {sourceBreakdown.total}
                  </p>
                  <p className="text-[10px] text-[#59777C] mt-0.5">total</p>
                </div>
              </div>

              <div className="flex-1 min-w-0 space-y-2.5">
                {sourceBreakdown.items.map((item) => (
                  <div key={item.label} className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="text-[#274B51] truncate">{item.label}</span>
                    </div>
                    <span className="font-mono font-semibold text-[#0D2B30] tabular-nums shrink-0">
                      {item.pct} %
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-[#EAF1F1] flex items-center justify-between text-xs">
              <span className="text-[#59777C]">HTML, Modèles JSON et URL REST</span>
              <button
                type="button"
                onClick={() => navigate('/dashboard/generate#generator-source')}
                className="font-semibold text-[#0F766E] hover:text-[#0B3137] transition-colors whitespace-nowrap"
              >
                Nouveau PDF
              </button>
            </div>
          </div>

          {/* Card 3: 7-Day Activity Area Chart */}
          <div className="lg:col-span-5 flow-card bg-white border border-[#DCE7E7] rounded-2xl p-5 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-sm font-semibold text-[#0D2B30]">
                  Activité des 7 derniers jours
                </h3>
                <p className="text-[11px] text-[#59777C] mt-0.5">
                  Volume quotidien de documents générés
                </p>
              </div>
              <span className="font-mono text-xs font-semibold text-[#0F766E] tabular-nums">
                {last7DaysTotal} PDF
              </span>
            </div>

            <div className="relative">
              <svg
                viewBox={`0 0 ${chartGeometry.width} ${chartGeometry.height}`}
                className="w-full h-36 overflow-visible"
                role="img"
                aria-label="Graphique d'activité sur 7 jours"
              >
                <defs>
                  <linearGradient id="flowpdfAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10B981" stopOpacity="0.28" />
                    <stop offset="100%" stopColor="#10B981" stopOpacity="0.01" />
                  </linearGradient>
                </defs>

                {[0.25, 0.5, 0.75, 1].map((step) => {
                  const y = chartGeometry.padTop + chartGeometry.innerH * (1 - step);
                  return (
                    <line
                      key={step}
                      x1="12"
                      y1={y}
                      x2={chartGeometry.width - 12}
                      y2={y}
                      stroke="#E3ECEC"
                      strokeDasharray="3 3"
                    />
                  );
                })}

                {chartGeometry.areaPath && (
                  <path d={chartGeometry.areaPath} fill="url(#flowpdfAreaGrad)" />
                )}
                {chartGeometry.linePath && (
                  <path
                    d={chartGeometry.linePath}
                    fill="none"
                    stroke="#0F766E"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  />
                )}

                {chartGeometry.pts.map((pt, idx) => (
                  <g key={idx}>
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={pt.count === chartGeometry.peak?.count && pt.count > 0 ? 4.5 : 3}
                      fill={pt.count === chartGeometry.peak?.count && pt.count > 0 ? '#0B3137' : '#10B981'}
                      stroke="#FFFFFF"
                      strokeWidth="1.5"
                    />
                    <text
                      x={pt.x}
                      y={chartGeometry.height - 1}
                      textAnchor="middle"
                      fontSize="10"
                      fill="#59777C"
                    >
                      {pt.label}
                    </text>
                  </g>
                ))}

                {chartGeometry.peak && chartGeometry.peak.count > 0 && (
                  <g
                    transform={`translate(${Math.min(
                      chartGeometry.width - 74,
                      Math.max(6, chartGeometry.peak.x - 32)
                    )}, ${Math.max(0, chartGeometry.peak.y - 26)})`}
                  >
                    <rect width="64" height="19" rx="6" fill="#0B3137" />
                    <text
                      x="32"
                      y="13"
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="600"
                      fill="#FFFFFF"
                    >
                      Pic : {chartGeometry.peak.count} PDF
                    </text>
                  </g>
                )}
              </svg>
            </div>
          </div>
        </div>

        {/* Bottom Highlight Row (AeuxGlobal bottom motif: 2 stacked metric banners + rich petrol CTA card) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch flow-enter flow-enter-delay-2">
          <div className="lg:col-span-6 grid grid-cols-1 gap-4">
            {/* Dark Petrol Performance Banner */}
            <div className="flow-card-dark bg-[#0B3137] text-white rounded-2xl px-5 py-4 flex items-center gap-4">
              <RingProgress
                percent={
                  avgDuration === null ? 0 : Math.max(12, Math.min(100, Math.round(100 - avgDuration / 40)))
                }
                valueLabel={avgDuration === null ? '—' : `${avgDuration}`}
                dark
              />
              <div className="min-w-0 flex-1">
                <h3 className="font-display text-sm font-semibold text-white">
                  Temps moyen de rendu (ms)
                </h3>
                <p className="text-xs text-[#9CC4C8] mt-0.5 leading-relaxed">
                  {avgDuration === null
                    ? 'Lancez une première génération pour mesurer la latence Chromium.'
                    : `Latence moyenne de ${avgDuration} ms sur vos ${generations.length} derniers documents.`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/dashboard/history#history-table')}
                aria-label="Consulter l'historique détaillé"
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 active:scale-95 text-white transition-all duration-200 shrink-0"
              >
                <ArrowUpRight className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>

            {/* Soft Mint Availability Banner */}
            <div className="flow-card bg-[#E5F2EE] border border-[#CBE2DC] text-[#0D2B30] rounded-2xl px-5 py-4 flex items-center gap-4">
              <RingProgress
                percent={availabilityPct}
                valueLabel={completedDocs.length === 0 ? '—' : `${availabilityPct}%`}
              />
              <div className="min-w-0 flex-1">
                <h3 className="font-display text-sm font-semibold text-[#0D2B30]">
                  Fichiers disponibles au téléchargement
                </h3>
                <p className="text-xs text-[#43686D] mt-0.5 leading-relaxed">
                  {completedDocs.length === 0
                    ? 'Aucun fichier temporaire actif pour le moment.'
                    : `${availableDocsCount} document(s) prêt(s) sur ${completedDocs.length} généré(s) avec succès.`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/dashboard/history?status=completed&availability=active#history-table')}
                aria-label="Voir les fichiers disponibles"
                className="p-2 rounded-xl bg-white hover:bg-[#F3F8F8] active:scale-95 text-[#0D4A52] border border-[#CBE2DC] transition-all duration-200 shrink-0"
              >
                <ArrowUpRight className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>
          </div>

          {/* Rich Emerald-Petrol Action Banner */}
          <div className="lg:col-span-6 flow-card-dark bg-gradient-to-br from-[#0B3137] via-[#0E4A50] to-[#126B5D] text-white rounded-2xl p-6 flex flex-col justify-between gap-5 relative overflow-hidden">
            <div className="flex items-start justify-between gap-4 relative z-10">
              <div className="space-y-2 max-w-md">
                <p className="text-xs font-medium text-[#7FE3CB]">API REST &amp; Automatisation n8n</p>
                <h3 className="font-display text-xl font-bold tracking-[-0.02em] leading-snug text-balance">
                  Connectez vos workflows et générez vos PDF en flux binaire
                </h3>
                <p className="text-xs text-[#BEE2DF] leading-relaxed">
                  Copiez nos requêtes cURL prêtes pour n8n ou utilisez nos 6 modèles professionnels
                  avec variables JSON dynamiques.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/dashboard/api-docs#overview')}
                aria-label="Ouvrir la documentation API"
                className="p-2.5 rounded-xl bg-white/10 hover:bg-white/20 active:scale-95 text-white transition-all duration-200 shrink-0"
              >
                <ArrowUpRight className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 relative z-10">
              <button
                type="button"
                onClick={() => navigate('/dashboard/generate#generator-source')}
                className="h-9 px-4 rounded-xl bg-white text-[#0B3137] hover:bg-[#E7F5F2] active:scale-[0.98] text-xs font-semibold inline-flex items-center gap-1.5 transition-all duration-200 whitespace-nowrap"
              >
                <FilePlus2 className="w-3.5 h-3.5" strokeWidth={1.9} />
                <span>Générer un PDF</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('/dashboard/api-docs#n8n')}
                className="h-9 px-4 rounded-xl bg-white/12 hover:bg-white/20 active:scale-[0.98] border border-white/20 text-white text-xs font-medium inline-flex items-center gap-1.5 transition-all duration-200 whitespace-nowrap"
              >
                <BookOpen className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Documentation cURL &amp; n8n</span>
              </button>
            </div>
          </div>
        </div>

        {/* Operational Workspace Row: Recent Generations Table + Formats & Quick Actions */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start flow-enter flow-enter-delay-3">
          <SectionCard
            title="Générations récentes"
            className="lg:col-span-2"
            noPadding
            headerRight={
              <button
                type="button"
                onClick={() => navigate('/dashboard/history#history-table')}
                className="text-xs font-semibold text-[#0F766E] hover:text-[#0B3137] transition-colors"
              >
                Tout afficher
              </button>
            }
          >
            {loading ? (
              <div className="p-4 space-y-2.5">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n} className="h-9 bg-[#EAF2F2] rounded-xl animate-pulse" />
                ))}
              </div>
            ) : filteredGenerations.length === 0 ? (
              <EmptyState
                icon={<FileText className="w-4 h-4" strokeWidth={1.75} />}
                title={
                  tableFilter.trim()
                    ? 'Aucun document correspondant'
                    : 'Aucun PDF généré pour le moment'
                }
                description={
                  tableFilter.trim()
                    ? 'Essayez un autre mot-clé ou effacez le filtre.'
                    : 'Utilisez un modèle enregistré ou envoyez du HTML brut pour générer votre premier document.'
                }
                action={
                  tableFilter.trim() ? (
                    <Button variant="secondary" size="sm" onClick={() => setTableFilter('')}>
                      Effacer le filtre
                    </Button>
                  ) : (
                    <Button variant="primary" size="sm" onClick={() => navigate('/dashboard/generate#generator-source')}>
                      <FilePlus2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>Générer un premier PDF</span>
                    </Button>
                  )
                }
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#DCE7E7] bg-[#F5F9F9] text-[11px] font-medium text-[#527075]">
                      <th className="py-2.5 px-4 font-medium">Document</th>
                      <th className="py-2.5 px-4 font-medium">Source</th>
                      <th className="py-2.5 px-4 font-medium text-right">Taille</th>
                      <th className="py-2.5 px-4 font-medium text-right">Durée</th>
                      <th className="py-2.5 px-4 font-medium text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAF1F1] text-xs">
                    {filteredGenerations.map((gen) => (
                      <tr key={gen.id} className="hover:bg-[#F7FAFA] transition-colors">
                        <td className="py-2.5 px-4">
                          <p className="text-sm font-medium text-[#0D2B30] truncate max-w-[220px]">
                            {gen.title}
                          </p>
                          <p className="text-[11px] text-[#59777C] font-mono truncate max-w-[220px]">
                            {gen.fileName}
                          </p>
                        </td>
                        <td className="py-2.5 px-4 text-[#3F6368] whitespace-nowrap">
                          {gen.sourceType === 'template'
                            ? 'Modèle'
                            : gen.sourceType === 'url'
                              ? 'URL'
                              : 'HTML direct'}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-[#3F6368] tabular-nums whitespace-nowrap">
                          {formatBytes(gen.fileSizeBytes)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-[#3F6368] tabular-nums whitespace-nowrap">
                          {gen.durationMs} ms
                        </td>
                        <td className="py-2.5 px-4 text-right whitespace-nowrap">
                          {gen.status === 'failed' ? (
                            <span className="text-red-600 font-medium">Échec</span>
                          ) : gen.isExpired ? (
                            <span className="text-[#78969B]">Expiré</span>
                          ) : (
                            <div className="inline-flex items-center gap-2.5">
                              <button
                                type="button"
                                onClick={() => setPreviewDoc(gen)}
                                title="Aperçu intégré"
                                className="inline-flex items-center gap-1 font-medium text-[#3F6368] hover:text-[#0B3137]"
                              >
                                <Eye className="w-3.5 h-3.5" strokeWidth={1.75} />
                                <span>Aperçu</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDownload(gen)}
                                className="inline-flex items-center gap-1 font-semibold text-[#0F766E] hover:text-[#0B3137]"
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

          <div className="space-y-5">
            {/* Horizontal Format Distribution Bars (Image 2 right column motif) */}
            <SectionCard title="Formats utilisés">
              <div className="space-y-3">
                {formatBreakdown.map((item) => (
                  <div key={item.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#274B51] font-medium">{item.label}</span>
                      <span className="font-mono text-[#0D2B30] font-semibold tabular-nums">
                        {item.count}
                      </span>
                    </div>
                    <div className="h-2 bg-[#E8F1F1] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#0F766E] rounded-full transition-[width] duration-700 ease-out"
                        style={{ width: `${item.widthPct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </SectionCard>

            {/* Quick Actions */}
            <SectionCard title="Actions rapides" noPadding>
              <div className="divide-y divide-[#EAF1F1]">
                {quickActions.map((action) => {
                  const Icon = action.icon;
                  return (
                    <button
                      key={action.path}
                      type="button"
                      onClick={() => navigate(action.path)}
                      className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-[#F5F9F9] transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-8 h-8 rounded-xl bg-[#E6F3F0] text-[#0D4A52] flex items-center justify-center shrink-0">
                          <Icon className="w-4 h-4" strokeWidth={1.75} />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-[#0D2B30] truncate">{action.label}</p>
                          <p className="text-[11px] text-[#59777C] truncate">{action.sub}</p>
                        </div>
                      </div>
                      <ArrowRight className="w-3.5 h-3.5 text-[#78969B] shrink-0" strokeWidth={1.75} />
                    </button>
                  );
                })}
              </div>
            </SectionCard>
          </div>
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
