# camptopo-demo

Static MapLibre GL JS 6 app: plain ES modules and an import map, **no bundler, no TypeScript, no build step**. It is
published on GitHub Pages: <https://c2corg.github.io/camptopo/>.

## Run

From the repository root:

```sh
npm run setup      # npm ci in camptopo-styles/base and camptopo-demo
npm start          # assembles _site/ and serves it on http://localhost:5180/camptopo/
```

The page runs from the assembled `_site/` ([`scripts/build-site.mjs`](../scripts/build-site.mjs)), which puts the style,
sprite, glyphs and libraries next to it: the same layout locally and on GitHub Pages. After a change here, run
`npm run site` and reload.

The URL carries what one sees, so a link reproduces it: `?relief=shadows|slopes|both|none`, `contours=0`, `terrain=1`,
`overlays=hiking,mtb,bicycle,ski`, `lang=fr|en|de|it|es`, and the hash `#zoom/lat/lng[/bearing/pitch]`.

## Files

| Path | Role |
|---|---|
| `index.html`, `style.css` | Markup, import map (`./vendor/…`), panel (bottom sheet on phones) |
| `config.js` | **Single configuration**: `TILE_BASE` (the tile server, or a cache in front of it), style, DEM, IGN slopes, languages, overlays, reference views |
| `main.js` | Map setup (including `setWorkerUrl`, required by MapLibre 6), controls, URL state |
| `style.js` | Fetches the style, resolves sprite and glyph URLs, sets the tile server and the language |
| `language.js` | Label language (`name:<lang>`), at load or on a live map |
| `relief.js` | One DEM source for hillshade, 3D and contours ([maplibre-contour](https://github.com/onthegomap/maplibre-contour)), IGN slopes, route overlay groups; idempotent, run on `style.load` |
| `interact.js` | Invisible hit layers, hover ring, popup (name, elevation, difficulty, OpenStreetMap link) |
| `legend.js` | Legend, drawn from the style's sprite |

`interact.js` exports `setupInteractions(map, getLang, isC2cMarkerAt)`: an app passes `isC2cMarkerAt` so that its own
markers win over the map's points.

## Test

```sh
npm ci && npx playwright install chromium    # once, at the repository root
npm test                                     # assembles _site/ and checks it in headless Chromium
```

[`tests/site-test.mjs`](../tests/site-test.mjs) covers the reference views, popups, controls, URL state, a phone
viewport and the published style used from another origin, and fails on any console error, failed request or missing
image. It caches third-party tiles in `.tilecache/` so that the tile servers see each tile once; delete it to test
against fresh data.
