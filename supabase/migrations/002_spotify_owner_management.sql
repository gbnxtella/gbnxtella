-- Add secure owner-managed Spotify configuration without changing existing routes.
ALTER TABLE music_settings
  ADD COLUMN IF NOT EXISTS spotify_playlist_uri TEXT,
  ADD COLUMN IF NOT EXISTS is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS is_default BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

UPDATE music_settings
SET spotify_playlist_uri = 'spotify:playlist:' || spotify_playlist_id
WHERE spotify_playlist_id IS NOT NULL
  AND spotify_playlist_uri IS NULL;

WITH active_rows AS (
  SELECT id, ROW_NUMBER() OVER (ORDER BY display_order, created_at, id) AS row_number
  FROM music_settings
  WHERE is_active
)
UPDATE music_settings
SET is_active = FALSE
WHERE id IN (SELECT id FROM active_rows WHERE row_number > 1);

WITH default_rows AS (
  SELECT id, ROW_NUMBER() OVER (ORDER BY display_order, created_at, id) AS row_number
  FROM music_settings
  WHERE is_default
)
UPDATE music_settings
SET is_default = FALSE
WHERE id IN (SELECT id FROM default_rows WHERE row_number > 1);

CREATE UNIQUE INDEX IF NOT EXISTS idx_music_settings_single_active
  ON music_settings (is_active)
  WHERE is_active;

CREATE UNIQUE INDEX IF NOT EXISTS idx_music_settings_single_default
  ON music_settings (is_default)
  WHERE is_default;

CREATE UNIQUE INDEX IF NOT EXISTS idx_music_settings_spotify_playlist_id
  ON music_settings (spotify_playlist_id)
  WHERE spotify_playlist_id IS NOT NULL;

DROP POLICY IF EXISTS "Authenticated can read active music settings" ON music_settings;
DROP POLICY IF EXISTS "Public can read enabled music settings" ON music_settings;
CREATE POLICY "Public can read enabled music settings"
  ON music_settings
  FOR SELECT
  TO anon, authenticated
  USING (is_enabled = TRUE);
GRANT SELECT ON TABLE music_settings TO anon, authenticated;
GRANT ALL ON TABLE music_settings TO service_role;

DROP TRIGGER IF EXISTS update_music_settings_updated_at ON music_settings;
CREATE TRIGGER update_music_settings_updated_at
  BEFORE UPDATE ON music_settings
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TABLE IF NOT EXISTS spotify_owner_tokens (
  id TEXT PRIMARY KEY CHECK (id = 'owner'),
  owner_user_id TEXT NOT NULL,
  access_token_encrypted TEXT NOT NULL,
  refresh_token_encrypted TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE spotify_owner_tokens ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE spotify_owner_tokens FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE spotify_owner_tokens TO service_role;

CREATE OR REPLACE FUNCTION set_active_music_playlist(p_playlist_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM music_settings
    WHERE id = p_playlist_id
      AND is_enabled = TRUE
  ) THEN
    RAISE EXCEPTION 'Enabled playlist not found';
  END IF;

  UPDATE music_settings
  SET is_active = FALSE
  WHERE is_active;

  UPDATE music_settings
  SET is_active = TRUE
  WHERE id = p_playlist_id;
END;
$$;

REVOKE ALL ON FUNCTION set_active_music_playlist(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION set_active_music_playlist(UUID) TO service_role;

CREATE OR REPLACE FUNCTION set_default_music_playlist(p_playlist_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM music_settings
    WHERE id = p_playlist_id
      AND is_enabled = TRUE
  ) THEN
    RAISE EXCEPTION 'Enabled playlist not found';
  END IF;

  UPDATE music_settings
  SET is_default = FALSE
  WHERE is_default;

  UPDATE music_settings
  SET is_default = TRUE
  WHERE id = p_playlist_id;
END;
$$;

REVOKE ALL ON FUNCTION set_default_music_playlist(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION set_default_music_playlist(UUID) TO service_role;
