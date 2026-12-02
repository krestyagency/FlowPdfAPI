import type { Request, Response, NextFunction } from 'express';
import { env } from '../config/env.ts';
import { getRepository, type UserRecord } from '../db/repository.ts';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import { SESSION_COOKIE_NAME } from '../middleware/auth.ts';
import { AppError } from '../middleware/errorHandler.ts';
import { hashPassword, verifyPassword } from '../utils/crypto.ts';
import { signSessionToken } from '../utils/jwt.ts';
import { logger } from '../utils/logger.ts';

function serializeUser(user: UserRecord, monthlyUsed?: number) {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    company: user.company,
    role: user.roleName,
    isActive: user.isActive,
    monthlyQuota: user.monthlyQuota,
    ...(monthlyUsed !== undefined ? { monthlyUsed } : {}),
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
    res.json({ hasUsers: userCount > 0, previewOpenAccess: env.allowDemoAccess });
  } catch (err) {
    next(err);
  }
}

export async function enterDemoSession(req: Request, res: Response, next: NextFunction) {
  try {
    if (!env.allowDemoAccess) {
      throw new AppError(403, 'Accès aperçu désactivé en production.', 'PREVIEW_DISABLED');
    }

    const repo = getRepository();
    const demoEmail = 'demo@flowpdf.local';
    let user = await repo.findUserByEmail(demoEmail);

    if (!user) {
      const randomSecret = (await import('node:crypto')).default.randomBytes(32).toString('hex');
      const passwordHash = await hashPassword(randomSecret);
      user = await repo.createUser({
        email: demoEmail,
        passwordHash,
        fullName: 'Camille Laurent (Aperçu)',
        company: 'FlowPDF Studio',
        roleName: 'admin',
        monthlyQuota: env.defaultMonthlyQuota,
      });
      await repo.seedStarterTemplatesForUser(user.id);
    }

    const monthlyUsed = await repo.countMonthlyGenerations(user.id);
    const token = await signSessionToken({
      sub: user.id,
      email: user.email,
      role: user.roleName,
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

export async function register(req: Request, res: Response, next: NextFunction) {
  try {
    const { email, password, fullName, company } = req.body as {
      email: string;
      password: string;
      fullName: string;
      company?: string;
    };

    const repo = getRepository();
    const existing = await repo.findUserByEmail(email);
    if (existing) {
      throw new AppError(409, 'Un compte utilise déjà cette adresse e-mail.', 'EMAIL_EXISTS');
    }

    const existingCount = await repo.countUsers();
    const isInitialAdmin = existingCount === 0 || (Boolean(env.adminEmail) && email.toLowerCase() === env.adminEmail);
    const roleName = isInitialAdmin ? 'admin' : 'user';

    const passwordHash = await hashPassword(password);
    const user = await repo.createUser({
      email,
      passwordHash,
      fullName,
      company: company || '',
      roleName,
      monthlyQuota: env.defaultMonthlyQuota,
    });

    await repo.seedStarterTemplatesForUser(user.id);
    await repo.createAuditLog({
      userId: user.id,
      action: 'user.register',
      resourceType: 'user',
      resourceId: user.id,
      ipAddress: req.ip || null,
      metadata: { role: roleName },
    });

    const token = await signSessionToken({
      sub: user.id,
      email: user.email,
      role: user.roleName,
    });

    setSessionCookie(req, res, token);
    logger.info('Nouvel utilisateur inscrit', { userId: user.id, role: user.roleName });

    res.status(201).json({
      user: serializeUser(user, 0),
      token,
    });
  } catch (err) {
    next(err);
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
    res.json({
      user: serializeUser(user, monthlyUsed),
      token,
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
    await repo.updateUser(user.id, { passwordHash });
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
