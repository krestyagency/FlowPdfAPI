import type { Request, Response, NextFunction } from 'express';
import { env } from '../config/env.ts';
import { getRepository, type UserRecord } from '../db/repository.ts';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import { SESSION_COOKIE_NAME } from '../middleware/auth.ts';
import { AppError } from '../middleware/errorHandler.ts';
import { hashPassword, verifyPassword } from '../utils/crypto.ts';
import { extractSafeServerError } from '../utils/dbError.ts';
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
    monthlyQuota: user.monthlyQuota,
    ...(monthlyUsed !== undefined ? { monthlyUsed } : {}),
    trial: computeUserTrialState(user),
    createdAt: user.createdAt,
  };
}

function setSessionCookie(req: Request, res: Response, token: string) {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const maxAgeSec = 7 * 24 * 60 * 60;
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${maxAgeSec}`,
    isHttps ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (isHttps) {
    parts.push('Secure', 'Partitioned');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(req: Request, res: Response) {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
    isHttps ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (isHttps) {
    parts.push('Secure', 'Partitioned');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export async function getSetupStatus(_req: Request, res: Response, next: NextFunction) {
  try {
    const repo = getRepository();
    const userCount = await repo.countUsers();
    res.json({ hasUsers: userCount > 0, authRequired: env.authRequired });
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

    if (!user) {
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
      currentPassword: string;
      newPassword: string;
    };

    const valid = await verifyPassword(currentPassword, user.passwordHash);
    if (!valid) {
      throw new AppError(400, 'Le mot de passe actuel est incorrect.', 'INVALID_PASSWORD');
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
