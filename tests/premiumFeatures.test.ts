import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import JSZip from 'jszip';
import { createApp } from '../src/server/app.ts';
import { LocalFallbackRepository, setRepositoryForTest } from '../src/server/db/repository.ts';
import { hashPassword } from '../src/server/utils/crypto.ts';
import { signSessionToken } from '../src/server/utils/jwt.ts';
import { generateBarcodeDataUri, generateQrDataUri } from '../src/server/utils/codeGenerator.ts';
import { renderPdfBuffer } from '../src/server/utils/pdfEngine.ts';
import { deletePdfFile } from '../src/server/utils/storage.ts';
import { prepareDocumentWithAssets } from '../src/server/utils/templateEngine.ts';
import { computeWebhookSignature, dispatchBatchWebhook } from '../src/server/utils/webhookDispatcher.ts';

describe('Fonctionnalités SaaS : QR/Code-barres, Multi-page/Filigrane & Lots/Webhooks', () => {
  const cleanupKeys: string[] = [];

  after(async () => {
    for (const key of cleanupKeys) {
      await deletePdfFile(key);
    }
  });

  it('génère des QR codes et codes-barres PNG Data URI localement sans service externe', async () => {
    const qrUri = await generateQrDataUri('https://flowpdf.example/pay/FAC-2026-01', 110);
    assert.ok(qrUri.startsWith('data:image/png;base64,'));

    const eanUri = await generateBarcodeDataUri('3760123456784', 'ean13', 12);
    assert.ok(eanUri.startsWith('data:image/png;base64,'));

    const code128Uri = await generateBarcodeDataUri('CMD-2026-8842', 'code128', 11);
    assert.ok(code128Uri.startsWith('data:image/png;base64,'));
  });

  it('résout les balises {{qr}} et {{barcode}} (littéraux, variables et #each), pagination et filigrane', async () => {
    const prepared = await prepareDocumentWithAssets({
      html: [
        '<h1>Facture {{invoice.number}}</h1>',
        '<div class="avoid-break">{{qr invoice.payUrl size=96}}</div>',
        '<div class="page-break"></div>',
        '<ul>{{#each items}}<li>{{this.sku}} {{barcode this.sku format="code128" height=36}}</li>{{/each}}</ul>',
      ].join(''),
      headerHtml: '<div>En-tête</div>',
      footerHtml: '',
      data: {
        invoice: {
          number: 'FAC-100',
          payUrl: 'https://facture.exemple/FAC-100',
        },
        items: [{ sku: 'SKU-ALPHA-01' }, { sku: 'SKU-BETA-02' }],
      },
      watermark: { text: 'CONFIDENTIEL', color: '#0F766E', opacity: 0.14, fontSize: 60 },
      showPageNumbers: true,
      title: 'Facture Test',
    });

    assert.equal(prepared.bodyHtml.match(/data:image\/png;base64,/g)?.length, 3);
    assert.ok(prepared.fullDocumentHtml.includes('flowpdf-watermark'));
    assert.ok(prepared.fullDocumentHtml.includes('CONFIDENTIEL'));
    assert.ok(prepared.fullDocumentHtml.includes('page-break-before: always'));
    assert.ok(prepared.footerHtml.includes('<span class="pageNumber"></span>'));
    assert.ok(prepared.footerHtml.includes('<span class="totalPages"></span>'));

    const rendered = await renderPdfBuffer({
      ...prepared,
      title: 'Facture Test',
      pageFormat: 'A4',
      orientation: 'portrait',
      margins: { top: '18mm', right: '15mm', bottom: '18mm', left: '15mm' },
    });

    assert.equal(rendered.buffer.subarray(0, 5).toString('ascii'), '%PDF-');
    assert.ok(rendered.buffer.length > 900);
  });

  it('calcule une signature HMAC-SHA256 cohérente et bloque les URL webhook privées (SSRF)', async () => {
    const sig = computeWebhookSignature('{"event":"batch.completed"}', 'whsec_test_secret');
    assert.ok(sig.startsWith('sha256='));
    assert.equal(sig.length, 'sha256='.length + 64);

    const blockedResult = await dispatchBatchWebhook({
      webhookUrl: 'http://127.0.0.1:9999/internal-hook',
      webhookSecret: 'whsec_test_secret',
      event: 'batch.completed',
      payload: { event: 'batch.completed' },
      maxAttempts: 1,
    });

    assert.equal(blockedResult.delivered, false);
    assert.ok(
      blockedResult.errorMessage?.includes('bloquée') ||
        blockedResult.errorMessage?.includes('interdite') ||
        blockedResult.errorMessage?.includes('SSRF')
    );
  });

  it('crée un lot PDF synchrone via API, produit une archive ZIP valide et rejette une webhookUrl privée', async () => {
    const repo = new LocalFallbackRepository(false);
    setRepositoryForTest(repo);

    const user = await repo.createUser({
      email: 'batch-tester@flowpdf.test',
      passwordHash: await hashPassword('MotDePasseSolide123!'),
      fullName: 'Batch Tester',
      company: 'Studio Batch',
      roleName: 'user',
      monthlyQuota: 100,
    });
    const token = await signSessionToken({
      sub: user.id,
      email: user.email,
      role: user.roleName,
    });

    const app = createApp();
    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = (server.address() as { port: number }).port;
    const baseUrl = `http://127.0.0.1:${port}`;

    try {
      // 1. SSRF rejection on webhookUrl
      const ssrfRes = await fetch(`${baseUrl}/api/v1/batches`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: 'Lot SSRF',
          html: '<h1>{{nom}}</h1>',
          webhookUrl: 'http://169.254.169.254/latest/meta-data',
          items: [{ title: 'Doc 1', data: { nom: 'Test' } }],
        }),
      });
      assert.equal(ssrfRes.status, 400);

      // 2. Valid sync batch generation + ZIP archive download
      const createRes = await fetch(`${baseUrl}/api/v1/batches`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: 'Lot Factures Q4',
          html: '<h1>Facture {{code}}</h1><p>Client : {{client}}</p>{{qr code size=80}}',
          watermark: 'COPIE CONFORME',
          showPageNumbers: true,
          sync: true,
          items: [
            { title: 'Facture Alpha', data: { code: 'FAC-001', client: 'Alpha SAS' } },
            { title: 'Facture Beta', data: { code: 'FAC-002', client: 'Beta SARL' } },
          ],
        }),
      });

      assert.equal(createRes.status, 201);
      const createJson = (await createRes.json()) as {
        batch: {
          id: string;
          status: string;
          completedItems: number;
          failedItems: number;
          zipAvailable: boolean;
          zipDownloadUrl: string;
        };
      };

      assert.equal(createJson.batch.status, 'completed');
      assert.equal(createJson.batch.completedItems, 2);
      assert.equal(createJson.batch.failedItems, 0);
      assert.equal(createJson.batch.zipAvailable, true);

      const storedBatch = await repo.findBatchJobById(createJson.batch.id);
      if (storedBatch?.zipStorageKey) cleanupKeys.push(storedBatch.zipStorageKey);
      const gens = await repo.listGenerationsByUser(user.id, 10);
      for (const g of gens) {
        if (g.storageKey) cleanupKeys.push(g.storageKey);
      }

      // Download and inspect the ZIP archive
      const zipRes = await fetch(`${baseUrl}${createJson.batch.zipDownloadUrl}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      assert.equal(zipRes.status, 200);
      assert.equal(zipRes.headers.get('content-type'), 'application/zip');

      const zipBuf = Buffer.from(await zipRes.arrayBuffer());
      const archive = await JSZip.loadAsync(zipBuf);
      const fileNames = Object.keys(archive.files);
      assert.equal(fileNames.length, 2);
      assert.ok(fileNames.includes('facture-alpha.pdf'));
      assert.ok(fileNames.includes('facture-beta.pdf'));

      const firstPdf = await archive.file('facture-alpha.pdf')!.async('nodebuffer');
      assert.equal(firstPdf.subarray(0, 5).toString('ascii'), '%PDF-');
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
