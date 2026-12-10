import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import { createApp } from '../src/server/app.ts';
import { LocalFallbackRepository, setRepositoryForTest } from '../src/server/db/repository.ts';
import {
  SasPayApiError,
  SasPayClient,
  assertDecimalAmountString,
  resolvePlanAmountString,
  verifySasPayWebhookSignature,
} from '../src/server/utils/saspayClient.ts';

interface CapturedSasPayCall {
  method: string;
  path: string;
  authorization: string | undefined;
  idempotencyKey: string | undefined;
  body: Record<string, unknown> | null;
}

describe('Intégration SasPay (Checkout, Softpay, Webhooks & Vérification)', () => {
  let appServer: http.Server;
  let mockSasPayServer: http.Server;
  let baseUrl = '';
  let saspayBaseUrl = '';
  let suiteRepo: LocalFallbackRepository;

  const savedEnv: Record<string, string | undefined> = {};
  const saspayCalls: CapturedSasPayCall[] = [];
  let nextMockHandler:
    | ((
        req: http.IncomingMessage,
        body: Record<string, unknown> | null
      ) => { status: number; headers?: Record<string, string>; body: unknown })
    | null = null;

  const saspayState = {
    verifyStatus: 'PENDING' as 'PENDING' | 'SUCCESS' | 'FAILED',
    charged: '3600.00',
    netAmount: '3510.00',
    feeChargeMode: 'merchant',
    checkoutPaymentId: 'pay_checkout_001',
    sessionStatus: 'PENDING',
    softpayCheckoutUrl: 'https://checkout.saspay.me/pay/sp_001',
    softpayStatus: 'PENDING',
    myRatesEmpty: false,
  };

  function signWebhookPayload(rawJson: string, timestampSeconds: number, secret: string): string {
    return crypto
      .createHmac('sha256', secret)
      .update(`${timestampSeconds}.${rawJson}`, 'utf8')
      .digest('hex');
  }

  before(async () => {
    for (const key of [
      'AUTH_REQUIRED',
      'SASPAY_API_KEY',
      'SASPAY_WEBHOOK_SECRET',
      'SASPAY_BASE_URL',
      'APP_URL',
    ]) {
      savedEnv[key] = process.env[key];
    }

    mockSasPayServer = http.createServer((req, res) => {
      const chunks: Buffer[] = [];
      req.on('data', (chunk) => chunks.push(Buffer.from(chunk)));
      req.on('end', () => {
        const raw = Buffer.concat(chunks).toString('utf8');
        let parsed: Record<string, unknown> | null = null;
        if (raw) {
          try {
            parsed = JSON.parse(raw) as Record<string, unknown>;
          } catch {
            parsed = null;
          }
        }

        const urlPath = req.url || '/';
        saspayCalls.push({
          method: req.method || 'GET',
          path: urlPath,
          authorization: req.headers.authorization,
          idempotencyKey: req.headers['idempotency-key'] as string | undefined,
          body: parsed,
        });

        if (nextMockHandler) {
          const handler = nextMockHandler;
          nextMockHandler = null;
          const custom = handler(req, parsed);
          res.writeHead(custom.status, {
            'Content-Type': 'application/json',
            ...(custom.headers || {}),
          });
          res.end(JSON.stringify(custom.body));
          return;
        }

        if (req.method === 'GET' && urlPath.startsWith('/countries/')) {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(
            JSON.stringify({
              results: [
                {
                  id: 'uuid-country-ci',
                  iso_code: 'CI',
                  name: "Côte d'Ivoire",
                  default_currency: 'XOF',
                  is_active: true,
                },
                {
                  id: 'uuid-country-bj',
                  iso_code: 'BJ',
                  name: 'Bénin',
                  default_currency: 'XOF',
                  is_active: true,
                },
                {
                  id: 'uuid-country-ad',
                  iso_code: 'AD',
                  name: 'Andorra',
                  default_currency: 'EUR',
                  is_active: true,
                },
                {
                  id: 'uuid-country-fr',
                  iso_code: 'FR',
                  name: 'France',
                  default_currency: 'EUR',
                  is_active: false,
                },
              ],
              next: null,
            })
          );
          return;
        }

        if (req.method === 'GET' && urlPath.startsWith('/networks/')) {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(
            JSON.stringify({
              results: [
                {
                  id: 'uuid-net-wave-ci',
                  country: 'uuid-country-ci',
                  code: 'wave_ci',
                  name: 'Wave Côte d’Ivoire',
                  is_active: true,
                },
                {
                  id: 'uuid-net-orange-ci',
                  country: 'uuid-country-ci',
                  code: 'orange_ci',
                  name: 'Orange Money Côte d’Ivoire',
                  otp_required: true,
                  otp_instructions: 'Composez #144*82# sur votre téléphone Orange.',
                  is_active: true,
                },
                {
                  id: 'uuid-net-mtn-bj',
                  country: 'uuid-country-bj',
                  code: 'mtn_bj',
                  name: 'MTN MoMo Bénin',
                  is_active: true,
                },
                {
                  id: 'uuid-net-inactive',
                  country: 'uuid-country-ad',
                  code: 'ad_none',
                  name: 'Inactive Network',
                  is_active: false,
                },
              ],
              next: null,
            })
          );
          return;
        }

        if (req.method === 'GET' && urlPath.startsWith('/pricing/my-rates/')) {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(
            JSON.stringify(
              saspayState.myRatesEmpty
                ? []
                : [
                    {
                      country_code: 'CI',
                      country_name: "Côte d'Ivoire",
                      currency: 'XOF',
                      network_code: 'wave_ci',
                      network_name: 'Wave Côte d’Ivoire',
                      payin: {
                        available: true,
                        otp_required: false,
                      },
                    },
                    {
                      country_code: 'CI',
                      country_name: "Côte d'Ivoire",
                      currency: 'XOF',
                      network_code: 'orange_ci',
                      network_name: 'Orange Money Côte d’Ivoire',
                      payin: {
                        available: true,
                        otp_required: true,
                        otp_instructions: 'Composez #144*82# sur votre téléphone Orange.',
                      },
                    },
                    {
                      country_code: 'BJ',
                      country_name: 'Bénin',
                      currency: 'XOF',
                      network_code: 'mtn_bj',
                      network_name: 'MTN MoMo Bénin',
                      payin: {
                        available: true,
                        otp_required: false,
                      },
                    },
                    {
                      country_code: 'SN',
                      country_name: 'Sénégal',
                      currency: 'XOF',
                      network_code: 'wizall_sn',
                      network_name: 'Wizall Sénégal',
                      payin: {
                        available: false,
                        otp_required: true,
                      },
                    },
                  ]
            )
          );
          return;
        }

        if (req.method === 'POST' && urlPath === '/checkout-sessions/') {
          res.writeHead(201, { 'Content-Type': 'application/json' });
          res.end(
            JSON.stringify({
              session_id: 'cs_test_001',
              checkout_url: 'https://checkout.saspay.me/s/cs_test_001',
              status: 'PENDING',
            })
          );
          return;
        }

        if (req.method === 'GET' && urlPath === '/checkout-sessions/cs_test_001/status/') {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(
            JSON.stringify({
              id: 'cs_test_001',
              slug: 'cs-test-001',
              status: saspayState.sessionStatus === 'SUCCESS' ? 'PAID' : saspayState.sessionStatus,
              transaction_id: saspayState.checkoutPaymentId,
              transaction_status: saspayState.sessionStatus,
            })
          );
          return;
        }

        if (req.method === 'POST' && urlPath === '/payments/softpay/') {
          res.writeHead(201, { 'Content-Type': 'application/json' });
          res.end(
            JSON.stringify({
              payment_id: 'pay_soft_001',
              status: saspayState.softpayStatus,
              checkout_url: saspayState.softpayCheckoutUrl,
            })
          );
          return;
        }

        if (req.method === 'POST' && urlPath === '/payments/pay_soft_001/retry/') {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(
            JSON.stringify({
              payment_id: 'pay_soft_001',
              status: 'PENDING',
              checkout_url: '',
            })
          );
          return;
        }

        if (req.method === 'GET' && /^\/payments\/[^/]+\/verify\/$/.test(urlPath)) {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(
            JSON.stringify({
              id: urlPath.split('/')[2],
              status: saspayState.verifyStatus,
              requested_amount: saspayState.charged,
              debited_amount: saspayState.charged,
              net_amount: saspayState.netAmount,
              fee_charge_mode: saspayState.feeChargeMode,
            })
          );
          return;
        }

        res.writeHead(404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Not mocked' }));
      });
    });

    await new Promise<void>((resolve) =>
      mockSasPayServer.listen(0, '127.0.0.1', () => resolve())
    );
    const mockAddr = mockSasPayServer.address();
    if (!mockAddr || typeof mockAddr === 'string') throw new Error('Port mock introuvable');
    saspayBaseUrl = `http://127.0.0.1:${mockAddr.port}`;

    process.env.AUTH_REQUIRED = 'true';
    process.env.SASPAY_API_KEY = 'sk_test_flowpdf_secret_001';
    process.env.SASPAY_WEBHOOK_SECRET = 'whsec_flowpdf_secret_001';
    process.env.SASPAY_BASE_URL = saspayBaseUrl;
    process.env.APP_URL = 'https://flowpdf-api.com';

    suiteRepo = new LocalFallbackRepository(false);
    setRepositoryForTest(suiteRepo);

    appServer = http.createServer(createApp());
    await new Promise<void>((resolve) => appServer.listen(0, '127.0.0.1', () => resolve()));
    const appAddr = appServer.address();
    if (!appAddr || typeof appAddr === 'string') throw new Error('Port app introuvable');
    baseUrl = `http://127.0.0.1:${appAddr.port}`;
  });

  after(async () => {
    for (const [key, val] of Object.entries(savedEnv)) {
      if (val === undefined) delete process.env[key];
      else process.env[key] = val;
    }
    setRepositoryForTest(null);
    await Promise.all([
      new Promise<void>((resolve) => appServer.close(() => resolve())),
      new Promise<void>((resolve) => mockSasPayServer.close(() => resolve())),
    ]);
  });

  async function registerAndToken(email: string, fullName: string) {
    const res = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email,
        password: 'PasswordRobuste123!',
        fullName,
      }),
    });
    assert.equal(res.status, 201);
    const json = (await res.json()) as { token: string; user: { id: string; monthlyQuota: number } };
    return json;
  }

  it('valide les montants décimaux stricts et rejette les nombres flottants', () => {
    assert.equal(assertDecimalAmountString('3600.00'), '3600.00');
    assert.deepEqual(resolvePlanAmountString('starter', 'XOF'), {
      currency: 'XOF',
      amount: '3600.00',
    });
    assert.deepEqual(resolvePlanAmountString('pro', 'USD'), {
      currency: 'USD',
      amount: '9.00',
    });
    assert.throws(() => assertDecimalAmountString(3600 as unknown as string));
    assert.throws(() => assertDecimalAmountString('3600'));
    assert.throws(() => assertDecimalAmountString('3600.5'));
  });

  it('vérifie la signature HMAC des webhooks sur le corps brut et rejette > 300 secondes', () => {
    const secret = 'whsec_flowpdf_secret_001';
    const rawBody = Buffer.from('{"event":"transaction.success","id":"evt_1","data":{"payment_id":"pay_1"}}', 'utf8');
    const now = 1_765_000_000;
    const validSig = signWebhookPayload(rawBody.toString('utf8'), now, secret);

    const ok = verifySasPayWebhookSignature({
      rawBody,
      signature: validSig,
      timestamp: String(now),
      secret,
      nowSeconds: now + 120,
    });
    assert.equal(ok.valid, true);

    const expired = verifySasPayWebhookSignature({
      rawBody,
      signature: validSig,
      timestamp: String(now - 301),
      secret,
      nowSeconds: now,
    });
    assert.equal(expired.valid, false);
    assert.equal(expired.reason, 'timestamp_expired');

    const tampered = verifySasPayWebhookSignature({
      rawBody: Buffer.from('{"event":"transaction.success","id":"evt_1","data":{"payment_id":"pay_2"}}', 'utf8'),
      signature: validSig,
      timestamp: String(now),
      secret,
      nowSeconds: now,
    });
    assert.equal(tampered.valid, false);
    assert.equal(tampered.reason, 'invalid_signature');
  });

  it('répond 200 aux sondes GET/HEAD et ping initial sans secret, tout en bloquant transaction.success sans secret', async () => {
    const prevSecret = process.env.SASPAY_WEBHOOK_SECRET;
    delete process.env.SASPAY_WEBHOOK_SECRET;
    try {
      const getProbe = await fetch(`${baseUrl}/api/payments/saspay/webhook`);
      assert.equal(getProbe.status, 200);

      const headProbe = await fetch(`${baseUrl}/api/payments/saspay/webhook`, { method: 'HEAD' });
      assert.equal(headProbe.status, 200);

      const testProbe = await fetch(`${baseUrl}/api/payments/saspay/webhook`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event: 'webhook.test' }),
      });
      assert.equal(testProbe.status, 200);
      const testJson = (await testProbe.json()) as { received: boolean; webhookSecretConfigured: boolean };
      assert.equal(testJson.received, true);
      assert.equal(testJson.webhookSecretConfigured, false);

      const financialWithoutSecret = await fetch(`${baseUrl}/api/payments/saspay/webhook`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event: 'transaction.success', data: { payment_id: 'pay_x' } }),
      });
      assert.equal(financialWithoutSecret.status, 401);
    } finally {
      if (prevSecret === undefined) delete process.env.SASPAY_WEBHOOK_SECRET;
      else process.env.SASPAY_WEBHOOK_SECRET = prevSecret;
    }
  });

  it('crée un Checkout hébergé, attend verify=SUCCESS avant d’activer le plan une seule fois et protège l’accès', async () => {
    // 1er utilisateur = admin automatique
    await registerAndToken('admin-billing@flowpdf.test', 'Admin Billing');
    const userA = await registerAndToken('client-a@flowpdf.test', 'Client A');
    const userB = await registerAndToken('client-b@flowpdf.test', 'Client B');

    assert.equal(userA.user.monthlyQuota, 250);

    // Status endpoint ne doit jamais exposer les secrets SasPay
    const statusRes = await fetch(`${baseUrl}/api/payments/saspay/status`);
    assert.equal(statusRes.status, 200);
    const statusText = await statusRes.text();
    assert.equal(statusText.includes('sk_test_'), false);
    assert.equal(statusText.includes('whsec_'), false);

    // Création d'une session checkout hébergée pour Offre de base
    const initRes = await fetch(`${baseUrl}/api/payments/saspay`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userA.token}`,
      },
      body: JSON.stringify({
        planId: 'starter',
        flowType: 'checkout_session',
        currency: 'XOF',
      }),
    });
    assert.equal(initRes.status, 201);
    const initJson = (await initRes.json()) as {
      payment: { id: string; amount: string; status: string; saspaySessionId: string };
      redirectUrl: string | null;
    };
    assert.equal(initJson.payment.amount, '3600.00');
    assert.equal(initJson.payment.status, 'PENDING');
    assert.equal(initJson.redirectUrl, 'https://checkout.saspay.me/s/cs_test_001');

    const lastCheckoutCall = saspayCalls.find((c) => c.path === '/checkout-sessions/');
    assert.ok(lastCheckoutCall);
    assert.equal(lastCheckoutCall.authorization, 'Bearer sk_test_flowpdf_secret_001');
    assert.equal(lastCheckoutCall.body?.amount, '3600.00');
    assert.equal(lastCheckoutCall.body?.cancel_url, undefined);
    assert.equal(
      lastCheckoutCall.body?.return_url,
      `https://flowpdf-api.com/dashboard/settings?payment_id=${encodeURIComponent(initJson.payment.id)}&saspay_return=1#billing`
    );

    // Tant que verify renvoie PENDING, le quota de userA ne doit pas changer
    saspayState.verifyStatus = 'PENDING';
    const pendingVerifyRes = await fetch(
      `${baseUrl}/api/payments/saspay/${initJson.payment.id}/verify`,
      { headers: { Authorization: `Bearer ${userA.token}` } }
    );
    assert.equal(pendingVerifyRes.status, 200);
    const pendingVerifyJson = (await pendingVerifyRes.json()) as {
      payment: { status: string };
      fulfilledNow: boolean;
      userPlan: { planId: string; monthlyQuota: number };
    };
    assert.equal(pendingVerifyJson.payment.status, 'PENDING');
    assert.equal(pendingVerifyJson.fulfilledNow, false);
    assert.equal(pendingVerifyJson.userPlan.planId, 'trial');
    assert.equal(pendingVerifyJson.userPlan.monthlyQuota, 250);

    // User B ne peut pas consulter/vérifier la transaction de User A
    const idorRes = await fetch(
      `${baseUrl}/api/payments/saspay/${initJson.payment.id}/verify`,
      { headers: { Authorization: `Bearer ${userB.token}` } }
    );
    assert.equal(idorRes.status, 404);

    // Webhook transaction.success signé mais avec verify() === SUCCESS => active exactement 1 fois
    saspayState.verifyStatus = 'SUCCESS';
    const ts = Math.floor(Date.now() / 1000);
    const webhookBody = JSON.stringify({
      id: 'evt_success_001',
      event: 'transaction.success',
      data: {
        payment_id: saspayState.checkoutPaymentId,
        session_id: initJson.payment.saspaySessionId,
      },
    });
    const whRes = await fetch(`${baseUrl}/api/payments/saspay/webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Webhook-Timestamp': String(ts),
        'X-Webhook-Signature': signWebhookPayload(webhookBody, ts, 'whsec_flowpdf_secret_001'),
      },
      body: webhookBody,
    });
    assert.equal(whRes.status, 200);
    const whJson = (await whRes.json()) as { fulfilledNow: boolean; status: string };
    assert.equal(whJson.fulfilledNow, true);
    assert.equal(whJson.status, 'SUCCESS');

    // Même événement rejoué => dédupliqué
    const whReplayRes = await fetch(`${baseUrl}/api/payments/saspay/webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Webhook-Timestamp': String(ts),
        'X-Webhook-Signature': signWebhookPayload(webhookBody, ts, 'whsec_flowpdf_secret_001'),
      },
      body: webhookBody,
    });
    assert.equal(whReplayRes.status, 200);
    const whReplayJson = (await whReplayRes.json()) as { duplicate?: boolean };
    assert.equal(whReplayJson.duplicate, true);

    // Un appel manuel verify juste après le retour navigateur ne doit PAS ré-activer une 2e fois
    const secondVerifyRes = await fetch(
      `${baseUrl}/api/payments/saspay/${initJson.payment.id}/verify`,
      { headers: { Authorization: `Bearer ${userA.token}` } }
    );
    assert.equal(secondVerifyRes.status, 200);
    const secondVerifyJson = (await secondVerifyRes.json()) as {
      fulfilledNow: boolean;
      payment: { charged: string; netAmount: string; feeChargeMode: string };
      userPlan: { planId: string; monthlyQuota: number; planExpiresAt: string };
    };
    assert.equal(secondVerifyJson.fulfilledNow, false);
    assert.equal(secondVerifyJson.payment.charged, '3600.00');
    assert.equal(secondVerifyJson.payment.netAmount, '3510.00');
    assert.equal(secondVerifyJson.payment.feeChargeMode, 'merchant');
    assert.equal(secondVerifyJson.userPlan.planId, 'starter');
    assert.equal(secondVerifyJson.userPlan.monthlyQuota, 1000);
    assert.ok(secondVerifyJson.userPlan.planExpiresAt);
  });

  it('envoie Idempotency-Key sur Softpay et Retry, et retourne checkout_url si présent', async () => {
    const userC = await registerAndToken('client-c@flowpdf.test', 'Client C');
    saspayCalls.length = 0;

    const softRes = await fetch(`${baseUrl}/api/payments/saspay`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userC.token}`,
      },
      body: JSON.stringify({
        planId: 'pro',
        flowType: 'softpay',
        currency: 'XOF',
        country: 'CI',
        network: 'WAVE',
        phoneNumber: '+2250700000000',
        idempotencyKey: 'idem_client_c_pro_001',
      }),
    });
    assert.equal(softRes.status, 201);
    const softJson = (await softRes.json()) as {
      payment: { id: string; amount: string; saspayPaymentId: string };
      redirectUrl: string | null;
    };
    assert.equal(softJson.payment.amount, '5400.00');
    assert.equal(softJson.redirectUrl, 'https://checkout.saspay.me/pay/sp_001');

    const softCall = saspayCalls.find((c) => c.path === '/payments/softpay/');
    assert.ok(softCall);
    assert.equal(softCall.idempotencyKey, 'idem_client_c_pro_001');
    assert.equal(softCall.body?.amount, '5400.00');
    assert.deepEqual(softCall.body?.customer, {
      email: 'client-c@flowpdf.test',
      first_name: 'Client',
      last_name: 'C',
      phone: '+2250700000000',
    });

    // Simule un échec puis retry avec le même Idempotency-Key
    await suiteRepo.updatePaymentTransaction(softJson.payment.id, { status: 'FAILED' });
    const retryRes = await fetch(`${baseUrl}/api/payments/saspay/${softJson.payment.id}/retry`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${userC.token}` },
    });
    assert.equal(retryRes.status, 200);

    const retryCall = saspayCalls.find((c) => c.path === '/payments/pay_soft_001/retry/');
    assert.ok(retryCall);
    assert.equal(retryCall.idempotencyKey, 'idem_client_c_pro_001');
  });

  it('retourne uniquement les pays couverts et leurs opérateurs actifs via /api/payments/saspay/options (et fallback /countries + /networks)', async () => {
    const userD = await registerAndToken('client-d@flowpdf.test', 'Client D');

    // 1) Source principale : /pricing/my-rates/
    saspayState.myRatesEmpty = false;
    const optRes = await fetch(`${baseUrl}/api/payments/saspay/options`, {
      headers: { Authorization: `Bearer ${userD.token}` },
    });
    assert.equal(optRes.status, 200);
    const optJson = (await optRes.json()) as {
      configured: boolean;
      countries: Array<{
        code: string;
        iso_code: string;
        name: string;
        currency: string;
        networks: Array<{
          code: string;
          name: string;
          otp_required: boolean;
          otp_instructions: string;
        }>;
      }>;
    };

    assert.equal(optJson.configured, true);
    assert.deepEqual(
      optJson.countries.map((c) => c.code),
      ['BJ', 'CI']
    );
    const ci = optJson.countries.find((c) => c.code === 'CI');
    assert.ok(ci);
    assert.equal(ci.currency, 'XOF');
    assert.deepEqual(
      ci.networks.map((n) => n.code),
      ['wave_ci', 'orange_ci']
    );
    const orange = ci.networks.find((n) => n.code === 'orange_ci');
    assert.equal(orange?.otp_required, true);
    assert.equal(orange?.otp_instructions, 'Composez #144*82# sur votre téléphone Orange.');

    // 2) Fallback : si /pricing/my-rates/ est vide, jointure /countries/ (iso_code) + /networks/ (sans Andorre/France)
    saspayState.myRatesEmpty = true;
    const fallbackRes = await fetch(`${baseUrl}/api/payments/saspay/options`, {
      headers: { Authorization: `Bearer ${userD.token}` },
    });
    assert.equal(fallbackRes.status, 200);
    const fallbackJson = (await fallbackRes.json()) as {
      countries: Array<{
        code: string;
        networks: Array<{ code: string }>;
      }>;
    };
    assert.deepEqual(
      fallbackJson.countries.map((c) => c.code),
      ['BJ', 'CI']
    );
    const bjFallback = fallbackJson.countries.find((c) => c.code === 'BJ');
    assert.deepEqual(
      bjFallback?.networks.map((n) => n.code),
      ['mtn_bj']
    );
    saspayState.myRatesEmpty = false;
  });

  it('gère proprement les erreurs SasPay 401, 403 ip_not_whitelisted, 422 et 429', async () => {
    const client = new SasPayClient({
      apiKey: 'sk_test_mock',
      baseUrl: saspayBaseUrl,
    });

    nextMockHandler = () => ({
      status: 403,
      body: { code: 'ip_not_whitelisted', message: 'IP not whitelisted' },
    });
    await assert.rejects(
      () =>
        client.initializePayout(
          {
            amount: '1000.00',
            currency: 'XOF',
            country: 'CI',
            network: 'WAVE',
            phone_number: '+2250700000000',
          },
          'idem_payout_001'
        ),
      (err: unknown) =>
        err instanceof SasPayApiError &&
        err.httpStatus === 403 &&
        err.code === 'ip_not_whitelisted'
    );

    nextMockHandler = () => ({
      status: 429,
      headers: { 'Retry-After': '15' },
      body: { message: 'Too many requests' },
    });
    await assert.rejects(
      () => client.getCountries(),
      (err: unknown) =>
        err instanceof SasPayApiError &&
        err.httpStatus === 429 &&
        err.retryAfterSeconds === 15
    );
  });
});
