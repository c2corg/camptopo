# cartes.app tile data inventory (vs OpenFreeMap)

What the [cartes.app](https://cartes.app) tiles contain compared with OpenFreeMap (OFM), for mountain use. **camptopo now
uses these tiles, with cartes.app's agreement**, and a cache is to sit in front of them in production
([ARCHITECTURE.md](./ARCHITECTURE.md#tiles)). The comparison with OFM
([osm-data-inventory.md](./osm-data-inventory.md), historical) is why; what remains missing is what
[Phase B](./phases/PHASE-B.md) is about.

**Method (2026-12-14)**: live tiles from `serveur.cartes.app` (planet archive, **MLT encoding only**: `.mvt`/`.pbf` return
HTTP 400) decoded with maplibre-gl 6 (`encoding: 'mlt'`, `querySourceFeatures`) around Aiguille du Midi / Chamonix at
z9–14; style code read at commit `5717e74` of cartes/web (`app/styles/base.ts`, `roadLayers.ts`, `routeLayers.ts`) and
the tile pipeline at commit `d1c413b` of [cartes/serveur](https://codeberg.org/cartes/serveur)
(`tilemaker/resources/process-openmaptiles.lua`, `config-openmaptiles.json`, README). Counts are per **viewport (1–4
source tiles)**, so compare orders of magnitude and presence, not exact numbers.

**Checked again while building the style (2026-12-22)**, by decoding tiles (`camptopo-tools/camptopo vector`): the
feature `id` is the raw OSM id with its type in `nwr`; `mountain` has `class`/`subclass` pairs peak/peak, peak/volcano,
saddle/saddle, cliff/cliff, cliff/arete, ice/crevasse, ridge/ridge, rock/rock, rock/stone, speleo/cave_entrance,
valley/valley, water/gully; unclassed `poi` points (`name`, `nwr`, `rank` 6 or 25) include glacier names and named
buildings. The live tiles are newer than the published profile and web code.

## Pipeline
| Step | cartes.app | OFM |
|---|---|---|
| Generator | Tilemaker with a modified OpenMapTiles Lua profile (`process-openmaptiles.lua`, in their server repo) | OpenMapTiles (Planetiler) unmodified, schema 3.16 |
| Archive / serving | planet PMTiles, served as zxy tiles by `pmtiles serve` (Firefox does not cache range requests), **MLT** encoding | planet PMTiles behind Cloudflare, MVT, weekly build |
| Max zoom | z14 | z14 |
| Extra sources | `h3-landcover` (z≤9, wipfli/h3-landcover), `bathymetry` (z≤7), MODIS fires | — (`natural_earth` raster in Liberty) |
| Hosting | their own server, which we use with their agreement | free public instance |

## Layers
Same OMT skeleton (`aeroway`, `building`, `housenumber`, `landcover`, `landuse`, `place`, `poi`, `transportation`, `transportation_name`, `water`, `water_name`, `waterway`, plus `boundary` and `park`) with these differences:

| Layer | cartes.app | OFM | Impact for us |
|---|---|---|---|
| `mountain` | **Replaces `mountain_peak`.** Classes: `peak`, `saddle`, `ridge`, `cliff` (+`arete`), `ice/crevasse`, `valley`, `rock` (`rock`, `stone`), `speleo/cave_entrance`. Fields `ele`, `ele_ft`, `name`, `rank`, plus `length`/`height` on lines. From **z10** (`mountain` layer `minzoom: 10` in their config): cliffs, crevasses, ridges, peaks (including `natural=hill`), a few unnamed ones (≈8 % of peaks at z10). Names in `name:xx` | `mountain_peak`: `peak`, `volcano`, `saddle` points (z7+, rank-thinned), `ridge`/`cliff`/`arete` lines **from z13** only. No crevasses, valleys, stone, caves | Crevasses and valley names fill gaps in [osm-data-inventory.md](./osm-data-inventory.md) §5; cliffs 2 zooms earlier |
| `route` | **New layer**: hiking, MTB, bicycle and ski **route relations**, plus guideposts (with `ele`), info boards. Fields `network`, `ref`, `colour`, `symbol`, `sac_scale`, `piste:type`, `piste:difficulty`, `count_hiking/mtb/ski/bicycle/total`, `index`. `route_low_zoom` z4–9 (hiking/bicycle/MTB networks), `route` from z10 | none (route `network`/`ref` only on `transportation_name`) | Route overlays and ski pistes without an overlay tileset |
| `transportation` | Same classes, plus attributes on ways: **`sac_scale`**, `tracktype`, `smoothness`, `surface`, `foot`, `bicycle`, `horse`, cycling lanes/tracks, `access`. **Paths and tracks are present at z11–12** | `surface`, `mtb_scale`, `foot`, `bicycle`…; **no `sac_scale`**. Paths from z13 (a handful at z12) | Trail difficulty (and earlier paths) in the base tiles themselves: the Phase B `trail` layer is what replaces this on OFM |
| `poi` | Generic POIs (bus stops, restaurants, parking…) and outdoor ones (`alpine_hut`, `shelter`, `viewpoint`, `climbing`, `camp_site`, `guidepost`, `drinking_water`). **Huts and shelters first appear at z14, as in OFM** (z12–13 only hold viewpoints, stations, bus stops). Attribute `mz` exists but is only set on `class=park` features | `poi` starts at z14 | No gain for huts below z14; their "earlier POIs" are a style-side ladder (below). Also holds unclassed name points for glaciers (z14) |
| `landcover` | Adds **`leaf_type`** (needleleaved/broadleaved) on `wood`, and classes `tree`, `tree_row`, `scrub`, `meadow`, `park`… | `class`/`subclass` only | Tree-type patterns/icons impossible on OFM |
| `place` | `rank`, `ref:INSEE`, `name:xx` | `rank`, `name:xx` | — |
| `building` | `render_height`, `render_min_height`, `colour`; very dense | height only | 3D buildings |
| other | `boundary` layer present; `nwr` (n/w/r) property on every feature instead of the id-encoded type | no `boundary` in the sampled tiles; id = `osm_id × 10 + type` | Our popup decode (`id % 10`) does not apply to their ids |

## Style side (what is not in the tiles)
- **POI zoom ladder** (`poiOpacity()` in `base.ts`): a `step` on zoom choosing which classes get `icon-opacity`/`text-opacity` 1 (MapLibre has no data-driven `minzoom`). The `outdoors` variant shifts every step one zoom earlier (from z9 for parks up to z17 for everything, instead of z10 to z18). It is a generic urban ladder (aerialway, castle, hospital, museum…); it does not add mountain POIs the tiles lack.
- **Forests**: colour by `leaf_type` and a `Wood symbols` fill-pattern (opacity 0.2) enabled for `outdoors`; individual `tree` circles from z14.
- **Icons**: loaded at runtime (`addMapIcons`), name `cartesapp-<subclass>` falling back to `<class>`; set in `public/icons` (313 SVG: custom, Maki, Temaki, OSMAnd).
- **Routes**: route layers are in the style but `visibility: none`, switched on by the app from the `sports` query parameter (`ActivateOutdoorOverlay`).

## Pipeline facts (cartes/serveur, AGPL-3.0-or-later)
- **Open and documented**: a 1,800-line Lua profile and a layer config for [Tilemaker](https://github.com/systemed/tilemaker) (they build a fork, branch `mirror-coastline`, for a coastline failsafe), then `pmtiles convert` (mbtiles → PMTiles in two steps; direct output has defects). Procedure in [cartes/web#1183](https://codeberg.org/cartes/web/issues/1183); local test on a Geofabrik extract takes seconds to minutes.
- **Planet rebuilt every Saturday evening** from the weekly `planet.osm.pbf` (so data is 4–10 days old; OFM is weekly too). Output `planet.pmtiles` is **≈ 81 GB** (`content-length: 80900769264`, 2026-12-11).
- **Layer zoom ranges** (config): `mountain` z10–14, `route` z10–14, `route_low_zoom` z4–9, `poi` z10–14 (+ `poi_detail` z14), `tree` z14, `landcover` z0–14 (+ `glacier` from Natural Earth z2–9), `park` z6–14, `building` z13–14. Max zoom 14.
- **Planet build resources are not documented** (README: Tilemaker on a 16 GB server crashed on France; `--store` was too slow). They build on a dedicated Scaleway machine. Sizing and run time for us: to measure.
- Extra static inputs: coastline polygons, Natural Earth urban areas and glaciers, `h3-landcover` (z≤9), bathymetry.
- Transfer size of the same Aiguille du Midi tile (gzip): z10 **211 KB** vs OFM 104 KB, z12 57 KB vs 31 KB, z14 55 KB vs 67 KB. The extra mountain/route content doubles low-zoom tiles, which matters for the first-paint target (< 2 s on 4G).

## Gap coverage: what their pipeline would give us
Reference: the missing items of [osm-data-inventory.md](./osm-data-inventory.md) (❌/🟡) and the [Phase B](./phases/PHASE-B.md) goals. ✅ present in their tiles, 🟡 partly, ❌ still missing. "Lua" = seen in the profile but not observed in the sampled tiles.

| Gap (OFM inventory section) | cartes.app | Detail |
|---|---|---|
| **Paths and tracks at z11–12** (§2) | ✅ | Present in `transportation` at z11–12 (observed); hiking relations in `route` from z4 |
| `sac_scale` (§2) | ✅ | On `transportation` ways and on `route` (T1–T6, normalised by the Lua from `hiking`/`mountain_hiking`/…) |
| `trail_visibility`, `informal` (§2) | ❌ | Not in the Lua |
| `highway=via_ferrata` ways, `via_ferrata_scale` (§2) | 🟡 | Only as `route` features (`class=mountain`, `subclass=via_ferrata`, with name): relations/lines, no grading. Ways not present in `transportation` |
| `piste:type=skitour` and other pistes (§6) | ✅ | `route` `class=ski`: `piste:type` (skitour, downhill, nordic, sled, snow_park…), `piste:difficulty`, names; z10+ |
| Ski area context (§6) | ✅ (enough) | Lifts (`aerialway`, as in OFM) plus the `route` ski pistes give the ski-area picture. Only the `landuse=winter_sports` outline is missing (`landuse` has residential, pitch, quarry): judged not needed |
| MTB routes, bicycle routes (§7) | ✅ | `route` `class=mtb` / `bicycle` (+ `mtb=yes/no`), networks `icn/ncn/rcn/lcn`, `colour`, `symbol`; z4–9 low-zoom and z10+ |
| `mtb:scale` on ways (§7) | ✅ (Lua) | `mtb_scale` attribute in the profile; not seen in the sampled Alpine tiles |
| `mtb:scale:uphill`, `:imba`, `incline` (§7) | ❌ | Not in the Lua |
| `smoothness`, `tracktype` (§7) | ✅ | Full values (`smoothness` excellent → impassable, `tracktype` grade1–5). `surface` is still collapsed to paved/unpaved |
| Hiking route symbol / colour (§1) | ✅ | `symbol` (OSMC string), `colour`, `colour2`, `network`, `ref`, `index`, counts per route type (OFM has no `osmc:symbol`) |
| **Peaks complete below z13** (§4) | ✅ | `mountain` from z10, `natural=hill` included, ≈ 8 % unnamed peaks |
| Peak `rank` for thinning (§4, Phase B) | ❌ | `rank` is 1 for every `mountain` feature: no importance ordering (hundreds of peaks per z10 viewport). We would add rank by `ele`/prominence in the Lua |
| Peak `prominence`, `wikidata`, `summit:cross` (§4) | ❌ | Not in the Lua |
| Cliffs/ridges/arêtes below z13 (§4) | ✅ | From z10, plus `earth_bank`, `arch`, `rock`/`stone`, `gully`, `crevasse`, `sinkhole` (not in OFM at all) |
| `natural=valley`, couloirs (§5) | ✅ | `mountain` `class=valley` (named lines), `water/gully` |
| `place=locality` (§5) | ✅ | `place` `class=locality` (z13, Lua `mz`) |
| Glacier names (§5) | ✅ (z14) | Named label **points in `poi`** with no class/subclass (`{name: "Glacier Blanc", nwr: r, rank: 6}`, also Glacier d'Arsine, d'Alvau…), **z14 only** (absent at z13). The `landcover` polygons themselves stay unnamed. Checked at Glacier Blanc |
| `natural=mountain_range` (§5) | ❌ | Not in the Lua; no range/massif class in `mountain` or `place` at z8–14 |
| `natural=cave_entrance` (§3) | ✅ | `mountain` `class=speleo` (also `sinkhole`, `fumarole`), from z10 |
| `natural=rock`/`stone` (§3) | ✅ | `mountain` `class=rock` |
| `tourism=wilderness_hut` (§3) | ❌ | Not mapped (the Lua only knows `alpine_hut`): **bivouacs tagged `wilderness_hut` are missing**. Some bivouacs tagged `tourism=camp_site` do appear as `campsite/camp_site` POIs ("bivouac du glacier blanc", z14, `rank` 11), which is also the case in OFM. Huts exist at z14 only (Refuge des Écrins, Refuge du Glacier Blanc, `rank` 25): minimum zoom is the issue, not presence |
| `natural=spring`, `amenity=water_point` (§3) | ❌ | Springs only feed `water_name`; `drinking_water` exists as in OFM |
| `climbing=crag` (+ route counts, grades) (§3) | ❌ | Only generic `sport/climbing` points |
| `man_made=cross` / `summit:cross`, `mountain_pass`, `mountain_rescue` (§3) | ❌ | Not in the Lua |
| `amenity=bicycle_repair_station` (§7) | ✅ | POI, as in OFM now |
| Hut attributes (`ele`, `capacity`, `operator`, website, `wikidata`) (§3) | ❌ | `poi` only has `class`, `subclass`, `name`, `rank`, `name:xx` |
| **Huts, shelters, water below z14** (§3, Phase B) | ❌ | `poi` is z14 for them, same as OFM |
| Protected area names (§8) | ✅ | `park` polygons with names from z6–8 and many classes (national_park, protected_area, nature_reserve, Natura 2000 variants, regional). Seen: "Parc national des Écrins (cœur)" and "(aire d'adhésion)" (z12), "Réserve biologique dirigée des Deslioures" (z10, `protected_area`). OFM has a `park` layer with names too, so this is not a differentiator |
| Protected area `protect_class`, access restrictions (§8) | ❌ | Not in the Lua: official datasets still needed |
| Forest tree type (Phase B) | ✅ | `leaf_type` (needleleaved/broadleaved/mixed/coniferous) on wood, `tree` z14 |
| Names in the user's language | ✅ | `name:xx` present when different from `name` |

**Rough balance**: of the ~30 gaps listed, their pipeline closes about half for free (route and ski/MTB data, `sac_scale`, low-zoom paths, cliffs/crevasses/valleys/caves, `locality`, `leaf_type`, glacier name points at z14, ski context via lifts + pistes, repair stations). It leaves the **POI side almost untouched** (huts below z14 and their attributes, bivouacs, springs, crags, passes, crosses) and the **importance/ranking side** (peak rank, prominence).

## What would remain to build
In order of value for a mountain site, all doable as patches to a fork of their Lua profile (same Tilemaker pipeline, no new tooling):
1. **Low-zoom outdoor POIs**: `alpine_hut`, `wilderness_hut`, `shelter`, `spring`, `water_point`, `crag`, `mountain_pass`, summit crosses, `mountain_rescue`, with `ele`, `capacity`, `operator`, `website`, `wikidata`, and a minimum-zoom attribute (their `mz` mechanism) so huts show from z11–12.
2. **Peak ranking**: `rank` from prominence (OSM when tagged, else computed from the DEM) or elevation within a grid, to thin peaks at z9–12 instead of drawing hundreds.
3. **Trail details**: `trail_visibility`, `informal`, `via_ferrata_scale` and via ferrata ways, `mtb:scale:uphill`/`imba`, `incline`.
4. **Names**: `natural=mountain_range` (glacier names exist, at z14 only: lower zoom is part of item 1's min-zoom mechanism).
5. **Restrictions**: wildlife quiet zones and similar come from official datasets, outside OSM and outside this pipeline.

Not planned: ski-area outlines (lifts and pistes are enough) and build-time exclusion of OSM features already linked to integrator waypoints (their pipeline has no such hook).

## Costs and risks of using their tiles
- **Provider independence is lost**: the style depends on their schema (`mountain`, `route`, `nwr`, `leaf_type`, MLT).
  OFM is no fallback: another tile set would need another style.
- **A dependency on their server**: no SLA. We read `serveur.cartes.app` directly, with their agreement, and are to put a
  cache in front of it in production.
- **Running the pipeline ourselves** stays possible (and is needed to add data): weekly planet build (machine and run
  time to measure), an ≈ 81 GB archive to store and serve, monitoring.
- **Heavier tiles at low zoom** (about 2× at z10 for the same area), to be weighed against the first-paint target.
- **Style**: done, `base` is now a fork of their `outdoors` style.

Remarks:
- **Licences**: the Lua profile and config are **AGPL-3.0-or-later**, like their web app, from which our style is
  derived: this repository is AGPL-3.0.
- **MLT**: MapLibre GL JS 6 decodes `encoding: 'mlt'` so we do not need to support MVT.

- **Upside**: it removes most of the overlay work [Phase B](./phases/PHASE-B.md) planned for routes, trail difficulty,
  cliffs and ski/MTB data, with a single tile source. What remains is the POI and ranking list above, as Lua changes
  (theirs, contributed upstream, or our own build).
