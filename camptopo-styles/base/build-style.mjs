// Forks liberty-orig.json (OpenFreeMap Liberty) into dist/base.json, the camptopo base style (issue #18, https://github.com/c2corg/camptopo/issues/18).
// Re-run: npm run style
import fs from 'node:fs'
import path from 'node:path'
const root = import.meta.dirname
const style = JSON.parse(fs.readFileSync(path.join(root, 'liberty-orig.json'), 'utf8'))

style.name = 'camptopo base (Liberty fork)'
style.sprite = [
  { id: 'default', url: 'https://tiles.openfreemap.org/sprites/ofm_f384/ofm' },
  // relative to this style file; consumers resolve it against the style URL
  { id: 'camptopo', url: 'sprites/camptopo' },
]
delete style.sources.ne2_shaded
style.sources['c2c-anchors'] = { type: 'geojson', data: { type: 'FeatureCollection', features: [] } }
style.layers = style.layers.filter((l) => !['natural_earth', 'building-3d'].includes(l.id))

const L = () => style.layers
const idx = (id) => {
  const i = L().findIndex((l) => l.id === id)
  if (i < 0) throw new Error('unknown layer ' + id)
  return i
}
const get = (id) => L()[idx(id)]
const before = (id, ...layers) => L().splice(idx(id), 0, ...layers)
const after = (id, ...layers) => L().splice(idx(id) + 1, 0, ...layers)
const anchor = (id) => ({ id, type: 'symbol', source: 'c2c-anchors', layout: {} })
const OMT = 'openmaptiles'
const line = (a) => ['match', ['geometry-type'], ['LineString', 'MultiLineString'], true, false]
const noBT = ['match', ['get', 'brunnel'], ['bridge', 'tunnel'], false, true]
const SUMMER = { 'c2c:season': 'summer' }
const NAME = ['coalesce', ['get', 'name_en'], ['get', 'name']] // rewritten by src/language.ts

// ---- anchors (§2) ----
// landcover_sand is drawn above the water in Liberty; move it under the relief
const sand = L().splice(idx('landcover_sand'), 1)[0]
before('waterway_tunnel', sand, anchor('c2c-relief'))
before('aeroway_fill', anchor('c2c-contours'))
L().push(anchor('c2c-overlays'))

// ---- landcover ----
const ice = get('landcover_ice')
ice.paint = { 'fill-antialias': false, 'fill-color': '#dcecf5', 'fill-opacity': 0.9 }
after('landcover_ice',
  {
    id: 'landcover_rock', type: 'fill', source: OMT, 'source-layer': 'landcover', minzoom: 9,
    filter: ['==', ['get', 'class'], 'rock'],
    paint: { 'fill-color': '#e6e2da', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 9, 0.4, 12, 0.65], 'fill-antialias': false },
  },
  {
    id: 'landcover_ice_outline', type: 'line', source: OMT, 'source-layer': 'landcover', minzoom: 11,
    filter: ['==', ['get', 'class'], 'ice'],
    paint: { 'line-color': '#8fc0dc', 'line-width': ['interpolate', ['linear'], ['zoom'], 11, 0.5, 15, 1.2], 'line-opacity': 0.9 },
  })

// ---- cliffs / ridges (data from z13) ----
before('building',
  {
    id: 'mountain_ridge_cliff', type: 'line', source: OMT, 'source-layer': 'mountain_peak', minzoom: 13,
    filter: ['all', line(), ['match', ['get', 'class'], ['cliff', 'ridge', 'arete'], true, false]],
    layout: { 'line-join': 'round', 'line-cap': 'butt' },
    paint: {
      'line-color': ['match', ['get', 'class'], 'cliff', '#7a6a5a', '#5a4a3a'],
      'line-width': ['interpolate', ['linear'], ['zoom'], 13, ['match', ['get', 'class'], 'cliff', 1, 0.6], 17, ['match', ['get', 'class'], 'cliff', 2.5, 1.2]],
      'line-dasharray': ['match', ['get', 'class'], 'cliff', ['literal', [3, 1]], ['literal', [1, 0]]],
      'line-opacity': 0.9,
    },
  })

// ---- paths (§4.2 #6, §4.7) ----
const PATH_RED = '#b0533c'
const pathWidth = ['interpolate', ['exponential', 1.2], ['zoom'], 13, 0.6, 16, 1.5, 20, 6]
const isPathClass = ['match', ['get', 'class'], ['path', 'pedestrian'], true, false]
const paved = ['any', ['==', ['get', 'class'], 'pedestrian'], ['==', ['get', 'surface'], 'paved']]
const isSteps = ['==', ['get', 'subclass'], 'steps']
const pavedPath = get('road_path_pedestrian')
pavedPath.minzoom = 13
pavedPath.filter = ['all', line(), noBT, isPathClass, ['!', isSteps], paved]
pavedPath.paint = { 'line-color': '#9a8f86', 'line-dasharray': [1, 0.7], 'line-width': pathWidth }
pavedPath.metadata = SUMMER
after('road_path_pedestrian',
  {
    id: 'road_path_pedestrian_trail', type: 'line', source: OMT, 'source-layer': 'transportation', minzoom: 13, metadata: SUMMER,
    filter: ['all', line(), noBT, ['==', ['get', 'class'], 'path'], ['!', isSteps], ['!', paved]],
    layout: { 'line-join': 'round' },
    paint: { 'line-color': PATH_RED, 'line-dasharray': [2, 1.2], 'line-width': pathWidth },
  },
  {
    id: 'road_path_steps', type: 'line', source: OMT, 'source-layer': 'transportation', minzoom: 14, metadata: SUMMER,
    filter: ['all', line(), noBT, isPathClass, isSteps],
    layout: { 'line-join': 'round' },
    paint: { 'line-color': PATH_RED, 'line-dasharray': [0.3, 0.3], 'line-width': ['interpolate', ['exponential', 1.2], ['zoom'], 14, 1.5, 20, 8] },
  })
for (const id of ['tunnel_path_pedestrian', 'bridge_path_pedestrian']) {
  const l = get(id)
  l.minzoom = 13
  l.metadata = SUMMER
  l.paint['line-color'] = PATH_RED
  l.paint['line-width'] = pathWidth
}
get('bridge_path_pedestrian_casing').minzoom = 13
get('bridge_path_pedestrian_casing').metadata = SUMMER

// ---- tracks (§4.2 #7): service stays as in Liberty, tracks get their own layer ----
const svcOnly = ['==', ['get', 'class'], 'service']
get('road_service_track').filter = ['all', noBT, svcOnly]
get('road_service_track_casing').filter = ['all', noBT, svcOnly]
get('road_service_track').metadata = SUMMER
after('road_service_track',
  {
    id: 'road_track', type: 'line', source: OMT, 'source-layer': 'transportation', minzoom: 12, metadata: SUMMER,
    filter: ['all', line(), noBT, ['==', ['get', 'class'], 'track']],
    layout: { 'line-join': 'round' },
    paint: {
      'line-color': '#8a5a2b', 'line-dasharray': [5, 1.5],
      'line-width': ['interpolate', ['exponential', 1.2], ['zoom'], 12, 0.7, 16, 2, 20, 6],
    },
  })

// ---- aerialways (§4.2 #8, #9) ----
after('road_transit_rail_hatching',
  {
    id: 'aerialway', type: 'line', source: OMT, 'source-layer': 'transportation', minzoom: 12,
    filter: ['all', line(), ['==', ['get', 'class'], 'aerialway']],
    paint: { 'line-color': '#222', 'line-width': ['interpolate', ['linear'], ['zoom'], 12, 0.8, 16, 1.4] },
  },
  {
    id: 'aerialway_ticks', type: 'symbol', source: OMT, 'source-layer': 'transportation', minzoom: 13,
    filter: ['all', line(), ['==', ['get', 'class'], 'aerialway']],
    layout: { 'symbol-placement': 'line', 'symbol-spacing': 30, 'icon-image': 'dot_9', 'icon-size': 0.6, 'icon-allow-overlap': true },
    paint: { 'icon-opacity': 0.9 },
  })
const font = (f) => [f]
const mk = (o) => { const { paint, ...rest } = o; return { type: 'symbol', source: OMT, ...rest, paint: { 'text-halo-blur': 0.5, 'text-halo-color': '#fff', 'text-halo-width': 1.2, ...paint } } }
after('highway-name-major', mk({
  id: 'aerialway_label', 'source-layer': 'transportation_name', minzoom: 12,
  filter: ['==', ['get', 'class'], 'aerialway'],
  layout: { 'symbol-placement': 'line', 'text-field': NAME, 'text-font': font('Noto Sans Italic'), 'text-size': 11, 'text-letter-spacing': 0.05 },
  paint: { 'text-color': '#333' },
}))
get('highway-name-path').minzoom = 14

// ---- peaks / saddles / outdoor POIs (huts, shelters, water, viewpoints, climbing): above place labels so they win collisions ----
const RANK = ['to-number', ['get', 'rank'], 99]
const hover = (a, b) => ['case', ['boolean', ['feature-state', 'hover'], false], a, b]
const peakText = ['format', NAME, {}, ['case', ['has', 'ele'], ['concat', '\n', ['to-string', ['get', 'ele']], ' m'], ''], { 'font-scale': 0.85 }]
const peakLayout = (icon) => ({
  'icon-image': icon, 'icon-size': 1, 'text-field': peakText, 'text-font': font('Noto Sans Regular'),
  'text-size': ['interpolate', ['linear'], ['zoom'], 9, 10, 14, 12], 'text-anchor': 'top', 'text-offset': [0, 0.3], 'text-max-width': 8,
  'symbol-sort-key': RANK,
})
const peakPaint = { 'text-color': hover('#d45500', '#4a3a2a'), 'icon-opacity': hover(1, 0.9) }
const isPeak = ['match', ['get', 'class'], ['peak', 'volcano'], true, false]
const iconByClass = ['match', ['get', 'class'], 'volcano', 'volcano', 'mountain']
const outdoorSubclasses = ['alpine_hut', 'wilderness_hut', 'shelter', 'camp_site', 'campsite', 'drinking_water', 'spring', 'viewpoint', 'climbing', 'climbing_adventure']
const notOutdoor = ['match', ['get', 'subclass'], outdoorSubclasses, false, true]
after('label_town',
  mk({
    id: 'mountain_peak_label_major', 'source-layer': 'mountain_peak', minzoom: 9, maxzoom: 12,
    filter: ['all', isPeak, ['<=', RANK, 2]],
    layout: peakLayout(iconByClass), paint: peakPaint,
  }),
  mk({
    id: 'mountain_peak_label', 'source-layer': 'mountain_peak', minzoom: 12,
    filter: isPeak, layout: peakLayout(iconByClass), paint: peakPaint,
  }),
  mk({
    id: 'mountain_saddle_label', 'source-layer': 'mountain_peak', minzoom: 12,
    filter: ['==', ['get', 'class'], 'saddle'],
    layout: { ...peakLayout('camptopo:saddle'), 'text-size': 11 }, paint: { ...peakPaint, 'text-color': hover('#d45500', '#6b4f2a') },
  }),
  mk({
    id: 'poi_outdoor', 'source-layer': 'poi', minzoom: 14,
    filter: ['all', ['match', ['geometry-type'], ['MultiPoint', 'Point'], true, false], ['match', ['get', 'subclass'], outdoorSubclasses, true, false]],
    layout: {
      'icon-image': ['match', ['get', 'subclass'],
        'alpine_hut', 'camptopo:alpine_hut', 'wilderness_hut', 'camptopo:wilderness_hut', 'shelter', 'camptopo:shelter',
        ['camp_site', 'campsite'], 'campsite', 'drinking_water', 'camptopo:water_point', 'spring', 'camptopo:spring',
        'viewpoint', 'camptopo:viewpoint', ['climbing', 'climbing_adventure'], 'camptopo:climbing', 'dot_9'],
      'icon-size': 1.1,
      'text-field': NAME, 'text-font': font('Noto Sans Regular'), 'text-size': 11.5, 'text-anchor': 'top', 'text-offset': [0, 0.8], 'text-max-width': 8,
      'text-optional': true,
      'symbol-sort-key': ['match', ['get', 'subclass'], ['alpine_hut', 'wilderness_hut'], 0, ['shelter', 'camp_site', 'campsite'], 1, 2],
    },
    paint: { 'text-color': hover('#d45500', '#7a2e1c'), 'icon-opacity': hover(1, 0.95) },
  }))
for (const id of ['poi_r1', 'poi_r7', 'poi_r20']) {
  const l = get(id)
  l.filter = ['all', l.filter, notOutdoor]
}

// ---- place labels: less prominent from z11 (§4.2 #13) ----
get('label_other').layout['text-size'] = ['interpolate', ['linear'], ['zoom'], 8, 9, 12, 9]
get('label_other').paint['text-color'] = '#555'
get('label_village').layout['text-size'] = ['interpolate', ['exponential', 1.2], ['zoom'], 7, 10, 11, 11, 14, 11]
get('label_village').paint['text-color'] = '#333'
get('label_town').layout['text-size'] = ['interpolate', ['exponential', 1.2], ['zoom'], 7, 12, 11, 13, 14, 13]

fs.mkdirSync(path.join(root, 'dist'), { recursive: true })
fs.writeFileSync(path.join(root, 'dist/base.json'), JSON.stringify(style, null, 1))
console.log('layers:', style.layers.length)
