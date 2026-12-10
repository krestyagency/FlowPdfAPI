import crypto from 'node:crypto';
import path from 'node:path';
import dotenv from 'dotenv';

dotenv.config();

const parsePositiveInt = (value: string | undefined, fallback: number): number => {
  if (!value) return fallback;
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

let ephemeralJwtSecret: string | null = null;

function isAuthRequired(): boolean {
  return process.env.AUTH_REQUIRED === 'true';
}

function resolveJwtSecret(): string {
  const configured = process.env.JWT_SECRET?.trim();
  if (configured && configured.length >= 16) {
    return configured;
  }
  if (process.env.NODE_ENV === 'production' && isAuthRequired()) {
    throw new Error('JWT_SECRET must be set to at least 16 characters in production.');
  }
  if (!ephemeralJwtSecret) {
    ephemeralJwtSecret = crypto.randomBytes(32).toString('hex');
  }
  return ephemeralJwtSecret;
}

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  get authRequired(): boolean {
    return isAuthRequired();
  },
  port: parsePositiveInt(process.env.PORT, 3000),
  get appUrl(): string {
    return (process.env.APP_URL || 'http://localhost:3000').replace(/\/+$/, '');
  },
  apiUrl: (process.env.API_URL || 'http://localhost:3000/api/v1').replace(/\/+$/, ''),
  corsOrigin: process.env.CORS_ORIGIN || '',
  databaseUrl: process.env.DATABASE_URL?.trim() || '',
  get jwtSecret(): string {
    return resolveJwtSecret();
  },
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  storagePath: path.resolve(process.cwd(), process.env.STORAGE_PATH || './storage/pdfs'),
  pdfTtlHours: parsePositiveInt(process.env.PDF_TTL_HOURS, 24),
  pdfMaxSizeBytes: parsePositiveInt(process.env.PDF_MAX_SIZE_BYTES, 15 * 1024 * 1024),
  pdfEngine: (process.env.PDF_ENGINE || 'auto') as 'auto' | 'puppeteer' | 'pdfkit',
  puppeteerExecutablePath: process.env.PUPPETEER_EXECUTABLE_PATH?.trim() || '',
  rateLimitWindowMs: parsePositiveInt(process.env.RATE_LIMIT_WINDOW_MS, 60_000),
  rateLimitMaxRequests: parsePositiveInt(process.env.RATE_LIMIT_MAX_REQUESTS, 60),
  defaultMonthlyQuota: parsePositiveInt(process.env.DEFAULT_MONTHLY_QUOTA, 250),
  adminEmail: process.env.ADMIN_EMAIL?.trim().toLowerCase() || '',
  get googleClientId(): string {
    return process.env.GOOGLE_CLIENT_ID?.trim() || '';
  },
  get googleClientSecret(): string {
    return process.env.GOOGLE_CLIENT_SECRET?.trim() || '';
  },
  get googleRedirectUri(): string {
    return process.env.GOOGLE_REDIRECT_URI?.trim() || '';
  },
  get saspayApiKey(): string {
    return process.env.SASPAY_API_KEY?.trim() || '';
  },
  get saspayWebhookSecret(): string {
    return process.env.SASPAY_WEBHOOK_SECRET?.trim() || '';
  },
  get saspayBaseUrl(): string {
    return (process.env.SASPAY_BASE_URL?.trim() || 'https://api.saspay.me/api/v1').replace(/\/+$/, '');
  },
};

