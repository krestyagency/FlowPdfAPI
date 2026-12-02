import dns from 'node:dns/promises';
import net from 'node:net';

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'ip6-localhost',
  'ip6-loopback',
  'metadata.google.internal',
  'metadata.goog',
]);

export function isPrivateOrReservedIp(ip: string): boolean {
  const cleanIp = ip.replace(/^\[|\]$/g, '').toLowerCase();

  // IPv4-mapped IPv6 addresses like ::ffff:127.0.0.1
  if (cleanIp.startsWith('::ffff:')) {
    const v4Part = cleanIp.slice(7);
    if (net.isIPv4(v4Part)) {
      return isPrivateOrReservedIp(v4Part);
    }
  }

  if (net.isIPv4(cleanIp)) {
    const parts = cleanIp.split('.').map((n) => Number.parseInt(n, 10));
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;

    if (a === 0) return true; // 0.0.0.0/8
    if (a === 10) return true; // 10.0.0.0/8 (RFC1918)
    if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 (CGNAT)
    if (a === 127) return true; // 127.0.0.0/8 (loopback)
    if (a === 169 && b === 254) return true; // 169.254.0.0/16 (link-local & cloud metadata)
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 (RFC1918)
    if (a === 192 && b === 0 && parts[2] === 0) return true; // 192.0.0.0/24
    if (a === 192 && b === 168) return true; // 192.168.0.0/16 (RFC1918)
    if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15 benchmarking
    if (a >= 224) return true; // Multicast & reserved
    return false;
  }

  if (net.isIPv6(cleanIp)) {
    if (cleanIp === '::' || cleanIp === '::1') return true;
    if (cleanIp.startsWith('fc') || cleanIp.startsWith('fd')) return true; // ULA fc00::/7
    if (cleanIp.startsWith('fe80') || cleanIp.startsWith('fe90') || cleanIp.startsWith('fea0') || cleanIp.startsWith('feb0')) {
      return true; // Link-local fe80::/10
    }
    if (cleanIp.startsWith('ff')) return true; // Multicast
    return false;
  }

  return true;
}

export function isSafeDataImageUrl(rawUrl: string): boolean {
  return /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=\s]+$/i.test(rawUrl.trim());
}

export function validateExternalUrlSyntax(rawUrl: string): { allowed: boolean; reason?: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed) return { allowed: false, reason: 'URL vide' };

  if (trimmed.toLowerCase().startsWith('data:')) {
    if (isSafeDataImageUrl(trimmed)) {
      return { allowed: true };
    }
    return { allowed: false, reason: 'Type data: non autorisé (seules les images base64 sont admises)' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { allowed: false, reason: 'URL invalide' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { allowed: false, reason: `Protocole non autorisé : ${parsed.protocol}` };
  }

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) {
    return { allowed: false, reason: 'Nom d’hôte manquant' };
  }

  if (
    BLOCKED_HOSTNAMES.has(host) ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.localhost')
  ) {
    return { allowed: false, reason: `Hôte interne interdit : ${host}` };
  }

  if (net.isIP(host) && isPrivateOrReservedIp(host)) {
    return { allowed: false, reason: `Adresse IP privée ou réservée interdite : ${host}` };
  }

  return { allowed: true };
}

export async function assertSafeUrlAsync(rawUrl: string): Promise<void> {
  const syntaxCheck = validateExternalUrlSyntax(rawUrl);
  if (!syntaxCheck.allowed) {
    throw new Error(`Ressource bloquée (SSRF) : ${syntaxCheck.reason}`);
  }

  const trimmed = rawUrl.trim();
  if (trimmed.toLowerCase().startsWith('data:')) {
    return;
  }

  const parsed = new URL(trimmed);
  const host = parsed.hostname.replace(/^\[|\]$/g, '');
  if (net.isIP(host)) {
    if (isPrivateOrReservedIp(host)) {
      throw new Error(`Adresse IP privée interdite : ${host}`);
    }
    return;
  }

  try {
    const records = await dns.lookup(host, { all: true });
    for (const rec of records) {
      if (isPrivateOrReservedIp(rec.address)) {
        throw new Error(`Résolution DNS vers une adresse privée bloquée (${rec.address})`);
      }
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('bloquée')) {
      throw err;
    }
    throw new Error(`Impossible de résoudre l’hôte externe : ${host}`);
  }
}

export function scanHtmlForBlockedUrls(html: string): string[] {
  const blocked: string[] = [];
  const attrRegex = /(?:src|href|action|poster)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;
  let match: RegExpExecArray | null;
  while ((match = attrRegex.exec(html)) !== null) {
    const candidate = (match[1] ?? match[2] ?? '').trim();
    if (!candidate || candidate.startsWith('#') || candidate.startsWith('mailto:')) continue;
    const check = validateExternalUrlSyntax(candidate);
    if (!check.allowed) {
      blocked.push(`${candidate} (${check.reason})`);
    }
  }

  const cssUrlRegex = /url\(\s*(?:"([^"]*)"|'([^']*)'|([^)"'\s]+))\s*\)/gi;
  while ((match = cssUrlRegex.exec(html)) !== null) {
    const candidate = (match[1] ?? match[2] ?? match[3] ?? '').trim();
    if (!candidate) continue;
    const check = validateExternalUrlSyntax(candidate);
    if (!check.allowed) {
      blocked.push(`${candidate} (${check.reason})`);
    }
  }

  return blocked;
}
