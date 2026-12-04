import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../src/server/app.ts';
import { LocalFallbackRepository, setRepositoryForTest } from '../src/server/db/repository.ts';

describe('Révocation et suppression définitive des clés API', () => {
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

  it('refuse la suppression d’une clé active puis autorise sa suppression après révocation', async () => {
    const ownerReg = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'keys-owner@flowpdf.test',
        password: 'PasswordRobuste123!',
        fullName: 'Propriétaire Clés',
      }),
    });
    assert.equal(ownerReg.status, 201);
    const ownerToken = ((await ownerReg.json()) as { token: string }).token;

    const otherReg = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'keys-other@flowpdf.test',
        password: 'PasswordRobuste123!',
        fullName: 'Autre Compte',
      }),
    });
    assert.equal(otherReg.status, 201);
    const otherToken = ((await otherReg.json()) as { token: string }).token;

    const createRes = await fetch(`${baseUrl}/api/keys`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify({ name: 'Clé Test Suppression' }),
    });
    assert.equal(createRes.status, 201);
    const created = (await createRes.json()) as { apiKey: { id: string } };
    const keyId = created.apiKey.id;

    // Impossible de supprimer définitivement une clé encore active
    const activeDeleteRes = await fetch(`${baseUrl}/api/keys/${keyId}/permanent`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    assert.equal(activeDeleteRes.status, 400);

    // Révocation de la clé
    const revokeRes = await fetch(`${baseUrl}/api/keys/${keyId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    assert.equal(revokeRes.status, 200);

    // Un autre utilisateur ne peut pas la supprimer (404)
    const otherDeleteRes = await fetch(`${baseUrl}/api/keys/${keyId}/permanent`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${otherToken}` },
    });
    assert.equal(otherDeleteRes.status, 404);

    // Le propriétaire peut maintenant la supprimer définitivement
    const deleteRes = await fetch(`${baseUrl}/api/keys/${keyId}/permanent`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    assert.equal(deleteRes.status, 200);

    // Vérifie qu'elle n'est plus listée
    const listRes = await fetch(`${baseUrl}/api/keys`, {
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    assert.equal(listRes.status, 200);
    const listJson = (await listRes.json()) as { apiKeys: Array<{ id: string }> };
    assert.equal(listJson.apiKeys.some((k) => k.id === keyId), false);
  });
});
