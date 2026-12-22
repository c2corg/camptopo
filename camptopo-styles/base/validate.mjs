// Validates dist/base.json against the MapLibre style specification (exit code 1 on any error).
import fs from 'node:fs'
import path from 'node:path'
import { validateStyleMin } from '@maplibre/maplibre-gl-style-spec'

const file = path.resolve(process.argv[2] ?? path.join(import.meta.dirname, 'dist/base.json'))
const errors = validateStyleMin(JSON.parse(fs.readFileSync(file, 'utf8')))
for (const e of errors) console.error(e.message)
console.log(`${path.basename(file)}: ${errors.length} error(s)`)
process.exit(errors.length ? 1 : 0)
