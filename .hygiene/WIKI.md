# Misty Secrets Project Wiki

## 2026-12-09T08:47:00Z — Multi-Surface WebP Motif Compositor Architecture

### Context and Decision

- **Inspected entry points:** `dist/app.js`, `dist/style.css`, `dist/data.js`, `dist/flavour-profile-engine.js`, `dist/state.js`, `dist/recipe-compositor.js`, `dist/compositor-demo.html`, `scripts/extract-motifs.py`, `scripts/serve-dist.mjs`, and `.github/workflows/pages.yml`.
- **Decision:** Replaced per-recipe GenAI image generation with a **client-side photorealistic WebP sprite compositor** (`Option A`, with optional offline `Option D` lighting harmonization). Pure procedural SVG was rejected as the primary visual renderer because glossy 3D fruits, translucent refracting ice, and sugar/candy textures degrade into clip-art in vector gradients while bloating SVG markup.
- **Scale advantage:** All 32 SKUs in `dist/data.js` map to roughly 24–25 distinct visual flavour motifs. Generating each isolated motif once eliminates ongoing per-recipe image generation and works instantaneously offline for custom user blends.

### Alpha-Matting Pipeline (`scripts/extract-motifs.py`)

- Raw `1:1` lossless PNGs in `_local/motif-raw/` are processed into trimmed `<= 560px` RGBA WebPs in `dist/art/motifs/` plus `dist/art/motifs/manifest.json`:
  - **`white` mode (opaque botanicals and fruits):** 4-connected border flood-fill removes exterior `#FFFFFF` studio background (`min >= 242`, `chroma <= 14`), connected-component analysis (`>= 60px`, `min >= 250`, `chroma <= 5`) opens enclosed stem gaps without punching tiny wet specular highlights, and edge decontamination un-blends white halos so cutouts render cleanly on both light (`#f7f6fc`) and dark (`#14142a`) surfaces.
  - **`black-ice` mode (translucent glacial ice):** Exterior `#000000` flood-fill (`max <= 12`) defines the outer silhouette, interior alpha scales nonlinearly with luminance (`0.16 + 0.84 * (mx / 225)^0.70`), and dark internal pixels are un-premultiplied and softly lifted toward cool icy blue `(200, 226, 246)` so ice stays luminous and translucent over light backgrounds.

### Compositor Engine (`dist/recipe-compositor.js`)

- **Weighting:** Uses `estimateFlavour()` and `partLoad()` conventions from `dist/flavour-profile-engine.js` to normalize concentrates, additives, and shortfills consistently (`canComposeRecipe()` requires `>= 92%` load coverage so unmapped themed presets like `preset-2` keep their bespoke violet artwork until the violet motif is added).
- **Locked physical proportions + clustering:** Every motif carries a fixed `physicalScale` relative to `strawberry = 1.00` (e.g., `raspberry = 0.56`, `blueberry = 0.66`, `star-anise = 0.58`, `blackcurrant = 1.04`), with tight organic variance (`0.90x–1.06x`). Higher slider/recipe weights add clustered instances (up to 4 raspberries, 3 blueberry pairs, 2 strawberries/blackcurrants/star-anise, scaled ice/droplets) and step foreground `z`-order forward rather than inflating berries unrealistically.
- **Deterministic compaction and zero-shake jitter:** Stateless per-slot PRNG (`slotRand(seedBase, slotKey)`) prevents continuous slider changes from jittering unrelated items. A 48-iteration anisotropic force-compaction pass (`settleBodyCluster`) pulls active fruit bodies together whenever items shrink or are set to `0%`, protects smaller lower-`z` berries from occlusion behind larger fruit, and anchors `mint`, `ice`, `star-anise`, ground shadow, and droplets onto the settled body envelope.
- **Five format-native surface grammars:**
  - `banner` (`1040x280`): horizontal sweep (`kx = 0.055`, `aspectSpreadX = 1.28`), right/bottom edge bleed, leftward trailing tabletop accents (`tailPool`), wide droplet arc, and left typography safe-zone protected by `.panel-header.has-banner::after` in `dist/style.css`.
  - `card` (`480x560`): bold macro poster cascade (`baseUnit = 218`, `upBiasScale = 1.32`) bleeding past upper/side card edges above the dark card scrim.
  - `square` (`640x640`): zero-bleed studio still life clamped inside generous margins (`minLeftX = 72`, `maxRightX = 568`, `topPad = 78`).
  - `stock` (`640x420`): contained `3:2` landscape studio frame (`allowBleed = false`, `aspectSpreadX = 1.18`) used by `renderIngredientCompositeSVG()` for single-ingredient cards covered by the motif kit (`canComposeIngredient()`).
  - `icon` (`128x128`): bold graphic emblem (`baseUnit = 78`) dropping small droplets and blur for `44px–64px` readability (used in `renderJournal()` and `dist/compositor-demo.html`).

### Ingredients Artwork Switch (`dist/app.js`, `dist/data.js`, `dist/state.js`)

- Ingredients (`#stock`) offer three global modes, persisted via `localStorage` key `ms-stock-art-mode` (`photo` | `flavour` | `studio`):
  - **Product photos** (`photo`): bottle photos (`flavourArt` → `dist/art/ingredient-*.webp`).
  - **Flavour art** (`flavour`): live motif composition (`canComposeIngredient()` → `renderIngredientCompositeSVG()`), else product photo.
  - **Studio art** (`studio`): original hand-finished studio illustrations (`ingredientIllustration` → `dist/art/flavour/*.webp`), else live composition, else product photo. This keeps the prettier pre-compositor illustrations available while the motif kit is incomplete.
- The per-card flip button cycles through every art kind that card has, in the order studio → composed → photo, labelled with the next kind. Overrides live in `state.stockArtOverrides` (`Map` of ingredient id → kind) and are cleared when the global mode changes. Logic: `stockArtKinds()`, `stockModeArtKind()`, `stockShownArtKind()` in `dist/app.js`.

## 2026-12-09 — Local-only motif sources (`_local/`)

- `_local/` at the repository root is gitignored and holds working files that must not be published to the public GitHub repository.
- **Raw motif PNGs:** the lossless studio sources for every sprite in `dist/art/motifs/` live in `_local/motif-raw/` (about 14 MB). They were removed from git to keep the public repo lean. They are not deployed and the site never loads them; only `scripts/extract-motifs.py` reads them.
- **QA sheet:** `scripts/extract-motifs.py` writes its contact sheet to `_local/motif-qa.png`.
- **Illustration backup:** `_local/art-backup-illustrations/` is a redundant copy of `dist/art/flavour/` (the pre-photo ingredient illustrations, also preserved in git history).
- **Consequence:** a fresh clone cannot re-extract motifs until `_local/motif-raw/` is restored from the owner's backup. Back this folder up outside git.
