export type UserRole = 'admin' | 'user';

export interface UserTrialState {
  status: 'active' | 'expired' | 'exempt';
  startedAt: string;
  endsAt: string;
  daysRemaining: number;
  isExpired: boolean;
}

export interface User {
  id: string;
  email: string;
  fullName: string;
  company: string;
  avatarUrl?: string;
  role: UserRole;
  isActive: boolean;
  mustChangePassword?: boolean;
  hasPassword?: boolean;
  googleLinked?: boolean;
  monthlyQuota: number;
  monthlyUsed?: number;
  planId?: 'trial' | 'starter' | 'pro' | 'enterprise';
  planExpiresAt?: string | null;
  trial?: UserTrialState;
  createdAt: string;
}

export interface TemplateMargins {
  top: string;
  right: string;
  bottom: string;
  left: string;
}

export interface PdfTemplate {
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
  createdAt: string;
  updatedAt: string;
}

export interface CatalogTemplate {
  slug: string;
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
}

export interface PdfGeneration {
  id: string;
  templateId: string | null;
  sourceType: 'template' | 'html' | 'url';
  title: string;
  status: 'completed' | 'failed';
  fileName: string;
  fileSizeBytes: number;
  pageCount: number;
  pageFormat?: 'A4' | 'Letter' | 'Legal';
  orientation?: 'portrait' | 'landscape';
  engine: string;
  durationMs: number;
  errorMessage?: string | null;
  inputData?: Record<string, unknown>;
  isExpired?: boolean;
  expiresAt: string;
  createdAt: string;
  updatedAt?: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiKeyItem {
  id: string;
  name: string;
  keyPrefix: string;
  lastUsedAt: string | null;
  expiresAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

export interface AuditLogItem {
  id: string;
  userId: string | null;
  action: string;
  resourceType: string;
  resourceId: string | null;
  ipAddress: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface AdminStats {
  totalUsers: number;
  activeUsers: number;
  totalTemplates: number;
  totalGenerations: number;
  totalApiKeys: number;
}

export interface WatermarkPayload {
  text: string;
  color?: string;
  opacity?: number;
  fontSize?: number;
}

export interface BatchItemResult {
  index: number;
  title: string;
  status: 'pending' | 'completed' | 'failed';
  generationId?: string | null;
  fileName?: string | null;
  fileSizeBytes?: number;
  errorMessage?: string | null;
}

export interface BatchJob {
  id: string;
  templateId: string | null;
  name: string;
  sourceType: 'template' | 'html';
  status: 'queued' | 'processing' | 'completed' | 'partial' | 'failed';
  totalItems: number;
  completedItems: number;
  failedItems: number;
  webhookUrl: string | null;
  hasWebhookSecret: boolean;
  webhookStatus: 'none' | 'pending' | 'delivered' | 'failed';
  webhookAttempts: number;
  webhookLastError: string | null;
  zipAvailable: boolean;
  zipFileName: string | null;
  zipSizeBytes: number;
  zipDownloadUrl: string | null;
  pageFormat: 'A4' | 'Letter' | 'Legal';
  orientation: 'portrait' | 'landscape';
  watermark: WatermarkPayload | null;
  showPageNumbers: boolean;
  items: BatchItemResult[];
  expiresAt: string;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type SasPayPlanId = 'starter' | 'pro';
export type SasPayFlowType = 'checkout_session' | 'softpay';
export type PaymentTransactionStatus =
  | 'CREATED'
  | 'PENDING'
  | 'SUCCESS'
  | 'FAILED'
  | 'CANCELLED'
  | 'EXPIRED';

export interface PaymentTransactionItem {
  id: string;
  provider: string;
  flowType: SasPayFlowType;
  planId: SasPayPlanId;
  planName: string;
  saspayPaymentId: string | null;
  saspaySessionId: string | null;
  checkoutUrl: string | null;
  status: PaymentTransactionStatus;
  amount: string;
  charged: string | null;
  netAmount: string | null;
  feeChargeMode: string | null;
  currency: string;
  country: string | null;
  network: string | null;
  requiresOtp: boolean;
  lastErrorCode: string | null;
  lastErrorMessage: string | null;
  fulfilledAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SasPayPlanSpec {
  id: SasPayPlanId;
  name: string;
  monthlyQuota: number;
  durationDays: number;
  prices: Record<'XOF' | 'XAF' | 'USD', string>;
}

export interface SasPayStatusResponse {
  configured: boolean;
  webhookConfigured: boolean;
  mode: 'live' | 'test' | 'unconfigured';
  plans: SasPayPlanSpec[];
}

export interface SasPayNetworkOption {
  code?: string;
  name?: string;
  display_name?: string;
  requires_otp?: boolean;
  otp_required?: boolean;
  otp_instructions?: string;
  currencies?: string[];
}

export interface SasPayCountryOption {
  code?: string;
  iso_code?: string;
  name: string;
  currency?: string;
  default_currency?: string;
  currencies?: string[];
  dial_code?: string;
  networks?: SasPayNetworkOption[];
  providers?: SasPayNetworkOption[];
}


