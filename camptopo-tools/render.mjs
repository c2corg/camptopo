// Render a MapLibre style for one XYZ tile. Usage:
//   node render.mjs --style <url|file> --z Z --x X --y Y --size 512 --ratio 1 --out file.png [--root <dir for "/..." URLs of a local style>]
// The map is centred on the tile centre at zoom Z with a 512 css-px viewport, i.e. it shows
// exactly the 512-px-tile footprint (z/x/y). --size sets the output px (pixelRatio = size/512).
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const a = {};
for (let i = 2; i < process.argv.length; i += 2) a[process.argv[i].replace(/^--/, '')] = process.argv[i + 1];
const z = +a.z, x = +a.x, y = +a.y, size = +(a.size || 512);
const timeout = +(a.timeout || 90) * 1000;
if (!a.style || !a.out || [z, x, y].some(Number.isNaN)) { console.error('need --style --z --x --y --out'); process.exit(2); }

const n = 2 ** z;
const lon = ((x + 0.5) / n) * 360 - 180;
const lat = (Math.atan(Math.sinh(Math.PI * (1 - (2 * (y + 0.5)) / n))) * 180) / Math.PI;

let style = a.style;
let styleDir = null;
let webRoot = null;
if (!/^https?:\/\//.test(style)) {
  styleDir = path.dirname(path.resolve(style));
  // Root-relative URLs ("/sprites/x") resolve against --root, default: parent of the style folder (static-site layout)
  webRoot = path.resolve(a.root ?? path.dirname(styleDir));
  style = JSON.parse(fs.readFileSync(style, 'utf8'));
}

const dist = path.join(here, 'node_modules/maplibre-gl/dist');
const html = `<!doctype html><link rel=stylesheet href="/dist/maplibre-gl.css"><style>body{margin:0}#map{width:512px;height:512px}</style>
<div id=map></div><script type=module>
import * as maplibregl from '/dist/maplibre-gl.mjs';
window.maplibregl = maplibregl; window.__ready = true;
</script>`;
const server = http.createServer((req, res) => {
  const u = req.url.split('?')[0];
  if (u === '/') { res.setHeader('content-type', 'text/html'); return res.end(html); }
  if (u.startsWith('/dist/')) {
    const f = path.join(dist, path.basename(u));
    if (fs.existsSync(f)) {
      res.setHeader('content-type', f.endsWith('.css') ? 'text/css' : 'text/javascript');
      return res.end(fs.readFileSync(f));
    }
  }
  if (webRoot && u.startsWith('/local/')) {
    const f = path.join(webRoot, decodeURIComponent(u.slice('/local/'.length)));
    if (f.startsWith(webRoot) && fs.existsSync(f) && fs.statSync(f).isFile()) {
      const types = { '.json': 'application/json', '.png': 'image/png', '.pbf': 'application/x-protobuf' };
      res.setHeader('content-type', types[path.extname(f)] ?? 'application/octet-stream');
      return res.end(fs.readFileSync(f));
    }
  }
  res.statusCode = 404; res.end();
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

if (webRoot) {
  const localUrl = (u) => {
    if (typeof u !== 'string' || /^[a-z][a-z0-9+.-]*:/i.test(u)) return u;
    const abs = u.startsWith('/') ? path.join(webRoot, u) : path.join(styleDir, u);
    const rel = path.relative(webRoot, abs).split(path.sep).map(encodeURIComponent).join('/');
    return `http://127.0.0.1:${port}/local/${rel}`.replace(/%7B/g, '{').replace(/%7D/g, '}');
  };
  if (Array.isArray(style.sprite)) style.sprite = style.sprite.map((s) => ({ ...s, url: localUrl(s.url) }));
  else if (style.sprite) style.sprite = localUrl(style.sprite);
  if (style.glyphs) style.glyphs = localUrl(style.glyphs);
  for (const src of Object.values(style.sources ?? {})) {
    if (src.url) src.url = localUrl(src.url);
    if (Array.isArray(src.tiles)) src.tiles = src.tiles.map(localUrl);
  }
}

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let code = 0;
try {
  const ctx = await browser.newContext({ viewport: { width: 512, height: 512 }, deviceScaleFactor: size / 512, userAgent: 'camptopo-tools/0.1' });
  const page = await ctx.newPage();
  const failures = [], errors = [];
  page.on('response', (r) => { if (r.status() >= 400) failures.push(`${r.status()} ${r.url()}`); });
  page.on('requestfailed', (r) => failures.push(`FAILED ${r.url()} ${r.failure()?.errorText}`));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`http://127.0.0.1:${port}/`);
  await page.waitForFunction(() => window.__ready, null, { timeout: 30000 });
  const result = await page.evaluate(({ style, lon, lat, z, timeout }) => new Promise((resolve) => {
    const errs = [];
    const map = new maplibregl.Map({
      container: 'map', style, center: [lon, lat], zoom: z, interactive: false, fadeDuration: 0,
      attributionControl: false, canvasContextAttributes: { preserveDrawingBuffer: true },
    });
    map.on('error', (e) => errs.push(String(e.error?.message || e.error || e) + (e.sourceId ? ` [source ${e.sourceId}]` : '')));
    const timer = setTimeout(() => resolve({ timeout: true, errs }), timeout);
    // idle fires once style + tiles are loaded and rendering has settled
    map.once('idle', () => { clearTimeout(timer); resolve({ errs }); });
  }), { style, lon, lat, z, timeout });
  const real = failures.filter((f) => !f.includes('127.0.0.1'));
  if (result.timeout) { console.error('ERROR: map did not reach idle within timeout'); code = 1; }
  if (result.errs.length || real.length || errors.length) {
    console.error('Map errors:\n  ' + [...result.errs, ...errors].join('\n  '));
    console.error('Failed requests:\n  ' + real.join('\n  '));
    code = 1;
  }
  if (code === 0 || a.force) {
    fs.mkdirSync(path.dirname(path.resolve(a.out)), { recursive: true });
    await page.screenshot({ path: a.out });
    console.log(`wrote ${a.out} (${size}px, z${z}/${x}/${y} centre ${lat.toFixed(5)},${lon.toFixed(5)})`);
  }
} finally {
  await browser.close();
  server.close();
}
process.exit(code);
