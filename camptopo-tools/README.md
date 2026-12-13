# camptopo-tools

CLI for agents to inspect/compare MapLibre style output for one map tile (no live browser needed).
Everything writes to `out/<preset-or-z_x_y>/` (gitignored).

## Setup (already done here)
- Python 3 with `mapbox-vector-tile` and `Pillow` (else `python3 -m pip install mapbox-vector-tile pillow`).
- `./setup.sh` runs `npm install` (maplibre-gl 6, playwright) and `npx playwright install chromium-headless-shell`.
  Rendering = headless Chromium + SwiftShader WebGL + maplibre-gl, waits for map `idle`.

## Tile input (all commands)
`z/x/y` (XYZ; add `--tms` if y is TMS) | `--lat L --lon L --zoom Z` | `--preset NAME`
Presets (`./camptopo presets`): chamonix, berarde, sella, gavarnie, khumbu (z11), beuil.
A "tile" = the 512-css-px MapLibre view centred on the XYZ tile centre at zoom Z (exactly the tile footprint).

## Commands
```
./camptopo vector  --preset chamonix [--layers mountain_peak,poi] [--json] [--geojson] [--source TILEJSON_URL | {z}/{x}/{y} template]
./camptopo render  --preset chamonix --style liberty|URL|file.json [--size 1024] [--force]
./camptopo refs    --preset chamonix [--refs osm,opentopomap,esri,liberty,ign,swisstopo] [--size 512]
./camptopo compare --preset chamonix --style ../camptopo-styles/base/dist/base.json [--style other.json] [--refs ...] [--cols N]
```
Outputs: `vector-summary-z*.json`, `vector-z*.geojson` (lon/lat, `_layer` property), `style-<name>-z*.png`,
`ref-<key>-z*.png`, `compare-z*.png` (labelled grid; the one to view).
`vector` summary: per source-layer feature count, geometry types, class/subclass counts, attribute keys
(`name:*` collapsed), numeric min/max (`ele`, `rank`, ...).
Default refs: osm, opentopomap, esri + Liberty render. `ign` (Plan IGN v2) covers France only, `swisstopo` Switzerland only.

Verified on chamonix: `./camptopo vector --preset chamonix --geojson` and
`./camptopo compare --preset chamonix --style ../camptopo-styles/base/liberty-orig.json --refs osm,opentopomap,esri,liberty,ign`,
and with the `base` style (relative sprite URL): `./camptopo compare --preset chamonix --style ../camptopo-styles/base/dist/base.json --refs opentopomap,esri,liberty`.

Local style files: relative `sprite`/`glyphs`/source URLs are served by the renderer. Root-relative ones (`/sprites/camptopo`)
resolve against the parent of the style's folder (static-site layout); override with `node render.mjs ... --root <dir>`.

## Limitations
- OFM needs a User-Agent (always sent). Reference tiles are cached in `out/cache/` and fetched 0.3 s apart:
  tiles at z+1 (4 per ref at 512 px; 16 at 1024, capped at z+2). Not for bulk use.
- `render` exits 1 and lists map errors + failed requests on style/tile errors; a hard source failure waits for the
  90 s idle timeout first. In `compare`, a failed style panel is omitted unless `--force`.
- Only the style JSON is rendered: no app-added layers (contours, anchors). Raster-DEM sources in the JSON are fetched live.
- OFM tiles stop at z14; `vector` does not overzoom.
- SwiftShader output: slow-ish; text may differ slightly from GPU rendering.
