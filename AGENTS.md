# AGENTS.md

Start with [README.md](./README.md) (layout, quick start), then [docs/GOALS.md](./docs/GOALS.md) and [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md). Status and backlog: GitHub issues (Phase A master issue [#18](https://github.com/c2corg/camptopo/issues/18)) and [docs/phases/](./docs/phases) for phases B–D. Per-folder run/build details live in each folder's README; do not copy them elsewhere. `local/` (gitignored) holds private notes: never reference it from versioned files.

## Rules
- **Naming**: the repo and the style family are `camptopo`; the general style is `base` (`camptopo-styles/base`, output `dist/base.json`, sprite `camptopo`).
- **Style source of truth** is [camptopo-styles/base/build-style.mjs](./camptopo-styles/base/build-style.mjs). Never hand-edit `dist/base.json`; rebuild (`npm run style` there) and commit the regenerated `dist/` with the script change.
- **App layers are not in the style JSON**: hillshade, slopes, contours, hit layers are added by the demo at the anchors `c2c-relief`, `c2c-contours`, `c2c-overlays`. Keep layer ids stable (the app and docs refer to them).
- **Demo stays KISS**: no bundler, no TypeScript, no build step. New dependencies go through the import map in `camptopo-demo/index.html`; the tile provider is the single value `TILE_URL` in `camptopo-demo/config.js`.
- **MapLibre 6 is ESM-only**: import with `import * as maplibregl`, and call `setWorkerUrl` before creating a map.
- **Folder independence**: the demo and tools read the style only via `camptopo-styles/base/dist/base.json`. Relative URLs inside the style (sprite) are relative to that file.
- **Generated or local-only** (gitignored): `node_modules/`, `camptopo-tools/out/`, `camptopo-demo/screenshots/`, `local/`.

## Workflow
1. Change `build-style.mjs` (or the app), rebuild.
2. Check visually with `camptopo-tools compare` (style layers only, no app layers) and in the demo (`npm run verify`; expect 0 console errors and 0 failed requests).
3. Tick the item in the master issue / phase document.

## Gotchas
- OpenFreeMap: always fetch the tile URL via TileJSON (never the dated path); scripts must send a User-Agent; tiles stop at z14.
- MapLibre places the labels of the top layers first, so "above place labels in the layer order" is what gives peaks and POIs priority.
- Playwright: waiting for `idle` hangs if it already fired; use `map.loaded() && !map.isMoving()` (see `camptopo-demo/scripts/verify.mjs`).
- IGN slope tiles are France-only.
