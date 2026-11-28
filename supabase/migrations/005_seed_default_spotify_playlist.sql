INSERT INTO music_settings (
  playlist_name,
  description,
  spotify_playlist_id,
  spotify_playlist_uri,
  spotify_item_type,
  spotify_item_id,
  is_active,
  is_enabled,
  is_default,
  display_order
)
SELECT
  'For Ella playlist',
  'Initial default playlist for the homepage music player.',
  '0HKWQtt0NWH98Njx0H5Nny',
  'spotify:playlist:0HKWQtt0NWH98Njx0H5Nny',
  'playlist',
  '0HKWQtt0NWH98Njx0H5Nny',
  TRUE,
  TRUE,
  TRUE,
  0
WHERE NOT EXISTS (SELECT 1 FROM music_settings);
