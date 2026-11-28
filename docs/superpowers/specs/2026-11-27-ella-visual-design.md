# For Ella — visitor experience visual redesign

## Intent

Turn the existing functional routes from lightly styled wireframes into one polished, emotionally personal digital gift for Ella. The design should feel like entering a private romantic garden and discovering correspondence, a confession, and a keepsake atelier—not browsing a row of generic feature cards.

## Goals

- Art-direct the entrance, home, letters, confession, photo booth, and secret experience as one connected world.
- Make every route feel composed and richly finished, with clear hierarchy, authored floral details, deliberate surfaces, and purposeful motion.
- Keep actions, navigation, reading, and camera controls clear and usable on phone and desktop.
- Repair Tailwind design-token gaps and establish real global typography, responsive rules, focus states, and reduced-motion behavior.

## Non-goals

- Do not replace the Next.js app, redesign backend architecture, or add features beyond the existing brief.
- Do not invent personal facts or rewrite the existing placeholder letter/confession copy as if it were true. Keep content configurable and identify sample copy as replaceable.
- Do not upload photographs or request camera access without a visitor action.
- Do not use generic stock imagery, emoji decoration, glass-card grids, or a basic gradient hero as a substitute for authored design.

## Constraints

- Preserve the current routes and working interactions: `/entrance`, `/`, `/letters`, `/confession`, `/photobooth`, `/secret`; retain Spotify embed behavior and local-only photo processing.
- Keep the master brief’s dominant royal purple `#35204F` and emerald `#075B46`, with deep plum `#24152F`, champagne gold `#D6B56D`, warm ivory `#FFF7ED`, blush `#F1D9C8`, and lavender `#C9B6E4`.
- Use the existing Next.js, Tailwind, Framer Motion, and Lucide dependencies; no new runtime packages.
- No usable image or font assets currently exist under `forElla/public`. Any illustrative work must be authored as local SVG/CSS, and font assets must be licensed and bundled before relying on them.
- Support current Chrome, Edge, Firefox, and Safari, including iOS Safari; camera access requires a secure context and unsupported or denied access must be explained without breaking the rest of the page.

## Approaches

1. **Token repair only:** define missing colors and add global CSS while keeping the present layouts. Fast, but leaves the sparse, skeletal page structure that prompted this request.
2. **Full visitor-experience art direction — selected:** keep the product and interactions, rebuild the visual system and each visitor route around the brief’s romantic-garden world. This is the chosen scope because the problem is across the site, not one missing declaration.
3. **Independent page makeovers:** style each route separately. It could produce stronger individual pages, but risks the disconnected experience the project explicitly rejects.

## Proposed design

### World and materials

Use the brief’s romantic garden as a real material system: deep plum and royal-purple grounds, emerald foliage, champagne-gold framing, and ivory reserved for readable letter surfaces. Every route should feel romantic and warm, including the darker scenes: bring warmth through golden light, blush details, intimate copy, tactile paper, and soft visual contrast while preserving purple and emerald as the dominant identity. The site should feel like a private greenhouse at dusk, with a bright, tactile correspondence interior when a letter opens. Use custom botanical line-work, layered shadows, restrained glints, and editorial spacing rather than repeated cards or decorative blur.

Color tokens:

- Royal purple `#35204F` — main identity and large scene surfaces.
- Deep plum `#24152F` — nighttime depth and the photo-booth backdrop.
- Emerald `#075B46` — foliage and secondary scene surfaces.
- Muted violet `#76539A` — light within the garden scenes.
- Champagne gold `#D6B56D` — gift details, selected states, and focus accents.
- Warm ivory `#FFF7ED` — letter paper and comfortable reading surfaces.

The reading scene’s physical contrast is intentional: a dim greenhouse outside, a warm letter held in lamplight inside. The large color fields remain purple and emerald; ivory is not the site-wide default.

### Type

Use Gloock for expressive display headings, Lato for interface and body copy, and Allura only for short signatures or handwritten flourishes. Bundle licensed font files with the app and retain suitable fallbacks; do not make a runtime request to a font CDN. Keep long letter text readable and never set body copy in script.

### Layout and visitor path

- **Entrance:** one centered, dimensional gift-box moment framed by quiet botanical line-work; invitation and opening action remain unmistakable. The opening animation is the single strongest motion moment.
- **Home:** an immersive garden-stage composition with a large, authored tulip/botanical illustration and personalized welcome, then a clearly navigable path to letters, confession, and photo booth. Avoid a conventional three-card feature grid.
- **Letters:** a correspondence archive of individually composed envelopes, not blog cards. Selecting one opens into a calm ivory reading surface with comfortable measure and an obvious return action.
- **Confession:** a sealed-letter reveal with the letter itself as the focus. Type reveals can be skipped, and the final text remains readable without animation.
- **Photo booth:** a working photo atelier: camera preview is the dominant region, filters are visual and selectable, and captured keepsakes remain easy to review and download. Preserve all camera and strip behavior.
- **Secret:** a discovered garden alcove with a focused message reveal; it remains absent from ordinary navigation.
- **Shared shell:** navigation and the persistent music control use the same palette, typography, spacing, focus treatment, and motion language, adapted per route rather than repeated as floating generic chrome.

```text
Home at desktop
┌──────────────────────────────────────────────────────────────┐
│ For Ella                           Home  Letters  Confession │
│                                                              │
│  Personal welcome             Authored botanical illustration│
│  Large, specific headline      growing through the scene      │
│  Short introduction                                           │
│  [Open the letters]                                           │
│                                                              │
│  A deliberate path to letters, confession, and photo booth    │
└──────────────────────────────────────────────────────────────┘

Home at mobile
┌──────────────────────────┐
│ For Ella          Menu   │
│ Botanical illustration   │
│ Personal welcome         │
│ Large headline           │
│ Short introduction       │
│ [Open the letters]       │
│ Letters · Confession     │
│ Photo booth              │
└──────────────────────────┘
```

### Principles

- One unmistakable authored moment per route; keep supporting UI composed and quiet.
- Distinct route layouts, one shared visual language.
- Purple and emerald own meaningful page areas; gold is for focus and emphasis, not decoration everywhere.
- Motion answers an action, respects reduced motion, and never obstructs reading or camera use.
- Replace every missing visual with intentional type, spacing, illustration, or content—not a placeholder card.
- Calibration against the brief: avoid the common cream-and-serif romantic template. The brief pins jewel-tone purple and emerald, so they remain full page materials while paper warmth is limited to the letter-reading moments.

## Builder decisions

- Keep exact functionality and existing copy unless the owner later supplies approved replacement content.
- Add only the styling, local design assets, and focused UI components needed to realize this design.
- Treat the current colored gift box, letters, and basic photographer controls as behavioral evidence, not visual references to preserve.
- Before completion, render every route at mobile and desktop sizes and correct the visual issues found.
