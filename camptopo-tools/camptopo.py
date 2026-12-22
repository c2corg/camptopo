#!/usr/bin/env python3
"""camptopo-tools: inspect vector tiles, render styles, fetch reference maps, compare. See README.md."""
import argparse, gzip, hashlib, json, math, os, subprocess, sys, time, urllib.request, urllib.error
from collections import Counter, defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
UA = "camptopo-tools/0.2 (style tuning; low volume)"
# cartes.app's tiles, used with their agreement: MapLibre Tiles (MLT), up to z14
PLANET = "https://serveur.cartes.app/zxy/planet/{z}/{x}/{y}.mlt"

PRESETS = {  # name: (zoom, lat, lon)
    "chamonix": (13, 45.88, 6.89), "berarde": (13, 44.93, 6.29), "sella": (13, 46.51, 11.82),
    "gavarnie": (13, 42.70, -0.01), "khumbu": (11, 27.95, 86.85), "beuil": (13, 44.0963, 6.9858),
}

# {z}/{x}/{y} XYZ templates, 256 px tiles
REFS = {
    "osm": ("OSM standard", "https://tile.openstreetmap.org/{z}/{x}/{y}.png"),
    "opentopomap": ("OpenTopoMap", "https://tile.opentopomap.org/{z}/{x}/{y}.png"),
    "esri": ("Esri World Imagery", "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"),
    "ign": ("IGN Plan v2 (FR only)", "https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2&STYLE=normal&FORMAT=image/png&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}"),
    "swisstopo": ("swisstopo (CH only)", "https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.pixelkarte-farbe/default/current/3857/{z}/{x}/{y}.jpeg"),
}
DEFAULT_REFS = ["osm", "opentopomap", "esri"]


def die(msg):
    print("ERROR: " + msg, file=sys.stderr); sys.exit(1)


def http_get(url, retries=2):
    last = None
    for i in range(retries + 1):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Encoding": "gzip"})
            with urllib.request.urlopen(req, timeout=30) as r:
                data = r.read()
                if r.headers.get("Content-Encoding") == "gzip" or data[:2] == b"\x1f\x8b":
                    data = gzip.decompress(data)
                return data
        except urllib.error.HTTPError as e:
            last = e
            if e.code in (404, 403, 400): break
            time.sleep(1.5 * (i + 1))
        except Exception as e:
            last = e; time.sleep(1.5 * (i + 1))
    raise RuntimeError(f"GET {url} failed: {last}")


# ---------- tile coords ----------
def lonlat_to_tile(lon, lat, z):
    n = 2 ** z
    x = int((lon + 180) / 360 * n)
    y = int((1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n)
    return x, y


def tile_to_lonlat(x, y, z):
    n = 2 ** z
    return x / n * 360 - 180, math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * y / n))))


def resolve_tile(a):
    """Returns (z, x, y) in XYZ, plus a name used for output folder."""
    if a.preset:
        if a.preset not in PRESETS: die(f"unknown preset {a.preset}; have {', '.join(PRESETS)}")
        z, lat, lon = PRESETS[a.preset]
        if a.zoom is not None: z = a.zoom
        x, y = lonlat_to_tile(lon, lat, z)
        return z, x, y, a.preset
    if a.tile:
        try: z, x, y = [int(v) for v in a.tile.split("/")]
        except ValueError: die("tile must be z/x/y")
        if a.tms: y = 2 ** z - 1 - y
        return z, x, y, f"{z}_{x}_{y}"
    if a.lat is not None and a.lon is not None and a.zoom is not None:
        x, y = lonlat_to_tile(a.lon, a.lat, a.zoom)
        return a.zoom, x, y, f"{a.zoom}_{x}_{y}"
    die("give a tile (z/x/y), --preset NAME, or --lat --lon --zoom")


def add_tile_args(p):
    p.add_argument("tile", nargs="?", help="z/x/y (XYZ; use --tms if y is TMS)")
    p.add_argument("--tms", action="store_true", help="y in the tile arg is TMS (flipped)")
    p.add_argument("--lat", type=float); p.add_argument("--lon", type=float); p.add_argument("--zoom", type=int)
    p.add_argument("--preset", help="one of: " + ", ".join(PRESETS))


def outdir(a, name):
    d = os.path.join(a.out, name); os.makedirs(d, exist_ok=True); return d


# ---------- vector ----------
def tilejson_template(url):
    if "{z}" in url: return url
    tj = json.loads(http_get(url))
    if not tj.get("tiles"): die("TileJSON has no 'tiles'")
    return tj["tiles"][0]


def fetch_vector(source, z, x, y, cache):
    if z > 14 and source == PLANET: die("the planet tiles stop at z14")
    url = tilejson_template(source).replace("{z}", str(z)).replace("{x}", str(x)).replace("{y}", str(y))
    cp = os.path.join(cache, hashlib.sha1(url.encode()).hexdigest())
    if not os.path.exists(cp):
        data = http_get(url)
        with open(cp, "wb") as f: f.write(data)
    with open(cp, "rb") as f: return url, f.read()


def decode_tile(data, url):
    if not os.path.isdir(os.path.join(HERE, "node_modules")): die("run ./setup.sh first")
    kind = "mlt" if url.split("?")[0].endswith(".mlt") else "mvt"
    r = subprocess.run(["node", os.path.join(HERE, "decode.mjs"), kind], input=data, capture_output=True)
    if r.returncode: die(r.stderr.decode())
    return json.loads(r.stdout)


def geom_to_lonlat(geom, ext, z, x, y):
    def pt(c): return list(map(lambda v: round(v, 6), tile_to_lonlat(x + c[0] / ext, y + c[1] / ext, z)))
    def rec(c): return pt(c) if isinstance(c[0], (int, float)) else [rec(i) for i in c]
    return {"type": geom["type"], "coordinates": rec(geom["coordinates"])}


def summarize(decoded):
    out = {}
    for name, layer in decoded.items():
        feats = layer["features"]
        s = {"features": len(feats), "geometry": dict(Counter(f["geometry"]["type"] for f in feats)),
             "attribute_keys": sorted({k for f in feats for k in f["properties"]})}
        s["attribute_keys"] = [k for k in s["attribute_keys"] if not k.startswith("name:")] + (["name:*"] if any(k.startswith("name:") for k in s["attribute_keys"]) else [])
        cls = defaultdict(Counter)
        for f in feats:
            p = f["properties"]
            if "class" in p or "subclass" in p:
                cls[str(p.get("class"))][str(p["subclass"]) if "subclass" in p else "-"] += 1
        if cls:
            s["by_class"] = {c: {"count": sum(v.values()), **({"subclass": dict(v.most_common())} if set(v) != {"-"} else {})}
                             for c, v in sorted(cls.items(), key=lambda kv: -sum(kv[1].values()))}
        rng = {}
        for k in s["attribute_keys"]:
            vals = [f["properties"][k] for f in feats if isinstance(f["properties"].get(k), (int, float)) and not isinstance(f["properties"].get(k), bool)]
            if vals: rng[k] = [min(vals), max(vals)]
        if rng: s["numeric_ranges"] = rng
        names = [f["properties"]["name"] for f in feats if f["properties"].get("name")]
        if names: s["named_features"] = len(names); s["name_samples"] = sorted(set(names))[:5]
        out[name] = s
    return out


def print_summary(summary, url, z, x, y, nbytes):
    print(f"tile z{z}/{x}/{y}  {url}  ({nbytes} bytes)")
    for name, s in sorted(summary.items()):
        print(f"\n[{name}] {s['features']} features  geom={s['geometry']}")
        for c, v in s.get("by_class", {}).items():
            sub = v.get("subclass")
            print(f"    class={c}: {v['count']}" + (("  subclass: " + ", ".join(f"{k}={n}" for k, n in sub.items())) if sub else ""))
        print("    keys: " + ", ".join(s["attribute_keys"]))
        if "numeric_ranges" in s: print("    numeric: " + ", ".join(f"{k}=[{a}..{b}]" for k, (a, b) in s["numeric_ranges"].items()))
        if "named_features" in s: print(f"    named: {s['named_features']}  e.g. {s['name_samples']}")


def cmd_vector(a):
    z, x, y, name = resolve_tile(a)
    cache = os.path.join(a.out, "cache"); os.makedirs(cache, exist_ok=True)
    url, data = fetch_vector(a.source, z, x, y, cache)
    decoded = decode_tile(data, url)
    summary = summarize(decoded)
    if a.layers: summary = {k: v for k, v in summary.items() if k in a.layers.split(",")}
    d = outdir(a, name)
    with open(os.path.join(d, f"vector-summary-z{z}.json"), "w") as f: json.dump({"tile": [z, x, y], "url": url, "layers": summary}, f, indent=1)
    if a.json: print(json.dumps({"tile": [z, x, y], "url": url, "layers": summary}, indent=1))
    else: print_summary(summary, url, z, x, y, len(data))
    if a.geojson:
        feats = []
        for ln, layer in decoded.items():
            if a.layers and ln not in a.layers.split(","): continue
            ext = layer.get("extent", 4096)
            for f in layer["features"]:
                feats.append({"type": "Feature", "properties": {**f["properties"], "_layer": ln},
                              "geometry": geom_to_lonlat(f["geometry"], ext, z, x, y)})
        p = os.path.join(d, f"vector-z{z}.geojson")
        with open(p, "w") as f: json.dump({"type": "FeatureCollection", "features": feats}, f)
        print(f"\nwrote {p} ({len(feats)} features)")


# ---------- render ----------
def render_style(style, z, x, y, path, size, force=False):
    if not os.path.isdir(os.path.join(HERE, "node_modules")): die("run ./setup.sh first")
    cmd = ["node", os.path.join(HERE, "render.mjs"), "--style", style, "--z", str(z), "--x", str(x), "--y", str(y), "--size", str(size), "--out", path]
    if force: cmd += ["--force", "1"]
    r = subprocess.run(cmd, capture_output=True, text=True, cwd=HERE)
    sys.stdout.write(r.stdout); sys.stderr.write(r.stderr)
    return r.returncode == 0


def cmd_render(a):
    z, x, y, name = resolve_tile(a)
    style = a.style
    if not style.startswith("http"): style = os.path.abspath(style)
    label = a.name or os.path.splitext(os.path.basename(a.style))[0]
    path = os.path.join(outdir(a, name), f"style-{label}-z{z}.png")
    if not render_style(style, z, x, y, path, a.size, a.force): sys.exit(1)


# ---------- references ----------
def fetch_ref(key, z, x, y, size, cache):
    from PIL import Image
    k = max(0, round(math.log2(size / 256)))  # fetch tiles at z+k so mosaic has ~size px native detail
    k = min(k, 2)
    zz, n = z + k, 2 ** k
    tpl = REFS[key][1]
    mosaic = Image.new("RGB", (256 * n, 256 * n))
    for dy in range(n):
        for dx in range(n):
            tx, ty = x * n + dx, y * n + dy
            cp = os.path.join(cache, f"{key}-{zz}-{tx}-{ty}.img")
            if not os.path.exists(cp):
                data = http_get(tpl.format(z=zz, x=tx, y=ty))
                with open(cp, "wb") as f: f.write(data)
                time.sleep(0.3)
            mosaic.paste(Image.open(cp).convert("RGB"), (dx * 256, dy * 256))
    return mosaic.resize((size, size), Image.LANCZOS) if mosaic.size[0] != size else mosaic


def cmd_refs(a, quiet=False):
    z, x, y, name = resolve_tile(a)
    d = outdir(a, name)
    cache = os.path.join(a.out, "cache"); os.makedirs(cache, exist_ok=True)
    keys = a.refs.split(",") if a.refs else DEFAULT_REFS
    got = {}
    for k in keys:
        if k not in REFS: print(f"unknown ref {k}", file=sys.stderr); continue
        p = os.path.join(d, f"ref-{k}-z{z}.png")
        try:
            fetch_ref(k, z, x, y, a.size, cache).save(p); got[k] = p; print("wrote", p)
        except Exception as e:
            print(f"WARN ref {k}: {e}", file=sys.stderr)
    return got


# ---------- compare ----------
def cmd_compare(a):
    from PIL import Image, ImageDraw, ImageFont
    z, x, y, name = resolve_tile(a)
    d = outdir(a, name)
    panels = []  # (label, path)
    for i, s in enumerate(a.style or []):
        style = s if s.startswith("http") else os.path.abspath(s)
        label = os.path.splitext(os.path.basename(s))[0] if not s.startswith("http") else "style"
        p = os.path.join(d, f"style-{label}-z{z}.png")
        if render_style(style, z, x, y, p, a.size, a.force): panels.append((f"STYLE: {label}", p))
        else: print(f"WARN: style {s} failed; omitted (use --force to render anyway)", file=sys.stderr)
    refs = a.refs.split(",") if a.refs else DEFAULT_REFS
    a.refs = ",".join(refs)
    got = cmd_refs(a)
    for k in refs:
        if k in got: panels.append((REFS[k][0], got[k]))
    if not panels: die("nothing to compare")
    cols = a.cols or min(len(panels), 3 if len(panels) > 4 else 2 if len(panels) == 4 else len(panels))
    rows = math.ceil(len(panels) / cols)
    s, pad, hdr = a.size, 6, 34
    try: font = ImageFont.truetype("/System/Library/Fonts/Helvetica.ttc", max(16, s // 32))
    except Exception: font = ImageFont.load_default()
    W, H = cols * (s + pad) + pad, rows * (s + hdr + pad) + pad + hdr
    sheet = Image.new("RGB", (W, H), "white"); dr = ImageDraw.Draw(sheet)
    lon0, lat0 = tile_to_lonlat(x, y, z)
    dr.text((pad, 6), f"{name}  z{z}/{x}/{y}  NW={lat0:.4f},{lon0:.4f}", fill="black", font=font)
    for i, (label, p) in enumerate(panels):
        r, c = divmod(i, cols)
        ox, oy = pad + c * (s + pad), hdr + pad + r * (s + hdr + pad)
        dr.text((ox, oy + 4), label, fill="black", font=font)
        sheet.paste(Image.open(p).convert("RGB").resize((s, s)), (ox, oy + hdr))
    out = os.path.join(d, f"compare-z{z}.png"); sheet.save(out)
    print(f"wrote {out} ({W}x{H}, {len(panels)} panels)")


def main():
    ap = argparse.ArgumentParser(prog="camptopo", description=__doc__)
    ap.add_argument("--out", default=os.path.join(HERE, "out"), help="output root (default out/)")
    sub = ap.add_subparsers(dest="cmd", required=True)
    p = sub.add_parser("presets", help="list presets")
    p = sub.add_parser("vector", help="summarise a vector tile (+ optional GeoJSON)"); add_tile_args(p)
    p.add_argument("--source", default=PLANET, help="TileJSON URL or {z}/{x}/{y} template (.mlt or .mvt)")
    p.add_argument("--layers", help="comma-separated source-layers to keep")
    p.add_argument("--json", action="store_true", help="print JSON instead of text"); p.add_argument("--geojson", action="store_true", help="export lon/lat GeoJSON")
    p = sub.add_parser("render", help="render a style (URL or JSON file) to PNG"); add_tile_args(p)
    p.add_argument("--style", required=True); p.add_argument("--name"); p.add_argument("--size", type=int, default=512); p.add_argument("--force", action="store_true", help="screenshot even if errors occurred")
    p = sub.add_parser("refs", help="fetch reference rasters"); add_tile_args(p)
    p.add_argument("--refs", help="comma list from: " + ",".join(REFS) + " (default osm,opentopomap,esri)"); p.add_argument("--size", type=int, default=512)
    p = sub.add_parser("compare", help="styles + references -> one labelled PNG"); add_tile_args(p)
    p.add_argument("--style", action="append", help="style URL/JSON file; repeatable")
    p.add_argument("--refs", help="default osm,opentopomap,esri"); p.add_argument("--size", type=int, default=512)
    p.add_argument("--cols", type=int); p.add_argument("--force", action="store_true")
    a = ap.parse_args()
    if a.cmd == "presets":
        for k, (z, la, lo) in PRESETS.items(): print(f"{k:10} z{z} lat={la} lon={lo}  tile={z}/{'/'.join(map(str, lonlat_to_tile(lo, la, z)))}")
    elif a.cmd == "vector": cmd_vector(a)
    elif a.cmd == "render": cmd_render(a)
    elif a.cmd == "refs": cmd_refs(a)
    elif a.cmd == "compare": cmd_compare(a)


if __name__ == "__main__":
    main()
