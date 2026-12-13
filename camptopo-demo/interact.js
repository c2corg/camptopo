import * as maplibregl from 'maplibre-gl'

const HIT_PEAKS = 'c2c-hit-peaks'
const HIT_POI = 'c2c-hit-poi'
const HIT = [HIT_PEAKS, HIT_POI]
const OUTDOOR = ['alpine_hut', 'wilderness_hut', 'shelter', 'camp_site', 'campsite', 'drinking_water', 'spring', 'viewpoint', 'climbing', 'climbing_adventure']

/** Invisible hit layers (§4.6): circles are never removed by label collision. Idempotent. */
export function addHitLayers(map) {
  const paint = { 'circle-opacity': 0, 'circle-radius': 10 }
  if (!map.getLayer(HIT_PEAKS)) map.addLayer({
    id: HIT_PEAKS, type: 'circle', source: 'openmaptiles', 'source-layer': 'mountain_peak', minzoom: 9,
    filter: ['match', ['get', 'class'], ['peak', 'volcano', 'saddle'], true, false], paint,
  }, 'c2c-overlays')
  if (!map.getLayer(HIT_POI)) map.addLayer({
    id: HIT_POI, type: 'circle', source: 'openmaptiles', 'source-layer': 'poi', minzoom: 14,
    filter: ['match', ['get', 'subclass'], OUTDOOR, true, false], paint,
  }, 'c2c-overlays')
}

export function osmLink(id) {
  if (id === undefined) return null
  const n = Number(id)
  const type = ['', 'node', 'way', 'relation'][n % 10]
  return type ? `https://www.openstreetmap.org/${type}/${Math.floor(n / 10)}` : null
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])

export function popupHtml(f, lang) {
  const p = f.properties
  const name = (lang !== 'local' && p[`name:${lang}`]) || p.name || '(unnamed)'
  const type = p.subclass ?? p.class
  const link = osmLink(f.id)
  const ele = p.ele !== undefined ? `<div>Elevation: <b>${esc(p.ele)} m</b></div>` : ''
  return `<h4>${esc(name)}</h4><div>${esc(type ?? f.sourceLayer)}</div>${ele}` +
    (link ? `<div><a href="${link}" target="_blank" rel="noopener">OpenStreetMap</a></div>` : '')
}

export function setupInteractions(map, getLang, isC2cMarkerAt = () => false) {
  const popup = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 10, maxWidth: '240px' })
  let hovered = null
  const clearHover = () => {
    if (hovered) map.setFeatureState(hovered, { hover: false })
    hovered = null
  }
  const pick = (e) => {
    if (isC2cMarkerAt(e)) return undefined // c2c markers win (checked first)
    const layers = HIT.filter((id) => map.getLayer(id))
    const r = 10
    const feats = map.queryRenderedFeatures([[e.point.x - r, e.point.y - r], [e.point.x + r, e.point.y + r]], { layers })
    // POIs (huts…) before peaks when overlapping
    return feats.find((f) => f.layer.id === HIT_POI) ?? feats[0]
  }
  const show = (e) => {
    const f = pick(e)
    clearHover()
    if (!f) { popup.remove(); map.getCanvas().style.cursor = ''; return }
    map.getCanvas().style.cursor = 'pointer'
    if (f.id !== undefined) {
      hovered = { source: 'openmaptiles', sourceLayer: f.sourceLayer, id: f.id }
      map.setFeatureState(hovered, { hover: true })
    }
    popup.setLngLat(f.geometry.type === 'Point' ? (f.geometry.coordinates) : e.lngLat)
      .setHTML(popupHtml(f, getLang())).addTo(map)
  }
  map.on('mousemove', (e) => show(e))
  map.on('click', (e) => show(e))
  return popup
}
