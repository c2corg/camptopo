# camptopo-demo

Static MapLibre GL 6 app: plain ES modules and an import map, **no bundler, no TypeScript, no build step**. It loads the `base` style from [`../camptopo-styles/base/dist`](../camptopo-styles/base), so serve the **repo root**.

## Run
```
npm install     # maplibre-gl, maplibre-contour (+ playwright for the checks)
npm start       # python3 -m http.server 5180 --directory ..
```
Open http://localhost:5180/camptopo-demo/#13/45.88/6.89 (hash = zoom/lat/lng). Any static server works as long as it serves the repo root with `.mjs` as `text/javascript`.

## Files
| Path | Role |
|---|---|
| `index.html` | UI markup + import map (`maplibre-gl`, `maplibre-contour` → `node_modules`) |
| `config.js` | **Single config**: `TILE_URL`, `STYLE_URL`, DEM, IGN slope URL, reference views |
| `style.js` | Fetches the style, injects `TILE_URL`, resolves sprite URLs against the style URL, applies the language |
| `language.js` | `text-field` rewriting → `coalesce(name:<lang>, name)`; runtime `setMapLanguage` (no reload) |
| `relief.js` | DemSource (shared protocol), hillshade (igor), IGN slopes, contours, 3D terrain; `applyAppLayers` is idempotent, called on `style.load` |
| `interact.js` | Invisible hit circles, hover feature-state, popup (name/ele/type/OSM link) |
| `main.js`, `style.css` | Map setup (incl. `setWorkerUrl`, required by MapLibre 6) and controls |
| `scripts/verify.mjs`, `scripts/interact-test.mjs` | Playwright checks |

## Checks
With `npm start` running and Chromium installed (`npx playwright install chromium`):
```
npm run verify          # 8 reference views: idle time, tile count, console errors, 4xx/5xx; screenshots/*.png
npm run test:interact   # relief, language, 3D terrain, popup
```
Notes: `setMapLanguage` skips layers whose id starts with `c2c-` or `contour`; the OFM tile URL is read from its TileJSON, never the dated path. `screenshots/` is gitignored output. OFM tile and sprite requests made from scripts (not browsers) need a User-Agent.
