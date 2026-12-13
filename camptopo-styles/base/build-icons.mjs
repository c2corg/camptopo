// Builds icons/*.svg (15x15, white disc + coloured CC0 glyph) from Temaki/Maki, then spreet makes the sprite.
import fs from 'node:fs'
import path from 'node:path'
const root = import.meta.dirname
const T = 'node_modules/@rapideditor/temaki/icons/'
const M = 'node_modules/maki/icons/'
const icons = {
  alpine_hut: [T + 'hut.svg', '#b0533c'],
  wilderness_hut: [T + 'sleep_shelter.svg', '#b0533c'],
  saddle: [T + 'saddle.svg', '#6b4f2a'],
  climbing: [T + 'climbing.svg', '#444444'],
  spring: [T + 'water_tap_drinkable.svg', '#1d6fb8'],
  viewpoint: [T + 'viewpoint.svg', '#2f7d32'],
  water_point: [M + 'drinking-water-15.svg', '#1d6fb8'],
  shelter: [M + 'shelter-15.svg', '#b0533c'],
}
fs.mkdirSync(path.join(root, 'icons'), { recursive: true })
for (const [name, [file, color]] of Object.entries(icons)) {
  const src = fs.readFileSync(path.join(root, file), 'utf8')
  const vb = src.match(/viewBox="([^"]+)"/)[1]
  const inner = src.replace(/<\?xml[^>]*>/, '').replace(/<!DOCTYPE[^>]*>/, '').replace(/<!--[\s\S]*?-->/g, '').replace(/<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').replace(/<title>.*?<\/title>/, '')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 15 15"><circle cx="7.5" cy="7.5" r="7.2" fill="#fff" fill-opacity="0.85" stroke="${color}" stroke-width="0.6"/><svg x="2.5" y="2.5" width="10" height="10" viewBox="${vb}" fill="${color}">${inner}</svg></svg>`
  fs.writeFileSync(path.join(root, 'icons', name + '.svg'), svg)
}
console.log('icons:', Object.keys(icons).join(' '))
