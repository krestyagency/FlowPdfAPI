import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  CreditCard,
  ExternalLink,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { AppShell } from '../components/AppShell.tsx';
import { SasPayCheckoutModal } from '../components/SasPayCheckoutModal.tsx';
import {
  AlertBanner,
  Button,
  SectionCard,
} from '../components/ui/Primitives.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { apiRequest } from '../lib/api.ts';
import { useRouter } from '../lib/router.tsx';
import type { PaymentTransactionItem, SasPayPlanId } from '../types.ts';

interface FeedbackState {
  variant: 'success' | 'error' | 'info';
  message: string;
}

interface PlanOffer {
  id: SasPayPlanId;
  name: string;
  badge: string;
  priceUsd: string;
  quotaLabel: string;
  features: string[];
  highlighted?: boolean;
}

const SUBSCRIPTION_PLANS: PlanOffer[] = [
  {
    id: 'starter',
    name: 'Offre de base',
    badge: 'Indépendants & freelances',
    priceUsd: '6 $',
    quotaLabel: '1 000 PDF / mois',
    features: [
      'Jusqu’à 1 000 PDF générés par mois',
      'Jusqu’à 10 modèles HTML/CSS personnalisés',
      '2 clés API REST dédiées (n8n, Make, backend)',
      'Formats A4, Letter, Legal · Portrait & Paysage',
      'Support standard par e-mail',
    ],
  },
  {
    id: 'pro',
    name: 'Offre professionnelle',
    badge: 'Recommandée · Équipes & SaaS',
    priceUsd: '9 $',
    quotaLabel: '5 000 PDF / mois',
    highlighted: true,
    features: [
      'Jusqu’à 5 000 PDF / mois (5× le quota de base)',
      'Modèles HTML/CSS & clés API REST illimités',
      'Historique étendu & relance en 1 clic',
      'Journaux d’audit complets & protection SSRF',
      'Support prioritaire & intégration n8n',
    ],
  },
];

export function SubscriptionPage() {
  const { user, refreshUser } = useAuth();
  const { notify } = useToast();
  const { search, navigate } = useRouter();

  const [payments, setPayments] = useState<PaymentTransactionItem[]>([]);
  const [loadingPayments, setLoadingPayments] = useState(true);
  const [billingFeedback, setBillingFeedback] = useState<FeedbackState | null>(null);
  const [checkoutPlanId, setCheckoutPlanId] = useState<SasPayPlanId | null>(null);
  const [verifyingPaymentId, setVerifyingPaymentId] = useState<string | null>(null);

  const loadPayments = useCallback(async () => {
    try {
      const res = await apiRequest<{ payments: PaymentTransactionItem[] }>('/api/payments/saspay');
      setPayments(res.payments);
    } catch {
      // Ignore silent load errors when SasPay is not yet used
    } finally {
      setLoadingPayments(false);
    }
  }, []);

  useEffect(() => {
    loadPayments();
  }, [loadPayments]);

  const handleVerifyPayment = useCallback(
    async (txId: string) => {
      setVerifyingPaymentId(txId);
      setBillingFeedback(null);
      try {
        const res = await apiRequest<{
          payment: PaymentTransactionItem;
          fulfilledNow: boolean;
        }>(`/api/payments/saspay/${txId}/verify`);
        await loadPayments();
        if (res.payment.status === 'SUCCESS') {
          await refreshUser();
          setBillingFeedback({
            variant: 'success',
            message: `Paiement confirmé (${res.payment.planName}). Votre quota de ${
              res.payment.planId === 'pro' ? '5 000' : '1 000'
            } PDF/mois est actif.`,
          });
          notify('Paiement confirmé', 'success', res.payment.planName);
        } else if (res.payment.status === 'PENDING') {
          setBillingFeedback({
            variant: 'info',
            message: 'Paiement encore en attente de confirmation chez SasPay.',
          });
        } else {
          setBillingFeedback({
            variant: 'error',
            message:
              res.payment.lastErrorMessage ||
              `Statut du paiement : ${res.payment.status}.`,
          });
        }
      } catch (err) {
        setBillingFeedback({
          variant: 'error',
          message: err instanceof Error ? err.message : 'Vérification SasPay impossible.',
        });
      } finally {
        setVerifyingPaymentId(null);
      }
    },
    [loadPayments, notify, refreshUser]
  );

  const handleRetryPayment = async (txId: string) => {
    setVerifyingPaymentId(txId);
    setBillingFeedback(null);
    try {
      const res = await apiRequest<{
        payment: PaymentTransactionItem;
        redirectUrl: string | null;
      }>(`/api/payments/saspay/${txId}/retry`, { method: 'POST' });
      if (res.redirectUrl) {
        window.location.assign(res.redirectUrl);
        return;
      }
      await loadPayments();
      setBillingFeedback({
        variant: 'info',
        message: 'Nouvelle tentative envoyée à SasPay.',
      });
    } catch (err) {
      setBillingFeedback({
        variant: 'error',
        message: err instanceof Error ? err.message : 'Relance impossible.',
      });
    } finally {
      setVerifyingPaymentId(null);
    }
  };

  useEffect(() => {
    const params = new URLSearchParams(search);
    const subscribe = params.get('subscribe');
    const paymentId = params.get('payment_id');
    const isSasPayReturn = params.get('saspay_return') === '1';
    const isSasPayCancel = params.get('saspay_cancel') === '1';

    if (subscribe === 'starter' || subscribe === 'pro') {
      setCheckoutPlanId(subscribe);
      navigate('/dashboard/subscription', true);
      return;
    }

    if (paymentId && (isSasPayReturn || isSasPayCancel)) {
      if (isSasPayCancel) {
        setBillingFeedback({
          variant: 'info',
          message: 'Le paiement SasPay a été annulé avant finalisation.',
        });
      } else {
        handleVerifyPayment(paymentId);
      }
      navigate('/dashboard/subscription', true);
    }
  }, [search, navigate, handleVerifyPayment]);

  const monthlyUsed = user?.monthlyUsed ?? 0;
  const monthlyQuota = user?.monthlyQuota ?? 250;
  const usagePercent = Math.min(100, Math.round((monthlyUsed / Math.max(1, monthlyQuota)) * 100));

  const currentPlanTitle =
    user?.planId === 'pro'
      ? 'Offre professionnelle (9 $/mois)'
      : user?.planId === 'starter'
        ? 'Offre de base (6 $/mois)'
        : user?.role === 'admin'
          ? 'Administrateur (Accès permanent)'
          : 'Essai gratuit (7 jours)';

  return (
    <AppShell breadcrumb="Abonnement">
      <div className="space-y-5 max-w-5xl">
        {billingFeedback && (
          <AlertBanner
            variant={billingFeedback.variant}
            onDismiss={() => setBillingFeedback(null)}
          >
            {billingFeedback.message}
          </AlertBanner>
        )}

        {/* 1. Formule actuelle & consommation */}
        <SectionCard
          id="current-plan"
          title="Votre abonnement actuel"
          description="Suivez votre formule active, votre quota mensuel et votre date de renouvellement."
        >
          <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_1fr] gap-5 items-center">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#E2F5EE] text-[#0F766E] text-xs font-semibold">
                  <Sparkles className="w-3.5 h-3.5" strokeWidth={2} />
                  <span>{currentPlanTitle}</span>
                </span>
                {user?.planExpiresAt && user.planId !== 'trial' && (
                  <span className="text-xs text-[#4B6B70]">
                    Valide jusqu’au{' '}
                    <strong className="font-mono text-[#0D2B30]">
                      {new Date(user.planExpiresAt).toLocaleDateString('fr-FR')}
                    </strong>
                  </span>
                )}
              </div>

              {user?.role !== 'admin' && user?.trial?.status !== 'exempt' && user?.planId === 'trial' && user?.trial && (
                <p
                  className={`text-xs ${
                    user.trial.isExpired ? 'text-amber-700 font-medium' : 'text-[#4B6B70]'
                  }`}
                >
                  {user.trial.isExpired
                    ? `Votre essai gratuit s’est terminé le ${new Date(
                        user.trial.endsAt
                      ).toLocaleDateString('fr-FR')}. Choisissez une offre ci-dessous pour réactiver la génération.`
                    : `Il vous reste ${user.trial.daysRemaining} jour(s) d’essai gratuit (jusqu’au ${new Date(
                        user.trial.endsAt
                      ).toLocaleDateString('fr-FR')}).`}
                </p>
              )}

              <p className="text-xs text-[#59777C] flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#0F766E] shrink-0" strokeWidth={1.75} />
                <span>Paiement sécurisé par Mobile Money et carte bancaire via SasPay.</span>
              </p>
            </div>

            <div className="p-4 rounded-xl bg-[#F6FAFA] border border-[#DCE7E7] space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#59777C]">Consommation mensuelle</span>
                <span className="font-mono font-semibold text-[#0D2B30] tabular-nums">
                  {monthlyUsed.toLocaleString('fr-FR')} / {monthlyQuota.toLocaleString('fr-FR')} PDF
                </span>
              </div>
              <div className="h-2 rounded-full bg-[#DCE7E7] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    usagePercent >= 90 ? 'bg-amber-600' : 'bg-[#0F766E]'
                  }`}
                  style={{ width: `${usagePercent}%` }}
                />
              </div>
              <p className="text-[11px] text-[#59777C]">
                {usagePercent}% du quota utilisé sur la période en cours
              </p>
            </div>
          </div>
        </SectionCard>

        {/* 2. Formules disponibles */}
        <SectionCard
          id="plans"
          title="Changer ou renouveler votre formule"
          description="Activez instantanément votre quota mensuel dès confirmation du paiement SasPay."
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {SUBSCRIPTION_PLANS.map((plan) => {
              const isCurrent = user?.planId === plan.id;
              return (
                <div
                  key={plan.id}
                  className={`rounded-2xl p-5 flex flex-col justify-between gap-5 border ${
                    plan.highlighted
                      ? 'bg-[#0B3137] text-white border-[#0B3137]'
                      : 'bg-[#F8FBFB] text-[#0D2B30] border-[#DCE7E7]'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p
                          className={`text-[11px] font-semibold ${
                            plan.highlighted ? 'text-[#7FE3CB]' : 'text-[#0F766E]'
                          }`}
                        >
                          {plan.badge}
                        </p>
                        <h3
                          className={`font-display text-lg font-bold mt-0.5 ${
                            plan.highlighted ? 'text-white' : 'text-[#0D2B30]'
                          }`}
                        >
                          {plan.name}
                        </h3>
                      </div>
                      {isCurrent && (
                        <span
                          className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                            plan.highlighted
                              ? 'bg-white/15 text-[#7FE3CB]'
                              : 'bg-[#E2F5EE] text-[#0F766E]'
                          }`}
                        >
                          Actif
                        </span>
                      )}
                    </div>

                    <div className="flex items-baseline gap-1.5 pb-3 border-b border-current/10">
                      <span className="font-display text-3xl font-bold tabular-nums">
                        {plan.priceUsd}
                      </span>
                      <span
                        className={`text-xs ${
                          plan.highlighted ? 'text-[#9CC4C8]' : 'text-[#59777C]'
                        }`}
                      >
                        / mois · {plan.quotaLabel}
                      </span>
                    </div>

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

                  <div>
                    {plan.highlighted ? (
                      <button
                        type="button"
                        onClick={() => setCheckoutPlanId(plan.id)}
                        className="w-full h-9 px-4 rounded-xl bg-white text-[#0B3137] hover:bg-[#E7F5F2] active:scale-[0.98] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all duration-200 whitespace-nowrap"
                      >
                        <CreditCard className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                        <span>
                          {isCurrent ? 'Renouveler l’Offre Pro · 9 $' : 'Passer à l’Offre Pro · 9 $'}
                        </span>
                      </button>
                    ) : (
                      <Button
                        variant="primary"
                        size="md"
                        className="w-full"
                        onClick={() => setCheckoutPlanId(plan.id)}
                      >
                        <CreditCard className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                        <span>
                          {isCurrent ? 'Renouveler Base · 6 $' : 'Choisir l’Offre de base · 6 $'}
                        </span>
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </SectionCard>

        {/* 3. Historique des paiements SasPay */}
        <SectionCard
          id="billing"
          title="Historique des paiements SasPay"
          description="Retrouvez vos transactions Mobile Money et carte bancaire, ou vérifiez un paiement en attente."
          headerRight={
            <Button variant="secondary" size="sm" onClick={loadPayments}>
              <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Actualiser</span>
            </Button>
          }
        >
          {loadingPayments ? (
            <div className="h-14 bg-[#EAF2F2] rounded-xl animate-pulse" />
          ) : payments.length === 0 ? (
            <p className="text-xs text-[#59777C] py-2">
              Aucune transaction SasPay enregistrée pour le moment.
            </p>
          ) : (
            <div className="divide-y divide-[#EAF1F1] border border-[#DCE7E7] rounded-xl overflow-hidden">
              {payments.map((p) => (
                <div
                  key={p.id}
                  className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white text-xs"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-[#0D2B30]">{p.planName}</span>
                      <span
                        className={`px-2 py-0.5 rounded font-mono text-[11px] font-semibold ${
                          p.status === 'SUCCESS'
                            ? 'bg-[#E2F5EE] text-[#0F766E]'
                            : p.status === 'FAILED' || p.status === 'CANCELLED' || p.status === 'EXPIRED'
                              ? 'bg-red-50 text-red-700'
                              : 'bg-amber-50 text-amber-800'
                        }`}
                      >
                        {p.status}
                      </span>
                      <span className="font-mono text-[#274B51]">
                        {p.charged || p.amount} {p.currency}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#59777C] truncate">
                      {new Date(p.createdAt).toLocaleString('fr-FR')}
                      {p.network ? ` · ${p.network}` : ' · Checkout SasPay'}
                      {p.netAmount ? ` · Net ${p.netAmount} ${p.currency}` : ''}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {p.checkoutUrl && p.status === 'PENDING' && (
                      <a
                        href={p.checkoutUrl}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#DCE7E7] text-[11px] font-medium text-[#0D2B30] hover:bg-[#F5F9F9]"
                      >
                        <span>Ouvrir</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    {p.status === 'FAILED' && p.saspayPaymentId && (
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={verifyingPaymentId === p.id}
                        onClick={() => handleRetryPayment(p.id)}
                      >
                        Réessayer
                      </Button>
                    )}
                    {p.status !== 'SUCCESS' && (
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={verifyingPaymentId === p.id}
                        onClick={() => handleVerifyPayment(p.id)}
                      >
                        <RefreshCw
                          className={`w-3 h-3 ${
                            verifyingPaymentId === p.id ? 'animate-spin' : ''
                          }`}
                        />
                        <span>Vérifier</span>
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </SectionCard>
      </div>

      {checkoutPlanId && (
        <SasPayCheckoutModal
          open={Boolean(checkoutPlanId)}
          planId={checkoutPlanId}
          onClose={() => setCheckoutPlanId(null)}
          onSuccess={() => {
            loadPayments();
            refreshUser();
          }}
        />
      )}
    </AppShell>
  );
}
