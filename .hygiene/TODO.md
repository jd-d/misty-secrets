# Misty Secrets Roadmap

## Completed

- **Multi-surface motif compositor (`dist/recipe-compositor.js`):**
  - Built 7-motif alpha-matted RGBA WebP kit in `dist/art/motifs/` (`blackcurrant`, `raspberry`, `strawberry`, `blueberry`, `mint`, `star-anise`, `ice`) via `scripts/extract-motifs.py` from lossless PNG sources in `_local/motif-raw/`.
  - Implemented locked real-world `physicalScale`, weight-driven clustering, stateless per-slot jitter, 48-step anisotropic force compaction, envelope-anchored props, and four format-native grammars (`banner`, `card`, `square`, `icon`) plus `<canvas>` PNG/WebP export.
  - Integrated live compositor artwork across Mixing Lab headers (`.panel-header.has-banner`), Recipes grid cards (`recipeVisual()`), Tasting Journal icons (`renderJournal()`), and covered Ingredients cards (`renderIngredientCompositeSVG()` on `surface: 'stock'`) in `dist/app.js` and `dist/style.css`.
  - Added Ingredients view Product photos / Flavour art / Studio art switcher (global segmented switch + per-card flip cycling all available art) backed by `dist/art/flavour/` studio illustrations (`ingredientIllustration`) and live motif compositions (`canComposeIngredient()`).
  - Added interactive preview workbench (`dist/compositor-demo.html`) and local static server (`scripts/serve-dist.mjs`).
- **22-motif kit and composition budget (2026-12-10):**
  - Added 15 motifs (lemon, lime, mango, pineapple, watermelon, peach, cherry, banana candies, caramelised banana, caramel cubes, bubblegum balls, candy floss, violet blossoms, red chilli, tobacco leaf); every flavoured ingredient and preset now composes.
  - Added `curateComposition()` (hero + at most two supports + garnish budget) so many-ingredient recipes read as composed still lifes, and made the demo workbench data-driven from `MOTIFS`.

- **Flavour twins: premix <-> aroma + base swap (2026-12-11):**
  - Curated same-brand pairs via `flavourTwin` in `dist/data.js`: T-Juice Red Astaire (4 <-> 27), LPV Citron Givré (6 <-> 11), Cirkus Cassis Frais / Fresh Blackcurrant (16 <-> 24).
  - Mixing Lab rows show a swap button (`dist/flavour-twin.js`, `swapFlavourTwin()` in `dist/app.js`); covered by `check-twins.mjs` and a click test in `check-browser.mjs`.

## P1: Owner Review Backlog (2026-12-12, after PR #13 testing)

Bundled by code region so each area is edited once.

- **Compositor punch and uniqueness (`dist/recipe-compositor.js`):**
  - Zoom in further on the lab banner (and check other surfaces) so scenes read like the tight macro crops on Recipes cards, which "pack more punch".
  - Recipes with overlapping ingredients render near-identical or identical scenes (e.g. Deep Cassis Astaire, Red Berry Ice, Cherry Red Astaire Chill). Add per-recipe variety: seeded randomness in arrangement, hero choice and props, possibly a physics engine (rigid-body packing) instead of the force-compaction pass.
  - Add a lock-in system: generate candidates, pick one, and freeze its seed/layout per recipe so each recipe keeps a unique, stable image.
  - Revisit the similar GitHub compositor projects researched earlier for techniques before building.
- **Ingredients art flip button (`stockMediaMarkup()` in `dist/app.js`, `dist/style.css`):** replace the word button with a small, round SVG icon that is far more subtle and blends into the artwork; keep the current-kind name in the tooltip and aria-label.
- **Compact Mixing Lab layout (`dist/app.js`, `dist/style.css`):** even on desktop, vertical space everywhere loses the overview. Explore approaches (denser ingredient rows, multi-column bench, collapsible panels, sticky summary) without dropping information that matters; prototype 2-3 directions before choosing.
- **Bottle size and base inventory (`dist/mixing-bench.js`, `dist/mix-controls.js`, Ingredients view):**
  - Make bottle size work like nicotine: slider + manual entry + **Lock volume** checkbox, replacing *Flexible volume* in the bottle-size dropdown.
  - Replace the *Neutral base on hand* dropdown: several bases can be on hand, so manage on-hand bases (and other stock) in Ingredients and let the bench pick from them.

## P1: Flavour Twins Follow-ups

- Automatic twin detection: normalise brand names (e.g. `Cirkus` vs `CirKus (VDLV)`), match names including FR/EN translations (Cassis Frais = Fresh Blackcurrant), propose links for owner review rather than linking silently.
- Confirm whether MacDiyer is Le Petit Vapoteur's house DIY label; if so, consider linking MacDiyer Bonbon Banane (8) with LPV Bonbon Banane (15/25).
- Shopping hint: brands also sell concentrates of owned premixes (Cirkus Sweet, Vampire Vape Heisenberg/Pinkman, T-Juice Tropi Cool).
- Swap is disabled in flexible-volume mode; extend it to the bench ml model if needed.

## P1: Optional Motif Additions

All flavoured ingredients (ids 2-31) and all 21 presets now compose from the 22-motif kit. The base (0) and booster (1) have no flavour and stay on studio art or photos. Optional extra motifs, only if a flavour reads poorly without them:

- Lemon peel curl, sugared violet candy, red grape cluster, golden cereal grain (for Cirkus Sweet), pink grapefruit (if Pinkman's citrus is grapefruit rather than lemon).
- The static `dist/art/recipe-preset-*.webp` originals are no longer shown (presets compose automatically, by owner choice) but are protected: kept in the repo and pinned by `PROTECTED_ORIGINAL_ART` in `check-calculator.mjs`.

## P2: Compositor Polish and Verification

- Add an optional in-app image download action (PNG/WebP via `exportCompositeCanvas()`) for custom saved recipes on the Mixing Lab or Recipes view.
- Extend `check-browser.mjs` to assert composed SVG rendering across `#lab` (`.panel-header.has-banner`), `#collection` (`.composed-card-art`), and `#journal` (`.journal-icon`) on both desktop and mobile viewports.
- Composition polish found during the 2026-12-10 review: tall heroes (mango, blueberries, strawberry pair) still touch the top edge of the `stock` card; Tropi Cool (mango + pineapple + lemon) is busy; on Cirkus Sweet the caramel sits in front of the tobacco leaf; strawberry as a similar-sized support can rise above the blackcurrant hero on `card`.
- Evaluate optional offline "Option D" lighting harmonization passes only for select flagship presets if needed after the full motif kit is complete.

## P2: Recipe Engine

- Optional: a neutral WS-23 additive and an ethyl maltol additive in stock would let concentrate-only blends reach the prefilled cold and sweetness profile.
