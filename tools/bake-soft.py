"""Adds to each body of public/modelos how much light gets to every point of it: the soft shadow that a
hood throws on the back, a jacket on the trousers or a chin on the neck.

    python3 tools/bake-soft.py public/modelos [cuerpo-a ...]

It is kept as a small grey painting with the same layout as the others. Needs numpy and Pillow.
It can be run again on the same files: the old painting is replaced.
"""
import io
import json
import os
import struct
import sys

import numpy as np
from PIL import Image, ImageFilter

WAYS = 220  # directions from where light comes
CELL = 0.0045  # metres of each cell of the depth pictures
FAR = 0.14  # what is farther than this throws no shadow


def read(path):
    raw = open(path, 'rb').read()
    start = struct.unpack('<I', raw[:4])[0] + 4
    return json.loads(raw[4:start]), raw[start:]


def part(info, data, key, kind, wide):
    at, n = info['spec'][key]
    return np.frombuffer(data, kind, n, at).reshape(-1, wide)


def points(info, data, size):
    """Every texel that is on a triangle: where it is in the painting and in the world."""
    pos = part(info, data, 'pos', np.uint16, 3) / 65535 * np.array(info['span']) + np.array(info['lo'])
    nor = part(info, data, 'nor', np.int8, 3) / 127
    uv = part(info, data, 'uv', np.uint16, 2) / 65535
    idx = part(info, data, 'index', np.uint16, 3)
    at, n = info['spec']['map']
    img = Image.open(io.BytesIO(data[at : at + n])).convert('RGBA')
    w, h = size, round(size * img.height / img.width)
    solid = np.asarray(img.getchannel('A').resize((w, h), Image.BOX)) > 100
    P = uv * [w, h] - 0.5
    cells, places, ways = [], [], []
    for a, b, c in idx:
        p = P[[a, b, c]]
        lo, hi = np.floor(p.min(0)).astype(int), np.ceil(p.max(0)).astype(int)
        xs, ys = np.meshgrid(np.arange(max(0, lo[0]), min(w - 1, hi[0]) + 1), np.arange(max(0, lo[1]), min(h - 1, hi[1]) + 1))
        q = np.stack([xs.ravel(), ys.ravel()], 1)
        u, v = p[1] - p[0], p[2] - p[0]
        d = u[0] * v[1] - u[1] * v[0]
        if abs(d) < 1e-9 or not len(q):
            continue
        r = q - p[0]
        s = (r[:, 0] * v[1] - r[:, 1] * v[0]) / d
        t = (u[0] * r[:, 1] - u[1] * r[:, 0]) / d
        # A little beyond the edges, so that no texel of a seam is left out.
        ok = (s > -0.08) & (t > -0.08) & (s + t < 1.08)
        s, t, q = s[ok, None], t[ok, None], q[ok]
        cells.append(q[:, 1] * w + q[:, 0])
        places.append(pos[a] * (1 - s - t) + pos[b] * s + pos[c] * t)
        ways.append(nor[a] * (1 - s - t) + nor[b] * s + nor[c] * t)
    cells, places, ways = map(np.concatenate, (cells, places, ways))
    keep = solid.ravel()[cells]
    ways /= np.linalg.norm(ways, axis=1, keepdims=True) + 1e-9
    return (w, h), cells[keep], places[keep], ways[keep]


def lit(places, ways, walls):
    """Part of the light of the sky, which comes from all around but more from above, that gets there."""
    got, all_ = np.zeros(len(places)), np.zeros(len(places))
    every = np.concatenate([places, walls])
    for i in range(WAYS):
        y = 1 - 2 * (i + 0.5) / WAYS
        a, r = i * 2.399963, np.sqrt(1 - y * y)
        d = np.array([np.cos(a) * r, y, np.sin(a) * r])
        side = np.cross(d, [0, 1, 0] if abs(y) < 0.9 else [1, 0, 0])
        side /= np.linalg.norm(side)
        up = np.cross(side, d)
        g = np.stack([every @ side, every @ up], 1) / CELL
        g = (g - g.min(0)).astype(int)
        cell = g[:, 0] * (g[:, 1].max() + 1) + g[:, 1]
        z = every @ d
        top = np.full(cell.max() + 1, -9.0)
        np.maximum.at(top, cell, z)
        n = len(places)
        face = ways @ d
        w = np.clip(face, 0, None) * (0.75 + 0.25 * y)
        over = top[cell[:n]] - z[:n]
        # A slope fills its own cell: that is no wall.
        free = (over < 0.004 + CELL * 1.6 * np.sqrt(1 - np.clip(face, 0, 1) ** 2) / np.maximum(face, 0.15)) | (over > FAR)
        got += w * free
        all_ += w
    return got / np.maximum(all_, 1e-6)


def bake(folder, name):
    path = f'{folder}/{name}.bin'
    info, data = read(path)
    size, cells, places, ways = points(info, data, 640)
    walls = np.zeros((0, 3))
    face = f'{folder}/{name.replace("cuerpo", "cara")}.bin'
    if os.path.exists(face):
        walls = points(*read(face), 420)[2]
    k = lit(places, ways, walls)
    w, h = size
    out = np.full(w * h, -1.0)
    # Two pieces can share the painting: the one in the light is the one that is seen.
    np.maximum.at(out, cells, k)
    out = out.reshape(h, w)
    # The colour goes on a bit beyond the edges.
    for _ in range(12):
        gone = out < 0
        if not gone.any():
            break
        near = np.stack([np.roll(out, s, a) for s, a in ((1, 0), (-1, 0), (1, 1), (-1, 1))])
        n = (near >= 0).sum(0)
        out = np.where(gone & (n > 0), np.where(near >= 0, near, 0).sum(0) / np.maximum(n, 1), out)
    img = Image.fromarray((np.where(out < 0, 1, out) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.3))
    f = io.BytesIO()
    img.save(f, 'WEBP', quality=72, method=6)
    old = info['spec'].pop('soft', None)
    if old:
        data = data[: old[0]]
    data += b'\0' * (-len(data) % 4)
    info['spec']['soft'] = [len(data), f.tell()]
    text = json.dumps(info, separators=(',', ':')).encode()
    text += b' ' * (-len(text) % 4)
    with open(path, 'wb') as o:
        o.write(struct.pack('<I', len(text)) + text + data + f.getvalue())
    print(name, size, f.tell() // 1024, 'KB', 'light', round(float(k.mean()), 2))


if __name__ == '__main__':
    folder, *names = sys.argv[1:]
    for n in names or sorted(f[:-4] for f in os.listdir(folder) if f.startswith('cuerpo-')):
        bake(folder, n)
