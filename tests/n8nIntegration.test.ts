import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../src/server/app.ts';
import { LocalFallbackRepository, setRepositoryForTest } from '../src/server/db/repository.ts';
import { setUrlFetcherForTest } from '../src/server/utils/urlLoader.ts';

// 1x1 transparent PNG data URI for image test
const SAMPLE_PNG_DATA_URI =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

describe('Compatibilité workflow n8n -> FlowPDF (/api/auth/login + /api/v1/pdfs/generate)', () => {
  let server: http.Server;
  let baseUrl = '';
  let prevAuthRequired: string | undefined;
  let suiteRepo: LocalFallbackRepository;
  let jwtToken = '';
  let apiKey = '';

  before(async () => {
    prevAuthRequired = process.env.AUTH_REQUIRED;
    process.env.AUTH_REQUIRED = 'true';
    suiteRepo = new LocalFallbackRepository(false);
    setRepositoryForTest(suiteRepo);

    const app = createApp();
    server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    const addr = server.address();
    if (!addr || typeof addr === 'string') throw new Error('Port de test introuvable');
    baseUrl = `http://127.0.0.1:${addr.port}`;

    // Provision a test user and obtain a JWT via POST /api/auth/login (FLOWPDF - LOGIN)
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'n8n-bot@flowpdf.test',
        password: 'PasswordRobuste123!',
        fullName: 'Workflow n8n',
      }),
    });
    assert.equal(regRes.status, 201);

    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'n8n-bot@flowpdf.test',
        password: 'PasswordRobuste123!',
      }),
    });
    assert.equal(loginRes.status, 200);
    const loginBody = (await loginRes.json()) as { token: string };
    assert.ok(loginBody.token);
    jwtToken = loginBody.token;

    const keyRes = await fetch(`${baseUrl}/api/keys`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${jwtToken}`,
      },
      body: JSON.stringify({ name: 'Clé n8n exact cURL' }),
    });
    assert.equal(keyRes.status, 201);
    const keyBody = (await keyRes.json()) as { rawKey: string };
    assert.ok(keyBody.rawKey.startsWith('fpdf_live_'));
    apiKey = keyBody.rawKey;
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

  async function assertBinaryPdfResponse(res: Response, expectedFilenamePart: string) {
    assert.equal(res.status, 201);
    assert.equal(res.headers.get('content-type'), 'application/pdf');
    const contentDisposition = res.headers.get('content-disposition') || '';
    assert.ok(
      contentDisposition.includes(expectedFilenamePart) && contentDisposition.includes('.pdf'),
      `Content-Disposition inattendu: ${contentDisposition}`
    );
    const genId = res.headers.get('x-flowpdf-generation-id');
    assert.ok(genId);

    const buf = Buffer.from(await res.arrayBuffer());
    assert.ok(buf.length > 0);
    assert.equal(buf.subarray(0, 5).toString('ascii'), '%PDF-');

    // Clean up stored temp file
    const delRes = await fetch(`${baseUrl}/api/v1/pdfs/${genId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${jwtToken}` },
    });
    assert.equal(delRes.status, 200);
  }

  it('Test 1 : génère un PDF binaire à partir du HTML simple exact (cURL Bearer API Key et JWT)', async () => {
    const simpleHtml = '<h1>Test HTML TO PDF</h1>\n<p>Document généré avec FlowPDF.</p>';

    // Exact reproduction of FlowPDF README / ApiDocsPage cURL using API key Bearer
    const resApiKey = await fetch(`${baseUrl}/api/v1/pdfs/generate`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        html: simpleHtml,
        pageFormat: 'A4',
        output: 'binary',
      }),
    });
    await assertBinaryPdfResponse(resApiKey, 'document-pdf.pdf');

    // Same request using JWT Bearer token from /api/auth/login
    const resJwt = await fetch(`${baseUrl}/api/v1/pdfs/generate`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${jwtToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        html: simpleHtml,
        pageFormat: 'A4',
        output: 'binary',
      }),
    });
    await assertBinaryPdfResponse(resJwt, 'document-pdf.pdf');
  });

  it('Test 2 : génère un PDF binaire à partir d’un HTML de devis réaliste ($json.html_devis)', async () => {
    const htmlDevis = `<!DOCTYPE html>
<html lang="fr">
<head><meta charset="UTF-8" /></head>
<body>
  <div class="header">
    <h1>Devis #DEV-2026-104</h1>
    <p>Client : Atelier Lumière SAS — Émis le 04/12/2026</p>
  </div>
  <table>
    <thead>
      <tr><th>Prestation</th><th>Quantité</th><th>Total HT</th></tr>
    </thead>
    <tbody>
      <tr><td>Intégration workflow n8n</td><td>1</td><td>850,00 EUR</td></tr>
      <tr><td>Génération PDF automatisée</td><td>1</td><td>450,00 EUR</td></tr>
    </tbody>
  </table>
  <p>Total TTC : 1 560,00 EUR</p>
</body>
</html>`;

    const res = await fetch(`${baseUrl}/api/v1/pdfs/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${jwtToken}`,
      },
      body: JSON.stringify({
        html: htmlDevis,
        title: 'devis-dev-2026-104',
        pageFormat: 'A4',
        output: 'binary',
      }),
    });
    await assertBinaryPdfResponse(res, 'devis-dev-2026-104.pdf');
  });

  it('Test 3 : gère les caractères accentués UTF-8', async () => {
    const res = await fetch(`${baseUrl}/api/v1/pdfs/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${jwtToken}`,
      },
      body: JSON.stringify({
        html: '<h1>Récapitulatif à l’attention de François Côté</h1><p>Éléments vérifiés : café, façade, Noël, déjà réglé.</p>',
        title: 'test-accents-utf8',
        pageFormat: 'A4',
        output: 'binary',
      }),
    });
    await assertBinaryPdfResponse(res, 'test-accents-utf8.pdf');
  });

  it('Test 4 : accepte du HTML avec styles CSS intégrés et champ css', async () => {
    const res = await fetch(`${baseUrl}/api/v1/pdfs/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${jwtToken}`,
      },
      body: JSON.stringify({
        html: '<div class="card"><h1>Devis stylé</h1><p>Mise en page CSS avec arrière-plan.</p></div>',
        css: '.card { background-color: #f8fafc; border: 1px solid #cbd5e1; padding: 24px; } h1 { color: #2563eb; }',
        title: 'test-css-n8n',
        pageFormat: 'A4',
        output: 'binary',
      }),
    });
    await assertBinaryPdfResponse(res, 'test-css-n8n.pdf');
  });

  it('Test 5 : accepte une image base64 (data:image/png;base64,...) dans le HTML', async () => {
    const res = await fetch(`${baseUrl}/api/v1/pdfs/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${jwtToken}`,
      },
      body: JSON.stringify({
        html: `<h1>Document avec logo</h1><img src="${SAMPLE_PNG_DATA_URI}" alt="Logo" width="48" height="48" />`,
        title: 'test-image-n8n',
        pageFormat: 'A4',
        output: 'binary',
      }),
    });
    await assertBinaryPdfResponse(res, 'test-image-n8n.pdf');
  });

  it('Test 6 : génère un PDF multi-pages à partir d’un HTML long avec sauts de page', async () => {
    const sections = Array.from({ length: 45 }, (_, idx) => {
      return `<h2>Section ${idx + 1}</h2><p>Ligne détaillée de devis numéro ${idx + 1} avec description complète de la prestation automatisée pour vérifier la pagination multi-pages dans FlowPDF.</p>`;
    }).join('\n');
    const multiPageHtml = `<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8" /></head><body><h1>Devis multi-pages</h1>${sections}</body></html>`;

    const res = await fetch(`${baseUrl}/api/v1/pdfs/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${jwtToken}`,
      },
      body: JSON.stringify({
        html: multiPageHtml,
        title: 'test-multipage-n8n',
        pageFormat: 'A4',
        output: 'binary',
      }),
    });
    assert.equal(res.status, 201);
    assert.equal(res.headers.get('content-type'), 'application/pdf');
    const genId = res.headers.get('x-flowpdf-generation-id');
    assert.ok(genId);

    const buf = Buffer.from(await res.arrayBuffer());
    assert.ok(buf.length > 0);
    assert.equal(buf.subarray(0, 5).toString('ascii'), '%PDF-');

    const detailRes = await fetch(`${baseUrl}/api/v1/pdfs/${genId}`, {
      headers: { Authorization: `Bearer ${jwtToken}` },
    });
    assert.equal(detailRes.status, 200);
    const detailBody = (await detailRes.json()) as { generation: { pageCount: number } };
    assert.ok(detailBody.generation.pageCount >= 2, `Attendu >= 2 pages, reçu ${detailBody.generation.pageCount}`);

    const delRes = await fetch(`${baseUrl}/api/v1/pdfs/${genId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${jwtToken}` },
    });
    assert.equal(delRes.status, 200);
  });

  it('Test 7 : génère un PDF binaire à partir d’une URL publique (URL TO PDF) et bloque les URLs internes (SSRF)', async () => {
    setUrlFetcherForTest(async (targetUrl) => ({
      html: `<html><head><title>Page Exemple</title></head><body><h1>Contenu depuis ${targetUrl}</h1><p>Conversion URL TO PDF réussie.</p></body></html>`,
      finalUrl: targetUrl,
      title: 'Page Exemple',
    }));

    try {
      const urlRes = await fetch(`${baseUrl}/api/v1/pdfs/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          url: 'https://example.com',
          title: 'Document PDF',
          pageFormat: 'A4',
          output: 'binary',
        }),
      });
      assert.equal(urlRes.status, 201);
      assert.equal(urlRes.headers.get('content-type'), 'application/pdf');
      const genId = urlRes.headers.get('x-flowpdf-generation-id');
      assert.ok(genId);

      const pdfBuf = Buffer.from(await urlRes.arrayBuffer());
      assert.ok(pdfBuf.length > 0);
      assert.equal(pdfBuf.subarray(0, 5).toString('ascii'), '%PDF-');

      const detailRes = await fetch(`${baseUrl}/api/v1/pdfs/${genId}`, {
        headers: { Authorization: `Bearer ${apiKey}` },
      });
      assert.equal(detailRes.status, 200);
      const detailBody = (await detailRes.json()) as { generation: { sourceType: string } };
      assert.equal(detailBody.generation.sourceType, 'url');

      const delRes = await fetch(`${baseUrl}/api/v1/pdfs/${genId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${apiKey}` },
      });
      assert.equal(delRes.status, 200);

      for (const blockedUrl of [
        'http://127.0.0.1:3000/',
        'http://169.254.169.254/latest/meta-data/',
        'http://localhost:3000/',
        'ftp://example.com/file.html',
      ]) {
        const ssrfRes = await fetch(`${baseUrl}/api/v1/pdfs/generate`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            url: blockedUrl,
            output: 'binary',
          }),
        });
        assert.equal(ssrfRes.status, 400, `URL bloquée attendue (400) pour ${blockedUrl}`);
      }
    } finally {
      setUrlFetcherForTest(null);
    }
  });

  it('retourne les codes d’erreur attendus : 400 (HTML vide), 401 (JWT absent), 413 (corps > 2 Mo)', async () => {
    // 401: missing Bearer
    const res401 = await fetch(`${baseUrl}/api/v1/pdfs/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ html: '<h1>Sans auth</h1>', output: 'binary' }),
    });
    assert.equal(res401.status, 401);

    // 400: empty html
    const res400 = await fetch(`${baseUrl}/api/v1/pdfs/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${jwtToken}`,
      },
      body: JSON.stringify({ html: '', output: 'binary' }),
    });
    assert.equal(res400.status, 400);

    // 413: body > 2 MB express.json limit
    const hugeHtml = `<p>${'a'.repeat(2_200_000)}</p>`;
    const res413 = await fetch(`${baseUrl}/api/v1/pdfs/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${jwtToken}`,
      },
      body: JSON.stringify({ html: hugeHtml, output: 'binary' }),
    });
    assert.equal(res413.status, 413);
  });
});
