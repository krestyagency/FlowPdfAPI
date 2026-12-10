import {
  CANONICAL_ORIGIN,
  OG_IMAGE_PATH,
  buildStructuredDataGraph,
  normalizeSeoPath,
  resolveSeoMeta,
} from '../../server/seo/seoConfig.ts';

export interface RouteSeoMetadata {
  title: string;
  description: string;
  indexable: boolean;
}

export function resolveRouteSeo(pathname: string): RouteSeoMetadata {
  const meta = resolveSeoMeta(pathname);
  return {
    title: meta.title,
    description: meta.description,
    indexable: meta.indexable,
  };
}

function upsertMetaTag(
  selector: string,
  attrName: 'name' | 'property',
  attrValue: string,
  content: string
) {
  let el = document.head.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertHeadLink(selector: string, attrs: Record<string, string>) {
  let el = document.head.querySelector<HTMLLinkElement>(selector);
  if (!el) {
    el = document.createElement('link');
    document.head.appendChild(el);
  }
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, v);
  }
}

function upsertJsonLd(pathname: string) {
  const scriptId = 'flowpdf-jsonld';
  let script = document.getElementById(scriptId) as HTMLScriptElement | null;
  if (!script) {
    script = document.createElement('script');
    script.id = scriptId;
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(buildStructuredDataGraph(pathname, CANONICAL_ORIGIN));
}

export function applyRouteSeo(pathname: string) {
  const normalized = normalizeSeoPath(pathname);
  const { title, description, indexable } = resolveRouteSeo(normalized);

  document.documentElement.lang = 'fr';
  document.title = title;

  const canonicalUrl = `${CANONICAL_ORIGIN}${normalized === '/' ? '/' : normalized}`;
  const ogImageUrl = `${CANONICAL_ORIGIN}${OG_IMAGE_PATH}`;
  const robotsValue = indexable ? 'index, follow' : 'noindex, nofollow';

  upsertMetaTag('meta[name="description"]', 'name', 'description', description);
  upsertMetaTag('meta[name="robots"]', 'name', 'robots', robotsValue);
  upsertMetaTag('meta[property="og:locale"]', 'property', 'og:locale', 'fr_FR');
  upsertMetaTag('meta[property="og:title"]', 'property', 'og:title', title);
  upsertMetaTag('meta[property="og:description"]', 'property', 'og:description', description);
  upsertMetaTag('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);
  upsertMetaTag('meta[property="og:image"]', 'property', 'og:image', ogImageUrl);
  upsertMetaTag('meta[name="twitter:title"]', 'name', 'twitter:title', title);
  upsertMetaTag('meta[name="twitter:description"]', 'name', 'twitter:description', description);
  upsertMetaTag('meta[name="twitter:image"]', 'name', 'twitter:image', ogImageUrl);

  upsertHeadLink('link[rel="canonical"]', {
    rel: 'canonical',
    href: canonicalUrl,
  });

  if (indexable) {
    upsertHeadLink('link[rel="alternate"][hreflang="fr"]', {
      rel: 'alternate',
      hreflang: 'fr',
      href: canonicalUrl,
    });
    upsertHeadLink('link[rel="alternate"][hreflang="x-default"]', {
      rel: 'alternate',
      hreflang: 'x-default',
      href: canonicalUrl,
    });
  } else {
    document.head
      .querySelectorAll('link[rel="alternate"][hreflang]')
      .forEach((node) => node.remove());
  }

  upsertJsonLd(normalized);
}
