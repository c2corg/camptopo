// Rewrites label text-fields so they coalesce name:<lang> then name (handover §4.2).
const isGet = (e, test) =>
  Array.isArray(e) && e[0] === 'get' && typeof e[1] === 'string' && test(e[1])

export function nameExpr(lang) {
  return lang === 'local' ? ['get', 'name'] : ['coalesce', ['get', `name:${lang}`], ['get', 'name']]
}

// Matches Liberty's `["coalesce",["get","name_en"],["get","name"]]` and our own output
const isNameCoalesce = (e) =>
  Array.isArray(e) && e[0] === 'coalesce' && e.length === 3 &&
  isGet(e[1], (k) => k === 'name_en' || k.startsWith('name:')) && isGet(e[2], (k) => k === 'name')

// Matches Liberty's latin/nonlatin `case`
const isNonLatinCase = (e) =>
  Array.isArray(e) && e[0] === 'case' && Array.isArray(e[1]) && e[1][0] === 'has' && e[1][1] === 'name:nonlatin'

export function rewriteExpr(e, lang) {
  if (!Array.isArray(e)) return e
  if (isNameCoalesce(e) || isNonLatinCase(e)) return nameExpr(lang)
  return e.map((x) => rewriteExpr(x, lang))
}

/** Pure variant for a style JSON object (before setStyle). */
export function rewriteStyleLanguage(layers, lang) {
  for (const l of layers) {
    if (l.type === 'symbol' && l.layout?.['text-field']) l.layout['text-field'] = rewriteExpr(l.layout['text-field'], lang)
  }
}

/** Runtime variant: no style reload. */
export function setMapLanguage(map, lang) {
  for (const l of map.getStyle().layers) {
    if (l.type !== 'symbol' || l.id.startsWith('c2c-') || l.id.startsWith('contour')) continue
    const tf = map.getLayoutProperty(l.id, 'text-field')
    if (tf) map.setLayoutProperty(l.id, 'text-field', rewriteExpr(tf, lang))
  }
}
