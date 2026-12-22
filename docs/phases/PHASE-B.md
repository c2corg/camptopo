# Phase B — data the tiles lack

The first plan was an overlay tileset on top of OpenFreeMap for low-zoom paths, cliffs, trail difficulty, routes and
pistes. **cartes.app's tiles, which `base` now uses, already have those**: paths from z11, `sac_scale`, cliffs,
crevasses and peaks from z10, hiking/MTB/bicycle/ski routes and piste difficulty, tree types, glacier names (z14).
Details: [cartes-dot-app-data-inventory.md](../cartes-dot-app-data-inventory.md).

What is left is on the point-of-interest and ranking side:

| Missing | Effect today |
|---|---|
| Huts, shelters, water below z14 | No hut on the map until z14 |
| `tourism=wilderness_hut` (bivouacs, unwardened huts) | Only those that are named buildings show, recognised by name |
| `natural=spring`, `amenity=water_point` | No springs |
| `climbing=crag`, grades | Only generic climbing points |
| `mountain_pass`, summit crosses, `mountain_rescue` | Not shown |
| Hut attributes (`ele`, `capacity`, website…) | Popups give the name only |
| Peak `rank` / prominence | Peaks thinned by elevation only |
| `trail_visibility`, via ferrata grades | Not shown |

Two ways, not exclusive:

1. **Upstream** (preferred): these are additions to the Lua profile of
   [cartes/serveur](https://codeberg.org/cartes/serveur); propose them there.
2. **An overlay** of our own for what upstream does not want: a small PMTiles file of outdoor POIs on static hosting,
   built with Planetiler, rebuilt weekly. Feature ids and `nwr` as in their tiles, so tap handling is shared.

## Tasks (to become issues)

- [ ] Ask cartes.app about: `wilderness_hut`, huts from z11–12 (their `mz` mechanism), springs, crags, peak rank.
- [ ] If refused or too slow: decide on the overlay (hosting, scheduled build) and its `outdoor_poi` layer.
- [ ] Style: hut and bivouac layers from z11–12, springs, crags; drop the name heuristics for bivouacs and glaciers.
- [ ] Integrator option: exclude OSM features already linked to Camptocamp waypoints.

## Acceptance

- [ ] At z12 in the Alps: huts and bivouacs are visible, with the same look as at z14.
