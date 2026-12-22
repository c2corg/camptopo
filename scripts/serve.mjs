// Serves _site/ under /camptopo/, the sub-path GitHub Pages uses, so that absolute URLs that would break there also
// break here. Usage: npm start   (PORT=5180)
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'

const PREFIX = '/camptopo/'
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.pbf': 'application/x-protobuf', '.md': 'text/plain; charset=utf-8',
}

export function serve(dir = path.join(import.meta.dirname, '../_site'), port = 0) {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost')
    if (!url.pathname.startsWith(PREFIX)) {
      res.writeHead(url.pathname === '/' || url.pathname === '/camptopo' ? 302 : 404, { location: PREFIX + url.search })
      return res.end()
    }
    let file = path.join(dir, decodeURIComponent(url.pathname.slice(PREFIX.length)))
    if (!file.startsWith(dir)) file = dir
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html')
    if (!fs.existsSync(file)) {
      res.writeHead(404)
      return res.end()
    }
    res.writeHead(200, {
      'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream',
      'access-control-allow-origin': '*', 'cache-control': 'no-cache',
    })
    res.end(fs.readFileSync(file))
  })
  return new Promise((resolve) => server.listen(port, () => resolve({ server, url: `http://localhost:${server.address().port}${PREFIX}` })))
}

if (import.meta.filename === process.argv[1]) {
  const { url } = await serve(undefined, Number(process.env.PORT ?? 5180))
  console.log(url)
}
