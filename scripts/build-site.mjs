// Assembles the self-contained static site into _site/ (what GitHub Pages serves): the demo at the root, the style and
// its sprite under style/, the glyphs under fonts/, the two libraries under vendor/. All URLs are relative, except in
// the published style when SITE_URL is set (e.g. SITE_URL=https://example.org/camptopo/), so that third parties can use
// it directly: MapLibre needs absolute sprite and glyph URLs.
// Usage: npm run site   (after `npm run setup`)
import fs from 'node:fs'
import path from 'node:path'

const root = path.join(import.meta.dirname, '..')
const site = path.join(root, '_site')
const demo = path.join(root, 'camptopo-demo')
const base = path.join(root, 'camptopo-styles/base')
const copy = (from, to) => {
  fs.mkdirSync(path.dirname(path.join(site, to)), { recursive: true })
  fs.cpSync(from, path.join(site, to), { recursive: true })
}

fs.rmSync(site, { recursive: true, force: true })
for (const file of fs.readdirSync(demo)) {
  if (file === 'index.html' || file === 'style.css' || file.endsWith('.js')) copy(path.join(demo, file), file)
}

const modules = path.join(demo, 'node_modules')
for (const file of ['maplibre-gl.mjs', 'maplibre-gl-worker.mjs', 'maplibre-gl.css']) {
  copy(path.join(modules, 'maplibre-gl/dist', file), `vendor/maplibre-gl/${file}`)
}
copy(path.join(modules, 'maplibre-gl/LICENSE.txt'), 'vendor/maplibre-gl/LICENSE.txt')
copy(path.join(modules, 'maplibre-contour/dist/index.mjs'), 'vendor/maplibre-contour/index.mjs')
copy(path.join(modules, 'maplibre-contour/LICENSE'), 'vendor/maplibre-contour/LICENSE')

copy(path.join(base, 'dist/sprites'), 'style/sprites')
copy(path.join(base, 'fonts'), 'fonts')
copy(path.join(base, 'icons/LICENSES.md'), 'style/sprites/LICENSES.md')
copy(path.join(root, 'LICENSE'), 'LICENSE')

const style = JSON.parse(fs.readFileSync(path.join(base, 'dist/base.json'), 'utf8'))
const siteUrl = process.env.SITE_URL && process.env.SITE_URL.replace(/\/*$/, '/') // unset or empty: relative
if (siteUrl) {
  style.sprite = `${siteUrl}style/sprites/camptopo`
  style.glyphs = `${siteUrl}fonts/{fontstack}/{range}.pbf`
}
fs.writeFileSync(path.join(site, 'style/base.json'), JSON.stringify(style))

const size = (dir) => fs.readdirSync(dir, { withFileTypes: true })
  .reduce((n, e) => n + (e.isDirectory() ? size(path.join(dir, e.name)) : fs.statSync(path.join(dir, e.name)).size), 0)
console.log(`_site: ${(size(site) / 1e6).toFixed(1)} MB${siteUrl ? `, published at ${siteUrl}` : ', relative URLs'}`)
