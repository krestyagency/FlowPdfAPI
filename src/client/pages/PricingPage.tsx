import { useEffect, useState } from 'react';
import { ArrowRight, Check, Copy, Minus, X } from 'lucide-react';
import { PRICING_FAQ } from '../../server/seo/seoConfig.ts';
import { AppLink } from '../components/AppLink.tsx';
import { PublicLayout } from '../components/PublicLayout.tsx';
import { SasPayCheckoutModal } from '../components/SasPayCheckoutModal.tsx';
import { AlertBanner, Button } from '../components/ui/Primitives.tsx';
import { RevealText } from '../components/ui/RevealText.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { apiRequest } from '../lib/api.ts';
import { useRouter } from '../lib/router.tsx';
import type { SasPayPlanId, SasPayStatusResponse } from '../types.ts';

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
  actionType: 'trial' | 'subscribe' | 'quote';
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
      'Testez l’ensemble du moteur FlowPDF API dès votre inscription pour valider vos gabarits et votre API.',
    features: [
      'Accès complet pendant 7 jours',
      'HTML vers PDF & URL vers PDF (Chromium)',
      '20 modèles professionnels prêts à l’emploi',
      'Clé API REST compatible cURL et n8n',
    ],
    ctaLabel: 'Démarrer l’essai gratuit',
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
    ctaLabel: 'Prendre cette offre',
    actionType: 'subscribe',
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
    ctaLabel: 'Prendre cette offre',
    actionType: 'subscribe',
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
    ctaLabel: 'Demander un devis',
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
  { label: 'Bibliothèque de 20 modèles prêts à l’emploi', starter: true, pro: true },
  { label: 'Clés API REST (cURL, n8n, backend)', starter: '2 clés actives', pro: 'Illimitées', proHighlight: true },
  { label: 'Génération HTML, URL publique & Modèle JSON', starter: true, pro: true },
  { label: 'Formats A4, Letter, Legal · Portrait & Paysage', starter: true, pro: true },
  { label: 'Réponse binaire directe (application/pdf) & JSON', starter: true, pro: true },
  { label: 'Journaux d’audit & traçabilité complète', starter: 'Basique', pro: 'Complet & détaillé', proHighlight: true },
  { label: 'Assistance & intégration n8n / API', starter: 'Standard (e-mail)', pro: 'Prioritaire', proHighlight: true },
];

export function PricingPage() {
  const { user } = useAuth();
  const { notify } = useToast();
  const { navigate } = useRouter();
  const [selectedOfferModal, setSelectedOfferModal] = useState<PlanCard | null>(null);
  const [checkoutPlanId, setCheckoutPlanId] = useState<SasPayPlanId | null>(null);
  const [saspayStatus, setSaspayStatus] = useState<SasPayStatusResponse | null>(null);
  const trialTarget = user ? '/dashboard#overview' : '/register#register-form';

  useEffect(() => {
    apiRequest<SasPayStatusResponse>('/api/payments/saspay/status')
      .then((res) => setSaspayStatus(res))
      .catch(() => {});
  }, []);

  const handlePlanAction = (plan: PlanCard) => {
    if (plan.actionType === 'trial') {
      navigate(trialTarget);
      return;
    }

    if (plan.actionType === 'subscribe') {
      if (!user) {
        navigate(`/register?plan=${plan.id}#register-form`);
        return;
      }
      if (plan.id === 'starter' || plan.id === 'pro') {
        setCheckoutPlanId(plan.id);
        return;
      }
    }

    setSelectedOfferModal(plan);
  };

  const handleCopyContact = async () => {
    try {
      await navigator.clipboard.writeText('contact@flowpdf.app');
      notify('Adresse e-mail copiée', 'success', 'contact@flowpdf.app');
    } catch {
      notify('Adresse de contact', 'info', 'contact@flowpdf.app');
    }
  };

  const renderComparisonCell = (value: string | boolean, highlight?: boolean) => {
    if (typeof value === 'boolean') {
      return value ? (
        <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#E2F5EE] text-[#0F766E]">
          <Check className="w-3.5 h-3.5" strokeWidth={2.2} />
        </span>
      ) : (
        <Minus className="w-4 h-4 text-[#A4BFC2] mx-auto" />
      );
    }
    return (
      <span className={highlight ? 'font-semibold text-[#0F766E]' : 'text-[#274B51]'}>{value}</span>
    );
  };

  return (
    <PublicLayout>
      <section className="bg-white border-b border-[#DCE7E7]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-14 text-center">
          <RevealText immediate delay={0}>
            <p className="text-xs font-semibold text-[#0F766E]">Tarifs transparents</p>
          </RevealText>
          <RevealText immediate delay={80}>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-[-0.025em] text-[#0D2B30] mt-2 max-w-3xl mx-auto text-balance">
              Des offres simples à partir de 6 $/mois, précédées de 7 jours d’essai gratuit
            </h1>
          </RevealText>
          <RevealText immediate delay={160}>
            <p className="text-sm sm:text-base text-[#4B6B70] mt-3 max-w-2xl mx-auto leading-relaxed">
              Commencez gratuitement pendant 7 jours sans carte bancaire, puis choisissez le palier
              adapté à votre volume de documents PDF.
            </p>
          </RevealText>

          <RevealText immediate delay={230}>
            <div className="mt-6 max-w-3xl mx-auto text-left">
              {user?.role === 'admin' ? (
                <AlertBanner variant="info" title="Compte administrateur · Accès permanent actif">
                  Votre compte administrateur dispose d’un accès complet sans période d’essai.
                  Les formules ci-dessous s’appliquent aux comptes utilisateurs standards.
                </AlertBanner>
              ) : saspayStatus?.configured ? (
                <AlertBanner variant="info" title="Essai gratuit 7 jours · Paiement en ligne via SasPay">
                  Démarrez gratuitement pendant 7 jours sans carte bancaire, ou passez directement à
                  l’Offre de base ou professionnelle par Mobile Money et carte bancaire via SasPay.
                </AlertBanner>
              ) : (
                <AlertBanner variant="info" title="Essai gratuit 7 jours · Paiement sécurisé SasPay">
                  Aucun moyen de paiement n’est demandé pour démarrer votre essai gratuit de 7 jours.
                  Les formules payantes s’activent ensuite via Mobile Money ou carte bancaire avec SasPay.
                </AlertBanner>
              )}
            </div>
          </RevealText>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
        <div id="plans" className="scroll-mt-24 space-y-8">
          <div className="max-w-2xl mx-auto text-center space-y-1.5">
            <RevealText>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0D2B30]">
                Des formules adaptées à votre volume
              </h2>
            </RevealText>
            <RevealText delay={90}>
              <p className="text-xs sm:text-sm text-[#59777C]">
                Passez de l’essai gratuit de 7 jours à l’Offre de base à 6 $/mois ou à l’Offre
                professionnelle à 9 $/mois.
              </p>
            </RevealText>
          </div>

          {/* 4 Plan Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 items-stretch">
            {PLANS.map((plan, idx) => (
              <div
                key={plan.id}
                style={{ animationDelay: `${idx * 65}ms` }}
                className={`flow-enter rounded-2xl p-6 flex flex-col justify-between gap-6 ${
                  plan.highlighted
                    ? 'flow-card-dark bg-[#0B3137] text-white border-2 border-[#0B3137] shadow-[0_14px_32px_rgba(7,33,38,0.16)]'
                    : 'flow-card bg-white text-[#0D2B30] border border-[#DCE7E7]'
                }`}
              >
                <div className="space-y-4">
                  <div className="space-y-1">
                    <p
                      className={`text-xs font-medium ${
                        plan.highlighted ? 'text-[#7FE3CB]' : 'text-[#59777C]'
                      }`}
                    >
                      {plan.statusLabel}
                    </p>
                    <h3
                      className={`font-display text-lg font-bold ${
                        plan.highlighted ? 'text-white' : 'text-[#0D2B30]'
                      }`}
                    >
                      {plan.name}
                    </h3>
                  </div>

                  <div
                    className={`pb-4 border-b ${
                      plan.highlighted ? 'border-white/15' : 'border-[#EAF1F1]'
                    }`}
                  >
                    <div className="flex items-baseline gap-1.5">
                      <span
                        className={`font-display text-3xl font-bold tabular-nums ${
                          plan.highlighted ? 'text-white' : 'text-[#0D2B30]'
                        }`}
                      >
                        {plan.priceDisplay}
                      </span>
                      {plan.pricePeriod && (
                        <span
                          className={`text-xs font-medium ${
                            plan.highlighted ? 'text-[#9CC4C8]' : 'text-[#59777C]'
                          }`}
                        >
                          {plan.pricePeriod}
                        </span>
                      )}
                    </div>
                    <p
                      className={`text-xs mt-1 ${
                        plan.highlighted ? 'text-[#9CC4C8]' : 'text-[#59777C]'
                      }`}
                    >
                      {plan.subLabel}
                    </p>
                  </div>

                  <p
                    className={`text-xs leading-relaxed ${
                      plan.highlighted ? 'text-[#D2ECEA]' : 'text-[#4B6B70]'
                    }`}
                  >
                    {plan.description}
                  </p>

                  <div className="space-y-2.5">
                    {plan.advantageHeader && (
                      <p
                        className={`text-[11px] font-semibold ${
                          plan.highlighted ? 'text-[#7FE3CB]' : 'text-[#0D2B30]'
                        }`}
                      >
                        {plan.advantageHeader}
                      </p>
                    )}
                    <ul
                      className={`space-y-2 text-xs ${
                        plan.highlighted ? 'text-[#EAF7F5]' : 'text-[#274B51]'
                      }`}
                    >
                      {plan.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2">
                          <Check
                            className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                              plan.highlighted ? 'text-[#34D399]' : 'text-[#0F766E]'
                            }`}
                            strokeWidth={2.2}
                          />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="pt-2">
                  {plan.actionType === 'trial' ? (
                    <AppLink
                      href={trialTarget}
                      className="w-full h-9 px-4 rounded-xl bg-[#0D4A52] hover:bg-[#0B3C43] active:scale-[0.98] text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-all duration-200 whitespace-nowrap"
                    >
                      <span>{plan.ctaLabel}</span>
                      <ArrowRight className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                    </AppLink>
                  ) : plan.highlighted ? (
                    <button
                      type="button"
                      onClick={() => handlePlanAction(plan)}
                      className="w-full h-9 px-4 rounded-xl bg-white text-[#0B3137] hover:bg-[#E7F5F2] active:scale-[0.98] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all duration-200 whitespace-nowrap"
                    >
                      <span>{plan.ctaLabel}</span>
                      <ArrowRight className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                    </button>
                  ) : (
                    <Button
                      variant="secondary"
                      size="md"
                      onClick={() => handlePlanAction(plan)}
                      className="w-full"
                    >
                      <span>{plan.ctaLabel}</span>
                      <ArrowRight className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Comparison Table: Offre de base (6 $) vs Offre professionnelle (9 $) */}
        <div id="comparatif" className="scroll-mt-24 flow-enter flow-enter-delay-2 bg-white border border-[#DCE7E7] rounded-2xl overflow-hidden">
          <div className="px-6 py-5 border-b border-[#DCE7E7] text-center">
            <RevealText>
              <h2 className="font-display text-lg font-bold text-[#0D2B30]">
                Comparatif détaillé : Offre de base vs Offre professionnelle
              </h2>
            </RevealText>
            <RevealText delay={90}>
              <p className="text-xs text-[#59777C] mt-1 max-w-xl mx-auto">
                Visualisez clairement les avantages inclus dans l’Offre professionnelle pour 3 $/mois de plus.
              </p>
            </RevealText>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F5F9F9] border-b border-[#DCE7E7]">
                  <th className="py-3 px-6 font-semibold text-[#527075]">Fonctionnalité / Quota</th>
                  <th className="py-3 px-6 font-semibold text-[#0D2B30] text-center whitespace-nowrap">
                    Offre de base · 6 $/mois
                  </th>
                  <th className="py-3 px-6 font-semibold text-[#0B3137] text-center whitespace-nowrap bg-[#E6F3F0]">
                    Offre professionnelle · 9 $/mois
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAF1F1]">
                {COMPARISON_ROWS.map((row) => (
                  <tr key={row.label} className="hover:bg-[#F7FAFA] transition-colors">
                    <td className="py-3 px-6 text-[#274B51] font-medium">{row.label}</td>
                    <td className="py-3 px-6 text-center whitespace-nowrap">
                      {renderComparisonCell(row.starter)}
                    </td>
                    <td className="py-3 px-6 text-center whitespace-nowrap bg-[#F2F9F7]">
                      {renderComparisonCell(row.pro, row.proHighlight)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* FAQ section matching FAQPage JSON-LD */}
        <section id="faq-tarifs" className="scroll-mt-24 space-y-5">
          <div className="max-w-2xl mx-auto text-center space-y-1.5">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0D2B30]">
              Questions fréquentes sur les tarifs FlowPDF API
            </h2>
            <p className="text-xs sm:text-sm text-[#59777C]">
              Toutes les réponses sur l’essai gratuit, les quotas API et la conservation des PDF.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {PRICING_FAQ.map((faq) => (
              <article
                key={faq.question}
                className="bg-white border border-[#DCE7E7] rounded-2xl p-5 space-y-2"
              >
                <h3 className="font-display text-sm font-semibold text-[#0D2B30]">
                  {faq.question}
                </h3>
                <p className="text-xs text-[#4B6B70] leading-relaxed">{faq.answer}</p>
              </article>
            ))}
          </div>
          <div className="text-center pt-2">
            <AppLink
              href="/documentation"
              className="text-xs font-semibold text-[#0F766E] hover:text-[#0B3137] hover:underline"
            >
              Consulter la documentation technique de l’API v1 →
            </AppLink>
          </div>
        </section>
      </section>

      {selectedOfferModal && (
        <div
          className="flow-backdrop-in fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#072126]/45 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="offer-modal-title"
          onClick={() => setSelectedOfferModal(null)}
        >
          <div
            className="flow-modal-in w-full max-w-md bg-white border border-[#DCE7E7] rounded-2xl p-6 space-y-4 shadow-[0_16px_40px_rgba(7,33,38,0.18)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold text-[#0F766E]">
                  {selectedOfferModal.actionType === 'quote'
                    ? 'Offre sur mesure'
                    : 'Sélection de votre offre'}
                </p>
                <h3 id="offer-modal-title" className="font-display text-base font-bold text-[#0D2B30] mt-0.5">
                  {selectedOfferModal.name} · {selectedOfferModal.priceDisplay}
                  {selectedOfferModal.pricePeriod ? ` ${selectedOfferModal.pricePeriod}` : ''}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOfferModal(null)}
                aria-label="Fermer"
                className="p-1 -m-1 text-[#6B888D] hover:text-[#0D2B30] rounded transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {selectedOfferModal.actionType === 'quote' ? (
              <div className="space-y-3 text-xs text-[#4B6B70] leading-relaxed">
                <p>
                  Pour déployer l’<strong className="text-[#0D2B30]">Offre entreprise</strong> avec
                  quotas personnalisés, instance dédiée et SLA, contactez directement notre équipe :
                </p>
                <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#F3F8F8] border border-[#DCE7E7]">
                  <span className="font-mono text-xs font-medium text-[#0B3137]">
                    contact@flowpdf.app
                  </span>
                  <Button variant="secondary" size="sm" onClick={handleCopyContact}>
                    <Copy className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Copier</span>
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-3 text-xs text-[#4B6B70] leading-relaxed">
                <p>
                  Vous avez choisi l’<strong className="text-[#0D2B30]">{selectedOfferModal.name}</strong>{' '}
                  à <strong className="text-[#0D2B30]">{selectedOfferModal.priceDisplay}/mois</strong>.
                </p>
                <AlertBanner variant="info" title="Paiement en ligne bientôt disponible">
                  La facturation par carte bancaire est en cours d’activation. En attendant, votre
                  compte reste pleinement actif sur votre espace FlowPDF API.
                </AlertBanner>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#EAF1F1]">
              <Button variant="secondary" size="sm" onClick={() => setSelectedOfferModal(null)}>
                Fermer
              </Button>
            </div>
          </div>
        </div>
      )}

      {checkoutPlanId && (
        <SasPayCheckoutModal
          open={Boolean(checkoutPlanId)}
          planId={checkoutPlanId}
          onClose={() => setCheckoutPlanId(null)}
          onSuccess={() => {
            setCheckoutPlanId(null);
            navigate('/dashboard/settings#billing');
          }}
        />
      )}
    </PublicLayout>
  );
}
