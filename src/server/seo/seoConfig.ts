export const CANONICAL_ORIGIN = 'https://flowpdf-api.com';
export const OG_IMAGE_PATH = '/og-flowpdf-api.png';
export const SITE_NAME = 'FlowPDF API';
export const LAST_MOD_DATE = '2026-12-10';

export interface FaqEntry {
  question: string;
  answer: string;
}

export interface SeoRouteMeta {
  path: string;
  title: string;
  description: string;
  indexable: boolean;
  changefreq?: 'daily' | 'weekly' | 'monthly';
  priority?: string;
}

export const PRICING_FAQ: FaqEntry[] = [
  {
    question: 'Comment fonctionne l’essai gratuit de 7 jours sur FlowPDF API ?',
    answer:
      'Dès la création de votre compte sur FlowPDF API, votre essai gratuit de 7 jours démarre sans carte bancaire avec accès au générateur HTML, aux 20 modèles professionnels et aux clés API REST.',
  },
  {
    question: 'Quelle différence entre l’Offre de base à 6 $/mois et l’Offre professionnelle à 9 $/mois ?',
    answer:
      'L’Offre de base inclut jusqu’à 1 000 PDF par mois, 10 modèles personnalisés et 2 clés API. L’Offre professionnelle à 9 $/mois passe à 5 000 PDF par mois, modèles illimités, clés API illimitées et support prioritaire.',
  },
  {
    question: 'Puis-je utiliser FlowPDF API avec n8n, Make ou mon propre backend ?',
    answer:
      'Oui. Chaque compte dispose de clés Bearer compatibles avec n8n, Make, cURL, Node.js, Python ou PHP via le endpoint POST /api/v1/pdfs/generate en réponse binaire ou JSON.',
  },
  {
    question: 'Que deviennent mes fichiers PDF générés après 24 heures ?',
    answer:
      'Les fichiers PDF et archives ZIP temporaires stockés sur le serveur sont automatiquement purgés au bout de 24 heures afin de garantir la confidentialité de vos documents.',
  },
];

export const DOCS_FAQ: FaqEntry[] = [
  {
    question: 'Comment authentifier un appel à l’API REST FlowPDF ?',
    answer:
      'Envoyez votre clé API créée dans vos paramètres via l’en-tête HTTP Authorization: Bearer fpdf_live_... ou x-api-key sur tous les endpoints /api/v1/*.',
  },
  {
    question: 'Comment recevoir directement le fichier PDF binaire dans n8n ou cURL ?',
    answer:
      'Ajoutez "output": "binary" dans le corps JSON de POST /api/v1/pdfs/generate pour recevoir directement un flux application/pdf prêt à enregistrer ou envoyer par e-mail.',
  },
  {
    question: 'Comment intégrer des QR codes ou codes-barres dans un modèle HTML ?',
    answer:
      'Utilisez simplement {{qr valeur}} ou {{barcode valeur format="code128"}} dans votre HTML. Ils sont générés localement côté serveur sans appel externe.',
  },
  {
    question: 'Comment fonctionnent les lots PDF et les webhooks HMAC-SHA256 ?',
    answer:
      'Envoyez jusqu’à 100 éléments JSON à POST /api/v1/batches avec un webhookUrl optionnel. FlowPDF API génère une archive ZIP et signe le callback avec l’en-tête X-FlowPDF-Signature.',
  },
];

export const PUBLIC_INDEXABLE_ROUTES: SeoRouteMeta[] = [
  {
    path: '/',
    title: 'FlowPDF API | Fonctionnalités HTML vers PDF et API REST',
    description:
      'Explorez toutes les fonctionnalités de FlowPDF API : moteur Chromium, 20 modèles HTML/CSS, QR codes, lots ZIP, webhooks HMAC et intégration n8n. Essai gratuit 7 j.',
    indexable: true,
    changefreq: 'weekly',
    priority: '1.0',
  },
  {
    path: '/offres',
    title: 'FlowPDF API | Fonctionnalités HTML vers PDF et API',
    description:
      'Découvrez les capacités de FlowPDF API : moteur Chromium, 20 modèles prêts à l’emploi, codes QR, génération en lot ZIP, webhooks HMAC et sécurité SSRF.',
    indexable: true,
    changefreq: 'weekly',
    priority: '0.9',
  },
  {
    path: '/tarifs',
    title: 'FlowPDF API | Tarifs simples dès 6 $/mois',
    description:
      'Comparez les formules FlowPDF API dès 6 $/mois : essai gratuit de 7 jours sans carte bancaire, quotas mensuels flexibles et modèles HTML illimités.',
    indexable: true,
    changefreq: 'weekly',
    priority: '0.9',
  },
  {
    path: '/documentation',
    title: 'FlowPDF API | Documentation API REST, cURL et n8n',
    description:
      'Intégrez l’API REST FlowPDF v1 en quelques minutes : authentification Bearer, exemples cURL et n8n, variables Handlebars, codes QR, lots ZIP et webhooks.',
    indexable: true,
    changefreq: 'weekly',
    priority: '0.9',
  },
  {
    path: '/cas-usage',
    title: 'FlowPDF API | Cas d’usage B2B : Factures, CV, Lots',
    description:
      'Automatisez vos factures B2B, devis, rapports analytiques, attestations et CV professionnels avec FlowPDF API, vos workflows n8n et vos backends SaaS.',
    indexable: true,
    changefreq: 'monthly',
    priority: '0.8',
  },
  {
    path: '/mentions-legales',
    title: 'FlowPDF API | Mentions légales et éditeur',
    description:
      'Consultez les mentions légales, les informations d’édition, d’hébergement et de propriété intellectuelle de la plateforme SaaS FlowPDF API.',
    indexable: true,
    changefreq: 'monthly',
    priority: '0.4',
  },
  {
    path: '/confidentialite',
    title: 'FlowPDF API | Politique de confidentialité RGPD',
    description:
      'Découvrez comment FlowPDF API protège vos données, sécurise vos clés API par hachage SHA-256 et purge automatiquement vos fichiers PDF après 24 heures.',
    indexable: true,
    changefreq: 'monthly',
    priority: '0.4',
  },
  {
    path: '/conditions-utilisation',
    title: 'FlowPDF API | Conditions d’utilisation du service',
    description:
      'Consultez les conditions générales d’utilisation de FlowPDF API : accès au compte, clés API REST, quotas, sécurité SSRF et purge des fichiers sous 24 heures.',
    indexable: true,
    changefreq: 'monthly',
    priority: '0.4',
  },
];

const PRIVATE_ROUTE_TITLES: Record<string, { title: string; description: string }> = {
  '/login': {
    title: 'FlowPDF API | Connexion',
    description:
      'Connectez-vous à votre espace FlowPDF API pour gérer vos modèles PDF, vos clés API REST et votre historique de génération.',
  },
  '/connexion': {
    title: 'FlowPDF API | Connexion',
    description:
      'Connectez-vous à votre espace FlowPDF API pour gérer vos modèles PDF, vos clés API REST et votre historique de génération.',
  },
  '/register': {
    title: 'FlowPDF API | Inscription',
    description:
      'Créez votre compte FlowPDF API et démarrez votre essai gratuit de 7 jours avec 20 modèles PDF prêts à l’emploi.',
  },
  '/inscription': {
    title: 'FlowPDF API | Inscription',
    description:
      'Créez votre compte FlowPDF API et démarrez votre essai gratuit de 7 jours avec 20 modèles PDF prêts à l’emploi.',
  },
  '/dashboard': {
    title: 'FlowPDF API | Tableau de bord',
    description:
      'Suivez vos générations PDF, votre quota mensuel, vos clés API actives et vos derniers documents depuis le tableau de bord FlowPDF API.',
  },
  '/dashboard/templates': {
    title: 'FlowPDF API | Modèles PDF',
    description:
      'Parcourez la bibliothèque de 20 modèles PDF professionnels (factures, devis, rapports, CV) ou créez vos propres gabarits HTML/CSS.',
  },
  '/dashboard/templates/new': {
    title: 'FlowPDF API | Nouveau modèle',
    description:
      'Concevez un nouveau modèle PDF HTML/CSS avec variables JSON dynamiques, codes QR, codes-barres et aperçu en temps réel.',
  },
  '/dashboard/generate': {
    title: 'FlowPDF API | Génération',
    description:
      'Générez instantanément des documents PDF à partir de HTML brut, de vos modèles enregistrés ou de données JSON.',
  },
  '/dashboard/batches': {
    title: 'FlowPDF API | Lots & Webhooks',
    description:
      'Lancez des générations PDF en lot depuis CSV ou JSON, téléchargez l’archive ZIP et recevez vos webhooks signés HMAC-SHA256.',
  },
  '/dashboard/history': {
    title: 'FlowPDF API | Historique',
    description:
      'Consultez l’historique de vos documents PDF générés, les temps de rendu et les liens de téléchargement temporaires.',
  },
  '/dashboard/subscription': {
    title: 'FlowPDF API | Abonnement',
    description:
      'Gérez votre abonnement FlowPDF API, votre quota mensuel et vos paiements Mobile Money ou carte via SasPay.',
  },
  '/dashboard/settings': {
    title: 'FlowPDF API | Paramètres',
    description:
      'Gérez votre profil, votre mot de passe et vos clés d’API Bearer pour vos automatisations n8n et backends.',
  },
  '/dashboard/admin': {
    title: 'FlowPDF API | Administration',
    description:
      'Administrez les utilisateurs, les quotas mensuels et les journaux d’activité de la plateforme FlowPDF API.',
  },
  '/dashboard/api-docs': {
    title: 'FlowPDF API | Documentation API',
    description:
      'Explorez la documentation complète de l’API REST FlowPDF : endpoints, exemples cURL, intégration n8n, codes QR et webhooks.',
  },
  '/error-500': {
    title: 'FlowPDF API | Erreur serveur',
    description: 'Une erreur technique est survenue sur le serveur FlowPDF API.',
  },
};

export function normalizeSeoPath(pathname: string): string {
  if (!pathname || pathname === '/') return '/';
  const cleaned = pathname.split('?')[0].split('#')[0].replace(/\/+$/, '');
  return cleaned || '/';
}

export function resolveSeoMeta(pathname: string): SeoRouteMeta {
  const normalized = normalizeSeoPath(pathname);
  const publicHit = PUBLIC_INDEXABLE_ROUTES.find((r) => r.path === normalized);
  if (publicHit) return publicHit;

  if (PRIVATE_ROUTE_TITLES[normalized]) {
    return {
      path: normalized,
      ...PRIVATE_ROUTE_TITLES[normalized],
      indexable: false,
    };
  }

  if (/^\/(dashboard\/)?templates\/[^/]+\/edit$/.test(normalized)) {
    return {
      path: normalized,
      title: 'FlowPDF API | Éditeur de modèle',
      description:
        'Modifiez votre modèle PDF HTML/CSS, ses marges, ses variables JSON et testez le rendu en direct.',
      indexable: false,
    };
  }

  return {
    path: normalized,
    title: 'FlowPDF API | Page introuvable',
    description:
      'La page demandée est introuvable sur FlowPDF API. Revenez à l’accueil ou consultez nos offres et notre documentation API.',
    indexable: false,
  };
}

export function buildStructuredDataGraph(pathname: string, origin = CANONICAL_ORIGIN): Record<string, unknown> {
  const normalized = normalizeSeoPath(pathname);
  const baseOrg = {
    '@type': 'Organization',
    '@id': `${origin}/#organization`,
    name: SITE_NAME,
    url: origin,
    logo: {
      '@type': 'ImageObject',
      url: `${origin}/favicon-192.png`,
      width: 192,
      height: 192,
    },
  };

  const baseSite = {
    '@type': 'WebSite',
    '@id': `${origin}/#website`,
    url: origin,
    name: SITE_NAME,
    inLanguage: 'fr-FR',
    publisher: { '@id': `${origin}/#organization` },
  };

  if (normalized === '/') {
    return {
      '@context': 'https://schema.org',
      '@graph': [
        baseOrg,
        baseSite,
        {
          '@type': 'SoftwareApplication',
          '@id': `${origin}/#software`,
          name: SITE_NAME,
          url: origin,
          applicationCategory: 'DeveloperApplication',
          operatingSystem: 'Web',
          inLanguage: 'fr-FR',
          description:
            'Plateforme SaaS de génération de documents PDF haute précision à partir de modèles HTML/CSS, de données JSON et d’une API REST Chromium.',
          publisher: { '@id': `${origin}/#organization` },
          offers: [
            {
              '@type': 'Offer',
              name: 'Essai gratuit 7 jours',
              price: '0',
              priceCurrency: 'USD',
              availability: 'https://schema.org/InStock',
            },
            {
              '@type': 'Offer',
              name: 'Offre de base',
              price: '6',
              priceCurrency: 'USD',
              availability: 'https://schema.org/InStock',
            },
            {
              '@type': 'Offer',
              name: 'Offre professionnelle',
              price: '9',
              priceCurrency: 'USD',
              availability: 'https://schema.org/InStock',
            },
          ],
        },
      ],
    };
  }

  if (normalized === '/tarifs') {
    return {
      '@context': 'https://schema.org',
      '@graph': [
        baseOrg,
        baseSite,
        {
          '@type': 'FAQPage',
          mainEntity: PRICING_FAQ.map((item) => ({
            '@type': 'Question',
            name: item.question,
            acceptedAnswer: {
              '@type': 'Answer',
              text: item.answer,
            },
          })),
        },
      ],
    };
  }

  if (normalized === '/documentation') {
    return {
      '@context': 'https://schema.org',
      '@graph': [
        baseOrg,
        baseSite,
        {
          '@type': 'TechArticle',
          headline: 'Documentation publique de l’API REST FlowPDF v1',
          url: `${origin}/documentation`,
          inLanguage: 'fr-FR',
          author: { '@id': `${origin}/#organization` },
        },
        {
          '@type': 'FAQPage',
          mainEntity: DOCS_FAQ.map((item) => ({
            '@type': 'Question',
            name: item.question,
            acceptedAnswer: {
              '@type': 'Answer',
              text: item.answer,
            },
          })),
        },
      ],
    };
  }

  return {
    '@context': 'https://schema.org',
    '@graph': [baseOrg, baseSite],
  };
}
