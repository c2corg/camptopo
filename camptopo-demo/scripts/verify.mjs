// Usage: node scripts/verify.mjs [baseUrl]   (`npm start` must be running)
// Loads each reference view (+ z-2/z+2 for Chamonix), waits for idle, screenshots, reports console errors and 4xx/5xx.
import { chromium } from 'playwright'
import fs from 'node:fs'
const base = process.argv[2] ?? 'http://localhost:5180/camptopo-demo/'
const views = [
  ['chamonix', '13/45.88/6.89'], ['chamonix-z11', '11/45.88/6.89'], ['chamonix-z15', '15/45.88/6.89'],
  ['ecrins', '13/44.93/6.29'], ['dolomites', '13/46.51/11.82'], ['gavarnie', '13/42.70/-0.01'],
  ['everest', '11/27.95/86.85'], ['beuil', '13/44.0963/6.9858'],
]
fs.mkdirSync('screenshots', { recursive: true })
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
const errors = [], failed = []
let tiles = 0, bytes = 0
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
page.on('response', async (r) => {
  if (r.status() >= 400) failed.push(`${r.status()} ${r.url()}`)
  if (/\.(pbf|webp|png)/.test(r.url())) { tiles++; bytes += Number(r.headers()['content-length'] ?? 0) }
})
const idle = () => page.evaluate(() => new Promise((res) => {
  const m = window.__map
  const check = () => (m.loaded() && !m.isMoving() ? res(true) : setTimeout(check, 250))
  m.once('idle', () => setTimeout(check, 300))
  check()
}))
await page.goto(base + '#' + views[0][1], { waitUntil: 'domcontentloaded' })
await page.waitForFunction(() => window.__map)
for (const [name, hash] of views) {
  const t0 = Date.now(); const n0 = tiles
  await page.evaluate((h) => { location.hash = h }, hash)
  await page.waitForTimeout(500)
  await idle()
  await page.screenshot({ path: `screenshots/${name}.png` })
  console.log(`${name} ${hash}: idle in ${Date.now() - t0} ms, ${tiles - n0} tile requests`)
}
console.log(`total tiles ${tiles}, ~${(bytes / 1024).toFixed(0)} KiB (content-length only)`)
console.log('console errors:', errors.length); errors.forEach((e) => console.log('  ', e))
console.log('failed requests:', failed.length); failed.forEach((e) => console.log('  ', e))
await browser.close()
