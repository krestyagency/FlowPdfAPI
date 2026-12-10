import {
  pgTable,
  uuid,
  text,
  boolean,
  integer,
  timestamp,
  jsonb,
  serial,
} from 'drizzle-orm/pg-core';

export interface TemplateMargins {
  top: string;
  right: string;
  bottom: string;
  left: string;
}

export const roles = pgTable('roles', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(),
  description: text('description').notNull(),
  permissions: jsonb('permissions').$type<string[]>().notNull().default([]),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const users = pgTable('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash'),
  googleId: text('google_id'),
  fullName: text('full_name').notNull(),
  company: text('company').notNull().default(''),
  avatarUrl: text('avatar_url').notNull().default(''),
  roleId: integer('role_id')
    .references(() => roles.id)
    .notNull(),
  isActive: boolean('is_active').notNull().default(true),
  mustChangePassword: boolean('must_change_password').notNull().default(false),
  monthlyQuota: integer('monthly_quota').notNull().default(250),
  planId: text('plan_id').notNull().default('trial'),
  planExpiresAt: timestamp('plan_expires_at', { withTimezone: true }),
  trialStartedAt: timestamp('trial_started_at', { withTimezone: true }).defaultNow().notNull(),
  trialEndsAt: timestamp('trial_ends_at', { withTimezone: true }).defaultNow().notNull(),
  trialStatus: text('trial_status').notNull().default('active'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const templates = pgTable('templates', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  description: text('description').notNull().default(''),
  category: text('category').notNull().default('Général'),
  htmlContent: text('html_content').notNull(),
  cssContent: text('css_content').notNull().default(''),
  headerHtml: text('header_html').notNull().default(''),
  footerHtml: text('footer_html').notNull().default(''),
  sampleJson: jsonb('sample_json').$type<Record<string, unknown>>().notNull().default({}),
  pageFormat: text('page_format').notNull().default('A4'),
  orientation: text('orientation').notNull().default('portrait'),
  margins: jsonb('margins')
    .$type<TemplateMargins>()
    .notNull()
    .default({ top: '18mm', right: '15mm', bottom: '18mm', left: '15mm' }),
  isPublic: boolean('is_public').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const generations = pgTable('generations', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  templateId: uuid('template_id').references(() => templates.id, { onDelete: 'set null' }),
  sourceType: text('source_type').notNull(), // 'template' | 'html'
  title: text('title').notNull(),
  inputData: jsonb('input_data').$type<Record<string, unknown>>().notNull().default({}),
  status: text('status').notNull(), // 'completed' | 'failed'
  fileName: text('file_name').notNull(),
  storageKey: text('storage_key').notNull(),
  fileSizeBytes: integer('file_size_bytes').notNull().default(0),
  pageCount: integer('page_count').notNull().default(1),
  pageFormat: text('page_format').notNull().default('A4'),
  orientation: text('orientation').notNull().default('portrait'),
  engine: text('engine').notNull().default('pdfkit'),
  durationMs: integer('duration_ms').notNull().default(0),
  errorMessage: text('error_message'),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const apiKeys = pgTable('api_keys', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  keyPrefix: text('key_prefix').notNull(),
  keyHash: text('key_hash').notNull().unique(),
  lastUsedAt: timestamp('last_used_at', { withTimezone: true }),
  expiresAt: timestamp('expires_at', { withTimezone: true }),
  revokedAt: timestamp('revoked_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const auditLogs = pgTable('audit_logs', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
  action: text('action').notNull(),
  resourceType: text('resource_type').notNull(),
  resourceId: text('resource_id'),
  ipAddress: text('ip_address'),
  metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull().default({}),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export interface BatchItemResult {
  index: number;
  title: string;
  status: 'pending' | 'completed' | 'failed';
  generationId?: string | null;
  fileName?: string | null;
  fileSizeBytes?: number;
  errorMessage?: string | null;
}

export const batchJobs = pgTable('batch_jobs', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  templateId: uuid('template_id').references(() => templates.id, { onDelete: 'set null' }),
  name: text('name').notNull(),
  sourceType: text('source_type').notNull().default('template'),
  status: text('status').notNull().default('queued'),
  totalItems: integer('total_items').notNull().default(0),
  completedItems: integer('completed_items').notNull().default(0),
  failedItems: integer('failed_items').notNull().default(0),
  webhookUrl: text('webhook_url').notNull().default(''),
  webhookSecret: text('webhook_secret').notNull().default(''),
  webhookStatus: text('webhook_status').notNull().default('none'),
  webhookAttempts: integer('webhook_attempts').notNull().default(0),
  webhookLastError: text('webhook_last_error'),
  zipStorageKey: text('zip_storage_key').notNull().default(''),
  zipFileName: text('zip_file_name').notNull().default(''),
  zipSizeBytes: integer('zip_size_bytes').notNull().default(0),
  pageFormat: text('page_format').notNull().default('A4'),
  orientation: text('orientation').notNull().default('portrait'),
  watermark: jsonb('watermark').$type<{
    text: string;
    color: string;
    opacity: number;
    fontSize: number;
  } | null>(),
  showPageNumbers: boolean('show_page_numbers').notNull().default(false),
  items: jsonb('items').$type<BatchItemResult[]>().notNull().default([]),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  completedAt: timestamp('completed_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const paymentTransactions = pgTable('payment_transactions', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  provider: text('provider').notNull().default('saspay'),
  flowType: text('flow_type').notNull(),
  planId: text('plan_id').notNull(),
  idempotencyKey: text('idempotency_key').notNull().unique(),
  saspayPaymentId: text('saspay_payment_id'),
  saspaySessionId: text('saspay_session_id'),
  checkoutUrl: text('checkout_url').notNull().default(''),
  status: text('status').notNull().default('CREATED'),
  amount: text('amount').notNull(),
  charged: text('charged'),
  netAmount: text('net_amount'),
  feeChargeMode: text('fee_charge_mode'),
  currency: text('currency').notNull().default('XOF'),
  country: text('country').notNull().default(''),
  network: text('network').notNull().default(''),
  customerEmail: text('customer_email').notNull().default(''),
  lastErrorCode: text('last_error_code'),
  lastErrorMessage: text('last_error_message'),
  metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull().default({}),
  fulfilledAt: timestamp('fulfilled_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const paymentWebhookEvents = pgTable('payment_webhook_events', {
  id: uuid('id').defaultRandom().primaryKey(),
  eventKey: text('event_key').notNull().unique(),
  eventType: text('event_type').notNull(),
  saspayPaymentId: text('saspay_payment_id'),
  payload: jsonb('payload').$type<Record<string, unknown>>().notNull().default({}),
  processedAt: timestamp('processed_at', { withTimezone: true }).defaultNow().notNull(),
});

