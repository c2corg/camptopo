// Single place to switch tile providers (handover §5: fallback to a self-hosted OFM planet.pmtiles).
export const TILE_URL = 'https://tiles.openfreemap.org/planet'

// Built by ../camptopo-styles/base; relative to the page, so the demo works from any sub-folder of a static server
export const STYLE_URL = '../camptopo-styles/base/dist/base.json'

export const DEM = {
  url: 'https://tiles.mapterhorn.com/{z}/{x}/{y}.webp',
  attribution: "<a href='https://mapterhorn.com/attribution'>© Mapterhorn</a>",
  maxzoom: 12,
}

export const SLOPES_URL =
  'https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=GEOGRAPHICALGRIDSYSTEMS.SLOPES.MOUNTAIN&STYLE=normal&TILEMATRIXSET=PM&FORMAT=image/png&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}'

// Reference views of handover §6 (hash format: zoom/lat/lng)
export const VIEWS = [
  { name: 'Chamonix', hash: '13/45.88/6.89' },
  { name: 'Écrins', hash: '13/44.93/6.29' },
  { name: 'Dolomites', hash: '13/46.51/11.82' },
  { name: 'Gavarnie', hash: '13/42.70/-0.01' },
  { name: 'Everest', hash: '11/27.95/86.85' },
  { name: 'Beuil', hash: '13/44.0963/6.9858' },
]
