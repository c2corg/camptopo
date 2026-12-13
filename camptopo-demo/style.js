import { STYLE_URL, TILE_URL } from './config.js'
import { rewriteStyleLanguage } from './language.js'

/** Fetches the style and applies the deployment-specific values (tile URL, absolute sprite URL, language). */
export async function loadStyle(lang) {
  const styleUrl = new URL(STYLE_URL, document.baseURI).href
  const style = await (await fetch(styleUrl)).json()
  style.sources.openmaptiles.url = TILE_URL
  // Sprite URLs are relative to the style file
  style.sprite = style.sprite.map((s) => ({ ...s, url: new URL(s.url, styleUrl).href }))
  rewriteStyleLanguage(style.layers, lang)
  return style
}
