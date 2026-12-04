import type { NextFunction, Request, Response } from 'express';
import type { ZodType } from 'zod';
import { env } from '../config/env.ts';
import { extractSafeServerError } from '../utils/dbError.ts';
import { logger } from '../utils/logger.ts';
import { PdfRenderError } from '../utils/pdfEngine.ts';

export class AppError extends Error {
  statusCode: number;
  code: string;
  details?: unknown;

  constructor(statusCode: number, message: string, code = 'APP_ERROR', details?: unknown) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export function validateBody<T>(schema: ZodType<T>) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      const issues = parsed.error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      }));
      return next(
        new AppError(400, issues[0]?.message || 'Données de requête invalides', 'VALIDATION_ERROR', issues)
      );
    }
    req.body = parsed.data;
    next();
  };
}

export function notFoundApiHandler(req: Request, res: Response) {
  res.status(404).json({
    error: 'Ressource introuvable',
    code: 'NOT_FOUND',
    path: req.originalUrl,
  });
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    if (err.statusCode >= 500) {
      logger.error('Erreur applicative', {
        statusCode: err.statusCode,
        code: err.code,
        method: req.method,
        path: req.originalUrl,
        ...extractSafeServerError(err),
      });
    }
    return res.status(err.statusCode).json({
      error: err.message,
      code: err.code,
      ...(err.details ? { details: err.details } : {}),
    });
  }

  if (err instanceof SyntaxError && 'body' in err) {
    return res.status(400).json({
      error: 'Corps JSON malformé',
      code: 'INVALID_JSON',
    });
  }

  if (
    typeof err === 'object' &&
    err !== null &&
    (('status' in err && (err as { status?: number }).status === 413) ||
      ('type' in err && (err as { type?: string }).type === 'entity.too.large'))
  ) {
    return res.status(413).json({
      error: 'Le document ou corps JSON dépasse la taille maximale autorisée (2 Mo).',
      code: 'PAYLOAD_TOO_LARGE',
    });
  }

  if (err instanceof PdfRenderError) {
    return res.status(500).json({
      error: err.message,
      code: 'PDF_RENDER_ERROR',
      stage: err.stage,
    });
  }

  const statusCode = 500;
  const safeError = extractSafeServerError(err);
  logger.error('Erreur serveur non gérée', {
    statusCode,
    path: req.originalUrl,
    method: req.method,
    ...safeError,
  });

  return res.status(statusCode).json({
    error: 'Une erreur interne est survenue. Veuillez réessayer ultérieurement.',
    code: 'INTERNAL_SERVER_ERROR',
    ...(env.nodeEnv === 'development'
      ? {
          debug: {
            statusCode,
            message: safeError.message,
            causeMessage: safeError.causeMessage,
            pgCode: safeError.pgCode,
            table: safeError.table,
            constraint: safeError.constraint,
            column: safeError.column,
            detail: safeError.detail,
            stack: safeError.stack,
          },
        }
      : {}),
  });
}
