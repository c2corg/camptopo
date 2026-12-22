# camptopo

MapLibre styles for mountain use (hiking, ski touring, climbing, mountain biking), built for
[Camptocamp](https://www.camptocamp.org): a fork of [cartes.app](https://cartes.app)'s `outdoors` style on cartes.app's
vector tiles, Mapterhorn elevation for hillshade and 3D, contours generated in the browser. We host only static files:
style JSON, sprite and glyphs.

**Demo: <https://c2corg.github.io/camptopo/>** (published by the Pages workflow).

The first style, **`base`**, is the general-purpose one; bike, winter and satellite styles will be derived from it. Why
and how: [docs/GOALS.md](./docs/GOALS.md), [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md). Roadmap: A `base` style
([master issue #18](https://github.com/c2corg/camptopo/issues/18)), then [docs/phases/](./docs/phases): B missing
mountain data, C activity styles, D satellite. Conventions for contributors and agents: [AGENTS.md](./AGENTS.md).

## Layout

| Folder | Role |
|---|---|
| [camptopo-styles/base](./camptopo-styles/base) | Builds the `base` style (`dist/base.json`) and the `camptopo` sprite; glyphs. Output is committed |
| [camptopo-demo](./camptopo-demo) | Static MapLibre 6 demo (no bundler): relief, contours, 3D, route overlays, language, popups, legend |
| [camptopo-tools](./camptopo-tools) | CLI to inspect tiles, render a style headlessly, compare with reference maps |
| [scripts](./scripts), [tests](./tests) | Assembly of the published site (`_site/`), local server, end-to-end checks |
| [docs](./docs) | Goals, architecture, phases, tile data inventories, prior art |

## Quick start

Node 22 or later.

```sh
npm run setup      # dependencies of the style and the demo
npm start          # http://localhost:5180/camptopo/#13/45.88/6.89
```

Details per folder: [styles](./camptopo-styles/base/README.md), [demo](./camptopo-demo/README.md) (tests included),
[tools](./camptopo-tools/README.md).

## Tiles

Tiles come directly from cartes.app's server (`serveur.cartes.app`), **with their agreement**; a production deployment
is to put a cache in front of it ([ARCHITECTURE.md](./docs/ARCHITECTURE.md#tiles)). If you reuse this work elsewhere,
ask them first.

## Licence and credits

**[AGPL-3.0](./LICENSE)** (or later). The `base` style is derived from the `outdoors` style of
[cartes.app](https://cartes.app) ([cartes/web](https://codeberg.org/cartes/web), AGPL-3.0) by its authors, and relies on
their tile pipeline ([cartes/serveur](https://codeberg.org/cartes/serveur)). Thank you.

Other parts keep their own licences:

| Part | Licence |
|---|---|
| Sprite icons (Temaki, Maki, ours) | CC0 1.0, [icons/LICENSES.md](./camptopo-styles/base/icons/LICENSES.md) |
| Glyphs (Roboto, Noto Sans) | Apache-2.0, SIL OFL 1.1, [fonts/LICENSES.md](./camptopo-styles/base/fonts/LICENSES.md) |
| MapLibre GL JS, maplibre-contour (copied into the site) | BSD-3-Clause, their licence files are published with them |

Map attribution: cartes.app, OpenStreetMap contributors, © Mapterhorn, and © IGN when slope classes are shown.
