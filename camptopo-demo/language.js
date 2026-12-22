// Label language: name:<lang>, falling back to the style's own expression (local name, or name:en for names written in
// a non-Latin script).
const isGet = (e, test) => Array.isArray(e) && e[0] === 'get' && typeof e[1] === 'string' && test(e[1])
const isLocalName = (e) => Array.isArray(e) && e[0] === 'case' && isGet(e[2], (k) => k === 'name') && isGet(e[3], (k) => k === 'name:en')
const isTranslatedName = (e) => Array.isArray(e) && e[0] === 'coalesce' && isGet(e[1], (k) => k.startsWith('name:')) && isLocalName(e[2])

export function translate(expression, lang) {
  if (!Array.isArray(expression)) return expression
  if (isLocalName(expression) || isTranslatedName(expression)) {
    const local = isLocalName(expression) ? expression : expression[2]
    return lang === 'local' ? local : ['coalesce', ['get', `name:${lang}`], local]
  }
  return expression.map((e) => translate(e, lang))
}

/** Before setStyle: rewrites the labels of a style object. */
export function translateStyle(style, lang) {
  for (const l of style.layers) {
    if (l.layout?.['text-field']) l.layout['text-field'] = translate(l.layout['text-field'], lang)
  }
}

/** On a live map, without reloading the style. */
export function setMapLanguage(map, lang) {
  for (const l of map.getStyle().layers) {
    const field = l.type === 'symbol' && l.layout?.['text-field']
    if (field) map.setLayoutProperty(l.id, 'text-field', translate(field, lang))
  }
}
