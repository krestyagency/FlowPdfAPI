-- Migration complémentaire idempotente : garantit que toutes les tables et colonnes
-- attendues par Drizzle / PostgresRepository existent bien (y compris sur une base préexistante).

INSERT INTO roles (name, description, permissions)
VALUES
  ('admin', 'Administrateur de la plateforme FlowPDF', '["templates:rw","pdfs:rw","keys:rw","admin:rw"]'::jsonb),
  ('user', 'Utilisateur standard', '["templates:rw","pdfs:rw","keys:rw"]'::jsonb)
ON CONFLICT (name) DO NOTHING;

ALTER TABLE users ADD COLUMN IF NOT EXISTS company TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS monthly_quota INTEGER NOT NULL DEFAULT 250;
ALTER TABLE users ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE users ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE templates ADD COLUMN IF NOT EXISTS description TEXT NOT NULL DEFAULT '';
ALTER TABLE templates ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'Général';
ALTER TABLE templates ADD COLUMN IF NOT EXISTS css_content TEXT NOT NULL DEFAULT '';
ALTER TABLE templates ADD COLUMN IF NOT EXISTS header_html TEXT NOT NULL DEFAULT '';
ALTER TABLE templates ADD COLUMN IF NOT EXISTS footer_html TEXT NOT NULL DEFAULT '';
ALTER TABLE templates ADD COLUMN IF NOT EXISTS sample_json JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE templates ADD COLUMN IF NOT EXISTS page_format TEXT NOT NULL DEFAULT 'A4';
ALTER TABLE templates ADD COLUMN IF NOT EXISTS orientation TEXT NOT NULL DEFAULT 'portrait';
ALTER TABLE templates ADD COLUMN IF NOT EXISTS margins JSONB NOT NULL DEFAULT '{"top":"18mm","right":"15mm","bottom":"18mm","left":"15mm"}'::jsonb;
ALTER TABLE templates ADD COLUMN IF NOT EXISTS is_public BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE templates ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE templates ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
