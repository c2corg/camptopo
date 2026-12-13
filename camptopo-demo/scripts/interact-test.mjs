// Needs `npm start` running. Exercises relief toggle, language switch, 3D terrain, hover popup; screenshots into screenshots/.
import { chromium } from 'playwright'
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
const errors = [], failed = []
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
page.on('pageerror', (e) => errors.push(e.message))
page.on('response', (r) => { if (r.status() >= 400) failed.push(r.status() + ' ' + r.url()) })
const idle = () => page.evaluate(() => new Promise((res) => { const m = window.__map; const c = () => (m.loaded() && !m.isMoving() ? res(1) : setTimeout(c, 250)); setTimeout(c, 400) }))
await page.goto('http://localhost:5180/camptopo-demo/#14/45.9/6.87', { waitUntil: 'domcontentloaded' })
await page.waitForFunction(() => window.__map); await idle()
// subclasses present in the poi layer + feature ids
console.log(await page.evaluate(() => {
  const m = window.__map
  const f = m.querySourceFeatures('openmaptiles', { sourceLayer: 'poi' })
  const c = {}; f.forEach((x) => { const k = x.properties.class + '/' + x.properties.subclass; c[k] = (c[k] || 0) + 1 })
  const p = m.querySourceFeatures('openmaptiles', { sourceLayer: 'mountain_peak' })
  return JSON.stringify({ poi: Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 40), peakSample: p.slice(0, 2).map((x) => [x.id, x.properties.class, x.properties.name, x.properties.ele]) })
}))
// hover popup on a hut (or a peak)
const target = await page.evaluate(() => {
  const m = window.__map
  const f = m.queryRenderedFeatures({ layers: ['c2c-hit-poi', 'c2c-hit-peaks'] }).find((x) => x.layer.id === 'c2c-hit-poi' && x.properties.subclass === 'alpine_hut') ??
    m.queryRenderedFeatures({ layers: ['c2c-hit-peaks'] })[0]
  const p = m.project(f.geometry.coordinates); return { x: p.x, y: p.y, n: f.properties.name, id: f.id, layer: f.layer.id }
})
console.log('target', target)
await page.mouse.move(target.x, target.y); await page.waitForTimeout(500)
console.log('popup:', await page.locator('.maplibregl-popup-content').innerText().catch(() => 'NONE'))
await page.screenshot({ path: 'screenshots/popup.png' })
await page.mouse.move(2, 790)
// language
await page.selectOption('#lang', 'en'); await page.waitForTimeout(1500)
console.log('text-field after en:', JSON.stringify(await page.evaluate(() => window.__map.getLayoutProperty('mountain_peak_label', 'text-field'))).slice(0, 160))
await page.selectOption('#lang', 'fr')
// slopes
await page.evaluate(() => { location.hash = '13/45.0/6.4' }); await page.selectOption('#relief', 'slopes'); await idle()
console.log('order:', await page.evaluate(() => window.__map.getStyle().layers.map((l) => l.id).filter((i) => ['slopes', 'hillshade', 'c2c-relief', 'water', 'road_minor', 'c2c-contours', 'contour_minor'].includes(i)).join(' > ')))
await page.screenshot({ path: 'screenshots/slopes.png' })
await page.selectOption('#relief', 'none'); await idle()
await page.screenshot({ path: 'screenshots/relief-none.png' })
// 3D
await page.selectOption('#relief', 'shadows'); await page.evaluate(() => { location.hash = '12/45.88/6.89' })
await page.check('#terrain'); await page.evaluate(() => window.__map.easeTo({ pitch: 65, bearing: 30, duration: 0 })); await idle()
await page.screenshot({ path: 'screenshots/terrain3d.png' })
console.log('errors', errors, 'failed', failed)
await browser.close()
