"""Makes the figures of the monsters.

    python3 tools/forja/forja.py bones_dir public/monstruos [name ...]

`bones_dir` has one JSON for each: {"bones": {name: {"at": [x, y, z]}}}, at rest.
A name that ends in -j is the boss of its kind.
"""
import json
import os
import sys
import time

import criaturas
from taller import Escultura


def una(huesos, dest, n, ver=None):
    t = time.time()
    who, j = (n[:-2], True) if n.endswith('-j') else (n, False)
    e = Escultura(json.load(open(f'{huesos}/{n}.json'))['bones'], 768)
    criaturas.TODAS[who](e, j)
    v, f, size = e.hornea(f'{dest}/{n}.bin', ver=ver and f'{ver}/{n}.png')
    print(n, f'{v} corners {f} triangles {size // 1024} kB {time.time() - t:.0f} s', flush=True)


if __name__ == '__main__':
    huesos, dest, *names = sys.argv[1:]
    os.makedirs(dest, exist_ok=True)
    for n in names or [x + s for x in criaturas.TODAS for s in ('', '-j')]:
        una(huesos, dest, n, os.environ.get('VER'))
