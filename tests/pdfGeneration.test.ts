import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { LocalFallbackRepository, setRepositoryForTest } from '../src/server/db/repository.ts';
import { renderPdfBuffer } from '../src/server/utils/pdfEngine.ts';
import {
  deletePdfFile,
  purgeExpiredPdfs,
  readPdfBuffer,
  savePdfBuffer,
} from '../src/server/utils/storage.ts';
import { validateAndPrepareDocument } from '../src/server/utils/templateEngine.ts';

describe('Génération PDF et cycle de vie du stockage temporaire', () => {
  const createdKeys: string[] = [];

  after(async () => {
    for (const key of createdKeys) {
      await deletePdfFile(key);
    }
  });

  it('génère un fichier binaire PDF valide à partir de HTML et JSON', async () => {
    const prepared = validateAndPrepareDocument({
      html: '<h1>{{titre}}</h1><p>Client : {{client}}</p><table><tr><th>Poste</th><th>Montant</th></tr>{{#each lignes}}<tr><td>{{this.nom}}</td><td>{{this.prix}}</td></tr>{{/each}}</table>',
      css: 'body { font-family: Arial, sans-serif; }',
      headerHtml: '<div>En-tête FlowPDF</div>',
      footerHtml: '<div>Pied de page</div>',
      data: {
        titre: 'Devis Commercial',
        client: 'Atelier Test',
        lignes: [
          { nom: 'Hébergement', prix: '120 €' },
          { nom: 'Support', prix: '250 €' },
        ],
      },
    });

    const result = await renderPdfBuffer({
      ...prepared,
      title: 'Devis Commercial',
      pageFormat: 'A4',
      orientation: 'portrait',
      margins: { top: '18mm', right: '15mm', bottom: '18mm', left: '15mm' },
    });

    assert.ok(Buffer.isBuffer(result.buffer));
    assert.ok(result.buffer.length > 500);
    assert.equal(result.buffer.subarray(0, 5).toString('ascii'), '%PDF-');
    assert.ok(result.pageCount >= 1);
  });

  it('sauvegarde et purge les fichiers PDF expirés du stockage temporaire', async () => {
    const repo = new LocalFallbackRepository(false);
    setRepositoryForTest(repo);

    const user = await repo.createUser({
      email: 'cleanup@flowpdf.test',
      passwordHash: 'hash',
      fullName: 'Test Cleanup',
      roleName: 'user',
      monthlyQuota: 100,
    });

    const { storageKey, fullPath } = await savePdfBuffer(Buffer.from('%PDF-1.4\n%test\n'));
    createdKeys.push(storageKey);

    const readBack = await readPdfBuffer(storageKey);
    assert.ok(readBack.toString('ascii').startsWith('%PDF-1.4'));

    await repo.createGeneration({
      userId: user.id,
      templateId: null,
      sourceType: 'html',
      title: 'PDF expiré',
      inputData: {},
      status: 'completed',
      fileName: 'expire.pdf',
      storageKey,
      fileSizeBytes: readBack.length,
      pageCount: 1,
      engine: 'pdfkit',
      durationMs: 12,
      expiresAt: new Date(Date.now() - 60_000), // Already expired
    });

    const purgedCount = await purgeExpiredPdfs();
    assert.equal(purgedCount, 1);

    await assert.rejects(fs.stat(fullPath));
  });

  it('lève PdfRenderError sans fallback silencieux si PDF_ENGINE=puppeteer sans binaire Chromium', async () => {
    const { env } = await import('../src/server/config/env.ts');
    const { PdfRenderError } = await import('../src/server/utils/pdfEngine.ts');
    const prevEngine = env.pdfEngine;
    const prevExec = env.puppeteerExecutablePath;
    env.pdfEngine = 'puppeteer';
    env.puppeteerExecutablePath = '/chemin/inexistant/chromium';

    try {
      const prepared = validateAndPrepareDocument({
        html: '<h1>Test PDF</h1>',
        skipInterpolation: true,
      });
      await assert.rejects(
        () =>
          renderPdfBuffer({
            ...prepared,
            title: 'Test PDF',
            pageFormat: 'A4',
            orientation: 'portrait',
            margins: { top: '18mm', right: '15mm', bottom: '18mm', left: '15mm' },
          }),
        (err: unknown) => err instanceof PdfRenderError && err.stage === 'chromium_detect'
      );
    } finally {
      env.pdfEngine = prevEngine;
      env.puppeteerExecutablePath = prevExec;
    }
  });

  it('ignore un wrapper Snap (/usr/bin/chromium-browser) lors de la détection Chromium', async () => {
    const os = await import('node:os');
    const path = await import('node:path');
    const { env } = await import('../src/server/config/env.ts');
    const { detectChromiumPath, isSnapWrapper } = await import('../src/server/utils/pdfEngine.ts');

    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'flowpdf-snap-test-'));
    const fakeSnapWrapper = path.join(tmpDir, 'chromium-browser');
    const fakeRealChromium = path.join(tmpDir, 'chromium');

    await fs.writeFile(
      fakeSnapWrapper,
      '#!/bin/sh\necho "Command requires the chromium snap to be installed"\nexec /snap/bin/chromium "$@"\n',
      { mode: 0o755 }
    );
    // Simulate a non-Snap binary (> 8 KB ELF-like payload)
    await fs.writeFile(fakeRealChromium, Buffer.concat([Buffer.from('\x7fELF'), Buffer.alloc(9000)]), {
      mode: 0o755,
    });

    const prevExec = env.puppeteerExecutablePath;
    const prevEnvExec = process.env.PUPPETEER_EXECUTABLE_PATH;
    const prevPath = process.env.PATH;

    try {
      assert.equal(isSnapWrapper(fakeSnapWrapper), true);
      assert.equal(isSnapWrapper(fakeRealChromium), false);

      env.puppeteerExecutablePath = fakeSnapWrapper;
      process.env.PUPPETEER_EXECUTABLE_PATH = fakeSnapWrapper;
      process.env.PATH = tmpDir;

      const detected = detectChromiumPath();
      assert.notEqual(detected, fakeSnapWrapper);
      if (detected) {
        assert.equal(isSnapWrapper(detected), false);
      }
    } finally {
      env.puppeteerExecutablePath = prevExec;
      if (prevEnvExec === undefined) delete process.env.PUPPETEER_EXECUTABLE_PATH;
      else process.env.PUPPETEER_EXECUTABLE_PATH = prevEnvExec;
      process.env.PATH = prevPath;
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  });
});
