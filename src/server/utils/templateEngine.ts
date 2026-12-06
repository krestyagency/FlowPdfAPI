import { expandDynamicCodeShortcodes } from './codeGenerator.ts';
import { scanHtmlForBlockedUrls, validateExternalUrlSyntax } from './ssrfGuard.ts';

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export interface WatermarkConfig {
  text: string;
  color: string;
  opacity: number;
  fontSize: number;
}

export type WatermarkInput =
  | string
  | {
      text?: string;
      color?: string;
      opacity?: number;
      fontSize?: number;
    }
  | null
  | undefined;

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

export function normalizeWatermark(input: WatermarkInput): WatermarkConfig | null {
  if (!input) return null;
  if (typeof input === 'string') {
    const cleanText = input.trim().slice(0, 64);
    if (!cleanText) return null;
    return {
      text: cleanText,
      color: '#0F766E',
      opacity: 0.12,
      fontSize: 64,
    };
  }

  const cleanText = typeof input.text === 'string' ? input.text.trim().slice(0, 64) : '';
  if (!cleanText) return null;

  const rawColor = typeof input.color === 'string' ? input.color.trim() : '';
  const color = /^#[0-9a-fA-F]{3,8}$/.test(rawColor) ? rawColor : '#0F766E';
  const rawOpacity = typeof input.opacity === 'number' && Number.isFinite(input.opacity)
    ? input.opacity
    : 0.12;
  const opacity = Math.min(0.45, Math.max(0.04, rawOpacity));
  const rawFontSize = typeof input.fontSize === 'number' && Number.isFinite(input.fontSize)
    ? input.fontSize
    : 64;
  const fontSize = Math.min(110, Math.max(24, Math.round(rawFontSize)));

  return { text: cleanText, color, opacity, fontSize };
}

function replaceBalancedEach(
  input: string,
  handler: (keyPath: string, inner: string) => string
): string {
  const openRe = /\{\{#each\s+([a-zA-Z0-9_.]+)\s*\}\}/g;
  const tagRe = /\{\{#each\s+[a-zA-Z0-9_.]+\s*\}\}|\{\{\/each\}\}/g;
  let result = '';
  let cursor = 0;

  while (cursor < input.length) {
    openRe.lastIndex = cursor;
    const openMatch = openRe.exec(input);
    if (!openMatch) {
      result += input.slice(cursor);
      break;
    }

    const startIdx = openMatch.index;
    const innerStart = startIdx + openMatch[0].length;
    tagRe.lastIndex = innerStart;

    let depth = 1;
    let closeStart = -1;
    let closeEnd = -1;
    let t: RegExpExecArray | null;
    while ((t = tagRe.exec(input)) !== null) {
      if (t[0].startsWith('{{#each')) {
        depth += 1;
      } else {
        depth -= 1;
        if (depth === 0) {
          closeStart = t.index;
          closeEnd = t.index + t[0].length;
          break;
        }
      }
    }

    if (closeStart === -1) {
      result += input.slice(cursor);
      break;
    }

    result += input.slice(cursor, startIdx);
    result += handler(openMatch[1], input.slice(innerStart, closeStart));
    cursor = closeEnd;
  }

  return result;
}

function renderTemplateBlock(template: string, scope: unknown, rootData: unknown, depth = 0): string {
  if (depth > 8) return template;

  // 1. Handle {{#each key}}...{{/each}} including nested loops
  let output = replaceBalancedEach(template, (keyPath, inner) => {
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
  });

  // 2. Handle {{#if key}}...{{/if}}
  output = output.replace(
    /\{\{#if\s+([a-zA-Z0-9_.]+)\s*\}\}([\s\S]*?)\{\{\/if\}\}/g,
    (_full, keyPath: string, inner: string) => {
      const val = resolveDataPath(scope, keyPath) ?? resolveDataPath(rootData, keyPath);
      const truthy = Array.isArray(val) ? val.length > 0 : Boolean(val);
      return truthy ? renderTemplateBlock(inner, scope, rootData, depth + 1) : '';
    }
  );

  // 3. Resolve unquoted variable arguments in {{qr path ...}} and {{barcode path ...}}
  output = output.replace(
    /\{\{\s*(qr|barcode)\s+([a-zA-Z0-9_.]+)([^}]*)\}\}/gi,
    (full, kind: string, keyPath: string, rest: string) => {
      const val = resolveDataPath(scope, keyPath) ?? resolveDataPath(rootData, keyPath);
      if (val === undefined || val === null || val === '') return '';
      const strVal =
        typeof val === 'object' ? JSON.stringify(val) : String(val);
      const escapedAttr = strVal.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
      return `{{${kind.toLowerCase()} "${escapedAttr}"${rest}}}`;
    }
  );

  // 4. Handle {{variable}} with strict HTML escaping (preserve pageNumber/totalPages tokens for headers/footers)
  output = output.replace(/\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g, (_full, keyPath: string) => {
    if (keyPath === 'pageNumber' || keyPath === 'totalPages') {
      return `{{${keyPath}}}`;
    }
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

function formatHeaderFooterTokens(html: string, forBrowserPreview: boolean): string {
  if (!html) return '';
  if (forBrowserPreview) {
    return html
      .replace(/\{\{\s*pageNumber\s*\}\}/g, '1')
      .replace(/\{\{\s*totalPages\s*\}\}/g, '1')
      .replace(/<span\b[^>]*class\s*=\s*["'][^"']*pageNumber[^"']*["'][^>]*>\s*<\/span>/gi, '1')
      .replace(/<span\b[^>]*class\s*=\s*["'][^"']*totalPages[^"']*["'][^>]*>\s*<\/span>/gi, '1');
  }
  return html
    .replace(/\{\{\s*pageNumber\s*\}\}/g, '<span class="pageNumber"></span>')
    .replace(/\{\{\s*totalPages\s*\}\}/g, '<span class="totalPages"></span>');
}

function buildPrintUtilityCss(watermark: WatermarkConfig | null): string {
  const baseHelpers = `
.page-break, .flowpdf-page-break { page-break-before: always; break-before: page; }
.avoid-break, .flowpdf-avoid-break { break-inside: avoid; page-break-inside: avoid; }
thead { display: table-header-group; }
tr { break-inside: avoid; page-break-inside: avoid; }
.flowpdf-qr, .flowpdf-barcode { vertical-align: middle; }`;

  if (!watermark) return baseHelpers.trim();

  return `${baseHelpers}
.flowpdf-watermark {
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%) rotate(-32deg);
  font-family: Arial, Helvetica, sans-serif;
  font-size: ${watermark.fontSize}px;
  font-weight: 800;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: ${watermark.color};
  opacity: ${watermark.opacity};
  white-space: nowrap;
  pointer-events: none;
  user-select: none;
  z-index: 9999;
}`.trim();
}

function buildWatermarkElement(watermark: WatermarkConfig | null): string {
  if (!watermark) return '';
  return `<div class="flowpdf-watermark" aria-hidden="true">${escapeHtml(watermark.text)}</div>`;
}

function assembleDocumentHtml(
  bodyHtml: string,
  css: string,
  watermark: WatermarkConfig | null,
  includePrintHelpers: boolean
): string {
  const helperCss = includePrintHelpers ? buildPrintUtilityCss(watermark) : '';
  const combinedCss = [helperCss, css].filter(Boolean).join('\n');
  const watermarkEl = buildWatermarkElement(watermark);

  const isFullHtmlDoc = /<html[\s>]/i.test(bodyHtml);
  if (isFullHtmlDoc) {
    let doc = combinedCss
      ? bodyHtml.replace(/<\/head>/i, `<style>${combinedCss}</style></head>`)
      : bodyHtml;
    if (watermarkEl) {
      if (/<body\b[^>]*>/i.test(doc)) {
        doc = doc.replace(/<body\b[^>]*>/i, (m) => `${m}\n${watermarkEl}`);
      } else {
        doc = `${watermarkEl}\n${doc}`;
      }
    }
    return doc;
  }

  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <style>${combinedCss}</style>
</head>
<body>
${watermarkEl}${bodyHtml}
</body>
</html>`;
}

export interface PrepareDocumentInput {
  html: string;
  css?: string;
  headerHtml?: string;
  footerHtml?: string;
  data?: Record<string, unknown>;
  skipInterpolation?: boolean;
  watermark?: WatermarkInput;
  showPageNumbers?: boolean;
  title?: string;
  forBrowserPreview?: boolean;
}

export interface PreparedDocumentOutput {
  bodyHtml: string;
  css: string;
  headerHtml: string;
  footerHtml: string;
  fullDocumentHtml: string;
  watermark: WatermarkConfig | null;
}

export function validateAndPrepareDocument(input: PrepareDocumentInput): PreparedDocumentOutput {
  const data = input.data ?? {};
  const shouldInterpolate = !input.skipInterpolation;
  const watermark = normalizeWatermark(input.watermark);

  const rawHtml = shouldInterpolate ? interpolateTemplate(input.html, data) : input.html;
  const rawHeader = input.headerHtml
    ? shouldInterpolate
      ? interpolateTemplate(input.headerHtml, data)
      : input.headerHtml
    : '';

  let rawFooter = input.footerHtml
    ? shouldInterpolate
      ? interpolateTemplate(input.footerHtml, data)
      : input.footerHtml
    : '';

  if (input.showPageNumbers && !rawFooter.trim()) {
    const safeTitle = escapeHtml(input.title?.trim() || 'Document PDF');
    rawFooter = `<div style="width:100%;font-family:Arial,Helvetica,sans-serif;font-size:8.5px;color:#59777C;padding:0 15mm;display:flex;align-items:center;justify-content:space-between;box-sizing:border-box;"><span>${safeTitle}</span><span>Page {{pageNumber}} / {{totalPages}}</span></div>`;
  }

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
  const headerHtml = formatHeaderFooterTokens(
    sanitizeHtml(rawHeader),
    Boolean(input.forBrowserPreview)
  );
  const footerHtml = formatHeaderFooterTokens(
    sanitizeHtml(rawFooter),
    Boolean(input.forBrowserPreview)
  );

  // Preserve exact <style>{css}</style> behavior when no watermark/page-break helpers are needed
  const includePrintHelpers = Boolean(
    watermark ||
      bodyHtml.includes('page-break') ||
      bodyHtml.includes('avoid-break') ||
      bodyHtml.includes('flowpdf-')
  );

  const fullDocumentHtml = assembleDocumentHtml(bodyHtml, css, watermark, includePrintHelpers);

  return { bodyHtml, css, headerHtml, footerHtml, fullDocumentHtml, watermark };
}

export async function prepareDocumentWithAssets(
  input: PrepareDocumentInput
): Promise<PreparedDocumentOutput> {
  const prepared = validateAndPrepareDocument(input);
  const [expandedBody, expandedHeader, expandedFooter] = await Promise.all([
    expandDynamicCodeShortcodes(prepared.bodyHtml),
    prepared.headerHtml ? expandDynamicCodeShortcodes(prepared.headerHtml) : Promise.resolve(''),
    prepared.footerHtml ? expandDynamicCodeShortcodes(prepared.footerHtml) : Promise.resolve(''),
  ]);

  const bodyChanged = expandedBody !== prepared.bodyHtml;
  const fullDocumentHtml = bodyChanged
    ? assembleDocumentHtml(
        expandedBody,
        prepared.css,
        prepared.watermark,
        Boolean(
          prepared.watermark ||
            expandedBody.includes('page-break') ||
            expandedBody.includes('avoid-break') ||
            expandedBody.includes('flowpdf-')
        )
      )
    : prepared.fullDocumentHtml;

  return {
    bodyHtml: expandedBody,
    css: prepared.css,
    headerHtml: expandedHeader,
    footerHtml: expandedFooter,
    fullDocumentHtml,
    watermark: prepared.watermark,
  };
}
