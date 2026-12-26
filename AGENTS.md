# AGENTS.md

Start with [README.md](./README.md) (layout, quick start), then [docs/GOALS.md](./docs/GOALS.md) and
[docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md). Status and backlog: GitHub issues (Phase A master issue
[#18](https://github.com/c2corg/camptopo/issues/18)) and [docs/phases/](./docs/phases) for phases B–D. Per-folder
run/build details live in each folder's README; do not copy them elsewhere. `local/` (gitignored) holds private notes:
never reference it from versioned files.

## Rules

- **Naming**: the repo and the style family are `camptopo`; the general style is `base` (`camptopo-styles/base`, output
  `dist/base.json`, sprite `camptopo`).
- **Style source of truth** is [camptopo-styles/base/build-style.mjs](./camptopo-styles/base/build-style.mjs). Never
  hand-edit `dist/base.json`; rebuild (`npm run build` there) and commit the regenerated `dist/` with the script change.
- **App layers are not in the style JSON**: hillshade, slopes, contours, hit layers are added by the app at the anchors
  `c2c-relief`, `c2c-contours`, `c2c-overlays`. Keep layer ids stable (apps and docs refer to them).
- **Demo stays KISS**: no bundler, no TypeScript, no build step. New browser dependencies go through the import map in
  `camptopo-demo/index.html` and [scripts/build-site.mjs](./scripts/build-site.mjs); the tile server is the single value
  `TILE_BASE` in `camptopo-demo/config.js`. All URLs of the site are relative (it is served under a sub-path).
- **MapLibre 6 is ESM-only**: import with `import * as maplibregl`, and call `setWorkerUrl` before creating a map.
- **Licence**: the repo is AGPL-3.0, derived from cartes.app. Keep their credit. Check the licence of any asset added
  (icons: CC0 only; no icon from cartes.app's set).
- **Generated or local-only** (gitignored): `node_modules/`, `_site/`, `.tilecache/`, `tests/screenshots/`,
  `camptopo-tools/out/`, `local/`.

## Third-party services

- Tiles: `serveur.cartes.app`, used with cartes.app's agreement. Stay light: tests and tools cache every tile on disk; no
  bulk downloads.
- **Do not have agents visit `cartes.app` itself**: its `robots.txt` asks them not to. The demo's "compare" link is for
  people.

## Workflow

1. Change `build-style.mjs` (or the demo), `npm run build` in `camptopo-styles/base`.
2. `npm test` at the root (0 console errors, failed requests and missing images), then **look** at the screenshots of the
   reference views.
3. Tick the item in the master issue / phase document.

## Before/after link for a style change

For a pull request that changes what the map shows, give a link on
[map-vector-tile-compare](https://c2corg.github.io/map-vector-tile-compare/): same tiles on both sides, the style before
and after. The data is on the orphan branch `compare-data` (Chamonix tiles, one folder per change).

1. Build the style on the base branch and on yours, keep both `dist/base.json`.
2. In both copies, make `sprite` and `glyphs` absolute:
   `https://c2corg.github.io/camptopo/style/sprites/camptopo` and
   `https://c2corg.github.io/camptopo/fonts/{fontstack}/{range}.pbf`. This serves the published sprite and glyphs: a
   change to those needs its own copy on the branch.
3. Commit them as `<change>/before.json` and `<change>/after.json` on `compare-data` (work in a separate worktree:
   `git worktree add <dir> compare-data`; never merge it into `main`), with the before/after screenshots.
4. Give this link, with `<change>` replaced, and open it to check that both sides draw:

   ```text
   https://c2corg.github.io/map-vector-tile-compare/#map=11.27/45.92511/6.88754&mode=swipe&a=https://raw.githubusercontent.com/c2corg/camptopo/compare-data/chamonix.pmtiles&a.style=https://raw.githubusercontent.com/c2corg/camptopo/compare-data/<change>/before.json&a.replace=planet&a.label=before&b=https://raw.githubusercontent.com/c2corg/camptopo/compare-data/chamonix.pmtiles&b.style=https://raw.githubusercontent.com/c2corg/camptopo/compare-data/<change>/after.json&b.replace=planet&b.label=after&diff=b-only&hide=landcover
   ```

The viewer asks to press **Load** once for the hosts of a shared link. `a.replace=planet` puts the file in place of the
style's `planet` source only. The file covers Chamonix (z0–14); for another area, give screenshots.

## Gotchas

- Check field names against decoded tiles (`camptopo-tools/camptopo vector`): the live tiles are newer than cartes.app's
  published Tilemaker profile and web code.
- MapLibre places the labels of the top layers first: the layer order is the label priority.
- A wide `text-padding` with a variable anchor also pushes the label away from its icon.
- Waiting for `idle` hangs if it already fired; see `settled()` in [tests/browser.mjs](./tests/browser.mjs).
- IGN slope tiles cover France only.
