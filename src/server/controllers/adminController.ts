import type { Response, NextFunction } from 'express';
import { getRepository } from '../db/repository.ts';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import { AppError } from '../middleware/errorHandler.ts';
import { computeDefaultTrialWindow, computeUserTrialState, type TrialStatus } from '../utils/trial.ts';

export async function getAdminOverview(_req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const repo = getRepository();
    const [stats, users, logs] = await Promise.all([
      repo.getSystemStats(),
      repo.listUsers(),
      repo.listAuditLogs(50),
    ]);

    res.json({
      stats,
      users: users.map((u) => ({
        id: u.id,
        email: u.email,
        fullName: u.fullName,
        company: u.company,
        role: u.roleName,
        isActive: u.isActive,
        monthlyQuota: u.monthlyQuota,
        trial: computeUserTrialState(u),
        createdAt: u.createdAt,
      })),
      auditLogs: logs,
    });
  } catch (err) {
    next(err);
  }
}

export async function adminUpdateUser(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const targetId = String(req.params.id);
    const body = req.body as {
      roleName?: 'admin' | 'user';
      isActive?: boolean;
      monthlyQuota?: number;
      trialStatus?: TrialStatus;
      trialEndsAt?: string;
    };

    if (targetId === req.currentUser!.id && body.isActive === false) {
      throw new AppError(400, 'Vous ne pouvez pas désactiver votre propre compte administrateur.', 'SELF_DISABLE');
    }
    if (targetId === req.currentUser!.id && body.roleName === 'user') {
      throw new AppError(400, 'Vous ne pouvez pas retirer vos propres droits administrateur.', 'SELF_DEMOTE');
    }

    const repo = getRepository();
    const existing = await repo.findUserById(targetId);
    if (!existing) {
      throw new AppError(404, 'Utilisateur introuvable.', 'USER_NOT_FOUND');
    }

    let roleTrialPatch: Partial<{
      trialStartedAt: Date;
      trialEndsAt: Date;
      trialStatus: TrialStatus;
    }> = {};

    if (body.roleName === 'admin' && body.trialStatus === undefined) {
      roleTrialPatch = { trialStatus: 'exempt' };
    } else if (
      body.roleName === 'user' &&
      existing.roleName === 'admin' &&
      body.trialStatus === undefined
    ) {
      if (body.trialEndsAt !== undefined) {
        roleTrialPatch = { trialStatus: 'active' };
      } else {
        roleTrialPatch = computeDefaultTrialWindow();
      }
    }

    const updated = await repo.updateUser(targetId, {
      ...roleTrialPatch,
      ...(body.roleName !== undefined ? { roleName: body.roleName } : {}),
      ...(body.isActive !== undefined ? { isActive: body.isActive } : {}),
      ...(body.monthlyQuota !== undefined ? { monthlyQuota: body.monthlyQuota } : {}),
      ...(body.trialStatus !== undefined ? { trialStatus: body.trialStatus } : {}),
      ...(body.trialEndsAt !== undefined ? { trialEndsAt: new Date(body.trialEndsAt) } : {}),
    });
    if (!updated) {
      throw new AppError(404, 'Utilisateur introuvable.', 'USER_NOT_FOUND');
    }

    await repo.createAuditLog({
      userId: req.currentUser!.id,
      action: 'admin.user_updated',
      resourceType: 'user',
      resourceId: updated.id,
      ipAddress: req.ip || null,
      metadata: body,
    });

    res.json({
      user: {
        id: updated.id,
        email: updated.email,
        fullName: updated.fullName,
        company: updated.company,
        role: updated.roleName,
        isActive: updated.isActive,
        monthlyQuota: updated.monthlyQuota,
        trial: computeUserTrialState(updated),
        createdAt: updated.createdAt,
      },
    });
  } catch (err) {
    next(err);
  }
}
