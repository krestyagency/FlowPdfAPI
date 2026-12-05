import QRCode from 'qrcode';
import bwipjs from 'bwip-js/node';

export type SupportedBarcodeFormat =
  | 'code128'
  | 'ean13'
  | 'upca'
  | 'code39'
  | 'datamatrix'
  | 'pdf417'
  | 'qrcode';

const SUPPORTED_BARCODE_FORMATS = new Set<SupportedBarcodeFormat>([
  'code128',
  'ean13',
  'upca',
  'code39',
  'datamatrix',
  'pdf417',
  'qrcode',
]);

export async function generateQrDataUri(rawValue: string, size = 112): Promise<string> {
  const value = rawValue.trim();
  if (!value) {
    throw new Error('La valeur du QR code ne peut pas être vide.');
  }
  if (value.length > 2048) {
    throw new Error('La valeur du QR code dépasse 2048 caractères.');
  }
  const safeWidth = Math.min(480, Math.max(48, Math.round(size)));
  return QRCode.toDataURL(value, {
    width: safeWidth,
    margin: 1,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#0B3137',
      light: '#FFFFFF',
    },
  });
}

export async function generateBarcodeDataUri(
  rawValue: string,
  rawFormat = 'code128',
  heightMm = 11
): Promise<string> {
  const value = rawValue.trim();
  if (!value) {
    throw new Error('La valeur du code-barres ne peut pas être vide.');
  }
  if (value.length > 512) {
    throw new Error('La valeur du code-barres dépasse 512 caractères.');
  }

  const normalizedFormat = rawFormat.toLowerCase().trim() as SupportedBarcodeFormat;
  const bcid: SupportedBarcodeFormat = SUPPORTED_BARCODE_FORMATS.has(normalizedFormat)
    ? normalizedFormat
    : 'code128';

  const safeHeight = Math.min(35, Math.max(5, Math.round(heightMm)));

  try {
    const pngBuffer = await bwipjs.toBuffer({
      bcid,
      text: value,
      scale: 2,
      height: safeHeight,
      includetext: bcid !== 'datamatrix' && bcid !== 'qrcode',
      textxalign: 'center',
      backgroundcolor: 'ffffff',
      barcolor: '0b3137',
      textcolor: '0b3137',
      paddingwidth: 4,
      paddingheight: 3,
    });
    return `data:image/png;base64,${pngBuffer.toString('base64')}`;
  } catch (err) {
    const reason = err instanceof Error ? err.message : 'Format invalide';
    throw new Error(`Code-barres "${bcid}" invalide pour "${value}" : ${reason}`);
  }
}

function unquoteToken(token: string): string {
  const trimmed = token.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed
      .slice(1, -1)
      .replace(/\\"/g, '"')
      .replace(/\\'/g, "'")
      .replace(/\\\\/g, '\\');
  }
  return trimmed;
}

function parseAttributes(rawAttrs: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const attrRegex = /([a-zA-Z0-9_]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s}]+))/g;
  let match: RegExpExecArray | null;
  while ((match = attrRegex.exec(rawAttrs)) !== null) {
    attrs[match[1].toLowerCase()] = match[2] ?? match[3] ?? match[4] ?? '';
  }
  return attrs;
}

export async function expandDynamicCodeShortcodes(html: string): Promise<string> {
  const tagRegex = /\{\{\s*(qr|barcode)\s+((?:"(?:\\.|[^"])*"|'(?:\\.|[^'])*'|[^\s}]+))([^}]*)\}\}/gi;
  const matches = [...html.matchAll(tagRegex)];
  if (matches.length === 0) return html;

  let result = '';
  let lastIndex = 0;

  // Cap total generated codes per document to protect CPU/memory
  const MAX_CODES = 50;
  let processed = 0;

  for (const m of matches) {
    const start = m.index ?? 0;
    result += html.slice(lastIndex, start);
    lastIndex = start + m[0].length;

    if (processed >= MAX_CODES) {
      continue;
    }
    processed += 1;

    const kind = m[1].toLowerCase();
    const rawVal = unquoteToken(m[2]);
    const attrs = parseAttributes(m[3] || '');

    if (!rawVal) {
      continue;
    }

    if (kind === 'qr') {
      const size = Number.parseInt(attrs.size || '110', 10);
      const safeSize = Number.isFinite(size) ? Math.min(360, Math.max(48, size)) : 110;
      const dataUri = await generateQrDataUri(rawVal, safeSize);
      result += `<img src="${dataUri}" alt="QR Code" width="${safeSize}" height="${safeSize}" class="flowpdf-qr" style="display:inline-block;width:${safeSize}px;height:${safeSize}px;border-radius:4px;" />`;
    } else {
      const format = attrs.format || attrs.type || 'code128';
      const heightPx = Number.parseInt(attrs.height || '44', 10);
      const safeHeightPx = Number.isFinite(heightPx) ? Math.min(140, Math.max(24, heightPx)) : 44;
      const heightMm = Math.round(safeHeightPx / 3.8);
      const dataUri = await generateBarcodeDataUri(rawVal, format, heightMm);
      result += `<img src="${dataUri}" alt="Code-barres" class="flowpdf-barcode" style="display:inline-block;max-width:100%;height:${safeHeightPx}px;width:auto;" />`;
    }
  }

  result += html.slice(lastIndex);
  return result;
}
