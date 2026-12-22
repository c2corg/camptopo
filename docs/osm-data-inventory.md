# OSM / OpenFreeMap tile data inventory for mountain use

> **Historical.** camptopo no longer uses OpenFreeMap: it uses cartes.app's tiles
> ([what they contain](./cartes-dot-app-data-inventory.md)). Kept for the analysis of the OSM data itself, and in case
> OpenMapTiles tiles are considered again. "Our overlay" below is the former [Phase B](./phases/PHASE-B.md) plan.

Which data is in the OpenFreeMap tiles, which matters for a mountain site (ski touring, climbing, hiking, mountain biking), and what is **missing and should go into our own Planetiler overlay**.
Context: [GOALS.md](./GOALS.md), [ARCHITECTURE.md](./ARCHITECTURE.md). The overlay proposed in §10 is [Phase B](./phases/PHASE-B.md).

**Method (2026-12-13)**:
- Live OpenFreeMap TileJSON (OpenMapTiles **3.16.0**, z0–14).
- **24 decoded z14 tiles** around Chamonix/Aiguille du Midi, Brévent, Mer de Glace, Zermatt, Sella and Écrins. Average size ~19 KB, max 125 KB.
- OpenMapTiles layer definitions and zoom rules.
- Worldwide OSM counts from taginfo.

**Legend**:

| Mark | Meaning |
|---|---|
| ✅ | relevant and present in OFM tiles |
| 🟡 | present but incomplete or too thinned |
| ⚪ | present, irrelevant: hide or keep low-key in the style |
| ❌ | missing; candidate for our overlay |

---

## 1. Layer overview

| Layer | Zoom | Verdict | Use for us | Notes |
|---|---|---|---|---|
| `mountain_peak` | 7–14 | ✅🟡 | Peaks, volcanoes, saddles (points); ridges, cliffs, arêtes (lines). Fields `name`, `name:xx`, `ele`, `rank`, OSM-based `id` | **Named only**. Strongly thinned below z13 (see analysis §6) |
| `landcover` | 0–14 | ✅ | `ice/glacier`, `rock/bare_rock`, `rock/scree`, `wood`, `grass/{grassland,meadow,heath,scrub}`, `wetland` | Scree and bare rock were the most frequent landcover in the sample. **No names** (glacier names missing) |
| `transportation` | 4–14 | ✅🟡 | Paths, tracks, steps, ladders, aerialways (`class=aerialway`, `subclass` = cable_car/gondola/chair_lift/platter/…), roads | No `sac_scale`/visibility. `highway=via_ferrata` dropped. `mtb_scale` present. Paths thinned until z14 (§2, §7) |
| `transportation_name` | 6–14 | ✅🟡 | Path/aerialway names; **hiking route membership**: `route_N_network` (iwn/nwn/rwn/lwn), `route_N_name`, `route_N_ref`, `route_N_colour` | e.g. "Alta Via n. 2" `rwn AV2`, "Traumpfad München-Venedig" `iwn`. No `osmc:symbol`. **No MTB/cycling routes** (OMT only maps `route=road\|hiking`) |
| `poi` | 11–14 | ✅⚪ | Outdoor subset (§3); the rest is urban noise | Thinned by `rank` per grid cell; complete only at z14 |
| `place` | 0–14 | ✅🟡 | Towns, villages, hamlets, `isolated_dwelling` | **No `place=locality`** (lieux-dits, alpages: 2M in OSM) |
| `park` | 4–14 | ✅ | National parks, nature reserves, protected areas (`class` e.g. national_park, wildlife_refuge, conservation) | No `protect_class` or access restrictions |
| `water`, `waterway`, `water_name` | 0–14 | ✅ | Lakes, rivers, **streams** (most common waterway in mountains), `intermittent` | No springs, no waterfalls |
| `boundary` | 0–14 | ✅ | Country/admin borders (often on ridges, useful for orientation) | — |
| `building` | 13–14 | ✅ (2D) | Chalets, huts footprints | Drop 3D extrusion |
| `landuse` | 4–14 | ⚪ | Mostly urban (residential, pitch, school…). `quarry`, `dam` marginally useful | `winter_sports` areas are **not** in landuse (only as a POI) |
| `aerodrome_label`, `aeroway` | 8/10–14 | ⚪ | Altiports, heliports at most | Hide or keep minimal |
| `housenumber` | 14 | ⚪ | — | Hide |

---

## 2. Paths & trails (`transportation`, `class=path|track`)

**Present (✅)**: `subclass` path/footway/steps/ladder/bridleway/cycleway/pedestrian; `mtb_scale` 0–6; `foot`/`bicycle`/`horse`/`access` (e.g. `access=no`); `surface` (collapsed to **paved/unpaved**; `tracktype` folded in); `brunnel`; name and hiking routes via `transportation_name`.

**Zoom rules (🟡)**, from OpenMapTiles and confirmed in the tiles:

| Zoom | Paths/tracks included |
|---|---|
| ≤ 11 | none |
| 12 | only on **international/national** hiking routes |
| 13 | named, or on a route of rank ≤ 2, **or with `sac_scale` set** (`mtb:scale` alone does not count) |
| 14 | all |

**Missing (❌)**:

| OSM tag | OSM usage | Why it matters |
|---|---|---|
| `sac_scale` | 937k | T1–T6 difficulty: the main thing a mountain map shows for trails |
| `trail_visibility` | 944k | Faint/absent trails (alpine terrain) |
| `highway=via_ferrata` | 5.2k ways | **Entirely absent** from the tiles (not mapped by OMT) |
| `via_ferrata_scale` | 5.8k | Grading |
| `informal=yes` | 484k | Unofficial paths |
| `piste:type=skitour` | 8k | Marked ski-touring itineraries (few, mainly Alps) |
| detailed `surface`, `smoothness`, `incline` | — | Low priority |

---

## 3. POIs

**Relevant and present (✅)**, with `class/subclass` as seen in the tiles:

| Category | Values |
|---|---|
| Lodging | `lodging/alpine_hut`, `lodging/chalet`, `lodging/hostel`/`hotel` |
| Shelter, camping | `shelter/shelter`, `campsite/camp_site`, `picnic_site` |
| Water, toilets | `drinking_water`, `toilets` |
| Orientation | `information/guidepost`, `information/board`, `information/route_marker`, `attraction/viewpoint` |
| Access | `parking`, `aerialway/station`, `bus/bus_stop` |
| Sports | `climbing/climbing` (sport=climbing), `free_flying` (paragliding take-off), `skiing`, `winter_sports` |
| Shops | `shop/sports`, `shop/outdoor` (gear) |
| Barriers | `gate`, `lift_gate`, `stile` |

**Irrelevant (⚪, hide or z16+)**: recycling, waste_basket, office/\*, bank, ATM, most shops, fast_food, school, laundry, car, etc. In the sample, recycling (194) was the most frequent POI, ahead of parking (186) and guideposts (171).

**Attributes**: only `class`, `subclass`, `name`, `rank`. Hut `ele`, `capacity`, `operator`, website, opening periods and `wikidata` are **missing (❌)**; fetch them on tap, or include them in our POI layer.

**Missing POI types (❌)**, because OMT doesn't map the key or value:

| OSM tag | OSM usage | Notes |
|---|---|---|
| `tourism=wilderness_hut` | 17k | **Bivouacs / unguarded huts**: more than `alpine_hut` (14k), and absent |
| `natural=spring` | 287k | Water source on long routes |
| `amenity=water_point` | 43k | Water |
| `natural=cave_entrance` | 74k | Shelter and landmark |
| `natural=rock` / `natural=stone` | 251k / 97k | Notable rocks/boulders (landmarks, bouldering) |
| `climbing=crag` (+ `climbing=area/route`, `climbing:grade:*`) | 15k / 1.6k / 4k | Crags as features with grades and route counts; only generic `sport=climbing` points exist |
| `man_made=cross`, `summit:cross=yes` | 40k / 6k | Summit/col crosses: classic landmarks |
| `mountain_pass=yes` (road/path nodes) | 40k | Cols on roads/paths not tagged `natural=saddle` |
| `emergency=mountain_rescue` | 1k | Rescue posts |
| Unnamed `natural=peak` | part of 1.12M peaks | Only named peaks are in tiles |

---

## 4. Peaks & relief features (`mountain_peak`)

- ✅ `peak`, `volcano`, `saddle` (points, with `ele`, `rank`); `ridge`, `cliff`, `arete` (lines). Cliffs were the most frequent feature in the sample (203), then peaks (94).
- 🟡 Thinning: complete at z13–14 only. `rank` is by elevation within a grid cell.
- ❌ Missing:
  - `prominence` (14k tagged, sparse in OSM; could be computed from the Mapterhorn DEM)
  - `wikidata`/`wikipedia`
  - `summit:cross`
  - unnamed peaks
  - `natural=couloir` (only 145 in OSM: low value)

---

## 5. Names of terrain features (❌ biggest cartographic gap)

| OSM tag | OSM usage | Current state | Wanted |
|---|---|---|---|
| `natural=glacier` names | 118k glaciers | Glacier polygons present, **name dropped** | "Mer de Glace", "Glacier d'Argentière" labels |
| `place=locality` | 2.0M | Not in `place` | Lieux-dits, alpages, named spots ("Plan de l'Aiguille") |
| `natural=valley` | 64k | Absent | Valley labels (often lines) |
| `natural=mountain_range` | 8k | Absent | Massif labels at z8–11 ("Massif du Mont-Blanc") |

---

## 6. Ski & winter

| Data | State | Recommendation |
|---|---|---|
| `aerialway=*` lines + names + stations | ✅ | Use as is |
| `aerialway:occupancy`, disused status | ❌ (11k) | Low priority |
| `piste:type` (downhill 122k, nordic 183k, skitour 8k) + `piste:difficulty` | ❌ | OpenSkiMap tiles, or our overlay for `skitour` + downhill extents only (orientation for ski touring) |
| `landuse=winter_sports` (ski areas) | 🟡 POI only | Area outline in overlay (low priority) |

---

## 7. Mountain biking

| Data | OSM usage | State in tiles | Notes |
|---|---|---|---|
| `mtb:scale` (0–6, downhill difficulty) | 1.01M | ✅ `mtb_scale` on paths/tracks | But a path with **only** `mtb:scale` (unnamed, no route, no `sac_scale`) appears only at **z14** |
| `bicycle=*` access (`no`, `designated`, `dismount`…) | — | ✅ `bicycle` field | Key for "bikes forbidden" (e.g. some national parks, summer hiking trails) |
| `highway=cycleway`, `track` + surface | 2.3M cycleways | ✅ (`surface` only paved/unpaved) | `tracktype` folded into `surface`; `smoothness` lost |
| `mtb:scale:uphill` | 175k | ❌ | Climbing difficulty (0–5) |
| `mtb:scale:imba` | 125k | ❌ | Bike-park/trail-centre grading (green → black) |
| `smoothness` / `tracktype` / `incline` | 7.2M / 10.8M / 1.8M | ❌ / folded / ❌ | Rideability, gradient warnings |
| `route=mtb` relations (+ `name`, `ref`, `network`) | 34k | ❌ | **No MTB routes in tiles at all** |
| `route=bicycle` relations (icn/ncn/rcn/lcn) | 146k | ❌ | Road/gravel approaches; lower priority for a mountain site |
| `mtb=yes\|designated` | 83k / 6k | ❌ | Explicit MTB suitability |
| `shop=bicycle`, `amenity=bicycle_rental` | 57k / 95k | ✅ POIs | — |
| `amenity=bicycle_repair_station` | 24k | ❌ | Useful on trailheads |
| `aerialway:bicycle=yes` | 251 | ❌ | Lifts that carry bikes; tiny dataset |

---

## 8. Protected areas & restrictions

- ✅ `park` layer: national parks, reserves, protected areas with names.
- ❌ `protect_class`, access/seasonal restrictions (e.g. Swiss *Wildruhezonen*, wildlife quiet zones relevant for ski touring). OSM has 138k `boundary=protected_area`, but restriction attributes are inconsistent. Prefer **official open datasets** per country (e.g. Switzerland's federal geoportal) as a separate overlay rather than OSM.

---

## 9. Zoom levels

* **z14** as the maximum tile zoom is enough, both for OpenFreeMap and for our overlay. MapLibre **overzooms** z14 tiles to z15–22.
  - **Precision**: a z14 tile at 46° N is ~1.7 km wide, encoded on a 4096 grid, so **~0.4 m per unit**. That is finer than OSM's own accuracy for trails, so overzoomed geometry stays sharp at z18+.
  - **Completeness**: everything (all paths, all POIs) is already included at z14.
- **the DEM may need z15**. Mapterhorn has z13–17 in some regions (Alps among them). Contours at 10–20 m intervals and crisp hillshade at z15+ need that higher-resolution DEM; see the `maxzoom: 13` + `sparse: true` task in [Phase A](https://github.com/c2corg/camptopo/issues/18).
**min zooms** is important, e.g. bringing difficult trails, huts and big peaks down to z10–12.

---

## 10. Our Planetiler overlay — proposed content

One PMTiles file with several layers, z9–14 (overzoomed beyond, see §9), built from the planet PBF. Estimated **~1–5 GB worldwide**.

| Priority | Layer | OSM selection | Attributes | Min zoom |
|---|---|---|---|---|
| **P1** | `trail` | `highway=path\|footway\|track\|steps\|ladder\|bridleway\|cycleway` **with** `sac_scale` or `trail_visibility` or `via_ferrata_scale` or `informal` or `mtb:scale*` or `mtb=*`; **all `highway=via_ferrata`** | `osm_id`, `kind`, `sac_scale`, `trail_visibility`, `via_ferrata_scale`, `informal`, `mtb_scale`, `mtb_scale_uphill`, `mtb_scale_imba`, `bicycle`, `smoothness`, `tracktype`, `name` | 11–12 (show T4+ early in high mountains) |
| **P1** | `route` | `route=mtb` relations; optionally `route=bicycle` (rcn/ncn) | `osm_id`, `kind`, `name`, `ref`, `network`, `colour` | 10–12 by network |
| **P1** | `outdoor_poi` | `natural=peak\|saddle\|volcano` (incl. unnamed), `mountain_pass=yes`, `tourism=alpine_hut\|wilderness_hut`, `amenity=shelter`, `natural=spring`, `amenity=water_point\|drinking_water`, `natural=cave_entrance`, `man_made=cross`, `emergency=mountain_rescue`, `climbing=crag` (+ `sport=climbing`), `tourism=viewpoint`, `information=guidepost`, `amenity=bicycle_repair_station` | `osm_id`, `kind`, `name`, `name:fr/de/it/es/ca/eu/en`, `ele`, `prominence`, `wikidata`, `capacity`, `operator`, `summit_cross`, climbing grades/route count; **our own `rank`** | 9–10 for big peaks and huts; others 12–13 |
| **P1** | `terrain_label` | `natural=glacier` (as label points/lines), `natural=valley`, `natural=mountain_range`, `place=locality` | `name`, `name:xx`, `kind`, area size for ranking | 9–12 depending on kind/size |
| P2 | `piste` | `piste:type=skitour` (+ optionally downhill/nordic, or use OpenSkiMap) | `piste_type`, `difficulty`, `name` | 11 |
| P2 | `ski_area` | `landuse=winter_sports` | `name` | 9 |
| P3 | `rock` | `natural=rock\|stone` (points/areas) | `name` | 14 |
| P3 | Restrictions | Official datasets (not OSM) | `type`, `season`, `source` | 10 |

Build notes:
- Exclude OSM features already linked to c2c waypoints from `outdoor_poi` at build time, to avoid duplicates under c2c markers.
- Peak `rank`: by `prominence` if known, else by `ele` within a grid, with a boost if `wikidata` is set. Optionally compute prominence from the Mapterhorn DEM (P3, compute-heavy).
- Keep `osm_id` as the feature id (same encoding as OpenFreeMap, `id = osm_id × 10 + type`), so tap handling is the same for both sources.
- Rebuild weekly, aligned with OpenFreeMap updates.
- Hiking routes need nothing extra: `transportation_name` already carries network/name/ref. MTB routes do need the `route` layer.

---

## 11. Style-side cleanup (no new data needed)

- Hide `housenumber`, `building-3d`, urban `landuse` (or keep it very light).
- POIs: whitelist the outdoor subset from §3 from z12–13. Push everything else to z16+ or drop it.
- Show `transportation_name` hiking routes (`route_1_network` ∈ iwn/nwn/rwn/lwn) as a subtle halo on path segments, with the `ref` as a label.
- Make `landcover` `rock/scree` and `ice/glacier` visible from z9.
- MTB mode (optional toggle): colour paths/tracks by `mtb_scale` (already in the tiles) and grey out `bicycle=no`, without waiting for the overlay.

## Sources
- OpenFreeMap TileJSON `https://tiles.openfreemap.org/planet` (OpenMapTiles 3.16.0) and decoded z14 tiles, 2026-12-13
- OpenMapTiles layer definitions: `layers/{transportation,poi,place,landcover,mountain_peak}` (`transportation.sql` path zoom rules, `poi/mapping.yaml`)
- taginfo API (`taginfo.openstreetmap.org/api/4`), worldwide counts, 2026-12-13
