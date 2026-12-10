import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../src/server/app.ts';
import { CANONICAL_ORIGIN, PUBLIC_INDEXABLE_ROUTES } from '../src/server/seo/seoConfig.ts';
import { injectSeoIntoHtml } from '../src/server/utils/seoRenderer.ts';

const MOCK_INDEX_HTML = `<!doctype html>
<html lang="fr">
  <head>
    <meta charset="UTF-8" />
    <title>Placeholder</title>
    <meta name="description" content="Placeholder" />
    <meta name="robots" content="index, follow" />
    <link rel="canonical" href="https://flowpdf-api.com/" />
    <meta property="og:site_name" content="FlowPDF API" />
    <meta property="og:title" content="Placeholder" />
    <meta property="og:description" content="Placeholder" />
    <meta property="og:url" content="https://flowpdf-api.com/" />
    <meta property="og:image" content="https://flowpdf-api.com/og-flowpdf-api.png" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="Placeholder" />
    <meta name="twitter:description" content="Placeholder" />
    <meta name="twitter:image" content="https://flowpdf-api.com/og-flowpdf-api.png" />
  </head>
  <body>
    <div id="root"></div>
  </body>
</html>`;

describe('SEO technique, robots.txt, sitemap.xml, redirections et pré-rendu HTML', () => {
  let server: http.Server;
  let baseUrl = '';

  before(async () => {
    const app = createApp({ serveSpa: false });
    server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    const addr = server.address();
    if (!addr || typeof addr === 'string') throw new Error('Port de test introuvable');
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('sert /robots.txt avec autorisation publique, blocage privé et Sitemap canonique', async () => {
    const res = await fetch(`${baseUrl}/robots.txt`);
    assert.equal(res.status, 200);
    assert.ok((res.headers.get('content-type') || '').includes('text/plain'));
    const body = await res.text();
    assert.ok(body.includes('Allow: /'));
    assert.ok(body.includes('Disallow: /dashboard'));
    assert.ok(body.includes('Disallow: /login'));
    assert.ok(body.includes('Disallow: /api/'));
    assert.ok(body.includes(`Sitemap: ${CANONICAL_ORIGIN}/sitemap.xml`));
  });

  it('sert /sitemap.xml avec uniquement les URLs publiques canoniques et <lastmod>', async () => {
    const res = await fetch(`${baseUrl}/sitemap.xml`);
    assert.equal(res.status, 200);
    assert.ok((res.headers.get('content-type') || '').includes('application/xml'));
    const xml = await res.text();

    for (const route of PUBLIC_INDEXABLE_ROUTES) {
      const expectedLoc = `${CANONICAL_ORIGIN}${route.path === '/' ? '/' : route.path}`;
      assert.ok(xml.includes(`<loc>${expectedLoc}</loc>`), `Manque ${expectedLoc}`);
    }
    assert.ok(xml.includes('<lastmod>'));
    assert.ok(!xml.includes('/login'));
    assert.ok(!xml.includes('/register'));
    assert.ok(!xml.includes('/dashboard'));
  });

  it('redirige 301 les trailing slashes et www.flowpdf-api.com vers le domaine canonique', async () => {
    const trailingRes = await fetch(`${baseUrl}/tarifs/`, { redirect: 'manual' });
    assert.equal(trailingRes.status, 301);
    assert.equal(trailingRes.headers.get('location'), '/tarifs');

    const wwwRes = await new Promise<{ status: number; location: string | undefined }>((resolve, reject) => {
      const url = new URL(baseUrl);
      const req = http.request(
        {
          hostname: url.hostname,
          port: url.port,
          path: '/documentation',
          method: 'GET',
          headers: { Host: 'www.flowpdf-api.com' },
        },
        (res) => {
          res.resume();
          resolve({ status: res.statusCode || 0, location: res.headers.location });
        }
      );
      req.on('error', reject);
      req.end();
    });
    assert.equal(wwwRes.status, 301);
    assert.equal(wwwRes.location, `${CANONICAL_ORIGIN}/documentation`);
  });

  it('injecte l en-tête X-Robots-Tag: noindex, nofollow sur les routes privées et API', async () => {
    const apiRes = await fetch(`${baseUrl}/api/v1/health`);
    assert.equal(apiRes.headers.get('x-robots-tag'), 'noindex, nofollow');

    const healthRes = await fetch(`${baseUrl}/health`);
    assert.equal(healthRes.headers.get('x-robots-tag'), 'noindex, nofollow');
  });

  it('pré-rend du HTML lisible, un H1 unique, les balises canoniques et JSON-LD pour chaque page publique', () => {
    const seenTitles = new Set<string>();

    for (const route of PUBLIC_INDEXABLE_ROUTES) {
      const html = injectSeoIntoHtml(MOCK_INDEX_HTML, route.path, CANONICAL_ORIGIN);
      const expectedCanonical = `${CANONICAL_ORIGIN}${route.path === '/' ? '/' : route.path}`;

      assert.ok(html.includes('<html lang="fr">'));
      assert.ok(html.includes('<meta name="robots" content="index, follow" />'));
      assert.ok(html.includes(`<link rel="canonical" href="${expectedCanonical}" />`));
      assert.ok(html.includes(`<title>${route.title}</title>`));
      assert.ok(!seenTitles.has(route.title), `Titre dupliqué: ${route.title}`);
      seenTitles.add(route.title);

      const h1Matches = html.match(/<h1\b/gi) || [];
      assert.equal(h1Matches.length, 1, `La route ${route.path} doit avoir exactement 1 <h1>`);
      assert.ok(!html.includes('<div id="root"></div>'), `${route.path} doit être pré-rendu`);
      assert.ok(html.includes('application/ld+json'));
    }

    const homeHtml = injectSeoIntoHtml(MOCK_INDEX_HTML, '/', CANONICAL_ORIGIN);
    assert.ok(homeHtml.includes('SoftwareApplication'));
    assert.ok(homeHtml.includes('Organization'));

    const pricingHtml = injectSeoIntoHtml(MOCK_INDEX_HTML, '/tarifs', CANONICAL_ORIGIN);
    assert.ok(pricingHtml.includes('FAQPage'));

    const docsHtml = injectSeoIntoHtml(MOCK_INDEX_HTML, '/documentation', CANONICAL_ORIGIN);
    assert.ok(docsHtml.includes('FAQPage'));
    assert.ok(docsHtml.includes('TechArticle'));

    const privateHtml = injectSeoIntoHtml(MOCK_INDEX_HTML, '/dashboard/generate', CANONICAL_ORIGIN);
    assert.ok(privateHtml.includes('<meta name="robots" content="noindex, nofollow" />'));
    assert.ok(!privateHtml.includes('<link rel="canonical"'));
  });
});
