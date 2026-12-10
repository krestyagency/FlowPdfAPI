import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.ts';
import { getRepository, type UserRecord } from '../db/repository.ts';
import { hashApiKey } from '../utils/crypto.ts';
import { extractSafeServerError } from '../utils/dbError.ts';
import { verifySessionToken } from '../utils/jwt.ts';
import { logger } from '../utils/logger.ts';
import { resolveOpenAccessUser } from '../utils/openAccessUser.ts';
import { AppError } from './errorHandler.ts';

export const SESSION_COOKIE_NAME = 'flowpdf_session';

export interface AuthenticatedRequest extends Request {
  currentUser?: UserRecord;
  authMethod?: 'jwt' | 'cookie' | 'api_key' | 'open_access';
}

function isOriginAllowedForCookieMutation(req: Request): boolean {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    return true;
  }
  if (req.headers['x-requested-with'] === 'FlowPDF') {
    return true;
  }
  const origin = req.headers.origin;
  const rawHost = (req.headers['x-forwarded-host'] as string | undefined) || req.headers.host || '';
  const host = rawHost.split(',')[0].trim();
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export async function requireAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction) {
  let step = 'parse_authorization_header';
  try {
    const repo = getRepository();
    const authHeader = req.headers.authorization;
    const rawApiKeyHeader = req.headers['x-api-key'];

    // 1. Extract Authorization: Bearer <token> (API key fpdf_... or JWT), with optional legacy x-api-key fallback
    let bearerValue: string | null = null;
    if (typeof authHeader === 'string') {
      const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
      if (match) {
        bearerValue = match[1].trim();
      }
    }

    let candidateApiKey: string | null = null;
    if (bearerValue && bearerValue.startsWith('fpdf_')) {
      candidateApiKey = bearerValue;
    } else if (typeof rawApiKeyHeader === 'string' && rawApiKeyHeader.trim().startsWith('fpdf_')) {
      candidateApiKey = rawApiKeyHeader.trim();
    }

    if (candidateApiKey) {
      step = 'lookup_api_key';
      const keyHash = hashApiKey(candidateApiKey);
      const apiKey = await repo.findActiveApiKeyByHash(keyHash);
      if (!apiKey) {
        return next(new AppError(401, 'Clé API invalide ou révoquée.', 'INVALID_API_KEY'));
      }
      step = 'lookup_api_key_owner';
      const user = await repo.findUserById(apiKey.userId);
      if (!user || !user.isActive) {
        return next(new AppError(403, 'Compte utilisateur désactivé.', 'ACCOUNT_DISABLED'));
      }
      step = 'touch_api_key';
      await repo.touchApiKey(apiKey.id);
      req.currentUser = user;
      req.authMethod = 'api_key';
      return next();
    }

    // 2. Check Bearer JWT or session cookie
    let jwtToken: string | null = null;
    let fromCookie = false;
    if (bearerValue) {
      jwtToken = bearerValue;
    } else if (req.cookies?.[SESSION_COOKIE_NAME]) {
      jwtToken = String(req.cookies[SESSION_COOKIE_NAME]);
      fromCookie = true;
    }

    if (!jwtToken) {
      if (!env.authRequired) {
        step = 'resolve_open_access_user';
        req.currentUser = await resolveOpenAccessUser(repo);
        req.authMethod = 'open_access';
        return next();
      }
      return next(
        new AppError(
          401,
          'Authentification requise. Utilisez l’en-tête Authorization: Bearer <votre_token>.',
          'UNAUTHORIZED'
        )
      );
    }

    if (fromCookie && !isOriginAllowedForCookieMutation(req)) {
      return next(new AppError(403, 'Vérification d’origine requise pour cette requête.', 'CSRF_CHECK_FAILED'));
    }

    step = 'verify_jwt_token';
    const payload = await verifySessionToken(jwtToken);
    if (!payload) {
      if (fromCookie && !env.authRequired) {
        step = 'resolve_open_access_user';
        req.currentUser = await resolveOpenAccessUser(repo);
        req.authMethod = 'open_access';
        return next();
      }
      return next(new AppError(401, 'Jeton de session invalide ou expiré.', 'INVALID_TOKEN'));
    }

    step = 'lookup_jwt_user';
    const user = await repo.findUserById(payload.sub);
    if (!user) {
      if (fromCookie && !env.authRequired) {
        step = 'resolve_open_access_user';
        req.currentUser = await resolveOpenAccessUser(repo);
        req.authMethod = 'open_access';
        return next();
      }
      return next(new AppError(401, 'Utilisateur introuvable.', 'UNAUTHORIZED'));
    }
    if (!user.isActive) {
      return next(new AppError(403, 'Compte utilisateur suspendu.', 'ACCOUNT_DISABLED'));
    }

    req.currentUser = user;
    req.authMethod = fromCookie ? 'cookie' : 'jwt';
    next();
  } catch (err) {
    if (!(err instanceof AppError)) {
      logger.error('Erreur interne lors de la validation d’authentification', {
        method: req.method,
        path: req.originalUrl,
        step,
        hasAuthorizationHeader: typeof req.headers.authorization === 'string',
        ...extractSafeServerError(err),
      });
    }
    next(err);
  }
}

export function requireAdmin(req: AuthenticatedRequest, _res: Response, next: NextFunction) {
  if (!req.currentUser) {
    return next(new AppError(401, 'Authentification requise.', 'UNAUTHORIZED'));
  }
  if (req.currentUser.roleName !== 'admin') {
    return next(new AppError(403, 'Accès réservé aux administrateurs.', 'FORBIDDEN'));
  }
  next();
}
