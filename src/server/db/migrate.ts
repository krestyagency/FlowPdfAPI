import fsSync from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getPool, closePool } from './index.ts';
import { extractSafeServerError } from '../utils/dbError.ts';
import { logger } from '../utils/logger.ts';

function resolveMigrationsDir(): string {
  const candidates = [
    path.resolve(process.cwd(), 'migrations'),
    path.resolve(import.meta.dirname, '../../../migrations'),
  ];
  for (const dir of candidates) {
    if (fsSync.existsSync(dir)) return dir;
  }
  return candidates[0];
}

let migrationsCompleted = false;
let migrationsInFlight: Promise<{ applied: string[]; skipped: string[] }> | null = null;

export async function ensureMigrationsApplied(): Promise<void> {
  if (migrationsCompleted) return;
  if (!migrationsInFlight) {
    migrationsInFlight = runMigrations()
      .then((res) => {
        migrationsCompleted = true;
        return res;
      })
      .finally(() => {
        migrationsInFlight = null;
      });
  }
  await migrationsInFlight;
}

export async function runMigrations(): Promise<{ applied: string[]; skipped: string[] }> {
  const pool = getPool();
  if (!pool) {
    throw new Error('DATABASE_URL non configuré. Impossible d’exécuter les migrations PostgreSQL.');
  }

  const migrationsDir = resolveMigrationsDir();
  const files = (await fs.readdir(migrationsDir))
    .filter((f) => f.endsWith('.sql'))
    .sort();

  await pool.query(`
    CREATE TABLE IF NOT EXISTS _flowpdf_migrations (
      id SERIAL PRIMARY KEY,
      filename TEXT NOT NULL UNIQUE,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  const appliedRes = await pool.query<{ filename: string }>(
    'SELECT filename FROM _flowpdf_migrations ORDER BY filename ASC'
  );
  const alreadyApplied = new Set(appliedRes.rows.map((r) => r.filename));

  const applied: string[] = [];
  const skipped: string[] = [];

  for (const file of files) {
    if (alreadyApplied.has(file)) {
      skipped.push(file);
      continue;
    }

    const sql = await fs.readFile(path.join(migrationsDir, file), 'utf8');
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(sql);
      await client.query('INSERT INTO _flowpdf_migrations (filename) VALUES ($1)', [file]);
      await client.query('COMMIT');
      applied.push(file);
      logger.info('Migration PostgreSQL appliquée', { file });
    } catch (err) {
      await client.query('ROLLBACK');
      logger.error('Échec d’application d’une migration PostgreSQL', {
        file,
        ...extractSafeServerError(err),
      });
      throw err;
    } finally {
      client.release();
    }
  }

  migrationsCompleted = true;
  return { applied, skipped };
}

const isDirectExecution = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectExecution) {
  runMigrations()
    .then(async (res) => {
      console.log('Migrations terminées :', res);
      await closePool();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error('Échec de migration :', err);
      await closePool();
      process.exit(1);
    });
}
