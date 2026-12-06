const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function escapeHtml(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function resolvePath(context: unknown, rawPath: string): unknown {
  const path = rawPath.trim();
  if (!path || path === 'this' || path === '.') return context;
  const clean = path.startsWith('this.') ? path.slice(5) : path;
  let current: unknown = context;
  for (const segment of clean.split('.')) {
    if (FORBIDDEN_KEYS.has(segment)) return undefined;
    if (current === null || current === undefined || typeof current !== 'object') return undefined;
    if (!Object.prototype.hasOwnProperty.call(current, segment)) return undefined;
    current = (current as Record<string, unknown>)[segment];
  }
  return current;
}

function renderBlock(template: string, scope: unknown, rootData: unknown, depth = 0): string {
  if (depth > 8) return template;

  let out = template.replace(
    /\{\{#each\s+([a-zA-Z0-9_.]+)\s*\}\}([\s\S]*?)\{\{\/each\}\}/g,
    (_full, keyPath: string, inner: string) => {
      const list = resolvePath(scope, keyPath) ?? resolvePath(rootData, keyPath);
      if (!Array.isArray(list)) return '';
      return list
        .slice(0, 100)
        .map((item) => {
          const itemScope =
            item && typeof item === 'object' && !Array.isArray(item)
              ? { ...(item as Record<string, unknown>), this: item }
              : { this: item };
          return renderBlock(inner, itemScope, rootData, depth + 1);
        })
        .join('');
    }
  );

  out = out.replace(
    /\{\{#if\s+([a-zA-Z0-9_.]+)\s*\}\}([\s\S]*?)\{\{\/if\}\}/g,
    (_full, keyPath: string, inner: string) => {
      const val = resolvePath(scope, keyPath) ?? resolvePath(rootData, keyPath);
      const truthy = Array.isArray(val) ? val.length > 0 : Boolean(val);
      return truthy ? renderBlock(inner, scope, rootData, depth + 1) : '';
    }
  );

  out = out.replace(/\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g, (_full, keyPath: string) => {
    const val = resolvePath(scope, keyPath) ?? resolvePath(rootData, keyPath);
    if (val === undefined || val === null) return '';
    if (typeof val === 'object') return escapeHtml(JSON.stringify(val));
    return escapeHtml(val);
  });

  return out;
}

function stripUnsafeHtml(html: string): string {
  return html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
}

export function buildTemplatePreviewHtml(tpl: {
  htmlContent: string;
  cssContent: string;
  sampleJson: Record<string, unknown>;
  orientation?: 'portrait' | 'landscape';
}): string {
  const data = tpl.sampleJson || {};
  const body = stripUnsafeHtml(renderBlock(tpl.htmlContent, data, data, 0));
  const safeCss = (tpl.cssContent || '').replace(/<\/style/gi, '');
  const pad = tpl.orientation === 'landscape' ? '24px 30px' : '28px 34px';

  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <style>
    html, body { background: #ffffff; margin: 0; padding: ${pad}; overflow: hidden; box-sizing: border-box; }
    ${safeCss}
  </style>
</head>
<body>${body}</body>
</html>`;
}
