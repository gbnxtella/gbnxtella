# For Ella — experience enhancements design

## Intent

Extend the existing romantic-garden website with a memorable gift-box opening, a genuinely useful local Photo Booth, and a Spotify experience the owner can manage without editing frontend code. Preserve the existing routes, content, and visual direction rather than rebuilding the site.

The owner wants to connect their own Spotify account through OAuth. They confirmed they have a Spotify Developer app and a Premium account. Spotify credentials are not present in the workspace; they will be configured privately, never committed or pasted into source.

## Goals

- Make the first visit feel like opening a gift, then reveal the existing homepage. Support skip, explicit replay, refreshes, route changes, mobile layouts, keyboard use, and reduced motion.
- Implement all named filters and photo-strip templates in `instructions.md` as real image operations, not labels. Keep the live preview, captured/editable photos, strip preview, and export visually consistent.
- Keep camera access user-initiated and photos local to the browser. Do not upload, persist, or share photos without explicit consent.
- Connect the owner’s Spotify account with OAuth for playlist discovery and owner-only playlist configuration. Store site playlist settings in Supabase and use one official Spotify embed for visitor playback.
- Preserve the current purple/emerald garden identity, existing visitor routes, and existing written content.

## Non-goals

- Rebuild the app, change its palette, replace its routes, or alter unrelated letter/confession behavior.
- Modify or delete playlists in the owner’s Spotify account. The management page only selects which existing playlists the website offers and which one is active/default.
- Implement a custom Spotify playback engine or controls that Spotify’s supported embed does not provide.
- Upload photos, autoplay music, modify production data, or deploy the site.

## Anti-goals

- Decorative filter buttons that do not alter the preview and exported pixels.
- Fake play, pause, track, volume, or skip controls around an embed.
- Exposing Spotify secrets or Supabase service-role credentials to browser code.
- Replaying the entrance on every route change, trapping visitors behind an animation, or ignoring reduced-motion settings.
- Heavy animation or image processing that makes the experience unusable on mobile.

## Constraints and audit findings

- The active application is `forElla`, a Next.js 15.5.29 App Router project using React 18, Tailwind 3.4, Framer Motion, Supabase JS, and Spotify Web API JS. Keep using the installed stack; add no runtime dependency unless implementation proves one necessary.
- The CodeGraph index also contains stale/unrelated files from the parent workspace. Active behavior was confirmed in `forElla/src`.
- Existing routes are `/`, `/entrance`, `/letters`, `/confession`, `/photobooth`, and `/secret`. The home route currently uses `sessionStorage` to direct a first visit to `/entrance`; `MusicPlayer` is mounted once in the root layout.
- The current GiftBox fades away and routes home after a fixed delay. It has no skip/replay flow or multi-stage reveal.
- The current Photo Booth has 15 CSS-filter presets, page-local captures, camera switching, a three-photo fixed strip, and local downloads. It does not have post-capture editing, configurable templates, or the requested editing controls.
- Supabase has a `music_settings` table and server service, but no owner login or playlist-management route. The migration currently lacks separate enabled/default state and playlist URI fields. The active player instead reads one playlist ID from `sessionStorage`.
- There are two Spotify clients. `src/lib/spotify.ts` reads `NEXT_PUBLIC_SPOTIFY_CLIENT_SECRET`, which must not be used; its client-credentials flow also cannot access `/me/playlists`. `src/services/music.ts` contains a second implementation. Consolidate Spotify API calls into one server-only service.
- The repo has no first-party automated test suite or test script. The production build passed as the audit baseline. `.env.example` exists; no `.env.local` was found. Existing source and design changes are uncommitted; preserve them and avoid unrelated edits.
- Spotify documents Authorization Code as the recommended flow for a server-side app able to protect a client secret. Development-mode apps require the app owner to have Premium and allowlist other users; the owner confirmed Premium. Playback remains subject to Spotify’s embed behavior and browser policies.

## Approaches

1. **Manual playlist links and embeds:** The owner enters public playlist URLs/IDs in Supabase; the site embeds the active playlist. This avoids OAuth and is the smallest, safest integration, but does not use the owner’s Spotify API connection or discover their playlists. Not selected.
2. **Owner OAuth, Supabase configuration, official embed — selected:** Use Spotify Authorization Code on the server, verify the connected Spotify user against a configured owner ID, discover the owner’s playlists, and store the website’s playlist catalog/settings in Supabase. Keep visitor playback in one official Spotify embed mounted in the shared root layout. This matches the owner’s stated intent without pretending the embed offers unsupported controls.
3. **Custom Web Playback SDK player:** Build custom track/volume/next controls and direct playback. This introduces Premium/device/eligibility and cross-browser constraints, is not required for a working embed, and risks promising unsupported behavior. Not selected.

## Proposed design

### Visual language

Reuse the approved visitor-experience system: royal purple `#35204F`, deep plum `#24152F`, emerald `#075B46`, champagne `#D6B56D`, warm ivory `#FFF7ED`, and lavender `#C9B6E4`; Gloock display, Lato interface/body, and limited Allura accents. The gift opening is the one large motion moment. Photo Booth and music controls remain clear, quiet, and usable rather than becoming competing spectacles.

### Gift-box entrance

- Extend the existing `/entrance` and `GiftBox` path. Use Framer Motion and authored CSS layers for a floating box, anticipation, loosening ribbon/lifted lid, a timed burst of light/petals/sparkles, and the transition into the existing homepage. Avoid a WebGL scene or new animation library.
- Keep the gift and opening action keyboard accessible. Add an explicit skip action. With reduced motion, use a short opacity transition or immediate reveal.
- Mark the entrance as seen when the reveal or skip completes, then navigate to `/`. Preserve the existing session-level behavior so internal route changes do not retrigger the opening. Refreshing during the animation must not leave the visitor stuck; refreshing after completion returns to the homepage.
- Provide an explicit replay action on the homepage that enters `/entrance` in replay mode without clearing or destabilizing normal route state. Do not autoplay audio.

### Photo Booth and strip composition

- Keep all camera and photo processing client-side. Start camera access only after a visitor action; stop every track on stop, camera switch, and unmount. Preserve clear permission, unsupported-device, interruption, and camera-busy errors.
- Replace the current string map with typed filter recipes grouped under the five categories and all 100 names in `instructions.md`. A shared browser-side rendering pipeline must produce equivalent live preview, capture, post-capture edits, strip preview, and export. Use CSS-compatible color operations where appropriate and Canvas operations for overlays/distortions; each preset must visibly change pixels.
- Add intensity, original/reset, before/after, favorites, recent filters, search, category navigation, and filter previews. Use accessible controls and keep expensive processing bounded for mobile.
- Add 3/5/10-second countdown and a visible flash effect while preserving manual capture, camera switch, retake, and download.
- Add the ten specified strip templates, selection/reordering, captions/date/decorations/border/texture options, and a high-resolution composition preview/export. Preserve aspect ratio and applied effects. Photos remain in page/browser memory and are never uploaded.
- Each template has a distinct authored frame/composition based on its name and supports 1–4 selected photos. Respect the visitor’s selected order, reflow the composition for the selected count, and clearly prevent selecting more than four.

### Spotify and Supabase

- Use server-side Spotify Authorization Code with `state` validation and server-only credentials. Verify the Spotify account ID against `SPOTIFY_OWNER_USER_ID`; do not implement an unrestricted first-user admin claim. Request only the scopes needed to identify the owner and read owned/followed playlists.
- Use the verified Spotify owner identity for the owner-only management page; do not add a second Supabase Auth flow. Protect owner actions with a signed, `HttpOnly`, `Secure`, `SameSite=Lax` session cookie with an eight-hour lifetime. Clear it on logout and require OAuth again after expiry.
- Keep access/refresh tokens server-only and encrypted at rest. Add a forward-only Supabase migration for the private token record and the playlist metadata/settings needed by the site. Restrict token access to the server service role; fail closed with a visible setup error if required server configuration is missing.
- Add an owner-only music management route. It can discover the owner’s playlists, add/remove them from the site catalog, edit site display names, reorder, enable/disable, choose active/default, and preview metadata. These actions must not modify playlists in Spotify itself.
- Consolidate duplicate Spotify clients into one server-only service. Remove use of `NEXT_PUBLIC_SPOTIFY_CLIENT_SECRET`; never expose service-role keys, OAuth tokens, or owner configuration to public responses.
- Expose only public-safe metadata for enabled, site-configured playlists through a dedicated public configuration service/route; never expose OAuth credentials or tokens. Replace the `sessionStorage` playlist ID lookup with this service.
- Let visitors choose any enabled playlist in the persistent player and remember that preference locally. On a new visit or when a saved selection is disabled/removed, resolve deterministically to the active enabled playlist, then the enabled default, then a clear empty state.
- Keep one player shell in the existing root layout so navigation does not remount it. Show the selected playlist and an official Spotify embed with a clear loading/empty/error state and an external Spotify link. Playback begins only from the visitor’s action inside Spotify. Do not add pretend track metadata or controls unsupported by the embed.

### Validation and integration

- Add focused tests for pure filter recipes/rendering helpers, entrance skip/replay state, Spotify OAuth validation/token handling, and playlist activation/configuration where the project’s existing tooling permits. Do not add a test framework just for trivial accessors.
- Verify filter behavior against a fixed local test image and compare live/capture/export paths; test strip aspect ratio, ordering, and template output.
- Use a browser with mocked camera media for automated interaction checks; manually verify real camera permission and device switching only where hardware/browser permission is available.
- Exercise OAuth success, state mismatch, wrong owner, missing config, token refresh, and API error paths without logging secrets. A live API connection can only be verified after the owner privately configures the app credentials, exact redirect URI, owner ID, Supabase URL/keys, and Spotify allowlist.
- Run type/lint checks and production build, then smoke-test all visitor routes and key interactions at desktop and mobile sizes. No production deployment or database migration execution is authorized by this design.

## Environment and setup expected from the owner

The implementation will document the required server-side values and exact redirect URI in `.env.example` and the handoff: Spotify client ID/secret, callback URL, Spotify owner user ID, owner-session signing key, token-encryption key, Supabase URL/anon key, and Supabase service-role key. Configure real values only in a private local/deployment secret store. The Spotify app must allowlist the owner account in development mode. Never commit a populated environment file.

## Approval gate

This design records the user-selected OAuth approach and the implementation choices above. Do not modify product code, add dependencies, or apply database migrations until the user approves this document. The user may correct any proposal before implementation.
