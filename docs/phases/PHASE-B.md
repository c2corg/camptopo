# Phase B — low-zoom overlay tileset

Goal: show paths, cliffs, huts and other mountain POIs from z11–12 (OFM tiles only have them from z13/z14), and add trail attributes that OpenMapTiles does not carry (`sac_scale`, `trail_visibility`, via ferrata, pistes). Context: [GOALS.md](../GOALS.md), data gaps and proposed content in [osm-data-inventory.md](../osm-data-inventory.md#10-our-planetiler-overlay--proposed-content).

Approach: a small vector tileset built from the planet with Planetiler, published as **static PMTiles** (MapLibre `pmtiles://` protocol, no tile server), rebuilt weekly in line with OFM's refresh. Estimated ~1–5 GB worldwide. Schemas to start from: outdoor-tiles' `low-zoom-outdoor`, `poi` and `trails` ([PRIOR-ART.md](../PRIOR-ART.md#dobrovolskyoutdoor-tiles)).

Priority: ship Phase A first and do B only if z12 matters in user testing. It also serves the `sac_scale` need, so both come from one build job. Cost/effort: medium (reuse the outdoor-tiles Planetiler schemas); hosting is only static files, no tile server.

## Tasks (to become issues)
- [ ] Decide hosting of the PMTiles file (static host + CDN with range requests) and the build job (scheduled; Planetiler needs a 16 GB Java heap and a planet download).
- [ ] Layer `trail`: paths/tracks/via ferrata with `sac_scale`, `trail_visibility`, `via_ferrata_scale`, `informal`, `mtb:scale*`; z11–12.
- [ ] Layer `outdoor_poi`: peaks, saddles, huts, shelters, springs, caves, crags, viewpoints… with `ele`, names, our own `rank`; z9–13. Same feature id encoding as OFM (`osm_id × 10 + type`) so tap handling is shared. Option: exclude OSM features already linked to integrator waypoints.
- [ ] #2, #6 Landcover attributes missing from OFM (`leaf_type` for forests, as in cartes.app) `mountain` layer content (crevasses, valleys, cliffs from z11), `route` relations and `sac_scale` on ways, as in [cartes.app's tiles](../cartes-dot-app-data-inventory.md): decide whether they belong in this overlay or call for an own planet build (see [GOALS.md](../GOALS.md#open-questions)).
- [ ] Layer `terrain_label`: glaciers, valleys, mountain ranges (the biggest cartographic gap, see inventory §5).
- [ ] Style: overlay layers with `maxzoom: 13` and OFM path layers at `minzoom: 13`, so the same paths are not drawn twice.
- [ ] Complete POI layer lifting the OFM-only limits (peaks complete below z13, huts from z11).
- [ ] P2: `piste` (ski touring) and `ski_area`; optionally OpenSkiMap tiles instead.
- [ ] Optional: restricted areas/paths (`access` ∈ no/private/military), as in outdoor-tiles.

## Acceptance
- [ ] At z12 in the Alps: paths, huts and named peaks are visible, with the same look as the `base` style at z13/z14.
- [ ] Trail difficulty can be rendered from `sac_scale` (as a style patch, see [Phase C](./PHASE-C.md)).
- [ ] The overlay file is rebuilt automatically and the build date is visible.
