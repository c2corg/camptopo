# Phase A — `base` style on OpenFreeMap tiles

Scope: fork OFM Liberty into the camptopo `base` style, draw mountain features from the data already in OFM tiles, add Mapterhorn relief and contours as app layers, and prove it in the static demo. No tile hosting. Context: [GOALS.md](../GOALS.md), [ARCHITECTURE.md](../ARCHITECTURE.md).

Where: build in [`camptopo-styles/base`](../../camptopo-styles/base) (`build-style.mjs` is the source of truth), app layers in [`camptopo-demo`](../../camptopo-demo).

## Style items
Layer ids are stable (see [patchability](../ARCHITECTURE.md#keeping-the-style-patchable)). "Done" means verified in the demo on the reference views.

| # | Layer id | Spec (starting point, tune visually) | Status |
|---|---|---|---|
| 0 | fork | `liberty-orig.json` → `dist/base.json`; multi-sprite (`default` OFM + `camptopo`); remove `natural_earth`, `ne2_shaded`, `building-3d`; anchors `c2c-relief` (before `waterway_tunnel`; `landcover_sand` moved under it), `c2c-contours` (before `aeroway_fill`), `c2c-overlays` (top) on the empty `c2c-anchors` source | Done |
| 1 | `landcover_rock` | `class=rock`, `#e6e2da`, opacity 0.4→0.65 from z9 | Done, no scree pattern |
| 2 | `landcover_ice` + `landcover_ice_outline` | `#dcecf5`; outline `#8fc0dc` line from z11 | Done |
| 3 | `hillshade` (app) | Mapterhorn DEM, method `igor`, exaggeration 0.35 (0.5 was too strong), at `c2c-relief` | Done |
| 4 | `contour_minor/major/label` (app) | `maplibre-contour`, thresholds `{11:[100,500], 12:[50,250], 13:[20,100], 15:[10,50]}`, at `c2c-contours` | Done |
| 5 | `mountain_ridge_cliff` | `mountain_peak` lines (`cliff`, `ridge`, `arete`; data from z13). Ridge/arête: thin dark line. Cliff: grey line + downhill ticks | **Partial**: brown dashed line z13+, barely visible. See task "Cliffs" |
| 6 | `road_path_pedestrian`, `_trail`, `_steps` + tunnel/bridge variants | minzoom 13 (12 needs Phase B); paved/pedestrian grey; unpaved (`surface`) `#b0533c` dashes; steps denser | Done |
| 7 | `road_track` | brown long-dash from z12; `road_service_track(_casing)` now service only | Done |
| 8–9 | `aerialway`, `aerialway_ticks`, `aerialway_label` | black 1 px line z12+, `dot_9` every 30 px, label from `transportation_name`; `highway-name-path` from z14 | Done |
| 10 | `mountain_peak_label_major` / `mountain_peak_label` | rank ≤ 2 at z9–12, all from z12; text `name` + `\n` + `ele m`; sort by rank (`symbol-sort-key`); icons `mountain`/`volcano`; gpx.studio's `poi_peak_rank1_m` was a starting point; **above place labels** (MapLibre places the top layers first) | Done |
| 11 | `mountain_saddle_label` | `class=saddle`, icon `camptopo:saddle`, z12+ | Done |
| 12 | `poi_outdoor` | subclasses alpine_hut, wilderness_hut, shelter, camp_site, campsite, drinking_water, spring, viewpoint, climbing(_adventure) (matched on `subclass`); z14+; huts first by sort-key; excluded from `poi_r1/r7/r20` | Done |
| 13 | place labels | smaller/greyer village/town/other so peaks and POIs win collisions | Done (light) |

Other items, all done: sprite (8 CC0 icons, Temaki/Maki, built with spreet 1x/2x); attribution (Mapterhorn, OpenFreeMap, OpenMapTiles, OpenStreetMap, IGN); hit layers, hover and popup (feature id decode verified); UI language fr/en/de/it/es/local at load and at runtime; `metadata: {"c2c:season": "summer"}` on path/track layers; relief modes shadows / IGN slopes (France only) / both / none, optional 3D (exaggeration 1.2); tile provider as one config value (`camptopo-demo/config.js`).

## Tasks (to become issues)
**Style**
- [ ] #8 **Cliffs**: grey line + `▼` glyph ticks along the line from z14 (`symbol-placement: line`, `text-field: "▼"`, spacing 12–20 px; U+25BC is in OFM's `Noto Sans Regular` range 9472–9727), as in routenbuch; tune at Dolomites z15. Alternative: `line-pattern` with OMT `cliff`/`cliff2`.
- [ ] **Scree/rock patterns** from z13 (OMT recipes).
- [ ] #9 **Tunnels** are drawn as surface roads (the Mont-Blanc tunnel crosses the glacier as a bright trunk road; stock Liberty does the same): faded dashed look for `tunnel_*` road layers (`line-opacity` ≈ 0.4, dashed casing).
- [ ] #3 **Sprite**: extend or replace the Temaki/Maki icons with the OMT icons (`alpinehut`, `wilderness_hut`, `saddle`, `shelter`, `spring`, `viewpoint`, `cliff`/`cliff2`; OSM Carto, CC0). Do not adopt OMT fonts (Open Sans, 404 on OFM) or its legacy-syntax layers.
- [ ] **Glacier dashed outline and cable-car dash** recipes from the OMT style.
- [ ] #11 **Visual tuning pass in Maputnik**: hillshade strength, contour colours, label sizes z12–14, place-label demotion. Compare with `camptopo-tools compare`.
- [ ] #10 **`name:fr` capitalisation**: OSM often has "aiguille du Midi" in lower case. Prefer `name` when it equals `name:fr` case-insensitively, or capitalise client-side.

**App / demo**
- [ ] #5 **Slopes outside France**: the IGN slope layer is France only. Global alternative: `color-relief` or a custom shader from the DEM.
- [ ] #12 **DEM `maxzoom: 13` with `sparse: true`** (high resolution where it exists, e.g. Alps): keep only if visibly better and contours stay smooth; compare request counts.
- [ ] **Overpass lookup on tap** (optional): full tags (`node(<id>);out tags;`), wikidata/wikipedia links, cached client-side.
- [ ] **c2c marker precedence**: wire the `isC2cMarkerAt` stub to the real marker layer (in c2c_ui).
- [ ] #14 **Exercise `setStyle(url, { diff: true, transformStyle })`** with a mode patch driven by `c2c:season`; app layers must survive.
- [ ] **State in the URL hash**: language and relief mode are not stored.
- [ ] #15 **Self-hosting fallback test**: point `TILE_URL` to a `pmtiles://` or own TileJSON.
- [ ] #13 **Performance**: measure first paint of a z13 Alps view on a 4G throttle profile (target < 2 s) and tiles per typical session (3 sessions) with average tile size. These feed the self-hosting cost estimate.

## Explorations
Open design questions: time-boxed, each ends with a written decision (in the issue, then in these docs). Several depend on the first two ([GOALS.md](../GOALS.md#open-questions)).
- [ ] #1 **Style foundation**: compare (1) the current Liberty patch script, (2) a style authored and assembled by us (modules per feature family, generated JSON, Maputnik for tuning), (3) starting from the cartes.app `outdoors` style (AGPL-3.0 and tied to their custom tiles: `leaf_type`, `mz`). Criteria: freedom (landcover, POI ladder, forests), upgrade path from Liberty/OFM changes, licence, patchability for Phases C and D, effort. Outcome may change `build-style.mjs` fundamentally, so do this before the visual tuning pass.
- [ ] #2 **Tiles strategy**: OFM only vs OFM + overlay vs own build; what cartes.app gets from its own tiles (POI `mz`, `leaf_type`, POIs from z9, MLT). Feeds [Phase B](./PHASE-B.md).
- [ ] #3 **POI icon set and zoom ladder**: review cartes.app (313 icons, `outdoors` ladder one zoom earlier), Mapbox Outdoors (background-shaped coloured icons for mobile legibility) and OMT icons; decide the set, shape and per-class minzoom ladder (huts and refuges first). Emulating a ladder in the style (zoom `step` on opacity) is possible but cannot bring OFM POIs below z14.
- [ ] #4 **Summit symbol**: a plain triangle (as OSM standard and cartes.app) vs the current mountain pictogram (`mountain`/`volcano`): legibility at z9–13, label collision, colour by prominence/rank, consistency with the c2c summit marker.
- [ ] #5 **Slope layer from the Mapterhorn DEM** (client-side, works worldwide; also replaces the France-only IGN raster): render slope classes with a custom protocol like `maplibre-contour` does for contours (decode DEM tiles → slope → raster tile) or a custom layer. First use: **≥ 70° as a poor man's cliff** for the hiking style (OSM cliffs are sparse); later ≥ 30° for the winter style ([Phase C](./PHASE-C.md)). Check the DEM resolution (maxzoom 12, higher where available) against real cliff widths, and the look combined with hillshade.
- [ ] #6 **Forests with tree type** (needle/broadleaf icons or pattern, as in cartes.app `Wood symbols`): needs `leaf_type` on `landcover`, which OFM tiles do not have (see the tiles strategy).

## Reference views
Hash format `zoom/lat/lng`. Check each at the indicated zoom, z-2 and z+2. Defined in `camptopo-demo/config.js` and `scripts/verify.mjs`.

| Area | View | What to check |
|---|---|---|
| Chamonix / Mont-Blanc | `#13/45.88/6.89` | glaciers, rock, cliffs, lifts, paths from z13, huts from z14, contour density |
| Écrins (La Bérarde) | `#13/44.93/6.29` | huts/refuges, saddles (cols) with elevation, trails |
| Dolomites (Sella) | `#13/46.51/11.82` | cliffs/rock rendering, via-ferrata paths at least shown as paths, lifts |
| Pyrenees (Gavarnie) | `#13/42.70/-0.01` | Spanish/French naming, cliffs |
| Khumbu / Everest | `#11/27.95/86.85` | world coverage, sparse OSM data, relief quality outside Europe |
| Beuil | `#13/44.0963/6.9858` | urban areas still look sane |

## Acceptance
- [x] 0 × 4xx/5xx and 0 console errors over the reference views (`npm run verify`); no CORS errors.
- [x] Peaks/cols/huts: hover or tap shows name and elevation, also when the label is hidden by collision.
- [x] Labels use the UI language with fallback to the local `name`.
- [x] Hillshade can be replaced by the slope layer at runtime without reloading the style; slopes stay below roads and labels.
- [x] Attribution shows OpenFreeMap, OpenMapTiles, OpenStreetMap, Mapterhorn.
- [x] Tile provider URL is a single config value.
- [x] Hillshade and contours (labels on major lines) visible; contours aligned with peaks' `ele` (to re-check).
- [ ] Pan/zoom stays smooth with contours on (worker enabled).
- [ ] At z12 in the Alps: tracks, lifts, glaciers, rock and named peaks with elevation visible; at z13 also paths and cliffs/ridges (cliffs: see task).
- [ ] Huts visible from z14 with a dedicated icon and name (implemented; re-check after the sprite task).
- [ ] Performance targets and tile accounting measured (see tasks).
- [ ] c2c markers win over OSM features when overlapping (needs c2c_ui integration).
