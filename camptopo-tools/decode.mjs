// Decodes a vector tile read from stdin into JSON: { layer: { extent, features: [{ id, properties, geometry }] } }, with
// GeoJSON-like geometries in tile coordinates (y down). Usage: node decode.mjs mlt|mvt < tile
import { VectorTile } from '@mapbox/vector-tile'
import { decodeTile, GEOMETRY_TYPE } from '@maplibre/mlt'
import { PbfReader } from 'pbf'
import fs from 'node:fs'

const data = new Uint8Array(fs.readFileSync(0))
const xy = (ring) => ring.map((p) => [p.x, p.y])
const area = (ring) => ring.reduce((sum, [x, y], i) => {
  const [px, py] = ring.at(i - 1)
  return sum + (px - x) * (y + py)
}, 0)

/** rings of points -> a GeoJSON-like geometry; `kind` is point, line or polygon */
function geometry(kind, rings) {
  const parts = rings.map(xy)
  if (kind === 'point') {
    const points = parts.flat()
    return points.length === 1 ? { type: 'Point', coordinates: points[0] } : { type: 'MultiPoint', coordinates: points }
  }
  if (kind === 'line') {
    return parts.length === 1 ? { type: 'LineString', coordinates: parts[0] } : { type: 'MultiLineString', coordinates: parts }
  }
  // an outer ring turns like the first one, its holes the other way
  const polygons = []
  for (const ring of parts) {
    if (!polygons.length || Math.sign(area(ring)) === Math.sign(area(parts[0]))) polygons.push([ring])
    else polygons.at(-1).push(ring)
  }
  return polygons.length === 1 ? { type: 'Polygon', coordinates: polygons[0] } : { type: 'MultiPolygon', coordinates: polygons }
}

const MLT_KINDS = {
  [GEOMETRY_TYPE.POINT]: 'point', [GEOMETRY_TYPE.MULTIPOINT]: 'point', [GEOMETRY_TYPE.LINESTRING]: 'line',
  [GEOMETRY_TYPE.MULTILINESTRING]: 'line', [GEOMETRY_TYPE.POLYGON]: 'polygon', [GEOMETRY_TYPE.MULTIPOLYGON]: 'polygon',
}

const layers = {}
if (process.argv[2] === 'mlt') {
  for (const table of decodeTile(data)) {
    layers[table.name] = {
      extent: table.extent,
      features: table.getFeatures().map((f) => ({
        id: f.id, properties: f.properties, geometry: geometry(MLT_KINDS[f.geometry.type], f.geometry.coordinates),
      })),
    }
  }
} else {
  const tile = new VectorTile(new PbfReader(data))
  for (const [name, layer] of Object.entries(tile.layers)) {
    const features = []
    for (let i = 0; i < layer.length; i++) {
      const f = layer.feature(i)
      features.push({ id: f.id, properties: f.properties, geometry: geometry([, 'point', 'line', 'polygon'][f.type], f.loadGeometry()) })
    }
    layers[name] = { extent: layer.extent, features }
  }
}
process.stdout.write(JSON.stringify(layers, (_, v) => (typeof v === 'bigint' ? Number(v) : v)))
