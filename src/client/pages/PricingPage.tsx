import { ArrowRight, Check } from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout.tsx';
import { AlertBanner, Button } from '../components/ui/Primitives.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useRouter } from '../lib/router.tsx';

interface PlanCard {
  id: string;
  name: string;
  statusLabel: string;
  priceDisplay: string;
  subLabel: string;
  description: string;
  features: string[];
  highlighted?: boolean;
  actionType: 'trial' | 'coming_soon' | 'quote';
}

const PLANS: PlanCard[] = [
  {
    id: 'trial',
    name: 'Essai gratuit',
    statusLabel: 'Actif pendant 7 jours',
    priceDisplay: '7 jours gratuits',
    subLabel: 'Sans carte bancaire',
    description:
      'Accédez à l’ensemble de la plateforme dès l’inscription pour valider vos modèles et votre intégration API.',
    features: [
      'Génération HTML brut et modèles JSON',
      'Rendu Puppeteer / Chromium',
      'Aperçu PDF intégré et téléchargement',
      'Clés API REST et compatibilité n8n',
    ],
    highlighted: true,
    actionType: 'trial',
  },
  {
    id: 'starter',
    name: 'Offre de base',
    statusLabel: 'Bientôt disponible',
    priceDisplay: 'Bientôt disponible',
    subLabel: 'Facturation mensuelle à venir',
    description:
      'Pensée pour les indépendants, développeurs et projets produisant des documents PDF réguliers.',
    features: [
      'Modèles HTML réutilisables',
      'Clés API dédiées et historique complet',
      'Support des formats A4, Letter, Legal',
      'Quota mensuel adapté aux petits volumes',
    ],
    actionType: 'coming_soon',
  },
  {
    id: 'pro',
    name: 'Offre professionnelle',
    statusLabel: 'Bientôt disponible',
    priceDisplay: 'Bientôt disponible',
    subLabel: 'Facturation mensuelle à venir',
    description:
      'Conçue pour les équipes SaaS, agences et workflows automatisés n8n générant factures et rapports.',
    features: [
      'Volumes mensuels étendus',
      'Webhooks et options PDF avancées à venir',
      'Gestion multi-modèles et journaux d’audit',
      'Support prioritaire',
    ],
    actionType: 'coming_soon',
  },
  {
    id: 'enterprise',
    name: 'Offre entreprise',
    statusLabel: 'Sur devis',
    priceDisplay: 'Sur devis',
    subLabel: 'Déploiement & quotas dédiés',
    description:
      'Adaptée aux organisations ayant des exigences spécifiques d’hébergement, de rétention ou de volume.',
    features: [
      'Instance dédiée ou auto-hébergée',
      'Quotas et durée de rétention sur mesure',
      'Administration avancée des utilisateurs',
      'Accompagnement technique dédié',
    ],
    actionType: 'quote',
  },
];

export function PricingPage() {
  const { user } = useAuth();
  const { navigate } = useRouter();
  const trialTarget = user ? '/dashboard' : '/register';

  return (
    <PublicLayout>
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-14">
          <p className="text-xs font-medium text-blue-700">Tarifs et offres</p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-[-0.025em] text-slate-900 mt-2 max-w-3xl text-balance">
            Démarrez gratuitement pendant 7 jours avant la mise en ligne des paiements
          </h1>
          <p className="text-sm sm:text-base text-slate-600 mt-3 max-w-2xl leading-relaxed">
            Aucun moyen de paiement n’est requis aujourd’hui. Testez librement FlowPDF sur vos
            propres modèles HTML et appels API.
          </p>

          <div className="mt-6 max-w-3xl">
            <AlertBanner variant="info" title="Information sur les paiements">
              Les paiements seront disponibles prochainement. Profitez actuellement de l’essai
              gratuit de 7 jours.
            </AlertBanner>
          </div>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 items-stretch">
          {PLANS.map((plan) => (
            <div
              key={plan.id}
              className={`bg-white rounded-[10px] p-6 flex flex-col justify-between gap-6 ${
                plan.highlighted
                  ? 'border-2 border-blue-600'
                  : 'border border-slate-200'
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
                  <p className="font-display text-xl font-bold text-slate-900 tabular-nums">
                    {plan.priceDisplay}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">{plan.subLabel}</p>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">{plan.description}</p>

                <ul className="space-y-2.5 text-xs text-slate-700">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <Check className="w-3.5 h-3.5 text-blue-600 shrink-0 mt-0.5" strokeWidth={2} />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-2">
                {plan.actionType === 'trial' ? (
                  <Button
                    variant="primary"
                    size="md"
                    onClick={() => navigate(trialTarget)}
                    className="w-full"
                  >
                    <span>Commencer gratuitement</span>
                    <ArrowRight className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                  </Button>
                ) : (
                  <Button
                    variant="secondary"
                    size="md"
                    disabled
                    className="w-full"
                  >
                    <span>{plan.actionType === 'quote' ? 'Sur devis — Bientôt' : 'Bientôt disponible'}</span>
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
    </PublicLayout>
  );
}
