import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createApp } from '../src/server/app.ts';
import { LocalFallbackRepository, setRepositoryForTest } from '../src/server/db/repository.ts';

describe('Intégration API FlowPDF (utilisateurs, modèles, génération PDF, sécurité)', () => {
  let server: http.Server;
  let baseUrl = '';
  let userToken = '';
  let apiKey = '';
  let templateId = '';
  let generatedId = '';

  let prevAuthRequired: string | undefined;
  let suiteRepo: LocalFallbackRepository;

  before(async () => {
    prevAuthRequired = process.env.AUTH_REQUIRED;
    process.env.AUTH_REQUIRED = 'true';
    suiteRepo = new LocalFallbackRepository(false);
    setRepositoryForTest(suiteRepo);
    const app = createApp();
    server = http.createServer(app);
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => resolve());
    });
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

  it('répond 200 sur /health et /api/v1/health', async () => {
    const res = await fetch(`${baseUrl}/health`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as { status: string; service: string };
    assert.equal(body.status, 'ok');
    assert.equal(body.service, 'flowpdf');
  });

  it('crée un premier utilisateur (admin), attribue user au suivant, désactive demo-session et génère une clé API', async () => {
    const initialSetupRes = await fetch(`${baseUrl}/api/auth/setup-status`);
    assert.equal(initialSetupRes.status, 200);
    const initialSetup = (await initialSetupRes.json()) as {
      hasUsers: boolean;
      previewOpenAccess?: boolean;
    };
    assert.equal(initialSetup.hasUsers, false);
    assert.equal(initialSetup.previewOpenAccess, undefined);

    const demoRes = await fetch(`${baseUrl}/api/auth/demo-session`, { method: 'POST' });
    assert.equal(demoRes.status, 404);

    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'admin@flowpdf.test',
        password: 'PasswordRobuste123!',
        fullName: 'Admin FlowPDF',
        company: 'FlowPDF SAS',
      }),
    });
    assert.equal(regRes.status, 201);
    const regBody = (await regRes.json()) as {
      user: { role: string; email: string };
      token: string;
    };
    assert.equal(regBody.user.role, 'admin');
    assert.ok(regBody.token);
    userToken = regBody.token;

    const afterSetupRes = await fetch(`${baseUrl}/api/auth/setup-status`);
    assert.equal(afterSetupRes.status, 200);
    const afterSetup = (await afterSetupRes.json()) as { hasUsers: boolean };
    assert.equal(afterSetup.hasUsers, true);

    // Second registered user must receive standard 'user' role
    const secondRegRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'membre@flowpdf.test',
        password: 'PasswordRobuste123!',
        fullName: 'Membre Standard',
      }),
    });
    assert.equal(secondRegRes.status, 201);
    const secondRegBody = (await secondRegRes.json()) as {
      user: { role: string; mustChangePassword?: boolean };
    };
    assert.equal(secondRegBody.user.role, 'user');
    assert.equal(secondRegBody.user.mustChangePassword, false);

    // Login check
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'admin@flowpdf.test',
        password: 'PasswordRobuste123!',
      }),
    });
    assert.equal(loginRes.status, 200);
    const loginBody = (await loginRes.json()) as { user: { mustChangePassword: boolean } };
    assert.equal(loginBody.user.mustChangePassword, false);

    // Create API Key
    const keyRes = await fetch(`${baseUrl}/api/keys`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userToken}`,
      },
      body: JSON.stringify({ name: 'Clé intégration' }),
    });
    assert.equal(keyRes.status, 201);
    const keyBody = (await keyRes.json()) as { rawKey: string };
    assert.ok(keyBody.rawKey.startsWith('fpdf_live_'));
    apiKey = keyBody.rawKey;
  });

  it('génère un PDF JSON à partir de HTML brut minimal via Authorization: Bearer fpdf_live_...', async () => {
    const genRes = await fetch(`${baseUrl}/api/v1/pdfs/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        html: '<html><body><h1>Mon document {{brut_n8n}}</h1></body></html>',
      }),
    });
    assert.equal(genRes.status, 201);
    assert.ok(genRes.headers.get('x-ratelimit-limit'));

    const genBody = (await genRes.json()) as {
      generation: { id: string; title: string; sourceType: string };
      downloadUrl: string;
      temporaryShareUrl: string;
    };
    assert.equal(genBody.generation.title, 'Document PDF');
    assert.equal(genBody.generation.sourceType, 'html');
    assert.ok(genBody.downloadUrl);
    assert.ok(genBody.temporaryShareUrl);

    const shareRes = await fetch(`${baseUrl}${genBody.temporaryShareUrl}`);
    assert.equal(shareRes.status, 200);
    assert.equal(shareRes.headers.get('content-type'), 'application/pdf');
    const pdfBuf = Buffer.from(await shareRes.arrayBuffer());
    assert.equal(pdfBuf.subarray(0, 5).toString('ascii'), '%PDF-');

    const delRes = await fetch(`${baseUrl}/api/v1/pdfs/${genBody.generation.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    assert.equal(delRes.status, 200);
  });

  it('génère un PDF binaire direct (application/pdf) avec options css/pageFormat/title via Bearer', async () => {
    const binRes = await fetch(`${baseUrl}/api/v1/pdfs/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        html: '<h1>Document généré</h1><p>Flux automatisé n8n</p>',
        css: 'body { font-family: Arial; }',
        pageFormat: 'A4',
        title: 'Export n8n',
        output: 'binary',
      }),
    });
    assert.equal(binRes.status, 201);
    assert.equal(binRes.headers.get('content-type'), 'application/pdf');
    assert.ok(binRes.headers.get('content-disposition')?.includes('export-n8n.pdf'));
    const generationId = binRes.headers.get('x-flowpdf-generation-id');
    assert.ok(generationId);

    const pdfBuf = Buffer.from(await binRes.arrayBuffer());
    assert.equal(pdfBuf.subarray(0, 5).toString('ascii'), '%PDF-');

    const delRes = await fetch(`${baseUrl}/api/v1/pdfs/${generationId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    assert.equal(delRes.status, 200);
  });

  it('conserve la compatibilité avec les modèles enregistrés et x-api-key', async () => {
    const tplRes = await fetch(`${baseUrl}/api/v1/templates`, {
      headers: { 'x-api-key': apiKey },
    });
    assert.equal(tplRes.status, 200);
    const tplBody = (await tplRes.json()) as { templates: Array<{ id: string }> };
    assert.ok(tplBody.templates.length >= 1);
    templateId = tplBody.templates[0].id;

    const genRes = await fetch(`${baseUrl}/api/v1/pdfs/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
      },
      body: JSON.stringify({
        templateId,
        title: 'Facture Test Intégration',
        output: 'json',
        data: {
          company: { name: 'Entreprise Test' },
          client: { name: 'Client Test' },
          invoice: { number: 'FAC-TEST-01' },
        },
      }),
    });
    assert.equal(genRes.status, 201);
    const genBody = (await genRes.json()) as {
      generation: { id: string };
      temporaryShareUrl: string;
    };
    generatedId = genBody.generation.id;

    const delRes = await fetch(`${baseUrl}/api/v1/pdfs/${generatedId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    assert.equal(delRes.status, 200);
  });

  it('refuse l’accès non authentifié, les requêtes sans html valide et le SSRF', async () => {
    const unauth = await fetch(`${baseUrl}/api/v1/pdfs`);
    assert.equal(unauth.status, 401);

    const emptyBodyRes = await fetch(`${baseUrl}/api/v1/pdfs/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({}),
    });
    assert.equal(emptyBodyRes.status, 400);

    const blankHtmlRes = await fetch(`${baseUrl}/api/v1/pdfs/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ html: '   ' }),
    });
    assert.equal(blankHtmlRes.status, 400);

    const ssrfRes = await fetch(`${baseUrl}/api/v1/pdfs/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        html: '<img src="http://169.254.169.254/latest/meta-data/" />',
      }),
    });
    assert.equal(ssrfRes.status, 400);
  });

  it('retourne 404 JSON sur /api/* inconnu et sert la SPA sur /register, /login et /', async () => {
    const unknownApi = await fetch(`${baseUrl}/api/route-inexistante`);
    assert.equal(unknownApi.status, 404);
    const unknownJson = (await unknownApi.json()) as { code: string };
    assert.equal(unknownJson.code, 'NOT_FOUND');

    const distIndex = path.resolve(process.cwd(), 'dist', 'index.html');
    if (fs.existsSync(distIndex)) {
      const spaApp = createApp({ serveSpa: true });
      const spaServer = http.createServer(spaApp);
      await new Promise<void>((resolve) => spaServer.listen(0, '127.0.0.1', () => resolve()));
      try {
        const addr = spaServer.address();
        if (!addr || typeof addr === 'string') throw new Error('Port SPA introuvable');
        const spaUrl = `http://127.0.0.1:${addr.port}`;

        for (const route of ['/', '/login', '/register']) {
          const res = await fetch(`${spaUrl}${route}`);
          assert.equal(res.status, 200, `Route ${route} doit retourner 200`);
          assert.ok(res.headers.get('content-type')?.includes('text/html'));
          const html = await res.text();
          assert.ok(html.includes('<div id="root">'));
          if (route === '/') {
            assert.ok(html.includes('<h1'));
          }
        }

        const healthRes = await fetch(`${spaUrl}/health`);
        assert.equal(healthRes.status, 200);
        const apiHealthRes = await fetch(`${spaUrl}/api/v1/health`);
        assert.equal(apiHealthRes.status, 200);
      } finally {
        await new Promise<void>((resolve) => spaServer.close(() => resolve()));
      }
    }
  });

  it('permet l’accès direct au tableau de bord quand AUTH_REQUIRED=false tout en validant les clés API explicites', async () => {
    const saved = process.env.AUTH_REQUIRED;
    process.env.AUTH_REQUIRED = 'false';
    const openRepo = new LocalFallbackRepository(false);
    setRepositoryForTest(openRepo);
    const openApp = createApp();
    const openServer = http.createServer(openApp);
    await new Promise<void>((resolve) => openServer.listen(0, '127.0.0.1', () => resolve()));

    try {
      const addr = openServer.address();
      if (!addr || typeof addr === 'string') throw new Error('Port open-access introuvable');
      const openUrl = `http://127.0.0.1:${addr.port}`;

      const setupRes = await fetch(`${openUrl}/api/auth/setup-status`);
      assert.equal(setupRes.status, 200);
      const setupJson = (await setupRes.json()) as { authRequired: boolean };
      assert.equal(setupJson.authRequired, false);

      const meRes = await fetch(`${openUrl}/api/auth/me`);
      assert.equal(meRes.status, 200);
      const meJson = (await meRes.json()) as {
        user: { role: string; mustChangePassword: boolean };
        token: string;
        authRequired: boolean;
      };
      assert.equal(meJson.authRequired, false);
      assert.equal(meJson.user.role, 'admin');
      assert.equal(meJson.user.mustChangePassword, false);
      assert.ok(meJson.token);

      const tplRes = await fetch(`${openUrl}/api/templates`);
      assert.equal(tplRes.status, 200);
      const tplJson = (await tplRes.json()) as { templates: Array<{ id: string }> };
      assert.ok(tplJson.templates.length >= 1);

      const badKeyRes = await fetch(`${openUrl}/api/v1/pdfs/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer fpdf_live_invalide',
        },
        body: JSON.stringify({ html: '<h1>Test</h1>' }),
      });
      assert.equal(badKeyRes.status, 401);
    } finally {
      if (saved === undefined) {
        delete process.env.AUTH_REQUIRED;
      } else {
        process.env.AUTH_REQUIRED = saved;
      }
      setRepositoryForTest(suiteRepo);
      await new Promise<void>((resolve) => openServer.close(() => resolve()));
    }
  });

  it('génère un PDF binaire minimal {"html":"<h1>Test PDF</h1>","output":"binary"} et diagnostique le pipeline', async () => {
    const minRes = await fetch(`${baseUrl}/api/v1/pdfs/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        html: '<h1>Test PDF</h1>',
        output: 'binary',
      }),
    });
    assert.equal(minRes.status, 201);
    assert.equal(minRes.headers.get('content-type'), 'application/pdf');
    assert.ok(minRes.headers.get('content-disposition')?.includes('.pdf'));
    const genId = minRes.headers.get('x-flowpdf-generation-id');
    assert.ok(genId);

    const pdfBuf = Buffer.from(await minRes.arrayBuffer());
    assert.equal(pdfBuf.subarray(0, 5).toString('ascii'), '%PDF-');

    const delRes = await fetch(`${baseUrl}/api/v1/pdfs/${genId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    assert.equal(delRes.status, 200);

    // Diagnostic endpoint test
    const diagRes = await fetch(`${baseUrl}/api/v1/pdfs/diagnose`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        html: '<h1>Test PDF</h1>',
        output: 'binary',
      }),
    });
    assert.equal(diagRes.status, 200);
    const diagBody = (await diagRes.json()) as {
      ok: boolean;
      stages: Record<string, string>;
      byteLength: number;
    };
    assert.equal(diagBody.ok, true);
    assert.equal(diagBody.stages.auth, 'ok');
    assert.equal(diagBody.stages.validation, 'ok');
    assert.equal(diagBody.stages.storage, 'ok');
    assert.equal(diagBody.stages.sanitize, 'ok');
    assert.equal(diagBody.stages.render, 'ok');
    assert.equal(diagBody.stages.cleanup, 'ok');
    assert.ok(diagBody.byteLength > 100);
  });

  it('journalise l’étape réelle côté serveur sans fuite de clé API et nettoie le fichier temporaire en cas d’erreur 500', async () => {
    const failingRepo = new LocalFallbackRepository(false);
    const testUser = await failingRepo.createUser({
      email: 'err-pdf@flowpdf.test',
      passwordHash: 'hash',
      fullName: 'Test Erreur PDF',
      roleName: 'user',
      monthlyQuota: 100,
    });

    const { generateApiKey } = await import('../src/server/utils/crypto.ts');
    const keyInfo = generateApiKey();
    await failingRepo.createApiKey({
      userId: testUser.id,
      name: 'Clé test erreur',
      keyPrefix: keyInfo.keyPrefix,
      keyHash: keyInfo.keyHash,
    });

    failingRepo.createGeneration = async () => {
      throw Object.assign(new Error(`Erreur DB simulée avec clé ${keyInfo.rawKey}`), {
        code: 'ECONNREFUSED',
        syscall: 'connect',
      });
    };

    const prevFiles = new Set(fs.readdirSync(path.resolve(process.cwd(), 'storage', 'pdfs')));
    setRepositoryForTest(failingRepo);

    const capturedLogs: string[] = [];
    const origConsoleError = console.error;
    console.error = (...args: unknown[]) => {
      capturedLogs.push(args.map((a) => String(a)).join(' '));
    };

    try {
      const failRes = await fetch(`${baseUrl}/api/v1/pdfs/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${keyInfo.rawKey}`,
        },
        body: JSON.stringify({
          html: '<h1>Test PDF</h1>',
          output: 'binary',
        }),
      });
      assert.equal(failRes.status, 500);
      const failBody = (await failRes.json()) as { error: string; code: string };
      assert.equal(failBody.code, 'INTERNAL_SERVER_ERROR');
      assert.ok(failBody.error.includes('Une erreur interne est survenue'));

      const joined = capturedLogs.join('\n');
      assert.ok(joined.includes('POST /api/v1/pdfs/generate'));
      assert.ok(joined.includes('"step":"persist_generation_record"'));
      assert.ok(joined.includes('"syscall":"connect"'));
      assert.ok(!joined.includes(keyInfo.rawKey));

      // Verify no orphaned PDF file remained after failure
      const afterFiles = fs.readdirSync(path.resolve(process.cwd(), 'storage', 'pdfs'));
      const leftover = afterFiles.filter((f) => !prevFiles.has(f));
      assert.equal(leftover.length, 0);
    } finally {
      console.error = origConsoleError;
      setRepositoryForTest(suiteRepo);
    }
  });

  it('retourne une erreur PDF_RENDER_ERROR claire sur POST /api/v1/pdfs/generate si Chromium échoue', async () => {
    const { env } = await import('../src/server/config/env.ts');
    const prevEngine = env.pdfEngine;
    const prevExec = env.puppeteerExecutablePath;
    env.pdfEngine = 'puppeteer';
    env.puppeteerExecutablePath = '/chemin/inexistant/chromium';

    const origConsoleError = console.error;
    console.error = () => {};
    try {
      const res = await fetch(`${baseUrl}/api/v1/pdfs/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          html: '<h1>Test PDF</h1>',
          output: 'binary',
        }),
      });
      assert.equal(res.status, 500);
      const body = (await res.json()) as { error: string; code: string; stage: string };
      assert.equal(body.code, 'PDF_RENDER_ERROR');
      assert.equal(body.stage, 'chromium_detect');
      assert.ok(body.error.includes('Chromium'));
    } finally {
      console.error = origConsoleError;
      env.pdfEngine = prevEngine;
      env.puppeteerExecutablePath = prevExec;
    }
  });
});

