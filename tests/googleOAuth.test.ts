import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import cookieParser from 'cookie-parser';
import { createApp } from '../src/server/app.ts';
import {
  createGoogleCallbackHandler,
  resolveOrCreateGoogleUser,
} from '../src/server/controllers/authController.ts';
import { LocalFallbackRepository, setRepositoryForTest } from '../src/server/db/repository.ts';
import {
  consumeGoogleOAuthState,
  createGoogleOAuthState,
  isRequestHttps,
  OAUTH_STATE_COOKIE_NAME,
  resolveGoogleRedirectUri,
} from '../src/server/utils/googleOAuth.ts';
import { hashPassword } from '../src/server/utils/crypto.ts';

function extractCookiePairs(setCookieHeaders: string[]): Record<string, { raw: string; value: string }> {
  const result: Record<string, { raw: string; value: string }> = {};
  for (const header of setCookieHeaders) {
    const firstSegment = header.split(';')[0] || '';
    const eqIndex = firstSegment.indexOf('=');
    if (eqIndex > 0) {
      const name = firstSegment.slice(0, eqIndex).trim();
      const value = firstSegment.slice(eqIndex + 1).trim();
      result[name] = { raw: header, value };
    }
  }
  return result;
}

describe('Google OAuth 2.0 (état PKCE, reverse proxy HTTPS, liaison de compte)', () => {
  let prevAuthRequired: string | undefined;
  let prevAppUrl: string | undefined;
  let prevClientId: string | undefined;
  let prevClientSecret: string | undefined;
  let prevRedirectUri: string | undefined;

  let suiteRepo: LocalFallbackRepository;
  let server: http.Server;
  let baseUrl = '';

  before(async () => {
    prevAuthRequired = process.env.AUTH_REQUIRED;
    prevAppUrl = process.env.APP_URL;
    prevClientId = process.env.GOOGLE_CLIENT_ID;
    prevClientSecret = process.env.GOOGLE_CLIENT_SECRET;
    prevRedirectUri = process.env.GOOGLE_REDIRECT_URI;

    process.env.AUTH_REQUIRED = 'true';
    process.env.APP_URL = 'https://flowpdf-api.com';
    process.env.GOOGLE_CLIENT_ID = 'test-google-client-id.apps.googleusercontent.com';
    process.env.GOOGLE_CLIENT_SECRET = 'test-google-client-secret';
    delete process.env.GOOGLE_REDIRECT_URI;

    suiteRepo = new LocalFallbackRepository(false);
    setRepositoryForTest(suiteRepo);

    const app = createApp();
    server = http.createServer(app);
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server.address();
    if (!addr || typeof addr === 'string') throw new Error('Port de test introuvable');
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    const restore = (key: string, prev: string | undefined) => {
      if (prev === undefined) delete process.env[key];
      else process.env[key] = prev;
    };
    restore('AUTH_REQUIRED', prevAuthRequired);
    restore('APP_URL', prevAppUrl);
    restore('GOOGLE_CLIENT_ID', prevClientId);
    restore('GOOGLE_CLIENT_SECRET', prevClientSecret);
    restore('GOOGLE_REDIRECT_URI', prevRedirectUri);

    setRepositoryForTest(null);
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('valide l’état CSRF à usage unique lié au cookie nonce', () => {
    const { state, nonce, codeChallenge } = createGoogleOAuthState({
      redirectUri: 'https://flowpdf-api.com/api/auth/google/callback',
      flow: 'redirect',
    });
    assert.ok(state.length >= 32);
    assert.ok(nonce.length >= 32);
    assert.ok(codeChallenge.length >= 32);

    // Mauvais nonce -> rejeté et état invalidé (usage unique)
    const { state: s2, nonce: n2 } = createGoogleOAuthState({
      redirectUri: 'https://flowpdf-api.com/api/auth/google/callback',
      flow: 'popup',
    });
    assert.equal(consumeGoogleOAuthState(s2, 'wrong-nonce'), null);
    assert.equal(consumeGoogleOAuthState(s2, n2), null);

    // Nonce valide -> accepté une seule fois
    const consumed = consumeGoogleOAuthState(state, nonce);
    assert.ok(consumed);
    assert.equal(consumed.flow, 'redirect');
    assert.equal(consumed.redirectUri, 'https://flowpdf-api.com/api/auth/google/callback');
    assert.equal(consumeGoogleOAuthState(state, nonce), null);
  });

  it('détecte HTTPS et construit redirect_uri derrière un reverse proxy Dokploy', () => {
    const savedAppUrl = process.env.APP_URL;
    const savedRedirect = process.env.GOOGLE_REDIRECT_URI;
    try {
      process.env.APP_URL = 'http://localhost:3000';
      delete process.env.GOOGLE_REDIRECT_URI;

      const proxiedReq = {
        secure: false,
        protocol: 'http',
        headers: {
          'x-forwarded-proto': 'https',
          'x-forwarded-host': 'flowpdf-api.com, internal.proxy',
          host: '127.0.0.1:3000',
        },
      } as unknown as express.Request;

      assert.equal(isRequestHttps(proxiedReq), true);
      assert.equal(
        resolveGoogleRedirectUri(proxiedReq),
        'https://flowpdf-api.com/api/auth/google/callback'
      );

      process.env.APP_URL = 'https://flowpdf-api.com/';
      assert.equal(
        resolveGoogleRedirectUri(proxiedReq),
        'https://flowpdf-api.com/api/auth/google/callback'
      );

      process.env.GOOGLE_REDIRECT_URI = 'https://custom.flowpdf-api.com/api/auth/google/callback/';
      assert.equal(
        resolveGoogleRedirectUri(proxiedReq),
        'https://custom.flowpdf-api.com/api/auth/google/callback'
      );
    } finally {
      if (savedAppUrl === undefined) delete process.env.APP_URL;
      else process.env.APP_URL = savedAppUrl;
      if (savedRedirect === undefined) delete process.env.GOOGLE_REDIRECT_URI;
      else process.env.GOOGLE_REDIRECT_URI = savedRedirect;
    }
  });

  it('crée un utilisateur sans mot de passe puis lie un compte existant par e-mail vérifié', async () => {
    const repo = new LocalFallbackRepository(false);

    // Email non vérifié refusé
    await assert.rejects(
      resolveOrCreateGoogleUser(
        repo,
        {
          sub: 'g-unverified',
          email: 'unverified@flowpdf-api.com',
          emailVerified: false,
          fullName: 'Non Vérifié',
          pictureUrl: '',
        },
        '127.0.0.1'
      ),
      /vérifiée/i
    );

    // 1er utilisateur créé via Google -> admin sans mot de passe
    const firstGoogleUser = await resolveOrCreateGoogleUser(
      repo,
      {
        sub: 'google-sub-1',
        email: 'founder@flowpdf-api.com',
        emailVerified: true,
        fullName: 'Fondateur FlowPDF',
        pictureUrl: 'https://lh3.googleusercontent.com/a/founder',
      },
      '127.0.0.1'
    );
    assert.equal(firstGoogleUser.roleName, 'admin');
    assert.equal(firstGoogleUser.passwordHash, null);
    assert.equal(firstGoogleUser.googleId, 'google-sub-1');
    assert.equal(firstGoogleUser.avatarUrl, 'https://lh3.googleusercontent.com/a/founder');
    const templates = await repo.listTemplatesByUser(firstGoogleUser.id);
    assert.ok(templates.length > 0);

    // Utilisateur existant inscrit par e-mail/mot de passe -> liaison automatique
    const existingPasswordHash = await hashPassword('SecretPass123!');
    const existingLocalUser = await repo.createUser({
      email: 'client@entreprise.fr',
      passwordHash: existingPasswordHash,
      fullName: 'Client Existant',
      company: 'Entreprise SAS',
      roleName: 'user',
      monthlyQuota: 250,
    });

    const linkedUser = await resolveOrCreateGoogleUser(
      repo,
      {
        sub: 'google-sub-2',
        email: 'client@entreprise.fr',
        emailVerified: true,
        fullName: 'Client Google',
        pictureUrl: 'https://lh3.googleusercontent.com/a/client',
      },
      '127.0.0.1'
    );
    assert.equal(linkedUser.id, existingLocalUser.id);
    assert.equal(linkedUser.googleId, 'google-sub-2');
    assert.equal(linkedUser.passwordHash, existingPasswordHash);
    assert.equal(linkedUser.fullName, 'Client Existant');
    assert.equal(linkedUser.avatarUrl, 'https://lh3.googleusercontent.com/a/client');

    // Connexion suivante via google_id
    const returningUser = await resolveOrCreateGoogleUser(
      repo,
      {
        sub: 'google-sub-2',
        email: 'client@entreprise.fr',
        emailVerified: true,
        fullName: 'Client Google',
        pictureUrl: '',
      },
      '127.0.0.1'
    );
    assert.equal(returningUser.id, existingLocalUser.id);

    // Conflit d'un autre google_id sur le même email
    await assert.rejects(
      resolveOrCreateGoogleUser(
        repo,
        {
          sub: 'google-sub-intruder',
          email: 'client@entreprise.fr',
          emailVerified: true,
          fullName: 'Intrus',
          pictureUrl: '',
        },
        '127.0.0.1'
      ),
      /autre compte Google/i
    );
  });

  it('exécute le flux OAuth complet (URL -> callback -> session HTTPS -> définition mot de passe)', async () => {
    // 1. Setup status expose googleOAuthEnabled
    const statusRes = await fetch(`${baseUrl}/api/auth/setup-status`);
    assert.equal(statusRes.status, 200);
    const statusBody = (await statusRes.json()) as { googleOAuthEnabled?: boolean };
    assert.equal(statusBody.googleOAuthEnabled, true);
    assert.equal(
      statusRes.headers.get('cross-origin-opener-policy'),
      'same-origin-allow-popups'
    );

    // 2. Appel GET /api/auth/google/url derrière proxy HTTPS
    const urlRes = await fetch(`${baseUrl}/api/auth/google/url?flow=redirect`, {
      headers: {
        'X-Forwarded-Proto': 'https',
        'X-Forwarded-Host': 'flowpdf-api.com',
      },
    });
    assert.equal(urlRes.status, 200);
    const urlData = (await urlRes.json()) as { url: string; flow: string };
    assert.equal(urlData.flow, 'redirect');

    const authUrl = new URL(urlData.url);
    assert.equal(authUrl.origin, 'https://accounts.google.com');
    assert.equal(
      authUrl.searchParams.get('redirect_uri'),
      'https://flowpdf-api.com/api/auth/google/callback'
    );
    assert.equal(authUrl.searchParams.get('code_challenge_method'), 'S256');
    const stateParam = authUrl.searchParams.get('state') || '';
    assert.ok(stateParam.length > 0);

    const urlCookies = extractCookiePairs(urlRes.headers.getSetCookie());
    const stateCookie = urlCookies[OAUTH_STATE_COOKIE_NAME];
    assert.ok(stateCookie);
    assert.match(stateCookie.raw, /HttpOnly/i);
    assert.match(stateCookie.raw, /SameSite=None/i);
    assert.match(stateCookie.raw, /Secure/i);
    assert.doesNotMatch(stateCookie.raw, /Partitioned/i);

    // 3. Test du callback mocké via Express pour vérifier redirect, cookie de session et popup
    const callbackApp = express();
    callbackApp.set('trust proxy', 1);
    callbackApp.use(cookieParser());
    callbackApp.get(
      '/api/auth/google/callback',
      createGoogleCallbackHandler(async () => ({
        sub: 'google-e2e-user',
        email: 'oauth-user@flowpdf-api.com',
        emailVerified: true,
        fullName: 'OAuth E2E',
        pictureUrl: 'https://lh3.googleusercontent.com/a/e2e',
      }))
    );

    const cbServer = http.createServer(callbackApp);
    await new Promise<void>((resolve) => cbServer.listen(0, '127.0.0.1', () => resolve()));
    const cbAddr = cbServer.address();
    if (!cbAddr || typeof cbAddr === 'string') throw new Error('Port callback introuvable');
    const cbBaseUrl = `http://127.0.0.1:${cbAddr.port}`;

    let sessionCookieValue = '';
    try {
      const cbRes = await fetch(
        `${cbBaseUrl}/api/auth/google/callback?code=fake-code&state=${encodeURIComponent(stateParam)}`,
        {
          redirect: 'manual',
          headers: {
            Cookie: `${OAUTH_STATE_COOKIE_NAME}=${stateCookie.value}`,
            'X-Forwarded-Proto': 'https',
            'X-Forwarded-Host': 'flowpdf-api.com',
          },
        }
      );
      assert.equal(cbRes.status, 302);
      assert.equal(cbRes.headers.get('location'), '/dashboard');

      const cbCookies = extractCookiePairs(cbRes.headers.getSetCookie());
      assert.ok(cbCookies.flowpdf_session);
      assert.match(cbCookies.flowpdf_session.raw, /HttpOnly/i);
      assert.match(cbCookies.flowpdf_session.raw, /SameSite=None/i);
      assert.match(cbCookies.flowpdf_session.raw, /Secure/i);
      assert.doesNotMatch(cbCookies.flowpdf_session.raw, /Partitioned/i);
      sessionCookieValue = cbCookies.flowpdf_session.value;

      // Test aussi le flux popup
      const popupUrlRes = await fetch(`${baseUrl}/api/auth/google/url?flow=popup`, {
        headers: { 'X-Forwarded-Proto': 'https' },
      });
      const popupUrlJson = (await popupUrlRes.json()) as { url: string; flow: string };
      assert.equal(popupUrlJson.flow, 'popup');
      const popupState = new URL(popupUrlJson.url).searchParams.get('state') || '';
      const popupStateCookie = extractCookiePairs(popupUrlRes.headers.getSetCookie())[
        OAUTH_STATE_COOKIE_NAME
      ];

      const popupCbRes = await fetch(
        `${cbBaseUrl}/api/auth/google/callback?code=fake-code-2&state=${encodeURIComponent(popupState)}`,
        {
          headers: {
            Cookie: `${OAUTH_STATE_COOKIE_NAME}=${popupStateCookie.value}`,
            'X-Forwarded-Proto': 'https',
          },
        }
      );
      assert.equal(popupCbRes.status, 200);
      const html = await popupCbRes.text();
      assert.match(html, /OAUTH_AUTH_SUCCESS/);
      assert.match(html, /window\.opener\.postMessage/);
    } finally {
      await new Promise<void>((resolve) => cbServer.close(() => resolve()));
    }

    // 4. Vérifie /api/auth/me pour le compte Google sans mot de passe
    const meRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: `flowpdf_session=${sessionCookieValue}` },
    });
    assert.equal(meRes.status, 200);
    const meBody = (await meRes.json()) as {
      user: { email: string; hasPassword: boolean; googleLinked: boolean };
    };
    assert.equal(meBody.user.email, 'oauth-user@flowpdf-api.com');
    assert.equal(meBody.user.hasPassword, false);
    assert.equal(meBody.user.googleLinked, true);

    // 5. Connexion par mot de passe refusée tant qu'aucun mot de passe n'est défini
    const badLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'oauth-user@flowpdf-api.com',
        password: 'RandomPassword123',
      }),
    });
    assert.equal(badLoginRes.status, 401);

    // 6. L'utilisateur Google peut définir un premier mot de passe sans currentPassword
    const setPwdRes = await fetch(`${baseUrl}/api/auth/change-password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'FlowPDF',
        Cookie: `flowpdf_session=${sessionCookieValue}`,
      },
      body: JSON.stringify({ newPassword: 'NouveauMotDePasse!2026' }),
    });
    assert.equal(setPwdRes.status, 200);

    // Ensuite, la connexion classique e-mail/mot de passe fonctionne
    const emailLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'oauth-user@flowpdf-api.com',
        password: 'NouveauMotDePasse!2026',
      }),
    });
    assert.equal(emailLoginRes.status, 200);
  });
});
