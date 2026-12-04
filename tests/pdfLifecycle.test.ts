import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../src/server/app.ts';
import { LocalFallbackRepository, setRepositoryForTest } from '../src/server/db/repository.ts';
import { deletePdfFile } from '../src/server/utils/storage.ts';

describe('Cycle de vie PDF (aperçu inline, détail, renommage, pagination, échecs et quota)', () => {
  let server: http.Server;
  let baseUrl = '';
  let repo: LocalFallbackRepository;
  let ownerToken = '';
  let ownerId = '';
  let otherToken = '';
  let prevAuthRequired: string | undefined;
  const createdStorageKeys: string[] = [];

  before(async () => {
    prevAuthRequired = process.env.AUTH_REQUIRED;
    process.env.AUTH_REQUIRED = 'true';
    repo = new LocalFallbackRepository(false);
    setRepositoryForTest(repo);

    const app = createApp();
    server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    const addr = server.address();
    if (!addr || typeof addr === 'string') throw new Error('Port de test introuvable');
    baseUrl = `http://127.0.0.1:${addr.port}`;

    const reg1 = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'lifecycle-owner@flowpdf.test',
        password: 'PasswordRobuste123!',
        fullName: 'Propriétaire Test',
      }),
    });
    const body1 = (await reg1.json()) as { token: string; user: { id: string } };
    ownerToken = body1.token;
    ownerId = body1.user.id;

    const reg2 = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'lifecycle-other@flowpdf.test',
        password: 'PasswordRobuste123!',
        fullName: 'Autre Utilisateur',
      }),
    });
    const body2 = (await reg2.json()) as { token: string };
    otherToken = body2.token;
  });

  after(async () => {
    for (const key of createdStorageKeys) {
      await deletePdfFile(key);
    }
    if (prevAuthRequired === undefined) delete process.env.AUTH_REQUIRED;
    else process.env.AUTH_REQUIRED = prevAuthRequired;
    setRepositoryForTest(null);
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('génère, affiche les détails, prévisualise en inline et renomme un PDF en isolant les comptes', async () => {
    const genRes = await fetch(`${baseUrl}/api/v1/pdfs/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify({
        html: '<h1>Facture #101</h1><p>Client : {{client}}</p>',
        data: { client: 'Studio Horizon' },
        title: 'Facture Initiale',
        pageFormat: 'Letter',
        orientation: 'landscape',
      }),
    });
    assert.equal(genRes.status, 201);
    const genBody = (await genRes.json()) as {
      generation: { id: string; title: string; fileName: string; pageFormat: string; orientation: string };
      previewUrl: string;
    };
    const genId = genBody.generation.id;
    assert.equal(genBody.generation.title, 'Facture Initiale');
    assert.equal(genBody.generation.fileName, 'facture-initiale.pdf');
    assert.equal(genBody.generation.pageFormat, 'Letter');
    assert.equal(genBody.generation.orientation, 'landscape');
    assert.equal(genBody.previewUrl, `/api/v1/pdfs/${genId}/preview`);

    const stored = await repo.findGenerationById(genId);
    if (stored?.storageKey) createdStorageKeys.push(stored.storageKey);

    // Detail endpoint includes inputData
    const detailRes = await fetch(`${baseUrl}/api/v1/pdfs/${genId}`, {
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    assert.equal(detailRes.status, 200);
    const detailBody = (await detailRes.json()) as {
      generation: { inputData: Record<string, unknown>; isExpired: boolean };
    };
    assert.equal(detailBody.generation.inputData.client, 'Studio Horizon');
    assert.equal(detailBody.generation.isExpired, false);

    // Inline preview endpoint returns application/pdf + inline disposition
    const previewRes = await fetch(`${baseUrl}/api/v1/pdfs/${genId}/preview`, {
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    assert.equal(previewRes.status, 200);
    assert.equal(previewRes.headers.get('content-type'), 'application/pdf');
    assert.equal(
      previewRes.headers.get('content-disposition'),
      'inline; filename="facture-initiale.pdf"'
    );
    const buf = Buffer.from(await previewRes.arrayBuffer());
    assert.equal(buf.subarray(0, 5).toString('ascii'), '%PDF-');

    // Rename validation (blank rejected)
    const badRename = await fetch(`${baseUrl}/api/v1/pdfs/${genId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify({ title: '   ' }),
    });
    assert.equal(badRename.status, 400);

    // Cross-user access blocked
    const otherRename = await fetch(`${baseUrl}/api/v1/pdfs/${genId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${otherToken}`,
      },
      body: JSON.stringify({ title: 'Piratage' }),
    });
    assert.equal(otherRename.status, 404);

    // Valid rename updates title and fileName
    const renameRes = await fetch(`${baseUrl}/api/v1/pdfs/${genId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify({ title: 'Facture Définitive Avril' }),
    });
    assert.equal(renameRes.status, 200);
    const renameBody = (await renameRes.json()) as {
      generation: { title: string; fileName: string };
    };
    assert.equal(renameBody.generation.title, 'Facture Définitive Avril');
    assert.equal(renameBody.generation.fileName, 'facture-definitive-avril.pdf');

    const previewRenamed = await fetch(`${baseUrl}/api/v1/pdfs/${genId}/preview`, {
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    assert.equal(
      previewRenamed.headers.get('content-disposition'),
      'inline; filename="facture-definitive-avril.pdf"'
    );
  });

  it('historise les échecs de génération sans consommer le quota mensuel et applique les filtres/pagination', async () => {
    const quotaBefore = await repo.countMonthlyGenerations(ownerId);

    const { env } = await import('../src/server/config/env.ts');
    const prevEngine = env.pdfEngine;
    const prevExec = env.puppeteerExecutablePath;
    env.pdfEngine = 'puppeteer';
    env.puppeteerExecutablePath = '/chemin/inexistant/chromium';

    const origConsoleError = console.error;
    console.error = () => {};
    try {
      const failRes = await fetch(`${baseUrl}/api/v1/pdfs/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ownerToken}`,
        },
        body: JSON.stringify({
          html: '<h1>Échec attendu</h1>',
          title: 'Rapport Échoué',
        }),
      });
      assert.equal(failRes.status, 500);
    } finally {
      console.error = origConsoleError;
      env.pdfEngine = prevEngine;
      env.puppeteerExecutablePath = prevExec;
    }

    // Monthly quota must NOT count failed generations
    const quotaAfter = await repo.countMonthlyGenerations(ownerId);
    assert.equal(quotaAfter, quotaBefore);

    // Generate one more valid PDF for pagination testing
    const extraRes = await fetch(`${baseUrl}/api/v1/pdfs/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify({
        html: '<h1>Devis Complémentaire</h1>',
        title: 'Devis Horizon',
      }),
    });
    assert.equal(extraRes.status, 201);
    const extraBody = (await extraRes.json()) as { generation: { id: string } };
    const extraStored = await repo.findGenerationById(extraBody.generation.id);
    if (extraStored?.storageKey) createdStorageKeys.push(extraStored.storageKey);

    // Filter failed generations
    const failedListRes = await fetch(`${baseUrl}/api/v1/pdfs?status=failed`, {
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    assert.equal(failedListRes.status, 200);
    const failedList = (await failedListRes.json()) as {
      generations: Array<{ id: string; status: string; title: string; errorMessage: string | null }>;
      pagination: { total: number };
    };
    assert.equal(failedList.pagination.total, 1);
    assert.equal(failedList.generations[0].status, 'failed');
    assert.equal(failedList.generations[0].title, 'Rapport Échoué');
    assert.ok(failedList.generations[0].errorMessage?.includes('Chromium'));

    // Preview of a failed generation returns 409
    const failedPreviewRes = await fetch(
      `${baseUrl}/api/v1/pdfs/${failedList.generations[0].id}/preview`,
      { headers: { Authorization: `Bearer ${ownerToken}` } }
    );
    assert.equal(failedPreviewRes.status, 409);

    // Search + pagination
    const page1Res = await fetch(`${baseUrl}/api/v1/pdfs?limit=1&page=1`, {
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    const page1 = (await page1Res.json()) as {
      generations: Array<{ id: string }>;
      pagination: { page: number; limit: number; total: number; totalPages: number };
    };
    assert.equal(page1.generations.length, 1);
    assert.equal(page1.pagination.total, 3);
    assert.equal(page1.pagination.totalPages, 3);

    const searchRes = await fetch(`${baseUrl}/api/v1/pdfs?q=Devis`, {
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    const searchBody = (await searchRes.json()) as {
      generations: Array<{ title: string }>;
      pagination: { total: number };
    };
    assert.equal(searchBody.pagination.total, 1);
    assert.equal(searchBody.generations[0].title, 'Devis Horizon');
  });
});
