# Architecture

```
Browser (MapLibre GL JS 6)
 ├─ style (camptopo-styles/base/dist/base.json, static hosting)
 │    ├─ vector "planet"            → serveur.cartes.app/zxy/planet/{z}/{x}/{y}.mlt       (MLT, z0–14, overzoomed beyond)
 │    ├─ vector "landcover-lowzoom" → serveur.cartes.app/zxy/h3-landcover/{z}/{x}/{y}.mvt (z0–9)
 │    ├─ vector "bathymetry"        → serveur.cartes.app/zxy/bathymetry/{z}/{x}/{y}.mvt   (z0–7)
 │    ├─ glyphs                     → our static hosting (fonts/{fontstack}/{range}.pbf)
 │    └─ sprite                     → our static hosting (sprites/camptopo)
 ├─ raster-dem "dem"                → tiles.mapterhorn.com/{z}/{x}/{y}.webp   (terrarium, 512 px)
 ├─ raster "slopes"                 → data.geopf.fr WMTS (IGN slope classes, France only)
 └─ vector "contours"               → generated client-side by maplibre-contour from the same DEM tiles

Layer stack (bottom → top), app-added layers in brackets:
  background, low-zoom land cover, landuse, landcover, protected areas, ocean and bathymetry
  ── anchor "c2c-relief"    ← [hillshade | slope classes | both]   (app)
  lakes, anchor "c2c-contours" ← [contour lines/labels]            (app)
  rivers, terrain lines, roads, tracks, paths, lifts, via ferratas, route overlays (hidden)
  labels, POIs, saddles, peaks, huts
  ── anchor "c2c-overlays"  ← [integrator's routes and markers, hit layers]   (app)
```

## The style build

[`build-style.mjs`](../camptopo-styles/base/build-style.mjs) reads a snapshot of cartes.app's compiled `outdoors` style
and writes `dist/base.json`. The layer stack is spelled out in the script, bottom to top: each layer is either taken
from the snapshot (and patched) or written by us, and every snapshot layer left out is listed. What we change, in short
(layer by layer, with the sync procedure: [UPSTREAM-DIFF.md](./UPSTREAM-DIFF.md)):

- dropped: urban and cycling clutter (house numbers, traffic zones, cycle lane experiments, car services, 3D buildings,
  airport details) and the app's own layers (journal, wildfires, bookmarks, its relief);
- added: huts and bivouacs first, saddles, SAC difficulty colours on paths, tracks and paths legible on any ground,
  our cliff, arête and ground patterns, glacier and valley names, a peak ladder by elevation, route overlays.

The alternative, writing a style from scratch on their schema, gives more freedom for much more work.

## Anchors

Anchors are empty layers committed in the style JSON: one empty `geojson` source (`c2c-anchors`) and one `symbol` layer
per anchor id (pattern from gpx.studio, `ANCHOR_LAYER_KEY`). The app always inserts with
`map.addLayer(layer, '<anchor id>')`, so the insertion points live in the style, are visible in Maputnik, and survive
style edits. Switching shadows ↔ slopes is `removeLayer` + `addLayer`; the basemap is not reloaded. Reference
implementation: [`camptopo-demo/relief.js`](../camptopo-demo/relief.js).

## Tiles

- **Used with cartes.app's agreement**, directly in the demo. A production deployment is to put a **cache** in front of
  their server; the tile server is one value (`TILE_BASE` in [`camptopo-demo/config.js`](../camptopo-demo/config.js)).
- The planet set is served as **MLT only** (MapLibre GL JS 6 decodes it: `encoding: 'mlt'`). Their data is rebuilt from
  OSM weekly. Tiles stop at z14 and are overzoomed beyond.
- The style depends on their schema (`mountain`, `route`, `nwr`, `leaf_type`, `sac_scale`): no other public tile set can
  replace theirs without changing the style. Their pipeline is open (AGPL-3.0), so we could run it.

## What the tiles contain

Checked by decoding tiles over Mont-Blanc, the Écrins and other areas (2026-12). Full comparison:
[cartes-dot-app-data-inventory.md](./cartes-dot-app-data-inventory.md). "Zoom" is where the data **is in the tiles**.

| Need | Source-layer | Filter / fields | Zoom |
|---|---|---|---|
| Peaks, saddles | `mountain` | `class` peak (`subclass` peak, volcano) or saddle; `ele`, `name`, `name:xx`; `rank` is 1 for all | 10+ |
| Cliffs, arêtes, ridges, crevasses, gullies | `mountain` (lines) | `class`/`subclass` cliff, arete, ridge, crevasse, gully | 10+ |
| Valleys, couloirs, rocks, caves | `mountain` | `class` valley, rock, speleo (`cave_entrance`) | 10+ |
| Land cover | `landcover` | `class` wood, grass, rock, ice…; `subclass` scree, bare_rock, glacier…; `leaf_type` | 0+ |
| Paths, tracks | `transportation` | `class` path, track; `sac_scale`, `access`, `surface`, `brunnel` | 11+ |
| Lifts | `transportation` | `class=aerialway`, `subclass` = type | 12+ |
| Routes, pistes, via ferratas | `route` | `class` hiking, mtb, bicycle, ski, mountain; `piste:type`, `piste:difficulty`, `colour`, `ref` | 10+ (some 4+) |
| Huts, shelters, water, campsites, viewpoints, climbing | `poi` | `class`/`subclass` alpine_hut, shelter, drinking_water, camp_site, viewpoint, climbing | **14** |
| Glacier names | `poi` | unclassed points `{name, rank: 6}`, told apart by their name | **14** |
| Guideposts | `route` | `subclass=guidepost`, `ele` | 10+ |

**Not in the tiles** (or not usable), so not on the map:

- huts, shelters and water **below z14**;
- bivouacs and unwardened huts tagged `tourism=wilderness_hut`: only those that also are a named building show, as
  unclassed points, which the style recognises by their name (Bivouac, Bivacco, Biwak, Refuge, Rifugio, Abri);
- springs, climbing crags and grades, passes (`mountain_pass`), summit crosses;
- `trail_visibility`, via ferrata grades;
- a way to tell a mountain shelter from a bus shelter (unnamed shelters wait for z15);
- peak importance (`rank`/prominence): peaks are thinned by elevation.

## Interaction (hover / tap)

- Invisible hit layers on the style's own source and filters: a `circle` per point layer. Circles are not removed by
  label collision, so peaks whose label is hidden stay tappable.
- Popup with name (UI language), elevation, SAC difficulty and an OSM link. In these tiles the feature id is the OSM id
  and `nwr` (`n`/`w`/`r`) its type, which is how cartes.app reads them. No link without `nwr`, nor for unclassed name
  points tagged `w` (their Lua profile writes `w` for relations too).
- Integrator markers (c2c) stay on top: handlers check their layer first (`isC2cMarkerAt` of `setupInteractions`).
- Language: labels use `name`, or `name:en` for non-Latin names; the app prefixes `name:<lang>`
  ([`language.js`](../camptopo-demo/language.js)).

## Publishing

[`scripts/build-site.mjs`](../scripts/build-site.mjs) assembles `_site/`: demo at the root, `style/base.json` and its
sprite, `fonts/`, `vendor/` (MapLibre, maplibre-contour). No CDN. [`pages.yml`](../.github/workflows/pages.yml) rebuilds
the style, fails if the committed `dist/` is stale, validates and deploys to GitHub Pages. In the published
`style/base.json`, sprite and glyph URLs are absolute (from `SITE_URL`), so third parties can use it directly; GitHub
Pages serves it with CORS `*`.

## Keeping the style patchable

Winter, bike and satellite styles are generated later as **patches on top of `base`**. To keep that cheap:

- **Stable, descriptive layer ids** ([list](../camptopo-styles/base/README.md#layer-ids)), never renamed.
- **One colour expression per path layer** (`path`, `track`): bike (`mtb_scale`) and winter (thin grey) patches become
  one-line overrides.
- **No app layers in the JSON** (relief, contours, markers, hit layers). Add them in code from one idempotent function,
  re-run on `style.load`, so they survive a style switch.
- **No activity-specific styling in `base`** beyond the hidden route overlays.
- `metadata` marks what patches select: `c2c:season`, `c2c:group`.

## Risks and fallbacks

| Risk | Likelihood | Mitigation |
|---|---|---|
| cartes.app's server down, slow or changed (no SLA) | Medium | Cache in production; long-lived copies of the areas that matter; ultimately run their open pipeline ourselves |
| Schema change in their tiles | Medium (it moves) | The style validates but layers go empty: check the reference views; tell them we depend on the schema |
| Agreement withdrawn or load too high | Low | Cache first; same fallback |
| Mapterhorn outage | Low | Relief degrades gracefully, the basemap still works. Fallback: self-host Mapterhorn PMTiles |
| Label collisions hide peaks/huts | Medium | Layer order, `symbol-sort-key`, variable anchors; tune on the reference views |
