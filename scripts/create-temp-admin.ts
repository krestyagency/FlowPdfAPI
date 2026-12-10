import { env } from '../src/server/config/env.ts';
import { closePool, getPool } from '../src/server/db/index.ts';
import { ensureMigrationsApplied } from '../src/server/db/migrate.ts';
import { getRepository } from '../src/server/db/repository.ts';
import { hashPassword, verifyPassword } from '../src/server/utils/crypto.ts';
import { extractSafeServerError } from '../src/server/utils/dbError.ts';

function parseArgs(argv: string[]) {
  const flags = new Set(argv);
  return {
    confirmed: flags.has('--confirm') || process.env.CONFIRM_TEMP_ADMIN === 'true',
    verifyOnly: flags.has('--verify-only'),
    deleteMode: flags.has('--delete'),
    help: flags.has('--help') || flags.has('-h'),
  };
}

function printUsage() {
  console.log(`
Script temporaire d'administration FlowPDF (PostgreSQL)

Création idempotente (nécessite --confirm) :
  TEMP_ADMIN_EMAIL="test-admin@example.com" TEMP_ADMIN_PASSWORD="CHANGE_ME_IMMEDIATELY" node scripts/create-temp-admin.ts --confirm

Vérification de connexion sans écriture :
  TEMP_ADMIN_EMAIL="test-admin@example.com" TEMP_ADMIN_PASSWORD="CHANGE_ME_IMMEDIATELY" node scripts/create-temp-admin.ts --verify-only

Suppression du compte temporaire :
  TEMP_ADMIN_EMAIL="test-admin@example.com" node scripts/create-temp-admin.ts --delete --confirm
`.trim());
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printUsage();
    return;
  }

  if (!env.databaseUrl) {
    throw new Error('DATABASE_URL doit être défini pour exécuter ce script PostgreSQL.');
  }

  const email = (process.env.TEMP_ADMIN_EMAIL || 'test-admin@example.com').trim().toLowerCase();

  await ensureMigrationsApplied();
  const pool = getPool();
  if (!pool) {
    throw new Error('Pool PostgreSQL indisponible.');
  }

  if (args.deleteMode) {
    if (!args.confirmed) {
      throw new Error('Ajoutez --confirm pour supprimer le compte temporaire.');
    }
    const delRes = await pool.query<{ id: string }>(
      'DELETE FROM users WHERE email = $1 RETURNING id',
      [email]
    );
    console.log(
      delRes.rowCount && delRes.rowCount > 0
        ? JSON.stringify({ status: 'deleted', email, count: delRes.rowCount })
        : JSON.stringify({ status: 'not_found', email })
    );
    return;
  }

  const password = process.env.TEMP_ADMIN_PASSWORD;
  if (!password || password.length < 8) {
    throw new Error(
      'TEMP_ADMIN_PASSWORD doit être fourni via variable d’environnement (8 caractères minimum). Aucun mot de passe n’est codé en dur.'
    );
  }

  const repo = getRepository();

  if (args.verifyOnly) {
    const existing = await repo.findUserByEmail(email);
    if (!existing) {
      console.log(JSON.stringify({ status: 'missing', email }));
      process.exitCode = 1;
      return;
    }
    const ok = existing.passwordHash
      ? await verifyPassword(password, existing.passwordHash)
      : false;
    console.log(
      JSON.stringify({
        status: ok ? 'login_verified' : 'invalid_credentials',
        userId: existing.id,
        email: existing.email,
        role: existing.roleName,
        mustChangePassword: existing.mustChangePassword,
      })
    );
    if (!ok) process.exitCode = 1;
    return;
  }

  if (!args.confirmed) {
    printUsage();
    throw new Error('Exécution annulée : ajoutez --confirm (ou CONFIRM_TEMP_ADMIN=true) pour confirmer la création.');
  }

  const existing = await repo.findUserByEmail(email);
  if (existing) {
    const passwordMatches = existing.passwordHash
      ? await verifyPassword(password, existing.passwordHash)
      : false;
    console.log(
      JSON.stringify({
        status: 'already_exists',
        userId: existing.id,
        email: existing.email,
        role: existing.roleName,
        mustChangePassword: existing.mustChangePassword,
        loginVerified: passwordMatches,
      })
    );
    return;
  }

  // Utilise exactement la même fonction hashPassword (scrypt) que POST /api/auth/register
  const passwordHash = await hashPassword(password);
  const created = await repo.createUser({
    email,
    passwordHash,
    fullName: 'Administrateur Temporaire (Diagnostic)',
    company: 'FlowPDF Diagnostic',
    roleName: 'admin',
    monthlyQuota: env.defaultMonthlyQuota,
    mustChangePassword: true,
  });

  await repo.seedStarterTemplatesForUser(created.id);
  await repo.createAuditLog({
    userId: created.id,
    action: 'admin.temp_account_created',
    resourceType: 'user',
    resourceId: created.id,
    metadata: { temporary: true, mustChangePassword: true },
  });

  // Vérification immédiate du hash stocké en base sans jamais journaliser le mot de passe
  const persisted = await repo.findUserByEmail(email);
  const loginVerified = persisted?.passwordHash
    ? await verifyPassword(password, persisted.passwordHash)
    : false;

  console.log(
    JSON.stringify({
      status: 'created',
      userId: created.id,
      email: created.email,
      role: created.roleName,
      mustChangePassword: created.mustChangePassword,
      loginVerified,
    })
  );
}

main()
  .catch((err) => {
    console.error(JSON.stringify({ status: 'error', ...extractSafeServerError(err) }));
    process.exitCode = 1;
  })
  .finally(async () => {
    await closePool();
  });
