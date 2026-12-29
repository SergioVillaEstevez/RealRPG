"""Splits a character made with VRoid Studio (VRM 0.x) into the pieces of the game: body, face and hair.

    python3 tools/vroid.py model.vrm name public/modelos

Hair, skin and eyes come out ready to take any colour. Needs numpy and Pillow.
Where each model comes from is written in public/modelos/LICENCIAS.txt.
"""
import io
import json
import os
import struct
import sys

import numpy as np
from PIL import Image, ImageFilter

KINDS = {5126: np.float32, 5123: np.uint16, 5125: np.uint32, 5121: np.uint8}
SIZES = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}


class Model:
    def __init__(self, path):
        raw = open(path, 'rb').read()
        n = struct.unpack('<I', raw[12:16])[0]
        self.j = json.loads(raw[20 : 20 + n])
        self.bin = raw[28 + n :]
        self.vrm = self.j['extensions']['VRM']
        nodes = self.j['nodes']
        self.parent = {c: i for i, x in enumerate(nodes) for c in x.get('children', [])}
        self.name = [x['name'] for x in nodes]
        self.human = {h['node']: h['bone'] for h in self.vrm['humanoid']['humanBones']}

    def read(self, i):
        a = self.j['accessors'][i]
        v = self.j['bufferViews'][a['bufferView']]
        c = SIZES[a['type']]
        at = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        out = np.frombuffer(self.bin, KINDS[a['componentType']], a['count'] * c, at)
        return out.reshape(-1, c) if c > 1 else out

    def place(self, i):
        """Where a joint rests. These models look backwards, so everything is turned round."""
        p = np.zeros(3)
        while i is not None:
            p += self.j['nodes'][i].get('translation', [0, 0, 0])
            i = self.parent.get(i)
        return p * [-1, 1, -1]

    def image(self, material):
        prop = next(m for m in self.vrm['materialProperties'] if m['name'] == material)
        im = self.j['images'][self.j['textures'][prop['textureProperties']['_MainTex']]['source']]
        v = self.j['bufferViews'][im['bufferView']]
        at = v.get('byteOffset', 0)
        img = Image.open(io.BytesIO(self.bin[at : at + v['byteLength']])).convert('RGBA')
        tint = prop['vectorProperties']['_Color'][:3]
        if min(tint) < 1:
            a = np.asarray(img).astype(float)
            a[..., :3] *= tint
            img = Image.fromarray(a.astype(np.uint8), 'RGBA')
        return img


def lum(a):
    return (a[..., :3] * [0.3, 0.55, 0.15]).sum(-1)


def soft(mask, r=1.2):
    return Image.fromarray((np.clip(mask, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r))


def fleshy(a):
    """How much of skin there is in each point."""
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    warm = np.clip((r - b) * 12, 0, 1) * np.clip((r - g + 0.012) * 40, 0, 1)
    calm = np.clip((0.62 - (r - b)) * 12, 0, 1)
    return warm * calm * np.clip((r - 0.42) * 9, 0, 1)


def grey(a, mask, to=0.5):
    """Leaves only light and shade, with the same middle tone in every hair."""
    l = lum(a)
    w = mask * a[..., 3]
    mean = (l * w).sum() / max(1e-6, w.sum())
    v = np.clip(to * (l / max(0.02, mean)) ** 0.62, 0, 1)
    out = a.copy()
    out[..., :3] = a[..., :3] * (1 - mask[..., None]) + v[..., None] * mask[..., None]
    return out


def scalp(a, hair, material, part):
    """Old models are bald under the hair. They get the roots of the new ones, painted in the same place."""
    if hair.mean() > 0.004:
        return grey(a, hair, 0.42), hair
    h, w = hair.shape
    path = os.path.join(os.path.dirname(os.path.abspath(__file__)), f'raices-{part}-{material[0]}.png')
    if not os.path.exists(path):
        return a, hair
    hair = np.asarray(Image.open(path).resize((w, h), Image.BICUBIC)) / 255
    out = a.copy()
    out[..., :3] = a[..., :3] * (1 - hair[..., None]) + 0.42 * hair[..., None]
    return out, hair


def dress(kind, material, img, flesh):
    """The painting of a piece and which parts of it take the colour of hair, skin and eyes."""
    a = np.asarray(img).astype(float) / 255
    h, w = a.shape[:2]
    y, x = np.mgrid[0:h, 0:w]
    x, y = x / w, y / h
    zero = np.zeros((h, w))
    hair, skin, eye = zero, zero, zero
    if kind == 'pelo':
        sat = a[..., :3].max(-1) - a[..., :3].min(-1)
        if material.endswith(('HAIR_03', 'HAIR_04', 'HAIR_06')) and a[..., 3].mean() < 0.75:
            pass  # Clips and ribbons keep their colours.
        elif a[..., 3].mean() < 0.75 and sat.max() > 0.5 and a[..., 3][:, int(w * 0.6) :].mean() < 0.5:
            hair = (x < 0.44).astype(float)
        elif material.endswith('HAIR_04') and kind == 'pelo' and (a[..., 3] < 0.5).mean() > 0.2:
            pass
        else:
            hair = np.ones((h, w))
        a = grey(a, hair)
    elif 'HairBack' in material:
        hair = np.ones((h, w))
        a = grey(a, hair, 0.42)
    elif 'Body' in material:
        # The palest skins are almost white: whatever is close to that of the face counts too.
        near = np.abs(a[..., :3] - flesh).max(-1)
        skin = np.maximum(fleshy(a), np.clip((0.12 - near) * 20, 0, 1))
        spot = (abs(x - 0.5) < 0.14) & (y > 0.76)
        hair = spot * (1 - skin)
        a, hair = scalp(a, hair, material, 'cuerpo')
        skin = skin * (1 - hair)
    elif 'Face_00_SKIN' in material:
        away = np.hypot(x - 0.5, (y - 0.62) * 0.95)
        hair = np.clip((away - 0.3) * 30, 0, 1) * np.clip((0.66 - y) * 30, 0, 1) * (1 - fleshy(a))
        skin = fleshy(a)
        # Paint on the cheeks is not hair: that reaches the top.
        if fleshy(a)[int(h * 0.02) : int(h * 0.06), int(w * 0.45) : int(w * 0.55)].mean() > 0.5:
            hair = zero
            # All that is light and warm is skin, even if it is painted white or pink.
            r, g, b = a[..., 0], a[..., 1], a[..., 2]
            skin = np.maximum(skin, np.clip((lum(a) - 0.5) * 8, 0, 1) * np.clip((r - g + 0.03) * 40, 0, 1))
        a, hair = scalp(a, hair, material, 'cara')
        skin = skin * (1 - hair)
    elif 'Brow' in material:
        hair = np.ones((h, w))
        a = grey(a, hair, 0.36)
    elif 'Iris' in material:
        eye = np.ones((h, w))
        a = grey(a, eye, 0.5)
    mask = Image.merge('RGB', [soft(m) for m in (hair, skin, eye)])
    return Image.fromarray((a * 255).round().astype(np.uint8), 'RGBA'), mask


EDGE = 12
#          order, sides of the painting, what it is
FACE = [('Face_00_SKIN', 1024, 1), ('EyeWhite', 384, 3), ('FaceMouth', 128, 4), ('EyeIris', 384, 2)]
OVER = [('FaceEyeline', 512, 5), ('FaceEyelash', 512, 5), ('FaceBrow', 384, 5), ('EyeHighlight', 256, 6)]
BODY = [
    ('Body', 1024, 1),
    ('Tops', 1024, 7),
    ('Onepice', 1024, 7),
    ('Bottoms', 768, 0),
    ('Accessory', 256, 0),
    ('Shoes', 512, 0),
    ('HairBack', 384, 1),
]


def pack(boxes, wide):
    """Rows of paintings, the tallest first."""
    at, x, y, row = {}, 0, 0, 0
    for k, (w, h) in sorted(boxes.items(), key=lambda b: -b[1][1]):
        if x + w > wide:
            x, y, row = 0, y + row, 0
        at[k] = (x, y)
        x, row = x + w, max(row, h)
    return at, y + row


def piece(m, kind, name, out):
    word = {'cuerpo': 'Body', 'cara': 'Face', 'pelo': 'Hair'}[kind]
    mesh = next((q for q in m.j['meshes'] if q['name'].startswith(word)), None)
    if not mesh:
        return None
    prims = mesh['primitives']
    att = prims[0]['attributes']
    flip = np.array([-1, 1, -1])
    pos, nor = m.read(att['POSITION']) * flip, m.read(att['NORMAL']) * flip
    uv, J, W = m.read(att['TEXCOORD_0']), m.read(att['JOINTS_0']).astype(int), m.read(att['WEIGHTS_0'])
    skin = m.j['skins'][0]['joints']
    material = lambda p: m.j['materials'][p['material']]['name']

    groups = {}
    for p in prims:
        groups.setdefault(material(p), []).append(m.read(p['indices']).astype(int))
    order = []
    if kind == 'pelo':
        order = [(k, 512, 0, False) for k in sorted(groups)]
    else:
        for part, over in ((FACE, False), (OVER, True)) if kind == 'cara' else ((BODY, False),):
            for word, side, what in part:
                order += [(k, side, what, over) for k in groups if word in k]

    # The colour of the skin, between the eyes and the mouth.
    a = np.asarray(m.image(next(n['name'] for n in m.j['materials'] if 'Face_00_SKIN' in n['name']))) / 255
    h, w = a.shape[:2]
    flesh = np.median(a[int(h * 0.62) : int(h * 0.7), int(w * 0.42) : int(w * 0.58), :3].reshape(-1, 3), 0)

    # Each painting, cut to what is used of it.
    paints, boxes, rects = {}, {}, {}
    for k, side, _, _ in order:
        img, mask = dress(kind, k, m.image(k), flesh)
        used = uv[np.unique(np.concatenate(groups[k]))]
        lo, hi = used.min(0), used.max(0)
        if kind == 'pelo':
            # It repeats sideways: twice is enough for all.
            lo, hi = np.array([0, 0]), np.array([2 if hi[0] > 1.001 else 1, 1])
            img, mask = [i.resize((256, 512), Image.LANCZOS) for i in (img, mask)]
            if hi[0] == 2:
                two = [Image.new(i.mode, (512, 512)) for i in (img, mask)]
                for t, i in zip(two, (img, mask)):
                    t.paste(i, (0, 0))
                    t.paste(i, (256, 0))
                img, mask = two
        else:
            pad = 0.004
            lo, hi = np.clip(lo - pad, 0, 1), np.clip(hi + pad, 0, 1)
            W0, H0 = img.size
            crop = tuple(int(v) for v in (lo[0] * W0, lo[1] * H0, np.ceil(hi[0] * W0), np.ceil(hi[1] * H0)))
            lo, hi = np.array(crop[:2]) / [W0, H0], np.array(crop[2:]) / [W0, H0]
            img, mask = img.crop(crop), mask.crop(crop)
            f = min(1, side / max(img.size))
            size = tuple(max(4, round(s * f / 4) * 4) for s in img.size)
            img, mask = [i.resize(size, Image.LANCZOS) for i in (img, mask)]
        paints[k], boxes[k], rects[k] = (img, mask), (img.size[0] + 2 * EDGE, img.size[1] + 2 * EDGE), (lo, hi)
    wide = {'cuerpo': 2048 + 4 * EDGE, 'cara': 1408 + 4 * EDGE, 'pelo': 1040}[kind]
    if kind == 'pelo':
        wide = 1024 + 4 * EDGE if len(boxes) > 2 else max(sum(b[0] for b in boxes.values()), 512)
    at, tall = pack(boxes, wide)
    wide = max(at[k][0] + boxes[k][0] for k in at)
    sheet, masks = Image.new('RGBA', (wide, tall)), Image.new('RGB', (wide, tall))
    for k in at:
        # A border of itself, so that nothing of the neighbour shows from afar.
        for img, to in zip(paints[k], (sheet, masks)):
            w, h = img.size
            a = np.pad(np.asarray(img), ((EDGE, EDGE), (EDGE, EDGE), (0, 0)), 'edge')
            to.paste(Image.fromarray(a, img.mode), at[k])

    # The vertices, only those that are used, with the place of their painting.
    keep, index, runs = [], [], []
    seen = {}
    for over in (False, True):
        start = len(index)
        for k, _, what, o in order:
            if o != over:
                continue
            lo, hi = rects[k]
            w, h = paints[k][0].size
            for v in np.concatenate(groups[k]):
                key = (int(v), k)
                if key not in seen:
                    seen[key] = len(keep)
                    q = (uv[v] - lo) / (hi - lo) * [w, h] + np.array(at[k]) + EDGE
                    # In hair, how far along the strand it is.
                    keep.append((int(v), q[0] / wide, q[1] / tall, round(min(1, max(0, float(uv[v][1]))) * 255) if kind == 'pelo' else what))
                index.append(seen[key])
        runs.append([start, len(index) - start])
    ids = np.array([k[0] for k in keep])
    pos, nor, J, W = pos[ids], nor[ids].copy(), J[ids], W[ids]
    what = np.array([k[3] for k in keep], np.uint8)
    head = m.place(next(n for n, b in m.human.items() if b == 'head'))
    if kind == 'cara':
        # Lit almost as a ball: small features would only stain it.
        ball = pos - (head + [0, 0.07, -0.02])
        ball /= np.linalg.norm(ball, axis=1, keepdims=True)
        nor = nor * 0.25 + ball * 0.75
        nor /= np.linalg.norm(nor, axis=1, keepdims=True)

    bones = []
    slot = {}

    def bone(n):
        if n in slot:
            return slot[n]
        up = m.parent.get(n)
        while up is not None and up not in slot and m.human.get(up) is None and up not in skin:
            up = m.parent.get(up)
        above = -1
        if up is not None and m.name[up] not in ('Root', 'Armature') and m.name[n] != 'J_Bip_C_Hips':
            above = bone(up)
        slot[n] = len(bones)
        bones.append({'n': m.human.get(n) or m.name[n], 'p': above, 'at': [round(float(x), 5) for x in m.place(n)]})
        return slot[n]

    if kind == 'cuerpo':
        for n in m.human:
            if 'Eye' not in m.human[n]:
                bone(n)
    for n in sorted({skin[j] for j in J[W > 0.001]}):
        bone(n)
    J2 = np.zeros_like(J)
    for i, n in enumerate(skin):
        if n in slot:
            J2[J == i] = slot[n]
    J2[W <= 0.001] = 0
    w8 = np.round(W / W.sum(1, keepdims=True) * 255).astype(int)
    w8[np.arange(len(w8)), w8.argmax(1)] += 255 - w8.sum(1)

    # What hangs: from each root down, with its strength.
    springs, balls = [], []
    sec = m.vrm['secondaryAnimation']
    for g in sec['boneGroups']:
        for r in g['bones']:
            line, todo = [], [r]
            while todo:
                n = todo.pop(0)
                kids = m.j['nodes'][n].get('children', [])
                if n in slot:
                    tail = m.place(kids[0]) - m.place(n) if kids else None
                    if tail is None:
                        d = m.place(n) - m.place(m.parent[n])
                        tail = d / max(1e-6, np.linalg.norm(d)) * 0.07
                    line.append([slot[n], *[round(float(x), 4) for x in tail]])
                todo += kids
            if line:
                springs.append({'k': round(g['stiffiness'], 3), 'g': round(g['gravityPower'], 3), 'd': g['dragForce'], 'r': round(g['hitRadius'], 4), 'b': line})
    if kind == 'cuerpo':
        for g in sec['colliderGroups']:
            if g['node'] in slot:
                for c in g['colliders']:
                    o = c['offset']
                    # Offsets are written for Unity, that looks the other way.
                    balls.append([slot[g['node']], round(-o['x'], 4), round(o['y'], 4), round(o['z'], 4), round(c['radius'], 4)])

    lo, span = pos.min(0), np.ptp(pos, 0)
    blobs, spec = [], {}

    def put(key, a):
        spec[key] = [sum(len(b) for b in blobs), a.size]
        b = a.tobytes()
        blobs.append(b + b'\0' * (-len(b) % 4))

    put('pos', np.round((pos - lo) / span * 65535).astype(np.uint16))
    put('nor', np.round(nor * 127).astype(np.int8))
    put('uv', np.round(np.clip([[k[1], k[2]] for k in keep], 0, 1) * np.array(65535)).astype(np.uint16))
    put('joint', J2.astype(np.uint8))
    put('weight', w8.astype(np.uint8))
    put('what', what)
    put('index', np.array(index, np.uint16))
    if kind == 'cara':
        names = prims[0].get('extras', mesh.get('extras', {}))['targetNames']
        for key, word in (('blink', 'EYE_Close'), ('angry', 'ALL_Angry'), ('joy', 'ALL_Joy')):
            t = prims[0]['targets'][next(i for i, n in enumerate(names) if n.endswith(word))]
            put(key, np.round(m.read(t['POSITION'])[ids] * flip * 100000).astype(np.int16))
    for key, img, q in (('map', sheet, 84), ('mask', masks.resize((wide // 2, tall // 2)), 80)):
        f = io.BytesIO()
        img.save(f, 'WEBP', quality=q, method=6, exact=True)
        b = f.getvalue()
        spec[key] = [sum(len(x) for x in blobs), len(b)]
        blobs.append(b + b'\0' * (-len(b) % 4))
    info = {
        'spec': spec, 'lo': [round(float(x), 6) for x in lo], 'span': [round(float(x), 6) for x in span],
        'bones': bones, 'runs': runs, 'springs': springs, 'balls': balls,
        'head': [round(float(x), 5) for x in head],
    }
    if kind != 'pelo':
        info['flesh'] = [round(float(x), 4) for x in flesh]
    # Where the face is sewn to the head: the pieces of one fit on another by it.
    f = next(q for q in m.j['meshes'] if q['name'].startswith('Face'))['primitives'][0]['attributes']
    b = next(q for q in m.j['meshes'] if q['name'].startswith('Body'))['primitives'][0]['attributes']
    q, r = m.read(f['POSITION']) * flip - head, m.read(b['POSITION']) * flip - head
    there = {tuple(x) for x in np.round(r, 4)}
    q = np.array([x for x in q if tuple(np.round(x, 4)) in there])
    info['seam'] = [[round(float(x), 5) for x in v] for v in (q.min(0), q.max(0))]
    info['top'] = round(float(r[:, 1].max()), 5)
    text = json.dumps(info, separators=(',', ':')).encode()
    text += b' ' * (-len(text) % 4)
    path = f'{out}/{kind}-{name}.bin'
    open(path, 'wb').write(struct.pack('<I', len(text)) + text + b''.join(blobs))
    print(path, (4 + len(text) + sum(map(len, blobs))) // 1024, 'KB', len(ids), 'vertices', len(index) // 3, 'faces', f'{wide}x{tall}', len(bones), 'bones', info['seam'], info.get('flesh'))
    return sheet, masks


if __name__ == '__main__':
    path, name, out = sys.argv[1:4]
    model = Model(path)
    for kind in ('cuerpo', 'cara', 'pelo'):
        made = piece(model, kind, name, out)
        if made and len(sys.argv) > 4:
            a, b = made
            a.save(f'{sys.argv[4]}/{kind}-{name}.png')
            b.save(f'{sys.argv[4]}/{kind}-{name}-m.png')
