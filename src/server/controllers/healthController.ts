import type { Request, Response } from 'express';
import { env } from '../config/env.ts';
import { testDatabaseConnection } from '../db/index.ts';
import { detectChromiumPath } from '../utils/pdfEngine.ts';

export function getHealth(_req: Request, res: Response) {
  const chromiumDetected = Boolean(detectChromiumPath());
  res.status(200).json({
    status: 'ok',
    service: 'flowpdf',
    uptimeSeconds: Math.floor(process.uptime()),
    pdfEngine:
      env.pdfEngine === 'puppeteer' || (env.pdfEngine === 'auto' && chromiumDetected)
        ? 'puppeteer-chromium'
        : 'pdfkit',
    timestamp: new Date().toISOString(),
  });
}

export async function getDbHealth(_req: Request, res: Response) {
  const result = await testDatabaseConnection();

  if (!result.configured) {
    return res.status(env.isProduction ? 503 : 200).json({
      status: 'degraded',
      database: 'postgresql',
      connected: false,
      mode: 'local-fallback',
      message: result.error,
      timestamp: new Date().toISOString(),
    });
  }

  if (!result.connected) {
    return res.status(503).json({
      status: 'error',
      database: 'postgresql',
      connected: false,
      error: result.error,
      timestamp: new Date().toISOString(),
    });
  }

  return res.status(200).json({
    status: 'ok',
    database: 'postgresql',
    connected: true,
    latencyMs: result.latencyMs,
    timestamp: new Date().toISOString(),
  });
}
