-- Migration 0003 : Cycle de vie complet des générations PDF (format, orientation, horodatage de mise à jour, index de filtrage)

ALTER TABLE generations
  ADD COLUMN IF NOT EXISTS page_format TEXT NOT NULL DEFAULT 'A4',
  ADD COLUMN IF NOT EXISTS orientation TEXT NOT NULL DEFAULT 'portrait',
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE INDEX IF NOT EXISTS idx_generations_user_status_created
  ON generations (user_id, status, created_at DESC);
