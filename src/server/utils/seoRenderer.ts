import {
  CANONICAL_ORIGIN,
  DOCS_FAQ,
  LAST_MOD_DATE,
  OG_IMAGE_PATH,
  PRICING_FAQ,
  PUBLIC_INDEXABLE_ROUTES,
  SITE_NAME,
  buildStructuredDataGraph,
  normalizeSeoPath,
  resolveSeoMeta,
} from '../seo/seoConfig.ts';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function renderRobotsTxt(origin = CANONICAL_ORIGIN): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  return [
    'User-agent: *',
    'Allow: /',
    'Allow: /offres',
    'Allow: /tarifs',
    'Allow: /documentation',
    'Allow: /cas-usage',
    'Allow: /mentions-legales',
    'Allow: /confidentialite',
    'Allow: /conditions-utilisation',
    'Allow: /assets/',
    'Allow: /favicon.svg',
    'Allow: /favicon-48.png',
    'Allow: /favicon-96.png',
    'Allow: /favicon-192.png',
    'Allow: /og-flowpdf-api.png',
    '',
    '# Routes applicatives privées et endpoints internes',
    'Disallow: /dashboard',
    'Disallow: /dashboard/',
    'Disallow: /app',
    'Disallow: /app/',
    'Disallow: /login',
    'Disallow: /connexion',
    'Disallow: /register',
    'Disallow: /inscription',
    'Disallow: /subscription',
    'Disallow: /settings',
    'Disallow: /admin',
    'Disallow: /templates',
    'Disallow: /generate',
    'Disallow: /batches',
    'Disallow: /history',
    'Disallow: /api-docs',
    'Disallow: /api/',
    'Disallow: /health',
    'Disallow: /error-500',
    '',
    `Sitemap: ${cleanOrigin}/sitemap.xml`,
    '',
  ].join('\n');
}

export function renderSitemapXml(origin = CANONICAL_ORIGIN): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const urls = PUBLIC_INDEXABLE_ROUTES.map((route) => {
    const loc = `${cleanOrigin}${route.path === '/' ? '/' : route.path}`;
    return [
      '  <url>',
      `    <loc>${escapeHtml(loc)}</loc>`,
      `    <lastmod>${LAST_MOD_DATE}</lastmod>`,
      `    <changefreq>${route.changefreq || 'weekly'}</changefreq>`,
      `    <priority>${route.priority || '0.8'}</priority>`,
      '  </url>',
    ].join('\n');
  }).join('\n');

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    urls,
    '</urlset>',
    '',
  ].join('\n');
}

export function isPrivateNoIndexPath(pathname: string): boolean {
  const normalized = normalizeSeoPath(pathname);
  if (
    normalized === '/api' ||
    normalized.startsWith('/api/') ||
    normalized === '/health' ||
    normalized.startsWith('/health/') ||
    normalized === '/app' ||
    normalized.startsWith('/app/') ||
    normalized === '/dashboard' ||
    normalized.startsWith('/dashboard/') ||
    normalized === '/login' ||
    normalized === '/connexion' ||
    normalized === '/register' ||
    normalized === '/inscription' ||
    normalized === '/subscription' ||
    normalized === '/settings' ||
    normalized === '/admin' ||
    normalized === '/templates' ||
    normalized.startsWith('/templates/') ||
    normalized === '/generate' ||
    normalized === '/batches' ||
    normalized === '/history' ||
    normalized === '/api-docs' ||
    normalized === '/error-500'
  ) {
    return true;
  }
  return !resolveSeoMeta(normalized).indexable;
}

function renderSharedShell(mainHtml: string): string {
  return `<div class="min-h-screen flex flex-col bg-[#F1F6F6] text-[#0D2B30]">
  <header class="bg-white border-b border-[#DCE7E7]">
    <div class="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
      <a href="/" class="flex items-center gap-2.5 font-display text-base font-bold text-[#0D2B30]">
        <img src="/assets/flowpdf-logo-128.png" alt="Logo FlowPDF API" width="24" height="24" />
        <span>FlowPDF API</span>
      </a>
      <nav aria-label="Navigation publique" class="flex items-center gap-6 text-sm font-medium">
        <a href="/">Fonctionnalités</a>
        <a href="/cas-usage">Cas d’usage</a>
        <a href="/documentation">Documentation</a>
        <a href="/tarifs">Tarifs</a>
      </nav>
      <div class="flex items-center gap-3">
        <a href="/login#login-form">Connexion</a>
        <a href="/register#register-form">Commencer gratuitement</a>
      </div>
    </div>
  </header>
  <main class="flex-1">${mainHtml}</main>
  <footer class="bg-[#0B3137] text-white border-t border-[#164950]">
    <div class="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-8">
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8 pb-10">
        <div class="sm:col-span-2 lg:col-span-5 space-y-3">
          <a href="/" class="inline-flex items-center gap-2.5 font-display text-base font-bold text-white">
            <img src="/assets/flowpdf-logo-128.png" alt="Logo FlowPDF API" width="28" height="28" />
            <span>FlowPDF API</span>
          </a>
          <p class="text-sm text-[#BEE2DF]">Plateforme HTML vers PDF pour concevoir vos modèles dynamiques et automatiser vos documents via une API REST fiable.</p>
        </div>
        <div class="lg:col-span-2">
          <h2 class="text-xs font-semibold text-white mb-3">Produit</h2>
          <nav aria-label="Produit" class="flex flex-col gap-2 text-sm text-[#BEE2DF]">
            <a href="/">Fonctionnalités</a>
            <a href="/cas-usage">Cas d’usage</a>
            <a href="/tarifs">Tarifs</a>
            <a href="/offres">Feuille de route</a>
          </nav>
        </div>
        <div class="lg:col-span-2">
          <h2 class="text-xs font-semibold text-white mb-3">Ressources</h2>
          <nav aria-label="Ressources" class="flex flex-col gap-2 text-sm text-[#BEE2DF]">
            <a href="/documentation">Documentation</a>
            <a href="/login#login-form">Connexion</a>
            <a href="/register#register-form">Créer un compte</a>
          </nav>
        </div>
        <div class="lg:col-span-3">
          <h2 class="text-xs font-semibold text-white mb-3">Informations légales</h2>
          <nav aria-label="Informations légales" class="flex flex-col gap-2 text-sm text-[#BEE2DF]">
            <a href="/mentions-legales">Mentions légales</a>
            <a href="/confidentialite">Confidentialité</a>
            <a href="/conditions-utilisation">Conditions d’utilisation</a>
          </nav>
        </div>
      </div>
      <div class="pt-6 border-t border-white/12 flex flex-wrap items-center justify-between gap-2 text-xs text-[#9CC7C3]">
        <span>© 2026 FlowPDF API. Tous droits réservés.</span>
        <span>API REST HTML vers PDF · flowpdf-api.com</span>
      </div>
    </div>
  </footer>
</div>`;
}

export function renderPublicPrerenderHtml(pathname: string): string {
  const normalized = normalizeSeoPath(pathname);

  if (normalized === '/') {
    return renderSharedShell(`
      <section class="bg-white border-b border-[#DCE7E7]">
        <div class="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <p class="text-xs font-semibold text-[#0F766E]">Fonctionnalités · Moteur HTML vers PDF et API REST</p>
          <h1 class="font-display text-3xl font-bold text-[#0D2B30] mt-2">Toutes les fonctionnalités pour générer et automatiser vos PDF</h1>
          <p class="text-base text-[#4B6B70] mt-3 max-w-2xl">
            Concevez vos modèles HTML/CSS avec variables dynamiques JSON, codes QR et codes-barres, prévisualisez le rendu en direct et générez vos documents PDF via l’interface ou l’API REST Puppeteer/Chromium.
          </p>
          <div class="mt-5 flex flex-wrap gap-3">
            <a href="/register#register-form">Commencer gratuitement</a>
            <a href="/tarifs#plans">Voir les tarifs</a>
            <a href="/documentation">Documentation API</a>
          </div>
        </div>
      </section>
      <section class="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-6">
        <h2 class="font-display text-2xl font-bold text-[#0D2B30]">01. Fonctionnalités disponibles maintenant</h2>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <article><h3>Génération PDF depuis HTML brut, CSS ou URL publique</h3><p>Rendu HTML5/CSS ou URL publique sécurisée avec protection SSRF.</p></article>
          <article><h3>Moteur rapide Puppeteer / Chromium</h3><p>Mise en page fidèle, tableaux, polices, codes QR et codes-barres.</p></article>
          <article><h3>Génération par lots ZIP &amp; Webhooks HMAC</h3><p>Jusqu’à 100 PDF en lot avec archive ZIP et notifications HMAC-SHA256.</p></article>
          <article><h3>Bibliothèque de 20 modèles HTML réutilisables</h3><p>Modèles Handlebars prêts à l’emploi en Facturation, Commercial, Rapports et CV.</p></article>
        </div>
        <h2 class="font-display text-2xl font-bold text-[#0D2B30]">02. Un workflow direct, de votre code HTML au document PDF final</h2>
        <div class="grid grid-cols-1 md:grid-cols-3 gap-5">
          <article><h3>HTML brut ou modèle réutilisable</h3><p>Envoyez du HTML via POST /api/v1/pdfs/generate ou utilisez nos 20 modèles professionnels.</p></article>
          <article><h3>Rendu fidèle via Chromium</h3><p>Assainissement HTML anti-XSS, protection SSRF, formats A4/Letter/Legal et filigranes.</p></article>
          <article><h3>Aperçu, partage et historique</h3><p>Prévisualisez le PDF dans l’application, récupérez le flux binaire ou connectez vos workflows n8n.</p></article>
        </div>
        <h2 class="font-display text-2xl font-bold text-[#0D2B30]">03. Une architecture pensée pour vos équipes et vos automatisations</h2>
        <p>Découvrez <a href="/cas-usage">nos cas d’usage B2B</a> et <a href="/documentation">notre documentation API</a>.</p>
        <h2>04. Évolutions prévues</h2>
        <p>Conversion Markdown, compression/fusion PDF et gestion des abonnements en ligne.</p>
        <h2>Testez FlowPDF API librement pendant 7 jours, sans carte bancaire</h2>
        <p><a href="/tarifs#plans">Voir les tarifs dès 6 $/mois</a></p>
      </section>
    `);
  }

  if (normalized === '/offres') {
    return renderSharedShell(`
      <section class="bg-white border-b border-[#DCE7E7]">
        <div class="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 text-center">
          <p class="text-xs font-semibold text-[#0F766E]">Offres &amp; fonctionnalités</p>
          <h1 class="font-display text-3xl font-bold text-[#0D2B30] mt-2">Des capacités concrètes disponibles dès aujourd’hui, une feuille de route transparente</h1>
          <p class="text-sm text-[#4B6B70] mt-3 max-w-2xl mx-auto">FlowPDF API distingue clairement les fonctionnalités actives dès votre inscription des évolutions en cours de préparation.</p>
        </div>
      </section>
      <section class="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-6">
        <h2>01. Fonctionnalités disponibles maintenant</h2>
        <article><h3>Génération PDF depuis HTML brut, CSS ou URL publique</h3><p>Rendu HTML5/CSS ou URL publique sécurisée par protection SSRF.</p></article>
        <article><h3>Moteur rapide Puppeteer / Chromium</h3><p>Mise en page fidèle avec tableaux, polices, codes QR et codes-barres.</p></article>
        <article><h3>Génération par lots ZIP &amp; Webhooks HMAC</h3><p>Jusqu’à 100 PDF en lot avec signature HMAC-SHA256.</p></article>
        <article><h3>Bibliothèque de 20 modèles HTML réutilisables</h3><p>Modèles Handlebars prêts à l’emploi en Facturation, Commercial, Rapports et CV.</p></article>
        <h2>02. Évolutions prévues</h2>
        <article><h3>Conversion depuis Markdown et outils PDF avancés</h3><p>Déploiement progressif sans casser vos intégrations existantes.</p></article>
        <p><a href="/documentation">Documentation API</a> · <a href="/tarifs#plans">Voir les tarifs</a></p>
      </section>
    `);
  }

  if (normalized === '/tarifs') {
    const faqHtml = PRICING_FAQ.map(
      (faq) =>
        `<article><h3>${escapeHtml(faq.question)}</h3><p>${escapeHtml(faq.answer)}</p></article>`
    ).join('\n');
    return renderSharedShell(`
      <section class="bg-white border-b border-[#DCE7E7]">
        <div class="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 text-center">
          <p class="text-xs font-semibold text-[#0F766E]">Tarifs transparents</p>
          <h1 class="font-display text-3xl font-bold text-[#0D2B30] mt-2">Des offres simples à partir de 6 $/mois, précédées de 7 jours d’essai gratuit</h1>
          <p class="text-sm text-[#4B6B70] mt-3 max-w-2xl mx-auto">Commencez gratuitement pendant 7 jours sans carte bancaire, puis choisissez le palier adapté à votre volume de documents PDF.</p>
        </div>
      </section>
      <section class="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
        <h2>Des formules adaptées à votre volume</h2>
        <div>
          <article><h3>Essai gratuit — 0 $ / 7 jours</h3><p>Accès complet sans carte bancaire, 20 modèles professionnels et clé API REST.</p></article>
          <article><h3>Offre de base — 6 $ / mois</h3><p>Jusqu’à 1 000 PDF par mois, 10 modèles personnalisés et 2 clés API REST.</p></article>
          <article><h3>Offre professionnelle — 9 $ / mois</h3><p>Jusqu’à 5 000 PDF par mois, modèles et clés API illimités, support prioritaire.</p></article>
          <article><h3>Offre entreprise — Sur devis</h3><p>Plus de 25 000 PDF par mois, instance dédiée Docker et SLA.</p></article>
        </div>
        <h2>Comparatif détaillé : Offre de base vs Offre professionnelle</h2>
        <h2>Questions fréquentes sur les tarifs FlowPDF API</h2>
        <div>${faqHtml}</div>
      </section>
    `);
  }

  if (normalized === '/documentation') {
    const faqHtml = DOCS_FAQ.map(
      (faq) =>
        `<article><h3>${escapeHtml(faq.question)}</h3><p>${escapeHtml(faq.answer)}</p></article>`
    ).join('\n');
    return renderSharedShell(`
      <section class="bg-white border-b border-[#DCE7E7]">
        <div class="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <p class="text-xs font-semibold text-[#0F766E]">Documentation publique · API REST v1 · n8n &amp; cURL</p>
          <h1 class="font-display text-3xl font-bold text-[#0D2B30] mt-2">Documentation API REST HTML vers PDF pour développeurs et n8n</h1>
          <p class="text-sm text-[#4B6B70] mt-3 max-w-2xl">Intégrez la génération de PDF dans vos applications Node.js, Python, PHP ou vos workflows n8n et Make avec l’en-tête Authorization: Bearer.</p>
        </div>
      </section>
      <section class="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
        <h2>Endpoints principaux de l’API v1</h2>
        <article><h3>POST /api/v1/pdfs/generate</h3><p>Génère un document PDF depuis du HTML brut, une URL publique ou un modèle Handlebars en flux binaire ou JSON.</p></article>
        <article><h3>POST /api/v1/batches</h3><p>Traite jusqu’à 100 PDF en lot, produit une archive ZIP et signe un webhook HMAC-SHA256.</p></article>
        <article><h3>GET /api/v1/templates</h3><p>Liste vos modèles HTML/CSS et leurs jeux de données JSON.</p></article>
        <h2>Helpers intégrés : QR codes, codes-barres et pagination</h2>
        <h2>Sécurité serveur et protection SSRF/XSS</h2>
        <h2>Questions fréquentes sur l’API FlowPDF</h2>
        <div>${faqHtml}</div>
      </section>
    `);
  }

  if (normalized === '/cas-usage') {
    return renderSharedShell(`
      <section class="bg-white border-b border-[#DCE7E7]">
        <div class="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 text-center">
          <p class="text-xs font-semibold text-[#0F766E]">Cas d’usage métiers &amp; techniques</p>
          <h1 class="font-display text-3xl font-bold text-[#0D2B30] mt-2">Automatisez tous vos documents PDF métiers avec une seule API</h1>
          <p class="text-sm text-[#4B6B70] mt-3 max-w-2xl mx-auto">De la facturation SaaS aux lots d’attestations et CV professionnels, FlowPDF API remplace les scripts fragiles par un pipeline HTML/CSS fiable.</p>
        </div>
      </section>
      <section class="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-6">
        <article><h2>Factures conformes, devis chiffrés et reçus automatisés</h2><p>Tableaux de TVA dynamiques, QR code de vérification et filigrane PAYÉ.</p></article>
        <article><h2>Rapports mensuels multi-pages et synthèses exécutives</h2><p>Répétition d’en-têtes, pagination automatique et rendu CSS Grid fidèle.</p></article>
        <article><h2>Attestations, certificats et documents réglementaires</h2><p>Lots CSV/JSON avec archive ZIP et codes-barres Code 128.</p></article>
        <article><h2>CV standardisés, fiches de poste et dossiers candidats</h2><p>5 modèles de CV prêts à l’emploi en format A4 propre.</p></article>
        <article><h2>Workflows no-code et webhooks asynchrones HMAC-SHA256</h2><p>Connectez n8n, Make, Airtable ou PostgreSQL à notre API REST.</p></article>
      </section>
    `);
  }

  if (normalized === '/mentions-legales') {
    return renderSharedShell(`
      <section class="bg-white border-b border-[#DCE7E7]">
        <div class="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <h1 class="font-display text-3xl font-bold text-[#0D2B30]">Mentions légales de FlowPDF API</h1>
          <p class="text-sm text-[#4B6B70] mt-2">Informations d’édition, d’hébergement et de propriété intellectuelle de https://flowpdf-api.com.</p>
        </div>
      </section>
      <section class="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-4">
        <article><h2>1. Éditeur de la plateforme</h2><p>FlowPDF API (https://flowpdf-api.com) · Contact : contact@flowpdf.app.</p></article>
        <article><h2>2. Hébergement et sécurité</h2><p>Infrastructure conteneurisée sécurisée avec chiffrement TLS et isolation de rendu Chromium.</p></article>
      </section>
    `);
  }

  if (normalized === '/confidentialite') {
    return renderSharedShell(`
      <section class="bg-white border-b border-[#DCE7E7]">
        <div class="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <h1 class="font-display text-3xl font-bold text-[#0D2B30]">Politique de confidentialité et protection des données</h1>
          <p class="text-sm text-[#4B6B70] mt-2">Comment FlowPDF API collecte, chiffre et purge vos documents PDF et données techniques.</p>
        </div>
      </section>
      <section class="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-4">
        <article><h2>1. Données traitées</h2><p>Informations de compte, modèles HTML/CSS et données JSON transmises lors de vos appels API.</p></article>
        <article><h2>2. Purge automatique après 24 heures</h2><p>Suppression automatique des PDF et archives ZIP temporaires et hachage SHA-256 des clés API.</p></article>
      </section>
    `);
  }

  if (normalized === '/conditions-utilisation') {
    return renderSharedShell(`
      <section class="bg-white border-b border-[#DCE7E7]">
        <div class="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <h1 class="font-display text-3xl font-bold text-[#0D2B30]">Conditions d’utilisation de FlowPDF API</h1>
          <p class="text-sm text-[#4B6B70] mt-2">Règles d’accès, d’utilisation de l’API REST, de sécurité et de quotas sur https://flowpdf-api.com.</p>
        </div>
      </section>
      <section class="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-4">
        <article><h2>1. Objet et acceptation</h2><p>Conditions applicables à l’utilisation de l’interface web et de l’API REST FlowPDF API.</p></article>
        <article><h2>2. Compte, Google OAuth et clés API</h2><p>Gestion sécurisée des accès utilisateur et des clés Bearer fpdf_live_.</p></article>
        <article><h2>3. Usage autorisé et propriété des documents</h2><p>Respect de la sécurité SSRF/XSS, propriété exclusive de vos PDF et purge automatique sous 24 heures.</p></article>
      </section>
    `);
  }

  return '';
}

function replaceOrInsertHeadTag(
  html: string,
  pattern: RegExp,
  replacementTag: string
): string {
  if (pattern.test(html)) {
    return html.replace(pattern, replacementTag);
  }
  return html.replace('</head>', `    ${replacementTag}\n  </head>`);
}

export function injectSeoIntoHtml(
  htmlTemplate: string,
  pathname: string,
  origin = CANONICAL_ORIGIN
): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const normalized = normalizeSeoPath(pathname);
  const meta = resolveSeoMeta(normalized);
  const canonicalUrl = `${cleanOrigin}${meta.path === '/' ? '/' : meta.path}`;
  const ogImageUrl = `${cleanOrigin}${OG_IMAGE_PATH}`;
  const robotsValue = meta.indexable ? 'index, follow' : 'noindex, nofollow';

  let out = htmlTemplate;

  out = out.replace(/<html\b[^>]*>/i, '<html lang="fr">');
  out = replaceOrInsertHeadTag(
    out,
    /<title>[\s\S]*?<\/title>/i,
    `<title>${escapeHtml(meta.title)}</title>`
  );
  out = replaceOrInsertHeadTag(
    out,
    /<meta\s+name=["']description["'][^>]*>/i,
    `<meta name="description" content="${escapeHtml(meta.description)}" />`
  );
  out = replaceOrInsertHeadTag(
    out,
    /<meta\s+name=["']robots["'][^>]*>/i,
    `<meta name="robots" content="${robotsValue}" />`
  );

  // Strip previous canonical & hreflang tags cleanly before injecting route-specific ones
  out = out
    .replace(/\s*<link\s+rel=["']canonical["'][^>]*>\s*/gi, '\n')
    .replace(/\s*<link\s+rel=["']alternate["']\s+hreflang=["'][^"']+["'][^>]*>\s*/gi, '\n');

  if (meta.indexable) {
    const canonicalAndHreflang = [
      `    <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`,
      `    <link rel="alternate" hreflang="fr" href="${escapeHtml(canonicalUrl)}" />`,
      `    <link rel="alternate" hreflang="x-default" href="${escapeHtml(canonicalUrl)}" />`,
    ].join('\n');
    out = out.replace('</head>', `${canonicalAndHreflang}\n  </head>`);
  }

  out = replaceOrInsertHeadTag(
    out,
    /<meta\s+property=["']og:locale["'][^>]*>/i,
    '<meta property="og:locale" content="fr_FR" />'
  );
  out = replaceOrInsertHeadTag(
    out,
    /<meta\s+property=["']og:site_name["'][^>]*>/i,
    `<meta property="og:site_name" content="${SITE_NAME}" />`
  );
  out = replaceOrInsertHeadTag(
    out,
    /<meta\s+property=["']og:title["'][^>]*>/i,
    `<meta property="og:title" content="${escapeHtml(meta.title)}" />`
  );
  out = replaceOrInsertHeadTag(
    out,
    /<meta\s+property=["']og:description["'][^>]*>/i,
    `<meta property="og:description" content="${escapeHtml(meta.description)}" />`
  );
  out = replaceOrInsertHeadTag(
    out,
    /<meta\s+property=["']og:url["'][^>]*>/i,
    `<meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`
  );
  out = replaceOrInsertHeadTag(
    out,
    /<meta\s+property=["']og:image["'][^>]*>/i,
    `<meta property="og:image" content="${escapeHtml(ogImageUrl)}" />`
  );
  out = replaceOrInsertHeadTag(
    out,
    /<meta\s+name=["']twitter:card["'][^>]*>/i,
    '<meta name="twitter:card" content="summary_large_image" />'
  );
  out = replaceOrInsertHeadTag(
    out,
    /<meta\s+name=["']twitter:title["'][^>]*>/i,
    `<meta name="twitter:title" content="${escapeHtml(meta.title)}" />`
  );
  out = replaceOrInsertHeadTag(
    out,
    /<meta\s+name=["']twitter:description["'][^>]*>/i,
    `<meta name="twitter:description" content="${escapeHtml(meta.description)}" />`
  );
  out = replaceOrInsertHeadTag(
    out,
    /<meta\s+name=["']twitter:image["'][^>]*>/i,
    `<meta name="twitter:image" content="${escapeHtml(ogImageUrl)}" />`
  );

  // Replace or inject JSON-LD
  out = out.replace(
    /\s*<script[^>]*id=["']flowpdf-jsonld["'][^>]*>[\s\S]*?<\/script>\s*/gi,
    '\n'
  );
  if (meta.indexable) {
    const jsonLd = JSON.stringify(buildStructuredDataGraph(normalized, cleanOrigin)).replace(
      /</g,
      '\\u003c'
    );
    out = out.replace(
      '</head>',
      `    <script id="flowpdf-jsonld" type="application/ld+json">${jsonLd}</script>\n  </head>`
    );
  }

  // Inject pre-rendered crawlable semantic HTML for public indexable routes
  if (meta.indexable) {
    const prerendered = renderPublicPrerenderHtml(normalized);
    if (prerendered) {
      out = out.replace('<div id="root"></div>', `<div id="root">${prerendered}</div>`);
    }
  }

  return out;
}
