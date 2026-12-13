# Phase D — satellite style

Goal: our mountain vector layers drawn **over satellite imagery**, in 2D and 3D (terrain), OFM-only. Better than a plain raster under Liberty (e.g. gpx.studio's `liberty-satellite.json`). Design reference: OpenGIS Outdoors (no licence: learn from it, don't copy; see [PRIOR-ART.md](../PRIOR-ART.md#other-styles-reviewed-2026-12-13)).

## Approach
- **Generated, not hand-forked**: the satellite style is `base` + a transform (same mechanism as [Phase C](./PHASE-C.md)), at build time or in `transformStyle`.
- New empty anchor **`c2c-ground`** between landcover/landuse and water (below `c2c-relief`). The app adds the imagery `raster` layer there. The **imagery source is a config value**.
- Transform steps (values are starting points):
  1. **Blend, don't replace**: keep landcover/landuse fills under the raster; `raster-opacity` 0.9 at z8 → 0.8 at z14. For a pure imagery look, set 1 and hide the fills.
  2. **Water**: fills translucent (`fill-opacity` ≈ 0.3) above the raster; waterway lines unchanged.
  3. **Relief**: hillshade stays an app layer at `c2c-relief`, above the raster, with lower exaggeration (≈ 0.2); slopes the same; 3D with `map.setTerrain` on the shared DEM.
  4. **Legibility pass** (last): contours fade, road/path/POI labels get wider halos, buildings become outline only (+ optional `fill-extrusion` from z15), urban fills translucent, rail muted. **Trails, lifts, cliffs, peaks and huts stay at full strength.**
  5. Path colour: red-brown dashes can vanish on brown rock; test a light casing (`#fff` @ 0.6) on Chamonix and Sella.

## Imagery sources (pick per licence, keep it configurable)
| Source | Resolution / coverage | Licence (confirm before launch) | Notes |
|---|---|---|---|
| EOX **Sentinel-2 cloudless** (`tiles.maps.eox.at/wmts/1.0.0/s2cloudless-<year>_3857/default/g/{z}/{y}/{x}.jpg`, verified HTTP 200) | 10 m, world; sharp to ~z13 | 2016 edition CC BY 4.0; later editions CC BY-NC-SA 4.0 (commercial licence on request) | Overzoom looks soft beyond z14 |
| Esri World Imagery (`server.arcgisonline.com/…/World_Imagery/MapServer/tile/{z}/{y}/{x}`, note `{y}/{x}`) | Sub-metre in most of Europe; z20 | Esri terms; use outside ArcGIS may need an account or key | Best detail |
| IGN France BD ORTHO (`data.geopf.fr` WMTS `ORTHOIMAGERY.ORTHOPHOTOS`) | 20 cm, France | Etalab Open Licence 2.0 | Country-only |
| swisstopo SWISSIMAGE (`wmts.geo.admin.ch`) | 10 cm, Switzerland | Free use, attribution | Country-only |

Suggested default: Sentinel-2 cloudless worldwide, with country orthophotos as optional higher-zoom sources.

## Tasks (to become issues)
- [ ] Add the `c2c-ground` anchor to `base` (or generate it in the transform).
- [ ] Transform function (steps 1–5) and a `satellite` style folder under `camptopo-styles/`.
- [ ] Imagery source config, per-source attribution, licence confirmation.
- [ ] Demo toggle for the satellite style.

## Acceptance
- [ ] Phase A reference views plus Helvellyn `#12/54.52653/-3.01724` and Matterhorn `#13/45.9763/7.6586`.
- [ ] Trails, lifts, peaks with elevation and huts read clearly over imagery at z13–15, in 2D and at 60° pitch with terrain.
- [ ] Switching base ↔ satellite keeps the app layers (`setStyle(…, { diff: true, transformStyle })`).
- [ ] Imagery attribution shown and correct for the selected source.
