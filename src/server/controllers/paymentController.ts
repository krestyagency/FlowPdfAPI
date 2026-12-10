import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.ts';
import {
  getRepository,
  type FlowPdfRepository,
  type PaymentTransactionRecord,
} from '../db/repository.ts';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import { AppError } from '../middleware/errorHandler.ts';
import { logger } from '../utils/logger.ts';
import {
  SASPAY_PLANS,
  SasPayApiError,
  SasPayClient,
  normalizeDecimalAmount,
  normalizeSasPayStatus,
  resolvePlanAmountString,
  verifySasPayWebhookSignature,
  type SasPayPlanId,
} from '../utils/saspayClient.ts';

export function serializePaymentTransaction(tx: PaymentTransactionRecord) {
  const plan = SASPAY_PLANS[tx.planId];
  return {
    id: tx.id,
    provider: tx.provider,
    flowType: tx.flowType,
    planId: tx.planId,
    planName: plan?.name || tx.planId,
    saspayPaymentId: tx.saspayPaymentId,
    saspaySessionId: tx.saspaySessionId,
    checkoutUrl: tx.checkoutUrl || null,
    status: tx.status,
    amount: tx.amount,
    charged: tx.charged,
    netAmount: tx.netAmount,
    feeChargeMode: tx.feeChargeMode,
    currency: tx.currency,
    country: tx.country || null,
    network: tx.network || null,
    requiresOtp: Boolean(tx.metadata?.requiresOtp),
    lastErrorCode: tx.lastErrorCode,
    lastErrorMessage: tx.lastErrorMessage,
    fulfilledAt: tx.fulfilledAt,
    createdAt: tx.createdAt,
    updatedAt: tx.updatedAt,
  };
}

function mapSasPayErrorToAppError(err: unknown): AppError {
  if (err instanceof AppError) return err;
  if (err instanceof SasPayApiError) {
    const safeStatus =
      err.httpStatus >= 400 && err.httpStatus < 500
        ? err.httpStatus
        : err.httpStatus === 503 || err.httpStatus === 504
          ? err.httpStatus
          : 502;
    return new AppError(safeStatus, err.message, err.code, err.details);
  }
  return new AppError(502, 'Erreur de communication avec SasPay.', 'SASPAY_UNKNOWN_ERROR');
}

async function verifyAndMaybeFulfillTransaction(
  repo: FlowPdfRepository,
  client: SasPayClient,
  tx: PaymentTransactionRecord,
  ipAddress: string | null = null
): Promise<{
  transaction: PaymentTransactionRecord;
  fulfilledNow: boolean;
}> {
  if (tx.fulfilledAt) {
    return { transaction: tx, fulfilledNow: false };
  }

  let current = tx;

  if (current.flowType === 'checkout_session' && !current.saspayPaymentId && current.saspaySessionId) {
    const sessionStatus = await client.getCheckoutSessionStatus(current.saspaySessionId);
    const discoveredPaymentId =
      (typeof sessionStatus.transaction_id === 'string' && sessionStatus.transaction_id.trim()) ||
      (typeof sessionStatus.payment_id === 'string' && sessionStatus.payment_id.trim()) ||
      null;
    const normalizedSessionStatus = normalizeSasPayStatus(
      sessionStatus.transaction_status || sessionStatus.status
    );

    if (discoveredPaymentId) {
      const updated = await repo.updatePaymentTransaction(current.id, {
        saspayPaymentId: discoveredPaymentId,
        status: normalizedSessionStatus === 'SUCCESS' ? 'PENDING' : normalizedSessionStatus,
      });
      if (updated) current = updated;
    } else {
      if (
        normalizedSessionStatus === 'FAILED' ||
        normalizedSessionStatus === 'CANCELLED' ||
        normalizedSessionStatus === 'EXPIRED'
      ) {
        const updated = await repo.updatePaymentTransaction(current.id, {
          status: normalizedSessionStatus,
        });
        if (updated) current = updated;
      }
      return { transaction: current, fulfilledNow: false };
    }
  }

  if (!current.saspayPaymentId) {
    return { transaction: current, fulfilledNow: false };
  }

  // Strictement conforme aux règles SasPay : ne livrer que lorsque GET /payments/{id}/verify/ renvoie SUCCESS.
  const verification = await client.verifyPayment(current.saspayPaymentId);
  const verifiedStatus = normalizeSasPayStatus(verification.status);
  const charged =
    normalizeDecimalAmount(verification.debited_amount ?? verification.charged) ?? current.charged;
  const netAmount =
    normalizeDecimalAmount(verification.net_amount ?? verification.requested_amount) ??
    current.netAmount;
  const feeChargeMode =
    typeof verification.fee_charge_mode === 'string' && verification.fee_charge_mode
      ? verification.fee_charge_mode
      : current.feeChargeMode;

  if (verifiedStatus === 'SUCCESS') {
    const plan = SASPAY_PLANS[current.planId];
    const fulfilled = await repo.markPaymentFulfilledAndUpgradeUser({
      transactionId: current.id,
      saspayPaymentId: current.saspayPaymentId,
      saspaySessionId: current.saspaySessionId,
      charged,
      netAmount,
      feeChargeMode,
      planId: plan.id,
      monthlyQuota: plan.monthlyQuota,
      planDurationDays: plan.durationDays,
    });

    if (fulfilled.fulfilledNow) {
      await repo.createAuditLog({
        userId: current.userId,
        action: 'payment.succeeded',
        resourceType: 'payment_transaction',
        resourceId: current.id,
        ipAddress,
        metadata: {
          provider: 'saspay',
          planId: plan.id,
          amount: current.amount,
          charged,
          netAmount,
          currency: current.currency,
          saspayPaymentId: current.saspayPaymentId,
        },
      });
    }

    return {
      transaction: fulfilled.transaction || current,
      fulfilledNow: fulfilled.fulfilledNow,
    };
  }

  const updated = await repo.updatePaymentTransaction(current.id, {
    status: verifiedStatus,
    charged,
    netAmount,
    feeChargeMode,
    lastErrorCode:
      verifiedStatus === 'FAILED' && typeof verification.error_code === 'string'
        ? verification.error_code
        : current.lastErrorCode,
    lastErrorMessage:
      verifiedStatus === 'FAILED' && typeof verification.message === 'string'
        ? verification.message
        : current.lastErrorMessage,
  });

  return {
    transaction: updated || current,
    fulfilledNow: false,
  };
}

export function createPaymentHandlers(getClient: () => SasPayClient = () => new SasPayClient()) {
  async function getSasPayStatus(_req: Request, res: Response) {
    const apiKey = env.saspayApiKey;
    const mode = !apiKey
      ? 'unconfigured'
      : apiKey.startsWith('sk_live_')
        ? 'live'
        : 'test';

    res.json({
      configured: Boolean(apiKey),
      webhookConfigured: Boolean(env.saspayWebhookSecret),
      mode,
      plans: Object.values(SASPAY_PLANS).map((p) => ({
        id: p.id,
        name: p.name,
        monthlyQuota: p.monthlyQuota,
        durationDays: p.durationDays,
        prices: p.prices,
      })),
    });
  }

  async function getSasPayOptions(_req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const client = getClient();
      if (!client.isConfigured()) {
        res.json({
          configured: false,
          countries: [],
          rates: [],
        });
        return;
      }

      const [rates, rawCountries, rawNetworks] = await Promise.all([
        client.getMyRates().catch(() => []),
        client.getCountries().catch(() => []),
        client.getNetworks().catch(() => []),
      ]);

      type NormalizedCountry = {
        code: string;
        iso_code: string;
        name: string;
        currency: string;
        currencies: string[];
        networks: Array<{
          code: string;
          name: string;
          display_name: string;
          otp_required: boolean;
          requires_otp: boolean;
          otp_instructions: string;
          currencies: string[];
        }>;
      };

      const groupedByCountry = new Map<string, NormalizedCountry>();

      // 1) Source principale : GET /pricing/my-rates/ (pays + réseaux réellement actifs pour ce marchand)
      for (const rate of rates) {
        if (rate.payin && rate.payin.available === false) continue;
        const code = (rate.country_code || '').trim().toUpperCase();
        const netCode = (rate.network_code || '').trim();
        if (!code || !netCode) continue;

        const currency = (rate.currency || 'XOF').trim().toUpperCase();
        let entry = groupedByCountry.get(code);
        if (!entry) {
          entry = {
            code,
            iso_code: code,
            name: rate.country_name || code,
            currency,
            currencies: [currency],
            networks: [],
          };
          groupedByCountry.set(code, entry);
        } else if (!entry.currencies.includes(currency)) {
          entry.currencies.push(currency);
        }

        if (!entry.networks.some((n) => n.code === netCode)) {
          const otpRequired = Boolean(rate.payin?.otp_required);
          entry.networks.push({
            code: netCode,
            name: rate.network_name || netCode,
            display_name: rate.network_name || netCode,
            otp_required: otpRequired,
            requires_otp: otpRequired,
            otp_instructions: rate.payin?.otp_instructions || '',
            currencies: [currency],
          });
        }
      }

      // 2) Fallback : croisement /countries/ + /networks/ si /pricing/my-rates/ ne renvoie rien
      if (groupedByCountry.size === 0 && rawCountries.length > 0) {
        const networksByCountryUuid = new Map<string, typeof rawNetworks>();
        for (const net of rawNetworks) {
          if (net.is_active === false || !net.country) continue;
          const list = networksByCountryUuid.get(net.country) || [];
          list.push(net);
          networksByCountryUuid.set(net.country, list);
        }

        for (const c of rawCountries) {
          if (c.is_active === false) continue;
          const code = (c.iso_code || c.code || '').trim().toUpperCase();
          if (!code) continue;

          const embedded = c.networks || c.providers || [];
          const joined = c.id ? networksByCountryUuid.get(c.id) || [] : [];
          const combined = (embedded.length > 0 ? embedded : joined).filter(
            (n) => n.is_active !== false && (n.code || n.name)
          );

          if (combined.length === 0) continue;

          const currency = (c.default_currency || c.currency || c.currencies?.[0] || 'XOF')
            .trim()
            .toUpperCase();

          groupedByCountry.set(code, {
            code,
            iso_code: code,
            name: c.name || code,
            currency,
            currencies: c.currencies?.length ? c.currencies : [currency],
            networks: combined.map((n) => {
              const netCode = (n.code || n.name || '').trim();
              const netName = (n.display_name || n.name || netCode).trim();
              const otpRequired = Boolean(n.otp_required || n.requires_otp);
              return {
                code: netCode,
                name: netName,
                display_name: netName,
                otp_required: otpRequired,
                requires_otp: otpRequired,
                otp_instructions: n.otp_instructions || '',
                currencies: n.currencies?.length ? n.currencies : [currency],
              };
            }),
          });
        }
      }

      const countries = Array.from(groupedByCountry.values()).sort((a, b) =>
        a.name.localeCompare(b.name, 'fr')
      );

      res.json({
        configured: true,
        countries,
        rates,
      });
    } catch (err) {
      next(mapSasPayErrorToAppError(err));
    }
  }

  async function listMyPayments(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const repo = getRepository();
      const items = await repo.listPaymentTransactionsByUser(req.currentUser!.id, 30);
      res.json({
        payments: items.map(serializePaymentTransaction),
      });
    } catch (err) {
      next(err);
    }
  }

  async function initiateSasPayPayment(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ) {
    try {
      const client = getClient();
      if (!client.isConfigured()) {
        throw new AppError(
          503,
          'Le paiement en ligne SasPay n’est pas encore configuré sur ce serveur.',
          'SASPAY_NOT_CONFIGURED'
        );
      }

      const user = req.currentUser!;
      const repo = getRepository();
      const body = req.body as {
        planId: SasPayPlanId;
        flowType: 'checkout_session' | 'softpay';
        currency: 'XOF' | 'XAF' | 'USD';
        country?: string;
        network?: string;
        phoneNumber?: string;
        otp?: string;
        idempotencyKey?: string;
      };

      const plan = SASPAY_PLANS[body.planId];
      if (!plan) {
        throw new AppError(400, 'Offre sélectionnée invalide.', 'INVALID_PLAN');
      }

      const idempotencyKey = body.idempotencyKey?.trim() || crypto.randomUUID();
      const existingByKey = await repo.findPaymentTransactionByIdempotencyKey(idempotencyKey);
      if (existingByKey) {
        if (existingByKey.userId !== user.id) {
          throw new AppError(409, 'Clé d’idempotence déjà utilisée.', 'IDEMPOTENCY_CONFLICT');
        }
        res.status(200).json({
          payment: serializePaymentTransaction(existingByKey),
          redirectUrl: existingByKey.checkoutUrl || null,
          requiresOtp: Boolean(existingByKey.metadata?.requiresOtp),
          fulfilledNow: false,
        });
        return;
      }

      const resolved = resolvePlanAmountString(plan.id, body.currency || 'XOF');

      let tx = await repo.createPaymentTransaction({
        userId: user.id,
        provider: 'saspay',
        flowType: body.flowType,
        planId: plan.id,
        idempotencyKey,
        status: 'CREATED',
        amount: resolved.amount,
        currency: resolved.currency,
        country: (body.country || '').toUpperCase(),
        network: body.network || '',
        customerEmail: user.email,
        metadata: {
          planName: plan.name,
          monthlyQuota: plan.monthlyQuota,
        },
      });

      const returnUrl = `${env.appUrl}/dashboard/settings?payment_id=${encodeURIComponent(tx.id)}&saspay_return=1#billing`;

      try {
        if (body.flowType === 'checkout_session') {
          const sessionRes = await client.createCheckoutSession({
            amount: resolved.amount,
            currency: resolved.currency,
            description: `FlowPDF API — ${plan.name} (1 mois · ${plan.monthlyQuota} PDF)`,
            ...(body.country?.trim() ? { country: body.country.trim().toUpperCase() } : {}),
            customer_email: user.email,
            customer_name: user.fullName || user.email.split('@')[0],
            return_url: returnUrl,
            metadata: {
              flowpdf_transaction_id: tx.id,
              flowpdf_user_id: user.id,
              flowpdf_plan_id: plan.id,
            },
          });

          const saspaySessionId =
            (typeof sessionRes.session_id === 'string' && sessionRes.session_id) ||
            (typeof sessionRes.id === 'string' && sessionRes.id) ||
            null;
          const saspayPaymentId =
            (typeof sessionRes.transaction_id === 'string' && sessionRes.transaction_id) ||
            (typeof sessionRes.payment_id === 'string' && sessionRes.payment_id) ||
            null;
          const checkoutUrl =
            (typeof sessionRes.checkout_url === 'string' && sessionRes.checkout_url) ||
            (typeof sessionRes.url === 'string' && sessionRes.url) ||
            '';

          tx =
            (await repo.updatePaymentTransaction(tx.id, {
              saspaySessionId,
              saspayPaymentId,
              checkoutUrl,
              status: normalizeSasPayStatus(sessionRes.status || 'PENDING'),
            })) || tx;
        } else {
          const nameParts = (user.fullName || user.email.split('@')[0]).trim().split(/\s+/);
          const firstName = nameParts[0] || 'Client';
          const lastName = nameParts.slice(1).join(' ') || firstName;

          const softpayRes = await client.createSoftpayPayment(
            {
              amount: resolved.amount,
              currency: resolved.currency,
              country: (body.country || '').toUpperCase(),
              network: body.network || '',
              customer: {
                email: user.email,
                first_name: firstName,
                last_name: lastName,
                phone: body.phoneNumber?.trim() || '',
              },
              description: `FlowPDF API — ${plan.name} (1 mois)`,
              ...(body.otp?.trim() ? { otp: body.otp.trim() } : {}),
              metadata: {
                flowpdf_transaction_id: tx.id,
                flowpdf_user_id: user.id,
                flowpdf_plan_id: plan.id,
              },
            },
            tx.idempotencyKey
          );

          const saspayPaymentId =
            (typeof softpayRes.payment_id === 'string' && softpayRes.payment_id) ||
            (typeof softpayRes.id === 'string' && softpayRes.id) ||
            null;
          const checkoutUrl =
            typeof softpayRes.checkout_url === 'string' && softpayRes.checkout_url
              ? softpayRes.checkout_url
              : '';
          const requiresOtp = Boolean(
            softpayRes.requires_otp ||
              softpayRes.next_action === 'otp' ||
              softpayRes.status?.toUpperCase() === 'OTP_REQUIRED'
          );

          tx =
            (await repo.updatePaymentTransaction(tx.id, {
              saspayPaymentId,
              checkoutUrl,
              status: normalizeSasPayStatus(softpayRes.status || 'PENDING'),
              charged: normalizeDecimalAmount(softpayRes.debited_amount ?? softpayRes.charged),
              netAmount: normalizeDecimalAmount(
                softpayRes.net_amount ?? softpayRes.requested_amount
              ),
              feeChargeMode:
                typeof softpayRes.fee_charge_mode === 'string' ? softpayRes.fee_charge_mode : null,
              metadata: {
                ...tx.metadata,
                requiresOtp,
                nextAction: softpayRes.next_action || null,
              },
            })) || tx;
        }
      } catch (err) {
        const mapped = mapSasPayErrorToAppError(err);
        await repo.updatePaymentTransaction(tx.id, {
          status: 'FAILED',
          lastErrorCode: mapped.code,
          lastErrorMessage: mapped.message,
        });
        throw mapped;
      }

      await repo.createAuditLog({
        userId: user.id,
        action: 'payment.initiated',
        resourceType: 'payment_transaction',
        resourceId: tx.id,
        ipAddress: req.ip || null,
        metadata: {
          provider: 'saspay',
          flowType: tx.flowType,
          planId: tx.planId,
          amount: tx.amount,
          currency: tx.currency,
          saspayPaymentId: tx.saspayPaymentId,
          saspaySessionId: tx.saspaySessionId,
        },
      });

      let fulfilledNow = false;
      if (tx.status === 'SUCCESS' && tx.saspayPaymentId) {
        const verified = await verifyAndMaybeFulfillTransaction(repo, client, tx, req.ip || null);
        tx = verified.transaction;
        fulfilledNow = verified.fulfilledNow;
      }

      res.status(201).json({
        payment: serializePaymentTransaction(tx),
        redirectUrl: tx.checkoutUrl || null,
        requiresOtp: Boolean(tx.metadata?.requiresOtp),
        fulfilledNow,
      });
    } catch (err) {
      next(mapSasPayErrorToAppError(err));
    }
  }

  async function confirmSasPayOtp(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const repo = getRepository();
      const tx = await repo.findPaymentTransactionById(String(req.params.id));
      if (!tx || tx.userId !== req.currentUser!.id) {
        throw new AppError(404, 'Transaction de paiement introuvable.', 'PAYMENT_NOT_FOUND');
      }
      if (!tx.saspayPaymentId) {
        throw new AppError(
          409,
          'Aucun identifiant de paiement SasPay associé à cette transaction.',
          'MISSING_PAYMENT_ID'
        );
      }

      const client = getClient();
      const { otp } = req.body as { otp: string };
      const otpRes = await client.confirmPaymentOtp(tx.saspayPaymentId, otp);

      const updated =
        (await repo.updatePaymentTransaction(tx.id, {
          status: normalizeSasPayStatus(otpRes.status || 'PENDING'),
          checkoutUrl:
            typeof otpRes.checkout_url === 'string' && otpRes.checkout_url
              ? otpRes.checkout_url
              : tx.checkoutUrl,
          metadata: {
            ...tx.metadata,
            requiresOtp: false,
          },
        })) || tx;

      const verified = await verifyAndMaybeFulfillTransaction(
        repo,
        client,
        updated,
        req.ip || null
      );

      res.json({
        payment: serializePaymentTransaction(verified.transaction),
        redirectUrl: verified.transaction.checkoutUrl || null,
        fulfilledNow: verified.fulfilledNow,
      });
    } catch (err) {
      next(mapSasPayErrorToAppError(err));
    }
  }

  async function retrySasPayPayment(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const repo = getRepository();
      const tx = await repo.findPaymentTransactionById(String(req.params.id));
      if (!tx || tx.userId !== req.currentUser!.id) {
        throw new AppError(404, 'Transaction de paiement introuvable.', 'PAYMENT_NOT_FOUND');
      }
      if (tx.fulfilledAt || tx.status === 'SUCCESS') {
        throw new AppError(409, 'Ce paiement a déjà été validé.', 'PAYMENT_ALREADY_SUCCEEDED');
      }
      if (!tx.saspayPaymentId) {
        throw new AppError(
          409,
          'Impossible de relancer cette session ; créez un nouveau paiement.',
          'RETRY_UNSUPPORTED'
        );
      }

      const client = getClient();
      const retryRes = await client.retryPayment(tx.saspayPaymentId, tx.idempotencyKey);

      const updated =
        (await repo.updatePaymentTransaction(tx.id, {
          status: normalizeSasPayStatus(retryRes.status || 'PENDING'),
          checkoutUrl:
            typeof retryRes.checkout_url === 'string' && retryRes.checkout_url
              ? retryRes.checkout_url
              : tx.checkoutUrl,
          lastErrorCode: null,
          lastErrorMessage: null,
        })) || tx;

      res.json({
        payment: serializePaymentTransaction(updated),
        redirectUrl: updated.checkoutUrl || null,
      });
    } catch (err) {
      next(mapSasPayErrorToAppError(err));
    }
  }

  async function verifySasPayPayment(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const repo = getRepository();
      const tx = await repo.findPaymentTransactionById(String(req.params.id));
      if (!tx || tx.userId !== req.currentUser!.id) {
        throw new AppError(404, 'Transaction de paiement introuvable.', 'PAYMENT_NOT_FOUND');
      }

      const client = getClient();
      const verified = await verifyAndMaybeFulfillTransaction(repo, client, tx, req.ip || null);
      const refreshedUser = await repo.findUserById(req.currentUser!.id);

      res.json({
        payment: serializePaymentTransaction(verified.transaction),
        fulfilledNow: verified.fulfilledNow,
        userPlan: refreshedUser
          ? {
              planId: refreshedUser.planId,
              planExpiresAt: refreshedUser.planExpiresAt,
              monthlyQuota: refreshedUser.monthlyQuota,
            }
          : null,
      });
    } catch (err) {
      next(mapSasPayErrorToAppError(err));
    }
  }

  async function cancelSasPayCheckout(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const repo = getRepository();
      const tx = await repo.findPaymentTransactionById(String(req.params.id));
      if (!tx || tx.userId !== req.currentUser!.id) {
        throw new AppError(404, 'Transaction de paiement introuvable.', 'PAYMENT_NOT_FOUND');
      }
      if (tx.fulfilledAt || tx.status === 'SUCCESS') {
        throw new AppError(
          409,
          'Impossible d’annuler un paiement déjà confirmé.',
          'PAYMENT_ALREADY_SUCCEEDED'
        );
      }

      if (tx.saspaySessionId) {
        const client = getClient();
        await client.cancelCheckoutSession(tx.saspaySessionId);
      }

      const updated =
        (await repo.updatePaymentTransaction(tx.id, {
          status: 'CANCELLED',
        })) || tx;

      await repo.createAuditLog({
        userId: req.currentUser!.id,
        action: 'payment.cancelled',
        resourceType: 'payment_transaction',
        resourceId: tx.id,
        ipAddress: req.ip || null,
        metadata: { provider: 'saspay', saspaySessionId: tx.saspaySessionId },
      });

      res.json({
        payment: serializePaymentTransaction(updated),
      });
    } catch (err) {
      next(mapSasPayErrorToAppError(err));
    }
  }

  async function probeSasPayWebhook(req: Request, res: Response) {
    if (req.method === 'HEAD' || req.method === 'OPTIONS') {
      res.status(200).end();
      return;
    }
    res.status(200).json({
      ok: true,
      service: 'flowpdf',
      webhook: 'saspay',
      webhookSecretConfigured: Boolean(env.saspayWebhookSecret),
    });
  }

  async function handleSasPayWebhook(req: Request, res: Response, next: NextFunction) {
    try {
      const rawBody =
        (req as Request & { rawBody?: Buffer }).rawBody ??
        Buffer.from(JSON.stringify(req.body ?? {}), 'utf8');

      const rawText = rawBody.toString('utf8').trim();
      const signature = req.header('X-Webhook-Signature') ?? req.header('x-webhook-signature');
      const timestamp = req.header('X-Webhook-Timestamp') ?? req.header('x-webhook-timestamp');

      const sigCheck = verifySasPayWebhookSignature({
        rawBody,
        signature,
        timestamp,
      });

      if (!sigCheck.valid) {
        // Lors de l'enregistrement initial du webhook dans le dashboard SasPay,
        // SASPAY_WEBHOOK_SECRET n'existe pas encore côté Dokploy : on autorise uniquement
        // les pings non-financiers (webhook.test / ping / corps vide) à répondre 200
        // sans jamais muter ni livrer quoi que ce soit.
        if (sigCheck.reason === 'missing_secret') {
          let probePayload: Record<string, unknown> = {};
          if (rawText) {
            try {
              const parsed = JSON.parse(rawText);
              if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
                probePayload = parsed as Record<string, unknown>;
              }
            } catch {
              probePayload = {};
            }
          }
          const probeEvent = String(
            probePayload.event || probePayload.type || req.header('X-Webhook-Event') || ''
          )
            .trim()
            .toLowerCase();
          const isFinancialEvent =
            probeEvent.startsWith('transaction.') ||
            probeEvent.startsWith('checkout_session.') ||
            probeEvent.startsWith('settlement.') ||
            probeEvent.startsWith('wallet_transfer.');

          if (!isFinancialEvent && (!rawText || probeEvent === '' || probeEvent === 'webhook.test' || probeEvent === 'ping' || probeEvent === 'test' || probeEvent === 'webhook.ping' || probeEvent === 'webhook.verify' || probePayload.test === true)) {
            res.status(200).json({
              received: true,
              test: true,
              webhookSecretConfigured: false,
              ...(typeof probePayload.challenge === 'string'
                ? { challenge: probePayload.challenge.slice(0, 200) }
                : {}),
            });
            return;
          }
        }

        logger.warn('Webhook SasPay rejeté : signature ou horodatage invalide', {
          reason: sigCheck.reason,
        });
        res.status(401).json({
          error: 'Signature webhook SasPay invalide ou expirée.',
          code: sigCheck.reason || 'invalid_webhook_signature',
        });
        return;
      }

      let payload: Record<string, unknown>;
      try {
        payload = JSON.parse(rawBody.toString('utf8')) as Record<string, unknown>;
      } catch {
        res.status(400).json({ error: 'Corps JSON webhook invalide.', code: 'invalid_json' });
        return;
      }

      const eventType = String(payload.event || payload.type || 'unknown');
      const eventData =
        payload.data && typeof payload.data === 'object'
          ? (payload.data as Record<string, unknown>)
          : payload;

      const saspayPaymentId =
        (typeof eventData.payment_id === 'string' && eventData.payment_id) ||
        (typeof eventData.id === 'string' && eventType.startsWith('transaction.') ? eventData.id : null) ||
        null;
      const saspaySessionId =
        (typeof eventData.session_id === 'string' && eventData.session_id) ||
        (typeof eventData.checkout_session_id === 'string' && eventData.checkout_session_id) ||
        (typeof eventData.id === 'string' && eventType.startsWith('checkout_session.')
          ? eventData.id
          : null) ||
        null;

      const explicitEventId =
        (typeof payload.id === 'string' && payload.id) ||
        (typeof payload.event_id === 'string' && payload.event_id) ||
        '';
      const eventHash = crypto
        .createHash('sha256')
        .update(rawBody)
        .digest('hex')
        .slice(0, 16);
      const eventKey = explicitEventId
        ? `${eventType}:${explicitEventId}`
        : `${eventType}:${saspayPaymentId || saspaySessionId || 'none'}:${sigCheck.timestampSeconds}:${eventHash}`;

      const repo = getRepository();
      const firstTime = await repo.recordWebhookEventOnce({
        eventKey,
        eventType,
        saspayPaymentId,
        payload,
      });

      if (!firstTime) {
        res.status(200).json({ received: true, duplicate: true });
        return;
      }

      if (eventType === 'webhook.test') {
        res.status(200).json({ received: true, test: true });
        return;
      }

      let tx: PaymentTransactionRecord | null = null;
      if (saspayPaymentId) {
        tx = await repo.findPaymentTransactionBySasPayPaymentId(saspayPaymentId);
      }
      if (!tx && saspaySessionId) {
        tx = await repo.findPaymentTransactionBySasPaySessionId(saspaySessionId);
      }
      if (!tx && eventData.metadata && typeof eventData.metadata === 'object') {
        const meta = eventData.metadata as Record<string, unknown>;
        if (typeof meta.flowpdf_transaction_id === 'string') {
          tx = await repo.findPaymentTransactionById(meta.flowpdf_transaction_id);
        }
      }

      if (!tx) {
        logger.warn('Webhook SasPay ignoré : aucune transaction locale correspondante', {
          eventType,
          saspayPaymentId,
          saspaySessionId,
        });
        res.status(200).json({ received: true, matched: false });
        return;
      }

      if (saspayPaymentId && !tx.saspayPaymentId) {
        tx =
          (await repo.updatePaymentTransaction(tx.id, { saspayPaymentId })) || tx;
      }

      if (eventType === 'transaction.success') {
        const client = getClient();
        const verified = await verifyAndMaybeFulfillTransaction(repo, client, tx, req.ip || null);
        res.status(200).json({
          received: true,
          matched: true,
          fulfilledNow: verified.fulfilledNow,
          status: verified.transaction.status,
        });
        return;
      }

      if (eventType === 'transaction.failed' && !tx.fulfilledAt) {
        await repo.updatePaymentTransaction(tx.id, {
          status: 'FAILED',
          lastErrorCode:
            typeof eventData.error_code === 'string' ? eventData.error_code : 'transaction_failed',
          lastErrorMessage:
            typeof eventData.message === 'string'
              ? eventData.message
              : 'Le paiement a échoué chez SasPay.',
        });
        await repo.createAuditLog({
          userId: tx.userId,
          action: 'payment.failed',
          resourceType: 'payment_transaction',
          resourceId: tx.id,
          ipAddress: req.ip || null,
          metadata: { provider: 'saspay', saspayPaymentId },
        });
      } else if (eventType === 'checkout_session.expired' && !tx.fulfilledAt) {
        await repo.updatePaymentTransaction(tx.id, { status: 'EXPIRED' });
      }

      res.status(200).json({ received: true, matched: true });
    } catch (err) {
      next(err);
    }
  }

  return {
    getSasPayStatus,
    getSasPayOptions,
    listMyPayments,
    initiateSasPayPayment,
    confirmSasPayOtp,
    retrySasPayPayment,
    verifySasPayPayment,
    cancelSasPayCheckout,
    probeSasPayWebhook,
    handleSasPayWebhook,
  };
}

const defaultHandlers = createPaymentHandlers();

export const getSasPayStatus = defaultHandlers.getSasPayStatus;
export const getSasPayOptions = defaultHandlers.getSasPayOptions;
export const listMyPayments = defaultHandlers.listMyPayments;
export const initiateSasPayPayment = defaultHandlers.initiateSasPayPayment;
export const confirmSasPayOtp = defaultHandlers.confirmSasPayOtp;
export const retrySasPayPayment = defaultHandlers.retrySasPayPayment;
export const verifySasPayPayment = defaultHandlers.verifySasPayPayment;
export const cancelSasPayCheckout = defaultHandlers.cancelSasPayCheckout;
export const probeSasPayWebhook = defaultHandlers.probeSasPayWebhook;
export const handleSasPayWebhook = defaultHandlers.handleSasPayWebhook;
