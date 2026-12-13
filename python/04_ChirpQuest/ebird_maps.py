"""🗺️ Makes the eBird pictures for the 🎬 Migration Movie (README to-do "FIRST ON THE LIST", steps 5 and 6).

eBird Status & Trends estimates how many of a bird there are in every 27 km square, for each week of the year.
This script downloads that for each bird in BIRDS (about 1 MB each) and turns every week into a see-through PNG
that fits our Leaflet map: light yellow = a few birds, dark purple = lots.

Run it once (and again each year when eBird puts out a new version):
    python ebird_maps.py
It needs EBIRDST_ACCESS_KEY in .env (free for non-commercial use; Hana's key expires June 11, 2027) and the
numpy, tifffile and pillow libraries. Everything goes in ebird_maps/, which is NOT uploaded to GitHub, because
eBird's terms don't let us share the data.
"""
import json
import os
import re
import sys
import urllib.parse
import urllib.request

import numpy as np
import tifffile
from PIL import Image

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = os.path.join(BASE_DIR, "ebird_maps")
VERSION = 2023          # eBird Status & Trends data version (released 2025)
FETCH = "https://st-download.ebird.org/v1/fetch"

# Hana's picks (Dec 13, 2026): the 6 🌟 Big travelers, plus birds that migrate through Texas in big numbers that
# kids are sure to notice. (eBird code, name, Bird Book id or None)
BIRDS = [
    ("rthhum", "Ruby-throated Hummingbird", "hummingbird"),
    ("purmar", "Purple Martin", "martin"),
    ("miskit", "Mississippi Kite", "kite"),
    ("uplsan", "Upland Sandpiper", "uplandsandpiper"),
    ("daejun", "Dark-eyed Junco", "junco"),
    ("barswa", "Barn Swallow", "swallow"),
    ("sctfly", "Scissor-tailed Flycatcher", "flycatcher"),
    ("paibun", "Painted Bunting", "bunting"),
    ("indbun", "Indigo Bunting", "indigobunting"),
    ("cedwax", "Cedar Waxwing", "waxwing"),
    ("amwpel", "American White Pelican", "pelican"),
    ("sancra", "Sandhill Crane", None),
    ("snogoo", "Snow Goose", None),
    ("turvul", "Turkey Vulture", "vulture"),
    ("cliswa", "Cliff Swallow", "cliffswallow"),
    ("weskin", "Western Kingbird", "kingbird"),
    ("dickci", "Dickcissel", "dickcissel"),
    ("categr1", "Cattle Egret", "cattleegret"),
    ("buwtea", "Blue-winged Teal", "teal"),
    ("norsho", "Northern Shoveler", "shoveler"),
    ("yerwar", "Yellow-rumped Warbler", "warbler"),
    ("harspa", "Harris's Sparrow", "harrissparrow"),
]

# The pictures cover North and Central America, drawn the way web maps are (Web Mercator).
SOUTH, WEST, NORTH, EAST = 7.0, -170.0, 72.0, -50.0
WIDTH = 900

# Colors: index 0 is see-through (no birds); then light yellow → orange → red → dark purple.
STOPS = [(0.0, (254, 240, 138)), (0.35, (251, 146, 60)), (0.65, (220, 38, 38)), (1.0, (88, 28, 135))]
LEVELS = 31


def read_key():
    with open(os.path.join(BASE_DIR, ".env"), encoding="utf-8") as f:
        for line in f:
            if line.startswith("EBIRDST_ACCESS_KEY="):
                return line.split("=", 1)[1].strip()
    sys.exit("No EBIRDST_ACCESS_KEY in .env (see the README to-do, step 2).")


def download(code, key):
    path = os.path.join(OUT_DIR, "raw", f"{code}_{VERSION}.tif")
    if not os.path.exists(path):
        obj = f"{VERSION}/{code}/weekly/{code}_abundance_median_27km_{VERSION}.tif"
        url = FETCH + "?" + urllib.parse.urlencode({"objKey": obj, "key": key})
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with urllib.request.urlopen(url, timeout=120) as r, open(path + ".part", "wb") as f:
            f.write(r.read())
        os.replace(path + ".part", path)  # (a half-finished download never looks finished)
        print(f"  downloaded {code} ({os.path.getsize(path) // 1024} KB)")
    return path


def equal_earth(lat, lng):
    """Longitude/latitude (degrees) → Equal Earth meters (EPSG:8857, on the WGS 84 ellipsoid, like eBird's files)."""
    a, f = 6378137.0, 1 / 298.257223563
    e = np.sqrt(f * (2 - f))
    q = lambda s: (1 - e * e) * (s / (1 - (e * s) ** 2) - np.log((1 - e * s) / (1 + e * s)) / (2 * e))
    qp = q(1.0)
    rq = a * np.sqrt(qp / 2)                                     # radius of a sphere with the same area
    beta = np.arcsin(np.clip(q(np.sin(np.radians(lat))) / qp, -1, 1))  # "authalic" latitude
    a1, a2, a3, a4 = 1.340264, -0.081106, 0.000893, 0.003796
    t = np.arcsin(np.sqrt(3) / 2 * np.sin(beta))
    x = rq * 2 * np.sqrt(3) * np.radians(lng) * np.cos(t) / (3 * (9 * a4 * t ** 8 + 7 * a3 * t ** 6 + 3 * a2 * t ** 2 + a1))
    y = rq * (a4 * t ** 9 + a3 * t ** 7 + a2 * t ** 3 + a1 * t)
    return x, y


def picture_grid(page):
    """For every pixel of our picture, which square of eBird's map it falls in (row, col), or -1 for none."""
    sx, sy = page.tags["ModelPixelScaleTag"].value[:2]
    x0, y0 = page.tags["ModelTiepointTag"].value[3:5]
    rows, cols = page.shape[:2]
    merc = lambda lat: np.log(np.tan(np.pi / 4 + np.radians(lat) / 2))
    y_n, y_s = merc(NORTH), merc(SOUTH)
    height = round(WIDTH * (y_n - y_s) / np.radians(EAST - WEST))
    lng = WEST + (np.arange(WIDTH) + 0.5) / WIDTH * (EAST - WEST)
    lat = np.degrees(2 * np.arctan(np.exp(y_n - (np.arange(height) + 0.5) / height * (y_n - y_s))) - np.pi / 2)
    lng_g, lat_g = np.meshgrid(lng, lat)
    x, y = equal_earth(lat_g, lng_g)
    col = np.floor((x - x0) / sx).astype(int)
    row = np.floor((y0 - y) / sy).astype(int)
    outside = (col < 0) | (col >= cols) | (row < 0) | (row >= rows)
    row[outside] = col[outside] = -1
    return row, col


def palette():
    rgb, alpha = [0, 0, 0], [0]
    for i in range(1, LEVELS + 1):
        v = i / LEVELS
        for (p0, c0), (p1, c1) in zip(STOPS, STOPS[1:]):
            if v <= p1:
                k = (v - p0) / (p1 - p0)
                rgb += [round(c0[j] + (c1[j] - c0[j]) * k) for j in range(3)]
                break
        alpha.append(round(120 + 125 * v))  # a few birds = more see-through
    return rgb, bytes(alpha)


def main():
    key = read_key()
    rgb, alpha = palette()
    grid, weeks, done = None, None, []
    for code, name, bird_id in BIRDS:
        print(f"{name} ({code})")
        try:
            path = download(code, key)
        except Exception as e:  # (never print the URL: it has the key in it)
            print(f"  ⚠️ download failed: {type(e).__name__}")
            continue
        with tifffile.TiffFile(path) as tif:
            page = tif.pages[0]
            if grid is None:
                grid = picture_grid(page)
                meta = page.tags["GDAL_METADATA"].value
                weeks = [d for _, d in sorted(re.findall(r'name="DESCRIPTION" sample="(\d+)"[^>]*>([^<]*)<', meta), key=lambda x: int(x[0]))]
            data = tif.asarray()  # rows × cols × 52 weeks
        row, col = grid
        inside = row >= 0
        good = data[np.isfinite(data) & (data > 0)]
        top = float(np.percentile(good, 99)) if good.size else 1.0  # the same colors for every week of one bird
        out = os.path.join(OUT_DIR, "png", code)
        os.makedirs(out, exist_ok=True)
        for w in range(data.shape[2]):
            v = np.zeros(row.shape, dtype=np.float32)
            v[inside] = data[row[inside], col[inside], w]
            v = np.nan_to_num(v, nan=0.0)
            level = np.where(v > top * 0.003, np.ceil(np.sqrt(np.clip(v / top, 0, 1)) * LEVELS), 0).astype(np.uint8)
            img = Image.fromarray(level, mode="P")
            img.putpalette(rgb + [0, 0, 0] * (256 - LEVELS - 1))
            img.save(os.path.join(out, f"w{w + 1:02d}.png"), transparency=alpha, optimize=True)
        done.append({"code": code, "name": name, "bird_id": bird_id})
        print(f"  {data.shape[2]} pictures")
    index = {"version": VERSION, "bounds": [[SOUTH, WEST], [NORTH, EAST]], "weeks": weeks or [], "birds": done,
             "credit": f"eBird Status and Trends, data version {VERSION}. Cornell Lab of Ornithology."}
    with open(os.path.join(OUT_DIR, "png", "index.json"), "w", encoding="utf-8") as f:
        json.dump(index, f, indent=1)
    print(f"Done: {len(done)} of {len(BIRDS)} birds.")


if __name__ == "__main__":
    main()
