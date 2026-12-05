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
import { assertSafeUrlAsync } from '../utils/ssrfGuard.ts';
import {
  prepareDocumentWithAssets,
  type WatermarkInput,
} from '../utils/templateEngine.ts';
import { computeUserTrialState } from '../utils/trial.ts';
import { fetchPublicUrlHtml } from '../utils/urlLoader.ts';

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

function serializeGeneration(
  g: Awaited<ReturnType<ReturnType<typeof getRepository>['findGenerationById']>> & object,
  includeInputData = false
) {
  const isExpired = g.status !== 'completed' || !g.storageKey || g.expiresAt.getTime() < Date.now();
  return {
    id: g.id,
    templateId: g.templateId,
    sourceType: g.sourceType,
    title: g.title,
    status: g.status,
    fileName: g.fileName,
    fileSizeBytes: g.fileSizeBytes,
    pageCount: g.pageCount,
    pageFormat: g.pageFormat,
    orientation: g.orientation,
    engine: g.engine,
    durationMs: g.durationMs,
    errorMessage: g.errorMessage ?? null,
    isExpired,
    expiresAt: g.expiresAt,
    createdAt: g.createdAt,
    updatedAt: g.updatedAt,
    ...(includeInputData ? { inputData: g.inputData } : {}),
  };
}

async function loadOwnedPdfBuffer(id: string, userId: string) {
  const repo = getRepository();
  const gen = await repo.findGenerationById(id);
  if (!gen || gen.userId !== userId) {
    throw new AppError(404, 'Document introuvable.', 'GENERATION_NOT_FOUND');
  }

  if (gen.status !== 'completed') {
    throw new AppError(
      409,
      'Ce document a échoué lors de sa génération et n’est pas téléchargeable.',
      'GENERATION_FAILED'
    );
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

  return { gen, buffer };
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
    url?: string;
    css?: string;
    headerHtml?: string;
    footerHtml?: string;
    title?: string;
    data?: Record<string, unknown>;
    pageFormat?: 'A4' | 'Letter' | 'Legal';
    orientation?: 'portrait' | 'landscape';
    margins?: { top: string; right: string; bottom: string; left: string };
    watermark?: WatermarkInput;
    showPageNumbers?: boolean;
    output?: 'json' | 'binary';
  };

  const startedAt = Date.now();
  let resolvedTemplateId: string | null = null;
  let resolvedSourceType: 'template' | 'html' | 'url' = 'html';
  let resolvedSourceUrl: string | undefined;
  let resolvedTitle = body.title?.trim() || 'Document PDF';
  let resolvedPageFormat: 'A4' | 'Letter' | 'Legal' = body.pageFormat || 'A4';
  let resolvedOrientation: 'portrait' | 'landscape' = body.orientation || 'portrait';

  try {
    step = 'check_trial_status';
    if (req.authMethod !== 'open_access') {
      const trial = computeUserTrialState(user);
      if (trial.isExpired) {
        throw new AppError(
          403,
          'Votre essai gratuit de 7 jours est expiré. Choisissez une offre pour continuer à générer des PDF.',
          'TRIAL_EXPIRED'
        );
      }
    }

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
    let margins = body.margins || { top: '18mm', right: '15mm', bottom: '18mm', left: '15mm' };

    if (body.templateId && !body.html && !body.url) {
      step = 'load_template';
      const tpl = await repo.findTemplateById(body.templateId);
      if (!tpl || tpl.userId !== user.id) {
        throw new AppError(404, 'Modèle PDF introuvable.', 'TEMPLATE_NOT_FOUND');
      }
      resolvedSourceType = 'template';
      resolvedTemplateId = tpl.id;
      sourceHtml = tpl.htmlContent;
      sourceCss = tpl.cssContent;
      sourceHeader = tpl.headerHtml;
      sourceFooter = tpl.footerHtml;
      resolvedPageFormat = body.pageFormat || tpl.pageFormat;
      resolvedOrientation = body.orientation || tpl.orientation;
      margins = body.margins || tpl.margins;
      if (!body.title) {
        resolvedTitle = tpl.name;
      }
    } else if (body.url && !body.html) {
      step = 'validate_and_load_url';
      resolvedSourceType = 'url';
      try {
        await assertSafeUrlAsync(body.url);
      } catch (err) {
        throw new AppError(
          400,
          err instanceof Error ? err.message : 'URL bloquée pour raison de sécurité',
          'UNSAFE_CONTENT'
        );
      }

      const willUsePuppeteer =
        env.pdfEngine === 'puppeteer' || (env.pdfEngine === 'auto' && Boolean(detectChromiumPath()));

      if (willUsePuppeteer) {
        resolvedSourceUrl = body.url;
        sourceHtml = '<div></div>';
        if (!body.title) {
          resolvedTitle = new URL(body.url).hostname || 'Document URL';
        }
      } else {
        try {
          const fetched = await fetchPublicUrlHtml(body.url);
          sourceHtml = fetched.html;
          if (!body.title) {
            resolvedTitle = fetched.title || new URL(fetched.finalUrl).hostname || 'Document URL';
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Impossible de charger l’URL cible.';
          if (msg.includes('SSRF') || msg.includes('interdite') || msg.includes('bloquée') || msg.includes('Protocole')) {
            throw new AppError(400, msg, 'UNSAFE_CONTENT');
          }
          throw new AppError(400, msg, 'URL_FETCH_ERROR');
        }
      }
    }

    const hasExplicitData = Boolean(body.data && Object.keys(body.data).length > 0);
    const skipInterpolation =
      (resolvedSourceType === 'html' || resolvedSourceType === 'url') && !hasExplicitData;

    step = 'prepare_and_sanitize_html';
    let prepared;
    try {
      prepared = await prepareDocumentWithAssets({
        html: sourceHtml,
        css: sourceCss,
        headerHtml: sourceHeader,
        footerHtml: sourceFooter,
        data: body.data || {},
        skipInterpolation,
        watermark: body.watermark,
        showPageNumbers: Boolean(body.showPageNumbers),
        title: resolvedTitle,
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
        ...(resolvedSourceUrl ? { sourceUrl: resolvedSourceUrl } : {}),
        title: resolvedTitle,
        pageFormat: resolvedPageFormat,
        orientation: resolvedOrientation,
        margins,
      },
      (stage) => {
        engineStage = stage;
      }
    );

    step = 'save_temp_pdf_file';
    const saved = await savePdfBuffer(rendered.buffer);
    savedStorageKey = saved.storageKey;
    const fileName = slugifyFileName(resolvedTitle);
    const expiresAt = new Date(Date.now() + env.pdfTtlHours * 60 * 60 * 1000);

    const persistedInputData =
      body.data && Object.keys(body.data).length > 0
        ? body.data
        : resolvedSourceType === 'url' && body.url
          ? { url: body.url }
          : {};

    step = 'persist_generation_record';
    const generation = await repo.createGeneration({
      userId: user.id,
      templateId: resolvedTemplateId,
      sourceType: resolvedSourceType,
      title: resolvedTitle,
      inputData: persistedInputData,
      status: 'completed',
      fileName,
      storageKey: saved.storageKey,
      fileSizeBytes: rendered.buffer.length,
      pageCount: rendered.pageCount,
      pageFormat: resolvedPageFormat,
      orientation: resolvedOrientation,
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
        sourceType: resolvedSourceType,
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
      generation: serializeGeneration(generation),
      downloadUrl: `/api/v1/pdfs/${generation.id}/download`,
      previewUrl: `/api/v1/pdfs/${generation.id}/preview`,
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

    if (step === 'render_pdf' || step === 'save_temp_pdf_file') {
      const safeMessage =
        err instanceof AppError
          ? err.message
          : pdfErr?.message || 'Erreur technique lors de la génération du PDF.';
      try {
        const failedRecord = await repo.createGeneration({
          userId: user.id,
          templateId: resolvedTemplateId,
          sourceType: resolvedSourceType,
          title: resolvedTitle,
          inputData: body.data || {},
          status: 'failed',
          fileName: slugifyFileName(resolvedTitle),
          storageKey: '',
          fileSizeBytes: 0,
          pageCount: 0,
          pageFormat: resolvedPageFormat,
          orientation: resolvedOrientation,
          engine: env.pdfEngine,
          durationMs: Date.now() - startedAt,
          errorMessage: safeMessage.slice(0, 500),
          expiresAt: new Date(),
        });
        await repo.createAuditLog({
          userId: user.id,
          action: 'pdf.generate_failed',
          resourceType: 'generation',
          resourceId: failedRecord.id,
          ipAddress: req.ip || null,
          metadata: {
            step,
            engineStage: pdfErr?.stage ?? engineStage,
          },
        });
      } catch {
        // Never mask the original generation error if failure persistence fails
      }
    }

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
    const prepared = await prepareDocumentWithAssets({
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
    const rawPage = Number(req.query.page);
    const rawLimit = Number(req.query.limit);
    const status =
      req.query.status === 'completed' || req.query.status === 'failed'
        ? req.query.status
        : undefined;
    const sourceType =
      req.query.sourceType === 'template' ||
      req.query.sourceType === 'html' ||
      req.query.sourceType === 'url'
        ? req.query.sourceType
        : undefined;
    const availability =
      req.query.availability === 'active' || req.query.availability === 'expired'
        ? req.query.availability
        : undefined;
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;

    const result = await repo.listGenerationsPaginated(req.currentUser!.id, {
      page: Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1,
      limit: Number.isFinite(rawLimit) && rawLimit > 0 ? rawLimit : 20,
      status,
      sourceType,
      availability,
      q,
    });

    res.json({
      generations: result.items.map((g) => serializeGeneration(g)),
      pagination: {
        page: result.page,
        limit: result.limit,
        total: result.total,
        totalPages: result.totalPages,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getGenerationDetail(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  try {
    const repo = getRepository();
    const gen = await repo.findGenerationById(String(req.params.id));
    if (!gen || gen.userId !== req.currentUser!.id) {
      throw new AppError(404, 'Document introuvable.', 'GENERATION_NOT_FOUND');
    }
    res.json({ generation: serializeGeneration(gen, true) });
  } catch (err) {
    next(err);
  }
}

export async function renameGeneration(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  try {
    const repo = getRepository();
    const { title } = req.body as { title: string };
    const cleanTitle = title.trim();
    const fileName = slugifyFileName(cleanTitle);

    const updated = await repo.updateGenerationTitle(String(req.params.id), req.currentUser!.id, {
      title: cleanTitle,
      fileName,
    });
    if (!updated) {
      throw new AppError(404, 'Document introuvable.', 'GENERATION_NOT_FOUND');
    }

    await repo.createAuditLog({
      userId: req.currentUser!.id,
      action: 'pdf.rename',
      resourceType: 'generation',
      resourceId: updated.id,
      ipAddress: req.ip || null,
      metadata: { title: updated.title, fileName: updated.fileName },
    });

    res.json({ generation: serializeGeneration(updated) });
  } catch (err) {
    next(err);
  }
}

export async function previewGeneration(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  try {
    const { gen, buffer } = await loadOwnedPdfBuffer(String(req.params.id), req.currentUser!.id);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${gen.fileName}"`);
    res.setHeader('Content-Length', String(buffer.length));
    res.setHeader('Cache-Control', 'private, no-store');
    res.send(buffer);
  } catch (err) {
    next(err);
  }
}

export async function downloadGeneration(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const { gen, buffer } = await loadOwnedPdfBuffer(String(req.params.id), req.currentUser!.id);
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
