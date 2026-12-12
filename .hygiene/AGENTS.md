# Misty Secrets Agent Instructions

Precedence: operator-first for roadmap, imagery workflow, and durable project knowledge; repository workflow checks (`npm test`, `node --check dist/*.js`, `npm run test:browser`) remain mandatory before shipping changes.

## Repository Architecture

- The entire live site lives in `dist/` as plain HTML, CSS, and browser-native ES modules with no build or bundler step.
- GitHub Actions (`.github/workflows/pages.yml`) runs `npm test`, `node --check` on every `dist/*.js`, and `npm run test:browser`, then deploys `dist/` to `gh-pages`.
- Maintain `.hygiene/TODO.md` (roadmap) and `.hygiene/WIKI.md` (durable knowledge log) as part of substantive changes. Use repository-relative paths only.

## Standing Policy: Recipe Imagery and Motif Compositor

- **Default rule:** Do **not** generate bespoke per-recipe GenAI images for new presets or user recipes. All recipe artwork on Misty Secrets uses the client-side multi-surface WebP motif compositor (`dist/recipe-compositor.js`) backed by alpha-matted motif sprites in `dist/art/motifs/`.
- **Four format-native surfaces:**
  - `banner` (`1040x280`): wide horizontal tabletop sweep for the Mixing Lab `.panel-header.has-banner` header in `dist/app.js`.
  - `card` (`480x560`): bold macro poster cascade for `.recipe-card` tiles in `dist/app.js`.
  - `square` (`640x640`): zero-bleed studio portrait for standalone PNG/WebP exports.
  - `icon` (`128x128`): bold macro emblem for compact badges and Tasting Journal entries in `dist/app.js`.

### Standard Workflow for Adding a New Flavour Motif

Only generate a new motif image when a genuinely new flavour note is added to `dist/data.js` (not for new combinations of existing motifs):

1. Generate one `1:1` isolated macro photograph locked to the studio spec:
   - Elevated 25-degree front three-quarter camera angle.
   - Soft diffused studio key light from upper-left, gentle neutral fill from right, sharp micro-texture front to back.
   - Completely uncropped with generous empty margin on all four sides and **no cast floor shadow**.
   - Seamless pure flat `#FFFFFF` white background for opaque ingredients, or uniform pure flat `#000000` black background for translucent ice/glass.
2. Save the lossless PNG to `_local/motif-raw/` (gitignored, owner's machine only; keep it backed up outside git).
3. Register the motif in `SPECS` inside `scripts/extract-motifs.py` and run `scripts/extract-motifs.py` (with `Pillow` + `numpy` and WebP support) to extract a trimmed `<= 560px` RGBA `.webp` into `dist/art/motifs/` and update `dist/art/motifs/manifest.json`.
4. Visually inspect the extracted cutout on both light (`#f7f6fc`) and dark (`#14142a`) backgrounds to verify zero edge halos or clipped highlights.
5. Add the motif's metadata (`width`, `height`, `physicalScale`, `color`, `accent`) to `MOTIFS` and map relevant ingredients in `INGREDIENT_MOTIFS` inside `dist/recipe-compositor.js`.
6. Add the motif to `FRUIT_IDS` and `EXTENDED_BODY_SLOTS` if it is a body (not a garnish prop), add it to `COMPOSABLE_INGREDIENTS` for its ingredients, then preview all surfaces in Light and Dark mode using `dist/compositor-demo.html` served via `node scripts/serve-dist.mjs`.

### Compositor Invariants

- **Locked physical proportions:** Express flavour weight through multi-instance clustering and foreground depth (`z`), never by inflating small berries larger than larger fruit (for example, `raspberry` stays smaller than `strawberry`).
- **Composition budget:** Keep `curateComposition()` active: one hero body, at most two supporting bodies, and garnish (mint, ice, star anise) that thins as the scene fills. Judge compositor changes by rendering all presets and ingredient cards, not by a single example.
- **Force-settled compaction:** Keep the deterministic compaction pass and envelope-anchored foliage/foreground props active so removing or zeroing an ingredient pulls remaining items together without gaps.
- **Strict `0%` removal:** Motifs at or below `ACTIVE_EPS` (`0.015`) must never render; `ice <= ACTIVE_EPS` must also emit zero droplets.
- **Protected original art:** Never delete, rename or unmap the hand-made originals (`dist/art/recipe-preset-*.webp` via `recipeArtwork`, `dist/art/flavour/*.webp` via `ingredientIllustration`) without explicit owner approval, even when the compositor covers every recipe. `check-calculator.mjs` pins the list in `PROTECTED_ORIGINAL_ART`; never edit that list just to make a deletion pass.
- **Legacy static art and optional polish:** Existing `dist/art/recipe-preset-*.webp` files remain only as transitional fallbacks for presets whose flavour motifs are not yet in `dist/art/motifs/`. Optional GenAI lighting harmonization ("Option D") may be run offline only when explicitly requested, using an `exportCompositeCanvas()` output as the layout reference.
