// Builds the `camptopo` sprite (dist/sprites/camptopo{,@2x}.{png,json}) from CC0 glyphs (Temaki, Maki), our own drawings
// (icons/own) and our own fill/line patterns (patterns). Pure JS (resvg), no external binary. Licences: icons/LICENSES.md.
// Re-run: npm run icons
import fs from 'node:fs'
import path from 'node:path'
import { Resvg } from '@resvg/resvg-js'

const root = import.meta.dirname
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8')
const temaki = (n) => `node_modules/@rapideditor/temaki/icons/${n}.svg`
const maki = (n) => `node_modules/maki/icons/${n}-15.svg`
const own = (n) => `icons/own/${n}.svg`

/** Glyph content and viewBox of a source SVG. */
function glyph(file) {
  const src = read(file)
  const viewBox = src.match(/viewBox="([^"]+)"/)[1]
  const inner = src
    .replace(/<\?xml[^>]*>|<!DOCTYPE[^>]*>|<!--[\s\S]*?-->/g, '')
    .replace(/<(metadata|title)\b[\s\S]*?<\/\1>/g, '')
    .replace(/<sodipodi:namedview\b[^>]*\/>|<sodipodi:namedview\b[\s\S]*?<\/sodipodi:namedview>/g, '')
    .replace(/<defs\b[^>]*\/>|<defs\b[\s\S]*?<\/defs>/g, '')
    .replace(/<svg[\s\S]*?>/, '')
    .replace(/<\/svg>\s*$/, '')
    .replace(/\s(inkscape|sodipodi):[\w-]+="[^"]*"/g, '')
  // glyph files are drawn in one colour that we set ourselves (but keep the colours of our own drawings)
  const mono = file.startsWith('node_modules/') ? inner.replace(/\s(style|fill)="[^"]*"/g, '') : inner
  return { viewBox, inner: mono }
}
const nest = ({ viewBox, inner }, x, y, size, fill) =>
  `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="${viewBox}" fill="${fill}">${inner}</svg>`

/** Solid coloured badge with a white glyph: the things one looks for first (huts, bivouacs). */
const badge = (file, color) => ({
  w: 21, h: 21,
  body: `<rect x="1" y="1" width="19" height="19" rx="6" fill="${color}" stroke="#fff" stroke-width="1.6"/>${nest(glyph(file), 4.25, 4, 12.5, '#fff')}`,
})
/** White disc with a coloured glyph: secondary mountain POIs. */
const disc = (file, color, d = 16) => ({
  w: d, h: d,
  body: `<circle cx="${d / 2}" cy="${d / 2}" r="${d / 2 - 0.7}" fill="#fff" fill-opacity="0.92" stroke="${color}" stroke-width="1"/>${nest(glyph(file), d * 0.19, d * 0.19, d * 0.62, color)}`,
})
/** Bare glyph with a white outline: quiet urban and transport POIs. */
const bare = (file, color, d = 13) => {
  const g = glyph(file)
  const outlined = { viewBox: g.viewBox, inner: `<g stroke="#fff" stroke-width="2.6" stroke-linejoin="round">${g.inner}</g><g>${g.inner}</g>` }
  return { w: d, h: d, body: nest(outlined, 1.2, 1.2, d - 2.4, color) }
}
/** A file drawn as is, at the size it declares (our own icons and patterns). */
const asIs = (file) => {
  const src = read(file)
  const [w, h] = ['width', 'height'].map((a) => Number(src.match(new RegExp(`<svg[^>]*\\s${a}="(\\d+)"`))[1]))
  const { viewBox, inner } = glyph(file)
  return { w, h, body: `<svg width="${w}" height="${h}" viewBox="${viewBox}">${inner}</svg>` }
}

const HUT = '#a5281b'
const images = {
  'alpine-hut': badge(temaki('hut'), HUT),
  bivouac: badge(temaki('sleep_shelter'), '#8a4b2a'),
  shelter: disc(maki('shelter'), HUT),
  campsite: disc(maki('campsite'), '#2e7d32'),
  saddle: disc(temaki('saddle'), '#5b4330', 14),
  climbing: disc(temaki('climbing'), '#37474f'),
  viewpoint: disc(temaki('viewpoint'), '#6d4c41'),
  'drinking-water': disc(maki('drinking-water'), '#1565c0', 15),
  cave: disc(own('cave'), '#37474f', 14),
  guidepost: disc(own('guidepost'), '#7a5a00', 13),
  peak: asIs(own('peak')),
  'peak-major': asIs(own('peak-major')),
  volcano: bare(maki('volcano'), '#8d2f1f', 14),
  station: disc(maki('rail'), '#5e4b8b', 15),
  'lift-station': bare(maki('aerialway'), '#2b2b2b'),
  'lift-tick': asIs(own('lift-tick')),
  bus: bare(maki('bus'), '#6a5a96', 12),
  parking: bare(maki('parking'), '#2f5f9e'),
  toilets: bare(maki('toilet'), '#4f5f70'),
  information: bare(maki('information'), '#6b5020'),
  restaurant: bare(maki('restaurant'), '#8a5a2b'),
  cafe: bare(maki('cafe'), '#8a5a2b'),
  bar: bare(maki('bar'), '#8a5a2b'),
  grocery: bare(maki('grocery'), '#7a4a86'),
  pharmacy: bare(maki('pharmacy'), '#2e7d32'),
  hospital: bare(maki('hospital'), '#b00020'),
  fuel: bare(maki('fuel'), '#5f5f5f'),
  museum: bare(maki('museum'), '#6d4c41'),
  castle: bare(maki('castle'), '#6d4c41'),
  'place-of-worship': bare(maki('religious-christian'), '#6d4c41'),
  airport: bare(maki('airport'), '#2f5f9e', 15),
  dot: { w: 6, h: 6, body: '<circle cx="3" cy="3" r="2.2" fill="#6b625a" stroke="#fff" stroke-width="1"/>' },
}
for (const f of fs.readdirSync(path.join(root, 'patterns')).sort()) images[`pattern-${f.replace('.svg', '')}`] = asIs(`patterns/${f}`)

// Shelf packing, 1 px of padding between images so that antialiasing does not bleed
const WIDTH = 256
const placed = {}
let x = 0, y = 0, shelf = 0
for (const [name, img] of Object.entries(images).sort((a, b) => b[1].h - a[1].h || a[0].localeCompare(b[0]))) {
  if (x + img.w > WIDTH) { x = 0; y += shelf + 1; shelf = 0 }
  placed[name] = { x, y, width: img.w, height: img.h }
  x += img.w + 1
  shelf = Math.max(shelf, img.h)
}
const height = y + shelf
const atlas = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${height}">${Object.entries(placed)
  .map(([name, p]) => `<svg x="${p.x}" y="${p.y}" width="${p.width}" height="${p.height}">${images[name].body}</svg>`)
  .join('')}</svg>`

const out = path.join(root, 'dist/sprites')
fs.mkdirSync(out, { recursive: true })
for (const [suffix, pixelRatio] of [['', 1], ['@2x', 2]]) {
  const png = new Resvg(atlas, { fitTo: { mode: 'zoom', value: pixelRatio }, font: { loadSystemFonts: false } }).render().asPng()
  const json = Object.fromEntries(Object.entries(placed).sort(([a], [b]) => a.localeCompare(b)).map(([name, p]) =>
    [name, { x: p.x * pixelRatio, y: p.y * pixelRatio, width: p.width * pixelRatio, height: p.height * pixelRatio, pixelRatio }]))
  fs.writeFileSync(path.join(out, `camptopo${suffix}.png`), png)
  fs.writeFileSync(path.join(out, `camptopo${suffix}.json`), JSON.stringify(json, null, 1) + '\n')
}
console.log(`sprite: ${Object.keys(images).length} images, ${WIDTH}x${height}`)
