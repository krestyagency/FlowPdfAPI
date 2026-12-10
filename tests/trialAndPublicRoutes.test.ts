import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createApp } from '../src/server/app.ts';
import { LocalFallbackRepository, setRepositoryForTest } from '../src/server/db/repository.ts';
import { computeDefaultTrialWindow, computeUserTrialState, TRIAL_DURATION_DAYS } from '../src/server/utils/trial.ts';

describe('Essai gratuit 7 jours et routes publiques SaaS', () => {
  let server: http.Server;
  let baseUrl = '';
  let prevAuthRequired: string | undefined;
  let suiteRepo: LocalFallbackRepository;

  before(async () => {
    prevAuthRequired = process.env.AUTH_REQUIRED;
    process.env.AUTH_REQUIRED = 'true';
    suiteRepo = new LocalFallbackRepository(false);
    setRepositoryForTest(suiteRepo);

    const app = createApp();
    server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    const addr = server.address();
    if (!addr || typeof addr === 'string') throw new Error('Port de test introuvable');
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    if (prevAuthRequired === undefined) {
      delete process.env.AUTH_REQUIRED;
    } else {
      process.env.AUTH_REQUIRED = prevAuthRequired;
    }
    setRepositoryForTest(null);
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('calcule correctement la fenêtre d’essai de 7 jours et son expiration', () => {
    const start = new Date('2026-12-01T10:00:00.000Z');
    const window = computeDefaultTrialWindow(start);
    const diffDays = Math.round(
      (window.trialEndsAt.getTime() - window.trialStartedAt.getTime()) / (24 * 60 * 60 * 1000)
    );
    assert.equal(diffDays, TRIAL_DURATION_DAYS);
    assert.equal(window.trialStatus, 'active');

    const activeState = computeUserTrialState(
      {
        trialStartedAt: window.trialStartedAt,
        trialEndsAt: window.trialEndsAt,
        trialStatus: 'active',
      },
      new Date('2026-12-03T10:00:00.000Z')
    );
    assert.equal(activeState.status, 'active');
    assert.equal(activeState.isExpired, false);
    assert.equal(activeState.daysRemaining, 5);

    const expiredState = computeUserTrialState(
      {
        roleName: 'user',
        trialStartedAt: window.trialStartedAt,
        trialEndsAt: window.trialEndsAt,
        trialStatus: 'active',
      },
      new Date('2026-12-09T10:00:00.000Z')
    );
    assert.equal(expiredState.status, 'expired');
    assert.equal(expiredState.isExpired, true);
    assert.equal(expiredState.daysRemaining, 0);

    const adminState = computeUserTrialState(
      {
        roleName: 'admin',
        trialStartedAt: window.trialStartedAt,
        trialEndsAt: window.trialEndsAt,
        trialStatus: 'active',
      },
      new Date('2026-12-09T10:00:00.000Z')
    );
    assert.equal(adminState.status, 'exempt');
    assert.equal(adminState.isExpired, false);
    assert.equal(adminState.daysRemaining, 0);
  });

  it('attribue un essai gratuit de 7 jours aux utilisateurs (et exempte les admins) puis bloque après expiration', async () => {
    // 1. Premier utilisateur (admin) — exempté d'essai gratuit
    const adminReg = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'admin-trial@flowpdf.test',
        password: 'PasswordRobuste123!',
        fullName: 'Admin Essai',
      }),
    });
    assert.equal(adminReg.status, 201);
    const adminData = (await adminReg.json()) as {
      token: string;
      user: {
        id: string;
        role: string;
        trial: {
          status: string;
          isExpired: boolean;
          daysRemaining: number;
          startedAt: string;
          endsAt: string;
        };
      };
    };
    assert.equal(adminData.user.role, 'admin');
    assert.equal(adminData.user.trial.status, 'exempt');
    assert.equal(adminData.user.trial.isExpired, false);
    assert.equal(adminData.user.trial.daysRemaining, 0);

    // 2. Second utilisateur (standard)
    const userReg = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'client-trial@flowpdf.test',
        password: 'PasswordRobuste123!',
        fullName: 'Client Essai',
      }),
    });
    assert.equal(userReg.status, 201);
    const userData = (await userReg.json()) as {
      token: string;
      user: {
        id: string;
        role: string;
        trial: {
          status: string;
          isExpired: boolean;
          daysRemaining: number;
          startedAt: string;
          endsAt: string;
        };
      };
    };
    assert.equal(userData.user.role, 'user');
    assert.equal(userData.user.trial.status, 'active');
    assert.equal(userData.user.trial.isExpired, false);
    assert.equal(userData.user.trial.daysRemaining, 7);

    const diffMs =
      new Date(userData.user.trial.endsAt).getTime() -
      new Date(userData.user.trial.startedAt).getTime();
    assert.equal(Math.round(diffMs / (24 * 60 * 60 * 1000)), 7);

    // 3. Génération autorisée pendant l'essai actif
    const okGenRes = await fetch(`${baseUrl}/api/v1/pdfs/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userData.token}`,
      },
      body: JSON.stringify({
        html: '<h1>Essai actif</h1>',
        title: 'Document essai actif',
      }),
    });
    assert.equal(okGenRes.status, 201);

    // 4. Expiration de l'essai via l'API admin (ou fin passée)
    const pastDate = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();
    const expireRes = await fetch(`${baseUrl}/api/admin/users/${userData.user.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminData.token}`,
      },
      body: JSON.stringify({
        trialEndsAt: pastDate,
        trialStatus: 'expired',
      }),
    });
    assert.equal(expireRes.status, 200);
    const expireBody = (await expireRes.json()) as {
      user: { trial: { status: string; isExpired: boolean; daysRemaining: number } };
    };
    assert.equal(expireBody.user.trial.status, 'expired');
    assert.equal(expireBody.user.trial.isExpired, true);
    assert.equal(expireBody.user.trial.daysRemaining, 0);

    // 5. Connexion, dashboard (/api/auth/me) et historique restent accessibles
    const meRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${userData.token}` },
    });
    assert.equal(meRes.status, 200);
    const meBody = (await meRes.json()) as { user: { trial: { isExpired: boolean } } };
    assert.equal(meBody.user.trial.isExpired, true);

    const historyRes = await fetch(`${baseUrl}/api/v1/pdfs`, {
      headers: { Authorization: `Bearer ${userData.token}` },
    });
    assert.equal(historyRes.status, 200);

    // 6. La génération PDF est bloquée avec HTTP 403 TRIAL_EXPIRED
    const blockedGenRes = await fetch(`${baseUrl}/api/v1/pdfs/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userData.token}`,
      },
      body: JSON.stringify({
        html: '<h1>Essai expiré</h1>',
      }),
    });
    assert.equal(blockedGenRes.status, 403);
    const blockedBody = (await blockedGenRes.json()) as { code: string; error: string };
    assert.equal(blockedBody.code, 'TRIAL_EXPIRED');
    assert.ok(blockedBody.error.includes('essai gratuit'));

    // 7. Réactivation admin restaure la génération
    const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    const renewRes = await fetch(`${baseUrl}/api/admin/users/${userData.user.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminData.token}`,
      },
      body: JSON.stringify({
        trialEndsAt: futureDate,
        trialStatus: 'active',
      }),
    });
    assert.equal(renewRes.status, 200);

    const restoredGenRes = await fetch(`${baseUrl}/api/v1/pdfs/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userData.token}`,
      },
      body: JSON.stringify({
        html: '<h1>Essai réactivé</h1>',
      }),
    });
    assert.equal(restoredGenRes.status, 201);

    // 8. Logout nettoie le cookie de session
    const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, { method: 'POST' });
    assert.equal(logoutRes.status, 200);
    const setCookie = logoutRes.headers.get('set-cookie') || '';
    assert.ok(setCookie.includes('flowpdf_session='));
  });

  it('sert la SPA sur /, /offres, /tarifs, /login, /connexion, /register, /inscription et /dashboard', async () => {
    const distIndex = path.resolve(process.cwd(), 'dist', 'index.html');
    if (!fs.existsSync(distIndex)) return;

    const spaApp = createApp({ serveSpa: true });
    const spaServer = http.createServer(spaApp);
    await new Promise<void>((resolve) => spaServer.listen(0, '127.0.0.1', () => resolve()));

    try {
      const addr = spaServer.address();
      if (!addr || typeof addr === 'string') throw new Error('Port SPA introuvable');
      const spaUrl = `http://127.0.0.1:${addr.port}`;

      const routes = [
        '/',
        '/offres',
        '/tarifs',
        '/documentation',
        '/cas-usage',
        '/mentions-legales',
        '/confidentialite',
        '/conditions-utilisation',
        '/login',
        '/connexion',
        '/register',
        '/inscription',
        '/dashboard',
        '/dashboard/templates',
        '/dashboard/generate',
        '/dashboard/batches',
        '/dashboard/history',
        '/dashboard/subscription',
        '/dashboard/settings',
        '/dashboard/admin',
        '/dashboard/api-docs',
      ];
      for (const route of routes) {
        const res = await fetch(`${spaUrl}${route}`);
        assert.equal(res.status, 200, `La route ${route} doit retourner 200`);
        const html = await res.text();
        assert.ok(html.includes('<div id="root">'), `La route ${route} doit contenir #root`);
      }
    } finally {
      await new Promise<void>((resolve) => spaServer.close(() => resolve()));
    }
  });
});
