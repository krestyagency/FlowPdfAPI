import { createApp } from './src/server/app.ts';
import { env } from './src/server/config/env.ts';
import { isDatabaseConfigured } from './src/server/db/index.ts';
import { runMigrations } from './src/server/db/migrate.ts';
import { extractSafeServerError } from './src/server/utils/dbError.ts';
import { logger } from './src/server/utils/logger.ts';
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
      appType: 'spa',
    });
    app.use(vite.middlewares);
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
