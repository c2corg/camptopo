// Headless Chromium for the checks, with every third-party tile cached on disk (.tilecache/, gitignored): the tile
// servers see each tile once, however often the tests run.
import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { promisify } from 'node:util'

// Playwright from a local or a global install
const { chromium } = createRequire(import.meta.url)('playwright')
const CACHE = path.join(import.meta.dirname, '../.tilecache')
const THIRD_PARTIES = /^https:\/\/(serveur\.cartes\.app|tiles\.mapterhorn\.com|data\.geopf\.fr)\//
const run = promisify(execFile)

export const launch = () => chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] })

async function download(url, file) {
  const temporary = `${file}.${process.pid}.tmp`
  const { stdout } = await run('curl', ['-sS', '--max-time', '40', '--compressed', '-A', 'camptopo-tests/0.2', '-o', temporary,
    '-w', '%{http_code} %{content_type}', url])
  const [status, ...type] = stdout.trim().split(' ')
  const meta = { status: Number(status), type: type.join(' ') || 'application/octet-stream' }
  fs.renameSync(temporary, file)
  fs.writeFileSync(`${file}.json`, JSON.stringify(meta))
  return meta
}

/** A page whose console errors, page errors, failed requests and missing images are collected in `problems`. */
export async function openPage(browser, options = {}) {
  fs.mkdirSync(CACHE, { recursive: true })
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, ...options })
  const problems = []
  const requests = []
  const pending = new Map()
  await context.route(THIRD_PARTIES, async (route) => {
    const url = route.request().url()
    const file = path.join(CACHE, createHash('sha1').update(url).digest('hex'))
    try {
      if (!pending.has(file) && !fs.existsSync(`${file}.json`)) pending.set(file, download(url, file))
      await pending.get(file)
      const meta = JSON.parse(fs.readFileSync(`${file}.json`, 'utf8'))
      requests.push(url)
      if (meta.status >= 400) problems.push(`HTTP ${meta.status} ${url}`)
      await route.fulfill({
        status: meta.status, contentType: meta.type, body: fs.readFileSync(file),
        headers: { 'access-control-allow-origin': '*' },
      })
    } catch (error) {
      problems.push(`${url}: ${error.message.split('\n')[0]}`)
      await route.abort().catch(() => {})
    }
  })
  const page = await context.newPage()
  page.on('console', (m) => {
    if (m.type() === 'error') problems.push(`console: ${m.text()}`)
    if (m.type() === 'warning' && /image.*could not be loaded|styleimagemissing/i.test(m.text())) problems.push(`warning: ${m.text()}`)
  })
  page.on('pageerror', (e) => problems.push(`page error: ${e.message}`))
  page.on('response', (r) => { if (r.status() >= 400 && !THIRD_PARTIES.test(r.url())) problems.push(`HTTP ${r.status()} ${r.url()}`) })
  page.on('requestfailed', (r) => {
    // MapLibre cancels tile requests that the view no longer needs
    if (r.failure()?.errorText !== 'net::ERR_ABORTED') problems.push(`failed: ${r.url()} ${r.failure()?.errorText}`)
  })
  await context.addInitScript(() => {
    window.__missingImages = []
  })
  return { context, page, problems, requests }
}

/** Waits for the map to have loaded and rendered everything in view. */
export async function settled(page, timeout = 60000) {
  await page.waitForFunction(() => window.__map, null, { timeout })
  await page.evaluate(() => {
    if (window.__watching) return
    window.__watching = true
    window.__map.on('styleimagemissing', (e) => window.__missingImages.push(e.id))
  })
  await page.waitForTimeout(400)
  await page.waitForFunction(() => {
    const m = window.__map
    return m.isStyleLoaded() && m.areTilesLoaded() && !m.isMoving()
  }, null, { timeout, polling: 300 })
  await page.waitForTimeout(1200)
}
