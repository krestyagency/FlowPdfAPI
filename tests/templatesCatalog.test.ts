import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../src/server/app.ts';
import { LocalFallbackRepository, setRepositoryForTest } from '../src/server/db/repository.ts';
import { STARTER_TEMPLATES } from '../src/server/db/seedDefaults.ts';
import { validateAndPrepareDocument } from '../src/server/utils/templateEngine.ts';

describe('Bibliothèque de modèles PDF prêts à l’emploi', () => {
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

  it('prépare tous les modèles STARTER_TEMPLATES sans balises résiduelles ni URL bloquée', () => {
    assert.equal(STARTER_TEMPLATES.length, 20);
    const countsByCategory = new Map<string, number>();
    for (const tpl of STARTER_TEMPLATES) {
      countsByCategory.set(tpl.category, (countsByCategory.get(tpl.category) ?? 0) + 1);
      const prepared = validateAndPrepareDocument({
        html: tpl.htmlContent,
        css: tpl.cssContent,
        headerHtml: tpl.headerHtml,
        footerHtml: tpl.footerHtml,
        data: tpl.sampleJson,
      });
      assert.ok(prepared.bodyHtml.length > 100, `${tpl.slug} bodyHtml trop court`);
      assert.equal(
        /\{\{[^}]+\}\}/.test(prepared.bodyHtml),
        false,
        `Balise non interpolée dans ${tpl.slug}`
      );
      assert.equal(
        /\{\{[^}]+\}\}/.test(prepared.headerHtml),
        false,
        `Balise non interpolée dans header de ${tpl.slug}`
      );
      assert.equal(
        /\{\{[^}]+\}\}/.test(prepared.footerHtml),
        false,
        `Balise non interpolée dans footer de ${tpl.slug}`
      );
    }
    assert.equal(countsByCategory.get('CV'), 5);
    assert.equal(countsByCategory.size, 4);
    for (const count of countsByCategory.values()) {
      assert.equal(count, 5);
    }
  });

  it('liste, importe et génère des PDF valides depuis les modèles prêts à l’emploi', async () => {
    const unauth = await fetch(`${baseUrl}/api/templates/catalog`);
    assert.equal(unauth.status, 401);

    const reg = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'catalog-user@flowpdf.test',
        password: 'PasswordRobuste123!',
        fullName: 'Utilisateur Modèles',
      }),
    });
    assert.equal(reg.status, 201);
    const { token } = (await reg.json()) as { token: string };

    const catalogRes = await fetch(`${baseUrl}/api/templates/catalog`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(catalogRes.status, 200);
    const catalogJson = (await catalogRes.json()) as { catalog: Array<{ slug: string }> };
    assert.equal(catalogJson.catalog.length, 20);

    const missingImport = await fetch(`${baseUrl}/api/templates/catalog/inconnu-xyz/import`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(missingImport.status, 404);

    for (const seed of STARTER_TEMPLATES) {
      const importRes = await fetch(
        `${baseUrl}/api/templates/catalog/${encodeURIComponent(seed.slug)}/import`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      assert.equal(importRes.status, 201);
      const { template } = (await importRes.json()) as { template: { id: string } };

      const pdfRes = await fetch(`${baseUrl}/api/v1/pdfs/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          templateId: template.id,
          data: seed.sampleJson,
          output: 'binary',
        }),
      });
      assert.equal(pdfRes.status, 201, `Échec génération PDF pour ${seed.slug}`);
      const bytes = Buffer.from(await pdfRes.arrayBuffer());
      assert.equal(bytes.subarray(0, 5).toString('ascii'), '%PDF-');
    }
  });
});
