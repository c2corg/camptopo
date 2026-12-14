# Goals

camptopo is a family of MapLibre styles for mountain use (hiking, ski touring, climbing, mountain biking), built for [Camptocamp](https://www.camptocamp.org) and reusable elsewhere. The first style is **`base`**: the general-purpose one that the others derive from.

## Objectives
- **Worldwide mountain basemap with zero tile-hosting cost.** Tiles come from the OpenFreeMap public instance (OpenStreetMap data, OpenMapTiles schema). We host only static files: style JSONs and a small sprite.
- **Mountain features first**: peaks and cols with elevation, cliffs and ridges, glaciers, rock, lifts, paths and tracks (red-brown, from low zoom), huts, shelters, water, viewpoints, climbing.
- **Relief outside the style**: hillshade, slope classes, contours and 3D come from the Mapterhorn DEM, are generated in the browser, and are added by the app at fixed anchors, so they can be swapped without touching the basemap.
- **Patchable**: winter, bike and satellite styles are generated from `base` by transforms, not hand-forked ([ARCHITECTURE.md](./ARCHITECTURE.md#keeping-the-style-patchable)).
- **Swappable provider**: the tile URL is one config value; the style stays compatible with a self-hosted copy of the OpenFreeMap planet file.

## Decisions
| Topic | Decision | Why |
|---|---|---|
| Tile provider | `https://tiles.openfreemap.org/planet` (via its TileJSON) | Free, unlimited, OMT schema: easy move to self-hosting later |
| Base style | Fork of OpenFreeMap **Liberty** (not maputnik/osm-liberty, not osm-liberty-topo) | Maintained, already wired to OFM tiles, fonts and sprite. Measured against the OMT "OSM OpenMapTiles" style: keep Liberty, borrow its icons and recipes ([PRIOR-ART.md](./PRIOR-ART.md#openmaptiles-style-vs-liberty-measured)) |
| Relief | Mapterhorn `raster-dem` (terrarium) + `maplibre-contour` | Global, free, CORS-open; no contour tiles to host |
| Relief is not part of the style | App layers at the `c2c-relief` / `c2c-contours` anchors | Hillshade ↔ slopes ↔ both without reloading the style |
| Coverage | Whole world | Same cost as Europe-only on a free instance |
| Prior art | Reuse layer recipes where they fit ([outdoor-tiles](https://github.com/dobrovolsky/outdoor-tiles) (MIT), [routenbuch-maps](https://gitlab.com/routenbuch/routenbuch-maps/-/blob/main/styles/outdoor.json) (BSD-3), OMT style); depend on none | See [PRIOR-ART.md](./PRIOR-ART.md) |
| Demo | Static files, plain ES modules, no bundler | KISS: a demo has to be readable and servable by any static server |

## Open questions
These may change the decisions above; each has an exploration issue: [#1](https://github.com/c2corg/camptopo/issues/1) (foundation), [#2](https://github.com/c2corg/camptopo/issues/2) (tiles).
- **Style foundation.** Is forking Liberty with a patch script (`build-style.mjs`, ~22 hooks into Liberty layer ids) the right machinery? Alternatives: a modular style authored by us (layer modules assembled by a build step, as the OMT style does), or starting from another outdoor style such as cartes.app's `outdoors` (AGPL-3.0, see [PRIOR-ART.md](./PRIOR-ART.md#cartesapp)). Own authoring gives more freedom (landcover, forests, POI ladder) at the price of maintenance.
- **Tiles: OFM only, or our own data too?** The richest low-zoom mountain tiles we know (cartes.app) are custom: `mountain` layer (cliffs, crevasses, valleys from z11), `route` layer, `sac_scale` on ways and paths at z11–12, tree type on forests ([comparison](./cartes-dot-app-data-inventory.md)). None of this is in OFM tiles. Adopting their open pipeline (Tilemaker + Lua, weekly planet) would close about half of the OFM gaps and leave the POI and peak-ranking side to build; costs and risks in the [gap analysis](./cartes-dot-app-data-inventory.md#gap-coverage-what-their-pipeline-would-give-us). Options: OFM + overlay ([Phase B](./phases/PHASE-B.md)), or a full own planet build (Planetiler/Tilemaker + PMTiles, higher hosting and maintenance cost).

## Non-goals
- Trail difficulty (`sac_scale`), trail visibility, via ferrata grading, ski pistes: **not in the OpenMapTiles tiles**. They need an overlay tileset ([Phase B](./phases/PHASE-B.md)).
- Self-hosting tiles or an SLA (fallback only, see [ARCHITECTURE.md](./ARCHITECTURE.md#risks-and-fallbacks)).
- Offline packs (OFM limits: ≤ 3,000 tiles and ≤ 50 MB per download, ≤ 4 parallel requests, unique User-Agent).

## Roadmap
Phase A is tracked as a GitHub master issue (#18). The documents for phases B–D are the source for their GitHub issues: tasks are written to be turned into issues (then linked from the document).

| Phase | Scope | Document |
|---|---|---|
| A | `base` style on OFM tiles only, relief, popups, demo | master issue [#18](https://github.com/c2corg/camptopo/issues/18) |
| B | Low-zoom overlay tileset (paths/huts from z11–12, trail difficulty) as static PMTiles | [PHASE-B.md](./phases/PHASE-B.md) |
| C | Activity styles: bike, winter | [PHASE-C.md](./phases/PHASE-C.md) |
| D | Satellite style (our vectors over imagery, 2D and 3D) | [PHASE-D.md](./phases/PHASE-D.md) |

## Licences and attribution
- Show **OpenFreeMap · © OpenMapTiles · Data from OpenStreetMap** (the TileJSON attribution, shown automatically) and **© Mapterhorn** (DEM source attribution). Keep the attribution control visible; the compact form is fine on mobile.
- Sprite icons are CC0 (Temaki, Maki): licences in [`camptopo-styles/base/icons/LICENSES.md`](../camptopo-styles/base/icons/LICENSES.md).
- Host the sprite next to the style JSON with CORS `*` and a long cache.
- Do not copy GPL code or unlicensed styles into this repo (see [PRIOR-ART.md](./PRIOR-ART.md)).

## Background
[osm-data-inventory.md](./osm-data-inventory.md): what OFM tiles contain and what is missing. [cartes-dot-app-data-inventory.md](./cartes-dot-app-data-inventory.md): the same for cartes.app's own tiles. [PRIOR-ART.md](./PRIOR-ART.md): other styles and links.
