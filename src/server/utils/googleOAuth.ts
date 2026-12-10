import crypto from 'node:crypto';
import type { Request } from 'express';
import { env } from '../config/env.ts';

export const OAUTH_STATE_COOKIE_NAME = 'flowpdf_oauth_state_nonce';
export const GOOGLE_CALLBACK_PATH = '/api/auth/google/callback';

const GOOGLE_AUTHORIZE_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_USERINFO_URL = 'https://openidconnect.googleapis.com/v1/userinfo';
const STATE_TTL_MS = 10 * 60 * 1000;
const MAX_PENDING_STATES = 1000;

export type GoogleOAuthFlowMode = 'redirect' | 'popup';

export interface GoogleUserProfile {
  sub: string;
  email: string;
  emailVerified: boolean;
  fullName: string;
  pictureUrl: string;
}

interface PendingGoogleOAuthState {
  nonceHash: string;
  codeVerifier: string;
  redirectUri: string;
  flow: GoogleOAuthFlowMode;
  expiresAt: number;
}

const globalStore = globalThis as typeof globalThis & {
  __flowpdfGoogleOAuthStates?: Map<string, PendingGoogleOAuthState>;
};

const pendingStates = (globalStore.__flowpdfGoogleOAuthStates ??= new Map());

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

function base64UrlEncode(buf: Buffer): string {
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function isGoogleOAuthEnabled(): boolean {
  return Boolean(env.googleClientId && env.googleClientSecret);
}

export function isRequestHttps(req: Request): boolean {
  if (req.secure) return true;
  const rawProto = String(req.headers['x-forwarded-proto'] || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  return rawProto === 'https';
}

export function resolveGoogleRedirectUri(req: Request): string {
  if (env.googleRedirectUri) {
    return env.googleRedirectUri.replace(/\/+$/, '');
  }

  const configuredAppUrl = env.appUrl.replace(/\/+$/, '');
  const isLocalConfigured =
    configuredAppUrl.includes('localhost') || configuredAppUrl.includes('127.0.0.1');

  if (!isLocalConfigured) {
    return `${configuredAppUrl}${GOOGLE_CALLBACK_PATH}`;
  }

  const forwardedHost = String(req.headers['x-forwarded-host'] || '')
    .split(',')[0]
    .trim();
  const hostHeader = String(req.headers.host || '')
    .split(',')[0]
    .trim();
  const effectiveHost = forwardedHost || hostHeader;

  if (effectiveHost && !effectiveHost.startsWith('localhost') && !effectiveHost.startsWith('127.0.0.1')) {
    const proto = isRequestHttps(req) ? 'https' : req.protocol || 'http';
    return `${proto}://${effectiveHost}${GOOGLE_CALLBACK_PATH}`;
  }

  return `${configuredAppUrl}${GOOGLE_CALLBACK_PATH}`;
}

export function createGoogleOAuthState(options: {
  redirectUri: string;
  flow: GoogleOAuthFlowMode;
}): {
  state: string;
  nonce: string;
  codeChallenge: string;
} {
  const now = Date.now();
  for (const [key, entry] of pendingStates.entries()) {
    if (entry.expiresAt <= now) pendingStates.delete(key);
  }
  while (pendingStates.size >= MAX_PENDING_STATES) {
    const oldestKey = pendingStates.keys().next().value;
    if (!oldestKey) break;
    pendingStates.delete(oldestKey);
  }

  const state = crypto.randomBytes(32).toString('hex');
  const nonce = crypto.randomBytes(32).toString('hex');
  const codeVerifier = base64UrlEncode(crypto.randomBytes(32));
  const codeChallenge = base64UrlEncode(crypto.createHash('sha256').update(codeVerifier).digest());

  pendingStates.set(state, {
    nonceHash: sha256Hex(nonce),
    codeVerifier,
    redirectUri: options.redirectUri,
    flow: options.flow,
    expiresAt: now + STATE_TTL_MS,
  });

  return { state, nonce, codeChallenge };
}

export function consumeGoogleOAuthState(
  incomingState: string | undefined,
  cookieNonce: string | undefined
): { codeVerifier: string; redirectUri: string; flow: GoogleOAuthFlowMode } | null {
  if (!incomingState || !cookieNonce) return null;
  const entry = pendingStates.get(incomingState);
  if (!entry) return null;
  pendingStates.delete(incomingState); // Usage unique
  if (entry.expiresAt <= Date.now()) return null;

  const expectedBuf = Buffer.from(entry.nonceHash, 'utf8');
  const actualBuf = Buffer.from(sha256Hex(cookieNonce), 'utf8');
  if (
    expectedBuf.length !== actualBuf.length ||
    !crypto.timingSafeEqual(expectedBuf, actualBuf)
  ) {
    return null;
  }

  return {
    codeVerifier: entry.codeVerifier,
    redirectUri: entry.redirectUri,
    flow: entry.flow,
  };
}

export function buildGoogleAuthorizeUrl(params: {
  redirectUri: string;
  state: string;
  codeChallenge: string;
}): string {
  const url = new URL(GOOGLE_AUTHORIZE_URL);
  url.searchParams.set('client_id', env.googleClientId);
  url.searchParams.set('redirect_uri', params.redirectUri);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', 'openid email profile');
  url.searchParams.set('state', params.state);
  url.searchParams.set('code_challenge', params.codeChallenge);
  url.searchParams.set('code_challenge_method', 'S256');
  url.searchParams.set('prompt', 'select_account');
  return url.toString();
}

function sanitizeGooglePictureUrl(raw: unknown): string {
  if (typeof raw !== 'string' || !raw.trim()) return '';
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export async function exchangeGoogleCodeForProfile(params: {
  code: string;
  codeVerifier: string;
  redirectUri: string;
}): Promise<GoogleUserProfile> {
  const body = new URLSearchParams({
    client_id: env.googleClientId,
    client_secret: env.googleClientSecret,
    code: params.code,
    code_verifier: params.codeVerifier,
    grant_type: 'authorization_code',
    redirect_uri: params.redirectUri,
  });

  const tokenRes = await fetch(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
    },
    body: body.toString(),
    signal: AbortSignal.timeout(10_000),
  });

  if (!tokenRes.ok) {
    throw new Error(`Échec de l’échange du code Google (HTTP ${tokenRes.status}).`);
  }

  const tokenJson = (await tokenRes.json()) as {
    access_token?: string;
    error?: string;
    error_description?: string;
  };
  if (!tokenJson.access_token) {
    throw new Error(tokenJson.error_description || 'Jeton d’accès Google manquant.');
  }

  const userInfoRes = await fetch(GOOGLE_USERINFO_URL, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${tokenJson.access_token}`,
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(10_000),
  });

  if (!userInfoRes.ok) {
    throw new Error(`Impossible de récupérer le profil Google (HTTP ${userInfoRes.status}).`);
  }

  const info = (await userInfoRes.json()) as {
    sub?: string;
    email?: string;
    email_verified?: boolean;
    name?: string;
    given_name?: string;
    picture?: string;
  };

  if (!info.sub || !info.email) {
    throw new Error('Le profil Google retourné est incomplet.');
  }

  const fallbackName = info.email.split('@')[0] || 'Utilisateur';
  const rawName = (info.name || info.given_name || fallbackName).trim();
  const fullName = rawName.length >= 2 ? rawName.slice(0, 120) : `${rawName} User`.slice(0, 120);

  return {
    sub: String(info.sub),
    email: String(info.email).trim().toLowerCase(),
    emailVerified: Boolean(info.email_verified),
    fullName,
    pictureUrl: sanitizeGooglePictureUrl(info.picture),
  };
}

export function renderGoogleOAuthPopupHtml(success: boolean, errorMessage?: string): string {
  const payload = success
    ? { type: 'OAUTH_AUTH_SUCCESS' }
    : { type: 'OAUTH_AUTH_ERROR', error: errorMessage || 'Échec de l’authentification Google.' };
  const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
  const statusText = success
    ? 'Connexion Google réussie. Cette fenêtre va se fermer automatiquement...'
    : 'Connexion Google impossible. Vous pouvez fermer cette fenêtre.';

  return `<!doctype html>
<html lang="fr">
  <head><meta charset="utf-8" /><title>Connexion Google — FlowPDF API</title></head>
  <body style="font-family: sans-serif; padding: 24px; color: #0D2B30; background: #F1F6F6;">
    <script>
      (function () {
        var msg = ${safeJson};
        if (window.opener) {
          window.opener.postMessage(msg, window.location.origin);
          window.close();
        } else {
          window.location.href = msg.type === 'OAUTH_AUTH_SUCCESS'
            ? '/dashboard'
            : '/login?oauth_error=' + encodeURIComponent(msg.error || 'Erreur Google OAuth');
        }
      })();
    </script>
    <p>${statusText}</p>
  </body>
</html>`;
}
