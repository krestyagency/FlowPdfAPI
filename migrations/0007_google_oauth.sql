-- Migration 0007 : Authentification OAuth 2.0 Google (google_id + mot de passe nullable)

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS google_id TEXT;

ALTER TABLE users
  ALTER COLUMN password_hash DROP NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_google_id_unique
  ON users(google_id)
  WHERE google_id IS NOT NULL;
