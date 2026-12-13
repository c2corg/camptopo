import * as maplibregl from 'maplibre-gl'
import { VIEWS } from './config.js'
import { loadStyle } from './style.js'
import { setMapLanguage } from './language.js'
import { applyAppLayers, setContours, setRelief, setTerrain } from './relief.js'
import { addHitLayers, setupInteractions } from './interact.js'

const $ = (id) => document.getElementById(id)
// MapLibre 6 is ESM-only and loads its worker as a module: the URL must be set once (resolved against this page)
maplibregl.setWorkerUrl(new URL('./node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs', document.baseURI).href)
let lang = 'fr'
$('lang').value = lang

const map = new maplibregl.Map({
  container: 'map',
  style: await loadStyle(lang),
  center: [6.89, 45.88], zoom: 13, hash: true, maxPitch: 80,
  attributionControl: false,
})
map.addControl(new maplibregl.AttributionControl({ compact: true }))
map.addControl(new maplibregl.NavigationControl(), 'top-right')
map.addControl(new maplibregl.ScaleControl(), 'bottom-left')

map.on('style.load', () => {
  applyAppLayers(map)
  addHitLayers(map)
})
setupInteractions(map, () => lang)

$('relief').onchange = (e) => setRelief(map, e.target.value)
$('contours').onchange = (e) => setContours(map, e.target.checked)
$('terrain').onchange = (e) => setTerrain(map, e.target.checked)
$('lang').onchange = (e) => {
  lang = e.target.value
  setMapLanguage(map, lang)
}

for (const v of VIEWS) {
  const b = document.createElement('button')
  b.textContent = v.name
  b.onclick = () => { location.hash = v.hash }
  $('views').append(b)
}

const status = $('status')
const updateStatus = () => { status.textContent = `z${map.getZoom().toFixed(1)}` }
map.on('move', updateStatus)
map.on('error', (e) => console.error('map error:', e.error?.message ?? e))

// test hook (scripts/verify.mjs, scripts/interact-test.mjs)
window.__map = map
