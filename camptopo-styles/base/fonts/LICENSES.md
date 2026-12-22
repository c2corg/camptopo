# Glyph licences

The folders here are MapLibre glyph ranges (signed distance fields, PBF), copied from the repository of
[cartes.app](https://codeberg.org/cartes/web) (`public/fonts/glyphs`) and served by us: apps must not load fonts from
cartes.app's site. Each folder name is the font name used in the style, a Latin font with a Noto Sans fallback.

| Font | Copyright | Licence |
|---|---|---|
| Roboto (Regular, Medium, Italic, Bold) | Google, The Roboto Project Authors | [Apache-2.0](./Apache-2.0.txt) |
| Noto Sans (Regular, Italic, Bold) | The Noto Project Authors | [SIL OFL 1.1](./OFL.txt) (some older releases were Apache-2.0) |

The exact font releases the ranges were generated from are not recorded upstream. The ranges cover Latin, Greek and
Cyrillic among others, but not every script: MapLibre draws the missing ones (Devanagari, Chinese…) with the system's
fonts. The style shows `name:en` instead where there is one ([build-style.mjs](../build-style.mjs), `NAME`).
