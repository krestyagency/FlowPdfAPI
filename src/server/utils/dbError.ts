const SCRYPT_RE = /\$scrypt\$[^\s"',)}\]]+/gi;
const BEARER_RE = /\bBearer\s+[A-Za-z0-9._-]+/gi;
const JWT_RE = /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g;
const API_KEY_RE = /\bfpdf_live_[A-Za-z0-9_-]+/g;
const PG_URI_RE = /postgres(?:ql)?:\/\/[^\s"',)}\]]+/gi;
const DRIZZLE_PARAMS_RE = /\n?params:\s*[\s\S]*$/i;

export interface SafeServerErrorInfo {
  name: string;
  message: string;
  causeMessage: string | null;
  pgCode: string | null;
  errno: string | null;
  syscall: string | null;
  fsPath: string | null;
  severity: string | null;
  schema: string | null;
  table: string | null;
  constraint: string | null;
  column: string | null;
  detail: string | null;
  hint: string | null;
  stack: string | null;
}

export function sanitizeErrorText(input: unknown): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(DRIZZLE_PARAMS_RE, '')
    .replace(SCRYPT_RE, '[REDACTED_HASH]')
    .replace(BEARER_RE, 'Bearer [REDACTED]')
    .replace(JWT_RE, '[REDACTED_JWT]')
    .replace(API_KEY_RE, 'fpdf_live_[REDACTED]')
    .replace(PG_URI_RE, 'postgresql://[REDACTED]')
    .trim();
}

interface PgLikeError {
  name?: string;
  message?: string;
  stack?: string;
  code?: string;
  errno?: string | number;
  syscall?: string;
  path?: string;
  severity?: string;
  schema?: string;
  table?: string;
  constraint?: string;
  column?: string;
  detail?: string;
  hint?: string;
  cause?: unknown;
}

export function findUnderlyingPgError(err: unknown): PgLikeError | null {
  let current: unknown = err;
  for (let depth = 0; depth < 5 && current && typeof current === 'object'; depth++) {
    const obj = current as PgLikeError;
    if (obj.code || obj.table || obj.constraint || obj.severity || obj.detail || obj.syscall) {
      return obj;
    }
    current = obj.cause;
  }
  return err && typeof err === 'object' ? (err as PgLikeError) : null;
}

export function extractSafeServerError(err: unknown): SafeServerErrorInfo {
  if (!err || typeof err !== 'object') {
    return {
      name: 'UnknownError',
      message: sanitizeErrorText(String(err || 'Erreur interne')),
      causeMessage: null,
      pgCode: null,
      errno: null,
      syscall: null,
      fsPath: null,
      severity: null,
      schema: null,
      table: null,
      constraint: null,
      column: null,
      detail: null,
      hint: null,
      stack: null,
    };
  }

  const root = err as PgLikeError;
  const pgErr = findUnderlyingPgError(err);
  const rootMsg = sanitizeErrorText(root.message || 'Erreur interne du serveur');
  const pgMsg = pgErr && pgErr !== root && pgErr.message ? sanitizeErrorText(pgErr.message) : null;

  const stackParts: string[] = [];
  if (typeof root.stack === 'string') {
    stackParts.push(sanitizeErrorText(root.stack));
  }
  if (pgErr && pgErr !== root && typeof pgErr.stack === 'string') {
    const causeStack = sanitizeErrorText(pgErr.stack);
    if (causeStack && !stackParts.includes(causeStack)) {
      stackParts.push(`Caused by: ${causeStack}`);
    }
  }

  return {
    name: root.name || 'Error',
    message: rootMsg,
    causeMessage: pgMsg && pgMsg !== rootMsg ? pgMsg : null,
    pgCode: typeof pgErr?.code === 'string' ? pgErr.code : null,
    errno:
      typeof pgErr?.errno === 'string' || typeof pgErr?.errno === 'number'
        ? String(pgErr.errno)
        : null,
    syscall: typeof pgErr?.syscall === 'string' ? pgErr.syscall : null,
    fsPath: typeof pgErr?.path === 'string' ? sanitizeErrorText(pgErr.path) : null,
    severity: typeof pgErr?.severity === 'string' ? pgErr.severity : null,
    schema: typeof pgErr?.schema === 'string' ? pgErr.schema : null,
    table: typeof pgErr?.table === 'string' ? pgErr.table : null,
    constraint: typeof pgErr?.constraint === 'string' ? pgErr.constraint : null,
    column: typeof pgErr?.column === 'string' ? pgErr.column : null,
    detail: typeof pgErr?.detail === 'string' ? sanitizeErrorText(pgErr.detail) : null,
    hint: typeof pgErr?.hint === 'string' ? sanitizeErrorText(pgErr.hint) : null,
    stack: stackParts.length > 0 ? stackParts.join('\n') : null,
  };
}
