"""Workshop where the monsters are sculpted: volumes that melt into each other, one skin over
all of them, and a painting on top. The creatures themselves are in `criaturas.py`.

Needs numpy, scipy, numba, scikit-image, fast-simplification, xatlas and Pillow.
"""
import colorsys
import gzip
import io
import json
import math
import struct

import fast_simplification
import numba as nb
import numpy as np
import xatlas
from PIL import Image
from scipy.ndimage import distance_transform_edt
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes

STYLES = ['liso', 'pelo', 'escama', 'roca', 'corteza', 'quitina', 'venda', 'metal', 'tela', 'piel', 'pluma', 'hueso', 'anillo']  # fmt: skip


def hexa(c):
    return np.array([int(c[i : i + 2], 16) / 255 for i in (1, 3, 5)])


def mezcla(a, b, k):
    c = hexa(a) * (1 - k) + hexa(b) * k
    return '#' + ''.join('%02x' % round(v * 255) for v in c)


def tono(c, l=1.0, s=1.0, h=0.0):
    r = colorsys.rgb_to_hls(*hexa(c))
    v = colorsys.hls_to_rgb((r[0] + h) % 1, min(1, r[1] * l), min(1, r[2] * s))
    return '#' + ''.join('%02x' % round(x * 255) for x in v)


def giro(r):
    (a, b, c) = r
    X = np.array([[1, 0, 0], [0, math.cos(a), -math.sin(a)], [0, math.sin(a), math.cos(a)]])
    Y = np.array([[math.cos(b), 0, math.sin(b)], [0, 1, 0], [-math.sin(b), 0, math.cos(b)]])
    Z = np.array([[math.cos(c), -math.sin(c), 0], [math.sin(c), math.cos(c), 0], [0, 0, 1]])
    return X @ Y @ Z


# ---------- fields ----------
# One row per volume: kind, melt, then 0 ball: centre, radii, turn (9) / 1 limb: a, b, ra, rb.
@nb.njit(fastmath=True)
def _uno(v, x, y, z):
    if v[0] < 0.5:
        x -= v[2]
        y -= v[3]
        z -= v[4]
        a = v[8] * x + v[11] * y + v[14] * z
        b = v[9] * x + v[12] * y + v[15] * z
        c = v[10] * x + v[13] * y + v[16] * z
        p, q, r = a / v[5], b / v[6], c / v[7]
        k0 = math.sqrt(p * p + q * q + r * r)
        p, q, r = p / v[5], q / v[6], r / v[7]
        k1 = math.sqrt(p * p + q * q + r * r)
        if k1 < 1e-9:
            return -min(v[5], v[6], v[7])
        return k0 * (k0 - 1) / k1
    bx, by, bz = v[5] - v[2], v[6] - v[3], v[7] - v[4]
    px, py, pz = x - v[2], y - v[3], z - v[4]
    t = (px * bx + py * by + pz * bz) / max(1e-9, bx * bx + by * by + bz * bz)
    t = min(1.0, max(0.0, t))
    px -= bx * t
    py -= by * t
    pz -= bz * t
    return math.sqrt(px * px + py * py + pz * pz) - (v[8] + (v[9] - v[8]) * t)


@nb.njit(parallel=True, fastmath=True)
def _campo(V, menos, P):
    out = np.empty(len(P))
    for i in nb.prange(len(P)):
        d = 1e3
        for j in range(len(V)):
            e = _uno(V[j], P[i, 0], P[i, 1], P[i, 2])
            k = V[j, 1]
            if menos[j]:
                h = max(k - abs(d + e), 0.0) / k
                d = max(d, -e) + h * h * k * 0.25
            else:
                h = max(k - abs(d - e), 0.0) / k
                d = min(d, e) - h * h * k * 0.25
        out[i] = d
    return out


@nb.njit(parallel=True, fastmath=True)
def _cada(V, P):
    out = np.empty((len(P), len(V)), np.float32)
    for i in nb.prange(len(P)):
        for j in range(len(V)):
            out[i, j] = _uno(V[j], P[i, 0], P[i, 1], P[i, 2])
    return out


@nb.njit(fastmath=True)
def _h(i, j, k):
    n = (i * 374761393 + j * 668265263 + k * 1274126177) & 0xFFFFFFFF
    n = ((n ^ (n >> 13)) * 1103515245) & 0xFFFFFFFF
    return ((n ^ (n >> 16)) & 0xFFFF) / 65535.0


@nb.njit(parallel=True, fastmath=True)
def ruido(P):
    out = np.empty(len(P))
    for n in nb.prange(len(P)):
        x, y, z = P[n, 0], P[n, 1], P[n, 2]
        i, j, k = math.floor(x), math.floor(y), math.floor(z)
        fx, fy, fz = x - i, y - j, z - k
        fx = fx * fx * (3 - 2 * fx)
        fy = fy * fy * (3 - 2 * fy)
        fz = fz * fz * (3 - 2 * fz)
        i, j, k = int(i), int(j), int(k)
        s = 0.0
        for a in (0, 1):
            for b in (0, 1):
                for c in (0, 1):
                    w = (fx if a else 1 - fx) * (fy if b else 1 - fy) * (fz if c else 1 - fz)
                    s += w * _h(i + a, j + b, k + c)
        out[n] = s
    return out


def nubes(P, f, oct=3):
    s, a, t = 0, 1, 0
    for o in range(oct):
        s = s + a * ruido(P * f * 2**o + 17.3 * o)
        t += a
        a *= 0.55
    return s / t


# ---------- sculpting ----------
class Bloque:
    """Volumes that are one single skin."""

    def __init__(self, paso, caras, k, bulto=None):
        self.paso, self.caras, self.k, self.bulto = paso, caras, k, bulto
        self.v, self.menos, self.info = [], [], []

    def campo(self, P):
        P = np.asarray(P, float)
        d = _campo(np.array(self.v), np.array(self.menos), P)
        if self.bulto:
            near = np.abs(d) < 0.12
            d[near] -= self.bulto(P[near])
        return d

    def normal(self, P, e=0.004):
        n = np.stack([self.campo(P + d) - self.campo(P - d) for d in np.eye(3) * e], 1)
        return n / np.maximum(1e-9, np.linalg.norm(n, axis=1, keepdims=True))

    def malla(self):
        lo, hi = [], []
        for v, m in zip(self.v, self.menos):
            if m:
                continue
            if v[0] < 0.5:
                c, r = np.array(v[2:5]), max(v[5:8])
                lo.append(c - r), hi.append(c + r)
            else:
                a, b, r = np.array(v[2:5]), np.array(v[5:8]), max(v[8:10])
                lo.append(np.minimum(a, b) - r), hi.append(np.maximum(a, b) + r)
        h = self.paso
        lo, hi = np.min(lo, 0) - 4 * h, np.max(hi, 0) + 4 * h
        n = np.ceil((hi - lo) / h).astype(int)
        # First from afar, and then only where the skin is.
        c = 4
        m = np.ceil(n / c).astype(int) + 1
        g = np.stack(np.meshgrid(*[np.arange(q) for q in m], indexing='ij'), -1).reshape(-1, 3)
        rough = self.campo(lo + (g + 0.5) * c * h - 0.5 * h).reshape(m)
        near = np.abs(rough) < c * h * 1.9 + (0.05 if self.bulto else 0)
        full = np.repeat(np.repeat(np.repeat(rough, c, 0), c, 1), c, 2)
        mask = np.repeat(np.repeat(np.repeat(near, c, 0), c, 1), c, 2)
        at = np.argwhere(mask)
        full[mask] = self.campo(lo + at * h)
        P, F, _, _ = marching_cubes(full, 0, spacing=(h, h, h))
        P += lo
        if len(F) > self.caras:
            P, F = fast_simplification.simplify(P.astype(np.float32), F, target_count=self.caras, agg=3)
        P = P.astype(float)
        for _ in range(2):
            P -= self.normal(P) * self.campo(P)[:, None] * 0.9
        F = np.asarray(F)
        N = self.normal(P)
        # Outwards.
        f = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
        if (f * N[F[:, 0]]).sum() < 0:
            F = F[:, ::-1]
        return P, N, F


class Escultura:
    def __init__(self, huesos, lado=768):
        self.huesos, self.lado = huesos, lado
        self.nombres = list(huesos)
        self.grano = 1.0
        self.piezas = []
        self.bloques = []
        self.bloque(0.012, 5000, 0.05)

    def bloque(self, paso=0.012, caras=1500, k=0.03, bulto=None):
        self.b = Bloque(paso, caras, k, bulto)
        self.bloques.append(self.b)
        return self.b

    def de(self, hueso):
        """The skin where that bone is."""
        return next((i for i, b in enumerate(self.bloques) if any(x[0] == hueso for x in b.info)), 0)

    def sobre(self, i):
        self.b = self.bloques[i]

    def en(self, hueso):
        return np.array(self.huesos[hueso]['at'], float)

    # -- volumes. `par` makes the other side too, with the bones that end in R or -x.
    def _otro(self, h):
        if h in self.huesos and h.endswith('L'):
            return h[:-1] + 'R'
        for a, b in (('FL', 'FR'), ('BL', 'BR')):
            if a in h:
                return h.replace(a, b)
        if h.startswith('leg') and h[3:].isdigit():
            return 'leg%d' % (int(h[3:]) + 4)
        return h

    def bola(self, h, p, r, c, estilo='liso', k=None, giro_=(0, 0, 0), menos=False, par=False, hacia=None, metal=0, luz=0, mano=1):  # fmt: skip
        r = (r, r, r) if np.isscalar(r) else r
        R = giro(giro_)
        if mano < 0:
            R = np.diag([-1, 1, 1]) @ R @ np.diag([-1, 1, 1])
        self.b.v.append([0, k or self.b.k, *p, *r, *R.reshape(-1)])
        self.b.menos.append(menos)
        self.b.info.append((h, hexa(c), estilo, hacia, metal, luz))
        if par:
            q = (-p[0], p[1], p[2])
            o = None if hacia is None else (-hacia[0], hacia[1], hacia[2])
            self.bola(self._otro(h), q, r, c, estilo, k, giro_, menos, False, o, metal, luz, -1)

    def tubo(self, h, pts, c, estilo='liso', k=None, menos=False, par=False, metal=0, luz=0):
        """Limb through points (x, y, z, radius). `h` may be one bone per stretch."""
        for i in range(len(pts) - 1):
            a, b = pts[i], pts[i + 1]
            v = [1, k or self.b.k, *a[:3], *b[:3], a[3], b[3]]
            self.b.v.append(v + [0] * (17 - len(v)))
            self.b.menos.append(menos)
            w = np.array(b[:3], float) - a[:3]
            hh = h if isinstance(h, str) else h[i]
            self.b.info.append((hh, hexa(c), estilo, tuple(w), metal, luz))
        if par:
            o = self._otro(h) if isinstance(h, str) else [self._otro(x) for x in h]
            self.tubo(o, [(-p[0], *p[1:]) for p in pts], c, estilo, k, menos, False, metal, luz)

    # -- pieces with a shape of their own
    def pieza(self, h, P, N, F, c, estilo='liso', hacia=(0, -1, 0), metal=0, luz=0, ondea=None, tinta=1, uv=None, pinta=None, par=False):  # fmt: skip
        P, N, F = np.asarray(P, float), np.asarray(N, float), np.asarray(F)
        self.piezas.append(
            dict(h=h, P=P, N=N, F=F, c=c, e=estilo, hacia=hacia, metal=metal, luz=luz, ondea=ondea, tinta=tinta, uv=uv, pinta=pinta)  # fmt: skip
        )
        if par:
            m = np.array([-1, 1, 1])
            o = self._otro(h) if isinstance(h, str) else [(self._otro(a), w) for a, w in h]
            self.pieza(o, P * m, N * m, F[:, ::-1], c, estilo, np.array(hacia) * m, metal, luz, ondea, tinta, uv, pinta)  # fmt: skip

    def cuerno(self, h, pts, r, c, punta=None, lados=7, tramos=9, plano=1.0, forma=None, estilo='hueso', par=False, arriba=(0, 1, 0), **o):  # fmt: skip
        """Horn, claw, fang, spike or lock of hair along a curve."""
        P, T, t = curva(pts, tramos)
        up = np.array(arriba, float)
        prof = forma or (lambda t: (1 - t) ** 0.8)
        A, B = [], []
        s = np.cross(T[0], up)
        if np.linalg.norm(s) < 1e-3:
            s = np.cross(T[0], [0.3, 0.2, 1])
        for i in range(len(P)):
            s = s - T[i] * (s @ T[i])
            s /= np.linalg.norm(s)
            A.append(s), B.append(np.cross(s, T[i]))
        A, B = np.array(A), np.array(B)
        a = np.arange(lados) / lados * 2 * np.pi
        R = np.array([max(0.0, prof(x)) for x in t]) * r
        ring = np.cos(a)[None, :, None] * A[:, None] + plano * np.sin(a)[None, :, None] * B[:, None]
        N = np.cos(a)[None, :, None] * A[:, None] * plano + np.sin(a)[None, :, None] * B[:, None]
        V = P[:, None] + ring * R[:, None, None]
        n = len(P)
        F = []
        for i in range(n - 1):
            for j in range(lados):
                q, w = i * lados + j, i * lados + (j + 1) % lados
                F.append((q, q + lados, w))
                if i < n - 2 or R[-1] > 1e-6:
                    F.append((w, q + lados, w + lados))
        N = N.reshape(-1, 3)
        N /= np.maximum(1e-9, np.linalg.norm(N, axis=1, keepdims=True))
        V = V.reshape(-1, 3)
        F = np.array(F)
        f = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
        if (f * N[F[:, 0]]).sum() < 0:
            F = F[:, ::-1]
        uv = np.stack([np.tile(np.arange(lados) / lados, n), np.repeat(t, lados)], 1)
        if punta:
            c0, c1 = hexa(c) if isinstance(c, str) else c, hexa(punta)
            o['pinta'] = lambda C, uv, P: np.clip(uv[:, 1:] * 1.5 - 0.35, 0, 1) * (c1 - c0) + C
        self.pieza(h, V, N, F, c, estilo, P[-1] - P[0], uv=uv, par=par, **o)
        return V

    def lamina(self, h, f, c, cols=8, filas=8, estilo='tela', grueso=0.0, par=False, **o):
        """Cloth or membrane from f(u, v)."""
        U, W = np.meshgrid(np.linspace(0, 1, cols + 1), np.linspace(0, 1, filas + 1))
        uv = np.stack([U.ravel(), W.ravel()], 1)
        V = np.array([f(u, v) for u, v in uv], float)
        F = []
        for r in range(filas):
            for q in range(cols):
                a = r * (cols + 1) + q
                F += [(a, a + cols + 1, a + 1), (a + 1, a + cols + 1, a + cols + 2)]
        F = np.array(F)
        N = normales(V, F)
        self.pieza(h, V, N, F, c, estilo, V[-1] - V[0], uv=uv, par=par, **o)

    def placa(self, h, f, c, cols=10, filas=8, grueso=0.012, **o):
        """Closed plate: a sheet with a thickness and its border."""
        U, W = np.meshgrid(np.linspace(0, 1, cols + 1), np.linspace(0, 1, filas + 1))
        uv = np.stack([U.ravel(), W.ravel()], 1)
        V = np.array([f(u, v) for u, v in uv], float)
        w = cols + 1
        F = []
        for r in range(filas):
            for q in range(cols):
                a = r * w + q
                F += [(a, a + w, a + 1), (a + 1, a + w, a + w + 1)]
        F = np.array(F)
        N = normales(V, F)
        if o.pop('fuera', None) is not None:
            pass
        c0 = V.mean(0)
        n = len(V)
        inner = V - N * grueso
        edge = [i for i in range(w)] + [r * w + cols for r in range(1, filas + 1)]
        edge += [filas * w + q for q in range(cols - 1, -1, -1)] + [r * w for r in range(filas - 1, 0, -1)]
        G = [(e, e2, e + n) for e, e2 in zip(edge, edge[1:] + edge[:1])]
        G += [(e2, e2 + n, e + n) for e, e2 in zip(edge, edge[1:] + edge[:1])]
        F = np.concatenate([F, F[:, ::-1] + n, G])
        self.pieza(h, np.concatenate([V, inner]), np.concatenate([N, -N]), F, c, o.pop('estilo', 'metal'), V[-1] - V[0], uv=np.concatenate([uv, uv]), **o)  # fmt: skip
        return c0

    def loc(self, h, pts):
        """From the axes of a bone to those of the figure."""
        m = np.array(self.huesos[h]['m']).reshape(4, 4).T
        return [tuple(m[:3, :3] @ np.array(p[:3], float) + m[:3, 3]) + tuple(p[3:]) for p in pts]

    def pegado(self, h, f, c, sobre=0.012, cols=12, filas=8, grueso=0.01, bloque=None, borde=None, ancho=0.07, estilo='metal', metal=0.8, par=False, comba=None, luz_=None, eje=None, **o):  # fmt: skip
        """Plate or cloth that takes the shape of what is under it. `comba(u, v)` lifts it."""
        b = self.bloques[self.de(h) if bloque is None else bloque]
        U, W = np.meshgrid(np.linspace(0, 1, cols + 1), np.linspace(0, 1, filas + 1))
        uv = np.stack([U.ravel(), W.ravel()], 1)
        P = np.array([f(u, v) for u, v in uv], float)
        off = sobre + (np.array([comba(u, v) for u, v in uv]) if comba else np.zeros(len(uv)))
        if eje is None and np.abs(P[:, 2]).min() >= 0.3:
            # Laid on the chest or on the back, straight from the front.
            eje = lambda u, v: np.array(f(u, v), float) * [1, 1, 0]  # noqa: E731
        if eje:
            # From the axis outwards, until there is no more flesh: it never lands on another limb.
            C = np.array([eje(u, v) for u, v in uv], float)
            d = P - C
            top = np.linalg.norm(d, axis=1)
            d /= top[:, None]
            out = np.zeros(len(P))
            go = np.ones(len(P), bool)
            for _ in range(60):
                q = b.campo(C + d * out[:, None])
                go &= (q < off) & (out < top)
                out = np.where(go, np.minimum(top, out + np.clip((off - q) * 0.8, 0.0015, 0.02)), out)
            P = C + d * out[:, None]
        else:
            for _ in range(5):
                P -= b.normal(P) * (b.campo(P) - off)[:, None] * 0.8
        g = {(round(u, 5), round(v, 5)): p for (u, v), p in zip(uv, P)}
        pinta = o.pop('pinta', None)
        if borde and not pinta:
            pinta = ribete(borde, ancho, luz_)
        elif isinstance(h, str) and h == '*':
            pass
        self.placa(h, lambda u, v: g[(round(u, 5), round(v, 5))], c, cols, filas, grueso, estilo=estilo, metal=metal, par=par, pinta=pinta, **o)  # fmt: skip

    def manga(self, h, a, b, c, ang=(-2.4, 2.4), r=0.14, frente=(0, 0, 1), alto=None, **o):
        """Piece round a limb that goes from a to b. `alto(u)` gives the start and end of each strip."""
        a, b = np.array(a, float), np.array(b, float)
        d = (b - a) / np.linalg.norm(b - a)
        z = np.array(frente, float)
        z -= d * (z @ d)
        z /= np.linalg.norm(z)
        x = np.cross(z, d) * -1
        if x[0] < 0:
            x = -x

        def f(u, v):
            t = ang[0] + (ang[1] - ang[0]) * u
            lo, hi = alto(u) if alto else (0, 1)
            return a + (b - a) * (lo + (hi - lo) * v) + (z * math.cos(t) + x * math.sin(t)) * r

        def eje(u, v):
            lo, hi = alto(u) if alto else (0, 1)
            return a + (b - a) * (lo + (hi - lo) * v)

        self.pegado(h, f, c, eje=eje, **o)

    def ojo(self, h, p, r, c, mira=(0, 0, 1), par=True, rasgado=True, blanco='#140b14', aplasta=0.6, inclina=0.0, brillo=1.0):  # fmt: skip
        """Drawn eye: dark round it, an iris that shines, and a slit."""
        n = 14
        m = np.array(mira, float)
        m /= np.linalg.norm(m)
        s = np.cross([0, 1, 0], m)
        s /= np.linalg.norm(s)
        u = np.cross(m, s)
        s, u = s * math.cos(inclina) + u * math.sin(inclina), u * math.cos(inclina) - s * math.sin(inclina)
        V, N, uv, F = [np.array(p) + m * r * 0.35], [m], [(0, 0)], []
        for j, q in enumerate((0.5, 1.0)):
            for i in range(n):
                a = i / n * 2 * math.pi
                x, y = math.cos(a) * q, math.sin(a) * q
                # The corners are pointed.
                yy = y * aplasta * (1 - 0.35 * x * x)
                V.append(np.array(p) + s * r * x + u * r * yy + m * r * 0.35 * (1 - q * q * 1.35))
                N.append(m + (s * x + u * y) * 0.5 * q)
                uv.append((x, y))
        for i in range(n):
            j = (i + 1) % n
            F += [(0, 1 + i, 1 + j), (1 + i, 1 + n + i, 1 + n + j), (1 + i, 1 + n + j, 1 + j)]
        N = np.array(N)
        N /= np.linalg.norm(N, axis=1, keepdims=True)
        V = np.array(V)
        F = np.array(F)
        f = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
        if (f * N[F[:, 0]]).sum() < 0:
            F = F[:, ::-1]
        i0, w0 = hexa(c), hexa(blanco)

        def pinta(C, uv, P):
            x, y = uv[:, 0], uv[:, 1]
            q = np.hypot(x * (1.15 if rasgado else 1), y * 0.8)
            iris = suave(0.78, 0.7, q)
            C = w0 + (i0 - w0) * iris[:, None]
            C = C * (0.72 + 0.5 * suave(0.5, -0.6, y))[:, None]
            C = C + (1 - C) * (0.55 * suave(0.42, 0.1, np.hypot(x, y + 0.25)) * iris)[:, None]
            pup = suave(0.13, 0.07, np.abs(x) + 0.12 * y * y) if rasgado else suave(0.34, 0.28, np.hypot(x, y))
            C = C * (1 - 0.92 * pup)[:, None]
            g = suave(0.2, 0.14, np.hypot(x + 0.28, y - 0.35))
            C = C + (1 - C) * g[:, None]
            lum = np.clip(iris * (1 - pup) * brillo, 0, 1)
            return np.concatenate([np.clip(C, 0, 1), lum[:, None]], 1)

        self.pieza(h, V, N, F, c, 'liso', uv=np.array(uv, float), pinta=pinta, tinta=0, par=par)

    def mechones(self, zona, n, largo, ancho, c=None, alza=0.25, semilla=1, estilo='pelo', punta=None, caida=0.35, plano=0.3, tramos=4, lados=3, bloque=0, var=0.35, riza=0.0, ondea=0):  # fmt: skip
        """Locks that grow out of the skin where `zona(P, N)` says (0 to 1), along the flow."""
        b = self.bloques[bloque]
        P, N, F = b.malla_() if hasattr(b, 'malla_') else self._listo(b)
        rng = np.random.default_rng(semilla)
        A = np.linalg.norm(np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]), axis=1)
        ctr = P[F].mean(1)
        w = A * np.clip(zona(ctr, N[F].mean(1)), 0, 1)
        if w.sum() <= 0:
            return
        i = rng.choice(len(F), n * 14, p=w / w.sum())
        r = np.sort(rng.random((len(i), 2)), 1)
        q = np.stack([r[:, 0], r[:, 1] - r[:, 0], 1 - r[:, 1]], 1)
        cand = (P[F[i]] * q[:, :, None]).sum(1)
        # As far from each other as they can be.
        keep = [0]
        dist = np.linalg.norm(cand - cand[0], axis=1)
        for _ in range(min(n, len(cand)) - 1):
            j = int(dist.argmax())
            keep.append(j)
            dist = np.minimum(dist, np.linalg.norm(cand - cand[j], axis=1))
        Q = cand[keep]
        nq = b.normal(Q)
        W, Wc, flow = self._quien(b, Q)
        bajo = Wc @ np.array([x[1] for x in b.info])
        # Each one walks over the skin, and lifts off it little by little.
        K = len(Q)
        L = largo * (1 + var * (rng.random(K) * 2 - 1))
        f = flow - nq * (flow * nq).sum(1, keepdims=True)
        f /= np.maximum(1e-6, np.linalg.norm(f, axis=1, keepdims=True))
        turn = (rng.random(K) - 0.5) * 0.6
        d = f * np.cos(turn)[:, None] + np.cross(nq, f) * np.sin(turn)[:, None]
        riz = riza * (rng.random(K) - 0.5)
        x, m = Q - d * L[:, None] * 0.1, nq
        way = [Q - d * L[:, None] * 0.12 - nq * ancho * 0.25]
        for t in (0.25, 0.5, 0.75, 1.0):
            d = d - np.array([0, caida * 0.3, 0]) + np.cross(m, d) * riz[:, None]
            d = d - m * (d * m).sum(1, keepdims=True) * (1 - alza)
            d /= np.maximum(1e-6, np.linalg.norm(d, axis=1, keepdims=True))
            x = x + d * L[:, None] * 0.28
            alto = ancho * 0.12 + L * alza * t ** 1.4 * 0.8
            free = min(1.0, alza * 1.2)
            m2 = b.normal(x)
            x = x + m2 * ((alto - b.campo(x)) * (1 - free))[:, None] + nq * (L * alza * 0.22 * free)[:, None]
            m = m2 * (1 - free) + nq * free
            m /= np.maximum(1e-6, np.linalg.norm(m, axis=1, keepdims=True))
            way.append(x)
        way = np.stack(way, 1)
        for p, m, wh, pts, cb in zip(Q, nq, W, way, bajo):
            col = np.clip(cb * (0.8 + 0.42 * rng.random()), 0, 1) if c is None else c(p, rng) if callable(c) else tono(c, 0.88 + 0.24 * rng.random())
            hs = [(self.nombres[k], float(wh[k])) for k in np.argsort(-wh)[:2] if wh[k] > 0.05]
            before = len(self.piezas)
            forma = lambda t: max(0.0, (0.75 + 0.9 * t) * (1 - t) ** 0.7) if t < 1 else 0
            self.cuerno(hs, pts, ancho * (0.8 + 0.4 * rng.random()), col, punta, lados, tramos, plano, forma, estilo, arriba=m, ondea=ondea or None)  # fmt: skip
            # Lit as one coat with the skin it grows from.
            z = self.piezas[before]
            z['N'] = z['N'] * 0.45 + m * 0.75
            z['N'] /= np.linalg.norm(z['N'], axis=1, keepdims=True)

    # -- who is where
    def _listo(self, b):
        if not hasattr(b, 'hecho'):
            b.hecho = b.malla()
        return b.hecho

    def _quien(self, b, P, fino=0.02):
        """Share of each bone, and of each volume, at every point; and the way the hair grows."""
        D = _cada(np.array(b.v), np.asarray(P, float))
        D[:, np.array(b.menos)] += 0.0
        real = D.copy()
        real[:, np.array(b.menos)] = 9
        real -= real.min(1, keepdims=True)
        Wb = np.exp(-real / max(fino, b.k * 0.55))
        Wb /= Wb.sum(1, keepdims=True)
        W = np.zeros((len(P), len(self.nombres)), np.float32)
        for j, x in enumerate(b.info):
            W[:, self.nombres.index(x[0])] += Wb[:, j]
        Wc = np.exp(-real / max(0.008, b.k * 0.22))
        cut = np.array(b.menos)
        # What was carved shows the colour of the knife.
        if cut.any():
            Wc[:, cut] = 8 * np.exp(-np.abs(D[:, cut]) / 0.004)
        Wc /= Wc.sum(1, keepdims=True)
        way = np.array([x[3] if x[3] is not None else (0, -0.35, -1) for x in b.info], float)
        way /= np.maximum(1e-9, np.linalg.norm(way, axis=1, keepdims=True))
        return W, Wc, Wb @ way

    # ---------- skin, painting and file ----------
    def hornea(self, ruta, gamma=1.0, ver=None):
        S = self.lado
        partes = []
        for b in self.bloques:
            if not b.v:
                continue
            P, N, F = self._listo(b)
            W, _, _ = self._quien(b, P)
            metal = np.array([x[4] for x in b.info])
            _, Wc, _ = self._quien(b, P)
            partes.append(dict(P=P, N=N, F=F, W=W, fx=np.stack([Wc @ metal, 0 * P[:, 0], 0 * P[:, 0] + 1], 1), b=b))
        for z in self.piezas:
            W = np.zeros((len(z['P']), len(self.nombres)), np.float32)
            for h, w in [(z['h'], 1.0)] if isinstance(z['h'], str) else z['h']:
                W[:, self.nombres.index(h)] += w
            W /= W.sum(1, keepdims=True)
            v = np.zeros(len(W))
            if z['ondea']:
                y = z['uv'][:, 1]
                v = z['ondea'] * y * y
            partes.append(dict(P=z['P'], N=z['N'], F=z['F'], W=W, fx=np.stack([v * 0 + z['metal'], v, v * 0 + z['tinta']], 1), z=z))  # fmt: skip
        atlas = xatlas.Atlas()
        for p in partes:
            atlas.add_mesh(p['P'].astype(np.float32), p['F'].astype(np.uint32), p['N'].astype(np.float32))
        co, po = xatlas.ChartOptions(), xatlas.PackOptions()
        co.max_cost = 9.0
        co.normal_deviation_weight = 0.7
        co.normal_seam_weight = 0.5
        po.resolution, po.padding, po.bilinear = S, 3, True
        # The scale that fits in one square, by halves.
        lo, hi = 20.0, 2500.0
        for _ in range(9):
            mid = math.sqrt(lo * hi)
            po.texels_per_unit = mid
            a2 = xatlas.Atlas()
            for p in partes:
                a2.add_mesh(p['P'].astype(np.float32), p['F'].astype(np.uint32), p['N'].astype(np.float32))
            a2.generate(co, po)
            if a2.atlas_count == 1 and a2.height <= S and a2.width <= S:
                lo, atlas, wh = mid, a2, (a2.width, a2.height)
            else:
                hi = mid
        img = np.zeros((S, S, 4), np.float32)
        full = np.zeros((S, S), bool)
        out = {k: [] for k in ('P', 'N', 'UV', 'W', 'fx', 'F')}
        n = 0
        for i, p in enumerate(partes):
            vm, F, uv = atlas[i]
            px = uv * np.array(wh)
            tex = _pinta(px, F.astype(np.int64), S)
            yy, xx = np.nonzero(tex[..., 3] > 0)
            tri, b1, b2 = tex[yy, xx, 0].astype(int), tex[yy, xx, 1], tex[yy, xx, 2]
            bary = np.stack([1 - b1 - b2, b1, b2], 1)
            V = vm[F[tri]]
            X = (p['P'][V] * bary[..., None]).sum(1)
            M = (p['N'][V] * bary[..., None]).sum(1)
            M /= np.maximum(1e-9, np.linalg.norm(M, axis=1, keepdims=True))
            if len(X):
                if 'b' in p:
                    img[yy, xx] = self._color(p['b'], X, M)
                else:
                    z = p['z']
                    uvz = None if z['uv'] is None else (z['uv'][V] * bary[..., None]).sum(1)
                    img[yy, xx] = self._suelto(z, X, M, uvz)
                full[yy, xx] = True
            for k, v in (('P', p['P'][vm]), ('N', p['N'][vm]), ('UV', px / S), ('W', p['W'][vm]), ('fx', p['fx'][vm]), ('F', F + n)):  # fmt: skip
                out[k].append(v)
            n += len(vm)
        P, N, UV, W, fx, F = (np.concatenate(out[k]) for k in ('P', 'N', 'UV', 'W', 'fx', 'F'))
        # The colour spills over the edges, so that no seam is seen from afar.
        idx = distance_transform_edt(~full, return_distances=False, return_indices=True)
        img = img[idx[0], idx[1]]
        rgb = np.clip(img[..., :3], 0, 1) ** gamma
        im = np.concatenate([rgb, 1 - np.clip(img[..., 3:], 0, 1)], -1)
        # Whoever is wholly transparent loses its colour in some browsers.
        im[..., 3] = 0.25 + 0.75 * im[..., 3]
        pic = Image.fromarray((im * 255 + 0.5).astype(np.uint8), 'RGBA')
        buf = io.BytesIO()
        pic.save(buf, 'WEBP', quality=84, alpha_quality=80, exact=True, method=6)
        if ver:
            Image.fromarray((rgb * 255).astype(np.uint8)).save(ver)
        top = np.argsort(-W, 1)[:, :4]
        w4 = np.take_along_axis(W, top, 1)
        w4[w4 < 0.03] = 0
        w4 /= w4.sum(1, keepdims=True)
        q = np.round(w4 * 255).astype(int)
        q[:, 0] += 255 - q.sum(1)
        lo_, hi_ = P.min(0), P.max(0)
        assert len(P) < 65536
        F = orden(F, len(P))
        data = {
            'pos': np.round((P - lo_) / (hi_ - lo_) * 65535).astype('<u2'),
            'uv': np.round(np.clip(UV, 0, 1) * 65535).astype('<u2'),
            'index': F.astype('<u2'),
            'nor': np.round(N * 127).astype(np.int8),
            'joint': top.astype(np.uint8),
            'weight': q.astype(np.uint8),
            'fx': np.round(np.clip(fx, 0, 1) * 255).astype(np.uint8),
            'map': np.frombuffer(buf.getvalue(), np.uint8),
        }
        spec, body = {}, b''
        for k, v in data.items():
            raw = v.tobytes()
            spec[k] = [len(body), v.size if k != 'map' else len(raw)]
            body += raw + b'\0' * (-len(raw) % 4)
        info = {'lo': [round(float(x), 5) for x in lo_], 'span': [round(float(x), 5) for x in hi_ - lo_], 'bones': self.nombres, 'spec': spec}  # fmt: skip
        head = json.dumps(info, separators=(',', ':')).encode()
        head += b' ' * (-(len(head)) % 4)
        with open(ruta, 'wb') as f:
            raw = gzip.compress(struct.pack('<I', len(head)) + head + body, 9, mtime=0)
            f.write(raw)
        return len(P), len(F), len(raw)

    # -- colour
    def _color(self, b, P, N):
        W, Wc, flow = self._quien(b, P)
        cols = np.array([x[1] for x in b.info])
        C = Wc @ cols
        T = flow - N * (flow * N).sum(1, keepdims=True)
        T /= np.maximum(1e-6, np.linalg.norm(T, axis=1, keepdims=True))
        out = np.zeros_like(C)
        tot = np.zeros(len(P))
        for e in {x[2] for x in b.info}:
            w = Wc[:, [i for i, x in enumerate(b.info) if x[2] == e]].sum(1)
            m = w > 0.02
            if m.any():
                out[m] += textura(e, C[m], P[m] * self.grano, N[m], T[m]) * w[m, None]
                tot += w * m
        C = out / np.maximum(1e-6, tot[:, None])
        # Where the light does not reach, and where edges catch it.
        ao = np.zeros(len(P))
        for h, k in ((0.02, 0.9), (0.05, 0.8), (0.11, 0.6)):
            ao += k * np.clip(h - b.campo(P + N * h), 0, None) / h
        C = sombra(C, np.clip(ao * 0.55, 0, 1))
        ridge = np.clip((b.campo(P - N * 0.014) + 0.014) / 0.014, 0, 1)
        C = C + (1 - C) * (ridge * 0.4)[:, None] * C
        C = luz_alta(C, N)
        luz = Wc @ np.array([x[5] for x in b.info])
        extra = getattr(self, 'retoque', None)
        if extra:
            C, luz = extra(b, C, luz, P, N, Wc)
        return np.concatenate([np.clip(C, 0, 1), np.clip(luz, 0, 1)[:, None]], 1)

    def _suelto(self, z, P, N, uv):
        C = np.tile(hexa(z['c']) if isinstance(z['c'], str) else z['c'], (len(P), 1))
        luz = np.full(len(P), float(z['luz']))
        if z['pinta'] and uv is not None:
            C = z['pinta'](C, uv, P)
            if C.shape[1] == 4:
                return C
        t = np.array(z['hacia'], float)
        T = t - N * (N @ t)[:, None]
        T /= np.maximum(1e-6, np.linalg.norm(T, axis=1, keepdims=True))
        if z['luz'] < 0.5:
            C = textura(z['e'], C, P, N, T)
            if uv is not None and z['e'] in ('hueso', 'pelo', 'pluma'):
                # Darker at the root.
                C = sombra(C, 0.55 * suave(0.45, 0.0, uv[:, 1]))
            C = luz_alta(C, N)
        elif uv is not None:
            C = C + (1 - C) * (0.35 * suave(0.2, 1, uv[:, 1]))[:, None]
        return np.concatenate([np.clip(C, 0, 1), luz[:, None]], 1)


def ribete(color, ancho=0.07, luz=None):
    """Border of another metal, with a dark line inside, as on the armour of the player."""
    c1 = hexa(color)

    def pinta(C, uv, P):
        d = np.minimum(np.minimum(uv[:, 0], 1 - uv[:, 0]) * 1.3, np.minimum(uv[:, 1], 1 - uv[:, 1]))
        k = suave(ancho, ancho * 0.86, d)
        l = suave(ancho * 1.4, ancho * 1.05, d) * (1 - k)
        C = C * (1 - 0.75 * l)[:, None]
        C = C + (c1 - C) * k[:, None]
        # A drawing bitten into the metal.
        q = np.abs(np.sin(nubes(P * [1, 1, 1], 9) * 26))
        e = suave(0.16, 0.06, q) * suave(ancho * 1.6, ancho * 2.4, d)
        return C * (1 - 0.42 * e)[:, None]

    return pinta


def suave(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def sombra(C, k):
    """Shadows lean to violet instead of going grey."""
    d = C * np.array([0.4, 0.34, 0.5]) + np.array([0.012, 0.0, 0.03])
    return C + (d - C) * np.asarray(k)[:, None]


def luz_alta(C, N):
    up = N[:, 1:2]
    C = C * (1 + 0.13 * up)
    return C + np.clip(-up, 0, 1) * np.array([-0.012, -0.01, 0.014])


def hebras(P, T, fino, largo, n=11):
    """Noise combed along the flow."""
    s = np.linspace(-0.5, 0.5, n)
    v = sum(ruido((P + T * (x * largo)) * fino) for x in s) / n
    return np.clip((v - 0.5) * 2.6 + 0.5, 0, 1)


def celdas(P, lado, semilla=0, T=None, estira=1.0):
    """Cells over the surface: distance to the edge, number, and where in the cell along T."""
    Q = P / lado
    if T is not None and estira != 1:
        Q = Q
    rng = np.random.default_rng(semilla)
    key = np.unique(np.round(Q * 1.6).astype(int), axis=0)
    S = (key + (rng.random(key.shape) - 0.5) * 0.75) / 1.6
    d, i = cKDTree(S).query(Q, k=2)
    borde = (d[:, 1] ** 2 - d[:, 0] ** 2) / np.maximum(1e-6, 2 * np.linalg.norm(S[i[:, 1]] - S[i[:, 0]], axis=1))
    a = 0 if T is None else ((Q - S[i[:, 0]]) * T).sum(1)
    return borde, rng.random(len(S))[i[:, 0]], a


@nb.njit(parallel=True, fastmath=True)
def losas(P):
    """Cells that fill all of space: how far to the edge, and the number of the cell."""
    e, w = np.empty(len(P)), np.empty(len(P))
    for n in nb.prange(len(P)):
        i, j, k = int(math.floor(P[n, 0])), int(math.floor(P[n, 1])), int(math.floor(P[n, 2]))
        d0, d1, who = 9.0, 9.0, 0.0
        for a in range(i - 1, i + 2):
            for b in range(j - 1, j + 2):
                for c in range(k - 1, k + 2):
                    x = a + 0.15 + 0.7 * _h(a, b, c) - P[n, 0]
                    y = b + 0.15 + 0.7 * _h(a + 57, b, c) - P[n, 1]
                    z = c + 0.15 + 0.7 * _h(a, b + 91, c) - P[n, 2]
                    d = math.sqrt(x * x + y * y + z * z)
                    if d < d0:
                        d0, d1, who = d, d0, _h(a, b, c + 33)
                    elif d < d1:
                        d1 = d
        e[n], w[n] = d1 - d0, who
    return e, w


def textura(e, C, P, N, T):
    """Paints one kind of matter. Colours are those of the screen."""
    if e == 'liso':
        return C * (0.95 + 0.1 * nubes(P, 14))[:, None]
    if e == 'pelo':
        big = hebras(P, T, 44, 0.24, 17)
        fine = hebras(P + 3.1, T, 105, 0.11, 17)
        v = 0.6 * big + 0.4 * fine
        C = C * (0.9 + 0.22 * nubes(P, 6))[:, None]
        C = sombra(C, 0.5 * suave(0.44, 0.22, v))
        return C + (1 - C) * C * (0.55 * suave(0.62, 0.8, v))[:, None]
    if e == 'pluma':
        b, i, a = celdas(P, 0.085, 3, T)
        v = hebras(P, T, 90, 0.05)
        C = C * (0.93 + 0.14 * i)[:, None]
        C = sombra(C, 0.36 * suave(0.05, 0.0, b) + 0.16 * suave(0.5, 0.25, v))
        return C + (1 - C) * C * (0.5 * suave(0.0, 0.5, a) * suave(0.02, 0.14, b))[:, None]
    if e == 'barba':
        v = hebras(P, T, 60, 0.1)
        C = C * (0.95 + 0.1 * nubes(P, 6))[:, None]
        return sombra(C, 0.3 * suave(0.45, 0.25, v))
    if e == 'escama':
        b, i, a = celdas(P, 0.058, 5, T)
        C = C * (0.85 + 0.3 * i)[:, None] * (0.92 + 0.16 * nubes(P, 5))[:, None]
        C = sombra(C, 0.75 * suave(0.09, 0.0, b) + 0.2 * suave(0.1, -0.5, a))
        return C + (1 - C) * C * (0.75 * suave(0.0, 0.45, a) * suave(0.05, 0.2, b))[:, None]
    if e == 'roca':
        q = P + 0.03 * np.stack([nubes(P + s, 9) for s in (0, 5, 9)], 1)
        b, i, _ = celdas(q, 0.2, 7)
        C = C * (0.8 + 0.3 * i)[:, None] * (0.8 + 0.4 * nubes(P, 16, 4))[:, None]
        C = sombra(C, 0.8 * suave(0.045, 0.0, b))
        C = C + (1 - C) * C * (0.6 * suave(0.05, 0.075, b) * suave(0.13, 0.08, b))[:, None]
        b2, _, _ = celdas(q, 0.075, 8)
        return sombra(C, 0.3 * suave(0.03, 0.0, b2) * suave(0.45, 0.6, nubes(P, 4)))
    if e == 'corteza':
        v = hebras(P, T, 26, 0.34)
        w = hebras(P + 9, T, 70, 0.16)
        C = C * (0.85 + 0.3 * nubes(P, 5))[:, None]
        C = sombra(C, 0.85 * suave(0.42, 0.2, v) + 0.25 * suave(0.45, 0.25, w))
        return C + (1 - C) * C * (0.7 * suave(0.6, 0.78, v))[:, None]
    if e == 'quitina':
        v = nubes(P, 11)
        C = C * (0.84 + 0.32 * v)[:, None]
        up = suave(0.45, 0.85, N[:, 1] + 0.25 * (v - 0.5))
        C = C + (1 - C) * (C * 0.8 + 0.05) * (0.5 * up)[:, None]
        pit = nubes(P, 70, 2)
        return sombra(C, 0.4 * suave(0.36, 0.26, pit) + 0.35 * suave(-0.1, -0.8, N[:, 1]))
    if e == 'venda':
        a = 28.0
        s = (P * T).sum(1) * a + 1.3 * np.sin(P[:, 0] * 11 + P[:, 2] * 9) + 2.2 * (nubes(P, 3) - 0.5)
        f, i = s - np.floor(s), np.floor(s)
        tint = np.modf(np.abs(np.sin(i * 12.9898) * 43758.5453))[0]
        C = C * (0.8 + 0.3 * tint)[:, None]
        thr = hebras(P, np.cross(N, T), 130, 0.05)
        C = C * (0.93 + 0.14 * thr)[:, None]
        C = sombra(C, 0.85 * suave(0.16, 0.0, f) + 0.25 * suave(0.5, 0.1, f))
        C = C + (1 - C) * C * (0.6 * suave(0.75, 0.93, f))[:, None]
        return sombra(C, 0.45 * suave(0.56, 0.72, nubes(P + 4, 7)))
    if e == 'metal':
        v = nubes(P, 8)
        s = hebras(P, np.cross(N, T), 80, 0.12)
        C = C * (0.85 + 0.25 * v)[:, None]
        C = C + (1 - C) * C * (0.4 * suave(0.66, 0.85, s))[:, None]
        return sombra(C, 0.25 * suave(0.38, 0.2, s) + 0.3 * suave(0.6, 0.75, nubes(P + 2, 13)))
    if e == 'tela':
        v = hebras(P, T, 20, 0.5)
        w = hebras(P, T, 160, 0.03)
        C = C * (0.94 + 0.12 * w)[:, None]
        C = sombra(C, 0.6 * suave(0.45, 0.2, v))
        return C + (1 - C) * C * (0.35 * suave(0.6, 0.8, v))[:, None]
    if e == 'piel':
        v = nubes(P, 7)
        C = C * (0.9 + 0.2 * v)[:, None]
        w = hebras(P, T, 34, 0.12)
        C = sombra(C, 0.22 * suave(0.42, 0.25, w) + 0.22 * suave(0.55, 0.7, nubes(P + 7, 19)))
        return C + (1 - C) * C * (0.25 * suave(0.6, 0.8, w))[:, None]
    if e == 'hueso':
        v = hebras(P, T, 60, 0.18)
        return sombra(C * (0.94 + 0.1 * nubes(P, 10))[:, None], 0.4 * suave(0.44, 0.25, v))
    if e == 'anillo':
        s = (P * T).sum(1) * 34 + 1.2 * nubes(P, 6)
        f = s - np.floor(s)
        C = sombra(C, 0.6 * suave(0.25, 0.0, f))
        return C + (1 - C) * C * (0.4 * suave(0.6, 0.85, f))[:, None]
    raise KeyError(e)


@nb.njit
def _deja(out, y, x, a, b, c, d):
    out[y, x, 0], out[y, x, 1], out[y, x, 2], out[y, x, 3] = a, b, c, d


@nb.njit
def _pinta(px, F, S):
    out = np.zeros((S, S, 4), np.float32)
    for t in range(len(F)):
        a, b, c = px[F[t, 0]], px[F[t, 1]], px[F[t, 2]]
        x0, x1 = max(0, int(min(a[0], b[0], c[0]) - 1.5)), min(S - 1, int(max(a[0], b[0], c[0]) + 1.5))
        y0, y1 = max(0, int(min(a[1], b[1], c[1]) - 1.5)), min(S - 1, int(max(a[1], b[1], c[1]) + 1.5))
        den = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
        if abs(den) < 1e-12:
            continue
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                qx, qy = x + 0.5, y + 0.5
                u = ((b[1] - c[1]) * (qx - c[0]) + (c[0] - b[0]) * (qy - c[1])) / den
                v = ((c[1] - a[1]) * (qx - c[0]) + (a[0] - c[0]) * (qy - c[1])) / den
                w = 1 - u - v
                m = min(u, v, w)
                # A little beyond the edge too, if nobody else is there.
                if m < 0:
                    s = max(1e-6, math.sqrt(abs(den)))
                    if m * s < -1.2 or out[y, x, 3] > 0:
                        continue
                    u, v, w = max(u, 0.0), max(v, 0.0), max(w, 0.0)
                    q = u + v + w
                    u, v, w = u / q, v / q, w / q
                    _deja(out, y, x, t, v, w, 0.5)
                elif out[y, x, 3] < 1:
                    _deja(out, y, x, t, v, w, 1.0)
    return out


def curva(pts, n):
    p = np.array(pts, float)
    p = np.concatenate([[2 * p[0] - p[1]], p, [2 * p[-1] - p[-2]]])
    m = len(p) - 3
    t = np.linspace(0, 1, n + 1)
    out, tan = [], []
    for x in t:
        i = min(m - 1, int(x * m))
        f = x * m - i
        a, b, c, d = p[i : i + 4]
        out.append(0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f**3))
        g = 0.5 * ((c - a) + 2 * (2 * a - 5 * b + 4 * c - d) * f + 3 * (3 * b - a - 3 * c + d) * f * f)
        tan.append(g / max(1e-9, np.linalg.norm(g)))
    return np.array(out), np.array(tan), t


def normales(V, F):
    f = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    N = np.zeros_like(V)
    for i in range(3):
        np.add.at(N, F[:, i], f)
    return N / np.maximum(1e-12, np.linalg.norm(N, axis=1, keepdims=True))


def orden(F, n):
    """Neighbouring triangles together: the card of a phone reuses more corners."""
    c = np.argsort(F.min(1), kind='stable')
    return F[c]
