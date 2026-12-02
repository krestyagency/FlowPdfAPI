import fs from 'node:fs';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.ts';
import { errorHandler } from './middleware/errorHandler.ts';
import { createRouter } from './routes/index.ts';
import { logger } from './utils/logger.ts';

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

export function createApp(options?: { serveSpa?: boolean }) {
  const app = express();

  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(
    helmet({
      contentSecurityPolicy: false, // Handled cleanly for Vite SPA + PDF iframe preview
      frameguard: false, // Allow AI Studio preview iframe embedding
      crossOriginEmbedderPolicy: false,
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

  app.use(cookieParser());
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: false, limit: '256kb' }));

  app.use(createRouter());

  if (options?.serveSpa) {
    const distDir = resolveDistDir();
    if (distDir) {
      const indexHtmlPath = path.join(distDir, 'index.html');
      app.use(express.static(distDir));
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
        res.sendFile(indexHtmlPath);
      });
    } else {
      logger.warn('Build frontend dist/index.html introuvable — exécutez "npm run build"');
    }
  }

  app.use(errorHandler);

  return app;
}
