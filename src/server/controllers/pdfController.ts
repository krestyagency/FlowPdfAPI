import type { Request, Response, NextFunction } from 'express';
import { env } from '../config/env.ts';
import { getRepository } from '../db/repository.ts';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import { AppError } from '../middleware/errorHandler.ts';
import { extractSafeServerError } from '../utils/dbError.ts';
import { signDownloadToken, verifyDownloadToken } from '../utils/jwt.ts';
import { logger } from '../utils/logger.ts';
import {
  detectChromiumPath,
  PdfRenderError,
  renderPdfBuffer,
  type PdfEngineStage,
} from '../utils/pdfEngine.ts';
import {
  deletePdfFile,
  readPdfBuffer,
  savePdfBuffer,
  testStorageAccess,
} from '../utils/storage.ts';
import { validateAndPrepareDocument } from '../utils/templateEngine.ts';

function slugifyFileName(title: string): string {
  const base = title
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return `${base || 'document'}.pdf`;
}

export async function generatePdf(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const user = req.currentUser!;
  const repo = getRepository();
  let step = 'init';
  let engineStage: PdfEngineStage | null = null;
  let savedStorageKey: string | null = null;
  const body = req.body as {
    templateId?: string;
    html?: string;
    css?: string;
    headerHtml?: string;
    footerHtml?: string;
    title?: string;
    data?: Record<string, unknown>;
    pageFormat?: 'A4' | 'Letter' | 'Legal';
    orientation?: 'portrait' | 'landscape';
    margins?: { top: string; right: string; bottom: string; left: string };
    output?: 'json' | 'binary';
  };

  try {
    step = 'check_monthly_quota';
    const monthlyUsed = await repo.countMonthlyGenerations(user.id);
    if (monthlyUsed >= user.monthlyQuota) {
      throw new AppError(
        429,
        `Quota mensuel atteint (${monthlyUsed}/${user.monthlyQuota} documents).`,
        'QUOTA_EXCEEDED'
      );
    }

    let sourceHtml = body.html || '';
    let sourceCss = body.css || '';
    let sourceHeader = body.headerHtml || '';
    let sourceFooter = body.footerHtml || '';
    let pageFormat = body.pageFormat || 'A4';
    let orientation = body.orientation || 'portrait';
    let margins = body.margins || { top: '18mm', right: '15mm', bottom: '18mm', left: '15mm' };
    let title = body.title?.trim() || 'Document PDF';
    let sourceType: 'template' | 'html' = 'html';
    let templateId: string | null = null;

    if (body.templateId && !body.html) {
      step = 'load_template';
      const tpl = await repo.findTemplateById(body.templateId);
      if (!tpl || tpl.userId !== user.id) {
        throw new AppError(404, 'Modèle PDF introuvable.', 'TEMPLATE_NOT_FOUND');
      }
      sourceType = 'template';
      templateId = tpl.id;
      sourceHtml = tpl.htmlContent;
      sourceCss = tpl.cssContent;
      sourceHeader = tpl.headerHtml;
      sourceFooter = tpl.footerHtml;
      pageFormat = body.pageFormat || tpl.pageFormat;
      orientation = body.orientation || tpl.orientation;
      margins = body.margins || tpl.margins;
      if (!body.title) {
        title = tpl.name;
      }
    }

    const hasExplicitData = Boolean(body.data && Object.keys(body.data).length > 0);
    const skipInterpolation = sourceType === 'html' && !hasExplicitData;

    step = 'prepare_and_sanitize_html';
    let prepared;
    try {
      prepared = validateAndPrepareDocument({
        html: sourceHtml,
        css: sourceCss,
        headerHtml: sourceHeader,
        footerHtml: sourceFooter,
        data: body.data || {},
        skipInterpolation,
      });
    } catch (err) {
      throw new AppError(
        400,
        err instanceof Error ? err.message : 'Contenu HTML bloqué pour raison de sécurité',
        'UNSAFE_CONTENT'
      );
    }

    step = 'render_pdf';
    const rendered = await renderPdfBuffer(
      {
        ...prepared,
        title,
        pageFormat,
        orientation,
        margins,
      },
      (stage) => {
        engineStage = stage;
      }
    );

    step = 'save_temp_pdf_file';
    const saved = await savePdfBuffer(rendered.buffer);
    savedStorageKey = saved.storageKey;
    const fileName = slugifyFileName(title);
    const expiresAt = new Date(Date.now() + env.pdfTtlHours * 60 * 60 * 1000);

    step = 'persist_generation_record';
    const generation = await repo.createGeneration({
      userId: user.id,
      templateId,
      sourceType,
      title,
      inputData: body.data || {},
      status: 'completed',
      fileName,
      storageKey: saved.storageKey,
      fileSizeBytes: rendered.buffer.length,
      pageCount: rendered.pageCount,
      engine: rendered.engine,
      durationMs: rendered.durationMs,
      expiresAt,
    });

    step = 'create_audit_log';
    await repo.createAuditLog({
      userId: user.id,
      action: 'pdf.generate',
      resourceType: 'generation',
      resourceId: generation.id,
      ipAddress: req.ip || null,
      metadata: {
        sourceType,
        engine: rendered.engine,
        fileSizeBytes: rendered.buffer.length,
        authMethod: req.authMethod,
      },
    });

    if (process.env.PDF_DIAGNOSE === 'true') {
      logger.info('Diagnostic génération PDF réussie', {
        generationId: generation.id,
        engine: rendered.engine,
        durationMs: rendered.durationMs,
        fileSizeBytes: rendered.buffer.length,
        output: body.output || 'json',
        authMethod: req.authMethod,
      });
    }

    if (body.output === 'binary') {
      step = 'send_binary_response';
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
      res.setHeader('Content-Length', String(rendered.buffer.length));
      res.setHeader('X-FlowPDF-Generation-Id', generation.id);
      return res.status(201).send(rendered.buffer);
    }

    step = 'sign_share_token';
    const shareToken = await signDownloadToken(generation.id, user.id, '15m');
    return res.status(201).json({
      generation: {
        id: generation.id,
        title: generation.title,
        sourceType: generation.sourceType,
        templateId: generation.templateId,
        status: generation.status,
        fileName: generation.fileName,
        fileSizeBytes: generation.fileSizeBytes,
        pageCount: generation.pageCount,
        engine: generation.engine,
        durationMs: generation.durationMs,
        expiresAt: generation.expiresAt,
        createdAt: generation.createdAt,
      },
      downloadUrl: `/api/v1/pdfs/${generation.id}/download`,
      temporaryShareUrl: `/api/v1/pdfs/shared/${shareToken}`,
      expiresAt: generation.expiresAt,
    });
  } catch (err) {
    if (savedStorageKey && step !== 'send_binary_response' && step !== 'sign_share_token') {
      await deletePdfFile(savedStorageKey).catch(() => {});
    }

    const statusCode = err instanceof AppError ? err.statusCode : 500;
    const safeError = extractSafeServerError(err);
    const pdfErr = err instanceof PdfRenderError ? err : null;

    if (statusCode >= 500) {
      logger.error('Échec sur POST /api/v1/pdfs/generate', {
        method: req.method,
        path: req.originalUrl,
        step,
        engineStage: pdfErr?.stage ?? engineStage,
        statusCode,
        authMethod: req.authMethod ?? null,
        output: body?.output || 'json',
        pdfEngineConfigured: env.pdfEngine,
        chromiumPathDetected: pdfErr?.chromiumPath ?? detectChromiumPath(),
        chromiumStderr: pdfErr?.chromiumStderr ?? null,
        ...safeError,
      });
    }

    next(err);
  }
}

export async function diagnosePdfPipeline(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  const startedAt = Date.now();
  const body = req.body as {
    html?: string;
    css?: string;
    headerHtml?: string;
    footerHtml?: string;
    title?: string;
    pageFormat?: 'A4' | 'Letter' | 'Legal';
    orientation?: 'portrait' | 'landscape';
    margins?: { top: string; right: string; bottom: string; left: string };
  };

  let step = 'auth';
  let engineStage: PdfEngineStage | null = null;
  const stages: Record<string, string> = {
    auth: 'ok',
    validation: 'ok',
    storage: 'pending',
    sanitize: 'pending',
    render: 'pending',
    cleanup: 'pending',
  };

  try {
    step = 'storage_access_probe';
    await testStorageAccess();
    stages.storage = 'ok';

    step = 'prepare_and_sanitize_html';
    const prepared = validateAndPrepareDocument({
      html: body.html || '<h1>Diagnostic FlowPDF</h1>',
      css: body.css || '',
      headerHtml: body.headerHtml || '',
      footerHtml: body.footerHtml || '',
      data: {},
      skipInterpolation: true,
    });
    stages.sanitize = 'ok';

    step = 'render_pdf';
    const rendered = await renderPdfBuffer(
      {
        ...prepared,
        title: body.title?.trim() || 'Diagnostic PDF',
        pageFormat: body.pageFormat || 'A4',
        orientation: body.orientation || 'portrait',
        margins: body.margins || { top: '18mm', right: '15mm', bottom: '18mm', left: '15mm' },
      },
      (stage) => {
        engineStage = stage;
      }
    );
    stages.render = 'ok';
    stages.cleanup = 'ok';

    logger.info('Diagnostic pipeline PDF terminé avec succès', {
      method: req.method,
      path: req.originalUrl,
      authMethod: req.authMethod ?? null,
      engine: rendered.engine,
      chromiumPathDetected: detectChromiumPath(),
      durationMs: Date.now() - startedAt,
      byteLength: rendered.buffer.length,
      stages,
    });

    return res.status(200).json({
      ok: true,
      engine: rendered.engine,
      chromiumDetected: Boolean(detectChromiumPath()),
      durationMs: Date.now() - startedAt,
      byteLength: rendered.buffer.length,
      stages,
    });
  } catch (err) {
    const safeError = extractSafeServerError(err);
    const pdfErr = err instanceof PdfRenderError ? err : null;
    logger.error('Échec du diagnostic pipeline PDF', {
      method: req.method,
      path: req.originalUrl,
      step,
      engineStage: pdfErr?.stage ?? engineStage,
      authMethod: req.authMethod ?? null,
      pdfEngineConfigured: env.pdfEngine,
      chromiumPathDetected: pdfErr?.chromiumPath ?? detectChromiumPath(),
      chromiumStderr: pdfErr?.chromiumStderr ?? null,
      stages,
      ...safeError,
    });
    next(err);
  }
}

export async function listGenerations(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const repo = getRepository();
    const items = await repo.listGenerationsByUser(req.currentUser!.id, 100);
    const sanitized = items.map((g) => ({
      id: g.id,
      templateId: g.templateId,
      sourceType: g.sourceType,
      title: g.title,
      status: g.status,
      fileName: g.fileName,
      fileSizeBytes: g.fileSizeBytes,
      pageCount: g.pageCount,
      engine: g.engine,
      durationMs: g.durationMs,
      isExpired: !g.storageKey || g.expiresAt.getTime() < Date.now(),
      expiresAt: g.expiresAt,
      createdAt: g.createdAt,
    }));
    res.json({ generations: sanitized });
  } catch (err) {
    next(err);
  }
}

export async function downloadGeneration(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const repo = getRepository();
    const gen = await repo.findGenerationById(String(req.params.id));
    if (!gen || gen.userId !== req.currentUser!.id) {
      throw new AppError(404, 'Document introuvable.', 'GENERATION_NOT_FOUND');
    }

    if (!gen.storageKey || gen.expiresAt.getTime() < Date.now()) {
      if (gen.storageKey) {
        await deletePdfFile(gen.storageKey);
        await repo.clearExpiredGenerationFiles([gen.id]);
      }
      throw new AppError(410, 'Ce fichier PDF temporaire a expiré et a été supprimé.', 'PDF_EXPIRED');
    }

    let buffer: Buffer;
    try {
      buffer = await readPdfBuffer(gen.storageKey);
    } catch {
      throw new AppError(410, 'Fichier PDF introuvable sur le stockage temporaire.', 'PDF_UNAVAILABLE');
    }

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${gen.fileName}"`);
    res.setHeader('Content-Length', String(buffer.length));
    res.send(buffer);
  } catch (err) {
    next(err);
  }
}

export async function downloadSharedPdf(req: Request, res: Response, next: NextFunction) {
  try {
    const payload = await verifyDownloadToken(String(req.params.token));
    if (!payload) {
      throw new AppError(401, 'Lien de téléchargement invalide ou expiré.', 'INVALID_SHARE_LINK');
    }

    const repo = getRepository();
    const gen = await repo.findGenerationById(payload.generationId);
    if (!gen || gen.userId !== payload.userId) {
      throw new AppError(404, 'Document introuvable.', 'GENERATION_NOT_FOUND');
    }

    if (!gen.storageKey || gen.expiresAt.getTime() < Date.now()) {
      throw new AppError(410, 'Ce fichier PDF temporaire a expiré.', 'PDF_EXPIRED');
    }

    const buffer = await readPdfBuffer(gen.storageKey);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${gen.fileName}"`);
    res.setHeader('Content-Length', String(buffer.length));
    res.send(buffer);
  } catch (err) {
    next(err);
  }
}

export async function createShareLink(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const repo = getRepository();
    const gen = await repo.findGenerationById(String(req.params.id));
    if (!gen || gen.userId !== req.currentUser!.id) {
      throw new AppError(404, 'Document introuvable.', 'GENERATION_NOT_FOUND');
    }
    if (!gen.storageKey || gen.expiresAt.getTime() < Date.now()) {
      throw new AppError(410, 'Ce fichier PDF temporaire a expiré.', 'PDF_EXPIRED');
    }
    const token = await signDownloadToken(gen.id, gen.userId, '15m');
    res.json({
      temporaryShareUrl: `/api/v1/pdfs/shared/${token}`,
      validForMinutes: 15,
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteGeneration(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const repo = getRepository();
    const removed = await repo.deleteGeneration(String(req.params.id), req.currentUser!.id);
    if (!removed) {
      throw new AppError(404, 'Document introuvable.', 'GENERATION_NOT_FOUND');
    }
    if (removed.storageKey) {
      await deletePdfFile(removed.storageKey);
    }
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
}
