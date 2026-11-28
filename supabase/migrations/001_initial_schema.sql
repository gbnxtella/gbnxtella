-- MIGRATION: Initial schema for romantic confession website
-- Purpose: Core tables for letters, site settings, music settings, and media
-- Author: Agent 04 - Backend Architect
-- Date: 2026-11-27

-- Enable UUID extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================================
-- TABLE: letters
-- Purpose: Store romantic letters/notes for display
-- ============================================================================
CREATE TABLE IF NOT EXISTS letters (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT NOT NULL,
  preview TEXT NOT NULL,
  content TEXT NOT NULL,
  cover_image TEXT,
  is_published BOOLEAN NOT NULL DEFAULT false,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Index for efficient querying
CREATE INDEX IF NOT EXISTS idx_letters_display_order ON letters(display_order);
CREATE INDEX IF NOT EXISTS idx_letters_published ON letters(is_published);

-- Row Level Security Policies
ALTER TABLE letters ENABLE ROW LEVEL SECURITY;

-- Allow public read access to published letters
CREATE POLICY "Public can read published letters"
  ON letters
  FOR SELECT
  TO public
  USING (is_published = true);

-- Service role can modify all letters
CREATE POLICY "Service role can manage all letters"
  ON letters
  FOR ALL
  TO authenticated
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

-- ============================================================================
-- TABLE: site_settings
-- Purpose: Store site-wide settings and configuration
-- ============================================================================
CREATE TABLE IF NOT EXISTS site_settings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  setting_key TEXT NOT NULL UNIQUE,
  setting_value TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Row Level Security Policies
ALTER TABLE site_settings ENABLE ROW LEVEL SECURITY;

-- Allow authenticated users to read settings
CREATE POLICY "Authenticated can read site settings"
  ON site_settings
  FOR SELECT
  TO authenticated
  USING (true);

-- Only service role can modify settings
CREATE POLICY "Service role can manage site settings"
  ON site_settings
  FOR ALL
  TO authenticated
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

-- ============================================================================
-- TABLE: music_settings
-- Purpose: Store music/playlist configuration for background audio
-- ============================================================================
CREATE TABLE IF NOT EXISTS music_settings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  playlist_name TEXT NOT NULL,
  spotify_playlist_id TEXT,
  is_active BOOLEAN NOT NULL DEFAULT false,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Row Level Security Policies
ALTER TABLE music_settings ENABLE ROW LEVEL SECURITY;

-- Allow authenticated users to read active playlists
CREATE POLICY "Authenticated can read active music settings"
  ON music_settings
  FOR SELECT
  TO authenticated
  USING (is_active = true);

-- Service role can manage all playlists
CREATE POLICY "Service role can manage all music settings"
  ON music_settings
  FOR ALL
  TO authenticated
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

-- ============================================================================
-- TABLE: media
-- Purpose: Store uploaded media files with metadata
-- ============================================================================
CREATE TABLE IF NOT EXISTS media (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  file_path TEXT NOT NULL,
  file_type TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- TABLE: confessions
-- Purpose: Store the dedicated, published confession experience
-- ============================================================================
CREATE TABLE IF NOT EXISTS confessions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT NOT NULL,
  recipient_name TEXT NOT NULL,
  subtitle TEXT,
  content TEXT NOT NULL,
  signature TEXT,
  closing_message TEXT,
  is_published BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE confessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can read published confessions"
  ON confessions FOR SELECT TO public
  USING (is_published = true);

CREATE POLICY "Service role can manage confessions"
  ON confessions FOR ALL TO authenticated
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

-- ============================================================================
-- TABLE: secret_messages
-- Purpose: Controlled hidden-surprise content
-- ============================================================================
CREATE TABLE IF NOT EXISTS secret_messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  trigger_key TEXT NOT NULL UNIQUE,
  is_published BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE secret_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public cannot enumerate secret messages"
  ON secret_messages FOR SELECT TO public
  USING (false);

CREATE POLICY "Service role can manage secret messages"
  ON secret_messages FOR ALL TO authenticated
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

-- Row Level Security Policies
ALTER TABLE media ENABLE ROW LEVEL SECURITY;

-- Allow public access to media files via authenticated URLs
-- Note: Media access control is typically handled via Storage buckets
CREATE POLICY "Authenticated can read media"
  ON media
  FOR SELECT
  TO authenticated
  USING (true);

-- Service role can manage media metadata
CREATE POLICY "Service role can manage media"
  ON media
  FOR ALL
  TO authenticated
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

-- ============================================================================
-- TRIGGERS: Automatic updated_at timestamps
-- ============================================================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ language 'plpgsql';

-- Trigger for letters table
DROP TRIGGER IF EXISTS update_letters_updated_at ON letters;
CREATE TRIGGER update_letters_updated_at
  BEFORE UPDATE ON letters
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Trigger for site_settings table
DROP TRIGGER IF EXISTS update_site_settings_updated_at ON site_settings;
CREATE TRIGGER update_site_settings_updated_at
  BEFORE UPDATE ON site_settings
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- SEED DATA: Initial site settings
-- ============================================================================
INSERT INTO site_settings (setting_key, setting_value)
VALUES
  ('site_title', 'Romantic Confessions')
  ON CONFLICT (setting_key) DO NOTHING;

INSERT INTO site_settings (setting_key, setting_value)
VALUES
  ('intro_text', 'Every love story deserves to be shared.')
  ON CONFLICT (setting_key) DO NOTHING;

INSERT INTO site_settings (setting_key, setting_value)
VALUES
  ('confession_text', 'You made my world feel like a fairy tale.')
  ON CONFLICT (setting_key) DO NOTHING;

INSERT INTO site_settings (setting_key, setting_value)
VALUES
  ('enable_privacy_mode', 'false')
  ON CONFLICT (setting_key) DO NOTHING;

INSERT INTO site_settings (setting_key, setting_value)
VALUES
  ('brand_color', '#7c3aed')
  ON CONFLICT (setting_key) DO NOTHING;

-- ============================================================================
-- NOTES:
-- 1. Row Level Security policies ensure backend security without exposing
--    service role credentials
-- 2. Service role can always bypass RLS policies for administrative tasks
-- 3. Clients use anon key which is safe to expose in browser
-- 4. Storage bucket policies should be configured separately in Supabase dashboard
-- ============================================================================