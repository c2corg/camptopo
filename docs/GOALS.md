# Goals

camptopo is a family of MapLibre styles for mountain use (hiking, ski touring, climbing, mountain biking), built for
[Camptocamp](https://www.camptocamp.org) and reusable elsewhere. The first style is **`base`**: the general-purpose one
that the others derive from.

## Objectives

- **Worldwide mountain basemap without our own tile build.** Tiles come from [cartes.app](https://cartes.app)'s server
  (OpenStreetMap data, a modified OpenMapTiles schema with mountain and route layers). We host only static files: style,
  sprite, glyphs.
- **Mountain features first**: huts, peaks and saddles with elevation, cliffs, arêtes, crevasses, glaciers, rock and
  scree, forests by leaf type, lifts, paths and tracks with their difficulty, routes and ski pistes.
- **Relief outside the style**: hillshade, slope classes, contours and 3D come from the Mapterhorn DEM (IGN for slope
  classes), and are added by the app at fixed anchors, so they can be swapped without touching the basemap.
- **Patchable**: winter, bike and satellite styles are generated from `base` by transforms, not hand-forked
  ([ARCHITECTURE.md](./ARCHITECTURE.md#keeping-the-style-patchable)).
- **One place to switch tile servers**, so that production goes through a cache.

## Decisions

| Topic | Decision | Why |
|---|---|---|
| Tile provider | `serveur.cartes.app`, **with cartes.app's agreement**; a cache in front of it in production | Paths, `sac_scale`, cliffs, crevasses, routes and pistes are in these tiles and not in OpenMapTiles ones ([comparison](./cartes-dot-app-data-inventory.md)) |
| Base style | Fork of cartes.app's **`outdoors`** style, transformed by a script from a snapshot | Made for their schema, and the best mountain rendering we know of on it; the script keeps our changes reviewable |
| Licence | **AGPL-3.0** for the repo | Required by the derivation; we publish our changes anyway |
| Icons | Our CC0 sprite (Temaki, Maki, own drawings) | Clear licences; cartes.app's icon set mixes them |
| Relief | Mapterhorn `raster-dem` (terrarium) + `maplibre-contour` | Global, free, CORS-open; no contour tiles to host |
| Relief is not part of the style | App layers at the `c2c-relief` / `c2c-contours` anchors | Hillshade ↔ slopes ↔ both without reloading the style |
| Coverage | Whole world | Same cost |
| Demo | Static files, plain ES modules, no bundler, on GitHub Pages | KISS: readable, servable by any static server |

The previous foundation (a fork of OpenFreeMap's Liberty on OpenFreeMap tiles) was dropped in favour of this one; its
measurements are kept in [osm-data-inventory.md](./osm-data-inventory.md).

## Non-goals

- Running our own tile build or hosting, for now. It stays the way to add data the tiles lack
  ([Phase B](./phases/PHASE-B.md)) or to leave cartes.app's server.
- An SLA: the tiles come from a volunteer-run project ([risks](./ARCHITECTURE.md#risks-and-fallbacks)).
- Offline packs.

## Roadmap

Phase A is tracked as a GitHub master issue (#18). The documents for phases B–D are the source for their GitHub issues:
tasks are written to be turned into issues (then linked from the document).

| Phase | Scope | Document |
|---|---|---|
| A | `base` style, relief, popups, demo | master issue [#18](https://github.com/c2corg/camptopo/issues/18) |
| B | Data the tiles lack: huts below z14, bivouacs, springs, crags, peak ranking | [PHASE-B.md](./phases/PHASE-B.md) |
| C | Activity styles: bike, winter | [PHASE-C.md](./phases/PHASE-C.md) |
| D | Satellite style (our vectors over imagery, 2D and 3D) | [PHASE-D.md](./phases/PHASE-D.md) |

## Licences and attribution

- Code and style: [AGPL-3.0](../LICENSE), derived from cartes.app's `outdoors` style. Per-asset licences:
  [README](../README.md#licence-and-credits).
- Show **cartes.app · © OpenStreetMap contributors** (the sources' attribution) and **© Mapterhorn** (DEM source), plus
  **© IGN** with slope classes. Keep the attribution control visible; the compact form is fine on mobile.
- To confirm with cartes.app: the attribution wanted for the low-zoom land cover (`h3-landcover`) and `bathymetry` sets.
- Host sprite and glyphs next to the style with CORS `*` and a long cache.
- Do not copy unlicensed styles into this repo (see [PRIOR-ART.md](./PRIOR-ART.md)).

## Background

[cartes-dot-app-data-inventory.md](./cartes-dot-app-data-inventory.md): what the tiles contain and lack.
[PRIOR-ART.md](./PRIOR-ART.md): other styles and links. [osm-data-inventory.md](./osm-data-inventory.md) (historical):
the same study on OpenFreeMap tiles.
