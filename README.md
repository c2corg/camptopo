# camptopo

A family of MapLibre styles for mountain use (hiking, ski touring, climbing, biking), with **no tile hosting**: OpenFreeMap tiles (OpenMapTiles schema), our fork of Liberty, Mapterhorn DEM for hillshade and 3D, contours generated in the browser. We only host style JSONs and a small sprite as static files.

The first style, **`base`**, is the general-purpose one; bike, winter and satellite styles will be derived from it. Why and how: [docs/GOALS.md](./docs/GOALS.md), [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md). Roadmap: A `base` style ([master issue #18](https://github.com/c2corg/camptopo/issues/18)), then [docs/phases/](./docs/phases): B low-zoom overlay, C activity styles, D satellite. Contributor/agent conventions: [AGENTS.md](./AGENTS.md).

## Layout
| Folder | Role |
|---|---|
| [camptopo-styles/base](./camptopo-styles/base) | Builds the `base` style (`dist/base.json`) and the `camptopo` sprite from Liberty. Output is committed |
| [camptopo-demo](./camptopo-demo) | Static MapLibre 6 demo (no bundler): relief, contours, 3D, language, popups |
| [camptopo-tools](./camptopo-tools) | CLI to inspect tiles, render a style headlessly, compare against reference maps |
| [docs](./docs) | Goals, architecture, phases, OSM data inventory, prior art |

## Quick start
```
cd camptopo-demo && npm install && npm start    # serves the repo root on :5180
# open http://localhost:5180/camptopo-demo/#13/45.88/6.89
```
Needs Node ≥ 20 and Python 3 (static server only). Details per folder: [styles](./camptopo-styles/base/README.md), [demo](./camptopo-demo/README.md), [tools](./camptopo-tools/README.md).
