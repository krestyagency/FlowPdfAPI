-- Migration 0008 : Abonnements utilisateurs et transactions de paiement SasPay

ALTER TABLE users ADD COLUMN IF NOT EXISTS plan_id TEXT NOT NULL DEFAULT 'trial';
ALTER TABLE users ADD COLUMN IF NOT EXISTS plan_expires_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS payment_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider TEXT NOT NULL DEFAULT 'saspay',
  flow_type TEXT NOT NULL, -- 'checkout_session' | 'softpay'
  plan_id TEXT NOT NULL,   -- 'starter' | 'pro'
  idempotency_key TEXT NOT NULL UNIQUE,
  saspay_payment_id TEXT,
  saspay_session_id TEXT,
  checkout_url TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'CREATED', -- 'CREATED' | 'PENDING' | 'SUCCESS' | 'FAILED' | 'CANCELLED' | 'EXPIRED'
  amount TEXT NOT NULL,
  charged TEXT,
  net_amount TEXT,
  fee_charge_mode TEXT,
  currency TEXT NOT NULL DEFAULT 'XOF',
  country TEXT NOT NULL DEFAULT '',
  network TEXT NOT NULL DEFAULT '',
  customer_email TEXT NOT NULL DEFAULT '',
  last_error_code TEXT,
  last_error_message TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  fulfilled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_payment_transactions_saspay_payment_id
  ON payment_transactions (saspay_payment_id)
  WHERE saspay_payment_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_payment_transactions_saspay_session_id
  ON payment_transactions (saspay_session_id)
  WHERE saspay_session_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_payment_transactions_user_created
  ON payment_transactions (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS payment_webhook_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_key TEXT NOT NULL UNIQUE,
  event_type TEXT NOT NULL,
  saspay_payment_id TEXT,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
