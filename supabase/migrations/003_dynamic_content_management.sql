CREATE TABLE IF NOT EXISTS confessions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT NOT NULL,
  recipient_name TEXT NOT NULL,
  subtitle TEXT,
  content TEXT NOT NULL,
  signature TEXT,
  closing_message TEXT,
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE letters
  ADD COLUMN IF NOT EXISTS subtitle TEXT,
  ADD COLUMN IF NOT EXISTS display_date TEXT,
  ADD COLUMN IF NOT EXISTS theme TEXT NOT NULL DEFAULT 'garden',
  ADD COLUMN IF NOT EXISTS is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS is_pinned BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE confessions
  ADD COLUMN IF NOT EXISTS display_date TEXT,
  ADD COLUMN IF NOT EXISTS theme TEXT NOT NULL DEFAULT 'garden',
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE music_settings
  ADD COLUMN IF NOT EXISTS description TEXT,
  ADD COLUMN IF NOT EXISTS spotify_item_type TEXT,
  ADD COLUMN IF NOT EXISTS spotify_item_id TEXT;

UPDATE music_settings
SET spotify_item_type = 'playlist',
    spotify_item_id = spotify_playlist_id
WHERE spotify_item_type IS NULL
  AND spotify_playlist_id IS NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'letters_theme_check'
      AND conrelid = 'letters'::regclass
  ) THEN
    ALTER TABLE letters
      ADD CONSTRAINT letters_theme_check
      CHECK (theme IN ('garden', 'rose', 'emerald', 'ivory'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'confessions_theme_check'
      AND conrelid = 'confessions'::regclass
  ) THEN
    ALTER TABLE confessions
      ADD CONSTRAINT confessions_theme_check
      CHECK (theme IN ('garden', 'rose', 'emerald', 'ivory'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'music_settings_spotify_item_type_check'
      AND conrelid = 'music_settings'::regclass
  ) THEN
    ALTER TABLE music_settings
      ADD CONSTRAINT music_settings_spotify_item_type_check
      CHECK (
        spotify_item_type IS NULL
        OR spotify_item_type IN ('playlist', 'album', 'track', 'show', 'episode')
      );
  END IF;
END
$$;

WITH published_confessions AS (
  SELECT id, ROW_NUMBER() OVER (ORDER BY updated_at DESC, created_at DESC, id) AS position
  FROM confessions
  WHERE is_published
)
UPDATE confessions
SET is_published = FALSE
WHERE id IN (SELECT id FROM published_confessions WHERE position > 1);

CREATE UNIQUE INDEX IF NOT EXISTS idx_confessions_single_published
  ON confessions (is_published)
  WHERE is_published;

CREATE UNIQUE INDEX IF NOT EXISTS idx_music_settings_spotify_item
  ON music_settings (spotify_item_type, spotify_item_id)
  WHERE spotify_item_type IS NOT NULL AND spotify_item_id IS NOT NULL;

DROP POLICY IF EXISTS "Public can read published letters" ON letters;
CREATE POLICY "Public can read published letters"
  ON letters
  FOR SELECT
  TO anon, authenticated
  USING (is_published = TRUE);

DROP POLICY IF EXISTS "Service role can manage all letters" ON letters;
CREATE POLICY "Service role can manage all letters"
  ON letters
  FOR ALL
  TO service_role
  USING (TRUE)
  WITH CHECK (TRUE);

DROP POLICY IF EXISTS "Public can read published confessions" ON confessions;
CREATE POLICY "Public can read published confessions"
  ON confessions
  FOR SELECT
  TO anon, authenticated
  USING (is_published = TRUE);

DROP POLICY IF EXISTS "Service role can manage confessions" ON confessions;
CREATE POLICY "Service role can manage confessions"
  ON confessions
  FOR ALL
  TO service_role
  USING (TRUE)
  WITH CHECK (TRUE);

REVOKE INSERT, UPDATE, DELETE ON TABLE letters, confessions FROM anon, authenticated;
GRANT SELECT ON TABLE letters, confessions TO anon, authenticated;
GRANT ALL ON TABLE letters, confessions TO service_role;

DROP TRIGGER IF EXISTS update_confessions_updated_at ON confessions;
CREATE TRIGGER update_confessions_updated_at
  BEFORE UPDATE ON confessions
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE OR REPLACE FUNCTION reorder_letters(p_ordered_ids UUID[])
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  total_letters INTEGER;
  unique_ids INTEGER;
BEGIN
  SELECT COUNT(*) INTO total_letters FROM letters;
  SELECT COUNT(DISTINCT letter_id) INTO unique_ids
  FROM UNNEST(p_ordered_ids) AS ordered(letter_id);

  IF COALESCE(CARDINALITY(p_ordered_ids), 0) <> total_letters
     OR unique_ids <> total_letters
     OR EXISTS (
       SELECT 1
       FROM UNNEST(p_ordered_ids) AS ordered(letter_id)
       LEFT JOIN letters ON letters.id = ordered.letter_id
       WHERE letters.id IS NULL
     ) THEN
    RAISE EXCEPTION 'Letter order must contain each existing letter exactly once';
  END IF;

  UPDATE letters
  SET display_order = ordered.position - 1
  FROM UNNEST(p_ordered_ids) WITH ORDINALITY AS ordered(letter_id, position)
  WHERE letters.id = ordered.letter_id;
END;
$$;

REVOKE ALL ON FUNCTION reorder_letters(UUID[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION reorder_letters(UUID[]) TO service_role;

CREATE OR REPLACE FUNCTION publish_confession(p_confession_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM confessions WHERE id = p_confession_id) THEN
    RAISE EXCEPTION 'Confession not found';
  END IF;

  UPDATE confessions
  SET is_published = FALSE
  WHERE is_published = TRUE;

  UPDATE confessions
  SET is_published = TRUE
  WHERE id = p_confession_id;
END;
$$;

REVOKE ALL ON FUNCTION publish_confession(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION publish_confession(UUID) TO service_role;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM letters) THEN
    INSERT INTO letters (title, preview, content, display_date, is_published, display_order)
    VALUES
      (
        'The first little letter',
        'Some people turn an ordinary day into a place you want to return to.',
        'Ella, I keep noticing the way the smallest moments become precious when I remember them with you. This letter is a simple reminder that you are seen, appreciated, and deeply important to me.',
        'A quiet moment',
        TRUE,
        0
      ),
      (
        'Things I have been meaning to say',
        'There are words that become braver once they are written down.',
        'Some feelings are difficult to carry silently. So I made this place for them. I admire your warmth, your mind, and the way you make life feel less ordinary simply by being yourself.',
        'Written between thoughts',
        TRUE,
        1
      ),
      (
        'One more page',
        'Keep this for the days that feel too heavy.',
        'You do not have to make every day extraordinary. You are enough exactly as you are. I hope this little note finds you when you need gentleness most.',
        'Whenever you need it',
        TRUE,
        2
      );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM confessions) THEN
    INSERT INTO confessions (
      title,
      recipient_name,
      subtitle,
      content,
      signature,
      is_published
    )
    VALUES (
      'A thought I could no longer keep to myself',
      'Ella',
      'There is something I wanted to say with a little more care than a passing conversation could hold.',
      'Ella, I wanted to tell you in a way that felt as thoughtful as the feeling itself. You make ordinary moments feel warm, and I admire the person you are becoming and the kindness you carry. I do not want to hide this affection anymore. I care for you deeply, and I hope we can discover what comes next with honesty and a little courage.',
      'Always, with care',
      TRUE
    );
  END IF;
END
$$;
