import { z } from 'zod';

export const registerSchema = z.object({
  email: z.string().trim().email('Adresse e-mail invalide').max(255),
  password: z
    .string()
    .min(8, 'Le mot de passe doit contenir au moins 8 caractères')
    .max(128),
  fullName: z.string().trim().min(2, 'Nom complet requis').max(120),
  company: z.string().trim().max(120).optional().default(''),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Adresse e-mail invalide'),
  password: z.string().min(1, 'Mot de passe requis').max(128),
});

export const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2, 'Nom complet requis').max(120),
  company: z.string().trim().max(120).optional().default(''),
});

const SAFE_AVATAR_DATA_URL_REGEX =
  /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/;

export const updateAvatarSchema = z.object({
  avatarUrl: z
    .string()
    .max(220_000, 'La photo est trop volumineuse (max. ~160 Ko après compression).')
    .refine(
      (val) => val === '' || SAFE_AVATAR_DATA_URL_REGEX.test(val),
      'Format d’image non pris en charge. Utilisez PNG, JPG ou WebP.'
    ),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().optional().default(''),
  newPassword: z
    .string()
    .min(8, 'Le nouveau mot de passe doit contenir au moins 8 caractères')
    .max(128),
});

const marginsSchema = z
  .object({
    top: z.string().trim().max(16).default('18mm'),
    right: z.string().trim().max(16).default('15mm'),
    bottom: z.string().trim().max(16).default('18mm'),
    left: z.string().trim().max(16).default('15mm'),
  })
  .default({ top: '18mm', right: '15mm', bottom: '18mm', left: '15mm' });

export const templateSchema = z.object({
  name: z.string().trim().min(2, 'Nom du modèle requis').max(120),
  description: z.string().trim().max(400).optional().default(''),
  category: z.string().trim().min(1).max(60).optional().default('Général'),
  htmlContent: z
    .string()
    .min(1, 'Le contenu HTML est requis')
    .max(524_288, 'Le HTML ne doit pas dépasser 512 Ko'),
  cssContent: z.string().max(131_072, 'Le CSS ne doit pas dépasser 128 Ko').optional().default(''),
  headerHtml: z.string().max(32_768).optional().default(''),
  footerHtml: z.string().max(32_768).optional().default(''),
  sampleJson: z.record(z.string(), z.unknown()).optional().default({}),
  pageFormat: z.enum(['A4', 'Letter', 'Legal']).optional().default('A4'),
  orientation: z.enum(['portrait', 'landscape']).optional().default('portrait'),
  margins: marginsSchema,
});

const watermarkSchema = z
  .union([
    z.string().trim().max(64),
    z.object({
      text: z.string().trim().max(64),
      color: z
        .string()
        .trim()
        .regex(/^#[0-9a-fA-F]{3,8}$/, 'Couleur hexadécimale invalide')
        .optional(),
      opacity: z.number().min(0.04).max(0.45).optional(),
      fontSize: z.number().int().min(24).max(110).optional(),
    }),
  ])
  .optional();

export const generatePdfSchema = z
  .object({
    templateId: z.string().uuid('ID de modèle invalide').optional(),
    html: z
      .string()
      .trim()
      .min(1, 'Le champ "html" ne peut pas être vide.')
      .max(524_288, 'Le HTML ne doit pas dépasser 512 Ko')
      .optional(),
    url: z
      .string()
      .trim()
      .url('URL invalide')
      .max(2048, 'L’URL ne doit pas dépasser 2048 caractères')
      .optional(),
    css: z.string().max(131_072, 'Le CSS ne doit pas dépasser 128 Ko').optional().default(''),
    headerHtml: z.string().max(32_768).optional().default(''),
    footerHtml: z.string().max(32_768).optional().default(''),
    title: z.string().trim().max(160).optional(),
    data: z.record(z.string(), z.unknown()).optional(),
    pageFormat: z.enum(['A4', 'Letter', 'Legal']).optional().default('A4'),
    orientation: z.enum(['portrait', 'landscape']).optional().default('portrait'),
    margins: marginsSchema.optional(),
    watermark: watermarkSchema,
    showPageNumbers: z.boolean().optional().default(false),
    output: z.enum(['json', 'binary']).optional().default('json'),
  })
  .refine((val) => Boolean(val.html || val.templateId || val.url), {
    message: 'Le champ "html", "url" ou "templateId" est requis.',
  });

export const createApiKeySchema = z.object({
  name: z.string().trim().min(2, 'Nom de la clé requis').max(80),
  expiresInDays: z.number().int().min(1).max(3650).nullable().optional(),
});

export const renameGenerationSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Le titre est requis.')
    .max(160, 'Le titre ne doit pas dépasser 160 caractères.'),
});

export const adminUpdateUserSchema = z.object({
  roleName: z.enum(['admin', 'user']).optional(),
  isActive: z.boolean().optional(),
  monthlyQuota: z.number().int().min(1).max(100_000).optional(),
  trialStatus: z.enum(['active', 'expired', 'exempt']).optional(),
  trialEndsAt: z.string().datetime().optional(),
});

const batchItemSchema = z.object({
  title: z.string().trim().max(160).optional(),
  data: z.record(z.string(), z.unknown()).optional().default({}),
});

export const createBatchSchema = z
  .object({
    name: z.string().trim().max(120).optional(),
    templateId: z.string().uuid('ID de modèle invalide').optional(),
    html: z
      .string()
      .trim()
      .min(1, 'Le champ "html" ne peut pas être vide.')
      .max(524_288, 'Le HTML ne doit pas dépasser 512 Ko')
      .optional(),
    css: z.string().max(131_072, 'Le CSS ne doit pas dépasser 128 Ko').optional().default(''),
    headerHtml: z.string().max(32_768).optional().default(''),
    footerHtml: z.string().max(32_768).optional().default(''),
    items: z
      .array(batchItemSchema)
      .min(1, 'Le lot doit contenir au moins 1 document.')
      .max(100, 'Un lot est limité à 100 documents maximum par requête.'),
    pageFormat: z.enum(['A4', 'Letter', 'Legal']).optional().default('A4'),
    orientation: z.enum(['portrait', 'landscape']).optional().default('portrait'),
    margins: marginsSchema.optional(),
    watermark: watermarkSchema,
    showPageNumbers: z.boolean().optional().default(false),
    webhookUrl: z
      .string()
      .trim()
      .url('URL Webhook invalide')
      .max(2048)
      .optional()
      .or(z.literal('')),
    webhookSecret: z.string().trim().max(128).optional(),
    sync: z.boolean().optional().default(false),
  })
  .refine((val) => Boolean(val.html || val.templateId), {
    message: 'Un "templateId" ou du code "html" est requis pour lancer un lot.',
  });

export const saspayCheckoutSchema = z
  .object({
    planId: z.enum(['starter', 'pro']),
    flowType: z.enum(['checkout_session', 'softpay']).optional().default('checkout_session'),
    currency: z
      .enum(['XOF', 'XAF', 'USD'])
      .optional()
      .default('XOF'),
    country: z.string().trim().min(2).max(4).optional().default(''),
    network: z.string().trim().min(2).max(40).optional().default(''),
    phoneNumber: z.string().trim().max(32).optional().default(''),
    otp: z.string().trim().max(16).optional().default(''),
    idempotencyKey: z
      .string()
      .trim()
      .min(8)
      .max(120)
      .regex(/^[A-Za-z0-9_-]+$/, 'Idempotency-Key invalide')
      .optional(),
  })
  .superRefine((val, ctx) => {
    if (val.flowType === 'softpay') {
      if (!val.country) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['country'],
          message: 'Le code pays est requis pour un paiement Mobile Money.',
        });
      }
      if (!val.network) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['network'],
          message: 'L’opérateur Mobile Money est requis.',
        });
      }
      if (!val.phoneNumber || val.phoneNumber.replace(/\D/g, '').length < 6) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['phoneNumber'],
          message: 'Un numéro de téléphone Mobile Money valide est requis.',
        });
      }
    }
  });

export const saspayConfirmOtpSchema = z.object({
  otp: z
    .string()
    .trim()
    .min(2, 'Code OTP requis')
    .max(16, 'Code OTP trop long'),
});

