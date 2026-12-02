import { scanHtmlForBlockedUrls, validateExternalUrlSyntax } from './ssrfGuard.ts';

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function escapeHtml(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function resolveDataPath(context: unknown, rawPath: string): unknown {
  const path = rawPath.trim();
  if (!path || path === 'this' || path === '.') return context;

  const cleanPath = path.startsWith('this.') ? path.slice(5) : path;
  const segments = cleanPath.split('.');
  let current: unknown = context;

  for (const segment of segments) {
    if (FORBIDDEN_KEYS.has(segment)) return undefined;
    if (current === null || current === undefined || typeof current !== 'object') {
      return undefined;
    }
    if (!Object.prototype.hasOwnProperty.call(current, segment)) {
      return undefined;
    }
    current = (current as Record<string, unknown>)[segment];
  }
  return current;
}

function renderTemplateBlock(template: string, scope: unknown, rootData: unknown, depth = 0): string {
  if (depth > 8) return template;

  // 1. Handle {{#each key}}...{{/each}}
  let output = template.replace(
    /\{\{#each\s+([a-zA-Z0-9_.]+)\s*\}\}([\s\S]*?)\{\{\/each\}\}/g,
    (_full, keyPath: string, inner: string) => {
      const list = resolveDataPath(scope, keyPath) ?? resolveDataPath(rootData, keyPath);
      if (!Array.isArray(list)) return '';
      return list
        .slice(0, 500)
        .map((item) => {
          const itemScope =
            item && typeof item === 'object' && !Array.isArray(item)
              ? { ...(item as Record<string, unknown>), this: item }
              : { this: item };
          return renderTemplateBlock(inner, itemScope, rootData, depth + 1);
        })
        .join('');
    }
  );

  // 2. Handle {{#if key}}...{{/if}}
  output = output.replace(
    /\{\{#if\s+([a-zA-Z0-9_.]+)\s*\}\}([\s\S]*?)\{\{\/if\}\}/g,
    (_full, keyPath: string, inner: string) => {
      const val = resolveDataPath(scope, keyPath) ?? resolveDataPath(rootData, keyPath);
      const truthy = Array.isArray(val) ? val.length > 0 : Boolean(val);
      return truthy ? renderTemplateBlock(inner, scope, rootData, depth + 1) : '';
    }
  );

  // 3. Handle {{variable}} with strict HTML escaping
  output = output.replace(/\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g, (_full, keyPath: string) => {
    const val = resolveDataPath(scope, keyPath) ?? resolveDataPath(rootData, keyPath);
    if (val === undefined || val === null) return '';
    if (typeof val === 'object') return escapeHtml(JSON.stringify(val));
    return escapeHtml(val);
  });

  return output;
}

export function interpolateTemplate(template: string, data: Record<string, unknown>): string {
  return renderTemplateBlock(template, data, data, 0);
}

export function sanitizeHtml(html: string): string {
  let clean = html;

  // Remove dangerous tags completely with their contents
  clean = clean.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
  clean = clean.replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe>/gi, '');
  clean = clean.replace(/<object\b[^>]*>[\s\S]*?<\/object>/gi, '');
  clean = clean.replace(/<embed\b[^>]*\/?>/gi, '');
  clean = clean.replace(/<applet\b[^>]*>[\s\S]*?<\/applet>/gi, '');
  clean = clean.replace(/<base\b[^>]*\/?>/gi, '');
  clean = clean.replace(/<meta\b[^>]*http-equiv[^>]*>/gi, '');
  clean = clean.replace(/<link\b[^>]*rel\s*=\s*["']?import["']?[^>]*>/gi, '');

  // Strip inline event handlers like onclick=, onload=, onerror=
  clean = clean.replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');

  // Strip javascript:, vbscript:, data:text/html in src/href/action
  clean = clean.replace(
    /(src|href|action|poster)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi,
    (full, attr: string, dq: string | undefined, sq: string | undefined) => {
      const url = (dq ?? sq ?? '').trim();
      if (!url || url.startsWith('#') || url.startsWith('mailto:')) return full;
      const check = validateExternalUrlSyntax(url);
      if (!check.allowed) {
        return `${attr}="about:blank"`;
      }
      return full;
    }
  );

  return clean;
}

export function sanitizeCss(css: string): string {
  let clean = css;
  clean = clean.replace(/@import\b[^;]*;?/gi, '');
  clean = clean.replace(/expression\s*\([^)]*\)/gi, '');
  clean = clean.replace(/-moz-binding\s*:[^;]*;?/gi, '');
  clean = clean.replace(/behavior\s*:[^;]*;?/gi, '');
  clean = clean.replace(
    /url\(\s*(?:"([^"]*)"|'([^']*)'|([^)"'\s]+))\s*\)/gi,
    (full, a: string | undefined, b: string | undefined, c: string | undefined) => {
      const candidate = (a ?? b ?? c ?? '').trim();
      const check = validateExternalUrlSyntax(candidate);
      return check.allowed ? full : 'none';
    }
  );
  return clean;
}

export function validateAndPrepareDocument(input: {
  html: string;
  css?: string;
  headerHtml?: string;
  footerHtml?: string;
  data?: Record<string, unknown>;
  skipInterpolation?: boolean;
}): {
  bodyHtml: string;
  css: string;
  headerHtml: string;
  footerHtml: string;
  fullDocumentHtml: string;
} {
  const data = input.data ?? {};
  const shouldInterpolate = !input.skipInterpolation;

  const rawHtml = shouldInterpolate ? interpolateTemplate(input.html, data) : input.html;
  const rawHeader = input.headerHtml
    ? shouldInterpolate
      ? interpolateTemplate(input.headerHtml, data)
      : input.headerHtml
    : '';
  const rawFooter = input.footerHtml
    ? shouldInterpolate
      ? interpolateTemplate(input.footerHtml, data)
      : input.footerHtml
    : '';
  const rawCss = input.css || '';

  const blockedUrls = [
    ...scanHtmlForBlockedUrls(rawHtml),
    ...scanHtmlForBlockedUrls(rawHeader),
    ...scanHtmlForBlockedUrls(rawFooter),
    ...scanHtmlForBlockedUrls(rawCss),
  ];

  if (blockedUrls.length > 0) {
    throw new Error(`URL interne ou dangereuse bloquée dans le document : ${blockedUrls[0]}`);
  }

  const bodyHtml = sanitizeHtml(rawHtml);
  const css = sanitizeCss(rawCss);
  const headerHtml = sanitizeHtml(rawHeader);
  const footerHtml = sanitizeHtml(rawFooter);

  const isFullHtmlDoc = /<html[\s>]/i.test(bodyHtml);
  const fullDocumentHtml = isFullHtmlDoc
    ? css
      ? bodyHtml.replace(/<\/head>/i, `<style>${css}</style></head>`)
      : bodyHtml
    : `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <style>${css}</style>
</head>
<body>
${bodyHtml}
</body>
</html>`;

  return { bodyHtml, css, headerHtml, footerHtml, fullDocumentHtml };
}
