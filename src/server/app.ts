import fs from 'node:fs';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.ts';
import { errorHandler } from './middleware/errorHandler.ts';
import { createRouter } from './routes/index.ts';
import { CANONICAL_ORIGIN, normalizeSeoPath, resolveSeoMeta } from './seo/seoConfig.ts';
import { logger } from './utils/logger.ts';
import { injectSeoIntoHtml, isPrivateNoIndexPath } from './utils/seoRenderer.ts';

function resolveDistDir(): string | null {
  const candidates = [
    path.resolve(process.cwd(), 'dist'),
    path.resolve(import.meta.dirname, '../../dist'),
  ];
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, 'index.html'))) {
      return dir;
    }
  }
  return null;
}

function isKnownAppRoute(pathname: string): boolean {
  const normalized = normalizeSeoPath(pathname);
  if (resolveSeoMeta(normalized).indexable) return true;
  if (/^\/(dashboard\/)?templates\/[^/]+\/edit$/.test(normalized)) return true;
  const knownNonIndexable = new Set([
    '/login',
    '/connexion',
    '/register',
    '/inscription',
    '/dashboard',
    '/dashboard/templates',
    '/dashboard/templates/new',
    '/dashboard/generate',
    '/dashboard/batches',
    '/dashboard/history',
    '/dashboard/subscription',
    '/dashboard/settings',
    '/dashboard/admin',
    '/dashboard/api-docs',
    '/templates',
    '/templates/new',
    '/generate',
    '/batches',
    '/history',
    '/subscription',
    '/settings',
    '/admin',
    '/api-docs',
    '/app',
    '/error-500',
  ]);
  return knownNonIndexable.has(normalized);
}

export function createApp(options?: { serveSpa?: boolean }) {
  const app = express();

  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(
    helmet({
      contentSecurityPolicy: false, // Handled cleanly for Vite SPA + PDF iframe preview
      frameguard: false, // Allow AI Studio preview iframe embedding
      crossOriginEmbedderPolicy: false,
      crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
    })
  );

  const allowedOrigins = env.corsOrigin
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
        if (origin === env.appUrl) {
          return callback(null, true);
        }
        return callback(new Error('Origine non autorisée par la politique CORS'));
      },
      credentials: true,
    })
  );

  // SEO middleware: canonical host redirect (www -> apex), trailing-slash cleanup, and X-Robots-Tag
  app.use((req, res, next) => {
    const isReadMethod = req.method === 'GET' || req.method === 'HEAD';
    const rawHost = String(req.headers.host || '').split(':')[0].toLowerCase();

    if (
      isReadMethod &&
      !req.path.startsWith('/api/') &&
      !req.path.startsWith('/health') &&
      rawHost.startsWith('www.')
    ) {
      return res.redirect(301, `${CANONICAL_ORIGIN}${req.originalUrl}`);
    }

    if (
      isReadMethod &&
      req.path.length > 1 &&
      req.path.endsWith('/') &&
      !req.path.startsWith('/api/') &&
      !req.path.startsWith('/assets/') &&
      !req.path.startsWith('/health')
    ) {
      const cleanPath = req.path.replace(/\/+$/, '') || '/';
      const queryIndex = req.originalUrl.indexOf('?');
      const querySuffix = queryIndex >= 0 ? req.originalUrl.slice(queryIndex) : '';
      return res.redirect(301, `${cleanPath}${querySuffix}`);
    }

    if (isReadMethod && normalizeSeoPath(req.path) === '/fonctionnalites') {
      const queryIndex = req.originalUrl.indexOf('?');
      const querySuffix = queryIndex >= 0 ? req.originalUrl.slice(queryIndex) : '';
      return res.redirect(301, `/${querySuffix}`);
    }

    if (isPrivateNoIndexPath(req.path)) {
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    }

    next();
  });

  app.use(cookieParser());
  app.use(
    express.json({
      limit: '2mb',
      verify: (req, _res, buf) => {
        (req as express.Request & { rawBody?: Buffer }).rawBody = buf;
      },
    })
  );
  app.use(express.urlencoded({ extended: false, limit: '256kb' }));

  app.use(createRouter());

  if (options?.serveSpa) {
    const distDir = resolveDistDir();
    if (distDir) {
      const indexHtmlPath = path.join(distDir, 'index.html');
      const indexTemplate = fs.readFileSync(indexHtmlPath, 'utf8');

      app.use(
        express.static(distDir, {
          index: false, // Force "/" through our SEO/prerender handler below
          setHeaders: (res, filePath) => {
            if (filePath.includes(`${path.sep}assets${path.sep}`)) {
              res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
            } else if (/\.(png|svg|ico|webp|avif|woff2)$/i.test(filePath)) {
              res.setHeader('Cache-Control', 'public, max-age=604800');
            }
          },
        })
      );

      app.get('*', (req, res, next) => {
        if (
          req.path === '/api' ||
          req.path.startsWith('/api/') ||
          req.path === '/health' ||
          req.path.startsWith('/health/')
        ) {
          return next();
        }
        if (req.path.startsWith('/assets/')) {
          return res.status(404).send('Not Found');
        }

        const statusCode = isKnownAppRoute(req.path) ? 200 : 404;
        if (statusCode === 404) {
          res.setHeader('X-Robots-Tag', 'noindex, nofollow');
        }
        res.setHeader('Cache-Control', 'no-cache');
        const html = injectSeoIntoHtml(indexTemplate, req.path, CANONICAL_ORIGIN);
        res.status(statusCode).type('text/html; charset=utf-8').send(html);
      });
    } else {
      logger.warn('Build frontend dist/index.html introuvable — exécutez "npm run build"');
    }
  }

  app.use(errorHandler);

  return app;
}
