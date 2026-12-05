import type { Response, NextFunction } from 'express';
import { getRepository } from '../db/repository.ts';
import { STARTER_TEMPLATES } from '../db/seedDefaults.ts';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import { AppError } from '../middleware/errorHandler.ts';
import {
  prepareDocumentWithAssets,
  validateAndPrepareDocument,
  type WatermarkInput,
} from '../utils/templateEngine.ts';

export async function listTemplates(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const repo = getRepository();
    const userId = req.currentUser!.id;
    let items = await repo.listTemplatesByUser(userId);

    const starterByName = new Map(STARTER_TEMPLATES.map((t) => [t.name, t]));
    let syncedAny = false;

    for (const item of items) {
      const seed = starterByName.get(item.name);
      if (!seed) continue;
      const neverEditedByUser = Math.abs(item.updatedAt.getTime() - item.createdAt.getTime()) < 2000;
      const needsUpgrade = !item.cssContent.includes('/* flowpdf-studio-v3 */');
      if (neverEditedByUser && needsUpgrade) {
        await repo.updateTemplate(item.id, userId, {
          description: seed.description,
          category: seed.category,
          htmlContent: seed.htmlContent,
          cssContent: seed.cssContent,
          headerHtml: seed.headerHtml,
          footerHtml: seed.footerHtml,
          sampleJson: seed.sampleJson,
          pageFormat: seed.pageFormat,
          orientation: seed.orientation,
          margins: seed.margins,
        });
        syncedAny = true;
      }
    }

    if (syncedAny) {
      items = await repo.listTemplatesByUser(userId);
    }

    res.json({ templates: items });
  } catch (err) {
    next(err);
  }
}

export async function getTemplate(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const repo = getRepository();
    const tpl = await repo.findTemplateById(String(req.params.id));
    if (!tpl || tpl.userId !== req.currentUser!.id) {
      throw new AppError(404, 'Modèle introuvable.', 'TEMPLATE_NOT_FOUND');
    }
    res.json({ template: tpl });
  } catch (err) {
    next(err);
  }
}

export async function createTemplate(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const body = req.body;
    // Validate HTML/CSS safety upfront
    try {
      validateAndPrepareDocument({
        html: body.htmlContent,
        css: body.cssContent,
        headerHtml: body.headerHtml,
        footerHtml: body.footerHtml,
        data: body.sampleJson || {},
      });
    } catch (err) {
      throw new AppError(400, err instanceof Error ? err.message : 'Modèle invalide', 'UNSAFE_TEMPLATE');
    }

    const repo = getRepository();
    const created = await repo.createTemplate({
      userId: req.currentUser!.id,
      ...body,
    });

    await repo.createAuditLog({
      userId: req.currentUser!.id,
      action: 'template.create',
      resourceType: 'template',
      resourceId: created.id,
      ipAddress: req.ip || null,
      metadata: { name: created.name },
    });

    res.status(201).json({ template: created });
  } catch (err) {
    next(err);
  }
}

export async function updateTemplate(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const body = req.body;
    try {
      validateAndPrepareDocument({
        html: body.htmlContent,
        css: body.cssContent,
        headerHtml: body.headerHtml,
        footerHtml: body.footerHtml,
        data: body.sampleJson || {},
      });
    } catch (err) {
      throw new AppError(400, err instanceof Error ? err.message : 'Modèle invalide', 'UNSAFE_TEMPLATE');
    }

    const repo = getRepository();
    const updated = await repo.updateTemplate(String(req.params.id), req.currentUser!.id, body);
    if (!updated) {
      throw new AppError(404, 'Modèle introuvable.', 'TEMPLATE_NOT_FOUND');
    }

    await repo.createAuditLog({
      userId: req.currentUser!.id,
      action: 'template.update',
      resourceType: 'template',
      resourceId: updated.id,
      ipAddress: req.ip || null,
    });

    res.json({ template: updated });
  } catch (err) {
    next(err);
  }
}

export async function deleteTemplate(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const repo = getRepository();
    const deleted = await repo.deleteTemplate(String(req.params.id), req.currentUser!.id);
    if (!deleted) {
      throw new AppError(404, 'Modèle introuvable.', 'TEMPLATE_NOT_FOUND');
    }

    await repo.createAuditLog({
      userId: req.currentUser!.id,
      action: 'template.delete',
      resourceType: 'template',
      resourceId: String(req.params.id),
      ipAddress: req.ip || null,
    });

    res.json({ success: true });
  } catch (err) {
    next(err);
  }
}

export async function duplicateTemplate(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const repo = getRepository();
    const source = await repo.findTemplateById(String(req.params.id));
    if (!source || source.userId !== req.currentUser!.id) {
      throw new AppError(404, 'Modèle introuvable.', 'TEMPLATE_NOT_FOUND');
    }

    const copy = await repo.createTemplate({
      userId: req.currentUser!.id,
      name: `${source.name} (copie)`,
      description: source.description,
      category: source.category,
      htmlContent: source.htmlContent,
      cssContent: source.cssContent,
      headerHtml: source.headerHtml,
      footerHtml: source.footerHtml,
      sampleJson: source.sampleJson,
      pageFormat: source.pageFormat,
      orientation: source.orientation,
      margins: source.margins,
    });

    res.status(201).json({ template: copy });
  } catch (err) {
    next(err);
  }
}

export async function previewTemplate(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const {
      htmlContent,
      cssContent,
      headerHtml,
      footerHtml,
      data,
      watermark,
      showPageNumbers,
      title,
    } = req.body as {
      htmlContent: string;
      cssContent?: string;
      headerHtml?: string;
      footerHtml?: string;
      data?: Record<string, unknown>;
      watermark?: WatermarkInput;
      showPageNumbers?: boolean;
      title?: string;
    };

    if (typeof htmlContent !== 'string') {
      throw new AppError(400, 'htmlContent requis', 'VALIDATION_ERROR');
    }

    const prepared = await prepareDocumentWithAssets({
      html: htmlContent,
      css: cssContent || '',
      headerHtml: headerHtml || '',
      footerHtml: footerHtml || '',
      data: data && typeof data === 'object' ? data : {},
      watermark,
      showPageNumbers: Boolean(showPageNumbers),
      title: title || 'Aperçu PDF',
      forBrowserPreview: true,
    });

    res.json({
      fullDocumentHtml: prepared.fullDocumentHtml,
      headerHtml: prepared.headerHtml,
      footerHtml: prepared.footerHtml,
    });
  } catch (err) {
    next(
      err instanceof AppError
        ? err
        : new AppError(400, err instanceof Error ? err.message : 'Erreur d’aperçu', 'PREVIEW_ERROR')
    );
  }
}

export async function listCatalogTemplates(
  _req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  try {
    res.json({ catalog: STARTER_TEMPLATES });
  } catch (err) {
    next(err);
  }
}

export async function importCatalogTemplate(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  try {
    const slug = String(req.params.slug);
    const seed = STARTER_TEMPLATES.find((t) => t.slug === slug);
    if (!seed) {
      throw new AppError(404, 'Modèle de bibliothèque introuvable.', 'CATALOG_TEMPLATE_NOT_FOUND');
    }

    const repo = getRepository();
    const created = await repo.createTemplate({
      userId: req.currentUser!.id,
      name: seed.name,
      description: seed.description,
      category: seed.category,
      htmlContent: seed.htmlContent,
      cssContent: seed.cssContent,
      headerHtml: seed.headerHtml,
      footerHtml: seed.footerHtml,
      sampleJson: seed.sampleJson,
      pageFormat: seed.pageFormat,
      orientation: seed.orientation,
      margins: seed.margins,
    });

    await repo.createAuditLog({
      userId: req.currentUser!.id,
      action: 'template.import_catalog',
      resourceType: 'template',
      resourceId: created.id,
      ipAddress: req.ip || null,
      metadata: { slug: seed.slug, name: created.name },
    });

    res.status(201).json({ template: created });
  } catch (err) {
    next(err);
  }
}
