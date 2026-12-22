// Hover highlights and tap/click popups on what one looks for in the mountains.
import * as maplibregl from 'maplibre-gl'

// Point symbols of the style that are clickable, with the label shown in the popup. Order = priority when overlapping.
const POINTS = {
  'poi-hut': 'Mountain hut',
  'poi-bivouac': 'Bivouac or hut (recognised by its name)',
  'poi-shelter': 'Shelter',
  'poi-campsite': 'Campsite',
  'mountain-peak': 'Peak',
  'mountain-saddle': 'Saddle / pass',
  'poi-climbing': 'Climbing',
  'poi-viewpoint': 'Viewpoint',
  'poi-water': 'Drinking water',
  'poi-cave': 'Cave',
  'poi-station': 'Train station',
  guidepost: 'Guidepost',
  'label-rock': 'Rock',
}
// Lines are picked where they are drawn
const LINES = { 'via-ferrata': 'Via ferrata', path: 'Path', track: 'Track', aerialway: 'Lift' }
const HIT = (id) => `c2c-hit-${id}`
const HIGHLIGHT = 'c2c-highlight'

/**
 * Invisible circles with the same data and filter as the style's symbols: unlike labels they are never removed by
 * collision, so a peak whose name is hidden stays tappable. Plus a ring for the hovered one. Idempotent.
 */
export function addHitLayers(map) {
  const layers = map.getStyle().layers
  for (const id of Object.keys(POINTS)) {
    const l = layers.find((x) => x.id === id)
    if (!l || map.getLayer(HIT(id))) continue
    map.addLayer({
      id: HIT(id), type: 'circle', source: l.source, 'source-layer': l['source-layer'],
      minzoom: id === 'mountain-peak' ? 10 : (l.minzoom ?? 0), ...(l.filter ? { filter: l.filter } : {}),
      paint: { 'circle-opacity': 0, 'circle-radius': 9 },
    }, 'c2c-overlays')
  }
  if (!map.getSource(HIGHLIGHT)) map.addSource(HIGHLIGHT, { type: 'geojson', data: empty() })
  if (!map.getLayer(HIGHLIGHT)) {
    map.addLayer({
      id: HIGHLIGHT, type: 'circle', source: HIGHLIGHT,
      paint: { 'circle-radius': 13, 'circle-color': 'rgba(232, 89, 12, 0.14)', 'circle-stroke-color': '#e8590c', 'circle-stroke-width': 2 },
    })
  }
}

const empty = () => ({ type: 'FeatureCollection', features: [] })
const OSM_TYPES = { n: 'node', w: 'way', r: 'relation' }

/**
 * The tiles keep the OSM id as feature id, and its type in `nwr` (how cartes.app itself reads them). No link when
 * `nwr` is absent (merged lines), nor for the class-less name points, which are tagged "w" even when they come from
 * a relation.
 */
export function osmLink(feature) {
  const { nwr, class: cls, subclass } = feature.properties
  const type = OSM_TYPES[nwr]
  if (!type || !Number.isSafeInteger(feature.id) || feature.id <= 0) return null
  if (nwr === 'w' && feature.sourceLayer === 'poi' && !cls && !subclass) return null
  return `https://www.openstreetmap.org/${type}/${feature.id}`
}

const escape = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])

export function popupHtml(feature, kind, lang) {
  const p = feature.properties
  const name = (lang !== 'local' && p[`name:${lang}`]) || p.name
  const facts = [
    p.ele !== undefined && `Elevation <b>${escape(p.ele)} m</b>`,
    p.sac_scale && `Difficulty <b>SAC ${escape(p.sac_scale)}</b>`,
    p.ref && !name && escape(p.ref),
    p.access === 'private' && 'Private',
  ].filter(Boolean)
  const link = osmLink(feature)
  return [
    `<h4>${escape(name || kind)}</h4>`,
    name ? `<div class="kind">${escape(kind)}</div>` : '',
    ...facts.map((f) => `<div>${f}</div>`),
    link ? `<a href="${link}" target="_blank" rel="noopener">See on OpenStreetMap</a>` : '',
  ].join('')
}

export function setupInteractions(map, getLang, isC2cMarkerAt = () => false) {
  const popup = new maplibregl.Popup({ offset: 12, maxWidth: '260px', focusAfterOpen: false })
  const pick = (point) => {
    if (isC2cMarkerAt(point)) return undefined // the integrator's markers win
    const box = [[point.x - 6, point.y - 6], [point.x + 6, point.y + 6]]
    for (const [ids, layerId] of [[POINTS, HIT], [LINES, (id) => id]]) {
      const layers = Object.keys(ids).map(layerId).filter((id) => map.getLayer(id))
      const found = map.queryRenderedFeatures(box, { layers })
      if (!found.length) continue
      const rank = (f) => Object.keys(ids).findIndex((id) => layerId(id) === f.layer.id)
      const feature = found.sort((a, b) => rank(a) - rank(b))[0]
      return { feature, kind: Object.values(ids)[rank(feature)] }
    }
  }
  const highlight = (feature) => {
    const data = feature?.geometry.type === 'Point'
      ? { type: 'FeatureCollection', features: [{ type: 'Feature', geometry: feature.geometry, properties: {} }] }
      : empty()
    map.getSource(HIGHLIGHT)?.setData(data)
  }
  let hovered = null
  map.on('mousemove', (e) => {
    const feature = pick(e.point)?.feature
    map.getCanvas().style.cursor = feature ? 'pointer' : ''
    const key = feature ? `${feature.layer.id}/${feature.id}/${feature.properties.name}` : null
    if (key !== hovered) highlight(feature)
    hovered = key
  })
  map.on('click', (e) => {
    const hit = pick(e.point)
    if (!hit) return popup.remove()
    const { feature, kind } = hit
    popup.setLngLat(feature.geometry.type === 'Point' ? feature.geometry.coordinates : e.lngLat)
      .setHTML(popupHtml(feature, kind, getLang())).addTo(map)
  })
  return popup
}
