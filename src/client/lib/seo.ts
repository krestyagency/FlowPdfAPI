export interface RouteSeoMetadata {
  title: string;
  description: string;
}

const DEFAULT_DESCRIPTION =
  'Créez vos modèles HTML/CSS avec variables JSON, codes QR et codes-barres, puis générez vos PDF en lot ou via une API REST sécurisée pour n8n.';

const ROUTE_SEO_MAP: Record<string, RouteSeoMetadata> = {
  '/': {
    title: 'FlowPDF API | Génération de PDF via modèles et API',
    description: DEFAULT_DESCRIPTION,
  },
  '/offres': {
    title: 'FlowPDF API | Offres et fonctionnalités',
    description:
      'Découvrez les fonctionnalités de FlowPDF API : éditeur HTML/CSS, 20 modèles prêts à l’emploi, génération par lots ZIP, webhooks HMAC et API REST.',
  },
  '/tarifs': {
    title: 'FlowPDF API | Tarifs',
    description:
      'Consultez nos formules simples dès 6 $/mois avec essai gratuit de 7 jours sans carte bancaire pour automatiser vos documents PDF.',
  },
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

export function resolveRouteSeo(pathname: string): RouteSeoMetadata {
  if (ROUTE_SEO_MAP[pathname]) {
    return ROUTE_SEO_MAP[pathname];
  }
  if (/^\/dashboard\/templates\/[^/]+\/edit$/.test(pathname)) {
    return {
      title: 'FlowPDF API | Éditeur de modèle',
      description:
        'Modifiez votre modèle PDF HTML/CSS, ses marges, ses variables JSON et testez le rendu en direct.',
    };
  }
  return {
    title: 'FlowPDF API | Page introuvable',
    description: DEFAULT_DESCRIPTION,
  };
}

function upsertMetaTag(selector: string, attrName: 'name' | 'property', attrValue: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonicalLink(href: string) {
  let el = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

export function applyRouteSeo(pathname: string) {
  const { title, description } = resolveRouteSeo(pathname);
  document.title = title;

  const canonicalUrl = `${window.location.origin}${pathname || '/'}`;
  upsertMetaTag('meta[name="description"]', 'name', 'description', description);
  upsertMetaTag('meta[property="og:title"]', 'property', 'og:title', title);
  upsertMetaTag('meta[property="og:description"]', 'property', 'og:description', description);
  upsertMetaTag('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);
  upsertMetaTag('meta[name="twitter:title"]', 'name', 'twitter:title', title);
  upsertMetaTag('meta[name="twitter:description"]', 'name', 'twitter:description', description);
  upsertCanonicalLink(canonicalUrl);
}
