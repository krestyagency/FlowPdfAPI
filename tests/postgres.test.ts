import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import { createApp } from '../src/server/app.ts';
import {
  closePool,
  getPool,
  isDatabaseConfigured,
  testDatabaseConnection,
} from '../src/server/db/index.ts';
import { runMigrations } from '../src/server/db/migrate.ts';
import { LocalFallbackRepository, setRepositoryForTest } from '../src/server/db/repository.ts';
import { extractSafeServerError } from '../src/server/utils/dbError.ts';

describe('PostgreSQL, migrations et logging sécurisé de POST /register', () => {
  after(async () => {
    setRepositoryForTest(null);
    await closePool();
  });

  it('extrait table, contrainte, code SQL et stack sans exposer les mots de passe ou params Drizzle', () => {
    const pgErr = Object.assign(new Error('insert or update on table "users" violates foreign key constraint "users_role_id_fkey"'), {
      code: '23503',
      severity: 'ERROR',
      schema: 'public',
      table: 'users',
      constraint: 'users_role_id_fkey',
      column: 'role_id',
      detail: 'Key (role_id)=(99) is not present in table "roles".',
    });
    const drizzleErr = Object.assign(
      new Error('Failed query: insert into "users" ("email", "password_hash") values ($1, $2)\nparams: user@test.fr,$scrypt$16384$8$1$salt$supersecrethash'),
      { cause: pgErr }
    );

    const safe = extractSafeServerError(drizzleErr);
    assert.equal(safe.pgCode, '23503');
    assert.equal(safe.table, 'users');
    assert.equal(safe.constraint, 'users_role_id_fkey');
    assert.equal(safe.column, 'role_id');
    assert.ok(safe.causeMessage?.includes('violates foreign key constraint'));
    assert.ok(safe.stack && safe.stack.length > 10);
    assert.ok(!safe.message.includes('params:'));
    assert.ok(!safe.message.includes('supersecrethash'));
    assert.ok(!safe.message.includes('$scrypt$'));
  });

  it('journalise table/contrainte/stack/statut sur POST /api/auth/register en échec et renvoie une réponse générique au client', async () => {
    const failingRepo = new LocalFallbackRepository(false);
    failingRepo.createUser = async () => {
      const pgErr = Object.assign(new Error('null value in column "full_name" violates not-null constraint'), {
        code: '23502',
        table: 'users',
        constraint: 'users_full_name_not_null',
        column: 'full_name',
      });
      throw Object.assign(
        new Error('Failed query: insert into "users" (...)\nparams: admin@test.fr,$scrypt$salt$secret'),
        { cause: pgErr }
      );
    };

    setRepositoryForTest(failingRepo);

    const capturedLogs: string[] = [];
    const origConsoleError = console.error;
    console.error = (...args: unknown[]) => {
      capturedLogs.push(args.map((a) => String(a)).join(' '));
    };

    const app = createApp();
    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));

    try {
      const addr = server.address();
      if (!addr || typeof addr === 'string') throw new Error('Port introuvable');
      const res = await fetch(`http://127.0.0.1:${addr.port}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'admin@test.fr',
          password: 'MonMotDePasseSuperSecret123!',
          fullName: 'Admin Test',
        }),
      });

      assert.equal(res.status, 500);
      const body = (await res.json()) as { error: string; code: string; debug?: unknown };
      assert.equal(body.code, 'INTERNAL_SERVER_ERROR');
      assert.ok(body.error.includes('Une erreur interne est survenue'));
      assert.ok(!JSON.stringify(body).includes('MonMotDePasseSuperSecret123!'));

      const joinedLogs = capturedLogs.join('\n');
      assert.ok(joinedLogs.includes('POST /api/auth/register'));
      assert.ok(joinedLogs.includes('"statusCode":500'));
      assert.ok(joinedLogs.includes('"table":"users"'));
      assert.ok(joinedLogs.includes('"constraint":"users_full_name_not_null"'));
      assert.ok(joinedLogs.includes('"pgCode":"23502"'));
      assert.ok(joinedLogs.includes('"stack"'));
      assert.ok(!joinedLogs.includes('MonMotDePasseSuperSecret123!'));
      assert.ok(!joinedLogs.includes('$scrypt$'));
    } finally {
      console.error = origConsoleError;
      setRepositoryForTest(null);
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it(
    'vérifie la connexion PostgreSQL, les colonnes de users et l’inscription complète POST /api/auth/register',
    { skip: !isDatabaseConfigured() ? 'DATABASE_URL non défini dans cet environnement' : false },
    async () => {
      const health = await testDatabaseConnection();
      assert.equal(health.connected, true);

      const mig = await runMigrations();
      assert.ok(Array.isArray(mig.applied));
      assert.ok(Array.isArray(mig.skipped));

      const pool = getPool()!;
      const colRes = await pool.query<{ column_name: string }>(
        `SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'users'`
      );
      const cols = new Set(colRes.rows.map((r) => r.column_name));
      for (const expectedCol of [
        'id',
        'email',
        'password_hash',
        'full_name',
        'company',
        'role_id',
        'is_active',
        'must_change_password',
        'monthly_quota',
        'created_at',
        'updated_at',
      ]) {
        assert.ok(cols.has(expectedCol), `Colonne manquante dans users : ${expectedCol}`);
      }

      setRepositoryForTest(null);
      const app = createApp();
      const server = http.createServer(app);
      await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));

      const uniqueEmail = `pg-test-${crypto.randomUUID()}@flowpdf.test`;
      let createdUserId: string | null = null;

      try {
        const addr = server.address();
        if (!addr || typeof addr === 'string') throw new Error('Port introuvable');
        const baseUrl = `http://127.0.0.1:${addr.port}`;

        const regRes = await fetch(`${baseUrl}/api/auth/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: uniqueEmail,
            password: 'PasswordRobuste123!',
            fullName: 'Test PostgreSQL',
            company: 'FlowPDF PG',
          }),
        });
        assert.equal(regRes.status, 201);
        const regBody = (await regRes.json()) as {
          user: { id: string; email: string; role: string };
          token: string;
        };
        createdUserId = regBody.user.id;
        assert.equal(regBody.user.email, uniqueEmail);
        assert.ok(['admin', 'user'].includes(regBody.user.role));
        assert.ok(regBody.token);

        const dupRes = await fetch(`${baseUrl}/api/auth/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: uniqueEmail,
            password: 'PasswordRobuste123!',
            fullName: 'Doublon PG',
          }),
        });
        assert.equal(dupRes.status, 409);

        const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: uniqueEmail,
            password: 'PasswordRobuste123!',
          }),
        });
        assert.equal(loginRes.status, 200);
      } finally {
        if (createdUserId) {
          await pool.query('DELETE FROM users WHERE id = $1', [createdUserId]);
        }
        await new Promise<void>((resolve) => server.close(() => resolve()));
      }
    }
  );
});
