import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { env } from '../config/env.ts';
import { getRepository } from '../db/repository.ts';
import { logger } from './logger.ts';

export async function ensureStorageDir(): Promise<string> {
  await fs.mkdir(env.storagePath, { recursive: true });
  return env.storagePath;
}

export async function testStorageAccess(): Promise<void> {
  await ensureStorageDir();
  const probeKey = `.probe-${crypto.randomUUID()}.tmp`;
  const probePath = resolveSafeStoragePath(probeKey);
  await fs.writeFile(probePath, 'ok');
  await fs.unlink(probePath);
}

export function resolveSafeStoragePath(storageKey: string): string {
  if (!storageKey || storageKey.includes('..') || path.isAbsolute(storageKey)) {
    throw new Error('Clé de stockage invalide.');
  }
  const baseDir = path.resolve(env.storagePath);
  const resolved = path.resolve(baseDir, storageKey);
  if (!resolved.startsWith(baseDir + path.sep)) {
    throw new Error('Tentative d’accès hors du répertoire de stockage.');
  }
  return resolved;
}

export async function savePdfBuffer(buffer: Buffer): Promise<{ storageKey: string; fullPath: string }> {
  await ensureStorageDir();
  const storageKey = `${crypto.randomUUID()}.pdf`;
  const fullPath = resolveSafeStoragePath(storageKey);
  await fs.writeFile(fullPath, buffer);
  return { storageKey, fullPath };
}

export async function saveZipBuffer(buffer: Buffer): Promise<{ storageKey: string; fullPath: string }> {
  await ensureStorageDir();
  const storageKey = `${crypto.randomUUID()}.zip`;
  const fullPath = resolveSafeStoragePath(storageKey);
  await fs.writeFile(fullPath, buffer);
  return { storageKey, fullPath };
}

export async function readPdfBuffer(storageKey: string): Promise<Buffer> {
  const fullPath = resolveSafeStoragePath(storageKey);
  return fs.readFile(fullPath);
}

export async function deletePdfFile(storageKey: string): Promise<void> {
  if (!storageKey) return;
  try {
    const fullPath = resolveSafeStoragePath(storageKey);
    await fs.unlink(fullPath);
  } catch (err: unknown) {
    if ((err as NodeJS.ErrnoException)?.code !== 'ENOENT') {
      logger.warn('Impossible de supprimer un fichier PDF temporaire', { storageKey });
    }
  }
}

export async function purgeExpiredPdfs(): Promise<number> {
  const repo = getRepository();
  const expired = await repo.findExpiredGenerations(new Date());
  if (expired.length === 0) return 0;

  const clearedIds: string[] = [];
  for (const item of expired) {
    if (item.storageKey) {
      await deletePdfFile(item.storageKey);
      clearedIds.push(item.id);
    }
  }
  if (clearedIds.length > 0) {
    await repo.clearExpiredGenerationFiles(clearedIds);
    logger.info('Purge des fichiers PDF temporaires expirés effectuée', { count: clearedIds.length });
  }
  return clearedIds.length;
}

let cleanupInterval: NodeJS.Timeout | null = null;

export function startStorageCleanupScheduler(): void {
  if (cleanupInterval) return;
  cleanupInterval = setInterval(() => {
    purgeExpiredPdfs().catch((err) => {
      logger.error('Erreur lors de la purge automatique des PDF', {
        error: err instanceof Error ? err.message : String(err),
      });
    });
  }, 15 * 60 * 1000);
  cleanupInterval.unref();
}
