# Possible Suggestions

These ideas build on the existing romantic confession website without replacing its current identity or architecture. Priorities are based on the app's present state and the most recent implementation handoff.

## Priority 1 — Complete and verify the current product

### 1. Apply and verify Supabase migrations

- Apply migrations `001`, `002`, and `003` in order.
- Verify that `letters`, `confessions`, `music_settings`, and related Spotify tables exist.
- Confirm that public-read policies allow the website to load published content.
- Confirm that owner-only routes reject unauthenticated requests.

### 2. Add a live configuration health screen

- Show configuration status for Supabase, Spotify, and the active owner session.
- Report missing environment variables and migration problems clearly.
- Keep setup details server-side and never expose credentials.
- Add retry actions for each failed integration.

### 3. Add end-to-end smoke tests

Cover the most important visitor and owner flows:

- Entrance, replay, and normal navigation
- Letters and confession publishing
- Admin authentication and authorization
- Spotify configuration and error states
- Photo capture, filter selection, strip generation, and download
- Mobile camera permission and denied-device states

### 4. Fix Supabase-backed public page failures

- Keep `/letters`, `/confession`, and `/api/music/config` from returning generic `500` responses.
- Return a clear setup or empty state when required tables or configuration are unavailable.
- Add consistent loading, empty, and error components across public pages.

### 5. Add automated code quality checks

- Add a test script for pure helpers and filter recipes.
- Expand lint coverage beyond the current build-only validation.
- Add a CI workflow for type checking, linting, build, and browser smoke tests.

## Priority 2 — Strengthen the photo booth

### 6. Add a richer post-capture editor

- Allow brightness, warmth, vignette, grain, and crop adjustments.
- Support undo/redo and reset-to-original.
- Keep live preview, capture, preview strip, and export on the same rendering pipeline.

### 7. Improve photo strip personalization

- Let the visitor choose a template, border, caption, date, and sticker set.
- Allow selected photos to be reordered directly in the strip preview.
- Offer high-resolution exports with clearly labeled aspect ratios.

### 8. Add guided camera privacy feedback

- Explain before camera access that photos stay in the browser and are not uploaded.
- Improve denied-permission, camera-change, camera-interruption, and unsupported-browser guidance.
- Stop camera tracks during navigation and unmount.

### 9. Add a favorites album in the browser

- Store chosen filters and favorite photo compositions locally.
- Let the visitor recreate a preferred style quickly.
- Keep all photo data local and avoid a server upload.

## Priority 3 — Make the story experience more personal

### 10. Add a relationship timeline

- Create a private timeline of meaningful dates and small moments.
- Let the owner mark entries as published or hidden.
- Add subtle transitions rather than a traditional chronological dashboard.

### 11. Add small hidden discoveries

- Introduce a few tasteful discoveries revealed by visitor actions or page sequences.
- Preserve an explicit way to replay discovered moments.
- Avoid puzzles or interactions that could make the experience confusing.

### 13. Add a seasonal or time-of-day atmosphere

- Adjust ambient lighting, flower density, or particle intensity based on time or a saved theme.
- Allow the owner to disable atmosphere changes.
- Respect reduced-motion preferences.

### 14. Improve the letters experience

- Add an opening progress indicator for long letters.
- Support a “read aloud” state with optional browser text-to-speech.
- Add keyboard-friendly envelope opening and unread/read indicators.
- Remember read state locally while preserving private content publication rules.

## Priority 4 — Improve music and Spotify experience

### 15. Add a truthful music setup state

- Clearly distinguish no Spotify configuration, owner disconnected, playback unavailable, and active playback.
- Explain in plain language when visitor interaction is required by the browser.
- Do not show fake controls or fabricated track progress.

### 16. Let the owner preview configuration safely

- Keep admin preview state separate from visitor playback.
- Show album, playlist, and embed metadata in the admin dashboard.
- Add a direct Spotify link for fallback playback.

### 17. Add playlist mood labels

- Allow the owner to label configured playlists as, for example, “calm,” “nostalgic,” or “celebratory.”
- Let visitors choose between enabled moods.
- Keep labels and playlist selection entirely configurable.

### 18. Add a quiet, persistent volume preference

- Remember the visitor's allowed volume preference locally.
- Default to a low, respectful level.
- Never attempt to bypass browser autoplay restrictions.

## Priority 5 — Polish, accessibility, and performance

### 19. Complete an accessibility audit

- Verify keyboard focus order and visible focus states.
- Test dialog, menu, envelope, countdown, and filter controls with a keyboard.
- Add accessible names and error announcements where missing.
- Audit text contrast across purple, emerald, gold, ivory, and rose surfaces.

### 20. Add strong reduced-motion behavior

- Replace entrance bursts and decorative motion with short fades or immediate states.
- Reduce or remove floating petals, particles, and continuous movement.
- Keep essential loading and state transitions understandable.

### 21. Improve mobile layouts

- Audit the smallest supported viewport for navigation, letters, confession, music controls, and strip export.
- Prevent floating controls from covering primary actions.
- Verify touch targets and scrolling behavior.

### 22. Optimize image and animation assets

- Use appropriately sized public assets.
- Prefer CSS or lightweight canvas effects over heavy media scenes.
- Preload only assets needed for the entrance and first page.

## Priority 6 — Admin and content operations

### 23. Add draft previews

- Let the owner preview unpublished letters and confession changes before publishing.
- Show publish status, last-updated time, and validation errors.

### 24. Add reorder and bulk publishing controls

- Support drag-free keyboard-accessible ordering.
- Add publish-all, unpublish, duplicate, and archive actions where useful.
- Require confirmation for destructive actions.

### 25. Add version history

- Preserve recent written-content versions.
- Let the owner restore an earlier letter or confession.
- Store enough metadata to explain which version is public.

### 26. Add a setup checklist to `/admin`

Show the owner:

- Supabase migration status
- Spotify connection status
- Published letter and confession count
- Music configuration status
- Local camera support
- Remaining production-readiness items

## Quality gates for future additions

Before implementing any suggestion:

1. Confirm that it strengthens the personal, private, gift-like purpose.
2. Preserve the purple-and-emerald visual identity.
3. Use real behavior and truthful loading/error states.
4. Keep data private and secrets server-side.
5. Respect camera privacy, reduced motion, keyboard use, and mobile layouts.
6. Add focused tests for new behavior.
7. Run type checking, linting, a production build, and browser smoke tests.
