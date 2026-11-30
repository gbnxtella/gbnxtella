-- Remove Spotify-owned configuration while preserving unrelated site data.

DROP FUNCTION IF EXISTS set_active_music_playlist(UUID);
DROP FUNCTION IF EXISTS set_default_music_playlist(UUID);

DROP TABLE IF EXISTS spotify_owner_tokens;
DROP TABLE IF EXISTS music_settings;
