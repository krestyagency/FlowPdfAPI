const REDACT_KEYS = new Set([
  'password',
  'passwordhash',
  'password_hash',
  'secret',
  'jwtsecret',
  'jwt_secret',
  'apikey',
  'api_key',
  'keyhash',
  'key_hash',
  'token',
  'authorization',
  'cookie',
  'database_url',
  'databaseurl',
]);

function sanitizeValue(value: unknown, depth = 0): unknown {
  if (depth > 4) return '[TRUNCATED]';
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') {
    if (value.startsWith('Bearer ') || value.startsWith('fpdf_live_')) {
      return '[REDACTED]';
    }
    if (value.startsWith('postgres://') || value.startsWith('postgresql://')) {
      return 'postgresql://[REDACTED]';
    }
    return value;
  }
  if (Array.isArray(value)) {
    return value.slice(0, 20).map((item) => sanitizeValue(item, depth + 1));
  }
  if (typeof value === 'object') {
    const output: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (REDACT_KEYS.has(key.toLowerCase())) {
        output[key] = '[REDACTED]';
      } else {
        output[key] = sanitizeValue(val, depth + 1);
      }
    }
    return output;
  }
  return value;
}

function writeLog(level: 'INFO' | 'WARN' | 'ERROR', message: string, meta?: Record<string, unknown>) {
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    message,
    ...(meta ? { meta: sanitizeValue(meta) } : {}),
  };
  const line = JSON.stringify(entry);
  if (level === 'ERROR') {
    console.error(line);
  } else if (level === 'WARN') {
    console.warn(line);
  } else {
    console.log(line);
  }
}

export const logger = {
  info: (message: string, meta?: Record<string, unknown>) => writeLog('INFO', message, meta),
  warn: (message: string, meta?: Record<string, unknown>) => writeLog('WARN', message, meta),
  error: (message: string, meta?: Record<string, unknown>) => writeLog('ERROR', message, meta),
};
