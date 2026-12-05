import fsSync from 'node:fs';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import PDFDocument from 'pdfkit';
import puppeteer, { type Browser, type Page } from 'puppeteer-core';
import { env } from '../config/env.ts';
import type { TemplateMargins } from '../db/schema.ts';
import { sanitizeErrorText } from './dbError.ts';
import { assertSafeUrlAsync } from './ssrfGuard.ts';
import { logger } from './logger.ts';
import type { WatermarkConfig } from './templateEngine.ts';

export type PdfEngineStage =
  | 'chromium_detect'
  | 'create_temp_profile'
  | 'puppeteer_launch'
  | 'create_page'
  | 'setup_request_interception'
  | 'set_content'
  | 'page_pdf'
  | 'cleanup_browser'
  | 'pdfkit_render'
  | 'size_limit';

export class PdfRenderError extends Error {
  stage: PdfEngineStage;
  chromiumPath: string | null;
  chromiumStderr: string | null;

  constructor(
    message: string,
    opts: {
      stage: PdfEngineStage;
      chromiumPath?: string | null;
      chromiumStderr?: string | null;
      cause?: unknown;
    }
  ) {
    super(message, { cause: opts.cause });
    this.name = 'PdfRenderError';
    this.stage = opts.stage;
    this.chromiumPath = opts.chromiumPath ?? null;
    this.chromiumStderr = opts.chromiumStderr ?? null;
  }
}

export interface PdfRenderOptions {
  bodyHtml: string;
  css: string;
  headerHtml?: string;
  footerHtml?: string;
  fullDocumentHtml: string;
  sourceUrl?: string;
  title: string;
  pageFormat: 'A4' | 'Letter' | 'Legal';
  orientation: 'portrait' | 'landscape';
  margins: TemplateMargins;
  watermark?: WatermarkConfig | null;
}

export interface PdfRenderResult {
  buffer: Buffer;
  pageCount: number;
  engine: 'puppeteer' | 'pdfkit';
  durationMs: number;
}

const CHROMIUM_BIN_NAMES = [
  'chromium',
  'google-chrome',
  'google-chrome-stable',
  'chromium-browser',
];

function isExecutableFile(candidate: string): boolean {
  try {
    const stat = fsSync.statSync(candidate);
    if (!stat.isFile()) return false;
    fsSync.accessSync(candidate, fsSync.constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

export function isSnapWrapper(candidate: string): boolean {
  try {
    const realTarget = fsSync.realpathSync(candidate);
    if (realTarget.includes('/snap/') || path.basename(realTarget) === 'snap') {
      return true;
    }
    const stat = fsSync.statSync(candidate);
    if (stat.isFile() && stat.size > 0 && stat.size < 8192) {
      const content = fsSync.readFileSync(candidate, 'utf8');
      if (content.startsWith('#!') && /\bsnap\b/i.test(content)) {
        return true;
      }
    }
    return false;
  } catch {
    return false;
  }
}

function isUsableChromiumBinary(candidate: string): boolean {
  return isExecutableFile(candidate) && !isSnapWrapper(candidate);
}

export function detectChromiumPath(): string | null {
  const configured = env.puppeteerExecutablePath || process.env.PUPPETEER_EXECUTABLE_PATH?.trim() || '';
  if (configured) {
    if (isUsableChromiumBinary(configured)) {
      return configured;
    }
    if (isExecutableFile(configured) && isSnapWrapper(configured)) {
      logger.warn('PUPPETEER_EXECUTABLE_PATH pointe vers un wrapper Snap ignoré', {
        configuredPath: configured,
      });
    } else {
      return null;
    }
  }

  const preferredStaticCandidates = [
    '/usr/bin/chromium',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
  ];

  for (const candidate of preferredStaticCandidates) {
    if (isUsableChromiumBinary(candidate)) {
      return candidate;
    }
  }

  const pathDirs = (process.env.PATH || '').split(path.delimiter).filter(Boolean);
  for (const dir of pathDirs) {
    for (const bin of CHROMIUM_BIN_NAMES) {
      const candidate = path.join(dir, bin);
      if (isUsableChromiumBinary(candidate)) {
        return candidate;
      }
    }
  }

  if (isUsableChromiumBinary('/usr/bin/chromium-browser')) {
    return '/usr/bin/chromium-browser';
  }

  return null;
}

function mmToPt(value: string, fallbackMm = 18): number {
  const match = /^(\d+(?:\.\d+)?)\s*(mm|cm|in|px)?$/i.exec(value.trim());
  if (!match) return fallbackMm * 2.83465;
  const num = Number.parseFloat(match[1]);
  const unit = (match[2] || 'mm').toLowerCase();
  if (unit === 'cm') return num * 28.3465;
  if (unit === 'in') return num * 72;
  if (unit === 'px') return num * 0.75;
  return num * 2.83465;
}

function stripNonBodyElements(html: string): string {
  return html
    .replace(/<!doctype[^>]*>/gi, '')
    .replace(/<head\b[^>]*>[\s\S]*?<\/head>/gi, '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<title\b[^>]*>[\s\S]*?<\/title>/gi, '');
}

function stripTags(html: string): string {
  return stripNonBodyElements(html)
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h1|h2|h3|h4|li|tr)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s+/g, '\n')
    .trim();
}

interface ParsedBlock {
  type: 'h1' | 'h2' | 'table' | 'list' | 'paragraph' | 'image';
  text?: string;
  rows?: string[][];
  items?: string[];
  imageBase64?: string;
  widthPx?: number;
}

function parseHtmlIntoBlocks(rawHtml: string): ParsedBlock[] {
  const html = stripNonBodyElements(rawHtml);
  const blocks: ParsedBlock[] = [];
  const tokenRegex =
    /<(h1|h2|h3|table|ul|ol|p|div)[^>]*>([\s\S]*?)<\/\1>|<img\b[^>]*src\s*=\s*["'](data:image\/png;base64,[A-Za-z0-9+/=\s]+)["'][^>]*\/?>/gi;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  // Simple block scanner keeping order
  while ((match = tokenRegex.exec(html)) !== null) {
    if (match.index > lastIndex) {
      const textBetween = stripTags(html.slice(lastIndex, match.index));
      if (textBetween) blocks.push({ type: 'paragraph', text: textBetween });
    }

    if (match[3]) {
      const base64Part = match[3].replace(/^data:image\/png;base64,/i, '').replace(/\s+/g, '');
      const widthMatch = /\bwidth\s*=\s*["']?(\d+)/i.exec(match[0]);
      blocks.push({
        type: 'image',
        imageBase64: base64Part,
        widthPx: widthMatch ? Number.parseInt(widthMatch[1], 10) : 96,
      });
      lastIndex = match.index + match[0].length;
      continue;
    }

    const tag = match[1].toLowerCase();
    const inner = match[2];

    if (tag === 'h1') {
      const t = stripTags(inner);
      if (t) blocks.push({ type: 'h1', text: t });
    } else if (tag === 'h2' || tag === 'h3') {
      const t = stripTags(inner);
      if (t) blocks.push({ type: 'h2', text: t });
    } else if (tag === 'table') {
      const rows: string[][] = [];
      const rowMatches = inner.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi);
      for (const rm of rowMatches) {
        const cols: string[] = [];
        const cellMatches = rm[1].matchAll(/<(?:th|td)[^>]*>([\s\S]*?)<\/(?:th|td)>/gi);
        for (const cm of cellMatches) {
          cols.push(stripTags(cm[1]).replace(/\n+/g, ' '));
        }
        if (cols.length) rows.push(cols);
      }
      if (rows.length) blocks.push({ type: 'table', rows });
    } else if (tag === 'ul' || tag === 'ol') {
      const items: string[] = [];
      const liMatches = inner.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi);
      for (const lm of liMatches) {
        const t = stripTags(lm[1]).replace(/\n+/g, ' ');
        if (t) items.push(t);
      }
      if (items.length) blocks.push({ type: 'list', items });
    } else if (
      tag === 'div' &&
      /<(?:h1|h2|h3|table|ul|ol|p|div|img)\b/i.test(inner)
    ) {
      blocks.push(...parseHtmlIntoBlocks(inner));
    } else if (tag === 'p' && /<img\b/i.test(inner)) {
      blocks.push(...parseHtmlIntoBlocks(inner));
    } else {
      const t = stripTags(inner);
      if (t) blocks.push({ type: 'paragraph', text: t });
    }
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < html.length) {
    const tail = stripTags(html.slice(lastIndex));
    if (tail) blocks.push({ type: 'paragraph', text: tail });
  }

  return blocks;
}

async function renderWithPdfKit(options: PdfRenderOptions): Promise<{ buffer: Buffer; pageCount: number }> {
  const marginTop = mmToPt(options.margins.top, 18);
  const marginRight = mmToPt(options.margins.right, 15);
  const marginBottom = mmToPt(options.margins.bottom, 18);
  const marginLeft = mmToPt(options.margins.left, 15);

  const doc = new PDFDocument({
    size: options.pageFormat.toUpperCase() as 'A4' | 'LETTER' | 'LEGAL',
    layout: options.orientation,
    margins: {
      top: marginTop,
      right: marginRight,
      bottom: marginBottom,
      left: marginLeft,
    },
    bufferPages: true,
    info: {
      Title: options.title,
      Producer: 'FlowPDF Engine',
      Creator: 'FlowPDF SaaS',
    },
  });

  const chunks: Buffer[] = [];
  doc.on('data', (chunk: Buffer) => chunks.push(chunk));

  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });

  const contentWidth = doc.page.width - marginLeft - marginRight;

  // Render header on first page if configured
  const headerText = options.headerHtml ? stripTags(options.headerHtml).replace(/\n+/g, ' · ') : '';
  if (headerText) {
    doc.font('Helvetica').fontSize(8.5).fillColor('#64748b').text(headerText, marginLeft, 18, {
      width: contentWidth,
      align: 'left',
    });
    doc.y = Math.max(doc.y, marginTop);
  }

  const blocks = parseHtmlIntoBlocks(options.bodyHtml);
  if (blocks.length === 0) {
    const fallbackText = stripTags(options.bodyHtml) || options.title;
    doc.font('Helvetica').fontSize(11).fillColor('#0f172a').text(fallbackText, { width: contentWidth });
  }

  for (const block of blocks) {
    if (block.type === 'h1' && block.text) {
      doc.moveDown(0.3);
      doc.font('Helvetica-Bold').fontSize(19).fillColor('#0f172a').text(block.text, {
        width: contentWidth,
      });
      doc
        .moveTo(marginLeft, doc.y + 4)
        .lineTo(marginLeft + contentWidth, doc.y + 4)
        .strokeColor('#cbd5e1')
        .lineWidth(1)
        .stroke();
      doc.moveDown(0.8);
    } else if (block.type === 'h2' && block.text) {
      doc.moveDown(0.5);
      doc.font('Helvetica-Bold').fontSize(13).fillColor('#1e293b').text(block.text, {
        width: contentWidth,
      });
      doc.moveDown(0.3);
    } else if (block.type === 'paragraph' && block.text) {
      doc.font('Helvetica').fontSize(10.5).fillColor('#334155').text(block.text, {
        width: contentWidth,
        lineGap: 3,
      });
      doc.moveDown(0.5);
    } else if (block.type === 'list' && block.items) {
      for (const item of block.items) {
        doc.font('Helvetica').fontSize(10.5).fillColor('#334155').text(`•  ${item}`, {
          width: contentWidth,
          indent: 8,
          lineGap: 2,
        });
      }
      doc.moveDown(0.5);
    } else if (block.type === 'table' && block.rows && block.rows.length > 0) {
      doc.moveDown(0.4);
      const colCount = Math.max(...block.rows.map((r) => r.length));
      const colWidth = contentWidth / colCount;
      block.rows.forEach((row, rIdx) => {
        if (doc.y > doc.page.height - marginBottom - 36) {
          doc.addPage();
        }
        const rowY = doc.y;
        const isHeader = rIdx === 0;
        if (isHeader) {
          doc.rect(marginLeft, rowY - 2, contentWidth, 20).fill('#f1f5f9');
        }
        row.forEach((cell, cIdx) => {
          doc
            .font(isHeader ? 'Helvetica-Bold' : 'Helvetica')
            .fontSize(9.5)
            .fillColor(isHeader ? '#0f172a' : '#334155')
            .text(cell, marginLeft + cIdx * colWidth + 4, rowY + 3, {
              width: colWidth - 8,
              align: cIdx > 0 && row.length > 2 ? 'right' : 'left',
              lineBreak: false,
              ellipsis: true,
            });
        });
        doc.y = rowY + 20;
        doc
          .moveTo(marginLeft, doc.y)
          .lineTo(marginLeft + contentWidth, doc.y)
          .strokeColor('#e2e8f0')
          .lineWidth(0.5)
          .stroke();
      });
      doc.moveDown(0.8);
    } else if (block.type === 'image' && block.imageBase64) {
      try {
        const imgBuffer = Buffer.from(block.imageBase64, 'base64');
        const fitWidth = Math.min(contentWidth, Math.max(48, (block.widthPx ?? 96) * 0.75));
        if (doc.y > doc.page.height - marginBottom - fitWidth - 16) {
          doc.addPage();
        }
        doc.image(imgBuffer, { fit: [fitWidth, fitWidth] });
        doc.moveDown(0.5);
      } catch {
        // Ignore malformed inline image safely
      }
    }
  }

  // Add watermark + footer + pagination on all pages
  const range = doc.bufferedPageRange();
  const totalPages = range.count;
  const rawFooter = options.footerHtml ? stripTags(options.footerHtml).replace(/\n+/g, ' ') : '';

  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);
    if (options.watermark?.text) {
      doc.save();
      const cx = doc.page.width / 2;
      const cy = doc.page.height / 2;
      doc
        .opacity(options.watermark.opacity)
        .rotate(-32, { origin: [cx, cy] })
        .font('Helvetica-Bold')
        .fontSize(Math.min(72, Math.max(24, options.watermark.fontSize * 0.8)))
        .fillColor(options.watermark.color)
        .text(options.watermark.text.toUpperCase(), cx - 220, cy - 28, {
          width: 440,
          align: 'center',
          lineBreak: false,
        });
      doc.restore();
    }
    const footerY = doc.page.height - Math.max(24, marginBottom - 18);
    const pageLabel = `Page ${i + 1} / ${totalPages}`;
    const footerDisplay = rawFooter
      ? `${rawFooter.replace(/\/\s*$/, '').trim()} · ${pageLabel}`
      : `${options.title} · ${pageLabel}`;
    doc.font('Helvetica').fontSize(8.5).fillColor('#64748b').text(footerDisplay, marginLeft, footerY, {
      width: contentWidth,
      align: 'right',
      lineBreak: false,
    });
  }

  doc.end();
  const buffer = await done;
  return { buffer, pageCount: totalPages };
}

async function closeBrowserSafely(browser: Browser | null, page: Page | null): Promise<void> {
  if (page) {
    try {
      if (!page.isClosed()) {
        await page.close();
      }
    } catch {
      // Ignore page close errors during cleanup
    }
  }
  if (!browser) return;

  const child = browser.process();
  let timer: NodeJS.Timeout | null = null;
  try {
    await Promise.race([
      browser.close(),
      new Promise<void>((resolve) => {
        timer = setTimeout(() => {
          try {
            child?.kill('SIGKILL');
          } catch {
            // Ignore process kill error
          }
          resolve();
        }, 5_000);
        timer.unref();
      }),
    ]);
  } catch {
    try {
      child?.kill('SIGKILL');
    } catch {
      // Ignore process kill error
    }
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function renderWithPuppeteer(
  executablePath: string,
  options: PdfRenderOptions,
  onStage?: (stage: PdfEngineStage) => void
): Promise<{ buffer: Buffer; pageCount: number }> {
  let stage: PdfEngineStage = 'create_temp_profile';
  onStage?.(stage);

  let userDataDir: string | null = null;
  let browser: Browser | null = null;
  let page: Page | null = null;
  let stderrTail = '';

  const resolvedExecutablePath =
    executablePath || process.env.PUPPETEER_EXECUTABLE_PATH || '/usr/bin/chromium';

  try {
    userDataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'flowpdf-chrome-'));

    stage = 'puppeteer_launch';
    onStage?.(stage);
    browser = await puppeteer.launch({
      executablePath: resolvedExecutablePath,
      headless: true,
      userDataDir,
      env: {
        ...process.env,
        HOME: userDataDir,
        XDG_CONFIG_HOME: userDataDir,
        XDG_CACHE_HOME: userDataDir,
      },
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu',
        '--disable-software-rasterizer',
        '--disable-breakpad',
        '--disable-crash-reporter',
        '--no-first-run',
        '--no-default-browser-check',
        '--disable-extensions',
        '--disable-background-networking',
        '--disable-sync',
        '--mute-audio',
        '--hide-scrollbars',
      ],
    });

    const proc = browser.process();
    if (proc?.stderr) {
      proc.stderr.on('data', (chunk: Buffer | string) => {
        const text = typeof chunk === 'string' ? chunk : chunk.toString('utf8');
        stderrTail = (stderrTail + text).slice(-4096);
      });
    }

    stage = 'create_page';
    onStage?.(stage);
    page = await browser.newPage();

    stage = 'setup_request_interception';
    onStage?.(stage);
    // Prevent arbitrary script execution inside templates
    await page.setJavaScriptEnabled(false);

    // Block all SSRF / internal network requests
    await page.setRequestInterception(true);
    page.on('request', async (req) => {
      try {
        if (req.isInterceptResolutionHandled()) return;
        const url = req.url();
        if (url === 'about:blank' || url === 'about:srcdoc' || url.startsWith('data:image/')) {
          await req.continue();
          return;
        }
        try {
          await assertSafeUrlAsync(url);
          if (!req.isInterceptResolutionHandled()) {
            await req.continue();
          }
        } catch (err) {
          logger.warn('Requête bloquée lors du rendu Puppeteer (SSRF)', {
            url: sanitizeErrorText(url),
            reason: err instanceof Error ? err.message : 'blocked',
          });
          if (!req.isInterceptResolutionHandled()) {
            await req.abort('accessdenied');
          }
        }
      } catch {
        // Ignore late request events after page close or timeout
      }
    });

    stage = 'set_content';
    onStage?.(stage);
    if (options.sourceUrl) {
      await page.goto(options.sourceUrl, { waitUntil: 'load', timeout: 20_000 });
      await assertSafeUrlAsync(page.url());
      if (options.css) {
        await page.addStyleTag({ content: options.css });
      }
    } else {
      await page.setContent(options.fullDocumentHtml, { waitUntil: 'load', timeout: 15_000 });
    }

    stage = 'page_pdf';
    onStage?.(stage);
    const hasHeaderFooter = Boolean(options.headerHtml || options.footerHtml);
    const pdfUint8 = await page.pdf({
      format: options.pageFormat,
      landscape: options.orientation === 'landscape',
      printBackground: true,
      displayHeaderFooter: hasHeaderFooter,
      headerTemplate: options.headerHtml || '<span></span>',
      footerTemplate: options.footerHtml || '<span></span>',
      margin: options.margins,
      timeout: 20_000,
    });

    const buffer = Buffer.from(pdfUint8);
    // Estimate page count from PDF /Type /Page markers
    const matches = buffer.toString('latin1').match(/\/Type\s*\/Page\b/g);
    const pageCount = Math.max(1, matches ? matches.length : 1);
    return { buffer, pageCount };
  } catch (err) {
    if (err instanceof PdfRenderError) throw err;
    const message = sanitizeErrorText(err instanceof Error ? err.message : String(err));
    throw new PdfRenderError(`Échec Puppeteer à l’étape "${stage}" : ${message}`, {
      stage,
      chromiumPath: resolvedExecutablePath,
      chromiumStderr: stderrTail ? sanitizeErrorText(stderrTail) : null,
      cause: err,
    });
  } finally {
    onStage?.('cleanup_browser');
    await closeBrowserSafely(browser, page);
    if (userDataDir) {
      await fs.rm(userDataDir, { recursive: true, force: true }).catch((rmErr) => {
        logger.warn('Impossible de supprimer le profil temporaire Chromium', {
          error: rmErr instanceof Error ? rmErr.message : String(rmErr),
        });
      });
    }
  }
}

export async function renderPdfBuffer(
  options: PdfRenderOptions,
  onStage?: (stage: PdfEngineStage) => void
): Promise<PdfRenderResult> {
  const start = Date.now();
  onStage?.('chromium_detect');
  const chromiumPath = detectChromiumPath();

  const shouldUsePuppeteer =
    env.pdfEngine === 'puppeteer' || (env.pdfEngine === 'auto' && Boolean(chromiumPath));

  let result: { buffer: Buffer; pageCount: number };
  let engine: 'puppeteer' | 'pdfkit';

  if (shouldUsePuppeteer) {
    if (!chromiumPath) {
      throw new PdfRenderError('PDF_ENGINE=puppeteer configuré mais aucun binaire Chromium détecté.', {
        stage: 'chromium_detect',
        chromiumPath: null,
      });
    }
    result = await renderWithPuppeteer(chromiumPath, options, onStage);
    engine = 'puppeteer';
  } else {
    onStage?.('pdfkit_render');
    result = await renderWithPdfKit(options);
    engine = 'pdfkit';
  }

  if (result.buffer.length > env.pdfMaxSizeBytes) {
    throw new PdfRenderError(
      `Le PDF généré (${result.buffer.length} octets) dépasse la limite maximale autorisée (${env.pdfMaxSizeBytes} octets).`,
      {
        stage: 'size_limit',
        chromiumPath,
      }
    );
  }

  return {
    buffer: result.buffer,
    pageCount: result.pageCount,
    engine,
    durationMs: Date.now() - start,
  };
}
