// End-to-end check of the assembled site (_site/), served under /camptopo/ as on GitHub Pages: no console error, failed
// request or missing image on the reference views; popups; controls and URL state; phone layout; the published style
// used by a page of another origin. Tiles are cached in .tilecache/ (see browser.mjs).
// Usage: npm test            (needs Playwright and its Chromium)
//        SHOTS=dir npm test  (screenshots, default tests/screenshots/)
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { VIEWS } from '../camptopo-demo/config.js'
import { serve } from '../scripts/serve.mjs'
import { launch, openPage, settled } from './browser.mjs'

const root = path.join(import.meta.dirname, '..')
const shots = process.env.SHOTS ?? path.join(import.meta.dirname, 'screenshots')
fs.mkdirSync(shots, { recursive: true })
const slug = (name) => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-')

let failures = 0
function check(name, ok, detail = '') {
  if (!ok) failures++
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `: ${detail}` : ''}`)
}
async function clean(name, { page, problems }) {
  const missing = await page.evaluate(() => [...new Set(window.__missingImages)])
  check(`${name}: no error, failed request or missing image`, !problems.length && !missing.length,
    [...problems, ...missing.map((m) => `missing image ${m}`)].slice(0, 6).join(' | '))
}

const { server, url } = await serve()
const browser = await launch()
async function open(hashAndQuery = '', options) {
  const tab = await openPage(browser, options)
  await tab.page.goto(url + hashAndQuery)
  await settled(tab.page)
  return tab
}
async function step(name, run) {
  try {
    await run()
  } catch (error) {
    check(name, false, error.message.split('\n')[0])
  }
}

// ---- reference views, three at a time
const queue = [...VIEWS]
await Promise.all([0, 1, 2].map(async () => {
  for (let view; (view = queue.shift());) {
    await step(view.name, async () => {
      const tab = await open(`#${view.hash}`)
      await tab.page.screenshot({ path: path.join(shots, `${slug(view.name)}.png`) })
      await clean(view.name, tab)
      await tab.context.close()
    })
  }
}))

// ---- popups
/** The on-screen position of a feature of a hit layer, clear of the panel and controls. */
const locate = (page, layer) => page.evaluate((id) => {
  const map = window.__map
  return map.queryRenderedFeatures({ layers: [id] })
    .filter((f) => f.properties.name)
    .map((f) => ({ ...map.project(f.geometry.coordinates), name: f.properties.name }))
    .find((p) => p.x > 300 && p.x < innerWidth - 80 && p.y > 60 && p.y < innerHeight - 60)
}, layer)
for (const [view, layer, kind] of [['14.6/44.93/6.29', 'c2c-hit-poi-hut', 'Mountain hut'], ['14/46.51/11.82', 'c2c-hit-mountain-peak', 'Peak']]) {
  await step(`popup ${kind}`, async () => {
    const tab = await open(`#${view}`)
    const target = await locate(tab.page, layer)
    if (!target) throw new Error(`no ${kind} on screen`)
    await tab.page.mouse.move(target.x, target.y)
    await tab.page.waitForTimeout(300)
    const cursor = await tab.page.evaluate(() => window.__map.getCanvas().style.cursor)
    await tab.page.mouse.click(target.x, target.y)
    const popup = tab.page.locator('.maplibregl-popup-content')
    await popup.waitFor({ timeout: 10000 })
    const text = await popup.innerText()
    const link = await popup.locator('a').getAttribute('href', { timeout: 2000 }).catch(() => null)
    check(`popup ${kind}`, cursor === 'pointer' && text.includes(kind) && text.includes(target.name),
      `${text.replace(/\n+/g, ' / ')}; ${link}`)
    check(`popup ${kind}: OpenStreetMap link`, /^https:\/\/www\.openstreetmap\.org\/(node|way|relation)\/\d+$/.test(link ?? ''), link)
    await tab.page.screenshot({ path: path.join(shots, `popup-${slug(kind)}.png`) })
    await clean(`popup ${kind}`, tab)
    await tab.context.close()
  })
}

// ---- controls and URL state
const state = (page) => page.evaluate(() => {
  const map = window.__map
  const visible = (id) => map.getLayoutProperty(id, 'visibility') !== 'none'
  return {
    hillshade: !!map.getLayer('hillshade'), slopes: !!map.getLayer('slopes'), contours: !!map.getLayer('contour-major'),
    terrain: !!map.getTerrain(), ski: visible('route-ski-piste'), hiking: visible('route-hiking'),
    english: JSON.stringify(map.getLayoutProperty('mountain-peak', 'text-field')).includes('["coalesce",["get","name:en"]'),
    checked: document.querySelector('input[name=relief]:checked').value,
    query: location.search, hash: location.hash, compare: document.getElementById('compare').href,
  }
})
await step('controls', async () => {
  const tab = await open('#13/45.88/6.89')
  const { page } = tab
  const before = await state(page)
  check('defaults', before.hillshade && !before.slopes && before.contours && !before.terrain && !before.ski && !before.english && !before.query, JSON.stringify(before))
  await page.getByText('Slopes', { exact: true }).click()
  await page.getByLabel('Contours').uncheck()
  await page.getByLabel('3D terrain').check()
  await page.locator('#overlays').getByText('Ski', { exact: true }).click()
  await page.getByLabel('Labels').selectOption('en')
  await settled(page)
  const after = await state(page)
  check('toggles act on the map', !after.hillshade && after.slopes && !after.contours && after.terrain && after.ski && !after.hiking && after.english, JSON.stringify(after))
  check('toggles are in the URL', after.query === '?relief=slopes&contours=0&terrain=1&overlays=ski&lang=en', after.query)
  await page.locator('#views').getByText('Sella').click()
  await settled(page)
  const moved = await state(page)
  check('reference view', moved.hash.startsWith('#14/46.51/11.82'), moved.hash)
  check('compare link follows the view', moved.compare === 'https://cartes.app/?style=outdoors#14.00/46.51000/11.82000', moved.compare)
  await page.locator('#legend-box summary').click()
  check('legend', (await page.locator('#legend li').count()) > 15 && (await page.locator('#legend canvas').count()) >= 10)
  await page.screenshot({ path: path.join(shots, 'controls.png') })
  await clean('controls', tab)
  const link = page.url().slice(url.length)
  await tab.context.close()

  const copy = await open(link)
  const restored = await state(copy.page)
  check('a shared link restores the view and the options',
    !restored.hillshade && restored.slopes && !restored.contours && restored.terrain && restored.ski && restored.english &&
    restored.checked === 'slopes' && restored.hash.startsWith('#14/46.51/11.82'), JSON.stringify(restored))
  await clean('shared link', copy)
  await copy.context.close()
})

// ---- phone
await step('phone', async () => {
  const tab = await open('#13/45.88/6.89', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  const { page } = tab
  check('phone: panel closed, button shown', !(await page.locator('#panel').isVisible()) && (await page.locator('#open').isVisible()))
  await page.screenshot({ path: path.join(shots, 'phone.png') })
  await page.locator('#open').tap()
  check('phone: panel opens', await page.locator('#panel').isVisible())
  await page.screenshot({ path: path.join(shots, 'phone-panel.png') })
  await page.locator('#views').getByText('La Bérarde').tap()
  check('phone: picking a view closes the panel', !(await page.locator('#panel').isVisible()))
  await settled(page)
  check('phone: no horizontal scroll', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await clean('phone', tab)
  await tab.context.close()
})

await browser.close()
server.close()

// ---- the published style, used as is by a page of another origin (needs SITE_URL at build time)
await step('third party', async () => {
  const published = await serve()
  const elsewhere = await serve()
  const other = elsewhere.url.replace('localhost', '127.0.0.1')
  const build = (env) => execFileSync(process.execPath, [path.join(root, 'scripts/build-site.mjs')], { env: { ...process.env, ...env }, stdio: 'pipe' })
  build({ SITE_URL: published.url })
  const chromium = await launch()
  try {
    const tab = await openPage(chromium)
    await tab.page.goto(`${other}style/base.json`)
    await tab.page.setContent(`<!doctype html><link rel="stylesheet" href="${other}vendor/maplibre-gl/maplibre-gl.css">
      <div id="map" style="width:800px;height:600px"></div>
      <script type="module">
        import * as maplibregl from '${other}vendor/maplibre-gl/maplibre-gl.mjs'
        maplibregl.setWorkerUrl('${other}vendor/maplibre-gl/maplibre-gl-worker.mjs')
        window.__map = new maplibregl.Map({ container: 'map', style: '${published.url}style/base.json', center: [6.29, 44.93], zoom: 14.6 })
      </script>`)
    await settled(tab.page)
    const icons = await tab.page.evaluate(() => window.__map.hasImage('alpine-hut'))
    check('third party: the published style loads its sprite', icons)
    await clean('third party', tab)
    await tab.context.close()
  } finally {
    await chromium.close()
    published.server.close()
    elsewhere.server.close()
    build({ SITE_URL: '' })
  }
})

console.log(failures ? `${failures} FAILED` : 'all passed', `(screenshots: ${shots})`)
process.exit(failures ? 1 : 0)
