import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Loader2,
  RefreshCw,
  Smartphone,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { ApiClientError, apiRequest } from '../lib/api.ts';
import type {
  PaymentTransactionItem,
  SasPayCountryOption,
  SasPayFlowType,
  SasPayPlanId,
} from '../types.ts';
import { AlertBanner, Button, INPUT_CLASS, TextInput } from './ui/Primitives.tsx';

interface SasPayCheckoutModalProps {
  open: boolean;
  planId: SasPayPlanId;
  onClose: () => void;
  onSuccess?: (payment: PaymentTransactionItem) => void;
}

const PLAN_LABELS: Record<
  SasPayPlanId,
  { name: string; quota: string; prices: Record<'XOF' | 'XAF' | 'USD', string> }
> = {
  starter: {
    name: 'Offre de base',
    quota: '1 000 PDF / mois',
    prices: { XOF: '3 600 XOF (6 $)', XAF: '3 600 XAF (6 $)', USD: '6.00 USD' },
  },
  pro: {
    name: 'Offre professionnelle',
    quota: '5 000 PDF / mois',
    prices: { XOF: '5 400 XOF (9 $)', XAF: '5 400 XAF (9 $)', USD: '9.00 USD' },
  },
};

function createAttemptKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `fpdf_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function SasPayCheckoutModal({
  open,
  planId,
  onClose,
  onSuccess,
}: SasPayCheckoutModalProps) {
  const { refreshUser } = useAuth();
  const { notify } = useToast();

  const [flowType, setFlowType] = useState<SasPayFlowType>('checkout_session');
  const [currency, setCurrency] = useState<'XOF' | 'XAF' | 'USD'>('XOF');
  const [countries, setCountries] = useState<SasPayCountryOption[]>([]);
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [loadingOptions, setLoadingOptions] = useState(false);

  const [country, setCountry] = useState('CI');
  const [network, setNetwork] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [prepaymentOtp, setPrepaymentOtp] = useState('');
  const [confirmOtpCode, setConfirmOtpCode] = useState('');

  const [busy, setBusy] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTx, setActiveTx] = useState<PaymentTransactionItem | null>(null);

  const attemptKeyRef = useRef<string>(createAttemptKey());
  const pollTimerRef = useRef<number | null>(null);

  const clearPoll = useCallback(() => {
    if (pollTimerRef.current !== null) {
      window.clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!open) {
      clearPoll();
      return;
    }
    attemptKeyRef.current = createAttemptKey();
    setError(null);
    setActiveTx(null);
    setConfirmOtpCode('');
    setPrepaymentOtp('');

    let cancelled = false;
    setLoadingOptions(true);
    apiRequest<{ configured: boolean; countries: SasPayCountryOption[] }>(
      '/api/payments/saspay/options'
    )
      .then((res) => {
        if (cancelled) return;
        setConfigured(res.configured);
        const list = res.countries || [];
        setCountries(list);
        if (list.length > 0) {
          const first = list[0];
          const firstCode = (first.code || first.iso_code || '').toUpperCase();
          if (firstCode) setCountry(firstCode);
          const firstNets = first.networks || first.providers || [];
          if (firstNets.length > 0) {
            setNetwork(firstNets[0].code || firstNets[0].name || '');
          }
          const ccy = (first.currency || first.default_currency || first.currencies?.[0] || '').toUpperCase();
          if (ccy === 'XOF' || ccy === 'XAF' || ccy === 'USD') {
            setCurrency(ccy);
          }
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setConfigured(true);
        setError(
          err instanceof Error
            ? err.message
            : 'Impossible de charger les moyens de paiement SasPay.'
        );
      })
      .finally(() => {
        if (!cancelled) setLoadingOptions(false);
      });

    return () => {
      cancelled = true;
      clearPoll();
    };
  }, [open, planId, clearPoll]);

  const selectedCountryObj = useMemo(
    () =>
      countries.find((c) => (c.code || c.iso_code || '').toUpperCase() === country.toUpperCase()) ||
      null,
    [countries, country]
  );

  const availableNetworks = useMemo(() => {
    return selectedCountryObj?.networks || selectedCountryObj?.providers || [];
  }, [selectedCountryObj]);

  useEffect(() => {
    if (availableNetworks.length > 0) {
      const stillValid = availableNetworks.some((n) => (n.code || n.name) === network);
      if (!stillValid) {
        setNetwork(availableNetworks[0].code || availableNetworks[0].name || '');
      }
    } else {
      setNetwork('');
    }
  }, [availableNetworks, network]);

  const selectedNetworkObj = useMemo(
    () => availableNetworks.find((n) => (n.code || n.name) === network) || null,
    [availableNetworks, network]
  );

  const verifyPaymentById = useCallback(
    async (txId: string, silentPending = false) => {
      setVerifying(true);
      try {
        const res = await apiRequest<{
          payment: PaymentTransactionItem;
          fulfilledNow: boolean;
        }>(`/api/payments/saspay/${txId}/verify`);

        setActiveTx(res.payment);

        if (res.payment.status === 'SUCCESS') {
          clearPoll();
          await refreshUser();
          notify(
            'Abonnement activé',
            'success',
            `${PLAN_LABELS[planId].name} activée (${PLAN_LABELS[planId].quota}).`
          );
          onSuccess?.(res.payment);
        } else if (
          (res.payment.status === 'FAILED' ||
            res.payment.status === 'CANCELLED' ||
            res.payment.status === 'EXPIRED') &&
          !silentPending
        ) {
          clearPoll();
          setError(res.payment.lastErrorMessage || 'Le paiement n’a pas abouti.');
        }
        return res.payment;
      } catch (err) {
        if (!silentPending) {
          setError(err instanceof Error ? err.message : 'Vérification impossible.');
        }
        return null;
      } finally {
        setVerifying(false);
      }
    },
    [clearPoll, notify, onSuccess, planId, refreshUser]
  );

  useEffect(() => {
    clearPoll();
    if (!open || !activeTx) return;
    if (activeTx.status !== 'PENDING' || activeTx.requiresOtp || activeTx.checkoutUrl) return;

    let attempts = 0;
    const schedule = () => {
      if (attempts >= 6) return;
      attempts += 1;
      pollTimerRef.current = window.setTimeout(async () => {
        const updated = await verifyPaymentById(activeTx.id, true);
        if (updated && updated.status === 'PENDING' && !updated.requiresOtp) {
          schedule();
        }
      }, 4500);
    };
    schedule();

    return () => clearPoll();
  }, [open, activeTx, verifyPaymentById, clearPoll]);

  if (!open) return null;

  const planInfo = PLAN_LABELS[planId];

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);

    try {
      const res = await apiRequest<{
        payment: PaymentTransactionItem;
        redirectUrl: string | null;
        requiresOtp: boolean;
        fulfilledNow: boolean;
      }>('/api/payments/saspay', {
        method: 'POST',
        body: JSON.stringify({
          planId,
          flowType,
          currency,
          ...(flowType === 'softpay'
            ? {
                country,
                network: network || 'MOBILE_MONEY',
                phoneNumber: phoneNumber.trim(),
                ...(prepaymentOtp.trim() ? { otp: prepaymentOtp.trim() } : {}),
              }
            : {}),
          idempotencyKey: attemptKeyRef.current,
        }),
      });

      setActiveTx(res.payment);

      if (res.redirectUrl) {
        window.location.assign(res.redirectUrl);
        return;
      }

      if (res.payment.status === 'SUCCESS') {
        await refreshUser();
        notify('Abonnement activé', 'success', `${planInfo.name} activée.`);
        onSuccess?.(res.payment);
      }
    } catch (err) {
      const msg =
        err instanceof ApiClientError ? err.message : 'Impossible d’initialiser le paiement.';
      setError(msg);
      attemptKeyRef.current = createAttemptKey();
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmOtp = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeTx || !confirmOtpCode.trim()) return;
    setError(null);
    setBusy(true);
    try {
      const res = await apiRequest<{
        payment: PaymentTransactionItem;
        redirectUrl: string | null;
        fulfilledNow: boolean;
      }>(`/api/payments/saspay/${activeTx.id}/confirm-otp`, {
        method: 'POST',
        body: JSON.stringify({ otp: confirmOtpCode.trim() }),
      });

      setActiveTx(res.payment);
      if (res.redirectUrl) {
        window.location.assign(res.redirectUrl);
        return;
      }
      if (res.payment.status === 'SUCCESS') {
        await refreshUser();
        notify('Abonnement activé', 'success', `${planInfo.name} activée.`);
        onSuccess?.(res.payment);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Code OTP invalide.');
    } finally {
      setBusy(false);
    }
  };

  const handleRetry = async () => {
    if (!activeTx) return;
    setError(null);
    setBusy(true);
    try {
      const res = await apiRequest<{
        payment: PaymentTransactionItem;
        redirectUrl: string | null;
      }>(`/api/payments/saspay/${activeTx.id}/retry`, {
        method: 'POST',
      });
      setActiveTx(res.payment);
      if (res.redirectUrl) {
        window.location.assign(res.redirectUrl);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Relance du paiement impossible.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="flow-backdrop-in fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#072126]/50 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="saspay-modal-title"
      onClick={onClose}
    >
      <div
        className="flow-modal-in w-full max-w-lg bg-white border border-[#DCE7E7] rounded-2xl p-6 space-y-4 shadow-[0_18px_48px_rgba(7,33,38,0.2)] max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#EAF1F1]">
          <div>
            <p className="text-[11px] font-semibold text-[#0F766E]">Paiement sécurisé via SasPay</p>
            <h3 id="saspay-modal-title" className="font-display text-lg font-bold text-[#0D2B30] mt-0.5">
              {planInfo.name} · {planInfo.prices[currency]} / mois
            </h3>
            <p className="text-xs text-[#59777C] mt-0.5">
              Quota inclus : <strong className="text-[#0D2B30]">{planInfo.quota}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="p-1 -m-1 text-[#6B888D] hover:text-[#0D2B30] rounded transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {configured === false ? (
          <AlertBanner variant="warning" title="SasPay non configuré">
            La passerelle SasPay nécessite la variable serveur <code className="font-mono">SASPAY_API_KEY</code> dans Dokploy pour activer les règlements en ligne.
          </AlertBanner>
        ) : activeTx?.status === 'SUCCESS' ? (
          <div className="space-y-4 py-2">
            <AlertBanner variant="success" title="Paiement confirmé par SasPay">
              Votre abonnement <strong>{planInfo.name}</strong> est actif. Votre quota mensuel de{' '}
              <strong>{planInfo.quota}</strong> est désormais disponible.
            </AlertBanner>
            <div className="bg-[#F6FAFA] border border-[#DCE7E7] rounded-xl p-3.5 text-xs space-y-1.5 text-[#274B51]">
              <div className="flex justify-between">
                <span>Montant réglé</span>
                <span className="font-mono font-semibold text-[#0D2B30]">
                  {activeTx.charged || activeTx.amount} {activeTx.currency}
                </span>
              </div>
              {activeTx.netAmount && (
                <div className="flex justify-between">
                  <span>Montant net marchand</span>
                  <span className="font-mono text-[#0D2B30]">
                    {activeTx.netAmount} {activeTx.currency}
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Référence SasPay</span>
                <span className="font-mono text-[#0D2B30]">
                  {activeTx.saspayPaymentId || activeTx.id}
                </span>
              </div>
            </div>
            <div className="flex justify-end">
              <Button variant="primary" size="md" onClick={onClose}>
                <CheckCircle2 className="w-4 h-4" strokeWidth={1.75} />
                <span>Terminer</span>
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {error && (
              <AlertBanner variant="error" onDismiss={() => setError(null)}>
                {error}
              </AlertBanner>
            )}

            {activeTx && activeTx.status !== 'CREATED' ? (
              <div className="space-y-4">
                <div className="bg-[#F6FAFA] border border-[#DCE7E7] rounded-xl p-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#59777C]">Statut SasPay</span>
                    <span className="font-mono font-semibold text-[#0D2B30]">{activeTx.status}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#59777C]">Montant</span>
                    <span className="font-mono text-[#0D2B30]">
                      {activeTx.amount} {activeTx.currency}
                    </span>
                  </div>
                  {activeTx.saspayPaymentId && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#59777C]">ID Paiement</span>
                      <span className="font-mono text-[#0D2B30] truncate">{activeTx.saspayPaymentId}</span>
                    </div>
                  )}
                </div>

                {activeTx.checkoutUrl && (
                  <AlertBanner variant="info" title="Finalisation requise sur SasPay">
                    <div className="space-y-2">
                      <p>Si la redirection ne s’est pas ouverte automatiquement, cliquez ci-dessous :</p>
                      <a
                        href={activeTx.checkoutUrl}
                        className="inline-flex items-center gap-1.5 font-semibold text-[#0F766E] hover:underline"
                      >
                        <span>Ouvrir la page de paiement SasPay</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </AlertBanner>
                )}

                {activeTx.requiresOtp && activeTx.status === 'PENDING' && (
                  <form onSubmit={handleConfirmOtp} className="space-y-3">
                    <div>
                      <label htmlFor="saspay-confirm-otp" className="block text-xs font-medium text-[#274B51] mb-1.5">
                        Code OTP reçu par SMS
                      </label>
                      <TextInput
                        id="saspay-confirm-otp"
                        type="text"
                        required
                        value={confirmOtpCode}
                        onChange={(e) => setConfirmOtpCode(e.target.value)}
                        placeholder="Ex: 123456"
                      />
                    </div>
                    <Button type="submit" variant="primary" size="md" disabled={busy} className="w-full">
                      {busy ? 'Validation OTP...' : 'Confirmer le code OTP'}
                    </Button>
                  </form>
                )}

                {activeTx.status === 'PENDING' && !activeTx.requiresOtp && (
                  <AlertBanner variant="info" title="Validation en attente">
                    Confirmez l’opération sur votre téléphone si une invite USSD s’affiche, puis vérifiez le statut.
                  </AlertBanner>
                )}

                <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[#EAF1F1]">
                  {activeTx.status === 'FAILED' && activeTx.saspayPaymentId && (
                    <Button variant="secondary" size="sm" onClick={handleRetry} disabled={busy}>
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Réessayer</span>
                    </Button>
                  )}
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => verifyPaymentById(activeTx.id, false)}
                    disabled={verifying}
                  >
                    {verifying ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="w-3.5 h-3.5" />
                    )}
                    <span>Vérifier le paiement</span>
                  </Button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setFlowType('checkout_session')}
                    className={`p-3 rounded-xl border text-left transition-colors ${
                      flowType === 'checkout_session'
                        ? 'border-[#0F766E] bg-[#F0FAF7] text-[#0D2B30]'
                        : 'border-[#DCE7E7] bg-white text-[#4B6B70] hover:bg-[#F7FAFA]'
                    }`}
                  >
                    <div className="flex items-center gap-2 font-semibold text-xs">
                      <CreditCard className="w-4 h-4 text-[#0F766E]" />
                      <span>Checkout hébergé</span>
                    </div>
                    <p className="text-[11px] text-[#59777C] mt-1">
                      Page SasPay (Carte, Wave, Orange, MTN…)
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFlowType('softpay')}
                    className={`p-3 rounded-xl border text-left transition-colors ${
                      flowType === 'softpay'
                        ? 'border-[#0F766E] bg-[#F0FAF7] text-[#0D2B30]'
                        : 'border-[#DCE7E7] bg-white text-[#4B6B70] hover:bg-[#F7FAFA]'
                    }`}
                  >
                    <div className="flex items-center gap-2 font-semibold text-xs">
                      <Smartphone className="w-4 h-4 text-[#0F766E]" />
                      <span>Mobile Money direct</span>
                    </div>
                    <p className="text-[11px] text-[#59777C] mt-1">
                      Softpay sans quitter FlowPDF
                    </p>
                  </button>
                </div>

                <div>
                  <label htmlFor="saspay-currency" className="block text-xs font-medium text-[#274B51] mb-1.5">
                    Devise de facturation
                  </label>
                  <select
                    id="saspay-currency"
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value as 'XOF' | 'XAF' | 'USD')}
                    className={INPUT_CLASS}
                  >
                    <option value="XOF">XOF (Franc CFA UEMOA — {PLAN_LABELS[planId].prices.XOF})</option>
                    <option value="XAF">XAF (Franc CFA CEMAC — {PLAN_LABELS[planId].prices.XAF})</option>
                    <option value="USD">USD (Dollar US — {PLAN_LABELS[planId].prices.USD})</option>
                  </select>
                </div>

                {flowType === 'softpay' && (
                  <div className="space-y-3 pt-1">
                    {loadingOptions ? (
                      <div className="text-xs text-[#59777C] flex items-center gap-2 py-2">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Chargement des pays et opérateurs SasPay...</span>
                      </div>
                    ) : (
                      <>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label htmlFor="saspay-country" className="block text-xs font-medium text-[#274B51] mb-1.5">
                              Pays couverts ({countries.length})
                            </label>
                            {countries.length > 0 ? (
                              <select
                                id="saspay-country"
                                value={country}
                                onChange={(e) => {
                                  const nextCode = e.target.value.toUpperCase();
                                  setCountry(nextCode);
                                  const found = countries.find(
                                    (c) => (c.code || c.iso_code || '').toUpperCase() === nextCode
                                  );
                                  const ccy = (
                                    found?.currency ||
                                    found?.default_currency ||
                                    found?.currencies?.[0] ||
                                    ''
                                  ).toUpperCase();
                                  if (ccy === 'XOF' || ccy === 'XAF' || ccy === 'USD') {
                                    setCurrency(ccy);
                                  }
                                }}
                                className={INPUT_CLASS}
                              >
                                {countries.map((c) => {
                                  const code = (c.code || c.iso_code || '').toUpperCase();
                                  return (
                                    <option key={code || c.name} value={code}>
                                      {c.name} ({code})
                                    </option>
                                  );
                                })}
                              </select>
                            ) : (
                              <TextInput
                                id="saspay-country"
                                type="text"
                                required
                                maxLength={4}
                                value={country}
                                onChange={(e) => setCountry(e.target.value.toUpperCase())}
                                placeholder="Ex: CI, BJ, SN"
                              />
                            )}
                          </div>

                          <div>
                            <label htmlFor="saspay-network" className="block text-xs font-medium text-[#274B51] mb-1.5">
                              Opérateur Mobile Money
                            </label>
                            {availableNetworks.length > 0 ? (
                              <select
                                id="saspay-network"
                                value={network}
                                onChange={(e) => setNetwork(e.target.value)}
                                className={INPUT_CLASS}
                              >
                                {availableNetworks.map((n) => {
                                  const val = n.code || n.name || '';
                                  return (
                                    <option key={val} value={val}>
                                      {n.display_name || n.name || val}
                                    </option>
                                  );
                                })}
                              </select>
                            ) : (
                              <TextInput
                                id="saspay-network"
                                type="text"
                                required
                                value={network}
                                onChange={(e) => setNetwork(e.target.value)}
                                placeholder="Ex: mtn_bj, orange_ci, wave_sn"
                              />
                            )}
                          </div>
                        </div>

                        {countries.length === 0 && (
                          <AlertBanner variant="info">
                            Aucun opérateur Mobile Money direct n’est retourné pour ce compte. Vous pouvez utiliser l’onglet <strong>Checkout hébergé</strong> ci-dessus.
                          </AlertBanner>
                        )}

                        <div>
                          <label htmlFor="saspay-phone" className="block text-xs font-medium text-[#274B51] mb-1.5">
                            Numéro Mobile Money (format international)
                          </label>
                          <TextInput
                            id="saspay-phone"
                            type="tel"
                            required
                            value={phoneNumber}
                            onChange={(e) => setPhoneNumber(e.target.value)}
                            placeholder="Ex: +2250700000000"
                          />
                        </div>

                        {(selectedNetworkObj?.requires_otp ||
                          selectedNetworkObj?.otp_required ||
                          network.toLowerCase().includes('orange')) && (
                          <div className="space-y-1.5">
                            {selectedNetworkObj?.otp_instructions && (
                              <AlertBanner variant="info" title="Code OTP requis avant paiement">
                                {selectedNetworkObj.otp_instructions}
                              </AlertBanner>
                            )}
                            <label htmlFor="saspay-pre-otp" className="block text-xs font-medium text-[#274B51]">
                              Code OTP de prépaiement{' '}
                              {selectedNetworkObj?.requires_otp || selectedNetworkObj?.otp_required
                                ? '(requis)'
                                : '(optionnel selon opérateur)'}
                            </label>
                            <TextInput
                              id="saspay-pre-otp"
                              type="text"
                              required={Boolean(
                                selectedNetworkObj?.requires_otp || selectedNetworkObj?.otp_required
                              )}
                              value={prepaymentOtp}
                              onChange={(e) => setPrepaymentOtp(e.target.value)}
                              placeholder="Saisissez le code généré sur votre téléphone"
                            />
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#EAF1F1]">
                  <Button type="button" variant="secondary" size="sm" onClick={onClose}>
                    Annuler
                  </Button>
                  <Button type="submit" variant="primary" size="md" disabled={busy || loadingOptions}>
                    {busy ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Initialisation...</span>
                      </>
                    ) : flowType === 'checkout_session' ? (
                      <>
                        <span>Payer via SasPay</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </>
                    ) : (
                      <span>Valider le paiement</span>
                    )}
                  </Button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
