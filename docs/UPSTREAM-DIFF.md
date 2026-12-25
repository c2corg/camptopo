# Differences with cartes.app's `outdoors` style

How the `base` style differs from the style it is forked from, layer by layer, and why. Two uses: choosing what to
**propose upstream**, and **staying in sync** when cartes.app changes its style.

- **Upstream**: [`upstream/cartes-outdoors.json`](../camptopo-styles/base/upstream/cartes-outdoors.json), the compiled
  `outdoors` style of cartes.app as run by the site on 2026-12-22 (171 layers). Their source is
  [cartes/web](https://codeberg.org/cartes/web) (`app/styles/base.ts`, `roadLayers.ts`, `routeLayers.ts`). This document
  compares with the snapshot, not with that source.
- **Ours**: [`build-style.mjs`](../camptopo-styles/base/build-style.mjs) at `6e861d0` (2026-12-23), 160 layers.

The script is the source of truth: when this document and the script disagree, the script is right.

## Summary

| Upstream layers | Count | In `base` |
|---|---|---|
| Taken, same rendering | 51 | Renamed only |
| Taken and patched | 25 | Colours, zooms, label text ([list](#taken-and-patched)) |
| Replaced | 51 | Redrawn by our own layers ([list](#replaced)) |
| Removed | 44 | 37 urban and cycling details, 7 layers of the cartes.app application ([list](#removed)) |

`base` = 76 taken + 84 of ours (3 of which are empty anchors).

The two styles agree on the ground, water, roads, rail and borders. They differ on what a mountain map is read for:
paths, terrain lines, summits, huts, labels and their priority.

## Differences that apply to every layer

| Topic | Upstream | `base` | Why |
|---|---|---|---|
| Layer ids | Free text (`Cliff and Ridge Line`) | Stable kebab-case (`mountain-cliff`) | Apps and future style patches refer to them |
| Sources | `openmaptiles`, `landcover`, `bathymetry` + application data | `planet`, `landcover-lowzoom`, `bathymetry`, `c2c-anchors` | Same tiles, clearer names |
| Relief and contours | Layers of the style | Added by the app at the anchors `c2c-relief`, `c2c-contours` | Swap shadows and slopes without reloading the map |
| Icons | `cartesapp-<subclass>`, loaded at runtime | Our CC0 sprite, explicit icon per layer | Clear licences; works without application code |
| Label language | `name:fr` first, set when the style is compiled | `name` (or `name:en` for non-Latin names); the app adds the language | One published style for all languages |
| Metadata | `group` on route layers | `c2c:group` on route layers, `c2c:season` on summer layers | Same idea; also selects layers for a winter style |

The fallback for non-Latin names is upstream's own heuristic. The glyphs are upstream's too, hosted by us.

## Taken and patched

| Upstream layer | `base` layer | Change |
|---|---|---|
| `Grass-Bare-Snow`, `Bare-Snow`, `Tree` | `lowzoom-grass`, `lowzoom-bare`, `lowzoom-wood` | Slightly darker or duller, less green-blue: closer to the colours used from z9 |
| `Snow`, `Glacier` | `lowzoom-snow`, `landcover-glacier` | `hsl(180, 100%, 95%)` → `hsl(194, 80%, 94%)`, a colder blue; opacity at z13 0.7 → 0.92 |
| `Grass` | `landcover-grass` | `hsl(120, 45%, 80%)` → `hsl(95, 45%, 76%)`, told apart from forest |
| `park null contour` | `park-outline` | Wide faint band instead of a thin line, not to be read as a path |
| `River` | `waterway` | Wider from z8 |
| `Tunnel`, `Tunnel hatching`, `Railway tunnel` | `road-tunnel`, `road-tunnel-hatching`, `rail-tunnel` | Fainter where one hikes above them |
| `Building` | `building` | One neutral colour (upstream uses the `colour` tag); kept after z17, as we have no 3D buildings |
| `Trees` | `landcover-trees` | From z14.5 instead of z14 |
| `Aeroway` | `aeroway` | Lines only |
| `Other border` | `boundary-local` | Opacity 0.45 |
| `Airport` | `label-airport` | International airports with an IATA code only |
| `City labels`, `Capital city labels` | `label-place-city`, `label-place-capital` | No circle icon |
| `Lake labels` | `label-lake` | From z11 instead of z12 |
| `Ferry`, `State labels`, `Country labels`, `Continent labels`, `Ocean labels`, `Ocean and sea labels` | `label-*` | Label language only |

## Replaced

| Topic | Upstream layers | `base` layers | What changes |
|---|---|---|---|
| Forest | `Wood`, `Wood symbols` | `landcover-wood`, `landcover-wood-pattern` | Same idea (colour and pattern by `leaf_type`), less saturated, a third colour for mixed or unknown; pattern from z12.5 |
| Rock | `Rock`, `Rock texture` | `landcover-rock`, `landcover-rock-pattern` | Own scree and bare rock patterns, fading in from z11.5 |
| Cliffs, ridges | `Cliff and Ridge Line`, `Cliff Symbols`, `Arete Symbols` | `mountain-cliff`, `mountain-arete`, `mountain-ridge` | One line pattern per type instead of a line plus repeated icons |
| Tracks | `Track`, `Track dasharray` | `track-casing`, `track` | Dashed double line on a light bed. **We lose** upstream's distinction by `tracktype` and `surface` |
| Paths | `Path`, `Footway`, `Bridge for path`, `Bridge for footway`, `Bridge outline for path`, `Bridge fill for path`, `Footway tunnel`, `Footway tunnel outline` | `path-casing`, `path`, `path-footway`, `path-tunnel` | See [paths](#paths). Bridges are drawn like the rest |
| Steps | `Steps` | `path-steps` | From z14 instead of z12 |
| SAC label | `Difficult Path Label` (T5, T6, from z12) | `label-path-sac` (T4 to T6, from z14) | In the colour of the path |
| Lifts | `Cablecar`, `Cablecar dash`, `Gondola` | `aerialway-casing`, `aerialway`, `aerialway-ticks`, `label-aerialway` | Black line with ticks from z11, instead of light grey dashes from z13 |
| Summits | `Peak labels` | `mountain-peak-lowzoom`, `mountain-peak` | Higher summits placed first, from z10 instead of z11; two symbols, below and above 4000 m |
| Rocks | `Stone` | `label-rock` | A dot, from z14 |
| Points of interest | `Other POI`, `Station`, `Parking`, `Car utilities` | `poi-*`, `guidepost`, `poi-hut`, `poi-bivouac` | See [points of interest](#points-of-interest) |
| Places | `Place labels`, `Town labels` | `label-place-town`, `-village`, `-hamlet`, `-locality` | One layer per class, so that huts and summits can come before villages |
| Road names | `Road labels` | `label-road-major`, `label-road-minor`, `label-track`, `label-path` | No tunnel names; later zooms; own style for paths |
| Rivers, parks | `River labels`, `Protected area labels`, `park null label` | `label-waterway`, `label-park` | Parks: national parks first, nothing after z14 (one label per tile only repeats) |
| Routes | `Hiking route*`, `MTB route*`, `Bicycle route*`, `Ski route*` | `route-hiking*`, `route-mtb*`, `route-bicycle*`, `route-ski-*` | Hidden by default in both. From z8, pistes from z10 (upstream z4). Ski: see below |

### Paths

| | Upstream | `base` |
|---|---|---|
| Line | Brown dots, no casing | Dashes on a white casing, legible on forest, rock and ice |
| Difficulty | T5–T6 red, all others brown | `sac_scale`: none, T1, T2–T3, T4, T5–T6, five colours |
| Which ways | `Path` and `Footway` alike | Trails (`path`, `bridleway`, or any way with `sac_scale`) from z12; urban footways faint, from z14 |
| Via ferrata ways | Not drawn | `path-via-ferrata`: dash-dot line coloured by `via_ferrata_scale` |

### Points of interest

Upstream has one layer for nearly all of them, `Other POI`, sorted by `rank`, with a zoom ladder made of
`icon-opacity` and `text-opacity`. `base` has one layer per type, on a whitelist, each with its own zoom, icon and place
in the stack. Reasons:

- **Priority.** Huts have a high `rank` (25 in the tiles we decoded), so they are placed late and hidden by anything
  nearby. In `base`, `poi-hut` is on top of every label.
- **Collisions.** A symbol of opacity 0 still takes its place in MapLibre's collision index. A POI that the ladder hides
  can therefore hide a visible label. `minzoom` and filters do not have this effect.

The price is that a type we have not listed is not shown, where upstream shows it as soon as it has an icon.

### Ski

Upstream draws pistes like hiking routes, in the colour of the `colour` tag. `base` uses `piste:type` and
`piste:difficulty`: pistes by difficulty, nordic, ski touring and others each with their own line, piste areas filled.

## Added, with no upstream equivalent

| `base` layer | Content | Data |
|---|---|---|
| `mountain-saddle` | Saddles and cols with elevation | `mountain`, `class=saddle` |
| `mountain-crevasse`, `mountain-gully` | Crevasses, gullies | `mountain` |
| `label-valley`, `label-cirque` | Valley and cirque names | `mountain`, `class=valley` |
| `poi-cave` | Caves | `mountain`, `class=speleo` |
| `landcover-scrub`, `landcover-glacier-outline` | Scrub and heath, glacier edge | `landcover` |
| `via-ferrata*`, `label-via-ferrata` | Via ferratas, from routes | `route`, `subclass=via_ferrata` |
| `path-via-ferrata*`, `label-path-via-ferrata` | Via ferratas, from ways | `transportation`, **new data** |
| `label-mountain-range` | Massif names from z8 | `place`, `class=mountain_range`, **new data** |
| `poi-mountain-pass`, `poi-mountain-rescue` | Passes, rescue posts | `poi`, **new data** |
| `label-glacier` | Glacier names | `poi`, `class=glacier`, **new data** |
| `c2c-relief`, `c2c-contours`, `c2c-overlays` | Empty anchors | none |

### New data, not served yet

The layers marked "new data" rely on the tile changes of `cartes/serveur#172`, as do `wilderness_hut` in `poi-hut`,
huts from z11, `poi-shelter` (`class=mountain_hut`), springs and water points in `poi-water`, and `crag` in
`poi-climbing`.

On 2026-12-23 the public tiles did **not** have this data: none of it in 20 fresh tiles (z8 to z14, Mont-Blanc, Écrins,
Sella, Val d'Isère), and the published planet file dated from 2026-12-18. Until they do:

- glacier names and shelters are shown through **temporary rules for the former schema** (`OLD_TILES_*` in the script,
  marked `TEMPORARY(#19)`): remove them once the new tiles are served;
- huts still start at z14; the other new layers are empty.

To check: `./camptopo vector --lat 45.90 --lon 6.93 --zoom 14 --layers poi` in [camptopo-tools](../camptopo-tools)
must list `class=glacier` (delete `out/cache/` first).

## Removed

- **Application data of cartes.app** (7): `Hillshade`, `contours`, `contour-text`, `bookmarks-circles`, `New POI`,
  `Feux 7d`, `Neige`.
- **Urban and cycling detail** (37): low-emission and limited-traffic zones, cycleways, cycle lanes and cycle highways
  with their bridges, one-way arrows, 3D buildings, house numbers, private road names, motorway junctions and shields,
  airport gates, heliports.

The exact list is `DROPPED` in the script. These are choices for a mountain map, not defects of the original.

## What to propose upstream

Upstream is a general map with an outdoor variant, so not everything belongs there. Their discussions:
[#1239](https://codeberg.org/cartes/web/issues/1239) (outdoor rendering) and
[#1183](https://codeberg.org/cartes/web/issues/1183) (contributing to tiles and styles). Both projects are AGPL-3.0, and
our icons and patterns are CC0, so the code can be offered as is. It has to be ported to their TypeScript.

**Small changes, useful to any outdoor map.** Best first proposals, one per pull request:

| Proposal | Change |
|---|---|
| Place higher summits first | `symbol-sort-key` of `Peak labels` = `-ele`. It has none today, and `rank` is 1 for all |
| No road tunnel names over mountains | Exclude tunnels from `Road labels`. Today "Tunnel du Mont Blanc" is written across the glacier |
| Huts before other POIs | A lower `symbol-sort-key` for huts and shelters in `Other POI`, or a layer of their own |
| Hidden POIs that hide others | Replace the opacity ladder by filters or `minzoom` |
| Visible lifts | Darker line, from z11 or z12 |

**New features to discuss**: saddles with elevation, SAC colours and a casing on paths, piste difficulty,
crevasses, valley names, caves, via ferratas. The data is already in their tiles.

**To keep here**: removals and the POI whitelist, layer ids, anchors, relief outside the style, our palette, the 4000 m
symbol.

**On the tile side** ([cartes/serveur](https://codeberg.org/cartes/serveur)):

- `#172`: huts, shelters, springs, crags, passes, rescue posts, ranges, glacier class, via ferrata ways;
- via ferrata ways are emitted from z10 where other paths are from z14: fixed locally, not submitted yet (see the
  message of commit `6e861d0`);
- still missing: a real `rank` for summits, `trail_visibility`, hut attributes, summit crosses.

When a proposal is accepted, take the upstream layer with `up(...)` and delete ours: the fork gets smaller.

## Staying in sync

### What the build detects, and what it does not

| Upstream change | Effect on `base` |
|---|---|
| Layer added, removed or renamed | **The build fails** until the script takes it or lists it in `DROPPED` |
| Change in a layer taken as is (51) | Inherited |
| Change in a property we do not patch (25 patched layers) | Inherited |
| Change in a property we patch | **Silent**: our value wins |
| Change in a layer we replace (51) | **Silent**: nothing changes in `base` |
| Change in the sources (URL, zooms, encoding) | **Silent**: the script defines its own sources |
| Change in the tile schema | **Silent**: the style is valid, but layers become empty |

The silent cases are the reason for the procedure below.

### Procedure

1. **Take a snapshot**, as a person: `robots.txt` of cartes.app asks AI agents not to visit it. Open the `outdoors` map
   in French, get the MapLibre map object and save `map.getStyle()` over `upstream/cartes-outdoors.json`, indented by one
   space. Do not switch on any route overlay.
2. **List what changed**, from `camptopo-styles/base`:

   ```sh
   git show HEAD:./upstream/cartes-outdoors.json > /tmp/old.json
   node -e '
     const [a, b] = ["/tmp/old.json", "./upstream/cartes-outdoors.json"].map((f) => JSON.parse(fs.readFileSync(f)))
     const items = (s) => new Map([
       ...Object.entries(s.sources).map(([k, v]) => ["source " + k, v]), ...s.layers.map((l) => ["layer " + l.id, l])])
     const [A, B] = [items(a), items(b)]
     for (const k of new Set([...A.keys(), ...B.keys()])) {
       if (!A.has(k)) console.log("added  ", k)
       else if (!B.has(k)) console.log("removed", k)
       else if (JSON.stringify(A.get(k)) !== JSON.stringify(B.get(k))) console.log("changed", k)
     }'
   ```

   A change of order is not listed; `base` has its own order.
3. **For each line**, find the layer in this document. Taken: look at the result. Patched or replaced: read the upstream
   change and decide whether to port it. Removed: ignore.
4. **Build and test**: `npm run build` here, then `npm test` at the root of the repository. Look at the reference views
   in `tests/screenshots/`: an empty layer is not an error, only the eye finds it.
5. **Update this document** (date, commit, counts, tables) in the same commit as the snapshot.

### Keeping the fork cheap

- Prefer `up(...)` with a small patch to a new layer: it keeps inheriting.
- Before adding a layer, ask whether upstream would want it.
- In a commit that changes the style, say whether the change is a candidate for upstream.
