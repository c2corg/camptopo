// The legend: line swatches, and symbols cut out of the style's sprite.
const LINES = [
  ['Path, no difficulty set', '#6a3a26', '6 2'],
  ['T1 hiking', '#a86400', '6 2'],
  ['T2–T3 mountain hiking', '#c5251c', '6 2'],
  ['T4 alpine hiking', '#1b5fc4', '6 2'],
  ['T5–T6 demanding alpine', '#76278f', '6 2'],
  ['Track', '#8a6b47', '10 3'],
  ['Via ferrata', '#3b0d0d', '2 2'],
  ['Lift', '#2b2b2b', ''],
  ['Ski touring route (ski overlay)', '#c2255c', '6 3'],
]
const PISTES = [['Novice', '#2b8a3e'], ['Easy', '#1c64c9'], ['Intermediate', '#d6332a'], ['Advanced', '#151515'], ['Freeride', '#e8710a']]
const SYMBOLS = {
  'alpine-hut': 'Mountain hut',
  bivouac: 'Bivouac',
  shelter: 'Shelter',
  campsite: 'Campsite',
  peak: 'Peak',
  saddle: 'Saddle, pass',
  'drinking-water': 'Drinking water',
  viewpoint: 'Viewpoint',
  climbing: 'Climbing',
  cave: 'Cave',
  guidepost: 'Guidepost',
  station: 'Train station',
}

export async function buildLegend(list, spriteUrl) {
  const item = (swatch, label) => {
    const li = document.createElement('li')
    li.append(swatch, label)
    list.append(li)
  }
  const line = (colour, dash) => {
    const span = document.createElement('span')
    span.className = 'swatch'
    span.innerHTML = `<svg width="30" height="8" aria-hidden="true"><line x1="0" y1="4" x2="30" y2="4" stroke="${colour}" stroke-width="2.5" stroke-dasharray="${dash}"/></svg>`
    return span
  }
  for (const [label, colour, dash] of LINES) item(line(colour, dash), label)
  const pistes = document.createElement('li')
  pistes.className = 'pistes'
  pistes.append('Pistes:')
  for (const [label, colour] of PISTES) {
    const b = document.createElement('b')
    b.style.color = colour
    b.textContent = label
    pistes.append(b)
  }
  list.append(pistes)

  const [index, png] = await Promise.all([
    fetch(`${spriteUrl}@2x.json`).then((r) => r.json()),
    createImageBitmap(await (await fetch(`${spriteUrl}@2x.png`)).blob()),
  ])
  for (const [name, label] of Object.entries(SYMBOLS)) {
    const icon = index[name]
    if (!icon) continue
    const canvas = document.createElement('canvas')
    canvas.width = icon.width
    canvas.height = icon.height
    canvas.getContext('2d').drawImage(png, icon.x, icon.y, icon.width, icon.height, 0, 0, icon.width, icon.height)
    canvas.style.width = `${icon.width / icon.pixelRatio}px`
    const span = document.createElement('span')
    span.className = 'swatch'
    span.append(canvas)
    item(span, label)
  }
}
