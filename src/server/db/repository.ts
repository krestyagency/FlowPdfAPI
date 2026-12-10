import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { and, count, desc, eq, gte, ilike, isNotNull, isNull, lt, ne, or, type SQL } from 'drizzle-orm';
import { getDb, isDatabaseConfigured } from './index.ts';
import { ensureMigrationsApplied } from './migrate.ts';
import {
  apiKeys,
  auditLogs,
  batchJobs,
  generations,
  paymentTransactions,
  paymentWebhookEvents,
  roles,
  templates,
  users,
  type BatchItemResult,
  type TemplateMargins,
} from './schema.ts';
import { INITIAL_USER_STARTER_SLUGS, STARTER_TEMPLATES } from './seedDefaults.ts';
import { env } from '../config/env.ts';
import { computeDefaultTrialWindow, type TrialStatus, type UserPlanId } from '../utils/trial.ts';

export type RoleName = 'admin' | 'user';

export interface UserRecord {
  id: string;
  email: string;
  passwordHash: string | null;
  googleId: string | null;
  fullName: string;
  company: string;
  avatarUrl: string;
  roleId: number;
  roleName: RoleName;
  isActive: boolean;
  mustChangePassword: boolean;
  monthlyQuota: number;
  planId: UserPlanId;
  planExpiresAt: Date | null;
  trialStartedAt: Date;
  trialEndsAt: Date;
  trialStatus: TrialStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface TemplateRecord {
  id: string;
  userId: string;
  name: string;
  description: string;
  category: string;
  htmlContent: string;
  cssContent: string;
  headerHtml: string;
  footerHtml: string;
  sampleJson: Record<string, unknown>;
  pageFormat: 'A4' | 'Letter' | 'Legal';
  orientation: 'portrait' | 'landscape';
  margins: TemplateMargins;
  isPublic: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface GenerationRecord {
  id: string;
  userId: string;
  templateId: string | null;
  sourceType: 'template' | 'html' | 'url';
  title: string;
  inputData: Record<string, unknown>;
  status: 'completed' | 'failed';
  fileName: string;
  storageKey: string;
  fileSizeBytes: number;
  pageCount: number;
  pageFormat: 'A4' | 'Letter' | 'Legal';
  orientation: 'portrait' | 'landscape';
  engine: string;
  durationMs: number;
  errorMessage: string | null;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface GenerationListQuery {
  page?: number;
  limit?: number;
  status?: 'completed' | 'failed';
  sourceType?: 'template' | 'html' | 'url';
  availability?: 'active' | 'expired';
  q?: string;
}

export interface GenerationListResult {
  items: GenerationRecord[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ApiKeyRecord {
  id: string;
  userId: string;
  name: string;
  keyPrefix: string;
  keyHash: string;
  lastUsedAt: Date | null;
  expiresAt: Date | null;
  revokedAt: Date | null;
  createdAt: Date;
}

export interface AuditLogRecord {
  id: string;
  userId: string | null;
  action: string;
  resourceType: string;
  resourceId: string | null;
  ipAddress: string | null;
  metadata: Record<string, unknown>;
  createdAt: Date;
}

export type BatchStatus = 'queued' | 'processing' | 'completed' | 'partial' | 'failed';
export type BatchWebhookStatus = 'none' | 'pending' | 'delivered' | 'failed';

export interface BatchWatermark {
  text: string;
  color: string;
  opacity: number;
  fontSize: number;
}

export interface BatchJobRecord {
  id: string;
  userId: string;
  templateId: string | null;
  name: string;
  sourceType: 'template' | 'html';
  status: BatchStatus;
  totalItems: number;
  completedItems: number;
  failedItems: number;
  webhookUrl: string;
  webhookSecret: string;
  webhookStatus: BatchWebhookStatus;
  webhookAttempts: number;
  webhookLastError: string | null;
  zipStorageKey: string;
  zipFileName: string;
  zipSizeBytes: number;
  pageFormat: 'A4' | 'Letter' | 'Legal';
  orientation: 'portrait' | 'landscape';
  watermark: BatchWatermark | null;
  showPageNumbers: boolean;
  items: BatchItemResult[];
  expiresAt: Date;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export type PaymentFlowType = 'checkout_session' | 'softpay';
export type PaymentStatus = 'CREATED' | 'PENDING' | 'SUCCESS' | 'FAILED' | 'CANCELLED' | 'EXPIRED';

export interface PaymentTransactionRecord {
  id: string;
  userId: string;
  provider: string;
  flowType: PaymentFlowType;
  planId: 'starter' | 'pro';
  idempotencyKey: string;
  saspayPaymentId: string | null;
  saspaySessionId: string | null;
  checkoutUrl: string;
  status: PaymentStatus;
  amount: string;
  charged: string | null;
  netAmount: string | null;
  feeChargeMode: string | null;
  currency: string;
  country: string;
  network: string;
  customerEmail: string;
  lastErrorCode: string | null;
  lastErrorMessage: string | null;
  metadata: Record<string, unknown>;
  fulfilledAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface FlowPdfRepository {
  countUsers(): Promise<number>;
  findUserByEmail(email: string): Promise<UserRecord | null>;
  findUserByGoogleId(googleId: string): Promise<UserRecord | null>;
  findUserById(id: string): Promise<UserRecord | null>;
  createUser(input: {
    email: string;
    passwordHash: string | null;
    googleId?: string | null;
    fullName: string;
    company?: string;
    avatarUrl?: string;
    roleName: RoleName;
    monthlyQuota: number;
    planId?: UserPlanId;
    planExpiresAt?: Date | null;
    mustChangePassword?: boolean;
    trialStartedAt?: Date;
    trialEndsAt?: Date;
    trialStatus?: TrialStatus;
  }): Promise<UserRecord>;
  updateUser(
    id: string,
    patch: Partial<{
      fullName: string;
      company: string;
      avatarUrl: string;
      passwordHash: string | null;
      googleId: string | null;
      roleName: RoleName;
      isActive: boolean;
      mustChangePassword: boolean;
      monthlyQuota: number;
      planId: UserPlanId;
      planExpiresAt: Date | null;
      trialStartedAt: Date;
      trialEndsAt: Date;
      trialStatus: TrialStatus;
    }>
  ): Promise<UserRecord | null>;
  listUsers(): Promise<UserRecord[]>;

  listTemplatesByUser(userId: string): Promise<TemplateRecord[]>;
  findTemplateById(id: string): Promise<TemplateRecord | null>;
  createTemplate(input: {
    userId: string;
    name: string;
    description: string;
    category: string;
    htmlContent: string;
    cssContent: string;
    headerHtml: string;
    footerHtml: string;
    sampleJson: Record<string, unknown>;
    pageFormat: 'A4' | 'Letter' | 'Legal';
    orientation: 'portrait' | 'landscape';
    margins: TemplateMargins;
    isPublic?: boolean;
  }): Promise<TemplateRecord>;
  updateTemplate(
    id: string,
    userId: string,
    patch: Partial<
      Omit<TemplateRecord, 'id' | 'userId' | 'createdAt' | 'updatedAt'>
    >
  ): Promise<TemplateRecord | null>;
  deleteTemplate(id: string, userId: string): Promise<boolean>;
  seedStarterTemplatesForUser(userId: string): Promise<void>;

  createGeneration(input: {
    userId: string;
    templateId: string | null;
    sourceType: 'template' | 'html' | 'url';
    title: string;
    inputData: Record<string, unknown>;
    status: 'completed' | 'failed';
    fileName: string;
    storageKey: string;
    fileSizeBytes: number;
    pageCount: number;
    pageFormat?: 'A4' | 'Letter' | 'Legal';
    orientation?: 'portrait' | 'landscape';
    engine: string;
    durationMs: number;
    errorMessage?: string | null;
    expiresAt: Date;
  }): Promise<GenerationRecord>;
  listGenerationsByUser(userId: string, limit?: number): Promise<GenerationRecord[]>;
  listGenerationsPaginated(
    userId: string,
    query?: GenerationListQuery
  ): Promise<GenerationListResult>;
  findGenerationById(id: string): Promise<GenerationRecord | null>;
  updateGenerationTitle(
    id: string,
    userId: string,
    patch: { title: string; fileName: string }
  ): Promise<GenerationRecord | null>;
  deleteGeneration(id: string, userId: string): Promise<GenerationRecord | null>;
  countMonthlyGenerations(userId: string): Promise<number>;
  findExpiredGenerations(now: Date): Promise<GenerationRecord[]>;
  clearExpiredGenerationFiles(ids: string[]): Promise<void>;

  createApiKey(input: {
    userId: string;
    name: string;
    keyPrefix: string;
    keyHash: string;
    expiresAt?: Date | null;
  }): Promise<ApiKeyRecord>;
  listApiKeysByUser(userId: string): Promise<ApiKeyRecord[]>;
  findActiveApiKeyByHash(keyHash: string): Promise<ApiKeyRecord | null>;
  touchApiKey(id: string): Promise<void>;
  revokeApiKey(id: string, userId: string): Promise<boolean>;
  deleteApiKey(id: string, userId: string): Promise<'deleted' | 'not_found' | 'not_revoked'>;

  createAuditLog(input: {
    userId: string | null;
    action: string;
    resourceType: string;
    resourceId?: string | null;
    ipAddress?: string | null;
    metadata?: Record<string, unknown>;
  }): Promise<AuditLogRecord>;
  listAuditLogs(limit?: number): Promise<AuditLogRecord[]>;

  createBatchJob(input: {
    userId: string;
    templateId: string | null;
    name: string;
    sourceType: 'template' | 'html';
    totalItems: number;
    webhookUrl?: string;
    webhookSecret?: string;
    pageFormat: 'A4' | 'Letter' | 'Legal';
    orientation: 'portrait' | 'landscape';
    watermark: BatchWatermark | null;
    showPageNumbers: boolean;
    items: BatchItemResult[];
    expiresAt: Date;
  }): Promise<BatchJobRecord>;
  listBatchJobsByUser(userId: string, limit?: number): Promise<BatchJobRecord[]>;
  findBatchJobById(id: string): Promise<BatchJobRecord | null>;
  updateBatchJob(
    id: string,
    patch: Partial<{
      status: BatchStatus;
      completedItems: number;
      failedItems: number;
      webhookStatus: BatchWebhookStatus;
      webhookAttempts: number;
      webhookLastError: string | null;
      zipStorageKey: string;
      zipFileName: string;
      zipSizeBytes: number;
      items: BatchItemResult[];
      completedAt: Date | null;
    }>
  ): Promise<BatchJobRecord | null>;
  deleteBatchJob(id: string, userId: string): Promise<BatchJobRecord | null>;

  createPaymentTransaction(input: {
    userId: string;
    provider?: string;
    flowType: PaymentFlowType;
    planId: 'starter' | 'pro';
    idempotencyKey: string;
    saspayPaymentId?: string | null;
    saspaySessionId?: string | null;
    checkoutUrl?: string;
    status?: PaymentStatus;
    amount: string;
    charged?: string | null;
    netAmount?: string | null;
    feeChargeMode?: string | null;
    currency: string;
    country?: string;
    network?: string;
    customerEmail?: string;
    lastErrorCode?: string | null;
    lastErrorMessage?: string | null;
    metadata?: Record<string, unknown>;
  }): Promise<PaymentTransactionRecord>;
  findPaymentTransactionById(id: string): Promise<PaymentTransactionRecord | null>;
  findPaymentTransactionByIdempotencyKey(
    idempotencyKey: string
  ): Promise<PaymentTransactionRecord | null>;
  findPaymentTransactionBySasPayPaymentId(
    saspayPaymentId: string
  ): Promise<PaymentTransactionRecord | null>;
  findPaymentTransactionBySasPaySessionId(
    saspaySessionId: string
  ): Promise<PaymentTransactionRecord | null>;
  listPaymentTransactionsByUser(
    userId: string,
    limit?: number
  ): Promise<PaymentTransactionRecord[]>;
  updatePaymentTransaction(
    id: string,
    patch: Partial<{
      saspayPaymentId: string | null;
      saspaySessionId: string | null;
      checkoutUrl: string;
      status: PaymentStatus;
      charged: string | null;
      netAmount: string | null;
      feeChargeMode: string | null;
      lastErrorCode: string | null;
      lastErrorMessage: string | null;
      metadata: Record<string, unknown>;
    }>
  ): Promise<PaymentTransactionRecord | null>;
  markPaymentFulfilledAndUpgradeUser(input: {
    transactionId: string;
    saspayPaymentId?: string | null;
    saspaySessionId?: string | null;
    charged?: string | null;
    netAmount?: string | null;
    feeChargeMode?: string | null;
    planId: 'starter' | 'pro';
    monthlyQuota: number;
    planDurationDays: number;
  }): Promise<{
    fulfilledNow: boolean;
    transaction: PaymentTransactionRecord | null;
    user: UserRecord | null;
  }>;
  recordWebhookEventOnce(input: {
    eventKey: string;
    eventType: string;
    saspayPaymentId?: string | null;
    payload: Record<string, unknown>;
  }): Promise<boolean>;

  getSystemStats(): Promise<{
    totalUsers: number;
    activeUsers: number;
    totalTemplates: number;
    totalGenerations: number;
    totalApiKeys: number;
  }>;
}

class PostgresRepository implements FlowPdfRepository {
  private get db() {
    const db = getDb();
    if (!db) throw new Error('Base de données PostgreSQL non initialisée');
    return db;
  }

  private async ensureRolesExist(): Promise<Record<RoleName, number>> {
    await ensureMigrationsApplied();
    const existing = await this.db.select().from(roles);
    const map: Partial<Record<RoleName, number>> = {};
    for (const r of existing) {
      if (r.name === 'admin' || r.name === 'user') {
        map[r.name] = r.id;
      }
    }
    if (!map.admin) {
      const [inserted] = await this.db
        .insert(roles)
        .values({
          name: 'admin',
          description: 'Administrateur de la plateforme FlowPDF',
          permissions: ['templates:rw', 'pdfs:rw', 'keys:rw', 'admin:rw'],
        })
        .onConflictDoNothing()
        .returning();
      if (inserted) map.admin = inserted.id;
    }
    if (!map.user) {
      const [inserted] = await this.db
        .insert(roles)
        .values({
          name: 'user',
          description: 'Utilisateur standard',
          permissions: ['templates:rw', 'pdfs:rw', 'keys:rw'],
        })
        .onConflictDoNothing()
        .returning();
      if (inserted) map.user = inserted.id;
    }
    if (!map.admin || !map.user) {
      const reloaded = await this.db.select().from(roles);
      for (const r of reloaded) {
        if (r.name === 'admin' || r.name === 'user') map[r.name] = r.id;
      }
    }
    return { admin: map.admin!, user: map.user! };
  }

  async countUsers(): Promise<number> {
    await ensureMigrationsApplied();
    const [row] = await this.db.select({ value: count() }).from(users);
    return Number(row?.value ?? 0);
  }

  private mapUserRow(u: typeof users.$inferSelect, roleName: RoleName): UserRecord {
    const trialStatus: TrialStatus =
      u.trialStatus === 'expired' || u.trialStatus === 'exempt' ? u.trialStatus : 'active';
    const planId: UserPlanId =
      u.planId === 'starter' || u.planId === 'pro' || u.planId === 'enterprise'
        ? u.planId
        : 'trial';
    return {
      id: u.id,
      email: u.email,
      passwordHash: u.passwordHash ?? null,
      googleId: u.googleId ?? null,
      fullName: u.fullName,
      company: u.company,
      avatarUrl: u.avatarUrl || '',
      roleId: u.roleId,
      roleName,
      isActive: u.isActive,
      mustChangePassword: Boolean(u.mustChangePassword),
      monthlyQuota: u.monthlyQuota,
      planId,
      planExpiresAt: u.planExpiresAt ?? null,
      trialStartedAt: u.trialStartedAt ?? u.createdAt,
      trialEndsAt:
        u.trialEndsAt ?? new Date((u.createdAt ?? new Date()).getTime() + 7 * 24 * 60 * 60 * 1000),
      trialStatus,
      createdAt: u.createdAt,
      updatedAt: u.updatedAt,
    };
  }

  async findUserByEmail(email: string): Promise<UserRecord | null> {
    await ensureMigrationsApplied();
    const rows = await this.db
      .select({ user: users, role: roles })
      .from(users)
      .innerJoin(roles, eq(users.roleId, roles.id))
      .where(eq(users.email, email.toLowerCase()))
      .limit(1);
    if (!rows.length) return null;
    const roleName = rows[0].role.name === 'admin' ? 'admin' : 'user';
    return this.mapUserRow(rows[0].user, roleName);
  }

  async findUserByGoogleId(googleId: string): Promise<UserRecord | null> {
    await ensureMigrationsApplied();
    const rows = await this.db
      .select({ user: users, role: roles })
      .from(users)
      .innerJoin(roles, eq(users.roleId, roles.id))
      .where(eq(users.googleId, googleId))
      .limit(1);
    if (!rows.length) return null;
    const roleName = rows[0].role.name === 'admin' ? 'admin' : 'user';
    return this.mapUserRow(rows[0].user, roleName);
  }

  async findUserById(id: string): Promise<UserRecord | null> {
    await ensureMigrationsApplied();
    const rows = await this.db
      .select({ user: users, role: roles })
      .from(users)
      .innerJoin(roles, eq(users.roleId, roles.id))
      .where(eq(users.id, id))
      .limit(1);
    if (!rows.length) return null;
    const roleName = rows[0].role.name === 'admin' ? 'admin' : 'user';
    return this.mapUserRow(rows[0].user, roleName);
  }

  async createUser(input: {
    email: string;
    passwordHash: string | null;
    googleId?: string | null;
    fullName: string;
    company?: string;
    avatarUrl?: string;
    roleName: RoleName;
    monthlyQuota: number;
    planId?: UserPlanId;
    planExpiresAt?: Date | null;
    mustChangePassword?: boolean;
    trialStartedAt?: Date;
    trialEndsAt?: Date;
    trialStatus?: TrialStatus;
  }): Promise<UserRecord> {
    const roleMap = await this.ensureRolesExist();
    const roleId = roleMap[input.roleName];
    const defaults = computeDefaultTrialWindow(new Date(), input.roleName);
    const [inserted] = await this.db
      .insert(users)
      .values({
        email: input.email.toLowerCase(),
        passwordHash: input.passwordHash ?? null,
        googleId: input.googleId ?? null,
        fullName: input.fullName,
        company: input.company || '',
        avatarUrl: input.avatarUrl || '',
        roleId,
        isActive: true,
        mustChangePassword: input.mustChangePassword ?? false,
        monthlyQuota: input.monthlyQuota,
        planId: input.planId ?? 'trial',
        planExpiresAt: input.planExpiresAt ?? null,
        trialStartedAt: input.trialStartedAt ?? defaults.trialStartedAt,
        trialEndsAt: input.trialEndsAt ?? defaults.trialEndsAt,
        trialStatus: input.trialStatus ?? defaults.trialStatus,
      })
      .returning();
    return this.mapUserRow(inserted, input.roleName);
  }

  async updateUser(
    id: string,
    patch: Partial<{
      fullName: string;
      company: string;
      avatarUrl: string;
      passwordHash: string | null;
      googleId: string | null;
      roleName: RoleName;
      isActive: boolean;
      mustChangePassword: boolean;
      monthlyQuota: number;
      planId: UserPlanId;
      planExpiresAt: Date | null;
      trialStartedAt: Date;
      trialEndsAt: Date;
      trialStatus: TrialStatus;
    }>
  ): Promise<UserRecord | null> {
    const updateValues: Partial<typeof users.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (patch.fullName !== undefined) updateValues.fullName = patch.fullName;
    if (patch.company !== undefined) updateValues.company = patch.company;
    if (patch.avatarUrl !== undefined) updateValues.avatarUrl = patch.avatarUrl;
    if (patch.passwordHash !== undefined) updateValues.passwordHash = patch.passwordHash;
    if (patch.googleId !== undefined) updateValues.googleId = patch.googleId;
    if (patch.isActive !== undefined) updateValues.isActive = patch.isActive;
    if (patch.mustChangePassword !== undefined) updateValues.mustChangePassword = patch.mustChangePassword;
    if (patch.monthlyQuota !== undefined) updateValues.monthlyQuota = patch.monthlyQuota;
    if (patch.planId !== undefined) updateValues.planId = patch.planId;
    if (patch.planExpiresAt !== undefined) updateValues.planExpiresAt = patch.planExpiresAt;
    if (patch.trialStartedAt !== undefined) updateValues.trialStartedAt = patch.trialStartedAt;
    if (patch.trialEndsAt !== undefined) updateValues.trialEndsAt = patch.trialEndsAt;
    if (patch.trialStatus !== undefined) updateValues.trialStatus = patch.trialStatus;
    if (patch.roleName !== undefined) {
      const roleMap = await this.ensureRolesExist();
      updateValues.roleId = roleMap[patch.roleName];
    }

    const [updated] = await this.db
      .update(users)
      .set(updateValues)
      .where(eq(users.id, id))
      .returning();
    if (!updated) return null;
    return this.findUserById(updated.id);
  }

  async listUsers(): Promise<UserRecord[]> {
    await ensureMigrationsApplied();
    const rows = await this.db
      .select({ user: users, role: roles })
      .from(users)
      .innerJoin(roles, eq(users.roleId, roles.id))
      .orderBy(desc(users.createdAt));
    return rows.map((r) =>
      this.mapUserRow(r.user, r.role.name === 'admin' ? 'admin' : 'user')
    );
  }

  private mapTemplateRow(t: typeof templates.$inferSelect): TemplateRecord {
    return {
      ...t,
      pageFormat: (t.pageFormat as 'A4' | 'Letter' | 'Legal') || 'A4',
      orientation: (t.orientation as 'portrait' | 'landscape') || 'portrait',
    };
  }

  async listTemplatesByUser(userId: string): Promise<TemplateRecord[]> {
    const rows = await this.db
      .select()
      .from(templates)
      .where(eq(templates.userId, userId))
      .orderBy(desc(templates.updatedAt));
    return rows.map((r) => this.mapTemplateRow(r));
  }

  async findTemplateById(id: string): Promise<TemplateRecord | null> {
    const rows = await this.db
      .select()
      .from(templates)
      .where(eq(templates.id, id))
      .limit(1);
    return rows[0] ? this.mapTemplateRow(rows[0]) : null;
  }

  async createTemplate(input: {
    userId: string;
    name: string;
    description: string;
    category: string;
    htmlContent: string;
    cssContent: string;
    headerHtml: string;
    footerHtml: string;
    sampleJson: Record<string, unknown>;
    pageFormat: 'A4' | 'Letter' | 'Legal';
    orientation: 'portrait' | 'landscape';
    margins: TemplateMargins;
    isPublic?: boolean;
  }): Promise<TemplateRecord> {
    const [inserted] = await this.db
      .insert(templates)
      .values({
        userId: input.userId,
        name: input.name,
        description: input.description,
        category: input.category,
        htmlContent: input.htmlContent,
        cssContent: input.cssContent,
        headerHtml: input.headerHtml,
        footerHtml: input.footerHtml,
        sampleJson: input.sampleJson,
        pageFormat: input.pageFormat,
        orientation: input.orientation,
        margins: input.margins,
        isPublic: input.isPublic ?? false,
      })
      .returning();
    return this.mapTemplateRow(inserted);
  }

  async updateTemplate(
    id: string,
    userId: string,
    patch: Partial<Omit<TemplateRecord, 'id' | 'userId' | 'createdAt' | 'updatedAt'>>
  ): Promise<TemplateRecord | null> {
    const [updated] = await this.db
      .update(templates)
      .set({ ...patch, updatedAt: new Date() })
      .where(and(eq(templates.id, id), eq(templates.userId, userId)))
      .returning();
    return updated ? this.mapTemplateRow(updated) : null;
  }

  async deleteTemplate(id: string, userId: string): Promise<boolean> {
    const deleted = await this.db
      .delete(templates)
      .where(and(eq(templates.id, id), eq(templates.userId, userId)))
      .returning({ id: templates.id });
    return deleted.length > 0;
  }

  async seedStarterTemplatesForUser(userId: string): Promise<void> {
    const starterSet = new Set<string>(INITIAL_USER_STARTER_SLUGS);
    for (const tpl of STARTER_TEMPLATES) {
      if (!starterSet.has(tpl.slug)) continue;
      await this.createTemplate({
        userId,
        ...tpl,
        isPublic: false,
      });
    }
  }

  private mapGenerationRow(g: typeof generations.$inferSelect): GenerationRecord {
    return {
      ...g,
      sourceType: g.sourceType === 'url' ? 'url' : g.sourceType === 'html' ? 'html' : 'template',
      status: g.status === 'failed' ? 'failed' : 'completed',
      pageFormat: (['A4', 'Letter', 'Legal'].includes(g.pageFormat) ? g.pageFormat : 'A4') as
        | 'A4'
        | 'Letter'
        | 'Legal',
      orientation: g.orientation === 'landscape' ? 'landscape' : 'portrait',
      updatedAt: g.updatedAt ?? g.createdAt,
    };
  }

  async createGeneration(input: {
    userId: string;
    templateId: string | null;
    sourceType: 'template' | 'html' | 'url';
    title: string;
    inputData: Record<string, unknown>;
    status: 'completed' | 'failed';
    fileName: string;
    storageKey: string;
    fileSizeBytes: number;
    pageCount: number;
    pageFormat?: 'A4' | 'Letter' | 'Legal';
    orientation?: 'portrait' | 'landscape';
    engine: string;
    durationMs: number;
    errorMessage?: string | null;
    expiresAt: Date;
  }): Promise<GenerationRecord> {
    await ensureMigrationsApplied();
    const [inserted] = await this.db
      .insert(generations)
      .values({
        userId: input.userId,
        templateId: input.templateId,
        sourceType: input.sourceType,
        title: input.title,
        inputData: input.inputData,
        status: input.status,
        fileName: input.fileName,
        storageKey: input.storageKey,
        fileSizeBytes: input.fileSizeBytes,
        pageCount: input.pageCount,
        pageFormat: input.pageFormat ?? 'A4',
        orientation: input.orientation ?? 'portrait',
        engine: input.engine,
        durationMs: input.durationMs,
        errorMessage: input.errorMessage ?? null,
        expiresAt: input.expiresAt,
      })
      .returning();
    return this.mapGenerationRow(inserted);
  }

  async listGenerationsByUser(userId: string, limit = 100): Promise<GenerationRecord[]> {
    await ensureMigrationsApplied();
    const rows = await this.db
      .select()
      .from(generations)
      .where(eq(generations.userId, userId))
      .orderBy(desc(generations.createdAt))
      .limit(limit);
    return rows.map((r) => this.mapGenerationRow(r));
  }

  async listGenerationsPaginated(
    userId: string,
    query: GenerationListQuery = {}
  ): Promise<GenerationListResult> {
    await ensureMigrationsApplied();
    const page = Math.max(1, Math.floor(query.page ?? 1));
    const limit = Math.min(100, Math.max(1, Math.floor(query.limit ?? 20)));
    const conditions: SQL[] = [eq(generations.userId, userId)];

    if (query.status) {
      conditions.push(eq(generations.status, query.status));
    }
    if (query.sourceType) {
      conditions.push(eq(generations.sourceType, query.sourceType));
    }
    if (query.availability === 'active') {
      const now = new Date();
      conditions.push(eq(generations.status, 'completed'));
      conditions.push(ne(generations.storageKey, ''));
      conditions.push(gte(generations.expiresAt, now));
    } else if (query.availability === 'expired') {
      const now = new Date();
      const expiredCond = or(eq(generations.storageKey, ''), lt(generations.expiresAt, now));
      if (expiredCond) conditions.push(expiredCond);
    }
    if (query.q && query.q.trim()) {
      const pattern = `%${query.q.trim()}%`;
      const searchCond = or(ilike(generations.title, pattern), ilike(generations.fileName, pattern));
      if (searchCond) conditions.push(searchCond);
    }

    const whereClause = and(...conditions);
    const [countRow] = await this.db
      .select({ value: count() })
      .from(generations)
      .where(whereClause);
    const total = Number(countRow?.value ?? 0);
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const safePage = Math.min(page, totalPages);
    const offset = (safePage - 1) * limit;

    const rows = await this.db
      .select()
      .from(generations)
      .where(whereClause)
      .orderBy(desc(generations.createdAt))
      .limit(limit)
      .offset(offset);

    return {
      items: rows.map((r) => this.mapGenerationRow(r)),
      total,
      page: safePage,
      limit,
      totalPages,
    };
  }

  async findGenerationById(id: string): Promise<GenerationRecord | null> {
    await ensureMigrationsApplied();
    const rows = await this.db
      .select()
      .from(generations)
      .where(eq(generations.id, id))
      .limit(1);
    return rows[0] ? this.mapGenerationRow(rows[0]) : null;
  }

  async updateGenerationTitle(
    id: string,
    userId: string,
    patch: { title: string; fileName: string }
  ): Promise<GenerationRecord | null> {
    await ensureMigrationsApplied();
    const [updated] = await this.db
      .update(generations)
      .set({
        title: patch.title,
        fileName: patch.fileName,
        updatedAt: new Date(),
      })
      .where(and(eq(generations.id, id), eq(generations.userId, userId)))
      .returning();
    return updated ? this.mapGenerationRow(updated) : null;
  }

  async deleteGeneration(id: string, userId: string): Promise<GenerationRecord | null> {
    await ensureMigrationsApplied();
    const deleted = await this.db
      .delete(generations)
      .where(and(eq(generations.id, id), eq(generations.userId, userId)))
      .returning();
    return deleted[0] ? this.mapGenerationRow(deleted[0]) : null;
  }

  async countMonthlyGenerations(userId: string): Promise<number> {
    await ensureMigrationsApplied();
    const startOfMonth = new Date();
    startOfMonth.setUTCDate(1);
    startOfMonth.setUTCHours(0, 0, 0, 0);
    const [row] = await this.db
      .select({ value: count() })
      .from(generations)
      .where(
        and(
          eq(generations.userId, userId),
          eq(generations.status, 'completed'),
          gte(generations.createdAt, startOfMonth)
        )
      );
    return Number(row?.value ?? 0);
  }

  async findExpiredGenerations(now: Date): Promise<GenerationRecord[]> {
    const rows = await this.db
      .select()
      .from(generations)
      .where(lt(generations.expiresAt, now));
    return rows.map((r) => this.mapGenerationRow(r));
  }

  async clearExpiredGenerationFiles(ids: string[]): Promise<void> {
    for (const id of ids) {
      await this.db
        .update(generations)
        .set({ storageKey: '' })
        .where(eq(generations.id, id));
    }
  }

  async createApiKey(input: {
    userId: string;
    name: string;
    keyPrefix: string;
    keyHash: string;
    expiresAt?: Date | null;
  }): Promise<ApiKeyRecord> {
    const [inserted] = await this.db
      .insert(apiKeys)
      .values({
        userId: input.userId,
        name: input.name,
        keyPrefix: input.keyPrefix,
        keyHash: input.keyHash,
        expiresAt: input.expiresAt ?? null,
      })
      .returning();
    return inserted;
  }

  async listApiKeysByUser(userId: string): Promise<ApiKeyRecord[]> {
    return this.db
      .select()
      .from(apiKeys)
      .where(eq(apiKeys.userId, userId))
      .orderBy(desc(apiKeys.createdAt));
  }

  async findActiveApiKeyByHash(keyHash: string): Promise<ApiKeyRecord | null> {
    await ensureMigrationsApplied();
    const rows = await this.db
      .select()
      .from(apiKeys)
      .where(eq(apiKeys.keyHash, keyHash))
      .limit(1);
    const key = rows[0];
    if (!key || key.revokedAt) return null;
    if (key.expiresAt && key.expiresAt.getTime() < Date.now()) return null;
    return key;
  }

  async touchApiKey(id: string): Promise<void> {
    await this.db
      .update(apiKeys)
      .set({ lastUsedAt: new Date() })
      .where(eq(apiKeys.id, id));
  }

  async revokeApiKey(id: string, userId: string): Promise<boolean> {
    const updated = await this.db
      .update(apiKeys)
      .set({ revokedAt: new Date() })
      .where(and(eq(apiKeys.id, id), eq(apiKeys.userId, userId)))
      .returning({ id: apiKeys.id });
    return updated.length > 0;
  }

  async deleteApiKey(
    id: string,
    userId: string
  ): Promise<'deleted' | 'not_found' | 'not_revoked'> {
    const rows = await this.db
      .select({ id: apiKeys.id, revokedAt: apiKeys.revokedAt })
      .from(apiKeys)
      .where(and(eq(apiKeys.id, id), eq(apiKeys.userId, userId)))
      .limit(1);
    const existing = rows[0];
    if (!existing) return 'not_found';
    if (!existing.revokedAt) return 'not_revoked';
    const deleted = await this.db
      .delete(apiKeys)
      .where(and(eq(apiKeys.id, id), eq(apiKeys.userId, userId), isNotNull(apiKeys.revokedAt)))
      .returning({ id: apiKeys.id });
    return deleted.length > 0 ? 'deleted' : 'not_found';
  }

  async createAuditLog(input: {
    userId: string | null;
    action: string;
    resourceType: string;
    resourceId?: string | null;
    ipAddress?: string | null;
    metadata?: Record<string, unknown>;
  }): Promise<AuditLogRecord> {
    await ensureMigrationsApplied();
    const [inserted] = await this.db
      .insert(auditLogs)
      .values({
        userId: input.userId,
        action: input.action,
        resourceType: input.resourceType,
        resourceId: input.resourceId ?? null,
        ipAddress: input.ipAddress ?? null,
        metadata: input.metadata ?? {},
      })
      .returning();
    return inserted;
  }

  async listAuditLogs(limit = 50): Promise<AuditLogRecord[]> {
    return this.db
      .select()
      .from(auditLogs)
      .orderBy(desc(auditLogs.createdAt))
      .limit(limit);
  }

  private mapBatchRow(b: typeof batchJobs.$inferSelect): BatchJobRecord {
    return {
      ...b,
      sourceType: b.sourceType === 'html' ? 'html' : 'template',
      status: (['queued', 'processing', 'completed', 'partial', 'failed'].includes(b.status)
        ? b.status
        : 'queued') as BatchStatus,
      webhookStatus: (['none', 'pending', 'delivered', 'failed'].includes(b.webhookStatus)
        ? b.webhookStatus
        : 'none') as BatchWebhookStatus,
      pageFormat: (['A4', 'Letter', 'Legal'].includes(b.pageFormat) ? b.pageFormat : 'A4') as
        | 'A4'
        | 'Letter'
        | 'Legal',
      orientation: b.orientation === 'landscape' ? 'landscape' : 'portrait',
      watermark: b.watermark ?? null,
      items: Array.isArray(b.items) ? b.items : [],
    };
  }

  async createBatchJob(input: {
    userId: string;
    templateId: string | null;
    name: string;
    sourceType: 'template' | 'html';
    totalItems: number;
    webhookUrl?: string;
    webhookSecret?: string;
    pageFormat: 'A4' | 'Letter' | 'Legal';
    orientation: 'portrait' | 'landscape';
    watermark: BatchWatermark | null;
    showPageNumbers: boolean;
    items: BatchItemResult[];
    expiresAt: Date;
  }): Promise<BatchJobRecord> {
    await ensureMigrationsApplied();
    const webhookUrl = input.webhookUrl?.trim() || '';
    const [inserted] = await this.db
      .insert(batchJobs)
      .values({
        userId: input.userId,
        templateId: input.templateId,
        name: input.name,
        sourceType: input.sourceType,
        status: 'queued',
        totalItems: input.totalItems,
        completedItems: 0,
        failedItems: 0,
        webhookUrl,
        webhookSecret: input.webhookSecret || '',
        webhookStatus: webhookUrl ? 'pending' : 'none',
        webhookAttempts: 0,
        pageFormat: input.pageFormat,
        orientation: input.orientation,
        watermark: input.watermark,
        showPageNumbers: input.showPageNumbers,
        items: input.items,
        expiresAt: input.expiresAt,
      })
      .returning();
    return this.mapBatchRow(inserted);
  }

  async listBatchJobsByUser(userId: string, limit = 30): Promise<BatchJobRecord[]> {
    await ensureMigrationsApplied();
    const rows = await this.db
      .select()
      .from(batchJobs)
      .where(eq(batchJobs.userId, userId))
      .orderBy(desc(batchJobs.createdAt))
      .limit(limit);
    return rows.map((r) => this.mapBatchRow(r));
  }

  async findBatchJobById(id: string): Promise<BatchJobRecord | null> {
    await ensureMigrationsApplied();
    const rows = await this.db.select().from(batchJobs).where(eq(batchJobs.id, id)).limit(1);
    return rows[0] ? this.mapBatchRow(rows[0]) : null;
  }

  async updateBatchJob(
    id: string,
    patch: Partial<{
      status: BatchStatus;
      completedItems: number;
      failedItems: number;
      webhookStatus: BatchWebhookStatus;
      webhookAttempts: number;
      webhookLastError: string | null;
      zipStorageKey: string;
      zipFileName: string;
      zipSizeBytes: number;
      items: BatchItemResult[];
      completedAt: Date | null;
    }>
  ): Promise<BatchJobRecord | null> {
    await ensureMigrationsApplied();
    const [updated] = await this.db
      .update(batchJobs)
      .set({ ...patch, updatedAt: new Date() })
      .where(eq(batchJobs.id, id))
      .returning();
    return updated ? this.mapBatchRow(updated) : null;
  }

  async deleteBatchJob(id: string, userId: string): Promise<BatchJobRecord | null> {
    await ensureMigrationsApplied();
    const deleted = await this.db
      .delete(batchJobs)
      .where(and(eq(batchJobs.id, id), eq(batchJobs.userId, userId)))
      .returning();
    return deleted[0] ? this.mapBatchRow(deleted[0]) : null;
  }

  private mapPaymentRow(row: typeof paymentTransactions.$inferSelect): PaymentTransactionRecord {
    return {
      id: row.id,
      userId: row.userId,
      provider: row.provider,
      flowType: row.flowType === 'softpay' ? 'softpay' : 'checkout_session',
      planId: row.planId === 'pro' ? 'pro' : 'starter',
      idempotencyKey: row.idempotencyKey,
      saspayPaymentId: row.saspayPaymentId ?? null,
      saspaySessionId: row.saspaySessionId ?? null,
      checkoutUrl: row.checkoutUrl || '',
      status: (row.status as PaymentStatus) || 'CREATED',
      amount: row.amount,
      charged: row.charged ?? null,
      netAmount: row.netAmount ?? null,
      feeChargeMode: row.feeChargeMode ?? null,
      currency: row.currency,
      country: row.country || '',
      network: row.network || '',
      customerEmail: row.customerEmail || '',
      lastErrorCode: row.lastErrorCode ?? null,
      lastErrorMessage: row.lastErrorMessage ?? null,
      metadata: row.metadata || {},
      fulfilledAt: row.fulfilledAt ?? null,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }

  async createPaymentTransaction(input: {
    userId: string;
    provider?: string;
    flowType: PaymentFlowType;
    planId: 'starter' | 'pro';
    idempotencyKey: string;
    saspayPaymentId?: string | null;
    saspaySessionId?: string | null;
    checkoutUrl?: string;
    status?: PaymentStatus;
    amount: string;
    charged?: string | null;
    netAmount?: string | null;
    feeChargeMode?: string | null;
    currency: string;
    country?: string;
    network?: string;
    customerEmail?: string;
    lastErrorCode?: string | null;
    lastErrorMessage?: string | null;
    metadata?: Record<string, unknown>;
  }): Promise<PaymentTransactionRecord> {
    await ensureMigrationsApplied();
    const [inserted] = await this.db
      .insert(paymentTransactions)
      .values({
        userId: input.userId,
        provider: input.provider || 'saspay',
        flowType: input.flowType,
        planId: input.planId,
        idempotencyKey: input.idempotencyKey,
        saspayPaymentId: input.saspayPaymentId ?? null,
        saspaySessionId: input.saspaySessionId ?? null,
        checkoutUrl: input.checkoutUrl || '',
        status: input.status || 'CREATED',
        amount: input.amount,
        charged: input.charged ?? null,
        netAmount: input.netAmount ?? null,
        feeChargeMode: input.feeChargeMode ?? null,
        currency: input.currency,
        country: input.country || '',
        network: input.network || '',
        customerEmail: input.customerEmail || '',
        lastErrorCode: input.lastErrorCode ?? null,
        lastErrorMessage: input.lastErrorMessage ?? null,
        metadata: input.metadata ?? {},
      })
      .returning();
    return this.mapPaymentRow(inserted);
  }

  async findPaymentTransactionById(id: string): Promise<PaymentTransactionRecord | null> {
    await ensureMigrationsApplied();
    const rows = await this.db
      .select()
      .from(paymentTransactions)
      .where(eq(paymentTransactions.id, id))
      .limit(1);
    return rows[0] ? this.mapPaymentRow(rows[0]) : null;
  }

  async findPaymentTransactionByIdempotencyKey(
    idempotencyKey: string
  ): Promise<PaymentTransactionRecord | null> {
    await ensureMigrationsApplied();
    const rows = await this.db
      .select()
      .from(paymentTransactions)
      .where(eq(paymentTransactions.idempotencyKey, idempotencyKey))
      .limit(1);
    return rows[0] ? this.mapPaymentRow(rows[0]) : null;
  }

  async findPaymentTransactionBySasPayPaymentId(
    saspayPaymentId: string
  ): Promise<PaymentTransactionRecord | null> {
    await ensureMigrationsApplied();
    const rows = await this.db
      .select()
      .from(paymentTransactions)
      .where(eq(paymentTransactions.saspayPaymentId, saspayPaymentId))
      .limit(1);
    return rows[0] ? this.mapPaymentRow(rows[0]) : null;
  }

  async findPaymentTransactionBySasPaySessionId(
    saspaySessionId: string
  ): Promise<PaymentTransactionRecord | null> {
    await ensureMigrationsApplied();
    const rows = await this.db
      .select()
      .from(paymentTransactions)
      .where(eq(paymentTransactions.saspaySessionId, saspaySessionId))
      .limit(1);
    return rows[0] ? this.mapPaymentRow(rows[0]) : null;
  }

  async listPaymentTransactionsByUser(
    userId: string,
    limit = 30
  ): Promise<PaymentTransactionRecord[]> {
    await ensureMigrationsApplied();
    const rows = await this.db
      .select()
      .from(paymentTransactions)
      .where(eq(paymentTransactions.userId, userId))
      .orderBy(desc(paymentTransactions.createdAt))
      .limit(limit);
    return rows.map((r) => this.mapPaymentRow(r));
  }

  async updatePaymentTransaction(
    id: string,
    patch: Partial<{
      saspayPaymentId: string | null;
      saspaySessionId: string | null;
      checkoutUrl: string;
      status: PaymentStatus;
      charged: string | null;
      netAmount: string | null;
      feeChargeMode: string | null;
      lastErrorCode: string | null;
      lastErrorMessage: string | null;
      metadata: Record<string, unknown>;
    }>
  ): Promise<PaymentTransactionRecord | null> {
    await ensureMigrationsApplied();
    const [updated] = await this.db
      .update(paymentTransactions)
      .set({ ...patch, updatedAt: new Date() })
      .where(eq(paymentTransactions.id, id))
      .returning();
    return updated ? this.mapPaymentRow(updated) : null;
  }

  async markPaymentFulfilledAndUpgradeUser(input: {
    transactionId: string;
    saspayPaymentId?: string | null;
    saspaySessionId?: string | null;
    charged?: string | null;
    netAmount?: string | null;
    feeChargeMode?: string | null;
    planId: 'starter' | 'pro';
    monthlyQuota: number;
    planDurationDays: number;
  }): Promise<{
    fulfilledNow: boolean;
    transaction: PaymentTransactionRecord | null;
    user: UserRecord | null;
  }> {
    await ensureMigrationsApplied();
    const result = await this.db.transaction(async (tx) => {
      const now = new Date();
      const [claimed] = await tx
        .update(paymentTransactions)
        .set({
          status: 'SUCCESS',
          fulfilledAt: now,
          updatedAt: now,
          ...(input.saspayPaymentId !== undefined ? { saspayPaymentId: input.saspayPaymentId } : {}),
          ...(input.saspaySessionId !== undefined ? { saspaySessionId: input.saspaySessionId } : {}),
          ...(input.charged !== undefined ? { charged: input.charged } : {}),
          ...(input.netAmount !== undefined ? { netAmount: input.netAmount } : {}),
          ...(input.feeChargeMode !== undefined ? { feeChargeMode: input.feeChargeMode } : {}),
          lastErrorCode: null,
          lastErrorMessage: null,
        })
        .where(
          and(
            eq(paymentTransactions.id, input.transactionId),
            isNull(paymentTransactions.fulfilledAt)
          )
        )
        .returning();

      if (!claimed) {
        const existingRows = await tx
          .select()
          .from(paymentTransactions)
          .where(eq(paymentTransactions.id, input.transactionId))
          .limit(1);
        return {
          fulfilledNow: false,
          transaction: existingRows[0] ? this.mapPaymentRow(existingRows[0]) : null,
          userId: existingRows[0]?.userId ?? null,
        };
      }

      const [existingUser] = await tx
        .select()
        .from(users)
        .where(eq(users.id, claimed.userId))
        .limit(1);

      if (existingUser) {
        const baseTime =
          existingUser.planId === input.planId &&
          existingUser.planExpiresAt &&
          existingUser.planExpiresAt.getTime() > now.getTime()
            ? existingUser.planExpiresAt.getTime()
            : now.getTime();
        const nextExpiresAt = new Date(baseTime + input.planDurationDays * 24 * 60 * 60 * 1000);
        const nextQuota = Math.max(existingUser.monthlyQuota, input.monthlyQuota);
        await tx
          .update(users)
          .set({
            planId: input.planId,
            planExpiresAt: nextExpiresAt,
            monthlyQuota: nextQuota,
            trialStatus: 'exempt',
            updatedAt: now,
          })
          .where(eq(users.id, claimed.userId));
      }

      return {
        fulfilledNow: true,
        transaction: this.mapPaymentRow(claimed),
        userId: claimed.userId,
      };
    });

    const user = result.userId ? await this.findUserById(result.userId) : null;
    return {
      fulfilledNow: result.fulfilledNow,
      transaction: result.transaction,
      user,
    };
  }

  async recordWebhookEventOnce(input: {
    eventKey: string;
    eventType: string;
    saspayPaymentId?: string | null;
    payload: Record<string, unknown>;
  }): Promise<boolean> {
    await ensureMigrationsApplied();
    const inserted = await this.db
      .insert(paymentWebhookEvents)
      .values({
        eventKey: input.eventKey,
        eventType: input.eventType,
        saspayPaymentId: input.saspayPaymentId ?? null,
        payload: input.payload,
      })
      .onConflictDoNothing({ target: paymentWebhookEvents.eventKey })
      .returning({ id: paymentWebhookEvents.id });
    return inserted.length > 0;
  }

  async getSystemStats() {
    const [uRow] = await this.db.select({ value: count() }).from(users);
    const [auRow] = await this.db
      .select({ value: count() })
      .from(users)
      .where(eq(users.isActive, true));
    const [tRow] = await this.db.select({ value: count() }).from(templates);
    const [gRow] = await this.db.select({ value: count() }).from(generations);
    const [kRow] = await this.db.select({ value: count() }).from(apiKeys);
    return {
      totalUsers: Number(uRow?.value ?? 0),
      activeUsers: Number(auRow?.value ?? 0),
      totalTemplates: Number(tRow?.value ?? 0),
      totalGenerations: Number(gRow?.value ?? 0),
      totalApiKeys: Number(kRow?.value ?? 0),
    };
  }
}

interface WebhookEventMemoryRecord {
  id: string;
  eventKey: string;
  eventType: string;
  saspayPaymentId: string | null;
  payload: Record<string, unknown>;
  processedAt: Date;
}

interface LocalStoreData {
  users: UserRecord[];
  templates: TemplateRecord[];
  generations: GenerationRecord[];
  apiKeys: ApiKeyRecord[];
  auditLogs: AuditLogRecord[];
  batchJobs?: BatchJobRecord[];
  paymentTransactions?: PaymentTransactionRecord[];
  paymentWebhookEvents?: WebhookEventMemoryRecord[];
}

export class LocalFallbackRepository implements FlowPdfRepository {
  private storePath: string | null;
  private data: LocalStoreData = {
    users: [],
    templates: [],
    generations: [],
    apiKeys: [],
    auditLogs: [],
    batchJobs: [],
    paymentTransactions: [],
    paymentWebhookEvents: [],
  };
  private loaded = false;

  constructor(persistToDisk = true) {
    this.storePath = persistToDisk
      ? path.resolve(path.dirname(env.storagePath), 'local-db.json')
      : null;
  }

  private reviveDates<T extends object>(obj: T, dateFields: string[]): T {
    const copy: Record<string, unknown> = { ...(obj as Record<string, unknown>) };
    for (const field of dateFields) {
      if (copy[field]) {
        copy[field] = new Date(copy[field] as string);
      }
    }
    return copy as T;
  }

  private async ensureLoaded(): Promise<void> {
    if (this.loaded) return;
    this.loaded = true;
    if (!this.storePath) return;
    try {
      const raw = await fs.readFile(this.storePath, 'utf8');
      const parsed = JSON.parse(raw) as LocalStoreData;
      this.data = {
        users: (parsed.users || []).map((u) => {
          const revived = this.reviveDates(u, [
            'planExpiresAt',
            'trialStartedAt',
            'trialEndsAt',
            'createdAt',
            'updatedAt',
          ]);
          const fallbackStart = revived.trialStartedAt || revived.createdAt || new Date();
          return {
            ...revived,
            passwordHash: revived.passwordHash ?? null,
            googleId: revived.googleId ?? null,
            avatarUrl: revived.avatarUrl || '',
            planId: revived.planId || 'trial',
            planExpiresAt: revived.planExpiresAt ?? null,
            trialStartedAt: fallbackStart,
            trialEndsAt:
              revived.trialEndsAt || new Date(fallbackStart.getTime() + 7 * 24 * 60 * 60 * 1000),
            trialStatus: revived.trialStatus || 'active',
          };
        }),
        templates: (parsed.templates || []).map((t) =>
          this.reviveDates(t, ['createdAt', 'updatedAt'])
        ),
        generations: (parsed.generations || []).map((g) => {
          const revived = this.reviveDates(g, ['expiresAt', 'createdAt', 'updatedAt']);
          return {
            ...revived,
            pageFormat: revived.pageFormat || 'A4',
            orientation: revived.orientation || 'portrait',
            updatedAt: revived.updatedAt || revived.createdAt,
          };
        }),
        apiKeys: (parsed.apiKeys || []).map((k) =>
          this.reviveDates(k, ['lastUsedAt', 'expiresAt', 'revokedAt', 'createdAt'])
        ),
        auditLogs: (parsed.auditLogs || []).map((a) => this.reviveDates(a, ['createdAt'])),
        batchJobs: (parsed.batchJobs || []).map((b) =>
          this.reviveDates(b, ['expiresAt', 'completedAt', 'createdAt', 'updatedAt'])
        ),
        paymentTransactions: (parsed.paymentTransactions || []).map((p) =>
          this.reviveDates(p, ['fulfilledAt', 'createdAt', 'updatedAt'])
        ),
        paymentWebhookEvents: (parsed.paymentWebhookEvents || []).map((w) =>
          this.reviveDates(w, ['processedAt'])
        ),
      };
    } catch {
      // Fresh local store
    }
  }

  private async persist(): Promise<void> {
    if (!this.storePath) return;
    await fs.mkdir(path.dirname(this.storePath), { recursive: true });
    await fs.writeFile(this.storePath, JSON.stringify(this.data, null, 2), 'utf8');
  }

  async countUsers(): Promise<number> {
    await this.ensureLoaded();
    return this.data.users.length;
  }

  async findUserByEmail(email: string): Promise<UserRecord | null> {
    await this.ensureLoaded();
    const lower = email.toLowerCase();
    return this.data.users.find((u) => u.email === lower) ?? null;
  }

  async findUserByGoogleId(googleId: string): Promise<UserRecord | null> {
    await this.ensureLoaded();
    return this.data.users.find((u) => u.googleId === googleId) ?? null;
  }

  async findUserById(id: string): Promise<UserRecord | null> {
    await this.ensureLoaded();
    return this.data.users.find((u) => u.id === id) ?? null;
  }

  async createUser(input: {
    email: string;
    passwordHash: string | null;
    googleId?: string | null;
    fullName: string;
    company?: string;
    avatarUrl?: string;
    roleName: RoleName;
    monthlyQuota: number;
    planId?: UserPlanId;
    planExpiresAt?: Date | null;
    mustChangePassword?: boolean;
    trialStartedAt?: Date;
    trialEndsAt?: Date;
    trialStatus?: TrialStatus;
  }): Promise<UserRecord> {
    await this.ensureLoaded();
    const lower = input.email.toLowerCase();
    if (this.data.users.some((u) => u.email === lower)) {
      throw new Error('Un compte existe déjà avec cette adresse e-mail.');
    }
    const now = new Date();
    const defaults = computeDefaultTrialWindow(now, input.roleName);
    const user: UserRecord = {
      id: crypto.randomUUID(),
      email: lower,
      passwordHash: input.passwordHash ?? null,
      googleId: input.googleId ?? null,
      fullName: input.fullName,
      company: input.company || '',
      avatarUrl: input.avatarUrl || '',
      roleId: input.roleName === 'admin' ? 1 : 2,
      roleName: input.roleName,
      isActive: true,
      mustChangePassword: input.mustChangePassword ?? false,
      monthlyQuota: input.monthlyQuota,
      planId: input.planId ?? 'trial',
      planExpiresAt: input.planExpiresAt ?? null,
      trialStartedAt: input.trialStartedAt ?? defaults.trialStartedAt,
      trialEndsAt: input.trialEndsAt ?? defaults.trialEndsAt,
      trialStatus: input.trialStatus ?? defaults.trialStatus,
      createdAt: now,
      updatedAt: now,
    };
    this.data.users.push(user);
    await this.persist();
    return user;
  }

  async updateUser(
    id: string,
    patch: Partial<{
      fullName: string;
      company: string;
      avatarUrl: string;
      passwordHash: string | null;
      googleId: string | null;
      roleName: RoleName;
      isActive: boolean;
      mustChangePassword: boolean;
      monthlyQuota: number;
      planId: UserPlanId;
      planExpiresAt: Date | null;
      trialStartedAt: Date;
      trialEndsAt: Date;
      trialStatus: TrialStatus;
    }>
  ): Promise<UserRecord | null> {
    await this.ensureLoaded();
    const user = this.data.users.find((u) => u.id === id);
    if (!user) return null;
    if (patch.fullName !== undefined) user.fullName = patch.fullName;
    if (patch.company !== undefined) user.company = patch.company;
    if (patch.avatarUrl !== undefined) user.avatarUrl = patch.avatarUrl;
    if (patch.passwordHash !== undefined) user.passwordHash = patch.passwordHash;
    if (patch.googleId !== undefined) user.googleId = patch.googleId;
    if (patch.roleName !== undefined) {
      user.roleName = patch.roleName;
      user.roleId = patch.roleName === 'admin' ? 1 : 2;
    }
    if (patch.isActive !== undefined) user.isActive = patch.isActive;
    if (patch.mustChangePassword !== undefined) user.mustChangePassword = patch.mustChangePassword;
    if (patch.monthlyQuota !== undefined) user.monthlyQuota = patch.monthlyQuota;
    if (patch.planId !== undefined) user.planId = patch.planId;
    if (patch.planExpiresAt !== undefined) user.planExpiresAt = patch.planExpiresAt;
    if (patch.trialStartedAt !== undefined) user.trialStartedAt = patch.trialStartedAt;
    if (patch.trialEndsAt !== undefined) user.trialEndsAt = patch.trialEndsAt;
    if (patch.trialStatus !== undefined) user.trialStatus = patch.trialStatus;
    user.updatedAt = new Date();
    await this.persist();
    return user;
  }

  async listUsers(): Promise<UserRecord[]> {
    await this.ensureLoaded();
    return [...this.data.users].sort(
      (a, b) => b.createdAt.getTime() - a.createdAt.getTime()
    );
  }

  async listTemplatesByUser(userId: string): Promise<TemplateRecord[]> {
    await this.ensureLoaded();
    return this.data.templates
      .filter((t) => t.userId === userId)
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
  }

  async findTemplateById(id: string): Promise<TemplateRecord | null> {
    await this.ensureLoaded();
    return this.data.templates.find((t) => t.id === id) ?? null;
  }

  async createTemplate(input: {
    userId: string;
    name: string;
    description: string;
    category: string;
    htmlContent: string;
    cssContent: string;
    headerHtml: string;
    footerHtml: string;
    sampleJson: Record<string, unknown>;
    pageFormat: 'A4' | 'Letter' | 'Legal';
    orientation: 'portrait' | 'landscape';
    margins: TemplateMargins;
    isPublic?: boolean;
  }): Promise<TemplateRecord> {
    await this.ensureLoaded();
    const now = new Date();
    const tpl: TemplateRecord = {
      id: crypto.randomUUID(),
      userId: input.userId,
      name: input.name,
      description: input.description,
      category: input.category,
      htmlContent: input.htmlContent,
      cssContent: input.cssContent,
      headerHtml: input.headerHtml,
      footerHtml: input.footerHtml,
      sampleJson: input.sampleJson,
      pageFormat: input.pageFormat,
      orientation: input.orientation,
      margins: input.margins,
      isPublic: input.isPublic ?? false,
      createdAt: now,
      updatedAt: now,
    };
    this.data.templates.push(tpl);
    await this.persist();
    return tpl;
  }

  async updateTemplate(
    id: string,
    userId: string,
    patch: Partial<Omit<TemplateRecord, 'id' | 'userId' | 'createdAt' | 'updatedAt'>>
  ): Promise<TemplateRecord | null> {
    await this.ensureLoaded();
    const tpl = this.data.templates.find((t) => t.id === id && t.userId === userId);
    if (!tpl) return null;
    Object.assign(tpl, patch, { updatedAt: new Date() });
    await this.persist();
    return tpl;
  }

  async deleteTemplate(id: string, userId: string): Promise<boolean> {
    await this.ensureLoaded();
    const idx = this.data.templates.findIndex((t) => t.id === id && t.userId === userId);
    if (idx === -1) return false;
    this.data.templates.splice(idx, 1);
    await this.persist();
    return true;
  }

  async seedStarterTemplatesForUser(userId: string): Promise<void> {
    const starterSet = new Set<string>(INITIAL_USER_STARTER_SLUGS);
    for (const tpl of STARTER_TEMPLATES) {
      if (!starterSet.has(tpl.slug)) continue;
      await this.createTemplate({ userId, ...tpl, isPublic: false });
    }
  }

  async createGeneration(input: {
    userId: string;
    templateId: string | null;
    sourceType: 'template' | 'html' | 'url';
    title: string;
    inputData: Record<string, unknown>;
    status: 'completed' | 'failed';
    fileName: string;
    storageKey: string;
    fileSizeBytes: number;
    pageCount: number;
    pageFormat?: 'A4' | 'Letter' | 'Legal';
    orientation?: 'portrait' | 'landscape';
    engine: string;
    durationMs: number;
    errorMessage?: string | null;
    expiresAt: Date;
  }): Promise<GenerationRecord> {
    await this.ensureLoaded();
    const now = new Date();
    const gen: GenerationRecord = {
      id: crypto.randomUUID(),
      userId: input.userId,
      templateId: input.templateId,
      sourceType: input.sourceType,
      title: input.title,
      inputData: input.inputData,
      status: input.status,
      fileName: input.fileName,
      storageKey: input.storageKey,
      fileSizeBytes: input.fileSizeBytes,
      pageCount: input.pageCount,
      pageFormat: input.pageFormat ?? 'A4',
      orientation: input.orientation ?? 'portrait',
      engine: input.engine,
      durationMs: input.durationMs,
      errorMessage: input.errorMessage ?? null,
      expiresAt: input.expiresAt,
      createdAt: now,
      updatedAt: now,
    };
    this.data.generations.push(gen);
    await this.persist();
    return gen;
  }

  async listGenerationsByUser(userId: string, limit = 100): Promise<GenerationRecord[]> {
    await this.ensureLoaded();
    return this.data.generations
      .filter((g) => g.userId === userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, limit);
  }

  async listGenerationsPaginated(
    userId: string,
    query: GenerationListQuery = {}
  ): Promise<GenerationListResult> {
    await this.ensureLoaded();
    const page = Math.max(1, Math.floor(query.page ?? 1));
    const limit = Math.min(100, Math.max(1, Math.floor(query.limit ?? 20)));
    const nowMs = Date.now();
    const searchLower = query.q?.trim().toLowerCase() || '';

    const filtered = this.data.generations
      .filter((g) => {
        if (g.userId !== userId) return false;
        if (query.status && g.status !== query.status) return false;
        if (query.sourceType && g.sourceType !== query.sourceType) return false;
        const isExpired = !g.storageKey || g.expiresAt.getTime() < nowMs;
        if (query.availability === 'active' && (isExpired || g.status !== 'completed')) {
          return false;
        }
        if (query.availability === 'expired' && !isExpired) {
          return false;
        }
        if (
          searchLower &&
          !g.title.toLowerCase().includes(searchLower) &&
          !g.fileName.toLowerCase().includes(searchLower)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const safePage = Math.min(page, totalPages);
    const offset = (safePage - 1) * limit;

    return {
      items: filtered.slice(offset, offset + limit),
      total,
      page: safePage,
      limit,
      totalPages,
    };
  }

  async findGenerationById(id: string): Promise<GenerationRecord | null> {
    await this.ensureLoaded();
    return this.data.generations.find((g) => g.id === id) ?? null;
  }

  async updateGenerationTitle(
    id: string,
    userId: string,
    patch: { title: string; fileName: string }
  ): Promise<GenerationRecord | null> {
    await this.ensureLoaded();
    const gen = this.data.generations.find((g) => g.id === id && g.userId === userId);
    if (!gen) return null;
    gen.title = patch.title;
    gen.fileName = patch.fileName;
    gen.updatedAt = new Date();
    await this.persist();
    return gen;
  }

  async deleteGeneration(id: string, userId: string): Promise<GenerationRecord | null> {
    await this.ensureLoaded();
    const idx = this.data.generations.findIndex((g) => g.id === id && g.userId === userId);
    if (idx === -1) return null;
    const [removed] = this.data.generations.splice(idx, 1);
    await this.persist();
    return removed;
  }

  async countMonthlyGenerations(userId: string): Promise<number> {
    await this.ensureLoaded();
    const startOfMonth = new Date();
    startOfMonth.setUTCDate(1);
    startOfMonth.setUTCHours(0, 0, 0, 0);
    return this.data.generations.filter(
      (g) =>
        g.userId === userId &&
        g.status === 'completed' &&
        g.createdAt.getTime() >= startOfMonth.getTime()
    ).length;
  }

  async findExpiredGenerations(now: Date): Promise<GenerationRecord[]> {
    await this.ensureLoaded();
    return this.data.generations.filter(
      (g) => Boolean(g.storageKey) && g.expiresAt.getTime() < now.getTime()
    );
  }

  async clearExpiredGenerationFiles(ids: string[]): Promise<void> {
    await this.ensureLoaded();
    const set = new Set(ids);
    for (const g of this.data.generations) {
      if (set.has(g.id)) {
        g.storageKey = '';
      }
    }
    await this.persist();
  }

  async createApiKey(input: {
    userId: string;
    name: string;
    keyPrefix: string;
    keyHash: string;
    expiresAt?: Date | null;
  }): Promise<ApiKeyRecord> {
    await this.ensureLoaded();
    const key: ApiKeyRecord = {
      id: crypto.randomUUID(),
      userId: input.userId,
      name: input.name,
      keyPrefix: input.keyPrefix,
      keyHash: input.keyHash,
      lastUsedAt: null,
      expiresAt: input.expiresAt ?? null,
      revokedAt: null,
      createdAt: new Date(),
    };
    this.data.apiKeys.push(key);
    await this.persist();
    return key;
  }

  async listApiKeysByUser(userId: string): Promise<ApiKeyRecord[]> {
    await this.ensureLoaded();
    return this.data.apiKeys
      .filter((k) => k.userId === userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async findActiveApiKeyByHash(keyHash: string): Promise<ApiKeyRecord | null> {
    await this.ensureLoaded();
    const key = this.data.apiKeys.find((k) => k.keyHash === keyHash);
    if (!key || key.revokedAt) return null;
    if (key.expiresAt && key.expiresAt.getTime() < Date.now()) return null;
    return key;
  }

  async touchApiKey(id: string): Promise<void> {
    await this.ensureLoaded();
    const key = this.data.apiKeys.find((k) => k.id === id);
    if (key) {
      key.lastUsedAt = new Date();
      await this.persist();
    }
  }

  async revokeApiKey(id: string, userId: string): Promise<boolean> {
    await this.ensureLoaded();
    const key = this.data.apiKeys.find((k) => k.id === id && k.userId === userId);
    if (!key) return false;
    key.revokedAt = new Date();
    await this.persist();
    return true;
  }

  async deleteApiKey(
    id: string,
    userId: string
  ): Promise<'deleted' | 'not_found' | 'not_revoked'> {
    await this.ensureLoaded();
    const index = this.data.apiKeys.findIndex((k) => k.id === id && k.userId === userId);
    if (index === -1) return 'not_found';
    if (!this.data.apiKeys[index].revokedAt) return 'not_revoked';
    this.data.apiKeys.splice(index, 1);
    await this.persist();
    return 'deleted';
  }

  async createAuditLog(input: {
    userId: string | null;
    action: string;
    resourceType: string;
    resourceId?: string | null;
    ipAddress?: string | null;
    metadata?: Record<string, unknown>;
  }): Promise<AuditLogRecord> {
    await this.ensureLoaded();
    const entry: AuditLogRecord = {
      id: crypto.randomUUID(),
      userId: input.userId,
      action: input.action,
      resourceType: input.resourceType,
      resourceId: input.resourceId ?? null,
      ipAddress: input.ipAddress ?? null,
      metadata: input.metadata ?? {},
      createdAt: new Date(),
    };
    this.data.auditLogs.push(entry);
    if (this.data.auditLogs.length > 500) {
      this.data.auditLogs = this.data.auditLogs.slice(-500);
    }
    await this.persist();
    return entry;
  }

  async listAuditLogs(limit = 50): Promise<AuditLogRecord[]> {
    await this.ensureLoaded();
    return [...this.data.auditLogs]
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, limit);
  }

  async createBatchJob(input: {
    userId: string;
    templateId: string | null;
    name: string;
    sourceType: 'template' | 'html';
    totalItems: number;
    webhookUrl?: string;
    webhookSecret?: string;
    pageFormat: 'A4' | 'Letter' | 'Legal';
    orientation: 'portrait' | 'landscape';
    watermark: BatchWatermark | null;
    showPageNumbers: boolean;
    items: BatchItemResult[];
    expiresAt: Date;
  }): Promise<BatchJobRecord> {
    await this.ensureLoaded();
    const now = new Date();
    const webhookUrl = input.webhookUrl?.trim() || '';
    const batch: BatchJobRecord = {
      id: crypto.randomUUID(),
      userId: input.userId,
      templateId: input.templateId,
      name: input.name,
      sourceType: input.sourceType,
      status: 'queued',
      totalItems: input.totalItems,
      completedItems: 0,
      failedItems: 0,
      webhookUrl,
      webhookSecret: input.webhookSecret || '',
      webhookStatus: webhookUrl ? 'pending' : 'none',
      webhookAttempts: 0,
      webhookLastError: null,
      zipStorageKey: '',
      zipFileName: '',
      zipSizeBytes: 0,
      pageFormat: input.pageFormat,
      orientation: input.orientation,
      watermark: input.watermark,
      showPageNumbers: input.showPageNumbers,
      items: input.items,
      expiresAt: input.expiresAt,
      completedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    if (!this.data.batchJobs) this.data.batchJobs = [];
    this.data.batchJobs.push(batch);
    await this.persist();
    return batch;
  }

  async listBatchJobsByUser(userId: string, limit = 30): Promise<BatchJobRecord[]> {
    await this.ensureLoaded();
    return (this.data.batchJobs || [])
      .filter((b) => b.userId === userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, limit);
  }

  async findBatchJobById(id: string): Promise<BatchJobRecord | null> {
    await this.ensureLoaded();
    return (this.data.batchJobs || []).find((b) => b.id === id) ?? null;
  }

  async updateBatchJob(
    id: string,
    patch: Partial<{
      status: BatchStatus;
      completedItems: number;
      failedItems: number;
      webhookStatus: BatchWebhookStatus;
      webhookAttempts: number;
      webhookLastError: string | null;
      zipStorageKey: string;
      zipFileName: string;
      zipSizeBytes: number;
      items: BatchItemResult[];
      completedAt: Date | null;
    }>
  ): Promise<BatchJobRecord | null> {
    await this.ensureLoaded();
    const batch = (this.data.batchJobs || []).find((b) => b.id === id);
    if (!batch) return null;
    Object.assign(batch, patch, { updatedAt: new Date() });
    await this.persist();
    return batch;
  }

  async deleteBatchJob(id: string, userId: string): Promise<BatchJobRecord | null> {
    await this.ensureLoaded();
    if (!this.data.batchJobs) return null;
    const idx = this.data.batchJobs.findIndex((b) => b.id === id && b.userId === userId);
    if (idx === -1) return null;
    const [removed] = this.data.batchJobs.splice(idx, 1);
    await this.persist();
    return removed;
  }

  async createPaymentTransaction(input: {
    userId: string;
    provider?: string;
    flowType: PaymentFlowType;
    planId: 'starter' | 'pro';
    idempotencyKey: string;
    saspayPaymentId?: string | null;
    saspaySessionId?: string | null;
    checkoutUrl?: string;
    status?: PaymentStatus;
    amount: string;
    charged?: string | null;
    netAmount?: string | null;
    feeChargeMode?: string | null;
    currency: string;
    country?: string;
    network?: string;
    customerEmail?: string;
    lastErrorCode?: string | null;
    lastErrorMessage?: string | null;
    metadata?: Record<string, unknown>;
  }): Promise<PaymentTransactionRecord> {
    await this.ensureLoaded();
    if (!this.data.paymentTransactions) this.data.paymentTransactions = [];
    const now = new Date();
    const tx: PaymentTransactionRecord = {
      id: crypto.randomUUID(),
      userId: input.userId,
      provider: input.provider || 'saspay',
      flowType: input.flowType,
      planId: input.planId,
      idempotencyKey: input.idempotencyKey,
      saspayPaymentId: input.saspayPaymentId ?? null,
      saspaySessionId: input.saspaySessionId ?? null,
      checkoutUrl: input.checkoutUrl || '',
      status: input.status || 'CREATED',
      amount: input.amount,
      charged: input.charged ?? null,
      netAmount: input.netAmount ?? null,
      feeChargeMode: input.feeChargeMode ?? null,
      currency: input.currency,
      country: input.country || '',
      network: input.network || '',
      customerEmail: input.customerEmail || '',
      lastErrorCode: input.lastErrorCode ?? null,
      lastErrorMessage: input.lastErrorMessage ?? null,
      metadata: input.metadata ?? {},
      fulfilledAt: null,
      createdAt: now,
      updatedAt: now,
    };
    this.data.paymentTransactions.push(tx);
    await this.persist();
    return tx;
  }

  async findPaymentTransactionById(id: string): Promise<PaymentTransactionRecord | null> {
    await this.ensureLoaded();
    return (this.data.paymentTransactions || []).find((t) => t.id === id) ?? null;
  }

  async findPaymentTransactionByIdempotencyKey(
    idempotencyKey: string
  ): Promise<PaymentTransactionRecord | null> {
    await this.ensureLoaded();
    return (
      (this.data.paymentTransactions || []).find((t) => t.idempotencyKey === idempotencyKey) ?? null
    );
  }

  async findPaymentTransactionBySasPayPaymentId(
    saspayPaymentId: string
  ): Promise<PaymentTransactionRecord | null> {
    await this.ensureLoaded();
    return (
      (this.data.paymentTransactions || []).find((t) => t.saspayPaymentId === saspayPaymentId) ??
      null
    );
  }

  async findPaymentTransactionBySasPaySessionId(
    saspaySessionId: string
  ): Promise<PaymentTransactionRecord | null> {
    await this.ensureLoaded();
    return (
      (this.data.paymentTransactions || []).find((t) => t.saspaySessionId === saspaySessionId) ??
      null
    );
  }

  async listPaymentTransactionsByUser(
    userId: string,
    limit = 30
  ): Promise<PaymentTransactionRecord[]> {
    await this.ensureLoaded();
    return (this.data.paymentTransactions || [])
      .filter((t) => t.userId === userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, limit);
  }

  async updatePaymentTransaction(
    id: string,
    patch: Partial<{
      saspayPaymentId: string | null;
      saspaySessionId: string | null;
      checkoutUrl: string;
      status: PaymentStatus;
      charged: string | null;
      netAmount: string | null;
      feeChargeMode: string | null;
      lastErrorCode: string | null;
      lastErrorMessage: string | null;
      metadata: Record<string, unknown>;
    }>
  ): Promise<PaymentTransactionRecord | null> {
    await this.ensureLoaded();
    const tx = (this.data.paymentTransactions || []).find((t) => t.id === id);
    if (!tx) return null;
    Object.assign(tx, patch, { updatedAt: new Date() });
    await this.persist();
    return tx;
  }

  async markPaymentFulfilledAndUpgradeUser(input: {
    transactionId: string;
    saspayPaymentId?: string | null;
    saspaySessionId?: string | null;
    charged?: string | null;
    netAmount?: string | null;
    feeChargeMode?: string | null;
    planId: 'starter' | 'pro';
    monthlyQuota: number;
    planDurationDays: number;
  }): Promise<{
    fulfilledNow: boolean;
    transaction: PaymentTransactionRecord | null;
    user: UserRecord | null;
  }> {
    await this.ensureLoaded();
    const tx = (this.data.paymentTransactions || []).find((t) => t.id === input.transactionId);
    if (!tx) {
      return { fulfilledNow: false, transaction: null, user: null };
    }
    if (tx.fulfilledAt) {
      const existingUser = await this.findUserById(tx.userId);
      return { fulfilledNow: false, transaction: tx, user: existingUser };
    }
    const now = new Date();
    tx.status = 'SUCCESS';
    tx.fulfilledAt = now;
    tx.updatedAt = now;
    if (input.saspayPaymentId !== undefined) tx.saspayPaymentId = input.saspayPaymentId;
    if (input.saspaySessionId !== undefined) tx.saspaySessionId = input.saspaySessionId;
    if (input.charged !== undefined) tx.charged = input.charged;
    if (input.netAmount !== undefined) tx.netAmount = input.netAmount;
    if (input.feeChargeMode !== undefined) tx.feeChargeMode = input.feeChargeMode;
    tx.lastErrorCode = null;
    tx.lastErrorMessage = null;

    const user = this.data.users.find((u) => u.id === tx.userId) ?? null;
    if (user) {
      const baseTime =
        user.planId === input.planId &&
        user.planExpiresAt &&
        user.planExpiresAt.getTime() > now.getTime()
          ? user.planExpiresAt.getTime()
          : now.getTime();
      user.planId = input.planId;
      user.planExpiresAt = new Date(baseTime + input.planDurationDays * 24 * 60 * 60 * 1000);
      user.monthlyQuota = Math.max(user.monthlyQuota, input.monthlyQuota);
      user.trialStatus = 'exempt';
      user.updatedAt = now;
    }

    await this.persist();
    return { fulfilledNow: true, transaction: tx, user };
  }

  async recordWebhookEventOnce(input: {
    eventKey: string;
    eventType: string;
    saspayPaymentId?: string | null;
    payload: Record<string, unknown>;
  }): Promise<boolean> {
    await this.ensureLoaded();
    if (!this.data.paymentWebhookEvents) this.data.paymentWebhookEvents = [];
    if (this.data.paymentWebhookEvents.some((e) => e.eventKey === input.eventKey)) {
      return false;
    }
    this.data.paymentWebhookEvents.push({
      id: crypto.randomUUID(),
      eventKey: input.eventKey,
      eventType: input.eventType,
      saspayPaymentId: input.saspayPaymentId ?? null,
      payload: input.payload,
      processedAt: new Date(),
    });
    await this.persist();
    return true;
  }

  async getSystemStats() {
    await this.ensureLoaded();
    return {
      totalUsers: this.data.users.length,
      activeUsers: this.data.users.filter((u) => u.isActive).length,
      totalTemplates: this.data.templates.length,
      totalGenerations: this.data.generations.length,
      totalApiKeys: this.data.apiKeys.length,
    };
  }
}

let activeRepo: FlowPdfRepository | null = null;

export function getRepository(): FlowPdfRepository {
  if (!activeRepo) {
    activeRepo = isDatabaseConfigured()
      ? new PostgresRepository()
      : new LocalFallbackRepository(true);
  }
  return activeRepo;
}

export function setRepositoryForTest(repo: FlowPdfRepository | null) {
  activeRepo = repo;
}
