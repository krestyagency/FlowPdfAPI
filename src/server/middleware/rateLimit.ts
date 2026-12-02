import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.ts';

interface RateBucket {
  count: number;
  resetAt: number;
}

export function createRateLimiter(options?: { windowMs?: number; maxRequests?: number; prefix?: string }) {
  const windowMs = options?.windowMs ?? env.rateLimitWindowMs;
  const maxRequests = options?.maxRequests ?? env.rateLimitMaxRequests;
  const prefix = options?.prefix ?? 'global';
  const buckets = new Map<string, RateBucket>();

  const cleanup = setInterval(() => {
    const now = Date.now();
    for (const [key, bucket] of buckets.entries()) {
      if (bucket.resetAt <= now) {
        buckets.delete(key);
      }
    }
  }, Math.max(30_000, windowMs));
  cleanup.unref();

  return (req: Request, res: Response, next: NextFunction) => {
    const identity =
      (req.headers['x-api-key'] as string | undefined)?.slice(0, 18) ||
      req.ip ||
      req.socket.remoteAddress ||
      'unknown';
    const key = `${prefix}:${identity}`;
    const now = Date.now();

    let bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + windowMs };
      buckets.set(key, bucket);
    }

    bucket.count += 1;
    const remaining = Math.max(0, maxRequests - bucket.count);
    const resetSec = Math.ceil((bucket.resetAt - now) / 1000);

    res.setHeader('X-RateLimit-Limit', String(maxRequests));
    res.setHeader('X-RateLimit-Remaining', String(remaining));
    res.setHeader('X-RateLimit-Reset', String(Math.ceil(bucket.resetAt / 1000)));

    if (bucket.count > maxRequests) {
      res.setHeader('Retry-After', String(Math.max(1, resetSec)));
      return res.status(429).json({
        error: 'Trop de requêtes effectuées. Veuillez patienter avant de réessayer.',
        code: 'RATE_LIMIT_EXCEEDED',
        retryAfterSeconds: Math.max(1, resetSec),
      });
    }

    next();
  };
}
