#!/usr/bin/env python3
"""
Writes `src/lib/municipalities/map-layout.json`, the drawing behind the maps of the 308
municipalities (`MunicipalityMap.tsx`): one square of the same size for each, on the outline of
the mainland's 18 districts, with the Azores and Madeira in the sea at lower left.

    python3 scripts/build-municipality-map.py [--preview out.png]

Needs numpy (and Pillow for the preview). Deterministic: the same inputs give the same file.
Rerun it only when the municipalities change.

How:
1. A municipality stands where its people live: the mean position of its parishes, weighted by
   their residents (`places.json`), so Alcácer do Sal's square is by the town, not in the plain.
2. Squares that touch are pushed apart, each a little at a time and pulled back towards its own
   place, until all are `STEP` apart. Lisbon's and Porto's neighbours spread the most.
3. The archipelagos are laid out the same way, each on its own small scale: they are read as two
   groups with their order kept, not as a chart of the ocean.
4. The district borders come from the site's TopoJSON and are simplified once, so neighbours
   never part.
"""
from __future__ import annotations

import argparse
import glob
import json
import math
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
TOPO = ROOT / 'public/data/elections/parliamentary-2025/Portugal-Distritos-Ilhas_TopoJSON.json'
OUT = ROOT / 'src/lib/municipalities/map-layout.json'

# The drawing, in its own units (the SVG's viewBox).
WIDTH = 266
SIZE = 7.4             # a square's side
STEP = 8.6             # the closest two squares' centres may stand, along one axis
TOP = 5
RIGHT = 4              # clear of the frame's right edge
MAIN_H = 466           # the mainland's height
SIMPLIFY = 0.45        # Douglas–Peucker tolerance
SPECK = 6              # pieces of land smaller than this (square units) are not drawn
PULL = 0.012           # how strongly a square is drawn back to its own place at each step
# The archipelagos in the lower-left sea: left edge, top, and the width and height they are drawn at
# before their squares are pushed apart. Their names stand above them.
INSETS = {'4': (3, 335, 46, 50), '3': (3, 423, 40, 24)}
LABEL_GAP = 7


def parishes() -> list[list]:
    path = sorted(glob.glob(str(ROOT / 'public/data/population/v*/places.json')))[-1]
    data = json.loads(Path(path).read_text(encoding='utf-8'))
    at = {name: i for i, name in enumerate(data['columns'])}
    return [[p[at['code']][:4], p[at['lon']], p[at['lat']], p[at['census_population']]] for p in data['parishes']]


def centres() -> tuple[list[str], np.ndarray]:
    total: dict[str, np.ndarray] = {}
    for code, lon, lat, people in parishes():
        total[code] = total.get(code, np.zeros(3)) + np.array([lon * people, lat * people, people])
    codes = sorted(total)
    return codes, np.array([total[c][:2] / total[c][2] for c in codes])


def apart(at: np.ndarray, home: np.ndarray, weak: float = PULL) -> np.ndarray:
    """Squares `STEP` apart along one axis or the other, each as near its home as the others allow."""
    xy = at.copy()
    for round_ in range(4000):
        gap = xy[:, None] - xy[None]
        overlap = STEP - np.abs(gap).max(-1)
        np.fill_diagonal(overlap, -1)
        a, b = np.where(np.triu(overlap > 1e-3, 1))
        if len(a) == 0 and round_ > 300:
            return xy
        move = np.zeros_like(xy)
        for i, j in zip(a, b):
            axis = int(abs(gap[i, j, 1]) > abs(gap[i, j, 0]))
            push = (STEP - abs(gap[i, j, axis])) * (1 if gap[i, j, axis] >= 0 else -1) * 0.3
            move[i, axis] += push
            move[j, axis] -= push
        # The pull fades, so the last rounds only separate.
        xy += move + (home - xy) * weak * max(0.0, 1 - round_ / 1500)
    raise SystemExit('the squares do not come apart: a smaller SIZE or a larger frame is needed')


def simplify(p: np.ndarray, tol: float) -> np.ndarray:
    if len(p) <= 2:
        return p
    keep = np.zeros(len(p), bool)
    keep[0] = keep[-1] = True
    stack = [(0, len(p) - 1)]
    while stack:
        i, j = stack.pop()
        if j <= i + 1:
            continue
        a, seg, q = p[i], p[j] - p[i], p[i + 1:j]
        n = np.hypot(*seg)
        d = np.hypot(*(q - a).T) if n == 0 else np.abs(seg[0] * (q[:, 1] - a[1]) - seg[1] * (q[:, 0] - a[0])) / n
        k = int(np.argmax(d))
        if d[k] > tol:
            keep[i + 1 + k] = True
            stack += [(i, i + 1 + k), (i + 1 + k, j)]
    return p[keep]


def path(points: np.ndarray) -> str:
    """"M x y l dx dy …" with one decimal, each step taken from the rounded point before it."""
    r = np.round(points, 1)
    steps = np.round(np.diff(r, axis=0), 1)
    text = lambda v: f'{v:.1f}'.rstrip('0').rstrip('.').replace('-0', '-0') or '0'
    return f'M{text(r[0, 0])} {text(r[0, 1])}l' + ' '.join(f'{text(x)} {text(y)}' for x, y in steps)


def main() -> None:
    args = argparse.ArgumentParser(description=__doc__.split('\n')[1])
    args.add_argument('--preview', help='also draw the layout to this PNG')
    preview = args.parse_args().preview

    topo = json.loads(TOPO.read_text(encoding='utf-8'))
    (sx, sy), (tx, ty) = topo['transform']['scale'], topo['transform']['translate']
    arcs = [np.cumsum(np.array(a, float), axis=0) * [sx, sy] + [tx, ty] for a in topo['arcs']]
    mainland = [g for g in topo['objects']['ilhasGeo2']['geometries'] if not g['properties']['NAME_1'].startswith('Ilha')]
    assert len(mainland) == 18, len(mainland)

    squash = math.cos(math.radians(39.6))
    flat = lambda ll: np.stack([ll[..., 0] * squash, -ll[..., 1]], -1)
    used: dict[int, int] = {}
    outer = []
    for g in mainland:
        for poly in ([g['arcs']] if g['type'] == 'Polygon' else g['arcs']):
            for ring in poly:
                points = np.concatenate([flat(arcs[i] if i >= 0 else arcs[~i][::-1]) for i in ring])
                outer.append((ring, points))
    everything = np.concatenate([p for _, p in outer])
    low, high = everything.min(0), everything.max(0)
    scale = MAIN_H / (high[1] - low[1])
    offset = np.array([WIDTH - RIGHT - (high[0] - low[0]) * scale, TOP])
    draw = lambda p: (p - low) * scale + offset

    for ring, points in outer:
        x, y = draw(points).T
        if abs(np.dot(x, np.roll(y, 1)) - np.dot(y, np.roll(x, 1))) / 2 < SPECK:
            continue
        for i in ring:
            used[i if i >= 0 else ~i] = used.get(i if i >= 0 else ~i, 0) + 1
    lines = {i: simplify(draw(flat(arcs[i])), SIMPLIFY) for i in used}
    coast = ''.join(path(lines[i]) for i in sorted(used) if used[i] == 1)
    borders = ''.join(path(lines[i]) for i in sorted(used) if used[i] > 1)

    codes, lonlat = centres()
    region = np.array([c[0] if c[0] in '34' else '0' for c in codes])
    at = np.zeros((len(codes), 2))
    main_ = region == '0'
    home = draw(flat(lonlat[main_]))
    at[main_] = apart(home, home)
    print(f'mainland: {main_.sum()} squares, moved {np.abs(at[main_] - home).max(1).mean():.1f} on average, {np.abs(at[main_] - home).max():.1f} at most')
    for r, (x, y, w, h) in INSETS.items():
        who = region == r
        p = flat(lonlat[who])
        lo, hi = p.min(0), p.max(0)
        home = (p - lo) / (hi - lo) * [w - SIZE, h - SIZE] + [x + SIZE / 2, y + SIZE / 2]
        got = apart(home, home)
        at[who] = got - got.min(0) + [x + SIZE / 2, y + SIZE / 2]
        print(f'{r}: {who.sum()} squares in', np.round(np.r_[at[who].min(0) - SIZE / 2, at[who].max(0) + SIZE / 2], 1))
    at = np.round(at, 1)
    half = SIZE / 2
    assert (at.min(0) >= half).all() and at[:, 0].max() <= WIDTH - half, 'a square leaves the frame'

    height = math.ceil(max(at[:, 1].max() + half, draw(everything)[:, 1].max())) + 4
    out = {
        'width': WIDTH, 'height': height, 'size': SIZE,
        'coast': coast, 'borders': borders,
        'labels': {name: [INSETS[r][0], INSETS[r][1] - LABEL_GAP] for name, r in (('azores', '4'), ('madeira', '3'))},
        'places': {c: [float(x), float(y)] for c, (x, y) in zip(codes, at)},
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    print(f'{OUT.relative_to(ROOT)}: {len(codes)} places, {WIDTH} x {height}, {OUT.stat().st_size / 1000:.0f} KB')

    if preview:
        from PIL import Image, ImageDraw
        z = 4
        im = Image.new('RGB', (WIDTH * z, height * z), 'white')
        d = ImageDraw.Draw(im)
        for i in used:
            d.line([tuple(q * z) for q in lines[i]], fill='#999' if used[i] == 1 else '#ccc', width=3)
        for x, y in at:
            d.rectangle([(x - half) * z, (y - half) * z, (x + half) * z, (y + half) * z], fill='#ff8c00')
        im.save(preview)


if __name__ == '__main__':
    main()
