-- Migration 0005 : Photo de profil utilisateur (avatar_url)

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS avatar_url TEXT NOT NULL DEFAULT '';
