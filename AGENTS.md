# Misty Secrets Repository Instructions

Authoritative operator guidance, roadmap, and technical architecture live under `.hygiene/`:

- `.hygiene/AGENTS.md` — standing rules, verification commands, and the **Motif Compositor imagery policy** (do not generate bespoke per-recipe GenAI images).
- `.hygiene/TODO.md` — active roadmap and remaining flavour motifs.
- `.hygiene/WIKI.md` — durable compositor architecture and pipeline notes.

## Quick Rules

- Edit `dist/` directly (plain HTML, CSS, and ES modules; no bundler).
- Default imagery workflow: use `dist/recipe-compositor.js` and `dist/art/motifs/` rather than per-recipe GenAI renders.
- Always run `npm test` and `node --check` on modified `dist/*.js` files before completing code changes.
