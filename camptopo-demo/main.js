import * as maplibregl from 'maplibre-gl'
import { LANGUAGES, OVERLAYS, VIEWS } from './config.js'
import { addHitLayers, setupInteractions } from './interact.js'
import { setMapLanguage } from './language.js'
import { buildLegend } from './legend.js'
import { applyAppLayers, RELIEF_MODES, setContours, setOverlays, setRelief, setTerrain } from './relief.js'
import { loadStyle } from './style.js'

const $ = (id) => document.getElementById(id)

// ---- state, kept in the URL so that a link reproduces what one sees: #zoom/lat/lng[/bearing/pitch] by MapLibre,
// ---- the rest as query parameters (defaults omitted)
const DEFAULTS = { relief: 'shadows', contours: true, terrain: false, overlays: [], lang: 'local' }
function readState() {
  const q = new URLSearchParams(location.search)
  const pick = (value, allowed, fallback) => (allowed.includes(value) ? value : fallback)
  return {
    relief: pick(q.get('relief'), RELIEF_MODES, DEFAULTS.relief),
    contours: q.get('contours') !== '0',
    terrain: q.get('terrain') === '1',
    overlays: (q.get('overlays') ?? '').split(',').filter((o) => o in OVERLAYS),
    lang: pick(q.get('lang'), Object.keys(LANGUAGES), DEFAULTS.lang),
  }
}
function writeState() {
  const url = new URL(location.href)
  const q = url.searchParams
  const set = (key, value, isDefault) => (isDefault ? q.delete(key) : q.set(key, value))
  set('relief', state.relief, state.relief === DEFAULTS.relief)
  set('contours', '0', state.contours)
  set('terrain', '1', !state.terrain)
  set('overlays', state.overlays.join(','), !state.overlays.length)
  set('lang', state.lang, state.lang === DEFAULTS.lang)
  url.search = url.search.replaceAll('%2C', ',')
  history.replaceState(history.state, '', url)
}
const state = readState()

// ---- map
// MapLibre 6 is ESM-only and loads its worker as a module: its URL must be set, resolved against this page
maplibregl.setWorkerUrl(new URL('./vendor/maplibre-gl/maplibre-gl-worker.mjs', document.baseURI).href)

const style = await loadStyle(state.lang).catch((error) => {
  $('error').textContent = `The map style could not be loaded (${error.message}).`
  $('error').hidden = false
  throw error
})
const spriteUrl = style.sprite
const map = new maplibregl.Map({
  container: 'map', style, center: [6.89, 45.88], zoom: 13, hash: true, maxPitch: 75, attributionControl: false,
  pitch: state.terrain ? 60 : 0,
})
map.addControl(new maplibregl.AttributionControl({ compact: true }))
map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right')
map.addControl(new maplibregl.GeolocateControl({ positionOptions: { enableHighAccuracy: true }, trackUserLocation: true }), 'top-right')
map.addControl(new maplibregl.ScaleControl(), 'bottom-left')
map.on('style.load', () => {
  applyAppLayers(map, state)
  setOverlays(map, state.overlays)
  addHitLayers(map)
})
// near the borders of France, slope tiles are missing: not an error of this page
map.on('error', (e) => e.sourceId === 'slopes' || console.error('map error:', e.error?.message ?? e))
setupInteractions(map, () => state.lang)

// ---- controls (they act on the map only once the style is there: before that, the state is applied on style.load)
let ready = false
map.once('style.load', () => { ready = true })
const change = (apply) => {
  writeState()
  if (ready) apply()
}

for (const input of document.querySelectorAll('input[name=relief]')) {
  input.checked = input.value === state.relief
  input.onchange = () => { state.relief = input.value; change(() => setRelief(map, state.relief)) }
}
$('contours').checked = state.contours
$('contours').onchange = (e) => { state.contours = e.target.checked; change(() => setContours(map, state.contours)) }
$('terrain').checked = state.terrain
$('terrain').onchange = (e) => {
  state.terrain = e.target.checked
  change(() => {
    setTerrain(map, state.terrain)
    map.easeTo({ pitch: state.terrain ? 60 : 0 })
  })
}

for (const [group, label] of Object.entries(OVERLAYS)) {
  const chip = document.createElement('label')
  chip.innerHTML = `<input type="checkbox" value="${group}" /><span>${label}</span>`
  const input = chip.firstChild
  input.checked = state.overlays.includes(group)
  input.onchange = () => {
    state.overlays = [...$('overlays').querySelectorAll('input:checked')].map((i) => i.value)
    change(() => setOverlays(map, state.overlays))
  }
  $('overlays').append(chip)
}

for (const [code, label] of Object.entries(LANGUAGES)) $('lang').add(new Option(label, code))
$('lang').value = state.lang
$('lang').onchange = (e) => { state.lang = e.target.value; change(() => setMapLanguage(map, state.lang)) }

for (const view of VIEWS) {
  const button = document.createElement('button')
  button.type = 'button'
  button.textContent = view.name
  button.onclick = () => {
    const [zoom, lat, lng] = view.hash.split('/').map(Number)
    map.jumpTo({ center: [lng, lat], zoom })
    if (narrow.matches) setPanel(false)
  }
  $('views').append(button)
}

const compare = () => {
  const { lng, lat } = map.getCenter()
  $('compare').href = `https://cartes.app/?style=outdoors#${map.getZoom().toFixed(2)}/${lat.toFixed(5)}/${lng.toFixed(5)}`
}
map.on('moveend', compare)
compare()

// ---- panel: open beside the map on wide screens, a bottom sheet on demand on phones
const narrow = matchMedia('(max-width: 640px)')
function setPanel(open) {
  document.body.classList.toggle('panel-open', open)
  $('open').setAttribute('aria-expanded', String(open))
}
$('open').onclick = () => { setPanel(true); $('close').focus() }
$('close').onclick = () => { setPanel(false); $('open').focus() }
addEventListener('keydown', (e) => { if (e.key === 'Escape') setPanel(false) })
setPanel(!narrow.matches)
narrow.addEventListener('change', () => setPanel(!narrow.matches))

buildLegend($('legend'), spriteUrl).catch((error) => console.error('legend:', error))

// test hook (tests/site-test.mjs)
window.__map = map
