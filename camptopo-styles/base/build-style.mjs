// Builds dist/base.json, the camptopo `base` style, from a snapshot of cartes.app's `outdoors` style
// (upstream/cartes-outdoors.json: the compiled style, cartes.app, AGPL-3.0). Source of truth: never edit dist/base.json.
// The layer stack below reads bottom to top: `up(...)` takes a layer from the snapshot (and patches it), `own(...)` adds
// one of ours. Every snapshot layer must be taken or listed in DROPPED, so that refreshing the snapshot cannot silently
// lose a layer. Data: cartes.app tiles (a modified OpenMapTiles schema), see ../../docs/cartes-dot-app-data-inventory.md.
// Re-run: npm run style && npm run validate
import fs from 'node:fs'
import path from 'node:path'

const root = import.meta.dirname
const upstream = JSON.parse(fs.readFileSync(path.join(root, 'upstream/cartes-outdoors.json'), 'utf8'))

/** Tile server of cartes.app (used with their agreement). Apps override the `planet` source to point at a cache. */
const TILES = 'https://serveur.cartes.app/zxy'
const ATTRIBUTION =
  '<a href="https://cartes.app/verso" target="_blank">Cartes.app</a> | ' +
  '<a href="https://www.openstreetmap.org/copyright" target="_blank">© OpenStreetMap contributors</a>'

// ---------------------------------------------------------------- palette ----
const C = {
  needle: 'hsl(135, 55%, 27%)',
  broadleaf: 'hsl(112, 55%, 40%)',
  mixedWood: 'hsl(125, 55%, 34%)',
  grass: 'hsl(95, 45%, 76%)',
  rock: 'hsl(34, 14%, 85%)',
  glacier: 'hsl(194, 80%, 94%)',
  glacierEdge: 'hsl(204, 55%, 62%)',
  water: 'hsl(213, 72%, 68%)',
  contourInk: '#4f4038',
  peak: '#3d2a1d',
  saddle: '#5a3f2b',
  hut: '#8e1d12',
  poi: '#4a3f36',
  halo: '#ffffff',
  // via ferrata default (no via_ferrata_scale): a distinctive pink/salmon, as on Tracestrack Topo
  viaFerrata: '#d6336c',
  // SAC hiking scale, a convention of its own (close to Swiss signage: yellow, red, blue)
  pathUnknown: '#6a3a26',
  sacT1: '#a86400',
  sacT23: '#c5251c',
  sacT4: '#1b5fc4',
  sacT56: '#76278f',
}
/** One expression per path layer: winter or bike patches override this single value. */
const SAC_COLOUR = [
  'match', ['get', 'sac_scale'],
  'T1', C.sacT1,
  ['T2', 'T3'], C.sacT23,
  'T4', C.sacT4,
  ['T5', 'T6'], C.sacT56,
  C.pathUnknown,
]
/** Hüsler via ferrata scale (K1 easiest to K6 hardest; via_ferrata_scale holds the plain digit); defaults to the
 * dash-dot pink/salmon pattern's colour (`C.viaFerrata`) when the way carries no grading. */
const VIA_FERRATA_COLOUR = [
  'match', ['get', 'via_ferrata_scale'],
  '1', '#2e7d32',
  '2', '#9e9d24',
  '3', '#f57f17',
  '4', '#e64a19',
  ['5', '6'], '#6a1b9a',
  C.viaFerrata,
]

// ---------------------------------------------------------------- helpers ----
const get = (k) => ['get', k]
const zoom = (...stops) => ['interpolate', ['linear'], ['zoom'], ...stops]
const oneOf = (key, ...values) => ['match', get(key), values, true, false]
const is = (key, value) => ['==', get(key), value]
const all = (...e) => ['all', ...e]
const any = (...e) => ['any', ...e]
const not = (e) => ['!', e]
const has = (k) => ['has', k]
const isLine = ['match', ['geometry-type'], ['LineString', 'MultiLineString'], true, false]
const isPolygon = ['match', ['geometry-type'], ['Polygon', 'MultiPolygon'], true, false]
const isPoint = ['match', ['geometry-type'], ['Point', 'MultiPoint'], true, false]
const notTunnel = ['!=', get('brunnel'), 'tunnel']
const summer = { 'c2c:season': 'summer' }

// Local name, or name:en for names written in another script than Latin (heuristic of cartes.app): readable by all, and
// our glyphs have no such ranges.
// The app prefixes it with name:<language> (see camptopo-demo/language.js).
const hasLatin = any(...[...'eainrstuohdl'].map((c) => ['in', c, get('name')]))
const NAME = ['case', any(not(has('name:en')), hasLatin), get('name'), get('name:en')]
const named = ['!=', ['coalesce', get('name'), ''], '']

const FONT = {
  regular: ['RobotoRegular-NotoSansRegular'],
  medium: ['RobotoMediumRegular-NotoSansRegular'],
  italic: ['RobotoItalic-NotoSansItalic'],
  bold: ['RobotoBold-NotoSansBold'],
}
const halo = (colour, width = 1.3) => ({ 'text-color': colour, 'text-halo-color': C.halo, 'text-halo-width': width, 'text-halo-blur': 0.4 })

/** A layer of ours, on the `planet` source unless stated. */
const own = (id, type, sourceLayer, props) => ({
  id, type, ...(sourceLayer ? { source: props.source ?? 'planet', 'source-layer': sourceLayer } : {}), ...props,
})
const symbol = (id, sourceLayer, { layout = {}, paint = {}, ...rest }) =>
  own(id, 'symbol', sourceLayer, { ...rest, layout: { 'text-font': FONT.regular, ...layout }, paint })
const anchor = (id) => ({ id, type: 'symbol', source: 'c2c-anchors', layout: {} })

const used = new Set()
const SOURCE_RENAME = { openmaptiles: 'planet', landcover: 'landcover-lowzoom' }
/** A layer of the upstream snapshot under its camptopo id. `patch` merges layout/paint, replaces the other keys. */
function up(upstreamId, id, patch = {}) {
  const src = upstream.layers.find((l) => l.id === upstreamId)
  if (!src) throw new Error(`unknown upstream layer "${upstreamId}"`)
  used.add(upstreamId)
  const l = structuredClone(src)
  l.id = id
  if (l.source) l.source = SOURCE_RENAME[l.source] ?? l.source
  delete l.metadata
  const { layout, paint, ...rest } = patch
  Object.assign(l, rest)
  if (l.layout || layout) l.layout = { ...l.layout, ...layout }
  if (l.layout) {
    delete l.layout.visibility
    if (l.layout['text-field'] && JSON.stringify(l.layout['text-field']).includes('name:fr')) l.layout['text-field'] = NAME
  }
  if (paint) l.paint = { ...l.paint, ...paint }
  return l
}

// Upstream layers we do not ship, by reason
const DROPPED = [
  // application data of cartes.app (their relief and contours are app layers here, at the anchors)
  'Hillshade', 'contours', 'contour-text', 'bookmarks-circles', 'New POI', 'Feux 7d', 'Neige',
  // urban, car and cycling detail that clutters a mountain map
  'boundary low_emission_zone polygon', 'boundary low_emission_zone contour', 'boundary low_emission_zone label',
  'boundary limited_traffic_zone polygon', 'boundary limited_traffic_zone contour', 'boundary limited_traffic_zone label',
  'Cycleway outline', 'Cycle highways outline (for cycling style, 1st try)', 'Cycle highways (for cycling style) 1st try',
  'Cycleway', 'Cycling track right on minor roads', 'Cycling track left on minor roads', 'Cycling track right on major roads',
  'Cycling track left on major roads', 'Cycling lane right on minor roads', 'Cycling lane left on minor roads',
  'Cycling lane right on major roads', 'Cycling lane left on major roads', 'Cycle highways outline old version',
  'Cycle highways old version', 'Cycle highways icons', 'Bridge outline for Cycleway', 'Bridge for Cycleway',
  'Bridge for Cycling lane right on minor roads', 'Bridge for Cycling lane left on minor roads',
  'Bridge for Cycling lane right on major roads', 'Bridge for Cycling lane left on major roads',
  'Oneway', 'Oneway for cycleway', 'Building 3D', 'Housenumber', 'Private road labels', 'Highway junction',
  'Highway shield', 'Highway shield (US)', 'Airport gate', 'Heliport',
  // replaced by our own layers below
  'Wood', 'Wood symbols', 'Rock', 'Rock texture', 'Cliff and Ridge Line', 'Cliff Symbols', 'Arete Symbols', 'Stone',
  'Footway tunnel outline', 'Footway tunnel', 'Footway', 'Path', 'Difficult Path Label', 'Steps', 'Track', 'Track dasharray',
  'Bridge outline for path', 'Bridge fill for path', 'Bridge for footway', 'Bridge for path', 'Cablecar', 'Cablecar dash',
  'Gondola', 'River labels', 'Road labels', 'Protected area labels', 'park null label', 'Peak labels',
  'Parking', 'Car utilities', 'Other POI', 'Station', 'Place labels', 'Town labels',
  'Hiking route outline', 'Hiking route', 'Hiking route dasharray', 'Bicycle route outline', 'Bicycle route',
  'Bicycle route dasharray', 'MTB route outline', 'MTB route', 'MTB route dasharray', 'Ski route surface',
  'Ski route outline', 'Ski route', 'Ski route dasharray', 'Hiking route labels', 'Bicycle route labels',
  'MTB route labels', 'Ski route labels',
]

// -------------------------------------------------------- route overlays ----
// Hidden by default; an app toggles a group with metadata['c2c:group'].
const overlay = (group) => ({ layout: { visibility: 'none' }, metadata: { 'c2c:group': group } })
const namedColour = (key, fallback) => [
  'match', get(key),
  'red', '#d6332a', 'green', '#2b8a3e', 'blue', '#1c64c9', 'yellow', '#e3b200', 'orange', '#e8710a', 'white', '#8a8a8a',
  'black', '#222222', 'purple', '#7b2d8e', 'brown', '#7c4a21',
  ['to-color', get(key), fallback],
]
const routeOffset = zoom(12, ['*', 1.5, ['-', ['coalesce', get('index'), 1], 1]], 16, ['*', 4, ['-', ['coalesce', get('index'), 1], 1]])
const routeLabel = (id, group, filter, colour, field) => symbol(id, 'route', {
  minzoom: 13, ...overlay(group), filter,
  layout: {
    ...overlay(group).layout, 'symbol-placement': 'line', 'symbol-spacing': 350, 'text-field': field, 'text-font': FONT.medium,
    'text-size': zoom(13, 10, 17, 13), 'text-offset': [0, -0.9], 'text-max-angle': 30,
  },
  paint: halo(colour, 1.6),
})
function routeGroup(group, routeClass, fallback, dash) {
  const filter = all(isLine, is('class', routeClass))
  return [
    own(`route-${group}-casing`, 'line', 'route', {
      minzoom: 8, ...overlay(group), filter,
      layout: { ...overlay(group).layout, 'line-join': 'round', 'line-cap': 'round' },
      paint: { 'line-color': '#fff', 'line-opacity': 0.85, 'line-width': zoom(8, 2.4, 12, 4, 16, 7), 'line-offset': routeOffset },
    }),
    own(`route-${group}`, 'line', 'route', {
      minzoom: 8, ...overlay(group), filter,
      layout: { ...overlay(group).layout, 'line-join': 'round', 'line-sort-key': ['-', 0, ['coalesce', get('index'), 1]] },
      paint: {
        'line-color': namedColour('colour', fallback),
        'line-width': zoom(8, 1.2, 12, 2, 16, 3.5),
        'line-offset': routeOffset,
        ...(dash ? { 'line-dasharray': dash } : {}),
      },
    }),
  ]
}
const difficulty = [
  'match', get('piste:difficulty'),
  'novice', '#2b8a3e', 'easy', '#1c64c9', 'intermediate', '#d6332a', ['advanced', 'expert'], '#151515',
  'freeride', '#e8710a', 'extreme', '#151515',
  '#6c757d',
]
const skiLines = all(isLine, is('class', 'ski'))
const pisteType = (...t) => all(skiLines, oneOf('piste:type', ...t))
const skiLine = (id, filter, paint, minzoom = 10) => own(id, 'line', 'route', {
  minzoom, ...overlay('ski'), filter, layout: { ...overlay('ski').layout, 'line-join': 'round' }, paint,
})
const skiOverlay = [
  own('route-ski-area', 'fill', 'route', {
    minzoom: 11, ...overlay('ski'), filter: all(isPolygon, is('class', 'ski')),
    paint: { 'fill-color': difficulty, 'fill-opacity': 0.18 },
  }),
  skiLine('route-ski-casing', skiLines, { 'line-color': '#fff', 'line-opacity': 0.85, 'line-width': zoom(10, 2.5, 13, 4.5, 16, 8) }),
  skiLine('route-ski-piste', pisteType('downhill', 'connection'),
    { 'line-color': difficulty, 'line-width': zoom(10, 1.2, 13, 2.4, 16, 4) }),
  skiLine('route-ski-nordic', pisteType('nordic'),
    { 'line-color': '#0b7285', 'line-width': zoom(10, 1, 16, 3), 'line-dasharray': [4, 1.5] }),
  skiLine('route-ski-other', pisteType('sled', 'hike', 'snow_park', 'sleigh'),
    { 'line-color': '#5c6770', 'line-width': zoom(10, 0.8, 16, 2), 'line-dasharray': [1, 1.5] }),
  skiLine('route-ski-touring', pisteType('skitour'),
    { 'line-color': '#c2255c', 'line-width': zoom(10, 1.4, 13, 2.4, 16, 4), 'line-dasharray': [2.5, 1.2] }, 8),
]
const skiLabel = routeLabel('route-ski-label', 'ski', all(skiLines, named),
  ['match', get('piste:type'), 'skitour', '#a61e4d', 'nordic', '#0b7285', '#222'], NAME)

// ------------------------------------------------------------------ paths ----
const NO_ACCESS = any(
  is('access', 'private'),
  all(is('access', 'no'), not(oneOf('foot', 'yes', 'designated'))),
)
const access = ['case', NO_ACCESS, 0.35, 1]
const trail = all(isLine, is('class', 'path'), not(is('subclass', 'steps')), any(oneOf('subclass', 'path', 'bridleway'), has('sac_scale')))
const footway = all(isLine, is('class', 'path'), not(has('sac_scale')), oneOf('subclass', 'footway', 'pedestrian', 'cycleway', 'platform'))
const trailWidth = zoom(12, 1.1, 13, 1.5, 14, 1.9, 16, 2.7, 20, 5)

const roadTunnelName = any(['<', ['coalesce', get('layer'), 0], 0], ...['Tunnel', 'Traforo', 'Galleria'].map((s) => ['in', s, ['coalesce', get('name'), '']]))
const roadLabel = (id, minzoom, classes, size) => symbol(id, 'transportation_name', {
  minzoom,
  filter: all(oneOf('class', ...classes), not(roadTunnelName)),
  layout: {
    'symbol-placement': 'line',
    'text-field': ['case', has('ref'), ['concat', NAME, ' ', get('ref')], NAME],
    'text-size': zoom(minzoom, size, 18, size + 3), 'symbol-spacing': 350,
  },
  paint: halo('#3b3733', 1.2),
})

// ----------------------------------------------------------------- points ----
const poi = (id, minzoom, filter, { icon, colour = C.poi, sort, size = 11, nameFrom = minzoom, layout = {}, paint = {} }) =>
  symbol(id, 'poi', {
    minzoom, filter,
    layout: {
      'icon-image': icon,
      'text-field': nameFrom > minzoom ? ['step', ['zoom'], '', nameFrom, NAME] : NAME,
      'text-size': size, 'text-anchor': 'top', 'text-offset': [0, 0.8], 'text-max-width': 8, 'text-optional': true,
      ...(sort !== undefined ? { 'symbol-sort-key': sort } : {}),
      ...layout,
    },
    paint: { ...halo(colour), ...paint },
  })

const eleNumber = ['to-number', ['coalesce', get('ele'), 0]]
const nameAndEle = ['format',
  NAME, {},
  ['case', all(has('ele'), named), '\n', ''], {},
  ['case', has('ele'), ['concat', ['to-string', get('ele')], ' m'], ''], { 'font-scale': 0.88, 'text-font': ['literal', FONT.regular] },
]
const peakFilter = all(is('class', 'peak'), any(named, has('ele')))
const peakIcon = ['case', is('subclass', 'volcano'), 'volcano', ['step', eleNumber, 'peak', 4000, 'peak-major']]
const peak = (id, extra) => symbol(id, 'mountain', {
  filter: peakFilter,
  ...extra,
  layout: {
    // the triangle sits on the summit, the label hangs below it
    // unnamed summits only from z14
    'icon-image': ['step', ['zoom'], ['case', named, peakIcon, ''], 14, peakIcon],
    'text-field': ['step', ['zoom'], ['case', named, nameAndEle, ''], 14, nameAndEle], 'text-font': FONT.medium,
    'text-max-width': 8, 'text-line-height': 1.1,
    // `rank` is 1 for every feature: the higher summit is placed first
    'symbol-sort-key': ['-', 0, eleNumber],
    ...extra.layout,
  },
  paint: halo(C.peak, 1.5),
})

const notNamedBuilding = (...prefixes) => any(...prefixes.map((p) => ['==', ['slice', ['coalesce', get('name'), ''], 0, p.length], p]))
// tourism=wilderness_hut is now mapped (class=mountain_hut, see poi-hut); this only catches huts/bivouacs still
// untagged, drawn as a named building with no class at all: recognise the unambiguous ones by their name.
const bivouacByName = all(not(has('class')), notNamedBuilding('Bivouac', 'Bivacco', 'Biwak', 'Refuge', 'Rifugio', 'Abri '))

// TEMPORARY(#19): the public tiles do not have the cartes/serveur#172 schema yet. These two rules accept the former one.
// REMOVE both constants and their uses once the new tiles are served (and any cache in front of them renewed).
const OLD_TILES_glacierName = all(not(has('class')), ['==', get('rank'), 6],
  any(...['Glacier', 'glacier', 'Gletscher', 'gletscher', 'Ghiacciaio', 'Vedretta', 'Glaciar', 'Ferner', 'Vadret', 'Mer de Glace']
    .map((w) => ['in', w, ['coalesce', get('name'), '']])))
// (today's shelters are class=amenity, mountain and bus shelters alike)
const OLD_TILES_shelter = is('class', 'amenity')

const placeLabel = (id, minzoom, filter, size, extra = {}) => symbol(id, 'place', {
  minzoom, ...(extra.maxzoom ? { maxzoom: extra.maxzoom } : {}), filter,
  layout: {
    'text-field': NAME, 'text-size': size, 'text-max-width': 8, 'symbol-sort-key': ['to-number', ['coalesce', get('rank'), 99]],
    ...extra.layout,
  },
  paint: halo(extra.colour ?? '#1d1d1d', extra.haloWidth ?? 1.4),
})

// ------------------------------------------------------------ the stack ----
const layers = [
  // ---- ground
  up('Background', 'background'),
  up('Grass-Bare-Snow', 'lowzoom-grass', { paint: { 'fill-color': 'hsl(110, 32%, 79%)' } }),
  up('Bare-Snow', 'lowzoom-bare', { paint: { 'fill-color': 'hsl(38, 28%, 86%)' } }),
  up('Snow', 'lowzoom-snow', { paint: { 'fill-color': C.glacier } }),
  up('Crops', 'lowzoom-crops'),
  up('Tree', 'lowzoom-wood', { paint: { 'fill-color': 'hsl(125, 34%, 66%)' } }),
  up('Residential', 'landuse-residential'),
  up('Industrial', 'landuse-industrial'),
  up('Retail', 'landuse-retail'),
  up('School', 'landuse-school'),
  up('Hospital', 'landuse-hospital'),
  up('Airport zone', 'landuse-airport'),
  up('Farmland', 'landcover-farmland'),
  up('Grass', 'landcover-grass', { paint: { 'fill-color': C.grass, 'fill-opacity': 0.55 } }),
  own('landcover-scrub', 'fill', 'landcover', {
    minzoom: 11, filter: oneOf('subclass', 'scrub', 'heath'),
    paint: { 'fill-color': 'hsl(88, 35%, 62%)', 'fill-opacity': 0.35, 'fill-antialias': false },
  }),
  own('landcover-wood', 'fill', 'landcover', {
    minzoom: 9, filter: all(is('class', 'wood'), not(oneOf('subclass', 'tree', 'tree_row'))),
    paint: {
      'fill-color': ['match', get('leaf_type'), ['needleleaved', 'coniferous'], C.needle, 'broadleaved', C.broadleaf, C.mixedWood],
      'fill-opacity': zoom(9, 0.34, 13, 0.4), 'fill-antialias': false,
    },
  }),
  own('landcover-wood-pattern', 'fill', 'landcover', {
    minzoom: 12.5, filter: all(is('class', 'wood'), not(oneOf('subclass', 'tree', 'tree_row')), has('leaf_type')),
    paint: {
      'fill-pattern': ['match', get('leaf_type'),
        ['needleleaved', 'coniferous'], 'pattern-needleleaved', 'broadleaved', 'pattern-broadleaved', 'pattern-mixed'],
      'fill-opacity': zoom(12.5, 0, 13.5, 0.34),
    },
  }),
  up('Wetland (medium scale)', 'landcover-wetland'),
  up('Beach', 'landcover-beach'),
  up('Sand', 'landcover-sand'),
  own('landcover-rock', 'fill', 'landcover', {
    minzoom: 9, filter: is('class', 'rock'), metadata: summer,
    paint: { 'fill-color': C.rock, 'fill-opacity': 0.9, 'fill-antialias': false },
  }),
  own('landcover-rock-pattern', 'fill', 'landcover', {
    minzoom: 11.5, filter: is('class', 'rock'), metadata: summer,
    paint: {
      'fill-pattern': ['match', get('subclass'), 'bare_rock', 'pattern-bare-rock', 'pattern-scree'],
      'fill-opacity': zoom(11.5, 0, 12.5, 0.4, 16, 0.5),
    },
  }),
  up('Glacier', 'landcover-glacier', {
    paint: { 'fill-color': C.glacier, 'fill-opacity': zoom(9, 1, 13, 0.92) },
  }),
  own('landcover-glacier-outline', 'line', 'landcover', {
    minzoom: 10.5, filter: is('class', 'ice'),
    paint: { 'line-color': C.glacierEdge, 'line-width': zoom(10.5, 0.4, 14, 1.1), 'line-opacity': 0.8 },
  }),
  up('park null polygon', 'park-fill'),
  // a wide faint band, so that a protected area boundary is not read as a path
  up('park null contour', 'park-outline', { paint: { 'line-color': '#3f8f3a', 'line-opacity': 0.22, 'line-width': zoom(8, 1.5, 12, 4, 16, 9) } }),
  up('Water ocean', 'water-ocean'),
  up('water-depth', 'water-depth'),
  up('Cemetery', 'landuse-cemetery'),
  up('Stadium', 'landuse-pitch'),
  up('Trees', 'landcover-trees', { minzoom: 14.5 }),
  up('Tree rows', 'landcover-tree-rows'),
  anchor('c2c-relief'),

  // ---- water
  up('Water lake', 'water-lake'),
  up('Water intermittent', 'water-intermittent'),
  up('River tunnel', 'waterway-tunnel'),
  anchor('c2c-contours'),
  up('River', 'waterway', { paint: { 'line-color': C.water, 'line-width': ['interpolate', ['linear'], ['zoom'], 3, 1, 8, 0.6, 12, 0.9, 15, 2, 20, 6] } }),
  up('Aqueduct outline', 'waterway-aqueduct-casing'),
  up('Aqueduct', 'waterway-aqueduct'),

  // ---- mountain lines
  own('mountain-gully', 'line', 'mountain', {
    minzoom: 13, filter: all(isLine, oneOf('subclass', 'gully')),
    paint: { 'line-color': '#5b83ad', 'line-width': 1.1, 'line-dasharray': [3, 2], 'line-opacity': 0.7 },
  }),
  own('mountain-ridge', 'line', 'mountain', {
    minzoom: 12, filter: all(isLine, is('class', 'ridge')),
    layout: { 'line-join': 'round', 'line-cap': 'round' },
    paint: { 'line-color': '#86705e', 'line-width': zoom(12, 0.7, 16, 2), 'line-opacity': 0.55 },
  }),
  own('mountain-crevasse', 'line', 'mountain', {
    minzoom: 12, filter: all(isLine, is('subclass', 'crevasse')),
    layout: { 'line-cap': 'round' },
    paint: { 'line-color': '#5a9cc6', 'line-width': zoom(12, 0.7, 16, 2.2), 'line-opacity': 0.85 },
  }),
  own('mountain-cliff', 'line', 'mountain', {
    minzoom: 12, filter: all(isLine, is('class', 'cliff'), not(is('subclass', 'arete'))),
    paint: { 'line-pattern': 'pattern-cliff', 'line-width': zoom(12, 4.5, 14, 8, 17, 14), 'line-opacity': zoom(12, 0.6, 14, 0.85) },
  }),
  own('mountain-arete', 'line', 'mountain', {
    minzoom: 12, filter: all(isLine, is('subclass', 'arete')),
    paint: { 'line-pattern': 'pattern-arete', 'line-width': zoom(12, 5, 14, 8, 17, 14), 'line-opacity': zoom(12, 0.65, 14, 0.9) },
  }),

  // ---- airports, ferries
  up('Aeroway', 'aeroway', { filter: not(isPolygon) }),
  up('Ferry line', 'ferry'),

  // ---- tunnels: faint
  up('Tunnel hatching', 'road-tunnel-hatching', { paint: { 'line-opacity': 0.15 } }),
  up('Tunnel', 'road-tunnel', { paint: { 'line-opacity': zoom(10, 0.35, 13, 0.18) } }),
  up('Railway tunnel', 'rail-tunnel', { paint: { 'line-opacity': ['step', ['zoom'], 0.5, 11, 0.2] } }),
  up('Railway tunnel hatching', 'rail-tunnel-hatching'),
  own('path-tunnel', 'line', 'transportation', {
    minzoom: 14, filter: all(isLine, is('class', 'path'), is('brunnel', 'tunnel')),
    paint: { 'line-color': C.pathUnknown, 'line-width': 1.2, 'line-dasharray': [1, 2], 'line-opacity': 0.45 },
  }),

  // ---- roads
  up('Pedestrian polygons', 'pedestrian-area'),
  up('Pedestrian ways', 'pedestrian-street'),
  up('Pier', 'pier-area'),
  up('Pier road', 'pier'),
  up('Bridge', 'bridge-area'),
  up('Minor road outline', 'road-minor-casing'),
  up('Major road outline', 'road-major-casing'),
  up('Motorway outline', 'road-motorway-casing'),
  up('Road under construction', 'road-construction'),
  // tracks: a dashed double line (unlike the single line of paths) on a light bed, legible on forest, rock and ice
  own('track-casing', 'line', 'transportation', {
    minzoom: 12, metadata: summer, filter: all(isLine, is('class', 'track'), notTunnel),
    layout: { 'line-join': 'round', 'line-cap': 'round' },
    paint: { 'line-color': '#fffaf0', 'line-width': zoom(12, 2, 14, 4.6, 16, 7, 20, 18), 'line-opacity': ['case', NO_ACCESS, 0.4, 0.9] },
  }),
  own('track', 'line', 'transportation', {
    minzoom: 12, metadata: summer, filter: all(isLine, is('class', 'track'), notTunnel),
    layout: { 'line-join': 'round' },
    paint: {
      'line-color': '#7d5f3d', 'line-width': zoom(12, 0.8, 14, 0.9, 16, 1.2, 20, 2.5),
      'line-gap-width': zoom(12, 0, 13, 0.8, 14, 1.8, 16, 3.4, 20, 10),
      'line-dasharray': [6, 2], 'line-opacity': access,
    },
  }),
  up('Minor road', 'road-minor'),
  up('Major road', 'road-major'),
  up('Motorway', 'road-motorway'),

  // ---- rail
  up('Major rail', 'rail'),
  up('Major rail hatching', 'rail-hatching'),
  up('Minor rail', 'rail-light'),
  up('Minor rail hatching', 'rail-light-hatching'),

  // ---- bridges
  up('Bridge outline for minor roads', 'bridge-minor-casing'),
  up('Bridge outline for major roads', 'bridge-major-casing'),
  up('Bridge outline for motorway', 'bridge-motorway-casing'),
  up('Bridge for minor roads', 'bridge-minor'),
  up('Bridge for major roads', 'bridge-major'),
  up('Bridge for motorway', 'bridge-motorway'),
  up('Bridge fill for rail', 'bridge-rail'),
  up('Bridge outline for rail', 'bridge-rail-casing'),

  // ---- buildings, borders
  up('Building', 'building', {
    maxzoom: 24, paint: { 'fill-color': 'hsl(30, 12%, 68%)', 'fill-opacity': zoom(14, 0, 14.5, 0.6), 'fill-outline-color': 'hsl(30, 8%, 52%)' },
  }),
  up('Other border', 'boundary-local', { paint: { 'line-opacity': 0.45 } }),
  up('Disputed border', 'boundary-disputed'),
  up('Country border', 'boundary-country'),

  // ---- paths, above the roads: the point of the map
  own('path-footway', 'line', 'transportation', {
    minzoom: 14, filter: all(footway, notTunnel), metadata: summer,
    layout: { 'line-join': 'round' },
    paint: { 'line-color': '#8b7565', 'line-width': zoom(14, 0.8, 18, 2), 'line-dasharray': [2.5, 1.5], 'line-opacity': ['case', NO_ACCESS, 0.3, 0.75] },
  }),
  own('path-casing', 'line', 'transportation', {
    minzoom: 12, filter: all(trail, notTunnel), metadata: summer,
    layout: { 'line-join': 'round', 'line-cap': 'round' },
    paint: { 'line-color': '#fff', 'line-width': zoom(12, 2.6, 13, 3.4, 14, 4, 16, 5.3, 20, 9), 'line-opacity': ['case', NO_ACCESS, 0.3, 0.85] },
  }),
  own('path', 'line', 'transportation', {
    minzoom: 12, filter: all(trail, notTunnel), metadata: summer,
    layout: { 'line-join': 'round' },
    paint: { 'line-color': SAC_COLOUR, 'line-width': trailWidth, 'line-dasharray': [3.2, 1.2], 'line-opacity': access },
  }),
  own('path-steps', 'line', 'transportation', {
    minzoom: 14, filter: all(isLine, is('class', 'path'), is('subclass', 'steps'), notTunnel), metadata: summer,
    paint: { 'line-color': C.pathUnknown, 'line-width': zoom(14, 2, 18, 6), 'line-dasharray': [0.3, 0.3] },
  }),
  // highway=via_ferrata ways (class=path, subclass=via_ferrata): distinct from the route-relation-based
  // via-ferrata/via-ferrata-casing below, which come from the 'route' source-layer and may not exist for every one.
  // Same minzoom/source-layer as the hiking 'trail' (path/path-casing above): a via ferrata is a kind of path.
  own('path-via-ferrata-casing', 'line', 'transportation', {
    minzoom: 12, filter: all(isLine, is('class', 'path'), is('subclass', 'via_ferrata'), notTunnel), metadata: summer,
    layout: { 'line-join': 'round', 'line-cap': 'round' },
    paint: { 'line-color': '#fff', 'line-width': zoom(12, 1.8, 14, 3.4, 18, 6), 'line-opacity': 0.85 },
  }),
  // dash-dot pattern (dash, gap, dot, gap), as Tracestrack Topo draws via ferratas: distinct from the plain dashes
  // of a regular trail at a glance, whatever the via_ferrata_scale colour (or its pink/salmon default, C.viaFerrata)
  own('path-via-ferrata', 'line', 'transportation', {
    minzoom: 12, filter: all(isLine, is('class', 'path'), is('subclass', 'via_ferrata'), notTunnel), metadata: summer,
    layout: { 'line-join': 'round', 'line-cap': 'round' },
    paint: { 'line-color': VIA_FERRATA_COLOUR, 'line-width': zoom(12, 1.1, 14, 1.8, 18, 3), 'line-dasharray': [3, 1.4, 0.6, 1.4] },
  }),

  // ---- lifts and via ferratas
  own('aerialway-casing', 'line', 'transportation', {
    minzoom: 11, filter: all(isLine, is('class', 'aerialway'), not(oneOf('subclass', 'pylon'))),
    paint: { 'line-color': '#fff', 'line-width': zoom(11, 2, 14, 3.6, 18, 6), 'line-opacity': 0.8 },
  }),
  own('aerialway', 'line', 'transportation', {
    minzoom: 11, filter: all(isLine, is('class', 'aerialway'), not(oneOf('subclass', 'pylon'))),
    paint: { 'line-color': '#2b2b2b', 'line-width': zoom(11, 0.7, 14, 1.2, 18, 2) },
  }),
  symbol('aerialway-ticks', 'transportation', {
    minzoom: 12.5, filter: all(isLine, oneOf('subclass', 'cable_car', 'gondola', 'chair_lift', 'mixed_lift')),
    layout: {
      'symbol-placement': 'line', 'symbol-spacing': zoom(12.5, 30, 16, 60), 'icon-image': 'lift-tick', 'icon-size': zoom(12.5, 0.7, 15, 1),
      'icon-rotation-alignment': 'map', 'icon-allow-overlap': true, 'icon-ignore-placement': true,
    },
  }),
  own('via-ferrata-casing', 'line', 'route', {
    minzoom: 12, filter: all(isLine, is('subclass', 'via_ferrata')),
    paint: { 'line-color': '#fff', 'line-width': zoom(12, 2.5, 16, 6), 'line-opacity': 0.85 },
  }),
  own('via-ferrata', 'line', 'route', {
    minzoom: 12, filter: all(isLine, is('subclass', 'via_ferrata')),
    paint: { 'line-color': '#3b0d0d', 'line-width': zoom(12, 1.2, 16, 3), 'line-dasharray': [1, 0.7] },
  }),

  // ---- route overlays (hidden)
  ...routeGroup('hiking', 'hiking', '#b02a2a'),
  ...routeGroup('mtb', 'mtb', '#d9480f', [4, 1.5]),
  ...routeGroup('bicycle', 'bicycle', '#5f3dc4'),
  ...skiOverlay,

  // ---- labels, from the least to the most important (the topmost layers are placed first)
  roadLabel('label-road-minor', 14, ['tertiary', 'minor'], 10),
  roadLabel('label-road-major', 12, ['motorway', 'trunk', 'primary', 'secondary'], 10),
  roadLabel('label-track', 15, ['track'], 10),
  symbol('label-path', 'transportation_name', {
    minzoom: 14.5, filter: all(is('class', 'path'), named, not(roadTunnelName)),
    layout: { 'symbol-placement': 'line', 'text-field': NAME, 'text-font': FONT.italic, 'text-size': zoom(14.5, 10, 18, 13), 'text-offset': [0, -0.8] },
    paint: halo('#5a3d2b', 1.4),
  }),
  symbol('label-path-sac', 'transportation', {
    minzoom: 14, filter: all(isLine, oneOf('sac_scale', 'T4', 'T5', 'T6'), notTunnel),
    layout: { 'symbol-placement': 'line', 'symbol-spacing': 400, 'text-field': get('sac_scale'), 'text-font': FONT.bold, 'text-size': 10.5, 'text-offset': [0, 0.9] },
    paint: { ...halo(C.sacT56, 1.5), 'text-color': SAC_COLOUR },
  }),
  routeLabel('route-hiking-label', 'hiking', all(isLine, is('class', 'hiking'), named), '#8a1f1f', NAME),
  routeLabel('route-mtb-label', 'mtb', all(isLine, is('class', 'mtb'), named), '#a33300', NAME),
  routeLabel('route-bicycle-label', 'bicycle', all(isLine, is('class', 'bicycle'), named), '#4527a0', NAME),
  skiLabel,
  symbol('label-via-ferrata', 'route', {
    minzoom: 13.5, filter: all(isLine, is('subclass', 'via_ferrata'), named),
    layout: { 'symbol-placement': 'line', 'text-field': NAME, 'text-font': FONT.medium, 'text-size': 11, 'text-offset': [0, -0.8] },
    paint: halo('#3b0d0d', 1.6),
  }),
  // name of the highway=via_ferrata way itself (see path-via-ferrata above); the via_ferrata_scale attribute
  // only exists on the tiles from z12. Plain black/white-halo, as Tracestrack Topo: legible over any scale colour.
  symbol('label-path-via-ferrata', 'transportation_name', {
    minzoom: 12, filter: all(is('class', 'path'), is('subclass', 'via_ferrata'), named, not(roadTunnelName)),
    layout: { 'symbol-placement': 'line', 'text-field': NAME, 'text-font': FONT.medium, 'text-size': 11, 'text-offset': [0, -0.8] },
    paint: halo('#1a1a1a', 1.6),
  }),
  symbol('label-aerialway', 'transportation_name', {
    minzoom: 12.5, filter: all(is('class', 'aerialway'), not(oneOf('subclass', 'pylon', 'goods'))),
    layout: { 'symbol-placement': 'line', 'symbol-spacing': 300, 'text-field': NAME, 'text-font': FONT.italic, 'text-size': zoom(12.5, 10, 16, 12.5), 'text-offset': [0, -0.8] },
    paint: halo('#222', 1.6),
  }),
  symbol('label-waterway', 'water_name', {
    minzoom: 13, filter: isLine,
    layout: { 'symbol-placement': 'line', 'symbol-spacing': 400, 'text-field': NAME, 'text-font': FONT.italic, 'text-size': zoom(13, 10, 18, 14), 'text-letter-spacing': 0.1 },
    paint: { ...halo('#1d4a80', 1.4), 'text-halo-color': '#eef6fc' },
  }),
  up('Ferry', 'label-ferry'),
  symbol('label-park', 'park', {
    // one label per polygon and per tile: beyond z14 it only repeats
    minzoom: 9, maxzoom: 14, filter: named,
    layout: {
      // national parks only at first
      'text-field': ['step', ['zoom'], ['case', is('class', 'national_park'), NAME, ''], 11, NAME],
      'text-font': FONT.italic, 'text-size': zoom(9, 10.5, 14, 12.5), 'text-padding': zoom(9, 30, 14, 60), 'text-max-width': 9, 'symbol-sort-key': ['to-number', ['coalesce', get('rank'), 99]],
    },
    paint: { ...halo('#1e5b22', 1.5), 'text-opacity': 0.9 },
  }),
  poi('poi-urban', 16, all(isPoint, any(
    oneOf('subclass', 'restaurant', 'cafe', 'bar', 'supermarket', 'convenience', 'bakery', 'fuel', 'pharmacy', 'hospital', 'museum', 'castle', 'place_of_worship', 'toilets', 'christian'),
    oneOf('class', 'castle', 'place_of_worship'))), {
    icon: ['match', get('class'),
      ['restaurant', 'fast_food'], 'restaurant', 'cafe', 'cafe', ['bar', 'beer'], 'bar', 'grocery', 'grocery', 'fuel', 'fuel',
      'hospital', 'hospital', 'place_of_worship', 'place-of-worship', 'castle', 'castle',
      ['match', get('subclass'), 'restaurant', 'restaurant', 'bakery', 'grocery', 'convenience', 'grocery', 'supermarket', 'grocery',
        'pharmacy', 'pharmacy', 'museum', 'museum', 'toilets', 'toilets', 'dot']],
    colour: '#5f574f', size: 10.5, nameFrom: 16.5, sort: get('rank'),
  }),
  poi('poi-pharmacy-hospital', 14, oneOf('subclass', 'hospital', 'pharmacy'), {
    icon: get('subclass'), colour: '#8a1025', size: 10.5, nameFrom: 16, sort: get('rank'),
  }),
  poi('poi-parking', 14.5, all(is('subclass', 'parking'), not(oneOf('access', 'private'))), {
    icon: 'parking', colour: '#2f5f9e', size: 10, nameFrom: 16,
  }),
  poi('poi-bus', 14.5, all(is('class', 'bus'), oneOf('subclass', 'bus_stop', 'bus_station')), {
    icon: 'bus', colour: '#5e4b8b', size: 10, nameFrom: 16,
  }),
  symbol('guidepost', 'route', {
    minzoom: 15, filter: is('subclass', 'guidepost'),
    layout: {
      'icon-image': 'guidepost', 'icon-size': zoom(15, 0.8, 17, 1),
      'text-field': ['step', ['zoom'], '', 16, ['format', NAME, {}, ['case', all(has('ele'), named), '\n', ''], {}, ['case', has('ele'), ['concat', ['to-string', get('ele')], ' m'], ''], { 'font-scale': 0.85 }]],
      'text-size': 10, 'text-anchor': 'top', 'text-offset': [0, 0.7], 'text-optional': true,
    },
    paint: halo('#6b4e00'),
  }),
  poi('poi-information', 14, all(is('class', 'information'), oneOf('subclass', 'office', 'visitor_centre')), {
    icon: 'information', colour: '#6b5020', nameFrom: 15,
  }),
  placeLabel('label-place-locality', 13, is('class', 'locality'), zoom(13, 10, 17, 13), { colour: '#564b41', layout: { 'text-font': FONT.italic, 'text-padding': 6 } }),
  placeLabel('label-place-hamlet', 12, oneOf('class', 'hamlet', 'isolated_dwelling', 'neighbourhood', 'quarter', 'suburb', 'island'), zoom(12, 10, 16, 13), { colour: '#2f2b27' }),
  symbol('label-valley', 'mountain', {
    minzoom: 11.5, filter: all(isLine, is('class', 'valley'), named),
    layout: {
      'symbol-placement': 'line', 'text-field': NAME, 'text-font': FONT.italic,
      'text-size': zoom(11.5, 10.5, 15, 13.5), 'text-letter-spacing': 0.14, 'symbol-spacing': 500, 'text-max-angle': 35,
    },
    paint: halo('#6a5545', 1.6),
  }),
  symbol('label-cirque', 'mountain', {
    minzoom: 12, filter: all(is('class', 'valley'), isPoint, named),
    layout: { 'text-field': NAME, 'text-font': FONT.italic, 'text-size': 11.5, 'text-letter-spacing': 0.08, 'text-max-width': 7 },
    paint: halo('#6a5545', 1.6),
  }),
  symbol('label-rock', 'mountain', {
    minzoom: 14, filter: all(isPoint, is('class', 'rock')),
    layout: { 'icon-image': 'dot', 'text-field': ['step', ['zoom'], '', 14.5, NAME], 'text-size': 10.5, 'text-anchor': 'top', 'text-offset': [0, 0.5], 'text-optional': true },
    paint: halo('#4f4038'),
  }),
  // 'crag' (outdoor climbing site) joins 'climbing' (the generic sport=climbing, often a gym)
  poi('poi-climbing', 13, oneOf('subclass', 'climbing', 'crag'), { icon: 'climbing', colour: '#2c3b44', nameFrom: 14.5 }),
  poi('poi-viewpoint', 13.5, is('subclass', 'viewpoint'), {
    icon: ['step', ['zoom'], ['case', named, 'viewpoint', ''], 15, 'viewpoint'], colour: '#5c4033', nameFrom: 14.5, sort: 5,
  }),
  poi('poi-mountain-pass', 13, is('class', 'mountain_pass'), { icon: 'saddle', colour: C.saddle, nameFrom: 13.5 }),
  poi('poi-mountain-rescue', 13, is('class', 'mountain_rescue'), { icon: 'hospital', colour: '#b00020', nameFrom: 14 }),
  // drinking_water, spring and water_point (camper van/campsite refill) share one icon: pragmatic, all mountain water
  poi('poi-water', 13, oneOf('subclass', 'drinking_water', 'spring', 'water_point'), { icon: 'drinking-water', colour: '#0d47a1', nameFrom: 16 }),
  symbol('poi-cave', 'mountain', {
    minzoom: 13, filter: is('class', 'speleo'),
    layout: { 'icon-image': 'cave', 'text-field': ['step', ['zoom'], '', 14, NAME], 'text-size': 10.5, 'text-anchor': 'top', 'text-offset': [0, 0.8], 'text-optional': true },
    paint: halo('#2c3b44'),
  }),
  poi('poi-lift-station', 13.5, all(is('class', 'aerialway'), is('subclass', 'station')), {
    icon: 'lift-station', colour: '#222', size: 10.5, nameFrom: 14,
  }),
  poi('poi-station', 11, all(is('class', 'railway'), oneOf('subclass', 'station', 'halt')), {
    icon: 'station', colour: '#4a3a7a', size: zoom(11, 10, 15, 12), nameFrom: 12.5,
    layout: { 'icon-size': zoom(11, 0.65, 14, 1) },
  }),
  // class=mountain_hut now tells a mapped mountain shelter from a bus shelter (still unmapped, so still only from
  // z14 on the tiles): unnamed ones still wait for z15
  poi('poi-shelter', 12, all(any(is('class', 'mountain_hut'), OLD_TILES_shelter /* TEMPORARY(#19) */), is('subclass', 'shelter')), {
    icon: ['step', ['zoom'], ['case', named, 'shelter', ''], 15, 'shelter'], colour: C.hut, nameFrom: 14, sort: 1,
  }),
  poi('poi-campsite', 14, oneOf('subclass', 'camp_site', 'caravan_site'), { icon: 'campsite', colour: '#1b5e20', nameFrom: 14 }),
  // class=glacier (minzoom varies 10-14 on the tiles themselves, by area; see the 'mz' attribute)
  symbol('label-glacier', 'poi', {
    minzoom: 10, filter: any(is('class', 'glacier'), OLD_TILES_glacierName /* TEMPORARY(#19) */),
    layout: { 'text-field': NAME, 'text-font': FONT.italic, 'text-size': zoom(14, 12, 17, 16), 'text-letter-spacing': 0.14, 'text-max-width': 7 },
    paint: { ...halo('#1f6391', 1.6), 'text-halo-color': '#f4fbff' },
  }),
  placeLabel('label-place-village', 10, is('class', 'village'), zoom(10, 11, 14, 14), { colour: '#222' }),
  symbol('mountain-saddle', 'mountain', {
    minzoom: 12, filter: all(is('class', 'saddle'), any(named, has('ele'))),
    layout: {
      'icon-image': ['step', ['zoom'], ['case', named, 'saddle', ''], 14, 'saddle'],
      'text-field': ['step', ['zoom'], ['case', named, nameAndEle, ''], 14, nameAndEle],
      'text-size': zoom(12, 10.5, 15, 12), 'text-anchor': 'top', 'text-offset': [0, 0.7], 'text-max-width': 8, 'text-line-height': 1.1,
      'symbol-sort-key': ['-', 0, eleNumber], 'text-padding': zoom(12, 6, 14, 2), 'text-optional': true,
    },
    paint: halo(C.saddle, 1.5),
  }),
  peak('mountain-peak-lowzoom', {
    minzoom: 10, maxzoom: 12, filter: all(peakFilter, named, has('ele')),
    // fixed anchor: a variable one would add this wide padding to the distance between summit and label
    layout: { 'text-size': zoom(10, 10.5, 12, 11.5), 'text-padding': zoom(10, 30, 11, 22, 12, 10), 'text-anchor': 'top', 'text-offset': [0, 0.5] },
  }),
  peak('mountain-peak', {
    minzoom: 12,
    // from z12 the summit triangle stays even next to a hut icon, its label moving aside
    layout: {
      'text-size': zoom(12, 11.5, 14, 13, 17, 15), 'text-padding': zoom(12, 6, 13, 2), 'icon-allow-overlap': true,
      // below the summit; above (clear of a hut badge) or beside it when that place is taken
      'text-variable-anchor-offset': ['top', [0, 0.5], 'bottom', [0, -2], 'left', [1.3, 0], 'right', [-1.3, 0]], 'text-justify': 'auto',
    },
  }),
  up('Airport', 'label-airport', {
    filter: all(has('iata'), is('class', 'international')),
    layout: {
      'icon-image': 'airport', 'icon-size': 1, 'text-field': ['step', ['zoom'], '', 9, get('iata'), 12, NAME],
      'text-size': 11,
    },
    paint: { 'text-color': '#2f5f9e' },
  }),
  up('State labels', 'label-state'),
  placeLabel('label-mountain-range', 8, is('class', 'mountain_range'), zoom(8, 11, 12, 14),
    { colour: '#55624f', layout: { 'text-font': FONT.italic, 'text-letter-spacing': 0.14, 'text-transform': 'uppercase' } }),
  placeLabel('label-place-town', 7, all(is('class', 'town'), ['>', ['coalesce', get('capital'), 7], 6]),
    zoom(7, 11.5, 11, 15, 15, 19), { colour: '#111', layout: { 'text-font': FONT.medium } }),
  up('City labels', 'label-place-city', { layout: { 'icon-image': '' } }),
  up('Capital city labels', 'label-place-capital', { layout: { 'icon-image': '' } }),
  up('Country labels', 'label-country'),
  up('Continent labels', 'label-continent'),
  up('Ocean and sea labels', 'label-ocean'),
  up('Ocean labels', 'label-sea'),
  up('Lake labels', 'label-lake', {
    minzoom: 11,
    layout: { 'text-size': zoom(11, 10.5, 16, 14) },
  }),

  // ---- what one looks for first: huts and bivouacs
  symbol('poi-bivouac', 'poi', {
    minzoom: 14, filter: bivouacByName,
    layout: {
      'icon-image': 'bivouac', 'icon-allow-overlap': true, 'text-field': NAME, 'text-font': FONT.medium, 'text-size': zoom(14, 11.5, 17, 14),
      'text-variable-anchor': ['top', 'bottom', 'left', 'right'], 'text-radial-offset': 1.25, 'text-justify': 'auto', 'text-max-width': 8, 'text-optional': true,
    },
    paint: halo('#6b3512', 1.8),
  }),
  symbol('poi-hut', 'poi', {
    minzoom: 11, filter: oneOf('subclass', 'alpine_hut', 'wilderness_hut'),
    layout: {
      // wilderness_hut (unstaffed) gets the bivouac glyph; alpine_hut (staffed refuge) its own
      'icon-image': ['match', get('subclass'), 'wilderness_hut', 'bivouac', 'alpine-hut'], 'icon-allow-overlap': true,
      // regular weight (as the other outdoor POI labels, and the pre-cartes.app style): bold read as shouting here
      'text-field': ['step', ['zoom'], '', 13, NAME], 'text-font': FONT.regular, 'text-size': zoom(14, 12.5, 17, 15),
      'text-variable-anchor': ['top', 'bottom', 'left', 'right'], 'text-radial-offset': 1.25, 'text-justify': 'auto', 'text-max-width': 8, 'text-optional': true,
    },
    paint: halo(C.hut),
  }),
  anchor('c2c-overlays'),
]

// ----------------------------------------------------------------- output ----
for (const id of DROPPED) {
  if (!upstream.layers.some((l) => l.id === id)) throw new Error(`DROPPED lists an unknown upstream layer "${id}"`)
  if (used.has(id)) throw new Error(`"${id}" is both used and dropped`)
}
const forgotten = upstream.layers.map((l) => l.id).filter((id) => !used.has(id) && !DROPPED.includes(id))
if (forgotten.length) throw new Error('upstream layers neither used nor dropped: ' + forgotten.join(', '))
const ids = layers.map((l) => l.id)
const badId = ids.find((id, i) => !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id) || ids.indexOf(id) !== i)
if (badId) throw new Error('layer id not unique kebab-case: ' + badId)

const style = {
  version: 8,
  name: 'camptopo base',
  metadata: {
    'c2c:license': 'AGPL-3.0-or-later',
    'c2c:derived-from': 'cartes.app outdoors style (https://cartes.app, AGPL-3.0)',
    'c2c:groups': ['hiking', 'mtb', 'bicycle', 'ski'],
  },
  center: [6.89, 45.88],
  zoom: 11,
  sky: upstream.sky,
  // relative to this file; `npm run site` (../../scripts) makes them absolute for publication
  glyphs: '../fonts/{fontstack}/{range}.pbf',
  sprite: 'sprites/camptopo',
  sources: {
    planet: { type: 'vector', tiles: [`${TILES}/planet/{z}/{x}/{y}.mlt`], encoding: 'mlt', maxzoom: 14, attribution: ATTRIBUTION },
    'landcover-lowzoom': { type: 'vector', tiles: [`${TILES}/h3-landcover/{z}/{x}/{y}.mvt`], maxzoom: 9 },
    bathymetry: { type: 'vector', tiles: [`${TILES}/bathymetry/{z}/{x}/{y}.mvt`], maxzoom: 7 },
    'c2c-anchors': { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
  },
  layers,
}

fs.mkdirSync(path.join(root, 'dist'), { recursive: true })
fs.writeFileSync(path.join(root, 'dist/base.json'), JSON.stringify(style, null, 1) + '\n')
console.log('layers:', style.layers.length)
