import fs from 'node:fs';
import path from 'node:path';
import { createApp } from './src/server/app.ts';
import { env } from './src/server/config/env.ts';
import { isDatabaseConfigured } from './src/server/db/index.ts';
import { runMigrations } from './src/server/db/migrate.ts';
import { CANONICAL_ORIGIN } from './src/server/seo/seoConfig.ts';
import { extractSafeServerError } from './src/server/utils/dbError.ts';
import { logger } from './src/server/utils/logger.ts';
import { injectSeoIntoHtml } from './src/server/utils/seoRenderer.ts';
import { ensureStorageDir, startStorageCleanupScheduler } from './src/server/utils/storage.ts';

async function bootstrap() {
  await ensureStorageDir();

  if (isDatabaseConfigured()) {
    try {
      const res = await runMigrations();
      logger.info('Base de données PostgreSQL prête', res);
    } catch (err) {
      logger.error('Échec des migrations PostgreSQL au démarrage', {
        ...extractSafeServerError(err),
      });
    }
  } else {
    logger.warn('DATABASE_URL non configuré — stockage local de démonstration activé');
  }

  startStorageCleanupScheduler();

  const app = createApp({ serveSpa: env.isProduction });

  if (!env.isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });
    app.use(vite.middlewares);

    app.get('*', async (req, res, next) => {
      if (
        req.path === '/api' ||
        req.path.startsWith('/api/') ||
        req.path === '/health' ||
        req.path.startsWith('/health/') ||
        req.path === '/robots.txt' ||
        req.path === '/sitemap.xml'
      ) {
        return next();
      }
      try {
        const indexPath = path.resolve(process.cwd(), 'index.html');
        const rawTemplate = fs.readFileSync(indexPath, 'utf8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawTemplate);
        const html = injectSeoIntoHtml(transformed, req.path, CANONICAL_ORIGIN);
        res.status(200).type('text/html; charset=utf-8').send(html);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        next(err);
      }
    });
  }

  const server = app.listen(env.port, '0.0.0.0', () => {
    logger.info(`Serveur FlowPDF démarré sur http://0.0.0.0:${env.port}`, {
      env: env.nodeEnv,
      postgresConfigured: isDatabaseConfigured(),
    });
  });

  const shutdown = () => {
    logger.info('Arrêt gracieux du serveur FlowPDF...');
    server.close(() => process.exit(0));
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

bootstrap().catch((err) => {
  logger.error('Erreur fatale au démarrage', {
    error: err instanceof Error ? err.message : String(err),
  });
  process.exit(1);
});
