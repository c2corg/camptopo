// Relief is not part of the style: hillshade or slope classes, contours and 3D terrain are added here, at the anchors.
import * as maplibregl from 'maplibre-gl'
import mlcontour from 'maplibre-contour'
import { DEM, SLOPES } from './config.js'

// One DemSource: hillshade, 3D terrain and contours share the tile downloads
const demSource = new mlcontour.DemSource({ url: DEM.url, encoding: 'terrarium', maxzoom: DEM.maxzoom, worker: true, cacheSize: 100, timeoutMs: 30000 })
demSource.setupMaplibre(maplibregl)

export const RELIEF_MODES = ['shadows', 'slopes', 'both', 'none']

const hillshade = {
  id: 'hillshade', type: 'hillshade', source: 'dem',
  paint: {
    'hillshade-method': 'igor',
    'hillshade-exaggeration': ['interpolate', ['linear'], ['zoom'], 9, 0.45, 14, 0.38, 17, 0.2],
    'hillshade-shadow-color': '#2b2a3d',
    'hillshade-highlight-color': '#fff6e6',
    'hillshade-accent-color': '#5a4632',
  },
}
const slopes = { id: 'slopes', type: 'raster', source: 'slopes', paint: { 'raster-opacity': 0.5 } }

// Minor / major contour interval in metres, by zoom: deliberately sparse until z14
const INTERVALS = { 11: [200, 1000], 12: [100, 500], 13: [100, 500], 14: [40, 200], 15: [20, 100] }
const ink = '#8a6440'
const contours = [
  {
    id: 'contour-minor', type: 'line', source: 'contours', 'source-layer': 'contours', minzoom: 11, filter: ['==', ['get', 'level'], 0],
    paint: { 'line-color': ink, 'line-width': 0.6, 'line-opacity': ['interpolate', ['linear'], ['zoom'], 11, 0.3, 13, 0.42, 15, 0.5] },
  },
  {
    id: 'contour-major', type: 'line', source: 'contours', 'source-layer': 'contours', minzoom: 11, filter: ['==', ['get', 'level'], 1],
    paint: { 'line-color': ink, 'line-width': 1.1, 'line-opacity': ['interpolate', ['linear'], ['zoom'], 11, 0.45, 13, 0.65, 15, 0.75] },
  },
  {
    id: 'contour-label', type: 'symbol', source: 'contours', 'source-layer': 'contours', minzoom: 12, filter: ['==', ['get', 'level'], 1],
    layout: {
      'symbol-placement': 'line', 'text-field': ['to-string', ['get', 'ele']], 'text-font': ['RobotoRegular-NotoSansRegular'],
      'text-size': 9.5, 'text-max-angle': 30, 'text-padding': 12,
    },
    paint: { 'text-color': '#6b4a2a', 'text-halo-color': 'rgba(255,255,255,0.75)', 'text-halo-width': 1.2 },
  },
]

function addSources(map) {
  if (!map.getSource('dem')) {
    map.addSource('dem', {
      type: 'raster-dem', encoding: 'terrarium', tiles: [demSource.sharedDemProtocolUrl], tileSize: 512, maxzoom: DEM.maxzoom,
      attribution: DEM.attribution,
    })
  }
  if (!map.getSource('contours')) {
    map.addSource('contours', {
      type: 'vector', maxzoom: 15,
      tiles: [demSource.contourProtocolUrl({ thresholds: INTERVALS, contourLayer: 'contours', elevationKey: 'ele', levelKey: 'level' })],
    })
  }
  if (!map.getSource('slopes')) {
    map.addSource('slopes', { type: 'raster', tiles: [SLOPES.url], bounds: SLOPES.bounds, tileSize: 256, maxzoom: 17, attribution: SLOPES.attribution })
  }
}

export function setRelief(map, mode) {
  for (const id of ['hillshade', 'slopes']) if (map.getLayer(id)) map.removeLayer(id)
  if (mode === 'slopes' || mode === 'both') map.addLayer(slopes, 'c2c-relief')
  if (mode === 'shadows' || mode === 'both') map.addLayer(hillshade, 'c2c-relief')
}

export function setContours(map, on) {
  for (const l of contours) if (map.getLayer(l.id)) map.removeLayer(l.id)
  if (on) for (const l of contours) map.addLayer(l, 'c2c-contours')
}

export function setTerrain(map, on) {
  map.setTerrain(on ? { source: 'dem', exaggeration: 1.2 } : null)
}

/** Idempotent: to re-run on every style.load, a style switch drops app layers. */
export function applyAppLayers(map, { relief, contours: withContours, terrain }) {
  addSources(map)
  setRelief(map, relief)
  setContours(map, withContours)
  setTerrain(map, terrain)
}

/** Route overlays are in the style, hidden: show the layers of the wanted groups. */
export function setOverlays(map, groups) {
  for (const l of map.getStyle().layers) {
    const group = l.metadata?.['c2c:group']
    if (group) map.setLayoutProperty(l.id, 'visibility', groups.includes(group) ? 'visible' : 'none')
  }
}
