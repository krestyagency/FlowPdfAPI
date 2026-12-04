import { ArrowRight, Check, Minus } from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout.tsx';
import { AlertBanner, Button } from '../components/ui/Primitives.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useRouter } from '../lib/router.tsx';

interface PlanCard {
  id: string;
  name: string;
  statusLabel: string;
  priceDisplay: string;
  pricePeriod?: string;
  subLabel: string;
  description: string;
  advantageHeader?: string;
  features: string[];
  highlighted?: boolean;
  ctaLabel: string;
  actionType: 'trial' | 'quote';
}

const PLANS: PlanCard[] = [
  {
    id: 'trial',
    name: 'Essai gratuit',
    statusLabel: 'Découverte · 7 jours',
    priceDisplay: '0 $',
    pricePeriod: '/ 7 jours',
    subLabel: 'Sans carte bancaire requise',
    description:
      'Testez l’ensemble du moteur FlowPDF dès votre inscription pour valider vos gabarits et votre API.',
    features: [
      'Accès complet pendant 7 jours',
      'HTML vers PDF & URL vers PDF (Chromium)',
      '6 modèles professionnels prêts à l’emploi',
      'Clé API REST compatible cURL et n8n',
    ],
    ctaLabel: 'Commencer gratuitement',
    actionType: 'trial',
  },
  {
    id: 'starter',
    name: 'Offre de base',
    statusLabel: 'Indépendants & freelances',
    priceDisplay: '6 $',
    pricePeriod: '/ mois',
    subLabel: 'Facturation mensuelle · Sans engagement',
    description:
      'L’essentiel pour automatiser vos factures, devis et attestations sans complexité technique.',
    advantageHeader: 'Inclus par rapport à l’essai gratuit :',
    features: [
      'Jusqu’à 1 000 PDF générés par mois',
      'Jusqu’à 10 modèles HTML/CSS personnalisés',
      '2 clés API REST dédiées (n8n, Make, backend)',
      'Formats A4, Letter, Legal · Portrait & Paysage',
      'Historique des générations & liens de partage 24 h',
      'Support standard par e-mail',
    ],
    ctaLabel: 'Démarrer l’essai 7 jours',
    actionType: 'trial',
  },
  {
    id: 'pro',
    name: 'Offre professionnelle',
    statusLabel: 'Recommandée · Équipes & SaaS',
    priceDisplay: '9 $',
    pricePeriod: '/ mois',
    subLabel: 'Seulement +3 $/mois pour 5× plus de volume',
    description:
      'Conçue pour les agences, éditeurs SaaS et workflows n8n intensifs qui veulent zéro limite de modèles.',
    advantageHeader: 'Tout ce qui est dans l’Offre de base, avec en plus :',
    features: [
      'Jusqu’à 5 000 PDF / mois (5× le quota de base)',
      'Modèles HTML/CSS illimités & bibliothèque complète',
      'Clés API REST illimitées par projet ou client',
      'Historique étendu & relance de documents en 1 clic',
      'Journaux d’audit complets & protection SSRF avancée',
      'Support prioritaire & aide à l’intégration n8n',
    ],
    highlighted: true,
    ctaLabel: 'Démarrer l’essai 7 jours',
    actionType: 'trial',
  },
  {
    id: 'enterprise',
    name: 'Offre entreprise',
    statusLabel: 'Volume & sur-mesure',
    priceDisplay: 'Sur devis',
    subLabel: 'Déploiement & quotas dédiés',
    description:
      'Adaptée aux organisations ayant des exigences spécifiques d’hébergement, de rétention ou de volume.',
    advantageHeader: 'Au-delà de l’Offre professionnelle :',
    features: [
      'Plus de 25 000 PDF / mois sur mesure',
      'Instance dédiée ou auto-hébergée (Docker)',
      'Administration multi-utilisateurs & rôles',
      'Accompagnement technique & SLA dédié',
    ],
    ctaLabel: 'Nous contacter',
    actionType: 'quote',
  },
];

interface ComparisonRow {
  label: string;
  starter: string | boolean;
  pro: string | boolean;
  proHighlight?: boolean;
}

const COMPARISON_ROWS: ComparisonRow[] = [
  { label: 'Volume mensuel de PDF', starter: '1 000 PDF / mois', pro: '5 000 PDF / mois', proHighlight: true },
  { label: 'Modèles HTML/CSS personnalisés', starter: 'Jusqu’à 10 modèles', pro: 'Illimités', proHighlight: true },
  { label: 'Bibliothèque de 6 modèles prêts à l’emploi', starter: true, pro: true },
  { label: 'Clés API REST (cURL, n8n, backend)', starter: '2 clés actives', pro: 'Illimitées', proHighlight: true },
  { label: 'Génération HTML, URL publique & Modèle JSON', starter: true, pro: true },
  { label: 'Formats A4, Letter, Legal · Portrait & Paysage', starter: true, pro: true },
  { label: 'Réponse binaire directe (application/pdf) & JSON', starter: true, pro: true },
  { label: 'Journaux d’audit & traçabilité complète', starter: 'Basique', pro: 'Complet & détaillé', proHighlight: true },
  { label: 'Assistance & intégration n8n / API', starter: 'Standard (e-mail)', pro: 'Prioritaire', proHighlight: true },
];

export function PricingPage() {
  const { user } = useAuth();
  const { navigate } = useRouter();
  const trialTarget = user ? '/dashboard' : '/register';

  const renderComparisonCell = (value: string | boolean, highlight?: boolean) => {
    if (typeof value === 'boolean') {
      return value ? (
        <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-emerald-50 text-emerald-700">
          <Check className="w-3.5 h-3.5" strokeWidth={2.2} />
        </span>
      ) : (
        <Minus className="w-4 h-4 text-slate-300 mx-auto" />
      );
    }
    return (
      <span className={highlight ? 'font-semibold text-blue-700' : 'text-slate-700'}>{value}</span>
    );
  };

  return (
    <PublicLayout>
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-14">
          <p className="text-xs font-medium text-blue-700">Tarifs transparents</p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-[-0.025em] text-slate-900 mt-2 max-w-3xl text-balance">
            Des offres simples à partir de 6 $/mois, précédées de 7 jours d’essai gratuit
          </h1>
          <p className="text-sm sm:text-base text-slate-600 mt-3 max-w-2xl leading-relaxed">
            Commencez gratuitement pendant 7 jours sans carte bancaire, puis choisissez le palier
            adapté à votre volume de documents PDF.
          </p>

          <div className="mt-6 max-w-3xl">
            <AlertBanner variant="info" title="Essai gratuit actif · Paiement en ligne bientôt disponible">
              Aucun moyen de paiement n’est demandé aujourd’hui : votre compte bénéficie
              immédiatement de 7 jours d’essai gratuit avant l’activation de la facturation en ligne.
            </AlertBanner>
          </div>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
        {/* 4 Plan Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 items-stretch">
          {PLANS.map((plan) => (
            <div
              key={plan.id}
              className={`bg-white rounded-[10px] p-6 flex flex-col justify-between gap-6 ${
                plan.highlighted ? 'border-2 border-blue-600' : 'border border-slate-200'
              }`}
            >
              <div className="space-y-4">
                <div className="space-y-1">
                  <p
                    className={`text-xs font-medium ${
                      plan.highlighted ? 'text-blue-700' : 'text-slate-500'
                    }`}
                  >
                    {plan.statusLabel}
                  </p>
                  <h2 className="font-display text-lg font-bold text-slate-900">{plan.name}</h2>
                </div>

                <div className="pb-4 border-b border-slate-100">
                  <div className="flex items-baseline gap-1.5">
                    <span className="font-display text-3xl font-bold text-slate-900 tabular-nums">
                      {plan.priceDisplay}
                    </span>
                    {plan.pricePeriod && (
                      <span className="text-xs font-medium text-slate-500">{plan.pricePeriod}</span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-1">{plan.subLabel}</p>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">{plan.description}</p>

                <div className="space-y-2.5">
                  {plan.advantageHeader && (
                    <p className="text-[11px] font-semibold text-slate-900">
                      {plan.advantageHeader}
                    </p>
                  )}
                  <ul className="space-y-2 text-xs text-slate-700">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2">
                        <Check className="w-3.5 h-3.5 text-blue-600 shrink-0 mt-0.5" strokeWidth={2} />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="pt-2">
                {plan.actionType === 'trial' ? (
                  <Button
                    variant={plan.highlighted || plan.id === 'trial' ? 'primary' : 'secondary'}
                    size="md"
                    onClick={() => navigate(trialTarget)}
                    className="w-full"
                  >
                    <span>{plan.ctaLabel}</span>
                    <ArrowRight className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                  </Button>
                ) : (
                  <Button variant="secondary" size="md" disabled className="w-full">
                    <span>Sur devis — Bientôt</span>
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Comparison Table: Offre de base (6 $) vs Offre professionnelle (9 $) */}
        <div className="bg-white border border-slate-200 rounded-[10px] overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                Comparatif détaillé : Offre de base vs Offre professionnelle
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Visualisez clairement les avantages inclus dans l’Offre professionnelle pour 3 $/mois de plus.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  <th className="py-3 px-6 font-semibold text-slate-600">Fonctionnalité / Quota</th>
                  <th className="py-3 px-6 font-semibold text-slate-900 text-center whitespace-nowrap">
                    Offre de base · 6 $/mois
                  </th>
                  <th className="py-3 px-6 font-semibold text-blue-700 text-center whitespace-nowrap bg-blue-50/50">
                    Offre professionnelle · 9 $/mois
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {COMPARISON_ROWS.map((row) => (
                  <tr key={row.label} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-6 text-slate-700 font-medium">{row.label}</td>
                    <td className="py-3 px-6 text-center whitespace-nowrap">
                      {renderComparisonCell(row.starter)}
                    </td>
                    <td className="py-3 px-6 text-center whitespace-nowrap bg-blue-50/25">
                      {renderComparisonCell(row.pro, row.proHighlight)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
