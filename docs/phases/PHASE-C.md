# Phase C — activity styles (bike, winter)

Goal: derive **bike** and **winter** styles from `base` as patches, driven by the integrator's activity filter. Mechanism and conventions: [ARCHITECTURE.md](../ARCHITECTURE.md#keeping-the-style-patchable). `base` must stay general (no activity-specific styling).

Implementation: a transform function applied at build time (output in `camptopo-styles/<name>/dist/`) or at runtime with `map.setStyle(url, { diff: true, transformStyle })`, which also carries over the app layers (DEM, contours, slopes, markers).

## Tasks (to become issues)
- [ ] **Patch mechanism**: transform API and `c2c:season`-style metadata to select layers; test with `setStyle` diffing (see the Phase A task).
- [ ] **Bike**: colour paths and tracks by `mtb_scale` (already in OFM tiles), grey out `bicycle=no`, casing for designated bike paths. More data (`mtb:scale:uphill`, `imba`, `smoothness`, `tracktype`, MTB routes) needs [Phase B](./PHASE-B.md).
- [ ] **Winter**: thin grey paths; slope classes ≥ 30° computed client-side from the DEM; ski-touring context; pistes and lifts (OpenSkiMap or the Phase B `piste` layer).
- [ ] #7 **Winter landcover**: keep forests (avalanche terrain context) but hide scree and bare rock under snow: filter `landcover` on `subclass` (`scree`, `bare_rock` are distinct in OFM tiles). Exploration: what to do with glaciers/rock in ski-touring season.
- [ ] **Slope classes from the DEM**: see the slope exploration in [Phase A](./PHASE-A.md#explorations) (shared mechanism, ≥ 30° here).
- [ ] Layer ids stay identical across modes, so the integrator can insert its layers before a known id in every style.

## Acceptance
- [ ] Switching base ↔ bike ↔ winter keeps relief, contours and integrator overlays, without reloading tiles.
- [ ] Patches are one-line overrides on the isolated path layers.
