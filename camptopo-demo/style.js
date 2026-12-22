import { STYLE_URL, TILE_BASE } from './config.js'
import { translateStyle } from './language.js'

/** Fetches the style and applies what depends on the deployment: tile server, absolute URLs, language. */
export async function loadStyle(lang) {
  const styleUrl = new URL(STYLE_URL, document.baseURI)
  const response = await fetch(styleUrl)
  if (!response.ok) throw new Error(`style: HTTP ${response.status}`)
  const style = await response.json()
  // sprite and glyph URLs may be relative to the style file; keep the {placeholders} readable
  const absolute = (url) => new URL(url, styleUrl).href.replace(/%7B/g, '{').replace(/%7D/g, '}')
  style.sprite = absolute(style.sprite)
  style.glyphs = absolute(style.glyphs)
  for (const source of Object.values(style.sources)) {
    if (source.tiles) source.tiles = source.tiles.map((t) => t.replace(/^https:\/\/serveur\.cartes\.app\/zxy/, TILE_BASE))
  }
  translateStyle(style, lang)
  return style
}
