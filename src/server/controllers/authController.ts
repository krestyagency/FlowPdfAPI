import type { Request, Response, NextFunction } from 'express';
import { env } from '../config/env.ts';
import { getRepository, type FlowPdfRepository, type UserRecord } from '../db/repository.ts';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import { SESSION_COOKIE_NAME } from '../middleware/auth.ts';
import { AppError } from '../middleware/errorHandler.ts';
import { hashPassword, verifyPassword } from '../utils/crypto.ts';
import { extractSafeServerError } from '../utils/dbError.ts';
import {
  GOOGLE_CALLBACK_PATH,
  OAUTH_STATE_COOKIE_NAME,
  buildGoogleAuthorizeUrl,
  consumeGoogleOAuthState,
  createGoogleOAuthState,
  exchangeGoogleCodeForProfile,
  isGoogleOAuthEnabled,
  isRequestHttps,
  renderGoogleOAuthPopupHtml,
  resolveGoogleRedirectUri,
  type GoogleOAuthFlowMode,
  type GoogleUserProfile,
} from '../utils/googleOAuth.ts';
import { signSessionToken } from '../utils/jwt.ts';
import { logger } from '../utils/logger.ts';
import { OPEN_ACCESS_PASSWORD_MARKER } from '../utils/openAccessUser.ts';
import { computeUserTrialState } from '../utils/trial.ts';

function serializeUser(user: UserRecord, monthlyUsed?: number) {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    company: user.company,
    avatarUrl: user.avatarUrl || '',
    role: user.roleName,
    isActive: user.isActive,
    mustChangePassword: user.mustChangePassword,
    hasPassword: Boolean(user.passwordHash && user.passwordHash !== OPEN_ACCESS_PASSWORD_MARKER),
    googleLinked: Boolean(user.googleId),
    monthlyQuota: user.monthlyQuota,
    planId: user.planId || 'trial',
    planExpiresAt: user.planExpiresAt ?? null,
    ...(monthlyUsed !== undefined ? { monthlyUsed } : {}),
    trial: computeUserTrialState(user),
    createdAt: user.createdAt,
  };
}

function setSessionCookie(req: Request, res: Response, token: string) {
  const isHttps = isRequestHttps(req);
  const maxAgeSec = 7 * 24 * 60 * 60;
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${maxAgeSec}`,
    isHttps ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (isHttps) {
    parts.push('Secure');
  }
  res.append('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(req: Request, res: Response) {
  const isHttps = isRequestHttps(req);
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
    isHttps ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (isHttps) {
    parts.push('Secure');
  }
  res.append('Set-Cookie', parts.join('; '));
}

function setOAuthStateCookie(req: Request, res: Response, nonce: string) {
  const isHttps = isRequestHttps(req);
  const parts = [
    `${OAUTH_STATE_COOKIE_NAME}=${encodeURIComponent(nonce)}`,
    `Path=${GOOGLE_CALLBACK_PATH}`,
    'HttpOnly',
    'Max-Age=600',
    isHttps ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (isHttps) {
    parts.push('Secure');
  }
  res.append('Set-Cookie', parts.join('; '));
}

function clearOAuthStateCookie(req: Request, res: Response) {
  const isHttps = isRequestHttps(req);
  const parts = [
    `${OAUTH_STATE_COOKIE_NAME}=`,
    `Path=${GOOGLE_CALLBACK_PATH}`,
    'HttpOnly',
    'Max-Age=0',
    isHttps ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (isHttps) {
    parts.push('Secure');
  }
  res.append('Set-Cookie', parts.join('; '));
}

export async function getSetupStatus(_req: Request, res: Response, next: NextFunction) {
  try {
    const repo = getRepository();
    const userCount = await repo.countUsers();
    res.json({
      hasUsers: userCount > 0,
      authRequired: env.authRequired,
      googleOAuthEnabled: isGoogleOAuthEnabled(),
    });
  } catch (err) {
    next(err);
  }
}

export async function register(req: Request, res: Response, next: NextFunction) {
  let step = 'init';
  const body = req.body as {
    email: string;
    password: string;
    fullName: string;
    company?: string;
  };
  const email = body.email;
  const fullName = body.fullName;
  const company = body.company;

  try {
    step = 'validate_jwt_config';
    void env.jwtSecret;

    const repo = getRepository();

    step = 'find_existing_user';
    const existing = await repo.findUserByEmail(email);
    if (existing) {
      throw new AppError(409, 'Un compte utilise déjà cette adresse e-mail.', 'EMAIL_EXISTS');
    }

    step = 'count_users';
    const existingUsers = await repo.listUsers();
    const realUsersCount = existingUsers.filter(
      (u) => u.passwordHash !== OPEN_ACCESS_PASSWORD_MARKER
    ).length;
    const isInitialAdmin =
      realUsersCount === 0 || (Boolean(env.adminEmail) && email.toLowerCase() === env.adminEmail);
    const roleName = isInitialAdmin ? 'admin' : 'user';

    step = 'hash_password';
    const passwordHash = await hashPassword(body.password);

    step = 'create_user';
    const user = await repo.createUser({
      email,
      passwordHash,
      fullName,
      company: company || '',
      roleName,
      monthlyQuota: env.defaultMonthlyQuota,
    });

    step = 'seed_starter_templates';
    await repo.seedStarterTemplatesForUser(user.id);

    step = 'create_audit_log';
    await repo.createAuditLog({
      userId: user.id,
      action: 'user.register',
      resourceType: 'user',
      resourceId: user.id,
      ipAddress: req.ip || null,
      metadata: { role: roleName },
    });

    step = 'sign_session_token';
    const token = await signSessionToken({
      sub: user.id,
      email: user.email,
      role: user.roleName,
    });

    setSessionCookie(req, res, token);
    logger.info('Nouvel utilisateur inscrit', {
      statusCode: 201,
      userId: user.id,
      role: user.roleName,
    });

    res.status(201).json({
      user: serializeUser(user, 0),
      token,
    });
  } catch (err) {
    const safeError = extractSafeServerError(err);
    let forwardedError = err;
    let statusCode = err instanceof AppError ? err.statusCode : 500;

    if (!(err instanceof AppError) && safeError.pgCode === '23505') {
      statusCode = 409;
      forwardedError = new AppError(409, 'Un compte utilise déjà cette adresse e-mail.', 'EMAIL_EXISTS');
    }

    logger.error('Échec sur POST /api/auth/register', {
      method: req.method,
      path: req.originalUrl,
      step,
      statusCode,
      email: typeof email === 'string' ? email.toLowerCase() : null,
      ...safeError,
    });

    next(forwardedError);
  }
}

export async function login(req: Request, res: Response, next: NextFunction) {
  try {
    const { email, password } = req.body as { email: string; password: string };
    const repo = getRepository();
    const user = await repo.findUserByEmail(email);

    if (!user || !user.passwordHash) {
      throw new AppError(401, 'Identifiants incorrects.', 'INVALID_CREDENTIALS');
    }

    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) {
      await repo.createAuditLog({
        userId: user.id,
        action: 'user.login_failed',
        resourceType: 'user',
        resourceId: user.id,
        ipAddress: req.ip || null,
      });
      throw new AppError(401, 'Identifiants incorrects.', 'INVALID_CREDENTIALS');
    }

    if (!user.isActive) {
      throw new AppError(403, 'Ce compte a été suspendu par un administrateur.', 'ACCOUNT_DISABLED');
    }

    const monthlyUsed = await repo.countMonthlyGenerations(user.id);
    const token = await signSessionToken({
      sub: user.id,
      email: user.email,
      role: user.roleName,
    });

    await repo.createAuditLog({
      userId: user.id,
      action: 'user.login',
      resourceType: 'user',
      resourceId: user.id,
      ipAddress: req.ip || null,
    });

    setSessionCookie(req, res, token);
    res.json({
      user: serializeUser(user, monthlyUsed),
      token,
    });
  } catch (err) {
    next(err);
  }
}

export async function resolveOrCreateGoogleUser(
  repo: FlowPdfRepository,
  profile: GoogleUserProfile,
  ipAddress: string | null
): Promise<UserRecord> {
  if (!profile.emailVerified) {
    throw new AppError(
      403,
      'Votre adresse e-mail Google doit être vérifiée pour vous connecter.',
      'GOOGLE_EMAIL_UNVERIFIED'
    );
  }

  // 1. Existing user already linked via google_id
  let user = await repo.findUserByGoogleId(profile.sub);
  if (user) {
    if (!user.isActive) {
      throw new AppError(403, 'Ce compte a été suspendu par un administrateur.', 'ACCOUNT_DISABLED');
    }
    if (!user.avatarUrl && profile.pictureUrl) {
      user = (await repo.updateUser(user.id, { avatarUrl: profile.pictureUrl })) || user;
    }
    await repo.createAuditLog({
      userId: user.id,
      action: 'user.login_google',
      resourceType: 'user',
      resourceId: user.id,
      ipAddress,
    });
    return user;
  }

  // 2. Existing user matching the same verified email -> link Google account
  const existingByEmail = await repo.findUserByEmail(profile.email);
  if (existingByEmail) {
    if (!existingByEmail.isActive) {
      throw new AppError(403, 'Ce compte a été suspendu par un administrateur.', 'ACCOUNT_DISABLED');
    }
    if (existingByEmail.googleId && existingByEmail.googleId !== profile.sub) {
      throw new AppError(
        409,
        'Cette adresse e-mail est déjà associée à un autre compte Google.',
        'GOOGLE_ACCOUNT_CONFLICT'
      );
    }

    const patch: {
      googleId: string;
      avatarUrl?: string;
      fullName?: string;
      mustChangePassword?: boolean;
    } = {
      googleId: profile.sub,
      mustChangePassword: false,
    };
    if (!existingByEmail.avatarUrl && profile.pictureUrl) {
      patch.avatarUrl = profile.pictureUrl;
    }
    if (!existingByEmail.fullName && profile.fullName) {
      patch.fullName = profile.fullName;
    }

    const linked = await repo.updateUser(existingByEmail.id, patch);
    const resolved = linked || existingByEmail;

    await repo.createAuditLog({
      userId: resolved.id,
      action: 'user.google_linked',
      resourceType: 'user',
      resourceId: resolved.id,
      ipAddress,
    });
    return resolved;
  }

  // 3. New user -> create without password (nullable password_hash)
  const existingUsers = await repo.listUsers();
  const realUsersCount = existingUsers.filter(
    (u) => u.passwordHash !== OPEN_ACCESS_PASSWORD_MARKER
  ).length;
  const isInitialAdmin =
    realUsersCount === 0 || (Boolean(env.adminEmail) && profile.email === env.adminEmail);
  const roleName = isInitialAdmin ? 'admin' : 'user';

  const created = await repo.createUser({
    email: profile.email,
    passwordHash: null,
    googleId: profile.sub,
    fullName: profile.fullName,
    company: '',
    avatarUrl: profile.pictureUrl,
    roleName,
    monthlyQuota: env.defaultMonthlyQuota,
    mustChangePassword: false,
  });

  await repo.seedStarterTemplatesForUser(created.id);
  await repo.createAuditLog({
    userId: created.id,
    action: 'user.register_google',
    resourceType: 'user',
    resourceId: created.id,
    ipAddress,
    metadata: { role: roleName, provider: 'google' },
  });

  logger.info('Nouvel utilisateur inscrit via Google OAuth', {
    userId: created.id,
    role: created.roleName,
  });

  return created;
}

export function getGoogleAuthUrl(req: Request, res: Response, next: NextFunction) {
  try {
    if (!isGoogleOAuthEnabled()) {
      throw new AppError(
        503,
        'La connexion Google OAuth n’est pas encore configurée sur ce serveur.',
        'GOOGLE_OAUTH_NOT_CONFIGURED'
      );
    }

    const flowParam = String(req.query.flow || 'redirect').toLowerCase();
    const flow: GoogleOAuthFlowMode = flowParam === 'popup' ? 'popup' : 'redirect';
    const redirectUri = resolveGoogleRedirectUri(req);
    const { state, nonce, codeChallenge } = createGoogleOAuthState({ redirectUri, flow });

    setOAuthStateCookie(req, res, nonce);
    const url = buildGoogleAuthorizeUrl({ redirectUri, state, codeChallenge });

    res.json({ url, flow });
  } catch (err) {
    next(err);
  }
}

export function createGoogleCallbackHandler(
  profileExchanger = exchangeGoogleCodeForProfile
) {
  return async function handleGoogleCallback(req: Request, res: Response) {
    const incomingState = typeof req.query.state === 'string' ? req.query.state : undefined;
    const incomingCode = typeof req.query.code === 'string' ? req.query.code : undefined;
    const incomingError = typeof req.query.error === 'string' ? req.query.error : undefined;
    const cookieNonce = req.cookies?.[OAUTH_STATE_COOKIE_NAME]
      ? String(req.cookies[OAUTH_STATE_COOKIE_NAME])
      : undefined;

    clearOAuthStateCookie(req, res);

    const stateEntry = consumeGoogleOAuthState(incomingState, cookieNonce);
    const flow: GoogleOAuthFlowMode = stateEntry?.flow || 'redirect';

    const sendErrorResponse = (status: number, message: string) => {
      if (flow === 'popup') {
        return res
          .status(status)
          .type('text/html; charset=utf-8')
          .send(renderGoogleOAuthPopupHtml(false, message));
      }
      return res.redirect(302, `/login?oauth_error=${encodeURIComponent(message)}`);
    };

    if (incomingError) {
      const msg =
        incomingError === 'access_denied'
          ? 'Connexion Google annulée.'
          : 'L’autorisation Google a échoué.';
      return sendErrorResponse(400, msg);
    }

    if (!stateEntry || !incomingCode) {
      return sendErrorResponse(
        400,
        'Session OAuth invalide ou expirée. Veuillez réessayer la connexion avec Google.'
      );
    }

    try {
      void env.jwtSecret;
      const profile = await profileExchanger({
        code: incomingCode,
        codeVerifier: stateEntry.codeVerifier,
        redirectUri: stateEntry.redirectUri,
      });

      const repo = getRepository();
      const user = await resolveOrCreateGoogleUser(repo, profile, req.ip || null);

      const token = await signSessionToken({
        sub: user.id,
        email: user.email,
        role: user.roleName,
      });

      setSessionCookie(req, res, token);

      if (flow === 'popup') {
        return res
          .status(200)
          .type('text/html; charset=utf-8')
          .send(renderGoogleOAuthPopupHtml(true));
      }

      return res.redirect(302, '/dashboard');
    } catch (err) {
      const safeMessage =
        err instanceof AppError
          ? err.message
          : 'Impossible de finaliser la connexion Google. Veuillez réessayer.';
      const status = err instanceof AppError ? err.statusCode : 500;
      logger.error('Échec sur GET /api/auth/google/callback', {
        path: req.originalUrl,
        statusCode: status,
        ...extractSafeServerError(err),
      });
      return sendErrorResponse(status >= 500 ? 500 : status, safeMessage);
    }
  };
}

export const handleGoogleCallback = createGoogleCallbackHandler();

export async function logout(req: Request, res: Response) {
  clearSessionCookie(req, res);
  res.json({ success: true });
}

export async function getMe(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const user = req.currentUser!;
    const repo = getRepository();
    const monthlyUsed = await repo.countMonthlyGenerations(user.id);
    const token = await signSessionToken({
      sub: user.id,
      email: user.email,
      role: user.roleName,
    });
    if (req.authMethod === 'open_access') {
      setSessionCookie(req, res, token);
    }
    res.json({
      user: serializeUser(user, monthlyUsed),
      token,
      authRequired: env.authRequired,
    });
  } catch (err) {
    next(err);
  }
}

export async function updateProfile(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const user = req.currentUser!;
    const { fullName, company } = req.body as { fullName: string; company?: string };
    const repo = getRepository();
    const updated = await repo.updateUser(user.id, { fullName, company: company ?? '' });
    if (!updated) {
      throw new AppError(404, 'Utilisateur introuvable.', 'NOT_FOUND');
    }
    const monthlyUsed = await repo.countMonthlyGenerations(updated.id);
    await repo.createAuditLog({
      userId: user.id,
      action: 'user.profile_updated',
      resourceType: 'user',
      resourceId: user.id,
      ipAddress: req.ip || null,
    });
    res.json({ user: serializeUser(updated, monthlyUsed) });
  } catch (err) {
    next(err);
  }
}

export async function updateAvatar(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const user = req.currentUser!;
    const { avatarUrl } = req.body as { avatarUrl: string };
    const repo = getRepository();
    const updated = await repo.updateUser(user.id, { avatarUrl });
    if (!updated) {
      throw new AppError(404, 'Utilisateur introuvable.', 'NOT_FOUND');
    }
    const monthlyUsed = await repo.countMonthlyGenerations(updated.id);
    await repo.createAuditLog({
      userId: user.id,
      action: avatarUrl ? 'user.avatar_updated' : 'user.avatar_removed',
      resourceType: 'user',
      resourceId: user.id,
      ipAddress: req.ip || null,
    });
    res.json({ user: serializeUser(updated, monthlyUsed) });
  } catch (err) {
    next(err);
  }
}

export async function changePassword(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const user = req.currentUser!;
    const { currentPassword, newPassword } = req.body as {
      currentPassword?: string;
      newPassword: string;
    };

    const hasExistingPassword = Boolean(
      user.passwordHash && user.passwordHash !== OPEN_ACCESS_PASSWORD_MARKER
    );
    if (hasExistingPassword) {
      if (!currentPassword) {
        throw new AppError(400, 'Le mot de passe actuel est requis.', 'CURRENT_PASSWORD_REQUIRED');
      }
      const valid = await verifyPassword(currentPassword, user.passwordHash!);
      if (!valid) {
        throw new AppError(400, 'Le mot de passe actuel est incorrect.', 'INVALID_PASSWORD');
      }
    }

    const passwordHash = await hashPassword(newPassword);
    const repo = getRepository();
    await repo.updateUser(user.id, { passwordHash, mustChangePassword: false });
    await repo.createAuditLog({
      userId: user.id,
      action: 'user.password_changed',
      resourceType: 'user',
      resourceId: user.id,
      ipAddress: req.ip || null,
    });

    res.json({ success: true, message: 'Mot de passe mis à jour avec succès.' });
  } catch (err) {
    next(err);
  }
}
