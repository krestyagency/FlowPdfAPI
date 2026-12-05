import crypto from 'node:crypto';
import type { NextFunction, Response } from 'express';
import JSZip from 'jszip';
import { env } from '../config/env.ts';
import { getRepository, type BatchJobRecord } from '../db/repository.ts';
import type { BatchItemResult, TemplateMargins } from '../db/schema.ts';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import { AppError } from '../middleware/errorHandler.ts';
import { extractSafeServerError } from '../utils/dbError.ts';
import { logger } from '../utils/logger.ts';
import { renderPdfBuffer } from '../utils/pdfEngine.ts';
import { assertSafeUrlAsync } from '../utils/ssrfGuard.ts';
import {
  deletePdfFile,
  readPdfBuffer,
  savePdfBuffer,
  saveZipBuffer,
} from '../utils/storage.ts';
import {
  normalizeWatermark,
  prepareDocumentWithAssets,
  type WatermarkInput,
} from '../utils/templateEngine.ts';
import { computeUserTrialState } from '../utils/trial.ts';
import { dispatchBatchWebhook } from '../utils/webhookDispatcher.ts';

function slugifyBase(name: string, fallback = 'document'): string {
  const clean = name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return clean || fallback;
}

function serializeBatch(b: BatchJobRecord) {
  const zipExpired = !b.zipStorageKey || b.expiresAt.getTime() < Date.now();
  return {
    id: b.id,
    templateId: b.templateId,
    name: b.name,
    sourceType: b.sourceType,
    status: b.status,
    totalItems: b.totalItems,
    completedItems: b.completedItems,
    failedItems: b.failedItems,
    webhookUrl: b.webhookUrl || null,
    hasWebhookSecret: Boolean(b.webhookSecret),
    webhookStatus: b.webhookStatus,
    webhookAttempts: b.webhookAttempts,
    webhookLastError: b.webhookLastError ?? null,
    zipAvailable: !zipExpired && (b.status === 'completed' || b.status === 'partial'),
    zipFileName: b.zipFileName || null,
    zipSizeBytes: b.zipSizeBytes,
    zipDownloadUrl:
      !zipExpired && b.zipStorageKey ? `/api/v1/batches/${b.id}/zip` : null,
    pageFormat: b.pageFormat,
    orientation: b.orientation,
    watermark: b.watermark,
    showPageNumbers: b.showPageNumbers,
    items: b.items,
    expiresAt: b.expiresAt,
    completedAt: b.completedAt,
    createdAt: b.createdAt,
    updatedAt: b.updatedAt,
  };
}

interface BatchSourceSpec {
  templateId: string | null;
  sourceType: 'template' | 'html';
  html: string;
  css: string;
  headerHtml: string;
  footerHtml: string;
  margins: TemplateMargins;
  pageFormat: 'A4' | 'Letter' | 'Legal';
  orientation: 'portrait' | 'landscape';
  showPageNumbers: boolean;
  rawItems: Array<{ title?: string; data?: Record<string, unknown> }>;
}

async function processBatchExecution(
  batchId: string,
  userId: string,
  spec: BatchSourceSpec
): Promise<BatchJobRecord | null> {
  const repo = getRepository();
  const initial = await repo.findBatchJobById(batchId);
  if (!initial) return null;

  await repo.updateBatchJob(batchId, { status: 'processing' });

  const zip = new JSZip();
  const usedNames = new Map<string, number>();
  const results: BatchItemResult[] = [...initial.items];
  let completedCount = 0;
  let failedCount = 0;

  for (let i = 0; i < spec.rawItems.length; i++) {
    const rawItem = spec.rawItems[i];
    const itemTitle = (rawItem.title || results[i]?.title || `${initial.name} #${i + 1}`).trim();
    const itemData = rawItem.data || {};
    const startedAt = Date.now();

    try {
      const prepared = await prepareDocumentWithAssets({
        html: spec.html,
        css: spec.css,
        headerHtml: spec.headerHtml,
        footerHtml: spec.footerHtml,
        data: itemData,
        skipInterpolation: spec.sourceType === 'html' && Object.keys(itemData).length === 0,
        watermark: initial.watermark,
        showPageNumbers: spec.showPageNumbers,
        title: itemTitle,
      });

      const rendered = await renderPdfBuffer({
        ...prepared,
        title: itemTitle,
        pageFormat: spec.pageFormat,
        orientation: spec.orientation,
        margins: spec.margins,
      });

      const saved = await savePdfBuffer(rendered.buffer);
      const baseSlug = slugifyBase(itemTitle, `document-${i + 1}`);
      const seenCount = usedNames.get(baseSlug) ?? 0;
      usedNames.set(baseSlug, seenCount + 1);
      const pdfFileName = seenCount === 0 ? `${baseSlug}.pdf` : `${baseSlug}-${seenCount + 1}.pdf`;

      const gen = await repo.createGeneration({
        userId,
        templateId: spec.templateId,
        sourceType: spec.sourceType,
        title: itemTitle,
        inputData: itemData,
        status: 'completed',
        fileName: pdfFileName,
        storageKey: saved.storageKey,
        fileSizeBytes: rendered.buffer.length,
        pageCount: rendered.pageCount,
        pageFormat: spec.pageFormat,
        orientation: spec.orientation,
        engine: rendered.engine,
        durationMs: rendered.durationMs,
        expiresAt: initial.expiresAt,
      });

      zip.file(pdfFileName, rendered.buffer);
      completedCount += 1;
      results[i] = {
        index: i,
        title: itemTitle,
        status: 'completed',
        generationId: gen.id,
        fileName: pdfFileName,
        fileSizeBytes: rendered.buffer.length,
        errorMessage: null,
      };
    } catch (err) {
      failedCount += 1;
      const errMsg =
        err instanceof Error ? err.message.slice(0, 300) : 'Erreur lors du rendu PDF.';
      results[i] = {
        index: i,
        title: itemTitle,
        status: 'failed',
        generationId: null,
        fileName: null,
        fileSizeBytes: 0,
        errorMessage: errMsg,
      };

      try {
        await repo.createGeneration({
          userId,
          templateId: spec.templateId,
          sourceType: spec.sourceType,
          title: itemTitle,
          inputData: itemData,
          status: 'failed',
          fileName: `${slugifyBase(itemTitle, `document-${i + 1}`)}.pdf`,
          storageKey: '',
          fileSizeBytes: 0,
          pageCount: 0,
          pageFormat: spec.pageFormat,
          orientation: spec.orientation,
          engine: env.pdfEngine,
          durationMs: Date.now() - startedAt,
          errorMessage: errMsg,
          expiresAt: new Date(),
        });
      } catch {
        // Never interrupt remaining batch items
      }
    }

    // Persist incremental progress every 3 items or on completion
    if ((i + 1) % 3 === 0 || i === spec.rawItems.length - 1) {
      await repo.updateBatchJob(batchId, {
        completedItems: completedCount,
        failedItems: failedCount,
        items: results,
      });
    }
  }

  let zipStorageKey = '';
  let zipFileName = '';
  let zipSizeBytes = 0;

  if (completedCount > 0) {
    const zipBuffer = await zip.generateAsync({
      type: 'nodebuffer',
      compression: 'DEFLATE',
      compressionOptions: { level: 6 },
    });
    const savedZip = await saveZipBuffer(zipBuffer);
    zipStorageKey = savedZip.storageKey;
    zipFileName = `${slugifyBase(initial.name, 'lot-pdf')}.zip`;
    zipSizeBytes = zipBuffer.length;
  }

  const finalStatus =
    completedCount === 0 ? 'failed' : failedCount > 0 ? 'partial' : 'completed';
  const completedAt = new Date();

  let updated = await repo.updateBatchJob(batchId, {
    status: finalStatus,
    completedItems: completedCount,
    failedItems: failedCount,
    zipStorageKey,
    zipFileName,
    zipSizeBytes,
    items: results,
    completedAt,
  });

  if (initial.webhookUrl && updated) {
    const event = finalStatus === 'failed' ? 'batch.failed' : 'batch.completed';
    const webhookRes = await dispatchBatchWebhook({
      webhookUrl: initial.webhookUrl,
      webhookSecret: initial.webhookSecret,
      event,
      payload: {
        event,
        timestamp: new Date().toISOString(),
        batch: serializeBatch(updated),
      },
    });

    updated = await repo.updateBatchJob(batchId, {
      webhookStatus: webhookRes.delivered ? 'delivered' : 'failed',
      webhookAttempts: webhookRes.attempts,
      webhookLastError: webhookRes.errorMessage ?? null,
    });
  }

  return updated;
}

export async function createBatch(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const user = req.currentUser!;
  const repo = getRepository();
  const body = req.body as {
    name?: string;
    templateId?: string;
    html?: string;
    css?: string;
    headerHtml?: string;
    footerHtml?: string;
    items: Array<{ title?: string; data?: Record<string, unknown> }>;
    pageFormat?: 'A4' | 'Letter' | 'Legal';
    orientation?: 'portrait' | 'landscape';
    margins?: TemplateMargins;
    watermark?: WatermarkInput;
    showPageNumbers?: boolean;
    webhookUrl?: string;
    webhookSecret?: string;
    sync?: boolean;
  };

  try {
    if (req.authMethod !== 'open_access') {
      const trial = computeUserTrialState(user);
      if (trial.isExpired) {
        throw new AppError(
          403,
          'Votre essai gratuit de 7 jours est expiré. Choisissez une offre pour générer des lots PDF.',
          'TRIAL_EXPIRED'
        );
      }
    }

    const monthlyUsed = await repo.countMonthlyGenerations(user.id);
    if (monthlyUsed + body.items.length > user.monthlyQuota) {
      throw new AppError(
        429,
        `Quota mensuel insuffisant pour ce lot (${monthlyUsed}/${user.monthlyQuota} utilisés, ${body.items.length} demandés).`,
        'QUOTA_EXCEEDED'
      );
    }

    const cleanWebhookUrl = body.webhookUrl?.trim() || '';
    if (cleanWebhookUrl) {
      try {
        await assertSafeUrlAsync(cleanWebhookUrl);
      } catch (err) {
        throw new AppError(
          400,
          err instanceof Error ? err.message : 'URL Webhook bloquée pour raison de sécurité',
          'UNSAFE_CONTENT'
        );
      }
    }

    let sourceType: 'template' | 'html' = 'html';
    let resolvedTemplateId: string | null = null;
    let sourceHtml = body.html || '';
    let sourceCss = body.css || '';
    let sourceHeader = body.headerHtml || '';
    let sourceFooter = body.footerHtml || '';
    let resolvedPageFormat: 'A4' | 'Letter' | 'Legal' = body.pageFormat || 'A4';
    let resolvedOrientation: 'portrait' | 'landscape' = body.orientation || 'portrait';
    let margins: TemplateMargins = body.margins || {
      top: '18mm',
      right: '15mm',
      bottom: '18mm',
      left: '15mm',
    };
    let batchName = body.name?.trim() || 'Lot PDF';

    if (body.templateId && !body.html) {
      const tpl = await repo.findTemplateById(body.templateId);
      if (!tpl || tpl.userId !== user.id) {
        throw new AppError(404, 'Modèle PDF introuvable.', 'TEMPLATE_NOT_FOUND');
      }
      sourceType = 'template';
      resolvedTemplateId = tpl.id;
      sourceHtml = tpl.htmlContent;
      sourceCss = tpl.cssContent;
      sourceHeader = tpl.headerHtml;
      sourceFooter = tpl.footerHtml;
      resolvedPageFormat = body.pageFormat || tpl.pageFormat;
      resolvedOrientation = body.orientation || tpl.orientation;
      margins = body.margins || tpl.margins;
      if (!body.name) {
        batchName = `Lot · ${tpl.name}`;
      }
    }

    const normalizedWatermark = normalizeWatermark(body.watermark);
    const webhookSecret = cleanWebhookUrl
      ? body.webhookSecret?.trim() || `whsec_${crypto.randomBytes(24).toString('hex')}`
      : '';

    const initialItems: BatchItemResult[] = body.items.map((item, index) => ({
      index,
      title: (item.title || `${batchName} #${index + 1}`).trim(),
      status: 'pending',
      generationId: null,
      fileName: null,
      fileSizeBytes: 0,
      errorMessage: null,
    }));

    const expiresAt = new Date(Date.now() + env.pdfTtlHours * 60 * 60 * 1000);
    const batch = await repo.createBatchJob({
      userId: user.id,
      templateId: resolvedTemplateId,
      name: batchName,
      sourceType,
      totalItems: body.items.length,
      webhookUrl: cleanWebhookUrl,
      webhookSecret,
      pageFormat: resolvedPageFormat,
      orientation: resolvedOrientation,
      watermark: normalizedWatermark,
      showPageNumbers: Boolean(body.showPageNumbers),
      items: initialItems,
      expiresAt,
    });

    await repo.createAuditLog({
      userId: user.id,
      action: 'batch.create',
      resourceType: 'batch',
      resourceId: batch.id,
      ipAddress: req.ip || null,
      metadata: {
        totalItems: batch.totalItems,
        sourceType,
        hasWebhook: Boolean(cleanWebhookUrl),
      },
    });

    const spec: BatchSourceSpec = {
      templateId: resolvedTemplateId,
      sourceType,
      html: sourceHtml,
      css: sourceCss,
      headerHtml: sourceHeader,
      footerHtml: sourceFooter,
      margins,
      pageFormat: resolvedPageFormat,
      orientation: resolvedOrientation,
      showPageNumbers: Boolean(body.showPageNumbers),
      rawItems: body.items,
    };

    if (body.sync && body.items.length <= 25) {
      const done = await processBatchExecution(batch.id, user.id, spec);
      return res.status(201).json({
        batch: serializeBatch(done || batch),
        statusUrl: `/api/v1/batches/${batch.id}`,
        ...(webhookSecret && !body.webhookSecret ? { webhookSecret } : {}),
      });
    }

    // Fire-and-forget asynchronous processing
    void processBatchExecution(batch.id, user.id, spec).catch((err) => {
      logger.error('Erreur critique pendant le traitement asynchrone d’un lot PDF', {
        batchId: batch.id,
        ...extractSafeServerError(err),
      });
    });

    return res.status(202).json({
      batch: serializeBatch(batch),
      statusUrl: `/api/v1/batches/${batch.id}`,
      ...(webhookSecret && !body.webhookSecret ? { webhookSecret } : {}),
    });
  } catch (err) {
    next(err);
  }
}

export async function listBatches(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const repo = getRepository();
    const batches = await repo.listBatchJobsByUser(req.currentUser!.id, 30);
    res.json({ batches: batches.map(serializeBatch) });
  } catch (err) {
    next(err);
  }
}

export async function getBatchDetail(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const repo = getRepository();
    const batch = await repo.findBatchJobById(String(req.params.id));
    if (!batch || batch.userId !== req.currentUser!.id) {
      throw new AppError(404, 'Lot PDF introuvable.', 'BATCH_NOT_FOUND');
    }
    res.json({ batch: serializeBatch(batch) });
  } catch (err) {
    next(err);
  }
}

export async function downloadBatchZip(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const repo = getRepository();
    const batch = await repo.findBatchJobById(String(req.params.id));
    if (!batch || batch.userId !== req.currentUser!.id) {
      throw new AppError(404, 'Lot PDF introuvable.', 'BATCH_NOT_FOUND');
    }

    if (!batch.zipStorageKey || batch.expiresAt.getTime() < Date.now()) {
      if (batch.zipStorageKey && batch.expiresAt.getTime() < Date.now()) {
        await deletePdfFile(batch.zipStorageKey);
        await repo.updateBatchJob(batch.id, { zipStorageKey: '' });
      }
      throw new AppError(410, 'L’archive ZIP de ce lot est indisponible ou expirée.', 'ZIP_EXPIRED');
    }

    let zipBuffer: Buffer;
    try {
      zipBuffer = await readPdfBuffer(batch.zipStorageKey);
    } catch {
      throw new AppError(410, 'Archive ZIP introuvable sur le stockage.', 'ZIP_UNAVAILABLE');
    }

    const fileName = batch.zipFileName || `${slugifyBase(batch.name, 'lot-pdf')}.zip`;
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.setHeader('Content-Length', String(zipBuffer.length));
    res.send(zipBuffer);
  } catch (err) {
    next(err);
  }
}

export async function retryBatchWebhook(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const repo = getRepository();
    const batch = await repo.findBatchJobById(String(req.params.id));
    if (!batch || batch.userId !== req.currentUser!.id) {
      throw new AppError(404, 'Lot PDF introuvable.', 'BATCH_NOT_FOUND');
    }
    if (!batch.webhookUrl) {
      throw new AppError(400, 'Aucune URL webhook configurée pour ce lot.', 'NO_WEBHOOK');
    }
    if (batch.status === 'queued' || batch.status === 'processing') {
      throw new AppError(409, 'Le lot est encore en cours de traitement.', 'BATCH_IN_PROGRESS');
    }

    const event = batch.status === 'failed' ? 'batch.failed' : 'batch.completed';
    const webhookRes = await dispatchBatchWebhook({
      webhookUrl: batch.webhookUrl,
      webhookSecret: batch.webhookSecret,
      event,
      payload: {
        event,
        timestamp: new Date().toISOString(),
        batch: serializeBatch(batch),
      },
      maxAttempts: 1,
    });

    const updated = await repo.updateBatchJob(batch.id, {
      webhookStatus: webhookRes.delivered ? 'delivered' : 'failed',
      webhookAttempts: batch.webhookAttempts + webhookRes.attempts,
      webhookLastError: webhookRes.errorMessage ?? null,
    });

    res.json({
      delivered: webhookRes.delivered,
      batch: serializeBatch(updated || batch),
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteBatch(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const repo = getRepository();
    const removed = await repo.deleteBatchJob(String(req.params.id), req.currentUser!.id);
    if (!removed) {
      throw new AppError(404, 'Lot PDF introuvable.', 'BATCH_NOT_FOUND');
    }
    if (removed.zipStorageKey) {
      await deletePdfFile(removed.zipStorageKey);
    }
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
}
