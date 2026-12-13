# Architecture

```
Browser (MapLibre GL JS 6)
 ├─ style (camptopo-styles/base/dist/base.json, static hosting)
 │    ├─ vector  "openmaptiles"  → https://tiles.openfreemap.org/planet           (TileJSON, z0–14, overzoomed beyond)
 │    ├─ glyphs                  → https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf
 │    ├─ sprite  "default"       → https://tiles.openfreemap.org/sprites/ofm_f384/ofm
 │    └─ sprite  "camptopo"      → our static hosting (hut, bivouac, saddle, climbing… icons)
 ├─ raster-dem "dem"             → https://tiles.mapterhorn.com/{z}/{x}/{y}.webp   (terrarium, 512 px)
 └─ vector "contours"            → generated client-side by maplibre-contour from the same DEM tiles

Layer stack (bottom → top), app-added layers in brackets:
  background, landcover, landuse
  ── anchor "c2c-ground"    ← [satellite imagery]  (satellite style only, Phase D)
  ── anchor "c2c-relief"    ← [hillshade | slope classes | both]   (app)
  water, anchor "c2c-contours" ← [contour lines/labels]            (app)
  roads, paths, lifts, cliffs
  labels, peaks, huts
  ── anchor "c2c-overlays"  ← [c2c routes, markers, hit layers]    (app)
```

## Anchors
Anchors are empty layers committed in the style JSON: one empty `geojson` source (`c2c-anchors`) and one `symbol` layer per anchor id (pattern from gpx.studio, `ANCHOR_LAYER_KEY` in `gpx.studio/website/src/lib/components/map/style.ts`). The app always inserts with `map.addLayer(layer, '<anchor id>')`, so the insertion points live in the style, are visible in Maputnik, and survive style edits. Switching shadows ↔ slopes is `removeLayer('hillshade')` + `addLayer(slopeLayer, 'c2c-relief')`; the basemap is not reloaded. The reference implementation is [`camptopo-demo/relief.js`](../camptopo-demo/relief.js).

## Tiles
- OFM's TileJSON points to a **dated tile path** (e.g. `/planet/20261122_124456_pt/{z}/{x}/{y}.pbf`). Always reference the TileJSON URL, never the `tiles` template.
- Data is refreshed weekly by OFM. Tiles stop at z14 and are overzoomed beyond.

## What the tiles contain
Checked by decoding OFM tiles (build `20261122_124456_pt`) over Mont-Blanc, Chamonix and La Bérarde at z10–14. "First zoom" is where the data **is in the tiles**, not where stock Liberty draws it. Full inventory: [osm-data-inventory.md](./osm-data-inventory.md).

| Need | Source-layer | Filter / fields | First zoom in OFM tiles | Drawn by stock Liberty? |
|---|---|---|---|---|
| Peaks, volcanoes, saddles (points) | `mountain_peak` | `class` ∈ peak, volcano, saddle; `ele`, `ele_ft`, `rank`, `name`, `name:xx` | z7 (filtered by rank; ~all named from z13) | **No** |
| Ridges, cliffs, arêtes (lines) | `mountain_peak` | `class` ∈ ridge, cliff, arete | **z13** | **No** |
| Glaciers | `landcover` | `class=ice`, `subclass=glacier` | z10 or earlier | Yes (`landcover_ice`, faint) |
| Bare rock, scree | `landcover` | `class=rock`, `subclass` ∈ bare_rock, scree | z10 or earlier | **No** |
| Lifts | `transportation` | `class=aerialway`, `subclass` = type | z12 (names in `transportation_name` from z12) | **No** |
| Footpaths, steps | `transportation` | `class=path`, `subclass` ∈ path, footway, steps, … ; `mtb_scale`, `foot`, `surface` | **z13** (z12 holds only a few; none in La Bérarde) | Only from **z14**, white dashes |
| Tracks | `transportation` | `class=track` | z12 partial, z13 full | Yes |
| Minor roads / service | `transportation` | `class` ∈ minor, service | minor z12, service z13 | Yes |
| Huts | `poi` | `class=lodging`, `subclass=alpine_hut` (also chalet, hostel…) | **z14** (the whole `poi` layer starts at z14) | Generic lodging icon, z15+ |
| Shelters, campsites, water, viewpoints, guideposts | `poi` | `class`/`subclass` = shelter, campsite, drinking_water, viewpoint, guidepost… | **z14** | Generic, z15+ by rank |
| Climbing | `poi` | `subclass` ∈ climbing, climbing_adventure (class=sports) | **z14** | Generic |
| **Missing** | — | `sac_scale`, `trail_visibility`, via ferrata scale, pistes, crags as areas | — | see [Phase B](./phases/PHASE-B.md) |

The OFM sprite has `mountain`, `volcano`, `shelter`, `campsite`, `drinking_water`, `aerialway`, `parking` (plus `_11` variants), but **no alpine hut, bivouac, saddle or climbing icons**: those are in our `camptopo` sprite (multi-sprite, referenced as `"camptopo:alpine_hut"`).

**Consequence**: lowering a layer's `minzoom` cannot show data that is not in the tile. With OFM alone, z12 has peaks, glaciers, rock, lifts and some tracks, but almost no paths, no cliffs and no huts (paths and cliffs from z13, huts from z14). Showing them at z11–12 needs an overlay tileset ([Phase B](./phases/PHASE-B.md)).

## Interaction (hover / tap)
- Invisible hit layers on `openmaptiles`: a `circle` layer for `mountain_peak` points and the outdoor `poi` subclasses (`circle-opacity: 0`, radius ~10 px, under the app overlays). Circles are not removed by label collision, so peaks whose label is hidden stay tappable.
- Popup with `name` (UI language), `ele`, type, OSM link. Feature id: `osm_id = floor(id/10)`, `id % 10` → 1 node, 2 way, 3 relation.
- Hover highlight with `setFeatureState({ source: 'openmaptiles', sourceLayer, id }, { hover: true })`, driving `icon-opacity`/`text-color` (paint properties only).
- Integrator markers (c2c) stay on top: handlers check their layer first, then OSM POIs. The demo exposes this as the `isC2cMarkerAt` parameter of `setupInteractions`.
- Limit: tiles contain all named peaks only from z13 (thinned by `rank` below); huts and other POIs only exist from z14.
- Language: the app sets the `name:xx` key from the UI language (`coalesce(name:<lang>, name)`) on all label layers when it loads the style, and can switch at runtime. See [`camptopo-demo/language.js`](../camptopo-demo/language.js).

## Keeping the style patchable
Winter, bike and satellite styles are generated later as **patches on top of `base`**. To keep that cheap:
- **Stable, descriptive layer ids**, never renamed. Patches and the integrating app's insertion points (`before` ids) depend on them.
- **Isolate path difficulty colouring** in a few dedicated layers (`road_path_pedestrian`, `road_path_pedestrian_trail`, `road_track` and their tunnel/bridge variants), with a single colour expression per layer: bike (`mtb_scale`) and winter (thin grey) patches become one-line overrides.
- **No app layers in the JSON** (DEM/hillshade or slopes, contours, markers, hit layers). Add them in code from one idempotent function, re-run on `style.load` (or through `map.setStyle(url, { diff: true, transformStyle })`), so they survive a style switch.
- **No activity-specific styling in `base`** (e.g. a blue casing on every `bicycle=designated` path belongs to the bike patch).
- A `metadata` tag on mode-sensitive layers (`"c2c:season": "summer"`) makes patches and audits easy.

## Risks and fallbacks
| Risk | Likelihood | Mitigation |
|---|---|---|
| OFM public instance down/slow/discontinued ("as-is", may stop without notice per its ToS) | Low–medium | The style is schema-compatible: point `sources.openmaptiles.url` to a self-hosted copy of OFM's weekly `planet.pmtiles` (`pmtiles serve` behind a CDN). The URL is a config value (`camptopo-demo/config.js`) |
| OFM ToS change for heavy users | Low | Same fallback; contact OFM proactively |
| Mapterhorn outage | Low | Relief degrades gracefully, the basemap still works. Fallback: self-host Mapterhorn PMTiles (Alps extract) |
| Fonts/sprite paths served by OFM change | Low | The `ofm_f384` sprite path is versioned. If it breaks, mirror sprite and glyphs to our hosting |
| Label collisions hide peaks/huts | High (initially) | `symbol-sort-key`, lower place-label priority, tune per test area |
