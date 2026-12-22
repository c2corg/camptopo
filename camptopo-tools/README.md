# camptopo-tools

CLI for agents to inspect the tiles and compare style output for one map tile, without a live browser.
Everything writes to `out/<preset or z_x_y>/` (gitignored).

## Setup

- `./setup.sh` installs the Node dependencies (MLT and MVT decoders, maplibre-gl).
- `render` and `compare` also need Playwright and its Chromium: `npm ci && npx playwright install chromium` at the
  repository root. `refs` and `compare` need Pillow (`python3 -m pip install --user pillow`).

## Tile input (all commands)

`z/x/y` (XYZ; add `--tms` if y is TMS), `--lat L --lon L --zoom Z`, or `--preset NAME`.
Presets (`./camptopo presets`): chamonix, berarde, sella, gavarnie, khumbu (z11), beuil.
A "tile" is the 512 px MapLibre view centred on the XYZ tile centre at zoom Z, so exactly the tile's footprint.

## Commands

```sh
./camptopo vector  --preset chamonix [--layers mountain,poi] [--json] [--geojson] [--source {z}/{x}/{y}-template]
./camptopo render  --preset chamonix --style URL-or-file.json [--size 1024] [--force]
./camptopo refs    --preset chamonix [--refs osm,opentopomap,esri,ign,swisstopo] [--size 512]
./camptopo compare --preset chamonix --style ../camptopo-styles/base/dist/base.json [--refs ...] [--cols N]
```

- `vector` reads cartes.app's planet tiles (MLT, up to z14) by default; other tiles with `--source`, e.g.
  `https://serveur.cartes.app/zxy/h3-landcover/{z}/{x}/{y}.mvt`. Per source-layer: feature count, geometry types,
  class/subclass counts, attribute keys, numeric ranges. `--geojson` exports the features (lon/lat, `_layer`).
- `render` draws the style JSON only: no layers added by an app (relief, contours). It exits 1 and lists the errors on
  style or tile failures.
- `refs` fetches reference rasters (`ign` covers France only, `swisstopo` Switzerland only).

Third-party tiles are cached on disk (`out/cache/` and the repository's `.tilecache/`): the tools are for looking at a
few places, not for bulk use. SwiftShader output is slow-ish, and text may differ slightly from GPU rendering.
