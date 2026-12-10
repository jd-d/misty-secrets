# Misty Secrets Roadmap

## Completed

- **Multi-surface motif compositor (`dist/recipe-compositor.js`):**
  - Built 7-motif alpha-matted RGBA WebP kit in `dist/art/motifs/` (`blackcurrant`, `raspberry`, `strawberry`, `blueberry`, `mint`, `star-anise`, `ice`) via `scripts/extract-motifs.py` from lossless PNG sources in `_local/motif-raw/`.
  - Implemented locked real-world `physicalScale`, weight-driven clustering, stateless per-slot jitter, 48-step anisotropic force compaction, envelope-anchored props, and four format-native grammars (`banner`, `card`, `square`, `icon`) plus `<canvas>` PNG/WebP export.
  - Integrated live compositor artwork across Mixing Lab headers (`.panel-header.has-banner`), Recipes grid cards (`recipeVisual()`), Tasting Journal icons (`renderJournal()`), and covered Ingredients cards (`renderIngredientCompositeSVG()` on `surface: 'stock'`) in `dist/app.js` and `dist/style.css`.
  - Added Ingredients view Product photos / Flavour art / Studio art switcher (global segmented switch + per-card flip cycling all available art) backed by `dist/art/flavour/` studio illustrations (`ingredientIllustration`) and live motif compositions (`canComposeIngredient()`).
  - Added interactive preview workbench (`dist/compositor-demo.html`) and local static server (`scripts/serve-dist.mjs`).

## P1: Complete the Flavour Motif Library

Expand `dist/art/motifs/` and `INGREDIENT_MOTIFS` in `dist/recipe-compositor.js` using the locked studio cutout workflow in `.hygiene/AGENTS.md` so all 21 presets (`preset-0` through `preset-20`) and custom recipes compose dynamically and static `dist/art/recipe-preset-*.webp` fallbacks can be retired.

- **Citrus and tropical (7 motifs):** halved lemon, lemon peel curl, lime slice, mango slice/cheek, peach wedge, watermelon wedge, pineapple wedge.
- **Banana, candy, and dessert (7 motifs):** yellow banana candies, caramelized banana slices, golden caramel ribbon, pink bubblegum spheres, spun cotton candy tuft, violet blossom, sugared violet candy.
- **Dark fruit, spice, and tobacco (4 motifs):** red grapes cluster, cherry, small red chilli, blond tobacco leaf / golden cereal grain.

## P2: Compositor Polish and Verification

- Add an optional in-app image download action (PNG/WebP via `exportCompositeCanvas()`) for custom saved recipes on the Mixing Lab or Recipes view.
- Extend `check-browser.mjs` to assert composed SVG rendering across `#lab` (`.panel-header.has-banner`), `#collection` (`.composed-card-art`), and `#journal` (`.journal-icon`) on both desktop and mobile viewports.
- Evaluate optional offline "Option D" lighting harmonization passes only for select flagship presets if needed after the full motif kit is complete.
