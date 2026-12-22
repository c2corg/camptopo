// The single place to switch tile servers: cartes.app's server (used with their agreement) for this demo;
// a production deployment points it at its own cache.
export const TILE_BASE = 'https://serveur.cartes.app/zxy'

// Relative to the page: ../scripts/build-site.mjs puts the style there
export const STYLE_URL = './style/base.json'

export const DEM = {
  url: 'https://tiles.mapterhorn.com/{z}/{x}/{y}.webp',
  attribution: "<a href='https://mapterhorn.com/attribution'>© Mapterhorn</a>",
  maxzoom: 12,
}

// IGN slope classes, France only: `bounds` keeps the other parts of the world from asking for tiles that do not exist
export const SLOPES = {
  bounds: [-5.6, 41.2, 9.7, 51.2],
  url: 'https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=GEOGRAPHICALGRIDSYSTEMS.SLOPES.MOUNTAIN&STYLE=normal&TILEMATRIXSET=PM&FORMAT=image/png&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}',
  attribution: "<a href='https://geoservices.ign.fr/'>© IGN</a> (slopes)",
}

export const LANGUAGES = { local: 'Local names', fr: 'Français', en: 'English', de: 'Deutsch', it: 'Italiano', es: 'Español' }

export const OVERLAYS = { hiking: 'Hiking', mtb: 'MTB', bicycle: 'Cycling', ski: 'Ski' }

// Reference views (hash format: zoom/lat/lng)
export const VIEWS = [
  { name: 'Chamonix', hash: '13/45.88/6.89' },
  { name: 'Mont-Blanc', hash: '11/45.9/6.9' },
  { name: 'La Bérarde', hash: '14.6/44.93/6.29' },
  { name: 'Sella', hash: '14/46.51/11.82' },
  { name: 'Gavarnie', hash: '13/42.70/-0.01' },
  { name: 'Everest', hash: '11/27.95/86.85' },
  { name: 'Beuil', hash: '13/44.0963/6.9858' },
]
