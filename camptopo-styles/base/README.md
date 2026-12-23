# camptopo-styles/base

The camptopo **`base`** style: a fork of [cartes.app](https://cartes.app)'s `outdoors` style (AGPL-3.0) for mountain
use, on cartes.app's tiles, with our own `camptopo` sprite and the glyphs we serve. The demo and `camptopo-tools` use
`dist/` directly; **`dist/` is committed**. Design: [ARCHITECTURE.md](../../docs/ARCHITECTURE.md).

| Path | Role |
|---|---|
| `upstream/cartes-outdoors.json` | Snapshot of the compiled cartes.app `outdoors` style (input of the build, see below) |
| `build-style.mjs` | **Source of truth**. Writes `dist/base.json` |
| `build-icons.mjs`, `icons/`, `patterns/` | Sprite and fill/line patterns; licences in [`icons/LICENSES.md`](./icons/LICENSES.md) |
| `fonts/` | Glyph ranges, served as static files; licences in [`fonts/LICENSES.md`](./fonts/LICENSES.md) |
| `validate.mjs` | Checks `dist/base.json` against the MapLibre style specification |
| `dist/base.json`, `dist/sprites/` | Generated style and sprite |

## Build

```sh
npm ci
npm run build      # = npm run icons && npm run style && npm run validate
```

Edit `build-style.mjs`, never `dist/base.json` (try changes in [Maputnik](https://maputnik.github.io/editor), then port
them). The output is deterministic: commit it with the script change; the Pages workflow fails on a stale `dist/`.

## Using the style

- `dist/base.json` has **relative** `sprite` and `glyphs` URLs (`sprites/camptopo`, `../fonts/…`) and MapLibre needs
  absolute ones: resolve them against the style's URL, as [`camptopo-demo/style.js`](../../camptopo-demo/style.js) does.
  The published copy (`https://c2corg.github.io/camptopo/style/base.json`) already has absolute URLs and can be given
  to MapLibre as is.
- Tiles are **MLT**: MapLibre GL JS 6 or later.
- Attribution comes with the sources: cartes.app and OpenStreetMap.
- Hillshade, slope classes, contours and 3D terrain are **not** in the style: add them at the anchors.
- Route overlays are in the style, hidden. Each layer has `metadata["c2c:group"]` (`hiking`, `mtb`, `bicycle`, `ski`):
  set the `visibility` of a group's layers to switch it on.

## Layer ids

Ids are stable, kebab-case, and part of the interface: patches and apps refer to them.

| Prefix or id | Content |
|---|---|
| `c2c-relief`, `c2c-contours`, `c2c-overlays` | Empty anchor layers: app layers go **below** them |
| `lowzoom-*`, `landuse-*`, `landcover-*` | Land cover (world H3 data at low zoom, forests by leaf type, rock, scree, glaciers) |
| `park-*`, `water-*`, `waterway*` | Protected areas, lakes and rivers |
| `mountain-gully`, `-ridge`, `-crevasse`, `-cliff`, `-arete` | Terrain lines |
| `road-*`, `rail*`, `bridge-*`, `pedestrian-*`, `pier*`, `aeroway`, `ferry`, `building`, `boundary-*` | Roads and the built world |
| `track-casing`, `track`, `path-footway`, `path-casing`, `path`, `path-steps`, `path-via-ferrata[-casing]` | Trails. `path` is coloured by SAC scale, `path-via-ferrata` by via_ferrata_scale, each in one expression |
| `aerialway-casing`, `aerialway`, `aerialway-ticks`, `via-ferrata-casing`, `via-ferrata` | Lifts and via ferratas from route relations (see also `path-via-ferrata*` above, from the way itself) |
| `route-{hiking,mtb,bicycle}[-casing\|-label]`, `route-ski-*` | Route overlays (hidden) |
| `label-*` | Text labels |
| `poi-*`, `guidepost` | Points of interest; `poi-hut` and `poi-bivouac` are on top of everything |
| `mountain-saddle`, `mountain-peak-lowzoom`, `mountain-peak` | Saddles and summits |

`metadata["c2c:season"] = "summer"` marks the layers a winter style would mute.

## Refreshing the upstream snapshot

`upstream/cartes-outdoors.json` is `map.getStyle()` taken from cartes.app's `outdoors` map (French interface,
2026-12-22); it was not rebuilt from their sources. The build takes the layers it names (`up(...)`) and requires every
other one to be listed in `DROPPED`, so a new snapshot cannot silently lose or gain a layer. Take a new one in a browser
as a person: cartes.app's `robots.txt` asks AI agents not to visit the site. Changes inside a layer we patch or replace
are not detected: follow the procedure of [UPSTREAM-DIFF.md](../../docs/UPSTREAM-DIFF.md#staying-in-sync).

Future styles (bike, winter, satellite) get their own folder under `camptopo-styles/`, generated from `base`
([Phase C](../../docs/phases/PHASE-C.md), [D](../../docs/phases/PHASE-D.md)).
