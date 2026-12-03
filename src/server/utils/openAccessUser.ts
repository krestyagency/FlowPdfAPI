import { env } from '../config/env.ts';
import type { FlowPdfRepository, UserRecord } from '../db/repository.ts';
import { extractSafeServerError } from './dbError.ts';

export const OPEN_ACCESS_PASSWORD_MARKER = '!open-access-mode-no-password';
export const OPEN_ACCESS_DEFAULT_EMAIL = 'workspace@flowpdf.local';

const creationLocks = new WeakMap<FlowPdfRepository, Promise<UserRecord>>();

async function createOrFetchOpenUser(repo: FlowPdfRepository): Promise<UserRecord> {
  const existingUsers = await repo.listUsers();
  const activeAdmin = existingUsers.find((u) => u.roleName === 'admin' && u.isActive);
  if (activeAdmin) return activeAdmin;

  const activeUser = existingUsers.find((u) => u.isActive);
  if (activeUser) return activeUser;

  const targetEmail = (env.adminEmail || OPEN_ACCESS_DEFAULT_EMAIL).trim().toLowerCase();
  const existingByEmail = await repo.findUserByEmail(targetEmail);
  if (existingByEmail) {
    if (!existingByEmail.isActive) {
      const reactivated = await repo.updateUser(existingByEmail.id, { isActive: true });
      if (reactivated) return reactivated;
    }
    return existingByEmail;
  }

  try {
    const created = await repo.createUser({
      email: targetEmail,
      passwordHash: OPEN_ACCESS_PASSWORD_MARKER,
      fullName: 'Administrateur Test',
      company: 'FlowPDF (Accès libre)',
      roleName: 'admin',
      monthlyQuota: Math.max(env.defaultMonthlyQuota, 1000),
      mustChangePassword: false,
    });
    await repo.seedStarterTemplatesForUser(created.id);
    return created;
  } catch (err) {
    const safe = extractSafeServerError(err);
    if (safe.pgCode === '23505') {
      const concurrent = await repo.findUserByEmail(targetEmail);
      if (concurrent) return concurrent;
    }
    throw err;
  }
}

export async function resolveOpenAccessUser(repo: FlowPdfRepository): Promise<UserRecord> {
  const users = await repo.listUsers();
  const activeAdmin = users.find((u) => u.roleName === 'admin' && u.isActive);
  if (activeAdmin) return activeAdmin;

  const activeUser = users.find((u) => u.isActive);
  if (activeUser) return activeUser;

  let pending = creationLocks.get(repo);
  if (!pending) {
    pending = createOrFetchOpenUser(repo).finally(() => {
      creationLocks.delete(repo);
    });
    creationLocks.set(repo, pending);
  }
  return pending;
}
