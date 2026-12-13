import * as maplibregl from 'maplibre-gl'
import mlcontour from 'maplibre-contour'
import { DEM, SLOPES_URL } from './config.js'

// Relief modes: 'shadows' | 'slopes' | 'both' | 'none'

// One DemSource, one shared tile download for hillshade, 3D terrain and contours
export const demSource = new mlcontour.DemSource({
  url: DEM.url, encoding: 'terrarium', maxzoom: DEM.maxzoom, worker: true, cacheSize: 100,
})
demSource.setupMaplibre(maplibregl)

const hillshadeLayer = {
  id: 'hillshade', type: 'hillshade', source: 'dem',
  paint: {
    'hillshade-method': 'igor',
    'hillshade-exaggeration': 0.35,
    'hillshade-shadow-color': '#2A2409',
    'hillshade-highlight-color': 'rgba(255, 246, 234, 1)',
    'hillshade-accent-color': '#d45500',
  },
}
const slopeLayer = {
  id: 'slopes', type: 'raster', source: 'slopes', paint: { 'raster-opacity': 0.6 },
}

const contourPaint = { 'line-color': '#8a6a3a' }
const contourLayers = [
  {
    id: 'contour_minor', type: 'line', source: 'contours', 'source-layer': 'contours', filter: ['==', ['get', 'level'], 0],
    paint: { ...contourPaint, 'line-width': 0.6, 'line-opacity': 0.55 },
  },
  {
    id: 'contour_major', type: 'line', source: 'contours', 'source-layer': 'contours', filter: ['==', ['get', 'level'], 1],
    paint: { ...contourPaint, 'line-width': 0.9, 'line-opacity': 0.8 },
  },
  {
    id: 'contour_label', type: 'symbol', source: 'contours', 'source-layer': 'contours', filter: ['==', ['get', 'level'], 1],
    layout: {
      'symbol-placement': 'line', 'text-field': ['concat', ['number-format', ['get', 'ele'], {}], ' m'],
      'text-font': ['Noto Sans Regular'], 'text-size': 10, 'text-max-angle': 30,
    },
    paint: { 'text-color': '#6b4f2a', 'text-halo-color': 'rgba(255,255,255,0.8)', 'text-halo-width': 1.2 },
  },
]

export const state = { relief: 'shadows', contours: true, terrain: false }

function addSources(map) {
  if (!map.getSource('dem')) {
    map.addSource('dem', {
      type: 'raster-dem', encoding: 'terrarium', tiles: [demSource.sharedDemProtocolUrl],
      tileSize: 512, maxzoom: DEM.maxzoom, attribution: DEM.attribution,
    })
  }
  if (!map.getSource('contours')) {
    map.addSource('contours', {
      type: 'vector', maxzoom: 15,
      tiles: [demSource.contourProtocolUrl({
        thresholds: { 11: [100, 500], 12: [50, 250], 13: [20, 100], 15: [10, 50] },
        contourLayer: 'contours', elevationKey: 'ele', levelKey: 'level',
      })],
    })
  }
  if (!map.getSource('slopes')) {
    map.addSource('slopes', {
      type: 'raster', tiles: [SLOPES_URL], tileSize: 256, maxzoom: 17,
      attribution: "<a href='https://geoservices.ign.fr/'>© IGN</a> (slopes)",
    })
  }
}

/** Shadows ↔ slopes: swaps layers at the c2c-relief anchor, basemap untouched. */
export function setRelief(map, mode) {
  state.relief = mode
  for (const id of ['hillshade', 'slopes']) if (map.getLayer(id)) map.removeLayer(id)
  if (mode === 'slopes' || mode === 'both') map.addLayer(slopeLayer, 'c2c-relief')
  if (mode === 'shadows' || mode === 'both') map.addLayer(hillshadeLayer, 'c2c-relief')
}

export function setContours(map, on) {
  state.contours = on
  for (const l of contourLayers) if (map.getLayer(l.id)) map.removeLayer(l.id)
  if (on) for (const l of contourLayers) map.addLayer(l, 'c2c-contours')
}

export function setTerrain(map, on) {
  state.terrain = on
  map.setTerrain(on ? { source: 'dem', exaggeration: 1.2 } : null)
}

/** Idempotent: re-run on every style.load, since a style switch drops app layers. */
export function applyAppLayers(map) {
  addSources(map)
  setRelief(map, state.relief)
  setContours(map, state.contours)
  setTerrain(map, state.terrain)
}
