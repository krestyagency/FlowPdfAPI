import { Router } from 'express';
import { getAdminOverview, adminUpdateUser } from '../controllers/adminController.ts';
import { createApiKey, deleteApiKey, listApiKeys, revokeApiKey } from '../controllers/apiKeyController.ts';
import {
  changePassword,
  getGoogleAuthUrl,
  getMe,
  getSetupStatus,
  handleGoogleCallback,
  login,
  logout,
  register,
  updateAvatar,
  updateProfile,
} from '../controllers/authController.ts';
import { getDbHealth, getHealth } from '../controllers/healthController.ts';
import {
  createBatch,
  deleteBatch,
  downloadBatchZip,
  getBatchDetail,
  listBatches,
  retryBatchWebhook,
} from '../controllers/batchController.ts';
import {
  createShareLink,
  deleteGeneration,
  diagnosePdfPipeline,
  downloadGeneration,
  downloadSharedPdf,
  generatePdf,
  getGenerationDetail,
  listGenerations,
  previewGeneration,
  renameGeneration,
} from '../controllers/pdfController.ts';
import {
  createTemplate,
  deleteTemplate,
  duplicateTemplate,
  getTemplate,
  importCatalogTemplate,
  listCatalogTemplates,
  listTemplates,
  previewTemplate,
  updateTemplate,
} from '../controllers/templateController.ts';
import { requireAdmin, requireAuth } from '../middleware/auth.ts';
import { createRateLimiter } from '../middleware/rateLimit.ts';
import {
  cancelSasPayCheckout,
  confirmSasPayOtp,
  getSasPayOptions,
  getSasPayStatus,
  handleSasPayWebhook,
  initiateSasPayPayment,
  listMyPayments,
  probeSasPayWebhook,
  retrySasPayPayment,
  verifySasPayPayment,
} from '../controllers/paymentController.ts';
import {
  adminUpdateUserSchema,
  changePasswordSchema,
  createApiKeySchema,
  createBatchSchema,
  generatePdfSchema,
  loginSchema,
  registerSchema,
  renameGenerationSchema,
  saspayCheckoutSchema,
  saspayConfirmOtpSchema,
  templateSchema,
  updateAvatarSchema,
  updateProfileSchema,
} from '../middleware/validate.ts';
import { notFoundApiHandler, validateBody } from '../middleware/errorHandler.ts';
import { CANONICAL_ORIGIN } from '../seo/seoConfig.ts';
import { renderRobotsTxt, renderSitemapXml } from '../utils/seoRenderer.ts';

export function createRouter(): Router {
  const router = Router();

  const authRateLimiter = createRateLimiter({
    windowMs: 60_000,
    maxRequests: 25,
    prefix: 'auth',
  });

  const apiV1RateLimiter = createRateLimiter({
    prefix: 'api-v1',
  });

  // Health & Traefik / Dokploy readiness probes
  router.get('/health', getHealth);
  router.get('/health/db', getDbHealth);

  // SEO root technical files (dynamic canonical domain)
  router.get('/robots.txt', (_req, res) => {
    res
      .status(200)
      .type('text/plain; charset=utf-8')
      .setHeader('Cache-Control', 'public, max-age=3600')
      .send(renderRobotsTxt(CANONICAL_ORIGIN));
  });

  router.get('/sitemap.xml', (_req, res) => {
    res
      .status(200)
      .type('application/xml; charset=utf-8')
      .setHeader('Cache-Control', 'public, max-age=3600')
      .send(renderSitemapXml(CANONICAL_ORIGIN));
  });

  // Auth routes
  router.get('/api/auth/setup-status', getSetupStatus);
  router.get('/api/auth/google/url', authRateLimiter, getGoogleAuthUrl);
  router.get('/api/auth/google/callback', handleGoogleCallback);
  router.get('/api/auth/google/callback/', handleGoogleCallback);
  router.post('/api/auth/register', authRateLimiter, validateBody(registerSchema), register);
  router.post('/api/auth/login', authRateLimiter, validateBody(loginSchema), login);
  router.post('/api/auth/logout', logout);
  router.get('/api/auth/me', requireAuth, getMe);
  router.patch('/api/auth/profile', requireAuth, validateBody(updateProfileSchema), updateProfile);
  router.patch('/api/auth/avatar', requireAuth, validateBody(updateAvatarSchema), updateAvatar);
  router.post(
    '/api/auth/change-password',
    requireAuth,
    validateBody(changePasswordSchema),
    changePassword
  );

  // Dashboard / App routes (JWT or Cookie or API Key)
  router.get('/api/templates', requireAuth, listTemplates);
  router.get('/api/templates/catalog', requireAuth, listCatalogTemplates);
  router.post('/api/templates/catalog/:slug/import', requireAuth, importCatalogTemplate);
  router.post('/api/templates', requireAuth, validateBody(templateSchema), createTemplate);
  router.post('/api/templates/preview', requireAuth, previewTemplate);
  router.get('/api/templates/:id', requireAuth, getTemplate);
  router.put('/api/templates/:id', requireAuth, validateBody(templateSchema), updateTemplate);
  router.post('/api/templates/:id/duplicate', requireAuth, duplicateTemplate);
  router.delete('/api/templates/:id', requireAuth, deleteTemplate);

  router.get('/api/keys', requireAuth, listApiKeys);
  router.post('/api/keys', requireAuth, validateBody(createApiKeySchema), createApiKey);
  router.delete('/api/keys/:id', requireAuth, revokeApiKey);
  router.delete('/api/keys/:id/permanent', requireAuth, deleteApiKey);

  // Billing & SasPay payment routes
  router.get('/api/payments/saspay/status', getSasPayStatus);
  router.get('/api/payments/saspay/options', requireAuth, getSasPayOptions);
  router.get('/api/payments/saspay', requireAuth, listMyPayments);
  router.post(
    '/api/payments/saspay',
    requireAuth,
    validateBody(saspayCheckoutSchema),
    initiateSasPayPayment
  );
  router.post(
    '/api/payments/saspay/:id/confirm-otp',
    requireAuth,
    validateBody(saspayConfirmOtpSchema),
    confirmSasPayOtp
  );
  router.post('/api/payments/saspay/:id/retry', requireAuth, retrySasPayPayment);
  router.get('/api/payments/saspay/:id/verify', requireAuth, verifySasPayPayment);
  router.post('/api/payments/saspay/:id/cancel', requireAuth, cancelSasPayCheckout);
  router.get('/api/payments/saspay/webhook', probeSasPayWebhook);
  router.head('/api/payments/saspay/webhook', probeSasPayWebhook);
  router.options('/api/payments/saspay/webhook', probeSasPayWebhook);
  router.post('/api/payments/saspay/webhook', handleSasPayWebhook);

  // Admin routes
  router.get('/api/admin/overview', requireAuth, requireAdmin, getAdminOverview);
  router.patch(
    '/api/admin/users/:id',
    requireAuth,
    requireAdmin,
    validateBody(adminUpdateUserSchema),
    adminUpdateUser
  );

  // Public Versioned PDF API (/api/v1/*)
  router.get('/api/v1/health', apiV1RateLimiter, getHealth);
  router.get('/api/v1/templates', apiV1RateLimiter, requireAuth, listTemplates);
  router.post(
    '/api/v1/pdfs/generate',
    apiV1RateLimiter,
    requireAuth,
    validateBody(generatePdfSchema),
    generatePdf
  );
  router.post(
    '/api/v1/pdfs/diagnose',
    apiV1RateLimiter,
    requireAuth,
    validateBody(generatePdfSchema),
    diagnosePdfPipeline
  );
  router.get('/api/v1/pdfs', apiV1RateLimiter, requireAuth, listGenerations);
  router.get('/api/v1/pdfs/shared/:token', apiV1RateLimiter, downloadSharedPdf);
  router.get('/api/v1/pdfs/:id', apiV1RateLimiter, requireAuth, getGenerationDetail);
  router.patch(
    '/api/v1/pdfs/:id',
    apiV1RateLimiter,
    requireAuth,
    validateBody(renameGenerationSchema),
    renameGeneration
  );
  router.get('/api/v1/pdfs/:id/preview', apiV1RateLimiter, requireAuth, previewGeneration);
  router.get('/api/v1/pdfs/:id/download', apiV1RateLimiter, requireAuth, downloadGeneration);
  router.post('/api/v1/pdfs/:id/share', apiV1RateLimiter, requireAuth, createShareLink);
  router.delete('/api/v1/pdfs/:id', apiV1RateLimiter, requireAuth, deleteGeneration);

  // Batch PDF & Webhook endpoints
  router.get('/api/v1/batches', apiV1RateLimiter, requireAuth, listBatches);
  router.post(
    '/api/v1/batches',
    apiV1RateLimiter,
    requireAuth,
    validateBody(createBatchSchema),
    createBatch
  );
  router.get('/api/v1/batches/:id', apiV1RateLimiter, requireAuth, getBatchDetail);
  router.get('/api/v1/batches/:id/zip', apiV1RateLimiter, requireAuth, downloadBatchZip);
  router.post(
    '/api/v1/batches/:id/webhook-retry',
    apiV1RateLimiter,
    requireAuth,
    retryBatchWebhook
  );
  router.delete('/api/v1/batches/:id', apiV1RateLimiter, requireAuth, deleteBatch);

  // Catch unknown API calls cleanly as JSON 404 (Express 4 compatible)
  router.use('/api', notFoundApiHandler);

  return router;
}
