# camptopo-styles/base

The camptopo **`base`** style: a fork of OpenFreeMap Liberty for mountain use, plus the `camptopo` sprite. The demo and `camptopo-tools` consume `dist/` directly; **`dist/` is committed** so consumers need neither this folder's dependencies nor `spreet`. Design and status: [Phase A](https://github.com/c2corg/camptopo/issues/18).

| Path | Role |
|---|---|
| `liberty-orig.json` | Untouched download of `https://tiles.openfreemap.org/styles/liberty` (input of the build) |
| `build-style.mjs` | **Source of truth for the fork**. Writes `dist/base.json` (125 layers) |
| `build-icons.mjs`, `icons/` | Generates the 15×15 SVG icons from Temaki/Maki (CC0); licences in `icons/LICENSES.md` |
| `dist/base.json` | Generated style. The tile source URL is injected by the app; the sprite URL is relative to this file (`sprites/camptopo`) |
| `dist/sprites/camptopo{,@2x}.{png,json}` | Generated sprite, referenced in the style as `camptopo:<icon>` |

## Build
```
npm install
npm run style      # liberty-orig.json → dist/base.json
npm run icons      # icons/*.svg → dist/sprites (needs spreet: cargo install spreet --locked)
npm run build      # both
```
Edit `build-style.mjs`, never `dist/base.json` (or edit in Maputnik and port the change back). The output is deterministic: commit it with the script change.
To refresh `liberty-orig.json`, re-download it (with a User-Agent) and diff the rebuilt `dist/base.json`.

## Editing visually
Open `dist/base.json` in Maputnik (`https://maputnik.github.io/editor?style=<url of the served json>`), then port the change back into `build-style.mjs`. To see relief while editing, use a local copy with the hillshade layer added in the `c2c-relief` slot; don't commit it.
Sprite icons: `npm run icons` runs `spreet icons dist/sprites/camptopo` and `spreet --retina icons dist/sprites/camptopo@2x`. Hosting: serve sprite and style together with CORS `*` and a long cache.

Future styles (bike, winter, satellite) get their own sibling folder under `camptopo-styles/`, generated from `base` ([Phase C](../../docs/phases/PHASE-C.md), [D](../../docs/phases/PHASE-D.md)).
