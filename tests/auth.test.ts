import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  generateApiKey,
  hashApiKey,
  hashPassword,
  verifyPassword,
} from '../src/server/utils/crypto.ts';
import {
  signDownloadToken,
  signSessionToken,
  verifyDownloadToken,
  verifySessionToken,
} from '../src/server/utils/jwt.ts';

describe('Authentification et cryptographie', () => {
  it('hash et vérifie un mot de passe avec scrypt sans le stocker en clair', async () => {
    const plain = 'MotDePasseTresRobuste!2026';
    const hash = await hashPassword(plain);

    assert.ok(hash.startsWith('scrypt$'));
    assert.ok(!hash.includes(plain));
    assert.equal(await verifyPassword(plain, hash), true);
    assert.equal(await verifyPassword('MauvaisMotDePasse', hash), false);
  });

  it('signe et vérifie un jeton JWT de session', async () => {
    const token = await signSessionToken({
      sub: 'user-123',
      email: 'alice@flowpdf.test',
      role: 'admin',
    });

    const payload = await verifySessionToken(token);
    assert.ok(payload);
    assert.equal(payload.sub, 'user-123');
    assert.equal(payload.email, 'alice@flowpdf.test');
    assert.equal(payload.role, 'admin');

    const invalid = await verifySessionToken(`${token}tampered`);
    assert.equal(invalid, null);
  });

  it('génère et hash une clé API en SHA-256', () => {
    const { rawKey, keyPrefix, keyHash } = generateApiKey();
    assert.ok(rawKey.startsWith('fpdf_live_'));
    assert.ok(keyPrefix.startsWith('fpdf_live_'));
    assert.equal(hashApiKey(rawKey), keyHash);
    assert.notEqual(rawKey, keyHash);
  });

  it('signe et vérifie un jeton temporaire de téléchargement PDF', async () => {
    const dlToken = await signDownloadToken('gen-999', 'user-123', '5m');
    const decoded = await verifyDownloadToken(dlToken);
    assert.ok(decoded);
    assert.equal(decoded.generationId, 'gen-999');
    assert.equal(decoded.userId, 'user-123');
    assert.equal(decoded.purpose, 'pdf-download');
  });
});
