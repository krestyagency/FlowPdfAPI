import crypto from 'node:crypto';
import { env } from '../config/env.ts';

export type SasPayPlanId = 'starter' | 'pro';
export type SasPayPaymentStatus =
  | 'CREATED'
  | 'PENDING'
  | 'SUCCESS'
  | 'FAILED'
  | 'CANCELLED'
  | 'EXPIRED';

export interface SasPayPlanSpec {
  id: SasPayPlanId;
  name: string;
  monthlyQuota: number;
  durationDays: number;
  prices: Record<'XOF' | 'XAF' | 'USD', string>;
}

export const SASPAY_PLANS: Record<SasPayPlanId, SasPayPlanSpec> = {
  starter: {
    id: 'starter',
    name: 'Offre de base',
    monthlyQuota: 1000,
    durationDays: 30,
    prices: {
      XOF: '3600.00',
      XAF: '3600.00',
      USD: '6.00',
    },
  },
  pro: {
    id: 'pro',
    name: 'Offre professionnelle',
    monthlyQuota: 5000,
    durationDays: 30,
    prices: {
      XOF: '5400.00',
      XAF: '5400.00',
      USD: '9.00',
    },
  },
};

export const DECIMAL_AMOUNT_REGEX = /^\d+\.\d{2}$/;

export function assertDecimalAmountString(value: unknown): string {
  if (typeof value !== 'string') {
    throw new Error('Le montant SasPay doit être une chaîne décimale (ex: "3600.00").');
  }
  const trimmed = value.trim();
  if (!DECIMAL_AMOUNT_REGEX.test(trimmed)) {
    throw new Error(`Format de montant SasPay invalide : "${trimmed}". Attendu : "0.00".`);
  }
  return trimmed;
}

export function normalizeDecimalAmount(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return null;
    if (DECIMAL_AMOUNT_REGEX.test(trimmed)) return trimmed;
    if (/^\d+(\.\d{1,2})?$/.test(trimmed)) {
      const [whole, frac = ''] = trimmed.split('.');
      return `${whole}.${frac.padEnd(2, '0')}`;
    }
    return trimmed;
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value.toFixed(2);
  }
  return null;
}

export function resolvePlanAmountString(planId: SasPayPlanId, currency: string): {
  currency: 'XOF' | 'XAF' | 'USD';
  amount: string;
} {
  const plan = SASPAY_PLANS[planId];
  const upper = currency.trim().toUpperCase();
  if (upper === 'USD' || upper === 'XAF' || upper === 'XOF') {
    return {
      currency: upper,
      amount: assertDecimalAmountString(plan.prices[upper]),
    };
  }
  return {
    currency: 'XOF',
    amount: assertDecimalAmountString(plan.prices.XOF),
  };
}

export function normalizeSasPayStatus(raw: unknown): SasPayPaymentStatus {
  const upper = String(raw || '').trim().toUpperCase();
  switch (upper) {
    case 'SUCCESS':
    case 'SUCCEEDED':
    case 'PAID':
    case 'COMPLETED':
      return 'SUCCESS';
    case 'FAILED':
    case 'ERROR':
      return 'FAILED';
    case 'CANCELLED':
    case 'CANCELED':
      return 'CANCELLED';
    case 'EXPIRED':
      return 'EXPIRED';
    case 'CREATED':
      return 'CREATED';
    default:
      return 'PENDING';
  }
}

export interface SasPayCountryNetwork {
  id?: string;
  country?: string;
  code?: string;
  name?: string;
  display_name?: string;
  is_active?: boolean;
  requires_otp?: boolean;
  otp_required?: boolean;
  otp_instructions?: string;
  flow?: string;
  currencies?: string[];
  [key: string]: unknown;
}

export interface SasPayCountryItem {
  id?: string;
  iso_code?: string;
  code?: string;
  name: string;
  default_currency?: string;
  currency?: string;
  currencies?: string[];
  is_active?: boolean;
  dial_code?: string;
  networks?: SasPayCountryNetwork[];
  providers?: SasPayCountryNetwork[];
  [key: string]: unknown;
}

export interface SasPayRateLeg {
  available?: boolean;
  is_custom?: boolean;
  otp_required?: boolean;
  otp_instructions?: string;
  tiers?: Array<{
    min_amount?: string;
    max_amount?: string;
    currency?: string;
    percent?: string;
    fixed?: string;
    floor_amount?: string | null;
    cap_amount?: string | null;
    fee_charge_mode?: string;
  }>;
}

export interface SasPayMyRateItem {
  country_code: string;
  country_name: string;
  currency: string;
  network_code: string;
  network_name: string;
  payin?: SasPayRateLeg;
  payout?: SasPayRateLeg;
  [key: string]: unknown;
}

export interface SasPayCheckoutSessionResponse {
  id?: string;
  session_id?: string;
  slug?: string;
  checkout_url?: string;
  url?: string;
  status?: string;
  expires_at?: string | null;
  payment_id?: string | null;
  transaction_id?: string | null;
  [key: string]: unknown;
}

export interface SasPayCheckoutSessionStatusResponse {
  id?: string;
  session_id?: string;
  slug?: string;
  status?: string;
  payment_id?: string | null;
  transaction_id?: string | null;
  transaction_status?: string | null;
  transaction_reference?: string | null;
  checkout_url?: string;
  expires_at?: string | null;
  [key: string]: unknown;
}

export interface SasPayPaymentResponse {
  id?: string;
  payment_id?: string;
  reference?: string;
  status?: string;
  checkout_url?: string | null;
  amount?: string;
  requested_amount?: string;
  debited_amount?: string;
  charged?: string;
  net_amount?: string;
  fee_charge_mode?: string;
  currency?: string;
  requires_otp?: boolean;
  next_action?: string;
  message?: string;
  error_code?: string;
  [key: string]: unknown;
}

export interface SasPayPayoutResponse {
  id?: string;
  payout_id?: string;
  status?: string;
  amount?: string;
  currency?: string;
  [key: string]: unknown;
}

export interface SasPayWalletTransferResponse {
  id?: string;
  transfer_id?: string;
  status?: string;
  amount?: string;
  currency?: string;
  [key: string]: unknown;
}

export class SasPayApiError extends Error {
  readonly httpStatus: number;
  readonly code: string;
  readonly retryAfterSeconds: number | null;
  readonly details: unknown;

  constructor(
    httpStatus: number,
    message: string,
    code = 'SASPAY_API_ERROR',
    retryAfterSeconds: number | null = null,
    details: unknown = undefined
  ) {
    super(message);
    this.name = 'SasPayApiError';
    this.httpStatus = httpStatus;
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
    this.details = details;
  }
}

export interface SasPayClientOptions {
  apiKey?: string;
  baseUrl?: string;
  fetchFn?: typeof fetch;
  timeoutMs?: number;
}

function unwrapEnvelope<T>(payload: unknown): T {
  if (payload && typeof payload === 'object' && 'data' in payload) {
    const record = payload as Record<string, unknown>;
    if (record.data !== undefined && record.data !== null) {
      return record.data as T;
    }
  }
  return payload as T;
}

function extractSasPayErrorInfo(
  httpStatus: number,
  payload: unknown
): { code: string; message: string; details: unknown } {
  if (payload && typeof payload === 'object') {
    const obj = payload as Record<string, unknown>;
    const rawCode =
      (typeof obj.code === 'string' && obj.code) ||
      (typeof obj.error_code === 'string' && obj.error_code) ||
      (typeof obj.error === 'string' && obj.error) ||
      '';
    const rawMsg =
      (typeof obj.message === 'string' && obj.message) ||
      (typeof obj.detail === 'string' && obj.detail) ||
      (typeof obj.error_description === 'string' && obj.error_description) ||
      (typeof obj.error === 'string' && obj.error) ||
      '';

    if (rawCode === 'ip_not_whitelisted') {
      return {
        code: 'ip_not_whitelisted',
        message: 'L’adresse IP du serveur doit être autorisée (whitelist) dans SasPay.',
        details: obj,
      };
    }
    if (rawCode === 'insufficient_balance') {
      return {
        code: 'insufficient_balance',
        message: 'Solde marchand insuffisant sur SasPay.',
        details: obj,
      };
    }
    if (rawCode === 'currency_country_mismatch') {
      return {
        code: 'currency_country_mismatch',
        message: 'La devise sélectionnée ne correspond pas au pays choisi.',
        details: obj,
      };
    }
    if (rawCode === 'prepayment_otp_missing') {
      return {
        code: 'prepayment_otp_missing',
        message: 'Un code OTP de prépaiement est requis pour cet opérateur Mobile Money.',
        details: obj,
      };
    }

    if (rawMsg) {
      return {
        code: rawCode || `saspay_http_${httpStatus}`,
        message: rawMsg,
        details: obj,
      };
    }
  }

  switch (httpStatus) {
    case 401:
      return {
        code: 'saspay_unauthorized',
        message: 'Clé API SasPay invalide ou manquante.',
        details: payload,
      };
    case 403:
      return {
        code: 'saspay_forbidden',
        message: 'Accès refusé par SasPay pour cette opération.',
        details: payload,
      };
    case 404:
      return {
        code: 'saspay_not_found',
        message: 'Ressource de paiement introuvable chez SasPay.',
        details: payload,
      };
    case 409:
      return {
        code: 'saspay_conflict',
        message: 'Conflit d’état ou d’idempotence avec la requête SasPay précédente.',
        details: payload,
      };
    case 410:
      return {
        code: 'saspay_session_expired',
        message: 'Cette session de paiement SasPay a expiré.',
        details: payload,
      };
    case 422:
      return {
        code: 'saspay_unprocessable',
        message: 'Données de paiement refusées par SasPay.',
        details: payload,
      };
    case 429:
      return {
        code: 'saspay_rate_limited',
        message: 'Trop de requêtes vers SasPay. Veuillez patienter quelques secondes.',
        details: payload,
      };
    default:
      return {
        code: `saspay_http_${httpStatus}`,
        message: `Erreur SasPay (${httpStatus}).`,
        details: payload,
      };
  }
}

export class SasPayClient {
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly fetchFn: typeof fetch;
  private readonly timeoutMs: number;

  constructor(options?: SasPayClientOptions) {
    this.apiKey = (options?.apiKey ?? env.saspayApiKey).trim();
    this.baseUrl = (options?.baseUrl ?? env.saspayBaseUrl).replace(/\/+$/, '');
    this.fetchFn = options?.fetchFn ?? fetch;
    this.timeoutMs = options?.timeoutMs ?? 20_000;
  }

  isConfigured(): boolean {
    return Boolean(this.apiKey);
  }

  private async request<T>(
    method: 'GET' | 'POST',
    endpointPath: string,
    options?: {
      body?: Record<string, unknown>;
      idempotencyKey?: string;
    }
  ): Promise<T> {
    if (!this.apiKey) {
      throw new SasPayApiError(
        503,
        'SasPay n’est pas configuré sur le serveur (SASPAY_API_KEY manquant).',
        'SASPAY_NOT_CONFIGURED'
      );
    }

    const url = `${this.baseUrl}${endpointPath.startsWith('/') ? endpointPath : `/${endpointPath}`}`;
    const headers: Record<string, string> = {
      Accept: 'application/json',
      Authorization: `Bearer ${this.apiKey}`,
    };

    if (options?.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    if (options?.idempotencyKey) {
      headers['Idempotency-Key'] = options.idempotencyKey;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await this.fetchFn(url, {
        method,
        headers,
        body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
        signal: controller.signal,
      });

      const rawText = await response.text();
      let parsed: unknown = null;
      if (rawText) {
        try {
          parsed = JSON.parse(rawText);
        } catch {
          parsed = { raw: rawText.slice(0, 500) };
        }
      }

      if (!response.ok) {
        const retryAfterHeader = response.headers.get('Retry-After');
        const retryAfterSeconds = retryAfterHeader ? Number.parseInt(retryAfterHeader, 10) : null;
        const info = extractSasPayErrorInfo(response.status, parsed);
        throw new SasPayApiError(
          response.status,
          info.message,
          info.code,
          Number.isFinite(retryAfterSeconds) ? retryAfterSeconds : null,
          info.details
        );
      }

      if (parsed && typeof parsed === 'object' && 'success' in parsed && (parsed as { success?: unknown }).success === false) {
        const info = extractSasPayErrorInfo(response.status || 422, parsed);
        throw new SasPayApiError(response.status || 422, info.message, info.code, null, info.details);
      }

      return unwrapEnvelope<T>(parsed);
    } catch (err) {
      if (err instanceof SasPayApiError) throw err;
      if (err instanceof Error && err.name === 'AbortError') {
        throw new SasPayApiError(504, 'Délai d’attente dépassé lors de l’appel à SasPay.', 'SASPAY_TIMEOUT');
      }
      throw new SasPayApiError(
        502,
        'Impossible de joindre l’API SasPay.',
        'SASPAY_NETWORK_ERROR'
      );
    } finally {
      clearTimeout(timer);
    }
  }

  async getCountries(): Promise<SasPayCountryItem[]> {
    const res = await this.request<SasPayCountryItem[] | { countries?: SasPayCountryItem[]; results?: SasPayCountryItem[] }>(
      'GET',
      '/countries/'
    );
    if (Array.isArray(res)) return res;
    if (res && Array.isArray(res.countries)) return res.countries;
    if (res && Array.isArray(res.results)) return res.results;
    return [];
  }

  async getNetworks(pageSize = 100): Promise<SasPayCountryNetwork[]> {
    const collected: SasPayCountryNetwork[] = [];
    for (let page = 1; page <= 5; page += 1) {
      const res = await this.request<
        | SasPayCountryNetwork[]
        | { results?: SasPayCountryNetwork[]; next?: string | null }
      >('GET', `/networks/?page=${page}&page_size=${pageSize}`);

      if (Array.isArray(res)) {
        collected.push(...res);
        break;
      }
      if (res && Array.isArray(res.results)) {
        collected.push(...res.results);
      }
      if (!res || !res.next) {
        break;
      }
    }
    return collected;
  }

  async getMyRates(): Promise<SasPayMyRateItem[]> {
    const res = await this.request<
      SasPayMyRateItem[] | { results?: SasPayMyRateItem[]; rates?: SasPayMyRateItem[] }
    >('GET', '/pricing/my-rates/');
    if (Array.isArray(res)) return res;
    if (res && Array.isArray(res.results)) return res.results;
    if (res && Array.isArray(res.rates)) return res.rates;
    return [];
  }

  async createCheckoutSession(payload: {
    amount: string;
    currency: string;
    description?: string;
    country?: string;
    customer_email: string;
    customer_name: string;
    customer_phone?: string;
    return_url?: string;
    metadata?: Record<string, unknown>;
  }): Promise<SasPayCheckoutSessionResponse> {
    const amount = assertDecimalAmountString(payload.amount);
    return this.request<SasPayCheckoutSessionResponse>('POST', '/checkout-sessions/', {
      body: {
        ...payload,
        amount,
      },
    });
  }

  async getCheckoutSessionStatus(sessionId: string): Promise<SasPayCheckoutSessionStatusResponse> {
    return this.request<SasPayCheckoutSessionStatusResponse>(
      'GET',
      `/checkout-sessions/${encodeURIComponent(sessionId)}/status/`
    );
  }

  async cancelCheckoutSession(sessionId: string): Promise<SasPayCheckoutSessionStatusResponse> {
    return this.request<SasPayCheckoutSessionStatusResponse>(
      'POST',
      `/checkout-sessions/${encodeURIComponent(sessionId)}/cancel/`,
      { body: {} }
    );
  }

  async createSoftpayPayment(
    payload: {
      amount: string;
      currency: string;
      country: string;
      network: string;
      customer: {
        email: string;
        first_name: string;
        last_name: string;
        phone: string;
      };
      description?: string;
      otp?: string;
      metadata?: Record<string, unknown>;
    },
    idempotencyKey: string
  ): Promise<SasPayPaymentResponse> {
    if (!idempotencyKey.trim()) {
      throw new Error('Idempotency-Key requis pour POST /payments/softpay/.');
    }
    const amount = assertDecimalAmountString(payload.amount);
    return this.request<SasPayPaymentResponse>('POST', '/payments/softpay/', {
      idempotencyKey,
      body: {
        ...payload,
        amount,
      },
    });
  }

  async confirmPaymentOtp(paymentId: string, otp: string): Promise<SasPayPaymentResponse> {
    return this.request<SasPayPaymentResponse>(
      'POST',
      `/payments/${encodeURIComponent(paymentId)}/confirm-otp/`,
      {
        body: { otp: otp.trim() },
      }
    );
  }

  async verifyPayment(paymentId: string): Promise<SasPayPaymentResponse> {
    return this.request<SasPayPaymentResponse>(
      'GET',
      `/payments/${encodeURIComponent(paymentId)}/verify/`
    );
  }

  async retryPayment(paymentId: string, idempotencyKey: string): Promise<SasPayPaymentResponse> {
    if (!idempotencyKey.trim()) {
      throw new Error('Idempotency-Key requis pour POST /payments/{payment_id}/retry/.');
    }
    return this.request<SasPayPaymentResponse>(
      'POST',
      `/payments/${encodeURIComponent(paymentId)}/retry/`,
      {
        idempotencyKey,
        body: {},
      }
    );
  }

  async initializePayout(
    payload: {
      amount: string;
      currency: string;
      country: string;
      network: string;
      phone_number: string;
      description?: string;
      metadata?: Record<string, unknown>;
    },
    idempotencyKey: string
  ): Promise<SasPayPayoutResponse> {
    if (!idempotencyKey.trim()) {
      throw new Error('Idempotency-Key requis pour POST /payouts/initialize/.');
    }
    const amount = assertDecimalAmountString(payload.amount);
    return this.request<SasPayPayoutResponse>('POST', '/payouts/initialize/', {
      idempotencyKey,
      body: {
        ...payload,
        amount,
      },
    });
  }

  async verifyPayout(payoutId: string): Promise<SasPayPayoutResponse> {
    return this.request<SasPayPayoutResponse>(
      'GET',
      `/payouts/${encodeURIComponent(payoutId)}/verify/`
    );
  }

  async createWalletTransfer(
    payload: {
      amount: string;
      currency: string;
      recipient_wallet_id: string;
      description?: string;
      metadata?: Record<string, unknown>;
    },
    idempotencyKey: string
  ): Promise<SasPayWalletTransferResponse> {
    if (!idempotencyKey.trim()) {
      throw new Error('Idempotency-Key requis pour POST /wallet-transfers/.');
    }
    const amount = assertDecimalAmountString(payload.amount);
    return this.request<SasPayWalletTransferResponse>('POST', '/wallet-transfers/', {
      idempotencyKey,
      body: {
        ...payload,
        amount,
      },
    });
  }
}

export interface WebhookSignatureCheckResult {
  valid: boolean;
  reason?:
    | 'missing_secret'
    | 'missing_headers'
    | 'invalid_timestamp'
    | 'timestamp_expired'
    | 'invalid_signature';
  timestampSeconds?: number;
}

export function verifySasPayWebhookSignature(input: {
  rawBody: Buffer | string;
  signature: string | undefined;
  timestamp: string | undefined;
  secret?: string;
  nowSeconds?: number;
  toleranceSeconds?: number;
}): WebhookSignatureCheckResult {
  const secret = (input.secret ?? env.saspayWebhookSecret).trim();
  if (!secret) {
    return { valid: false, reason: 'missing_secret' };
  }

  const sigRaw = input.signature?.trim() || '';
  const tsRaw = input.timestamp?.trim() || '';
  if (!sigRaw || !tsRaw) {
    return { valid: false, reason: 'missing_headers' };
  }

  const ts = Number.parseInt(tsRaw, 10);
  if (!Number.isFinite(ts) || String(ts) !== tsRaw) {
    return { valid: false, reason: 'invalid_timestamp' };
  }

  const now = input.nowSeconds ?? Math.floor(Date.now() / 1000);
  const tolerance = input.toleranceSeconds ?? 300;
  if (Math.abs(now - ts) > tolerance) {
    return { valid: false, reason: 'timestamp_expired', timestampSeconds: ts };
  }

  const rawText = Buffer.isBuffer(input.rawBody) ? input.rawBody.toString('utf8') : input.rawBody;
  const expectedHex = crypto
    .createHmac('sha256', secret)
    .update(`${ts}.${rawText}`, 'utf8')
    .digest('hex')
    .toLowerCase();

  const normalizedReceived = sigRaw.replace(/^sha256=/i, '').toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(normalizedReceived)) {
    return { valid: false, reason: 'invalid_signature', timestampSeconds: ts };
  }

  const expectedBuf = Buffer.from(expectedHex, 'hex');
  const receivedBuf = Buffer.from(normalizedReceived, 'hex');
  if (expectedBuf.length !== receivedBuf.length || !crypto.timingSafeEqual(expectedBuf, receivedBuf)) {
    return { valid: false, reason: 'invalid_signature', timestampSeconds: ts };
  }

  return { valid: true, timestampSeconds: ts };
}
