# Prior art and references

Reviewed 2026-12-13. Rule: copy what is useful, depend on none, and mind licences.

## dobrovolsky/outdoor-tiles
[github.com/dobrovolsky/outdoor-tiles](https://github.com/dobrovolsky/outdoor-tiles), reviewed at commit `58cce82` (2026-10-02). MIT; 1 author, 5 commits at the time of review.

What it is:
- **A style** (`demo/styles/libertyTopo.json`): a fork of gpx.studio's Liberty Topo (itself a fork of OFM Liberty), pointed back at OFM tiles/fonts/sprites.
- **Three Planetiler overlays** built from Geofabrik extracts or the planet (Docker, 16 GB Java heap): `low-zoom-outdoor` (roads/tracks/paths z10–13), `poi` (outdoor POIs z7–13), `trails` (hiking/foot/bicycle **route relations**, z6–14, with an OSMC shield sprite).
- **A demo page** with maplibre-contour, popups and a swipe comparison with stock OFM Liberty.

### Coverage of our style items ([Phase A](https://github.com/c2corg/camptopo/issues/18))
| Item | outdoor-tiles | Verdict |
|---|---|---|
| 1 rock, 2 glaciers | — / Liberty default | Not covered |
| 3 hillshade (Mapterhorn) | Yes, `igor` multidirectional, tuned colours | **Reused** the paint, not the placement (see divergences) |
| 4 contours (maplibre-contour) | Yes, client-side, same approach; labels on major lines | **Reused** layer definitions |
| 5 cliffs/ridges/arêtes | — (named cliffs only, as POI circles) | Not covered |
| 6 paths earlier | Yes, from **z10** via its own overlay (OFM data starts at z13). Paved white / unpaved brown dashes | Covered, but needs hosting ([Phase B](./phases/PHASE-B.md)) |
| 7 track style | From z10, but white like roads | Partial |
| 8–9 aerialways + labels | — | Not covered |
| 10–11 peak / saddle labels | **Removed**: it drops all Liberty POI layers incl. peaks; named peaks only come back as plain circles from its POI overlay | Not covered (regression vs Liberty) |
| 12 outdoor POIs | Data yes, from z11 (huts, water, viewpoints, cliffs, caves, peaks…, plus website/phone/opening_hours/wikipedia/image tags). Rendering: coloured circles, no icons, no labels, hidden by default | Data covered (Phase B); styling not |
| 13 place label priority | — | Not covered |
| sprite | Only an OSMC trail-shield sprite (generator is **GPL-3.0**) | Not covered |
| tap/hover popups | Yes, on overlay POIs and trails; OSM id decoding incl. relations | **Reused** the pattern |
| mode-readiness | Bike casing baked into the base style | Counter-example |
| `sac_scale` | Only on ways that belong to a hiking route relation; paths outside a route get nothing | Does not solve it; useful base for the Phase B build job |
| restricted areas/paths | `landuse_restricted` (military only in practice), `road_path_restricted` (`access` ∈ no/private/military) | Nice to have |

Its real contribution is **the low-zoom data that OFM lacks** (paths z10–12, POIs z11–13) and ready-made Planetiler schemas to build it.

### Divergences from our approach
1. **Hosting**: it needs three self-built tilesets (planet download, osmium filtering, Planetiler with 16 GB RAM, re-run for fresh data; OFM refreshes weekly, these files have no schedule). If we adopt Phase B: **PMTiles on static hosting** with a scheduled build, not MBTiles.
2. **Relief is baked into the style**. We keep it out and add it at the `c2c-relief` anchor so it can be swapped for slopes.
3. **POIs removed from the basemap** (`poi_r1/r7/r20`, `poi_transit`, `airport`, shields). We keep Liberty POIs and add `poi_outdoor`.
4. **Base style**: gpx.studio Liberty Topo, not OFM Liberty. Same lineage, compatible licences (MIT code, CC BY 4.0 design). gpx.studio's version serves tiles, fonts, sprites, hillshade (pre-computed vector polygons) and contours (pre-built vector tiles) from `*.gpx.studio`, so it can't be used as-is without that hosting.
5. **Path layers overlap at z13**: OFM path layers start at z10 and its overlay layers fade out at z14–15, so both draw the same paths at z13. With Phase B, give overlay layers `maxzoom: 13` and OFM path layers `minzoom: 13`.
6. **Labels** keep Liberty's `name_en`/`name:latin` logic; no UI-language function.
7. **DEM `maxzoom: 16`** in its demo vs our 12 (with a z13 `sparse` test, [Phase A](https://github.com/c2corg/camptopo/issues/18)).
8. **Licence trap**: its trail-shield sprite generator (`tools/waymarked-sprite`) is GPL-3.0. Don't copy it; the rest is MIT.

## cartes.app
[cartes.app](https://cartes.app) ([codeberg.org/cartes/web](https://codeberg.org/cartes/web), **AGPL-3.0**; reviewed at `5717e74`, 2026-12-12). A general French web map app whose `outdoors` style has the most complete mountain/outdoor POI rendering we know of at low zoom.

**Tiles: it does not use OpenFreeMap.** It builds its own planet tiles with Tilemaker and a modified OpenMapTiles Lua profile (`process-openmaptiles.lua`, in their server repo), stored as PMTiles and served as zxy tiles in **MLT** encoding by `pmtiles serve` (`serveur.cartes.app`) (`base.ts`: "We're not really using openmaptiles anymore, but a modified version of it"). Other sources: `h3-landcover` (z≤9), bathymetry, MODIS fires. Max zoom 14 ("Tilemaker won't create tiles at more than z14").

Why it shows more mountain detail at low zoom: its tiles, **not reproducible on OFM alone** (details and live-tile measurements in [cartes-dot-app-data-inventory.md](./cartes-dot-app-data-inventory.md)):
- a `mountain` layer with peaks, saddles, cliffs, ridges, **crevasses**, valleys and caves from z11 (OFM: `mountain_peak`, cliffs only from z13);
- a `route` layer (hiking/MTB/bicycle/ski route relations, `sac_scale`, piste difficulty) from z9–11, and `sac_scale` on `transportation`, with paths already at z11–12 (OFM: z13);
- `landcover.leaf_type` (needleleaved / broadleaved), used for forest colour, a 0.2-opacity **tree-type fill pattern** (`Wood symbols`) and individual trees.
- Huts, shelters and water are **z14 in their tiles too**. The `outdoors` variant only shifts a generic POI zoom ladder (`poiOpacity()`, a `step` on zoom) one zoom earlier; `mz` is set on parks only.

Reusable ideas (not code):
- **Icon set**: 313 SVGs in `public/icons` (custom Inkscape drawings, Maki, Temaki, OSMAnd), loaded into the map at runtime (`addMapIcons`), not as a sprite; icon name = `cartesapp-<subclass>` then `<class>`. Includes `refuge-montagne`, `shelter`, `climbing(_adventure)`, `cave_entrance`, `viewpoint`, `needleleaved`, `tree`. Mixed licences: check each icon before reuse.
- The POI zoom ladder (`base.ts`, `poiOpacity`), the outdoors colour map (`colorMapOutdoors`: wood `hsl(130,90%,40%)`, needle `hsl(130,90%,25%)`, rock `hsl(45,20%,90%)`, glacier/snow `hsl(180,100%,95%)`), the nameExpression language fallback.
- Their `nature` style is a fork of MapTiler topo-v2 on MapTiler tiles: not usable.
- Discussions: [#1239 outdoor rendering](https://codeberg.org/cartes/web/issues/1239), [#1183 contributing on tiles and styles](https://codeberg.org/cartes/web/issues/1183), [#1122 icons](https://codeberg.org/cartes/web/issues/1122).

**Licence**: AGPL-3.0 means copying code or a derived style into this repo (or serving it) carries AGPL obligations. Treat it as a design reference; ask the authors if we want to reuse the style or icons.

## Other styles reviewed (2026-12-13)
| Project | Base / tiles | Useful for us | Limits |
|---|---|---|---|
| **OSM OpenMapTiles style** ([openmaptiles/style](https://github.com/openmaptiles/openmaptiles/tree/master/style)) | OMT schema, any OMT tiles (e.g. OFM) | Draws much of our list: rock fill, cable car + dash (z13), peak labels with `ele`, paths from z12. **Icon set** with `alpinehut`, `wilderness_hut`, `saddle`, `shelter`, `spring`, `viewpoint`, `cliff`/`cliff2` patterns (OSM Carto, CC0) | ~257 layers (Liberty ~110); source split per layer, must be built (`make build-style`). Design CC BY 4.0, code BSD-3 |
| **routenbuch-maps** [`styles/outdoor.json`](https://gitlab.com/routenbuch/routenbuch-maps/-/blob/main/styles/outdoor.json) (BSD-3, last commit 2025-12) | OFM planet + Mapterhorn; own sprite/glyphs on `maps.ig-klettern.org` | **Cliffs**: `outdoor-cliff-line` (grey `#666`, 1→3 px z12–18) + `outdoor-cliff-ticks` (`▼` glyphs along the line from z14, no sprite) + labels along the line. Rock `hsl(30,10%,82%)` @0.6; glacier fill fading 1→0.5 at z0–8; italic ridge names. Directional/panoramic viewpoint, cave and shelter icons | `name:de` hardcoded; no aerialway layer; keeps the `ne2_shaded` raster |
| **Mapbox Outdoors** ([mapbox.com/maps/outdoors](https://www.mapbox.com/maps/outdoors), style `outdoors-v12`) | Proprietary Mapbox tiles (curated elevation, landcover, OSM trails/pistes/rocks/peaks) | Design reference for a polished outdoor look: soft contrasting palette, vivid hillshade, contours, trails/paths/tracks/pistes styled per type, rocks and peaks, active-use POIs (campsites, water, toilets) with **background-shaped, strongly coloured icons** readable on mobile, hierarchical place labels | Proprietary style and tiles, token required: not reusable. Study screenshots only |
| **OpenGIS Outdoors** ([OpenGIS/outdoors](https://github.com/OpenGIS/outdoors)) | `opengis/basemap` (OMT OSM style on OFM) + 4 overlays from `tile.ogis.app` (POIs z12–16, routes z8–14, paths z9–13, contours z1–15) + Mapterhorn + Esri imagery | Best reference for the satellite style ([Phase D](./phases/PHASE-D.md)): documented render stack (`docs/10.render-stack.md`), calibrated satellite blend (`docs/11.ground-raster.md`), reference views (Helvellyn z12, Dolomites z13, Matterhorn z13) | **No licence** on `outdoors` or `basemap` (all rights reserved): learn, don't copy, unless the author adds one (ask). Depends on third-party hosting (`tile.ogis.app`, `ogis.org`) and Esri imagery. Generated style on OMT OSM layer ids, so it doesn't apply to a Liberty fork as-is |

### OpenMapTiles style vs Liberty (measured)
Data and grids (generated by `camptopo-tools`, gitignored) were in `camptopo-tools/out/base-compare/`. Result: **keep Liberty, add OMT icons and recipes.**

| | Liberty | OMT OSM style (built from upstream, pointed at OFM) |
|---|---|---|
| Layers / JSON gzip | 111 / 4 KB | 257 / 10.6 KB (184 layers in legacy `stops`/`{token}` syntax) |
| Render time (Chamonix, Beuil z13) | 1.0–1.1 s | 1.5–1.7 s (+55%) |
| Fonts on OFM | Noto Sans ×3: all 200 | 7 Open Sans fonts: **all 404** → host fonts or remap to Noto |
| Sprite | OFM `ofm_f384` (hosted) | none on a public CDN: build and host 306 SVGs (`alpine_hut`/`dot` referenced but missing) |
| Native mountain items | none | rock/scree (+pattern z13), glacier + outline, paths z12, tracks, cable car z13, peaks with `ele`. **Missing**: cliffs (filtered out), saddles (peak icon), hut/viewpoint/spring/shelter/climbing layers (accommodation only z17), peaks lose collisions to place labels |
| Look under hillshade | flat, pale | saturated forest green + tree pattern: needs re-toning |

Switching would mean rewriting ~70% of `camptopo-styles/base/build-style.mjs` (hooks into ~22 Liberty ids) and would only save rock, glacier outline, aerialways, peaks and paths, which `base` already has. **Take from OMT**: the icons (CC0), the scree/rock patterns, the glacier outline and the cable-car dash recipe. The `ogis.org/basemap` copy is a recoloured dark theme, not stock OMT. Revisit only if the Liberty fork ends up re-creating most of the OMT style.

## References
- outdoor-tiles (MIT; hillshade paint, `addContours()` and `poiPopupContent()` in `demo/demo.js`, Planetiler schemas): <https://github.com/dobrovolsky/outdoor-tiles>
- routenbuch-maps outdoor style (BSD-3; cliff ticks, rock/glacier paint): <https://gitlab.com/routenbuch/routenbuch-maps/-/blob/main/styles/outdoor.json>
- OpenGIS Outdoors (**no licence**; satellite blend reference): <https://github.com/OpenGIS/outdoors>
- cartes.app (AGPL-3.0): <https://codeberg.org/cartes/web> (`app/styles/base.ts`, `public/icons`)
- Mapbox Outdoors: <https://www.mapbox.com/maps/outdoors>
- OpenFreeMap: <https://openfreemap.org/quick_start/> · ToS <https://openfreemap.org/tos/> · styles <https://github.com/hyperknot/openfreemap-styles>
- OpenMapTiles schema: <https://openmaptiles.org/schema/> (layers `mountain_peak`, `landcover`, `transportation`, `poi`)
- Mapterhorn: <https://mapterhorn.com/data-access/> (TileJSON `https://tiles.mapterhorn.com/tilejson.json`, terrarium, 512 px)
- maplibre-contour: <https://github.com/onthegomap/maplibre-contour>
- Maputnik: <https://maputnik.github.io/editor> (`?style=<url of our json>`)
- spreet (sprite builder): <https://github.com/flother/spreet>
- gpx.studio Liberty Topo: <https://github.com/gpxstudio/styles/blob/main/liberty-topo.json> (MIT + CC BY 4.0 design); app wiring in `gpx.studio/website/src/lib/components/map/style.ts` (anchor layers, overlays) and `src/lib/data/layers.ts` (`mapterhornHillshade` overlay, `terrainSources`); its `poi_peak_rank1_m` layer is a ready starting point for peak labels
- Inspiration only: osm-liberty-topo <https://github.com/nst-guide/osm-liberty-topo> (peak/saddle/spring layer definitions; stale since 2020), OpenTopoMap vector style, cartes.app hiking layers (see its section above)
