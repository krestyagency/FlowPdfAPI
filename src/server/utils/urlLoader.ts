import { assertSafeUrlAsync } from './ssrfGuard.ts';

export interface FetchedUrlDocument {
  html: string;
  finalUrl: string;
  title: string | null;
}

export type UrlHtmlFetcher = (rawUrl: string) => Promise<FetchedUrlDocument>;

let customFetcherForTest: UrlHtmlFetcher | null = null;

export function setUrlFetcherForTest(fetcher: UrlHtmlFetcher | null): void {
  customFetcherForTest = fetcher;
}

function extractHtmlTitle(html: string): string | null {
  const match = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
  if (!match) return null;
  const cleaned = match[1].replace(/\s+/g, ' ').trim();
  return cleaned ? cleaned.slice(0, 160) : null;
}

export async function fetchPublicUrlHtml(rawUrl: string): Promise<FetchedUrlDocument> {
  if (customFetcherForTest) {
    await assertSafeUrlAsync(rawUrl);
    return customFetcherForTest(rawUrl);
  }

  const maxRedirects = 3;
  const maxHtmlBytes = 1024 * 1024;
  let currentUrl = rawUrl.trim();

  for (let hop = 0; hop <= maxRedirects; hop++) {
    await assertSafeUrlAsync(currentUrl);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15_000);
    let response: Response;
    try {
      response = await fetch(currentUrl, {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.8',
          'User-Agent': 'FlowPDF-Renderer/1.0',
        },
      });
    } catch (err) {
      throw new Error(
        err instanceof Error && err.name === 'AbortError'
          ? 'Délai dépassé lors du chargement de l’URL.'
          : `Impossible de charger l’URL cible : ${err instanceof Error ? err.message : String(err)}`
      );
    } finally {
      clearTimeout(timer);
    }

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location) {
        throw new Error(`Redirection HTTP ${response.status} sans en-tête Location.`);
      }
      if (hop === maxRedirects) {
        throw new Error('Trop de redirections HTTP lors du chargement de l’URL.');
      }
      currentUrl = new URL(location, currentUrl).toString();
      continue;
    }

    if (!response.ok) {
      throw new Error(`L’URL cible a répondu avec le statut HTTP ${response.status}.`);
    }

    const contentType = (response.headers.get('content-type') || '').toLowerCase();
    if (
      contentType &&
      !contentType.includes('text/html') &&
      !contentType.includes('application/xhtml+xml') &&
      !contentType.includes('text/plain')
    ) {
      throw new Error(`Type de contenu non pris en charge pour l’URL (${contentType}).`);
    }

    const arrayBuffer = await response.arrayBuffer();
    if (arrayBuffer.byteLength > maxHtmlBytes) {
      throw new Error('La page HTML distante dépasse la taille maximale autorisée (1 Mo).');
    }

    const html = Buffer.from(arrayBuffer).toString('utf8');
    if (!html.trim()) {
      throw new Error('La page distante est vide.');
    }

    return {
      html,
      finalUrl: currentUrl,
      title: extractHtmlTitle(html),
    };
  }

  throw new Error('Impossible de résoudre l’URL cible.');
}
