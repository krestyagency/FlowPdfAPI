import type { Response, NextFunction } from 'express';
import { getRepository } from '../db/repository.ts';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import { AppError } from '../middleware/errorHandler.ts';
import { generateApiKey } from '../utils/crypto.ts';

export async function listApiKeys(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const repo = getRepository();
    const keys = await repo.listApiKeysByUser(req.currentUser!.id);
    res.json({
      apiKeys: keys.map((k) => ({
        id: k.id,
        name: k.name,
        keyPrefix: k.keyPrefix,
        lastUsedAt: k.lastUsedAt,
        expiresAt: k.expiresAt,
        revokedAt: k.revokedAt,
        createdAt: k.createdAt,
      })),
    });
  } catch (err) {
    next(err);
  }
}

export async function createApiKey(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const { name, expiresInDays } = req.body as {
      name: string;
      expiresInDays?: number | null;
    };
    const { rawKey, keyPrefix, keyHash } = generateApiKey();
    const expiresAt = expiresInDays
      ? new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000)
      : null;

    const repo = getRepository();
    const created = await repo.createApiKey({
      userId: req.currentUser!.id,
      name,
      keyPrefix,
      keyHash,
      expiresAt,
    });

    await repo.createAuditLog({
      userId: req.currentUser!.id,
      action: 'api_key.create',
      resourceType: 'api_key',
      resourceId: created.id,
      ipAddress: req.ip || null,
      metadata: { name },
    });

    res.status(201).json({
      apiKey: {
        id: created.id,
        name: created.name,
        keyPrefix: created.keyPrefix,
        expiresAt: created.expiresAt,
        createdAt: created.createdAt,
      },
      rawKey,
    });
  } catch (err) {
    next(err);
  }
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function revokeApiKey(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const repo = getRepository();
    const revoked = await repo.revokeApiKey(String(req.params.id), req.currentUser!.id);
    if (!revoked) {
      throw new AppError(404, 'Clé API introuvable.', 'API_KEY_NOT_FOUND');
    }

    await repo.createAuditLog({
      userId: req.currentUser!.id,
      action: 'api_key.revoke',
      resourceType: 'api_key',
      resourceId: String(req.params.id),
      ipAddress: req.ip || null,
    });

    res.json({ success: true });
  } catch (err) {
    next(err);
  }
}

export async function deleteApiKey(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const keyId = String(req.params.id);
    if (!UUID_REGEX.test(keyId)) {
      throw new AppError(404, 'Clé API introuvable.', 'API_KEY_NOT_FOUND');
    }
    const repo = getRepository();
    const outcome = await repo.deleteApiKey(keyId, req.currentUser!.id);
    if (outcome === 'not_found') {
      throw new AppError(404, 'Clé API introuvable.', 'API_KEY_NOT_FOUND');
    }
    if (outcome === 'not_revoked') {
      throw new AppError(
        400,
        'Révoquez cette clé API avant de la supprimer définitivement.',
        'API_KEY_NOT_REVOKED'
      );
    }

    await repo.createAuditLog({
      userId: req.currentUser!.id,
      action: 'api_key.delete',
      resourceType: 'api_key',
      resourceId: keyId,
      ipAddress: req.ip || null,
    });

    res.json({ success: true });
  } catch (err) {
    next(err);
  }
}
