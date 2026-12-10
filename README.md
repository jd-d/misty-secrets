# Misty Secrets

A static flavour recipe lab, mixing calculator and tasting journal.

## Live sites

- GitHub Pages: https://jd-d.github.io/misty-secrets/
- Original site: https://misty-secrets.tangy-scarf-6669.chatgpt.site

## Development and deployment

The complete website lives in `dist/`. It uses plain HTML, CSS and JavaScript, with locally hosted artwork. There is no package installation or compilation step.

Pushes to `main` run the calculator checks, then publish `dist/` to the root of the `gh-pages` branch.

Each pull request from this repository is also published as a preview at `https://jd-d.github.io/misty-secrets/previews/pr-<number>/`. A bot comment on the PR links to it and is updated on every push. The preview is removed when the PR is merged or closed. Pull requests from forks are validated but not previewed, because their code must not run with a write token.

One-time setup: after the first deployment to `main` creates the `gh-pages` branch, set **Settings > Pages > Source > Deploy from a branch > `gh-pages` / (root)**.

Run the checks with Node.js:

```sh
npm test
```

(Or directly: `node check-calculator.mjs`, `node check-balance.mjs`, `node check-strengths.mjs`.)

To run the Playwright browser smoke tests locally (requires `playwright-core` and Chrome/Edge):

```sh
npm install --no-save playwright-core
npm run test:browser
```

For a local preview, run `node scripts/serve-dist.mjs` (or `python3 -m http.server 8000 --directory dist`) and open http://127.0.0.1:8000/.

## Recipe artwork and motif compositor

Instead of generating a custom AI image for every new recipe, Misty Secrets composes recipe artwork live in the browser via `dist/recipe-compositor.js` using alpha-matted motif sprites in `dist/art/motifs/` (extracted from lossless studio cutouts in `_local/motif-raw/` with `scripts/extract-motifs.py`).

- **Main site integration:** `dist/app.js` renders format-native compositions for covered recipes across the Mixing Lab title banner (`surface: 'banner'`), Recipes grid cards (`surface: 'card'`), Tasting Journal entries (`surface: 'icon'`), and covered single-bottle Ingredients cards (`surface: 'stock'`). Static `dist/art/recipe-preset-*.webp` images act as fallbacks for presets whose flavour motifs are not yet in `dist/art/motifs/`, while the Ingredients view offers three modes (Product photos, Flavour art for live compositions, and Studio art for the original `dist/art/flavour/*.webp` illustrations), each falling back to the next available image, plus a per-card flip that cycles through every image a card has.
- **Multi-surface preview workbench:** Open `/compositor-demo.html` while running `node scripts/serve-dist.mjs` to test all five surfaces (`banner`, `stock`, `card`, `square`, `icon`), inspect Light/Dark themes, and export standalone PNG/WebP images.
  - **Save composition** stores named slider settings (not images) in this browser's `localStorage` (`ms-compositor-compositions`).
  - **Download debug zip** exports `settings.json`, a PNG, SVG and computed scene JSON for every surface, and a README. **Open settings…** reopens a `settings.json` from such a zip.
- **Governance:** See `.hygiene/AGENTS.md`, `.hygiene/TODO.md`, and `.hygiene/WIKI.md` for the standing motif creation spec and remaining motif roadmap.

## Browser data

Saved recipes, inventory choices and tasting notes stay in your browser. They are not stored in this repository. The original host and GitHub Pages have separate browser storage. Use **Export my notebook** on the original site, then **Import backup** on GitHub Pages to transfer that data. Theme and unit preferences may need to be selected again.

## Mirror provenance

Initially copied from the deployed Misty Secrets site, version 15, source commit `20d612a54f09d8bdbe6a0eda049ed008ef035730`.

This is an independent copy. Changes made to the original Sites deployment do not automatically sync here, and changes here do not automatically update the original host.

PR preview publishing follows the approach in `jd-d/website-template-include-ALL-branches`, adapted to use the `pull_request` event, a single updating PR comment and a deployment check against the exact commit.
