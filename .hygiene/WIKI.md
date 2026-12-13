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

## 2026-12-10 — 22-motif kit and composition budget

### Motif kit

- 15 motifs added through the standard workflow (`_local/motif-raw/` → `scripts/extract-motifs.py` → `dist/art/motifs/`). The existing 7 sprites re-extract byte-identically.
- `scripts/extract-motifs.py` SPECS entries accept an optional 5th element of `matte_white()` options:
  - `{"holes": False}` for glossy subjects (caramel, gumballs): large pure-white specular highlights were otherwise punched out as "enclosed background gaps" and showed as black spots on dark surfaces.
  - `{"rim": 7, "rim_min": 150, "choke": 2}` for wispy pale subjects (candy floss): a wider soft rim plus a small choke removes the pale halo on dark surfaces.
- Large cut fruit keeps `physicalScale` near strawberry (1.0–1.05) rather than true size, so pieces fit the 640×420 `stock` frame.

### Composition budget (`curateComposition()` in `dist/recipe-compositor.js`)

- Applied in `computeRecipeScene()` after `extractMotifProfile()`, for every surface.
- **Hero:** the heaviest body motif (`FRUIT_IDS`). Only the hero may use extra cluster instances (slot keys not ending in `-0`).
- **Supports:** at most 2 more bodies, each with at least 40% of the hero's weight; drawn once. A support under 80% of the hero's `physicalScale` sits in front at true size (still-life convention: small items in front); a similar-sized support is set back (0.86 depth scale, lower `z`).
- **Garnish:** with 3 bodies, mint is dropped, ice is capped at 0.6 (back shard + two chips), and star anise is kept once only if its weight is at least 0.35. With 2 bodies, mint is kept only if at least 0.45 and ice is capped at 0.66.
- Ice is atmosphere, not a subject: the back shard is 0.75× (0.7× on `stock`) and front chips are about a third of hero size.
- Settling: different motifs repel at 0.9× of combined radius (same motif 0.86×) so supports peek out beside the hero. The `stock` surface uses `baseUnit` 268, `kx` 0.08, `upBiasScale` 0.5 and `aspectSpreadX` 1.45 so clusters spread sideways instead of off the top edge.
- `dist/compositor-demo.html` builds its sliders from `MOTIFS`, lists every preset and composable ingredient, and dims any slider the budget leaves out.

## 2026-12-10 — Compositor demo save and debug tools; protected original art

- **Protected original art:** `PROTECTED_ORIGINAL_ART` in `check-calculator.mjs` pins the 11 `recipe-preset-*.webp` originals and 18 `flavour/*.webp` studio illustrations. Deleting a file or removing its `recipeArtwork` / `ingredientIllustration` mapping fails `npm test` (and CI). Presets now compose automatically by owner choice; the originals stay as protected assets.
- **Save composition (demo):** settings only, in `localStorage` key `ms-compositor-compositions` (array of `misty-secrets-composition-v1` objects keyed by case-insensitive name; saving an existing name asks before replacing).
- **Debug zip (demo):** built in the browser by a small store-only ZIP writer in `dist/compositor-demo.html` (no dependency; PNGs are already compressed). Contents: `README.txt`, `settings.json` (slider weights 0-100, source, theme, composition-budget hero/support/kept weights), and per surface `images/<surface>.png` (full size), `svg/<surface>.svg` (sprite paths relative to `dist/`), `scenes/<surface>.json` (`computeRecipeScene()` output).
- **Open settings…** accepts a `settings.json` with `format: "misty-secrets-composition-v1"` and restores sliders, name, theme and transparency.

## 2026-12-11 — Flavour twins (premix <-> aroma + base)

- **Data:** `flavourTwin` key in `dist/data.js` links a brand's premixed liquid with its own aroma concentrate. It is separate from `productGroup`, which links strength variants of one bottle (`siblingIngredients()` in `dist/strength-ui.js`). Each twin group holds exactly one concentrate with an `advisedDosagePct` (enforced by `check-twins.mjs`).
- **Conversion (`dist/flavour-twin.js`):** the concentrate's advised dosage is taken as its concentration inside the premix, so X% premix ~ X x dosage/100 % aroma; neutral base fills the rest and the locked nicotine target re-balances base/booster automatically.
- **Fit rule (`fitSwap()`):** only the swapped row may shrink to fit; all other rows keep their amounts and lock state. Aroma -> premix often cannot fit at full strength (e.g. 12% aroma wants 80% premix); the toast reports the share of flavour strength kept.
- **Lossless round trip:** the swapped row stores `swappedFrom` (original row + produced pct). Swapping straight back with the amount untouched restores the original exactly; after an edit it converts afresh.
- **Twin swaps and the nicotine floor:** swapping a 0 mg shortfill for aroma lets nicotine-bearing base fill its space, which can push the minimum nicotine above target (Cherry Red Astaire Chill at 6 mg). The swap is refused with an explanatory toast instead of silently changing nicotine.
- **Nicotine floor:** with a 6 mg base, a recipe holding 10 mg salts can't reach a 6 mg target, and `fitParts()` would scale every part to 0. Instead, `fit()` in `dist/app.js` detects this with `fitEmptiesRecipe()` (in `dist/calculator.js`), switches the nicotine lock off (booster 0), and shows a toast with the strength the recipe mixes at. `state.autoUnlockedTarget` remembers the person's target, so the next recipe or Reset starts locked again; ticking or unticking the lock by hand clears it. With the lock on, a slider value below the floor stops at the floor (`applyTarget` in `dist/mix-controls.js`). Recipes therefore don't need per-preset targets.
- **Bench notice** (`dist/bench-notice.js`, rendered into `#benchNotice` from `renderWeights()`): an amber panel under the recipe header whenever the bench isn't mixing the recipe as written. It covers four cases: (1) floor auto-unlock (`state.autoUnlockedTarget`); (2) target clamped at the floor (`state.benchNotices.clamp`); (3) flavours scaled down by `fitParts()` (`state.benchNotices.scaled`, which keeps the earliest snapshot and lists recipe → bench amounts, with a "Mix the full amounts at X mg/ml" restore and Reset); (4) an invalid mix (`mixConflict()`). A further case: (5) an ingredient edit that `changePart()` stopped short (`state.benchNotices.limit`). It shows what was asked for, where the edit stopped and why, plus a "Switch off the nicotine lock and use X%" button. A re-fired change event with the same amount, as on blur, keeps the message. Any code path that lets `fitParts()` change parts must call `noteAutoScale(partsBefore)`. `choose()` and Reset clear the notices. No ingredient `max` is enforced on recipes; the range slider's max is `Math.max(i.max, p.pct)`, so it never clamps a recipe amount silently.

## 2026-12-12 — Research blends (preset-21 to preset-30)

- **What:** ten presets flagged `research: true`, listed under the Recipes filter "Research blends" (`filteredRecipes()` in `dist/app.js`). 21–25 use ready liquids, 26–28 use concentrates plus base/booster only, and 29–30 allow shortfills.
- **Basis:** the e-liquid flavour deep-research report (hero plus at most two supports, a trace odd note, a green or tart lift, a sweet-brown chassis, judging in the aerosol), plus regulator composition data. ANSES (France, data.gouv.fr "Produits du tabac et produits connexes déclarés sur le marché français") gave per-mL profiles of the owner's products and medians for about 6,500 prefilled products: WS-23 about 22 mg/mL in almost every flavour, ethyl maltol 3–8, acids 1.5–5.5. RIVM (NL) concentrate filings fill traces that the French entries mask.
- **Research note:** an optional `researchNote` string on a recipe renders as `.research-note` (`researchNoteHtml()`) between `.panel-header` and `.controls` in `renderLab()`. Once the bench is edited, the label reads "for the original recipe".
- **Nicotine floor:** with a 6 mg base, any recipe holding 10 mg salts cannot reach a 6 mg target, and `fitParts()` then scales every part to 0. Salt-based research blends therefore carry `mixSettings: { target }` (21: 9, 22: 7, 23: 8.5, 24: 7.2, 25: 6.5), which `restoreMix()` applies when the recipe is chosen. Pink Lemonade is only feasible between 7.02 and 7.30 mg.

## 2026-12-12 — Pre-merge lab fixes (PR #13 owner testing)

- **Reset recipe (`resetToFullRecipe()` in `dist/app.js`):** reset means the recipe as written at full amounts. Mix settings return to the recipe's own or the defaults (nicotine locked, no manual booster); inventory facts (`baseNic`, `boosterAvailable`) stay. A target the full recipe cannot reach moves to the closest reachable value with a toast, instead of `fit()` shrinking the flavours again. Previously an unlocked manual booster survived reset and `fit()` re-reduced the flavours, so Reset appeared to do nothing. On this branch the floor case (floor above target) is left to `fit()`’s auto-unlock and bench notice; reset clears the notices and `state.autoUnlockedTarget`, and only moves a target that sits above what the full recipe reaches.
- **Contributor chips (`focusBenchRow()` in `dist/flavour-profile.js`):** a chip click marks its bench row with `.profile-focus` (pulse, 6 s), separate from the hover class `.profile-highlight`. The attribute's `mouseleave`, which fires as the page scrolls away, used to clear the click highlight immediately.
- **Ingredients flip button:** labelled with the art currently shown (Studio / Flavour / Bottle); tooltip and aria-label name the next kind.
- **Toasts (`toast()` in `dist/state.js`):** shown for about 70 ms per character (5-15 s), paused on hover, closed on click or ×. Text is escaped.
- **Flavour-twin swap in flexible volume:** allowed; it keeps the current bottle size (`state.volume`) and volume mode.
- **`check-lab-browser.mjs`** (part of `npm run test:browser`): clicks every preset twin swap and checks it against amounts recomputed from `dist/data.js` (other rows unchanged, nicotine on target, shrink only when nothing more fits, field values, exact round trips), plus flexible and unlocked-nicotine swaps, both reset cases, chip focus after a pointer move, toast close and flip labels. `window.Misty` exposes `choose` and `mixSettings` for it.
- **Floor clamp below the base strength (merge into PR #15):** `applyTarget` in `dist/mix-controls.js` and `resetToFullRecipe()` also stop a locked target at the floor when it sits below what even the base alone allows (e.g. 3 mg with a 6 mg base). `fitParts()` gives up unchanged there, so `fitEmptiesRecipe()` never fired and the mix stayed invalid; the existing "Nicotine stopped at" notice now explains it.

## 2026-12-12 — Resting time from ingredients, and shake-and-vape research blends

- **Derived resting time** (`dist/rest-time.js`): `restDays(parts)` takes the longest `maturationTime` of a recipe's aroma concentrates. Ready liquids, salts, shortfills and additives count as 0, being already matured. Recipe cards and the lab use `restLabel()` ("Shake and vape", "Ready now, better after up to N days" or "Rest A–B days"). The per-recipe `settle` string is no longer displayed; it stays in the data only for older backups.
- **Recipes filter:** chips under the toolbar (`#restChips`, `state.rest`): Any, Shake & vape, Up to 5 days, Up to a week. Each count reflects the current search and type filter.
- **Presets 31–33** (Strawberry Banana Ice, Peach Cherry Ice, Cassis Lemonade Ice) use ready liquids only. **Presets 34–36** (Peach Banana Ice, Peach Pink Lemonade Ice, Black Cherry Cassis Ice) are the same kind but leave out ELFLIQ Fraise Glacée (id 14), which the owner ran out of; their cold comes from ELFLIQ Pêche Glacée or Pulp Cerise Glacée. `check-calculator.mjs` asserts that every research note's "Rest A–B days" matches its ingredients, so update the note whenever you change a recipe's aromas.
