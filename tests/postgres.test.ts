import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  closePool,
  isDatabaseConfigured,
  testDatabaseConnection,
} from '../src/server/db/index.ts';
import { runMigrations } from '../src/server/db/migrate.ts';

describe('Connexion PostgreSQL et migrations', () => {
  after(async () => {
    await closePool();
  });

  it(
    'vérifie la connexion PostgreSQL et applique les migrations quand DATABASE_URL est défini',
    { skip: !isDatabaseConfigured() ? 'DATABASE_URL non défini dans cet environnement' : false },
    async () => {
      const health = await testDatabaseConnection();
      assert.equal(health.connected, true);

      const mig = await runMigrations();
      assert.ok(Array.isArray(mig.applied));
      assert.ok(Array.isArray(mig.skipped));
    }
  );
});
