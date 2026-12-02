import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import { env } from '../config/env.ts';
import * as schema from './schema.ts';
import { logger } from '../utils/logger.ts';

const { Pool } = pg;

let poolInstance: pg.Pool | null = null;
let dbInstance: ReturnType<typeof drizzle<typeof schema>> | null = null;

export function isDatabaseConfigured(): boolean {
  return Boolean(env.databaseUrl);
}

export function getPool(): pg.Pool | null {
  if (!env.databaseUrl) {
    return null;
  }
  if (!poolInstance) {
    poolInstance = new Pool({
      connectionString: env.databaseUrl,
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
    });
    poolInstance.on('error', (err) => {
      logger.error('Erreur sur un client inactif du pool PostgreSQL', { error: err.message });
    });
  }
  return poolInstance;
}

export function getDb() {
  const pool = getPool();
  if (!pool) return null;
  if (!dbInstance) {
    dbInstance = drizzle(pool, { schema });
  }
  return dbInstance;
}

export async function testDatabaseConnection(): Promise<{
  connected: boolean;
  configured: boolean;
  latencyMs?: number;
  error?: string;
}> {
  if (!env.databaseUrl) {
    return {
      configured: false,
      connected: false,
      error: 'DATABASE_URL non configuré',
    };
  }
  const pool = getPool();
  if (!pool) {
    return { configured: false, connected: false, error: 'Pool non initialisé' };
  }
  const start = Date.now();
  try {
    await pool.query('SELECT 1');
    return {
      configured: true,
      connected: true,
      latencyMs: Date.now() - start,
    };
  } catch (err) {
    return {
      configured: true,
      connected: false,
      error: err instanceof Error ? err.message : 'Erreur de connexion PostgreSQL',
    };
  }
}

export async function closePool(): Promise<void> {
  if (poolInstance) {
    await poolInstance.end();
    poolInstance = null;
    dbInstance = null;
  }
}
