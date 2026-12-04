import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createApp } from '../src/server/app.ts';
import { LocalFallbackRepository, setRepositoryForTest } from '../src/server/db/repository.ts';

const VALID_PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2Z0AAAAASUVORK5CYII=';

describe('Photo de profil utilisateur et bloc profil', () => {
  let server: http.Server;
  let baseUrl = '';
  let prevAuthRequired: string | undefined;

  before(async () => {
    prevAuthRequired = process.env.AUTH_REQUIRED;
    process.env.AUTH_REQUIRED = 'true';
    setRepositoryForTest(new LocalFallbackRepository(false));

    const app = createApp();
    server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    const addr = server.address();
    if (!addr || typeof addr === 'string') throw new Error('Port de test introuvable');
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    if (prevAuthRequired === undefined) {
      delete process.env.AUTH_REQUIRED;
    } else {
      process.env.AUTH_REQUIRED = prevAuthRequired;
    }
    setRepositoryForTest(null);
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('refuse la mise à jour de photo sans authentification (401)', async () => {
    const res = await fetch(`${baseUrl}/api/auth/avatar`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ avatarUrl: VALID_PNG_DATA_URL }),
    });
    assert.equal(res.status, 401);
  });

  it('enregistre, restitue, valide et supprime la photo de profil via PATCH /api/auth/avatar', async () => {
    const reg = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'avatar-user@flowpdf.test',
        password: 'PasswordRobuste123!',
        fullName: 'Nadia Benali',
      }),
    });
    assert.equal(reg.status, 201);
    const regJson = (await reg.json()) as { token: string; user: { avatarUrl: string } };
    assert.equal(regJson.user.avatarUrl, '');
    const token = regJson.token;

    // Rejette SVG, javascript: et URL externe
    for (const badValue of [
      'data:image/svg+xml;base64,PHN2Zy8+',
      'javascript:alert(1)',
      'https://evil.example/avatar.png',
    ]) {
      const badRes = await fetch(`${baseUrl}/api/auth/avatar`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ avatarUrl: badValue }),
      });
      assert.equal(badRes.status, 400);
    }

    // Enregistre un PNG valide
    const updateRes = await fetch(`${baseUrl}/api/auth/avatar`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ avatarUrl: VALID_PNG_DATA_URL }),
    });
    assert.equal(updateRes.status, 200);
    const updatedJson = (await updateRes.json()) as { user: { avatarUrl: string; fullName: string } };
    assert.equal(updatedJson.user.avatarUrl, VALID_PNG_DATA_URL);
    assert.equal(updatedJson.user.fullName, 'Nadia Benali');

    // Vérifie persistance sur GET /api/auth/me
    const meRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(meRes.status, 200);
    const meJson = (await meRes.json()) as { user: { avatarUrl: string } };
    assert.equal(meJson.user.avatarUrl, VALID_PNG_DATA_URL);

    // Suppression de la photo
    const clearRes = await fetch(`${baseUrl}/api/auth/avatar`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ avatarUrl: '' }),
    });
    assert.equal(clearRes.status, 200);
    const clearedJson = (await clearRes.json()) as { user: { avatarUrl: string } };
    assert.equal(clearedJson.user.avatarUrl, '');
  });

  it('affiche uniquement le nom dans le bloc profil AppShell et inclut les 4 options au survol', () => {
    const appShellPath = path.resolve(process.cwd(), 'src/client/components/AppShell.tsx');
    const source = fs.readFileSync(appShellPath, 'utf8');

    assert.equal(source.includes('{user.email}'), false);
    assert.equal(source.includes('onMouseEnter={openSidebarProfile}'), true);
    assert.equal(source.includes('<span>Compte</span>'), true);
    assert.equal(source.includes('<span>Ma photo</span>'), true);
    assert.equal(source.includes('<span>Site public</span>'), true);
    assert.equal(source.includes('<span>Se déconnecter</span>'), true);
  });
});
