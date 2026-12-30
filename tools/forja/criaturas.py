"""The creatures. Metres, y up, looking to +z, over the bones of `src/app/art`."""
import math

import numpy as np
from taller import Escultura, hebras, hexa, losas, mezcla, nubes, ribete, sombra, suave, tono

MARFIL = '#e9dcc0'
A = np.array


def lin(a, b, t):
    return A(a, float) + (A(b, float) - A(a, float)) * t


def oreja(e, h, a, b, r, c, dentro, estilo='pelo', par=True, gira=(0, 0, 1)):
    """Pointed ear, with the inside of another colour."""
    m = lin(a, b, 0.5) + A(gira) * -0.012
    e.cuerno(h, [a, m, b], r, c, None, 8, 5, 0.32, lambda t: (1 - t) ** 0.75 * (0.8 + 0.5 * t), estilo, par=par, arriba=gira)
    q = A(gira, float) * r * 0.24
    e.cuerno(h, [lin(a, b, 0.05) + q, lin(a, b, 0.45) + q * 0.6, lin(a, b, 0.86) + q * 0.4], r * 0.66, dentro, None, 6, 4, 0.2, lambda t: (1 - t) ** 0.8 * (0.8 + 0.5 * t), estilo, par=par, tinta=0, arriba=gira)


def garra(e, h, a, d, r, c, punta, largo, par=True, cae=0.4, **o):
    """Claw that comes out at `a` along `d` and bends down."""
    a, d = A(a, float), A(d, float)
    e.cuerno(h, [a, a + d * largo * 0.55, a + d * largo + A([0, -largo * cae, 0])], r, c, punta, 5, 4, par=par, **o)


def dientes(e, h, f, n, largo, r, c=MARFIL, par=True, abajo=-1):
    """Row of teeth along f(t), from the front to the back."""
    for i in range(n):
        t = i / max(1, n - 1)
        p = A(f(t), float)
        L = largo * (1 - 0.45 * t) * (1.25 if i == 0 else 1)
        e.cuerno(h, [p, p + A([0, abajo * L * 0.5, 0.004]), p + A([0, abajo * L, -0.004])], r * (1 - 0.3 * t), c, None, 4, 2, par=par, tinta=0)


def ala(e, h, raiz, codo, mano, puntas, cierre, piel, borde, hueso, r=0.04, festón=0.16, par=True, venas=None):
    """Wing of skin: an arm, long fingers, and cloth of skin between them."""
    e.cuerno(h, [raiz, codo, mano], r, hueso, None, 7, 8, forma=lambda t: 1 - 0.35 * t + 0.25 * math.exp(-((t - 0.5) / 0.12) ** 2) * 0.6, estilo='piel', par=par)
    mano = A(mano, float)
    fin = []
    for i, q in enumerate(puntas):
        q = A(q, float)
        m = (mano + q) / 2 + A([0.02, 0.08, 0.02]) * (1.2 - 0.3 * i)
        e.cuerno(h, [mano, m, q], r * 0.55, hueso, None, 5, 7, forma=lambda t: 1 - 0.8 * t, estilo='piel', par=par)
        fin.append((m, q))
    e.cuerno(h, [mano - A([0, 0.02, 0]), mano + A([0.02, 0.07, 0.03]), mano + A([0.05, 0.15, 0.09])], r * 0.7, MARFIL, None, 6, 4, par=par)
    fin.append(((mano + A(cierre)) / 2 * 0.35 + A(codo) * 0.65, A(cierre, float)))
    c0, c1 = hexa(piel), hexa(borde)

    def pinta(C, uv, P):
        u, v = uv[:, 0], uv[:, 1]
        k = suave(0.35, 1.0, v)
        C = c0 + (c1 - c0) * k[:, None]
        # Veins that branch, and light through the skin in the middle of each cloth.
        w = np.abs(np.sin((u - 0.5) * (5 + 9 * v) + 2.2 * nubes(P, 5)) * 1.0)
        C = sombra(C, 0.5 * suave(0.13, 0.02, w) * suave(0.05, 0.3, v))
        C = C * (1 + 0.28 * np.sin(np.pi * u) * suave(0.1, 0.6, v))[:, None]
        return sombra(C, 0.55 * suave(0.12, 0.0, np.minimum(u, 1 - u)) + 0.3 * suave(0.93, 1.0, v))

    def pan(a, b):
        def f(u, v):
            t = min(1, v * 1.0)
            def dedo(q, t):
                m, p = q
                return (1 - t) ** 2 * mano + 2 * t * (1 - t) * (2 * m - (mano + p) / 2) + t * t * p
            s = 1 - festón * math.sin(math.pi * u) * v
            P = dedo(a, t * s) * (1 - u) + dedo(b, t * s) * u
            return P + A([0, 0, -0.05]) * math.sin(math.pi * u) * math.sin(math.pi * v * 0.8)
        return f

    for a, b in zip(fin[:-1], fin[1:]):
        e.lamina(h, pan(a, b), piel, 6, 7, estilo='piel', par=par, pinta=pinta, ondea=0.12)


# ---------- beasts on four legs ----------
def lobo(e, j):
    pelo, claro, osc = ('#39507e', '#a9c6ea', '#18223f') if j else ('#656a7e', '#c9c6c4', '#33333f')
    ojo = '#46c8ff' if j else '#ffb347'
    b = e.b
    b.k, b.caras = 0.06, 4600
    f = 'pelo'
    # Deep chest, thin waist, strong haunches.
    e.tubo(['torso', 'torso'], [(0, 0.74, -0.06, 0.125), (0, 0.75, 0.14, 0.165), (0, 0.76, 0.34, 0.165)], pelo, f)
    e.bola('torso', (0, 0.66, 0.24), (0.125, 0.17, 0.22), claro, f, hacia=(0, -0.3, -1))
    e.bola('torso', (0, 0.85, 0.26), (0.11, 0.1, 0.24), osc, f, hacia=(0, 0.1, -1))
    e.tubo('rump', [(0, 0.735, -0.02, 0.118), (0, 0.745, -0.3, 0.14), (0, 0.755, -0.44, 0.115)], pelo, f)
    e.bola('rump', (0, 0.65, -0.16), (0.08, 0.075, 0.2), claro, f, hacia=(0, 0, -1))
    e.bola('rump', (0, 0.83, -0.26), (0.085, 0.06, 0.26), osc, f, hacia=(0, 0.1, -1))
    # Neck and head: wide cheeks and a long muzzle.
    e.tubo(['torso', 'head'], [(0, 0.8, 0.34, 0.165), (0, 0.9, 0.5, 0.13), (0, 0.98, 0.6, 0.105)], pelo, f)
    e.bola('torso', (0, 0.76, 0.46), (0.11, 0.13, 0.1), claro, f, hacia=(0, -1, -0.4))
    e.bola('head', (0, 0.985, 0.63), (0.108, 0.1, 0.115), pelo, f, hacia=(0, 0.2, -1))
    e.bola('head', (0.062, 0.94, 0.63), (0.055, 0.06, 0.08), claro, f, par=True, hacia=(0.4, -0.3, -1), k=0.04)
    e.tubo('head', [(0, 0.985, 0.68, 0.062), (0, 0.965, 0.84, 0.037), (0, 0.957, 0.945, 0.028)], osc, f, k=0.045)
    e.bola('head', (0, 0.942, 0.83), (0.036, 0.018, 0.105), claro, f, k=0.02, hacia=(0, 0, -1))
    e.bola('head', (0.045, 1.02, 0.71), (0.035, 0.018, 0.045), osc, f, par=True, k=0.02, giro_=(0.3, 0, 0.3))
    e.bola('head', (0.052, 0.99, 0.725), (0.03, 0.017, 0.03), tono(osc, 0.7), 'liso', menos=True, par=True, k=0.02, giro_=(0, 0.6, 0.35))
    e.bola('head', (0, 0.971, 0.968), (0.021, 0.017, 0.015), '#0b0a10', 'liso', k=0.01)
    e.tubo('jaw', [(0, 0.905, 0.64, 0.04), (0, 0.903, 0.8, 0.023), (0, 0.912, 0.915, 0.015)], claro, f, k=0.02)
    e.bola('jaw', (0, 0.925, 0.77), (0.03, 0.012, 0.1), '#5a1a26', 'liso', k=0.01)
    for (n, x, z, back) in (('legFL', 0.12, 0.34, 0), ('legBL', 0.12, -0.4, 1)):
        kx, ky, kz = e.en(n + 'k')
        px, py, pz = e.en(n + 'p')
        if back:
            e.bola(n, (x + 0.005, 0.66, z + 0.02), (0.075, 0.15, 0.125), pelo, f, par=True, hacia=(0, -1, -0.4))
            e.tubo(n, [(x, 0.6, z + 0.05, 0.085), (kx, ky + 0.08, kz + 0.05, 0.05), (kx, ky, kz, 0.036)], pelo, f, par=True, k=0.04)
        else:
            e.bola(n, (x + 0.005, 0.68, z - 0.01), (0.07, 0.15, 0.1), pelo, f, par=True, hacia=(0, -1, -0.2))
            e.tubo(n, [(x, 0.6, z, 0.068), (kx, ky + 0.07, kz - 0.005, 0.047), (kx, ky, kz, 0.04)], pelo, f, par=True, k=0.04)
        e.tubo(n + 'k', [(kx, ky, kz, 0.037), (px, py + 0.12, pz - 0.008, 0.03), (px, py, pz, 0.031)], osc, f, par=True, k=0.03)
        e.bola(n + 'p', (px, 0.035, pz + 0.045), (0.05, 0.042, 0.075), osc, f, par=True, k=0.03, hacia=(0, -0.2, 1))
        for i in (-1, 0, 1):
            e.bola(n + 'p', (px + i * 0.03, 0.022, pz + 0.105 - abs(i) * 0.012), (0.018, 0.024, 0.03), osc, f, par=True, k=0.012, hacia=(0, -0.2, 1))
            e.cuerno(n + 'p', [(px + i * 0.031, 0.026, pz + 0.125 - abs(i) * 0.012), (px + i * 0.032, 0.022, pz + 0.15), (px + i * 0.032, 0.0, pz + 0.168)], 0.009, '#1d1822', '#6b6470', 4, 3, par=True)
    # Tail: a brush.
    e.tubo('tail', [(0, 0.79, -0.46, 0.05), (0, 0.78, -0.62, 0.075), (0, 0.7, -0.8, 0.07), (0, 0.62, -0.95, 0.03)], osc, f, k=0.05)
    # Ears.
    oreja(e, 'head', (0.055, 1.04, 0.62), (0.085, 1.25, 0.58), 0.046, osc, mezcla(claro, '#8a4a5a', 0.4), f)
    e.ojo('head', (0.057, 0.99, 0.722), 0.026, ojo, (0.62, 0.12, 0.8), inclina=0.42)
    for i in range(4):
        e.cuerno('head', [(0.031 - i * 0.001, 0.945, 0.925 - i * 0.035), (0.032, 0.925, 0.928 - i * 0.035), (0.03, 0.905 + i * 0.008, 0.922 - i * 0.035)], 0.0085, MARFIL, None, 4, 3, par=True, tinta=0)
        e.cuerno('jaw', [(0.022, 0.915, 0.895 - i * 0.035), (0.023, 0.93, 0.895 - i * 0.035), (0.022, 0.942 - i * 0.004, 0.89 - i * 0.035)], 0.007, MARFIL, None, 4, 3, par=True, tinta=0)
    crin = lambda P, N: suave(0.1, 0.4, P[:, 2]) * suave(0.56, 0.5, P[:, 2] - 0.25 * np.maximum(0, 0.86 - P[:, 1])) * suave(0.6, 0.7, P[:, 1])
    e.mechones(crin, 84, 0.2, 0.036, alza=0.13, semilla=3, caida=0.5)
    e.mechones(lambda P, N: suave(0.05, -0.05, P[:, 2]) * suave(-0.5, -0.4, P[:, 2]) * suave(0.72, 0.84, P[:, 1]), 24, 0.2, 0.028, alza=0.16, semilla=4)
    e.mechones(lambda P, N: suave(-0.5, -0.62, P[:, 2]), 40, 0.24, 0.032, alza=0.12, semilla=5)
    e.mechones(lambda P, N: suave(0.62, 0.55, P[:, 1]) * suave(0.3, 0.42, P[:, 1]), 22, 0.13, 0.024, alza=0.14, semilla=6)
    e.mechones(lambda P, N: suave(0.54, 0.58, P[:, 2]) * suave(0.65, 0.61, P[:, 2]) * suave(0.05, 0.08, np.abs(P[:, 0])) * suave(1.0, 0.95, P[:, 1]), 14, 0.11, 0.026, alza=0.14, semilla=7)
    if j:
        e.mechones(lambda P, N: suave(-0.3, 0.1, P[:, 2]) * suave(0.42, 0.3, P[:, 2]) * suave(0.84, 0.88, P[:, 1]), 16, 0.27, 0.05, '#2f8fd8', alza=0.5, caida=0.1, semilla=9, punta='#aef0ff')
        def marca(b, C, luz, P, N, W):
            x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
            v = hebras(P, np.tile([0, 0.25, 1.0], (len(P), 1)), 16, 0.5)
            k = suave(0.035, 0.012, np.abs(v - 0.52)) * suave(0.05, 0.1, x) * suave(0.72, 0.8, y) * suave(0.3, 0.1, z)
            k = np.maximum(k, suave(0.012, 0.005, np.abs(x - 0.018 - 0.3 * np.maximum(0, y - 1.0))) * suave(1.0, 1.02, y) * suave(0.62, 0.66, z))
            return C + (hexa('#7fe3ff') - C) * k[:, None], np.maximum(luz, k)
        e.retoque = marca





def jabali(e, j):
    pelo, osc, hoc = ('#4a2f38', '#231620', '#8a5560') if j else ('#80553f', '#43291f', '#c98a7c')
    ojo = '#ff5a2e' if j else '#ffd23f'
    e.b.k, e.b.caras = 0.07, 4400
    f = 'pelo'
    # A hill of a back that falls to the haunches.
    e.tubo(['torso'] * 3, [(0, 0.84, -0.58, 0.24), (0, 0.9, -0.2, 0.31), (0, 0.96, 0.2, 0.36), (0, 0.9, 0.46, 0.29)], pelo, f)
    e.bola('torso', (0, 1.16, 0.12), (0.17, 0.17, 0.34), osc, f, hacia=(0, 0.2, -1))
    e.bola('torso', (0, 0.64, 0), (0.22, 0.13, 0.42), mezcla(pelo, '#c9a184', 0.35), f, hacia=(0, 0, -1))
    e.bola('head', (0, 0.86, 0.68), (0.2, 0.2, 0.19), pelo, f, hacia=(0, 0.3, -1))
    e.bola('head', (0.13, 0.76, 0.74), (0.085, 0.1, 0.12), osc, f, par=True, hacia=(0.3, -0.3, -1))
    e.tubo('head', [(0, 0.84, 0.82, 0.14), (0, 0.76, 1.05, 0.098), (0, 0.745, 1.17, 0.094)], pelo, f, k=0.06)
    e.bola('head', (0, 0.745, 1.235), (0.092, 0.082, 0.04), hoc, 'piel', k=0.02)
    e.bola('head', (0.034, 0.75, 1.278), (0.016, 0.026, 0.024), '#2a1218', 'liso', menos=True, par=True, k=0.012)
    e.bola('head', (0.1, 0.97, 0.83), (0.07, 0.04, 0.06), osc, f, par=True, k=0.03, giro_=(0.3, 0, -0.35))
    e.bola('head', (0.108, 0.915, 0.86), (0.045, 0.026, 0.035), '#120a10', 'liso', menos=True, par=True, k=0.02)
    e.tubo('jaw', [(0, 0.69, 0.78, 0.09), (0, 0.65, 1.0, 0.058), (0, 0.66, 1.12, 0.042)], osc, f, k=0.03)
    for n, z, back in (('legFL', 0.38, 0), ('legBL', -0.46, 1)):
        x = e.en(n)[0]
        e.bola(n, (x - 0.02, 0.68, z), (0.13, 0.2 if back else 0.22, 0.19 if back else 0.16), pelo, f, par=True, hacia=(0, -1, -0.3))
        e.tubo(n, [(x, 0.55, z, 0.115), (x, 0.32, z - (0.05 if back else 0), 0.07), (x, 0.12, z, 0.06)], pelo, f, par=True, k=0.04)
        for s in (-1, 1):
            e.bola(n, (x + s * 0.034, 0.055, z + 0.035), (0.035, 0.06, 0.06), '#1f1a24', 'hueso', par=True, k=0.012, hacia=(0, -1, 0))
    oreja(e, 'head', (0.13, 1.0, 0.7), (0.24, 1.2, 0.62), 0.062, osc, hoc, f)
    e.ojo('head', (0.115, 0.915, 0.868), 0.028, ojo, (0.66, 0.05, 0.75), inclina=0.4)
    # Great tusks, with a ring of iron on the chief.
    e.cuerno('jaw', [(0.075, 0.68, 1.07), (0.19, 0.67, 1.18), (0.27, 0.82, 1.24), (0.25, 1.02, 1.2)], 0.036, MARFIL, '#fff7e0', 8, 11, par=True)
    e.cuerno('head', [(0.07, 0.7, 1.0), (0.14, 0.73, 1.06), (0.17, 0.83, 1.07)], 0.022, MARFIL, None, 6, 5, par=True)
    e.cuerno('tail', [(0, 0.95, -0.76), (0.03, 0.9, -0.9), (0.05, 0.74, -0.98)], 0.022, pelo, osc, 5, 6, estilo=f, forma=lambda t: 1 - 0.6 * t)
    e.mechones(lambda P, N: suave(0.1, 0.02, np.abs(P[:, 0])) * suave(0.95, 1.0, P[:, 1]) * suave(0.74, 0.62, P[:, 2]), 44, 0.27, 0.05, osc, alza=0.42, semilla=2, punta=ojo if j else tono(osc, 1.7), caida=0.2)
    e.mechones(lambda P, N: suave(0.62, 0.5, P[:, 2]) * suave(0.62, 0.7, P[:, 1]) * suave(1.12, 1.0, P[:, 1]), 60, 0.2, 0.034, alza=0.12, semilla=3)
    e.mechones(lambda P, N: suave(0.72, 0.62, P[:, 1]) * suave(0.45, 0.52, P[:, 1]), 30, 0.17, 0.03, alza=0.12, semilla=4)
    if j:
        # Plates of stone that grew on the shoulders.
        for i, (y, z, r) in enumerate(((1.12, 0.3, 0.15), (1.08, 0.06, 0.14), (1.02, -0.16, 0.12))):
            e.cuerno('torso', [(0.2, y - 0.06, z), (0.3, y + 0.08, z - 0.03), (0.37, y + 0.3 - i * 0.05, z - 0.14)], r * 0.62, '#4d4754', '#8b8496', 6, 5, estilo='roca', par=True)

        def brasa(b, C, luz, P, N, W):
            v = hebras(P, np.tile([0, -0.3, 1.0], (len(P), 1)), 9, 0.5)
            k = suave(0.04, 0.008, np.abs(v - 0.5)) * suave(0.2, 0.28, np.abs(P[:, 0])) * suave(0.7, 0.85, P[:, 1])
            return C + (hexa('#ff7a2e') - C) * k[:, None], np.maximum(luz, k)
        e.retoque = brasa


def oso(e, j):
    pelo, claro, osc = ('#46332f', '#7a4a34', '#211615') if j else ('#75523a', '#a97a50', '#3f2a1f')
    ojo = '#ff7a2e' if j else '#ffcf5a'
    e.b.k, e.b.caras = 0.08, 4600
    f = 'pelo'
    e.tubo(['torso'] * 3, [(0, 0.88, -0.6, 0.3), (0, 0.92, -0.2, 0.35), (0, 1.0, 0.22, 0.38), (0, 0.98, 0.5, 0.29)], pelo, f)
    e.bola('torso', (0, 1.26, 0.2), (0.24, 0.16, 0.26), osc, f, hacia=(0, 0, -1))
    e.bola('torso', (0, 0.72, 0.46), (0.2, 0.2, 0.16), claro, f, hacia=(0, -1, -0.3))
    e.bola('head', (0, 1.06, 0.8), (0.185, 0.17, 0.175), pelo, f, hacia=(0, 0.3, -1))
    e.bola('head', (0.12, 0.98, 0.8), (0.09, 0.1, 0.12), pelo, f, par=True, hacia=(0.3, -0.4, -1))
    e.tubo('head', [(0, 1.03, 0.92, 0.1), (0, 0.995, 1.08, 0.075), (0, 0.985, 1.16, 0.06)], claro, f, k=0.05)
    e.bola('head', (0, 1.02, 1.22), (0.042, 0.03, 0.028), '#120c10', 'liso', k=0.012)
    e.bola('head', (0.075, 1.125, 0.93), (0.06, 0.028, 0.05), osc, f, par=True, k=0.03, giro_=(0.3, 0, -0.25))
    e.bola('head', (0.08, 1.075, 0.955), (0.032, 0.022, 0.03), '#120a0c', 'liso', menos=True, par=True, k=0.02)
    e.bola('head', (0.14, 1.2, 0.74), (0.06, 0.065, 0.03), pelo, f, par=True, k=0.03)
    e.bola('head', (0.145, 1.2, 0.77), (0.036, 0.04, 0.02), '#2a1a18', f, menos=True, par=True, k=0.015)
    e.tubo('jaw', [(0, 0.91, 0.88, 0.075), (0, 0.9, 1.04, 0.05), (0, 0.915, 1.12, 0.036)], osc, f, k=0.03)
    e.bola('jaw', (0, 0.935, 1.03), (0.045, 0.014, 0.09), '#6a2230', 'liso', k=0.01)
    e.bola('tail', (0, 0.98, -0.88), (0.08, 0.08, 0.08), osc, f)
    for n, z in (('legFL', 0.44), ('legBL', -0.54)):
        x = e.en(n)[0]
        e.bola(n, (x - 0.02, 0.76, z), (0.17, 0.26, 0.21), pelo, f, par=True, hacia=(0, -1, -0.2))
        e.tubo(n, [(x, 0.6, z, 0.15), (x, 0.3, z, 0.115), (x, 0.13, z + 0.02, 0.105)], pelo, f, par=True, k=0.05)
        e.bola(n, (x, 0.07, z + 0.09), (0.125, 0.075, 0.16), osc, f, par=True, k=0.04, hacia=(0, -0.2, 1))
        for i in range(4):
            q = (i - 1.5) * 0.058
            e.bola(n, (x + q, 0.052, z + 0.215 - abs(i - 1.5) * 0.015), (0.03, 0.042, 0.045), osc, f, par=True, k=0.015, hacia=(0, -0.2, 1))
            garra(e, n, (x + q, 0.06, z + 0.24 - abs(i - 1.5) * 0.015), (0.0, 0.05, 1), 0.017, '#241c22', '#8d8078', 0.13, cae=0.5)
    e.ojo('head', (0.078, 1.078, 0.952), 0.027, ojo, (0.5, 0.1, 0.86), inclina=0.35)
    dientes(e, 'head', lambda t: (0.04 + 0.012 * t, 0.955, 1.155 - 0.12 * t), 4, 0.055, 0.013)
    dientes(e, 'jaw', lambda t: (0.03 + 0.012 * t, 0.925, 1.12 - 0.12 * t), 4, 0.045, 0.012, abajo=1)
    e.mechones(lambda P, N: suave(0.78, 0.55, P[:, 2]) * suave(0.55, 0.75, P[:, 1]), 120, 0.25, 0.05, alza=0.16, semilla=3)
    e.mechones(lambda P, N: suave(0.6, 0.7, P[:, 2]) * suave(0.85, 0.78, P[:, 2]) * suave(0.06, 0.12, np.abs(P[:, 0])), 22, 0.18, 0.036, alza=0.22, semilla=4)
    e.mechones(lambda P, N: suave(0.75, 0.6, P[:, 1]) * suave(0.2, 0.32, P[:, 1]), 44, 0.2, 0.038, alza=0.12, semilla=5)
    # The old one carries the forest on its back.
    musgo = '#8a3a1c' if j else '#5f8a36'
    e.mechones(lambda P, N: suave(1.12, 1.24, P[:, 1]) * suave(0.5, 0.35, P[:, 2]), 34, 0.12, 0.05, lambda p, r: tono(musgo, 0.75 + 0.6 * r.random()), alza=0.5, semilla=8, estilo='liso')
    for i, (x, z, L) in enumerate(((0.1, 0.3, 0.3), (-0.13, 0.05, 0.36), (0.08, -0.22, 0.28), (-0.05, -0.45, 0.22))):
        y = 1.3 - 0.12 * abs(z - 0.1)
        e.cuerno('torso', [(x, y - 0.08, z), (x * 1.3, y + L * 0.5, z - 0.05), (x * 1.9, y + L, z - 0.18)], 0.05, '#4a3a30' if not j else '#332629', ojo if j else '#8a7355', 6, 5, estilo='corteza')
    if j:
        def lumbre(b, C, luz, P, N, W):
            v = nubes(P, 5)
            k = suave(0.022, 0.006, np.abs(v - 0.5)) * suave(1.02, 1.2, P[:, 1]) * suave(0.6, 0.4, P[:, 2])
            return C + (hexa('#ff8a2e') - C) * k[:, None], np.maximum(luz, k)
        e.retoque = lumbre


# ---------- those with too many legs ----------
def arana(e, j):
    cas, osc, luz = ('#3c1a52', '#160a22', '#ff4fd8') if j else ('#31466a', '#141c30', '#7dfff0')
    e.b.k, e.b.caras, e.b.paso = 0.04, 3600, 0.011
    f = 'quitina'
    e.bola('torso', (0, 0.63, 0.06), (0.2, 0.13, 0.24), cas, f)
    e.bola('torso', (0, 0.7, 0.03), (0.13, 0.09, 0.17), osc, f)
    e.bola('torso', (0, 0.66, -0.17), (0.09, 0.08, 0.1), osc, f)
    e.bola('torso', (0, 0.84, -0.54), (0.32, 0.29, 0.41), cas, f, hacia=(0, 0.2, -1))
    e.bola('torso', (0, 0.72, -0.92), (0.11, 0.1, 0.12), osc, f)
    e.bola('head', (0, 0.66, 0.36), (0.125, 0.1, 0.12), cas, f, k=0.03)
    e.bola('head', (0, 0.72, 0.37), (0.085, 0.05, 0.08), osc, f, k=0.03)
    e.bola('jaw', (0.05, 0.585, 0.46), (0.042, 0.055, 0.05), osc, f, par=True, k=0.02)
    e.cuerno('jaw', [(0.055, 0.57, 0.485), (0.075, 0.48, 0.55), (0.03, 0.37, 0.545)], 0.026, '#c9b6da', '#fff2ff', 6, 6, par=True)
    for k in range(4):
        h = f'leg{k}'
        L = e.loc(h, [(0.02, 0, 0, 0.045), (0.18, 0.2, 0, 0.034), (0.34, 0.4, 0, 0.042)])
        e.tubo(h, L, cas, f, par=True, k=0.02)
        L = e.loc(h, [(0.34, 0.4, 0, 0.04), (0.5, 0.36, 0, 0.026), (0.66, 0.2, 0, 0.034)])
        e.tubo(h, L, osc, f, par=True, k=0.02)
        L = e.loc(h, [(0.66, 0.2, 0, 0.033), (0.75, -0.12, 0, 0.022), (0.84, -0.44, 0, 0.012), (0.88, -0.61, 0, 0.006)])
        e.tubo(h, L, cas, f, par=True, k=0.02)
        for (x, y, r) in ((0.345, 0.43, 0.024), (0.67, 0.225, 0.018)):
            p, q = e.loc(h, [(x, y, 0), (x + 0.02, y + 0.15 * r / 0.024, 0)])
            e.cuerno(h, [p, lin(p, q, 0.5), q], r, luz, '#ffffff', 5, 2, par=True, luz=0.75, estilo='liso')
        for i in range(4):
            y = 0.1 - i * 0.12
            p, q = e.loc(h, [(0.69 + i * 0.03, y, 0), (0.76 + i * 0.03, y + 0.05, 0)])
            e.cuerno(h, [p, lin(p, q, 0.6), q], 0.008, osc, None, 3, 2, par=True, tinta=0)
    # Eyes: two big ones and the small ones around.
    for x, y, z, r in ((0.042, 0.69, 0.468, 0.03), (0.09, 0.71, 0.43, 0.02), (0.05, 0.742, 0.443, 0.015), (0.105, 0.665, 0.425, 0.015)):
        e.ojo('head', (x, y, z), r, luz, (x * 5, 0.25, 1), rasgado=False, aplasta=1.0)
    rng = np.random.default_rng(4)
    for i in range(13):
        a = i * 2.4
        k = 0.06 + 0.2 * math.sqrt(i / 13)
        p = A([math.cos(a) * k, 1.1 - k * 0.45, -0.54 + math.sin(a) * k * 1.3])
        d = A([math.cos(a) * 0.5, 1, math.sin(a) * 0.5])
        L = (0.34 if j else 0.26) * (1 - i / 26)
        e.cuerno('torso', [p - d * 0.05, p + d * L * 0.5, p + d * L], 0.045 * (1 - i / 30), '#bfe9ff' if i % 3 == 0 else luz, '#ffffff', 5, 2, estilo='liso', luz=0.3 if i % 3 == 0 else 0.6, forma=lambda t: (0.8 + 0.5 * t) * (1 - t) ** 0.55)
    e.mechones(lambda P, N: suave(-0.3, -0.5, P[:, 2]) * suave(0.95, 0.8, P[:, 1]), 40, 0.1, 0.012, osc, alza=0.5, semilla=3, estilo='liso', tramos=2)

    def dibujo(b, C, l, P, N, W):
        x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
        ab = suave(-0.24, -0.32, z)
        # A skull of light on its back, and rings.
        r = np.hypot(x * 1.1, (z + 0.56))
        k = suave(0.013, 0.004, np.abs(np.abs(r - 0.2) - 0.0) ) * suave(0.85, 0.95, y)
        k = np.maximum(k, suave(0.014, 0.005, np.abs(x - 0.11 - 0.05 * np.sin(z * 22))) * suave(-0.2, -0.3, z) * suave(0.72, 0.8, y))
        k = np.maximum(k, suave(0.012, 0.004, np.abs(np.modf(np.abs(z) * 6)[0] - 0.5) * 0.16) * suave(0.2, 0.26, x) * ab)
        return C + (hexa(luz) - C) * (k * 0.9 * ab)[:, None], np.maximum(l, k * ab)
    e.retoque = dibujo


def escorpion(e, j):
    cas, osc, luz = ('#8a2f52', '#33132a', '#ff3f7a') if j else ('#a5694c', '#3d2c40', '#c6ff4a')
    e.b.k, e.b.caras, e.b.paso = 0.03, 5200, 0.012
    f = 'quitina'
    # Overlapping plates, each one a step under the one before.
    for i in range(6):
        t = i / 5
        z = 0.24 - i * 0.18
        w = 0.33 + 0.07 * math.sin(t * 3) - 0.1 * t
        e.bola('torso', (0, 0.46, z), (w, 0.17 - 0.03 * t, 0.15), cas if i % 2 else osc, f, k=0.025)
        e.bola('torso', (0, 0.6 - 0.02 * t, z - 0.02), (0.1, 0.05, 0.11), cas, f, k=0.03)
    e.bola('head', (0, 0.46, 0.42), (0.25, 0.14, 0.17), cas, f, k=0.03)
    e.bola('head', (0, 0.53, 0.45), (0.12, 0.06, 0.12), osc, f, k=0.03)
    e.bola('jaw', (0.06, 0.4, 0.58), (0.055, 0.05, 0.07), osc, f, par=True, k=0.02)
    e.cuerno('jaw', [(0.07, 0.4, 0.62), (0.1, 0.37, 0.7), (0.04, 0.34, 0.75)], 0.03, MARFIL, None, 6, 5, par=True)
    # Pincers.
    e.tubo('armL', [(0.27, 0.44, 0.38, 0.075), (0.52, 0.52, 0.46, 0.055), (0.72, 0.5, 0.62, 0.075)], osc, f, par=True, k=0.03)
    e.tubo('armL', [(0.72, 0.5, 0.62, 0.075), (0.76, 0.5, 0.84, 0.06)], cas, f, par=True, k=0.03)
    e.bola('armL', (0.76, 0.51, 1.02), (0.155, 0.14, 0.22), cas, f, par=True, k=0.03, giro_=(0, -0.1, 0))
    e.bola('armL', (0.77, 0.61, 1.02), (0.09, 0.07, 0.16), osc, f, par=True, k=0.03)
    pin = lambda t: (1 - t) ** 0.6 * (0.9 + 0.3 * math.sin(t * 3))
    e.cuerno('armL', [(0.86, 0.5, 1.12), (0.99, 0.5, 1.34), (0.95, 0.5, 1.52), (0.8, 0.5, 1.64)], 0.075, cas, osc, 8, 9, 1.1, pin, f, par=True)
    e.cuerno('armL', [(0.68, 0.5, 1.12), (0.6, 0.5, 1.3), (0.63, 0.5, 1.45), (0.74, 0.5, 1.56)], 0.06, osc, None, 8, 9, 1.1, pin, f, par=True)
    for i in range(4):
        z = 1.24 + i * 0.075
        e.cuerno('armL', [(0.93 - i * 0.008, 0.5, z), (0.9, 0.5, z + 0.005), (0.865 - i * 0.01, 0.5, z + 0.012)], 0.018, MARFIL, None, 4, 2, par=True, tinta=0)
    for k in range(4):
        h = f'leg{k}'
        q = e.huesos[h]['at']
        s = (0.3, 0.05, -0.12, -0.36)[k]
        c = osc if k % 2 else cas
        kx = 0.36 + (0.06 if k in (1, 2) else 0)
        P = [(q[0] - 0.02, 0.42, q[2], 0.05), (q[0] + kx * 0.5, 0.62, q[2] + s * 0.35, 0.036), (q[0] + kx * 0.95, 0.55, q[2] + s * 0.7, 0.036)]
        e.tubo(h, P, c, f, par=True, k=0.018)
        e.tubo(h, [P[2], (q[0] + kx * 1.25, 0.28, q[2] + s * 0.95, 0.022), (q[0] + kx * 1.45, 0.02, q[2] + s * 1.15, 0.006)], osc, f, par=True, k=0.018)
    # Tail in beads, and the sting.
    cola = [(0.5, -0.8, 0.13), (0.68, -1.0, 0.12), (0.9, -1.1, 0.112), (1.1, -1.09, 0.106)]
    for i, (y, z, r) in enumerate(cola):
        e.bola('tail', (0, y, z), (r, r * 1.05, r), cas if i % 2 else osc, f, k=0.022)
        e.cuerno('tail', [(0.045, y, z - r * 0.7), (0.06, y + 0.03, z - r * 1.3), (0.06, y + 0.09, z - r * 1.7)], 0.022, MARFIL, None, 5, 3, par=True)
    cola = [(1.29, -1.02, 0.108), (1.45, -0.9, 0.105), (1.57, -0.73, 0.1), (1.63, -0.54, 0.095)]
    for i, (y, z, r) in enumerate(cola):
        e.bola('tail2', (0, y, z), (r, r, r * 1.05), osc if i % 2 else cas, f, k=0.022)
        e.cuerno('tail2', [(0.045, y + r * 0.6, z), (0.055, y + r * 1.2, z - 0.02), (0.05, y + r * 1.7, z - 0.07)], 0.02, MARFIL, None, 5, 3, par=True)
    e.bola('tail2', (0, 1.62, -0.36), (0.105, 0.1, 0.13), luz, 'liso', k=0.02, luz=0.85)
    e.cuerno('tail2', [(0, 1.62, -0.27), (0, 1.62, -0.13), (0, 1.5, -0.03), (0, 1.36, -0.02)], 0.055, osc, luz, 8, 8, estilo=f)
    for x, z, r in ((0.05, 0.585, 0.024), (0.115, 0.55, 0.018), (0.17, 0.5, 0.014)):
        e.ojo('head', (x, 0.535 - x * 0.2, z), r, luz, (x * 4, 0.6, 1), rasgado=False, aplasta=1.0)

    def dibujo(b, C, l, P, N, W):
        x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
        t = suave(0.5, 0.56, y) * suave(0.4, 0.2, z) * suave(-0.8, -0.6, z)
        k = suave(0.016, 0.006, np.abs(x - 0.13 - 0.03 * np.sin(z * 35))) * t
        return C + (hexa(luz) - C) * k[:, None], np.maximum(l, k)
    e.retoque = dibujo


# ---------- stone, wood and the like ----------
def golem(e, j):
    r1, r2, r3 = ('#5a3f3a', '#2c2022', '#7c5a4c') if j else ('#727c94', '#434a60', '#9aa4b8')
    luz = '#ff6a2a' if j else '#59d0ff'

    def bulto(P):
        b, i = losas(P * 4.2 + 0.25 * np.sin(P[:, [1, 2, 0]] * 9))
        return (i - 0.5) * 0.03 - 0.026 * suave(0.16, 0.0, b)
    e.bloques.clear()
    e.bloque(0.014, 4400, 0.03, bulto)
    f = 'roca'
    e.bola('torso', (0, 1.0, 0), (0.27, 0.2, 0.2), r2, f, k=0.05)
    e.bola('torso', (0, 1.42, 0.0), (0.46, 0.34, 0.31), r1, f, k=0.05)
    e.bola('torso', (0.2, 1.52, 0.17), (0.23, 0.18, 0.15), r3, f, par=True, k=0.03, giro_=(0, 0, 0.2))
    e.bola('torso', (0.3, 1.72, -0.04), (0.27, 0.19, 0.24), r1, f, par=True, k=0.04, giro_=(0, 0, -0.35))
    e.bola('torso', (0, 1.76, -0.16), (0.32, 0.2, 0.22), r2, f, k=0.04)
    e.bola('torso', (0.13, 1.18, 0.15), (0.12, 0.09, 0.08), r3, f, par=True, k=0.02)
    e.bola('torso', (0.12, 1.02, 0.15), (0.11, 0.08, 0.07), r1, f, par=True, k=0.02)
    e.bola('head', (0, 1.95, 0.2), (0.15, 0.17, 0.155), r1, f, k=0.03)
    e.bola('head', (0, 2.03, 0.27), (0.165, 0.05, 0.11), r3, f, k=0.02, giro_=(0.25, 0, 0))
    e.bola('head', (0, 1.84, 0.27), (0.11, 0.07, 0.09), r3, f, k=0.02)
    e.bola('head', (0.06, 1.965, 0.345), (0.055, 0.028, 0.045), '#0c0a12', 'liso', menos=True, par=True, k=0.02, giro_=(0, 0, 0.25))
    for h, k in (('armL', 1),):
        e.bola(h, (0.64, 1.66, 0), (0.23, 0.22, 0.23), r1, f, par=True, k=0.03)
        e.bola(h, (0.64, 1.8, -0.02), (0.2, 0.12, 0.2), r3, f, par=True, k=0.03, giro_=(0, 0, -0.3))
        e.tubo(h, [(0.64, 1.55, 0.01, 0.15), (0.66, 1.25, 0.03, 0.13)], r2, f, par=True, k=0.04)
        e.bola(h, (0.67, 1.0, 0.07), (0.215, 0.26, 0.22), r1, f, par=True, k=0.03)
        e.bola(h, (0.73, 1.05, 0.05), (0.18, 0.2, 0.19), r3, f, par=True, k=0.02)
        e.bola(h, (0.65, 0.7, 0.12), (0.2, 0.15, 0.2), r2, f, par=True, k=0.03)
        for i in range(4):
            e.bola(h, (0.56 + i * 0.06, 0.6, 0.27 - abs(i - 1.5) * 0.01), (0.036, 0.075, 0.06), r1, f, par=True, k=0.012)
        e.bola(h, (0.5, 0.66, 0.2), (0.05, 0.08, 0.06), r3, f, par=True, k=0.015)
    e.bola('legL', (0.22, 0.7, 0), (0.19, 0.22, 0.19), r1, f, par=True, k=0.03)
    e.bola('legL', (0.24, 0.42, 0.05), (0.15, 0.12, 0.14), r3, f, par=True, k=0.02)
    e.bola('legL', (0.24, 0.26, 0.0), (0.18, 0.2, 0.19), r2, f, par=True, k=0.03)
    e.bola('legL', (0.24, 0.07, 0.07), (0.2, 0.09, 0.26), r1, f, par=True, k=0.02)
    e.cuerno('torso', [(0, 1.3, 0.3), (0, 1.46, 0.38), (0, 1.62, 0.31)], 0.075, luz, '#ffffff', 6, 4, estilo='liso', luz=0.95, forma=lambda t: math.sin(math.pi * min(1, max(0, t))) ** 0.7)
    e.ojo('head', (0.062, 1.965, 0.338), 0.036, luz, (0.25, 0, 1), inclina=0.25, blanco='#0c0a12', brillo=1.3)
    c = luz if j else '#4f9a4a'
    if j:
        for i in range(7):
            x = (i - 3) * 0.13
            L = 0.34 + 0.2 * (i % 2)
            e.cuerno('torso', [(x, 1.76, -0.24), (x * 1.25, 1.85 + L * 0.5, -0.36), (x * 1.6, 1.8 + L, -0.55)], 0.085, r2, luz, 6, 4, estilo='roca')
    else:
        # Moss of all the years it has been asleep.
        e.mechones(lambda P, N: suave(0.45, 0.8, N[:, 1]) * suave(1.6, 1.75, P[:, 1]), 60, 0.1, 0.03, lambda p, r: tono(c, 0.7 + 0.7 * r.random()), alza=0.7, semilla=3, estilo='liso', tramos=2)

    def grieta(b, C, l, P, N, W):
        v = np.abs(nubes(P, 3.1, 3) - 0.5)
        x = np.abs(P[:, 0])
        near = np.maximum(suave(0.55, 0.12, np.hypot(x, P[:, 1] - 1.45)), 0.85 * suave(0.5, 0.6, x) * suave(1.35, 1.1, P[:, 1]) * suave(0.5, 0.7, P[:, 1]))
        k = suave(0.02, 0.007, v) * near
        halo = suave(0.07, 0.0, v) * near * 0.5
        C = C + (hexa(luz) - C) * halo[:, None]
        g = hexa('#b9f1ff' if not j else '#ffc46a')
        if not j:
            m = suave(0.5, 0.85, N[:, 1]) * suave(0.45, 0.6, nubes(P, 6)) * suave(0.5, 1.2, P[:, 1])
            C = C + (hexa('#5f8f4a') * (0.7 + 0.5 * nubes(P, 30))[:, None] - C) * (m * 0.85)[:, None]
        return C + (g - C) * k[:, None], np.maximum(l, k)
    e.retoque = grieta


def ent(e, j):
    ma, cl, osc = ('#5a3f4a', '#8a6468', '#2c1c26') if j else ('#836547', '#b39468', '#43321f')
    luz = '#ff9a3c' if j else '#a8ff5a'
    hojas = ['#d8643c', '#f0a03c', '#a83c4a'] if j else ['#6f9a3c', '#9ac24a', '#4a7a34']
    e.b.k, e.b.caras = 0.06, 5600
    f = 'corteza'
    e.tubo(['torso'] * 4, [(0, 0.8, 0, 0.27), (0, 1.1, 0, 0.27), (0, 1.5, 0.0, 0.31), (0, 1.9, 0.02, 0.33), (0, 2.25, 0, 0.24)], ma, f)
    for x, y0, y1, z in ((0.17, 0.75, 1.9, 0.17), (0.25, 0.8, 2.05, -0.03), (0.13, 0.8, 2.0, -0.2), (0.07, 0.8, 1.45, 0.24)):
        e.tubo('torso', [(x * 0.9, y0, z, 0.06), (x * 1.1, (y0 + y1) / 2, z * 1.12, 0.075), (x * 1.2, y1, z * 0.95, 0.07)], cl if z > 0 else ma, f, par=True, k=0.05)
    # Face carved in the trunk: heavy brow, nose like a stump, and a mouth of light.
    e.bola('head', (0, 1.88, 0.24), (0.25, 0.25, 0.14), ma, f, hacia=(0, -1, 0))
    e.tubo('head', [(0.02, 2.0, 0.37, 0.05), (0.12, 2.03, 0.37, 0.055), (0.25, 2.12, 0.27, 0.035)], cl, f, par=True, k=0.03)
    e.tubo('head', [(0, 2.02, 0.36, 0.035), (0, 1.9, 0.41, 0.045), (0, 1.83, 0.43, 0.05)], cl, f, k=0.03)
    e.bola('head', (0.1, 1.95, 0.4), (0.062, 0.04, 0.06), '#120c0a', 'liso', menos=True, par=True, k=0.03, giro_=(0, 0, 0.3))
    e.bola('head', (0, 1.72, 0.4), (0.14, 0.05, 0.08), '#1a0f0a', 'liso', menos=True, k=0.03)
    for x, L in ((0.02, 0.36), (0.08, 0.3), (0.14, 0.22)):
        e.cuerno('head', [(x, 1.68, 0.33), (x * 1.2, 1.55, 0.4), (x * 0.9, 1.66 - L, 0.36)], 0.04, osc, None, 5, 5, par=True, estilo=f)
    e.bola('torso', (0.36, 1.97, 0), (0.17, 0.16, 0.17), ma, f, par=True)
    e.tubo('armL', [(0.42, 1.95, 0.02, 0.15), (0.6, 1.62, 0.04, 0.105), (0.68, 1.28, 0.08, 0.12)], ma, f, par=True, k=0.05)
    e.tubo('armL', [(0.68, 1.3, 0.08, 0.12), (0.7, 1.0, 0.13, 0.13), (0.7, 0.78, 0.17, 0.12)], cl, f, par=True, k=0.04)
    e.bola('armL', (0.75, 1.32, 0.02), (0.09, 0.1, 0.09), osc, f, par=True, k=0.03)
    for i in range(4):
        x = 0.61 + i * 0.062
        e.tubo('armL', [(x, 0.76, 0.2, 0.04), (x + (i - 1.5) * 0.022, 0.6, 0.26, 0.032), (x + (i - 1.5) * 0.03, 0.42, 0.24, 0.011)], osc, f, par=True, k=0.02)
    e.tubo('armL', [(0.6, 0.84, 0.18, 0.04), (0.52, 0.72, 0.26, 0.03), (0.52, 0.58, 0.29, 0.01)], osc, f, par=True, k=0.02)
    e.tubo('legL', [(0.19, 0.86, 0, 0.19), (0.24, 0.5, 0.02, 0.135), (0.24, 0.16, 0.02, 0.15)], ma, f, par=True)
    for a in (-0.5, 0.35, 1.2, 2.3, -1.6):
        q = (0.24 + math.sin(a) * 0.24, 0.02, 0.04 + math.cos(a) * 0.3)
        e.tubo('legL', [(0.24 + math.sin(a) * 0.05, 0.2, 0.02 + math.cos(a) * 0.05, 0.075), (0.24 + math.sin(a) * 0.15, 0.06, 0.04 + math.cos(a) * 0.18, 0.05), (*q, 0.014)], osc, f, par=True, k=0.03)
    # Branches and the crown.
    ramas = [((0.12, 2.2, 0.02), (0.34, 2.6, 0.06), (0.62, 2.92, 0.02)), ((-0.12, 2.2, 0.02), (-0.36, 2.55, -0.04), (-0.66, 2.85, -0.02)), ((0.02, 2.2, -0.05), (0.06, 2.65, -0.12), (-0.05, 3.1, -0.05)), ((0.36, 2.05, -0.05), (0.62, 2.3, -0.08), (0.86, 2.4, -0.04)), ((-0.36, 2.05, -0.05), (-0.62, 2.3, -0.05), (-0.86, 2.42, 0.02))]
    for i, (a, m, q) in enumerate(ramas):
        e.cuerno('torso', [a, m, q], 0.09 if i < 3 else 0.075, ma, osc, 7, 7, estilo=f, forma=lambda t: 1 - 0.75 * t)
    copa = e.bloque(0.03, 1500, 0.09)
    bolas = [((0.6, 2.95, 0.02), 0.3), ((-0.64, 2.88, -0.02), 0.31), ((-0.03, 3.2, -0.05), 0.38), ((0.28, 3.08, 0.12), 0.29), ((-0.3, 3.05, 0.12), 0.3), ((0.86, 2.42, -0.04), 0.19), ((-0.86, 2.44, 0.02), 0.2)]
    for i, (p, r) in enumerate(bolas):
        e.bola('torso', p, (r, r * 0.74, r), hojas[i % 3], 'liso', hacia=(0, -1, 0))
    n = len(e.bloques) - 1
    e.mechones(lambda P, N: 0.3 + 0.7 * suave(-0.6, 0.2, N[:, 1]), 250, 0.2, 0.062, lambda p, r: tono(hojas[r.integers(3)], 0.72 + 0.5 * r.random() + 0.25 * (p[1] - 2.9)), alza=0.45, semilla=5, estilo='liso', tramos=2, bloque=n, plano=0.25, ondea=0.1, riza=0.6)
    e.mechones(lambda P, N: suave(1.9, 2.1, P[:, 1]) * suave(0.3, 0.7, N[:, 1]), 26, 0.13, 0.04, lambda p, r: tono(hojas[r.integers(3)], 0.7 + 0.5 * r.random()), alza=0.5, semilla=6, estilo='liso', tramos=2)
    e.ojo('head', (0.1, 1.945, 0.378), 0.05, luz, (0.2, 0, 1), rasgado=False, aplasta=0.42, inclina=0.32, blanco='#120c0a', brillo=1.3)

    def savia(b, C, l, P, N, W):
        if b is not e.bloques[0]:
            return C, l
        x = np.abs(P[:, 0])
        v = hebras(P, np.tile([0, 1.0, 0], (len(P), 1)), 9, 0.6)
        k = suave(0.03, 0.008, np.abs(v - 0.5)) * suave(1.75, 1.5, P[:, 1]) * suave(0.85, 1.1, P[:, 1]) * suave(0.1, 0.2, P[:, 2]) * suave(0.24, 0.1, x)
        boca = suave(0.13, 0.06, np.hypot(x * 0.8, (P[:, 1] - 1.72) * 2.0)) * suave(0.3, 0.32, P[:, 2])
        k = np.maximum(k, boca)
        m = suave(0.5, 0.62, nubes(P + 2, 4)) * suave(1.0, 0.2, P[:, 1]) * 0.75
        C = C + (hexa(hojas[2]) * 0.8 - C) * m[:, None]
        return C + (hexa(luz) - C) * k[:, None], np.maximum(l, k)
    e.retoque = savia


def hongo(e, j):
    pie, osc, som, punto = ('#b3a0cc', '#6f6080', '#6a3a9c', '#ff8fe0') if j else ('#f0dfc0', '#a8957a', '#cf3b34', '#fff0dc')
    luz = '#ff8fe0' if j else '#9affc8'
    e.b.k, e.b.caras = 0.06, 4600
    f = 'piel'
    e.tubo(['torso'] * 2, [(0, 0.52, 0, 0.34), (0, 0.8, 0, 0.35), (0, 1.2, 0.02, 0.23)], pie, f)
    e.bola('torso', (0, 0.74, 0.1), (0.29, 0.26, 0.27), tono(pie, 1.06), f, hacia=(0, -1, 0))
    e.bola('torso', (0, 1.12, 0.08), (0.24, 0.17, 0.2), pie, f, hacia=(0, -1, 0))
    # Cap, with its folds underneath: another skin.
    e.bloque(0.014, 1500, 0.06)
    e.bola('head', (0, 1.52, 0.03), (0.82, 0.46, 0.82), som, 'liso', k=0.03, hacia=(0, -1, 0))
    e.bola('head', (0, 1.14, 0.03), (0.98, 0.2, 0.98), mezcla(pie, som, 0.25), 'tela', menos=True, k=0.05, hacia=(0, 1, 0))
    e.sobre(0)
    e.bola('head', (0, 1.3, 0.03), (0.22, 0.2, 0.2), pie, f, k=0.08)
    e.bola('torso', (0.12, 1.1, 0.29), (0.062, 0.06, 0.05), '#160d18', 'liso', menos=True, par=True, k=0.025)
    e.bola('torso', (0, 0.95, 0.35), (0.1, 0.035, 0.07), '#2a1018', 'liso', menos=True, k=0.02)
    for x in (0.045, 0.0):
        e.cuerno('torso', [(x, 0.985, 0.33), (x, 0.965, 0.345), (x, 0.935, 0.34)], 0.016, MARFIL, None, 4, 2, par=x > 0, tinta=0)
    e.tubo('armL', [(0.31, 1.02, 0.02, 0.09), (0.46, 0.78, 0.06, 0.085), (0.53, 0.5, 0.1, 0.13)], pie, f, par=True)
    e.bola('armL', (0.54, 0.36, 0.12), (0.145, 0.15, 0.14), tono(pie, 0.95), f, par=True, hacia=(0, -1, 0))
    for i in range(3):
        e.tubo('armL', [(0.46 + i * 0.08, 0.3, 0.19, 0.045), (0.45 + i * 0.09, 0.2, 0.22, 0.036), (0.45 + i * 0.09, 0.13, 0.21, 0.024)], osc, f, par=True, k=0.02)
    e.tubo('legL', [(0.17, 0.46, 0, 0.17), (0.18, 0.2, 0.02, 0.13)], pie, f, par=True)
    e.bola('legL', (0.18, 0.075, 0.08), (0.15, 0.08, 0.2), osc, f, par=True, k=0.04, hacia=(0, 0, 1))
    for i in range(3):
        e.bola('legL', (0.1 + i * 0.08, 0.05, 0.25), (0.045, 0.05, 0.06), osc, f, par=True, k=0.015)
    # Small ones that live on it.
    for x, y, z, r in ((0.3, 1.02, 0.12, 0.1), (-0.32, 0.9, -0.04, 0.08), (0.42, 0.86, -0.08, 0.06)):
        h = 'torso'
        e.cuerno(h, [(x * 0.8, y - 0.02, z), (x * 1.1, y + 0.02, z), (x * 1.25, y + 0.09, z)], r * 0.3, pie, None, 6, 3, estilo=f, forma=lambda t: 1)
        e.cuerno(h, [(x * 1.25, y + 0.05, z), (x * 1.27, y + 0.1, z), (x * 1.28, y + 0.16, z)], r, som, tono(som, 1.3), 9, 4, estilo='liso', forma=lambda t: math.sqrt(max(0, 1 - t * t)))
    # Skirt.
    e.lamina('torso', lambda u, v: (math.sin(u * 2 * math.pi) * (0.23 + 0.17 * v + 0.02 * v * math.sin(u * 60)), 1.32 - 0.09 * v ** 1.4 - 0.02 * math.cos(u * 40) * v, 0.03 + math.cos(u * 2 * math.pi) * (0.21 + 0.17 * v)), tono(pie, 0.96), 36, 4, ondea=0.05)
    e.ojo('torso', (0.12, 1.1, 0.268), 0.055, luz, (0.42, 0.05, 1), rasgado=False, aplasta=1.15, blanco='#160d18', brillo=1.2)

    def pintas(b, C, l, P, N, W):
        if b is e.bloques[0]:
            return C, l
        x, y, z = P[:, 0], P[:, 1], P[:, 2]
        cap = suave(1.36, 1.42, y + 0.1 * (N[:, 1] < 0)) * (N[:, 1] > -0.25)
        r = np.hypot(x, z - 0.03)
        a = np.arctan2(x, z - 0.03)
        C = sombra(C, 0.35 * cap * suave(0.45, 0.85, r))
        C = C + (1 - C) * C * (0.45 * cap * suave(0.5, 0.1, r))[:, None]
        # Warts, bigger near the top.
        k = np.zeros(len(P))
        rng = np.random.default_rng(6)
        for i in range(24):
            t = i / 24
            R, an, s = 0.1 + 0.66 * t, i * 2.4, (0.105 - 0.06 * t) * (0.8 + 0.4 * rng.random())
            cx, cz = math.sin(an) * R, 0.03 + math.cos(an) * R
            d = np.hypot(x - cx, z - cz) + 0.014 * np.sin(a * 9 + i)
            k = np.maximum(k, suave(s, s * 0.82, d))
            C = sombra(C, 0.5 * cap * suave(s * 1.22, s, d) * (d > s * 0.95))
        k = k * cap
        p = hexa(punto) * (0.88 + 0.16 * nubes(P, 20))[:, None]
        C = C + (p - C) * k[:, None]
        if j:
            l = np.maximum(l, k * 0.6)
        # Gills.
        under = (N[:, 1] < -0.25) * suave(1.2, 1.3, y) * suave(0.2, 0.26, r)
        g = np.abs(np.sin(a * 44))
        C = sombra(C, 0.7 * under * suave(0.5, 0.1, g))
        return C, np.maximum(l, 0.25 * under * suave(0.6, 1.0, g) if j else l)
    e.retoque = pintas


def yeti(e, j):
    pelo, som, piel = ('#cfd8f0', '#8794c4', '#41467a') if j else ('#eef4fb', '#b4c8e6', '#5f86b8')
    ojo = '#ff5a7a' if j else '#5fe0ff'
    cuerno = '#7f8cff' if j else '#8fdcff'
    e.b.k, e.b.caras = 0.08, 5000
    f = 'pelo'
    ab = (0, -1, -0.15)
    e.tubo(['torso'] * 2, [(0, 0.92, 0, 0.32), (0, 1.25, 0.02, 0.38), (0, 1.6, 0, 0.36)], pelo, f)
    e.bola('torso', (0, 1.66, -0.05), (0.5, 0.24, 0.3), pelo, f, hacia=ab)
    e.bola('torso', (0, 1.4, 0.24), (0.27, 0.26, 0.16), som, f, hacia=ab)
    e.bola('head', (0, 1.93, 0.18), (0.24, 0.25, 0.23), pelo, f, hacia=(0, -0.5, -1))
    e.bola('head', (0, 1.9, 0.35), (0.165, 0.16, 0.09), piel, 'piel', k=0.03)
    e.bola('head', (0, 1.99, 0.4), (0.16, 0.04, 0.06), tono(piel, 0.8), 'piel', k=0.03)
    e.bola('head', (0, 1.83, 0.42), (0.115, 0.075, 0.075), tono(piel, 1.1), 'piel', k=0.03)
    e.bola('head', (0, 1.905, 0.455), (0.045, 0.032, 0.04), tono(piel, 0.7), 'piel', k=0.02)
    e.bola('head', (0, 1.815, 0.49), (0.085, 0.022, 0.05), '#180e1c', 'liso', menos=True, k=0.015)
    e.bola('head', (0.072, 1.95, 0.435), (0.045, 0.025, 0.035), '#120c1a', 'liso', menos=True, par=True, k=0.02, giro_=(0, 0, 0.25))
    e.tubo('armL', [(0.5, 1.7, 0.02, 0.2), (0.62, 1.35, 0.03, 0.155), (0.66, 1.0, 0.07, 0.165), (0.66, 0.78, 0.1, 0.13)], pelo, f, par=True)
    e.bola('armL', (0.66, 0.62, 0.13), (0.13, 0.14, 0.115), piel, 'piel', par=True, k=0.04)
    for i in range(4):
        x = 0.565 + i * 0.062
        e.tubo('armL', [(x, 0.56, 0.18, 0.038), (x + (i - 1.5) * 0.012, 0.46, 0.22, 0.034), (x + (i - 1.5) * 0.014, 0.39, 0.2, 0.026)], piel, 'piel', par=True, k=0.018)
        garra(e, 'armL', (x + (i - 1.5) * 0.014, 0.385, 0.205), (0, -0.8, 0.3), 0.02, '#1c1e30', '#6a7090', 0.1, cae=0.15)
    e.tubo('armL', [(0.56, 0.66, 0.18, 0.04), (0.5, 0.57, 0.24, 0.032)], piel, 'piel', par=True, k=0.02)
    e.tubo('legL', [(0.21, 0.82, 0, 0.22), (0.24, 0.45, 0.02, 0.17), (0.24, 0.17, 0.02, 0.15)], pelo, f, par=True)
    e.bola('legL', (0.24, 0.07, 0.11), (0.14, 0.08, 0.21), piel, 'piel', par=True, k=0.03)
    for i in range(4):
        e.bola('legL', (0.145 + i * 0.063, 0.05, 0.295), (0.034, 0.045, 0.05), piel, 'piel', par=True, k=0.012)
    e.cuerno('head', [(0.17, 2.06, 0.14), (0.33, 2.12, 0.1), (0.42, 2.27, 0.12), (0.37, 2.42, 0.18)], 0.062, cuerno, '#ffffff', 8, 9, par=True, luz=0.12)
    if j:
        e.cuerno('head', [(0.1, 2.12, 0.1), (0.16, 2.28, 0.02), (0.15, 2.46, 0.02)], 0.045, cuerno, '#ffffff', 7, 6, par=True, luz=0.12)
        for i in range(6):
            x = (i - 2.5) * 0.17
            e.cuerno('torso', [(x, 1.75, -0.22), (x * 1.2, 1.95, -0.38), (x * 1.35, 2.15 + 0.08 * (i % 2), -0.58)], 0.06, cuerno, '#ffffff', 6, 4, luz=0.3, estilo='liso')
    e.ojo('head', (0.072, 1.95, 0.418), 0.036, ojo, (0.28, 0, 1), inclina=0.3, blanco='#120c1a', brillo=1.2)
    e.cuerno('head', [(0.055, 1.79, 0.485), (0.062, 1.85, 0.5), (0.06, 1.9, 0.49)], 0.018, MARFIL, None, 5, 4, par=True, tinta=0)
    dientes(e, 'head', lambda t: (0.02 + 0.03 * t, 1.835, 0.487), 2, 0.03, 0.012)
    luzca = lambda p, r: mezcla(pelo, som, 0.45 * r.random() ** 2 + 0.25 * suave(1.2, 0.3, np.array(p[1])))
    e.mechones(lambda P, N: suave(0.55, 0.7, P[:, 1]) * suave(1.78, 1.66, P[:, 1]) * suave(0.62, 0.45, np.abs(P[:, 0])), 120, 0.3, 0.075, luzca, alza=0.1, semilla=3, caida=0.6)
    e.mechones(lambda P, N: suave(0.5, 0.56, np.abs(P[:, 0])) * suave(0.74, 0.82, P[:, 1]), 84, 0.28, 0.066, luzca, alza=0.1, semilla=4, caida=0.6)
    e.mechones(lambda P, N: suave(0.42, 0.36, np.abs(P[:, 0])) * suave(0.7, 0.6, P[:, 1]) * suave(0.16, 0.24, P[:, 1]), 56, 0.22, 0.056, luzca, alza=0.1, semilla=5, caida=0.6)
    e.mechones(lambda P, N: suave(1.8, 1.9, P[:, 1]) * suave(0.37, 0.3, P[:, 2]), 44, 0.24, 0.055, luzca, alza=0.2, semilla=6)
    e.mechones(lambda P, N: suave(1.86, 1.78, P[:, 1]) * suave(1.72, 1.77, P[:, 1]) * suave(0.25, 0.32, P[:, 2]), 14, 0.22, 0.04, luzca, alza=0.1, semilla=7, caida=0.7)


# ---------- those that crawl ----------
def serpiente(e, j):
    esc, vie, ale = ('#3f74cc', '#e4f4ff', '#ffd257') if j else ('#3f86b8', '#d6f2ff', '#8fe6ff')
    ojo = '#ffe27a' if j else '#ff7ab8'
    osc = tono(esc, 0.5)
    e.b.k, e.b.caras = 0.05, 5600
    f = 'escama'
    R = [0.3, 0.255, 0.2, 0.145, 0.09, 0.01]
    ctr = [-0.1, -0.66, -1.22, -1.78, -2.34, -2.98]
    y = [0.31, 0.31, 0.32, 0.33, 0.33, 0.32]
    for i in range(5):
        e.tubo(f'link{i}', [(0, y[i], ctr[i], R[i]), (0, (y[i] + y[i + 1]) / 2, (ctr[i] + ctr[i + 1]) / 2, (R[i] + R[i + 1]) / 2), (0, y[i + 1], ctr[i + 1], R[i + 1])], esc, f)
    e.tubo(['torso'] * 4, [(0, 0.34, -0.12, 0.29), (0, 0.55, 0.1, 0.27), (0, 0.95, 0.12, 0.23), (0, 1.35, 0.12, 0.205), (0, 1.62, 0.26, 0.17)], esc, f)
    e.tubo(['torso'] * 3, [(0, 0.35, 0.22, 0.17), (0, 0.8, 0.255, 0.16), (0, 1.25, 0.235, 0.14), (0, 1.55, 0.33, 0.1)], vie, 'liso', k=0.05)
    e.bola('head', (0, 1.72, 0.42), (0.19, 0.13, 0.22), esc, f, hacia=(0, 0.1, -1))
    e.tubo('head', [(0, 1.7, 0.55, 0.115), (0, 1.67, 0.74, 0.075), (0, 1.66, 0.83, 0.05)], esc, f, k=0.05)
    e.bola('head', (0.105, 1.77, 0.52), (0.075, 0.035, 0.14), osc, f, par=True, k=0.03, giro_=(0.15, 0.25, -0.2))
    e.bola('head', (0.11, 1.725, 0.585), (0.045, 0.028, 0.05), '#0d0a14', 'liso', menos=True, par=True, k=0.02)
    e.bola('head', (0.026, 1.69, 0.88), (0.01, 0.008, 0.02), '#0d0a14', 'liso', menos=True, par=True, k=0.008)
    e.tubo('jaw', [(0, 1.575, 0.4, 0.09), (0, 1.565, 0.62, 0.065), (0, 1.58, 0.78, 0.035)], vie, 'liso', k=0.03)
    e.bola('jaw', (0, 1.61, 0.6), (0.06, 0.014, 0.14), '#8a2a4a', 'liso', k=0.01)
    e.cuerno('jaw', [(0, 1.62, 0.66), (0, 1.625, 0.82), (0, 1.6, 0.95)], 0.014, '#ff4f7a', None, 4, 5, 0.4, tinta=0, forma=lambda t: 1 - 0.8 * t)
    e.cuerno('head', [(0.058, 1.63, 0.74), (0.065, 1.55, 0.765), (0.06, 1.44, 0.735)], 0.02, '#ffffff', None, 6, 5, par=True)
    dientes(e, 'head', lambda t: (0.075 + 0.03 * t, 1.625, 0.66 - 0.2 * t), 4, 0.05, 0.01)
    e.ojo('head', (0.115, 1.728, 0.588), 0.036, ojo, (0.75, 0.15, 0.65), inclina=0.3)
    # Hood of fins that opens like a fan.
    c0, c1 = hexa(ale), hexa(tono(esc, 0.75))

    def velo(C, uv, P):
        u, v = uv[:, 0], uv[:, 1]
        C = c1 + (c0 - c1) * suave(0.15, 0.95, v)[:, None]
        r = np.abs(np.modf(u * 6 + 0.5)[0] - 0.5)
        C = sombra(C, 0.55 * suave(0.12, 0.02, r))
        C = C + (1 - C) * (0.4 * suave(0.86, 0.97, v))[:, None]
        return np.concatenate([C, (0.3 * suave(0.6, 1, v))[:, None]], 1)

    def abanico(u, v):
        a = -0.75 + u * 2.35
        L = 0.62 * (0.75 + 0.25 * math.sin(u * math.pi)) * (1 - 0.09 * abs(math.sin(u * math.pi * 6)))
        r = 0.1 + v * L
        return (0.06 + math.cos(a) * r, 1.5 + math.sin(a) * r, 0.14 - 0.24 * v + 0.13 * v * v)
    e.lamina('torso', abanico, ale, 24, 6, par=True, pinta=velo, ondea=0.05)
    for i in range(7):
        a = -0.75 + i / 6 * 2.35
        L = 0.72 * (0.78 + 0.25 * math.sin(i / 6 * math.pi))
        P = [(0.06 + math.cos(a) * r, 1.5 + math.sin(a) * r, 0.145 - 0.24 * (r / L) + 0.13 * (r / L) ** 2) for r in (0.06, L * 0.5, L * 1.08)]
        e.cuerno('torso', P, 0.022, esc, ale, 5, 5, par=True)
    cresta = lambda t: (1 - t) ** 0.8
    for i in range(6):
        z = 0.52 - i * 0.09
        e.cuerno('head', [(0, 1.8, z), (0, 1.92 + 0.03 * i, z - 0.09), (0, 1.98 + 0.045 * i, z - 0.26)], 0.05, ale, '#ffffff', 5, 5, 0.3, cresta, estilo='liso', luz=0.15)
    for i in range(5):
        for k in range(3):
            z = ctr[i] - k * 0.187 - 0.05
            r = R[i] + (R[i + 1] - R[i]) * k / 3
            e.cuerno(f'link{i}', [(0, 0.31 + r * 0.85, z), (0, 0.33 + r + 0.09 * r / 0.3, z - 0.05), (0, 0.34 + r + 0.16 * r / 0.3, z - 0.15)], 0.055 * r / 0.3 + 0.01, ale, '#ffffff', 5, 3, 0.3, cresta, estilo='liso', luz=0.1)
    for i in range(6):
        yy = 0.62 + i * 0.13
        e.cuerno('torso', [(0, yy, -0.1 - 0.02 * i + 0.04 * (i > 3)), (0, yy + 0.06, -0.2), (0, yy + 0.02, -0.33)], 0.06, ale, '#ffffff', 5, 3, 0.3, cresta, estilo='liso', luz=0.1)

    def vientre(b, C, l, P, N, W):
        # Broad scales on the belly, each one over the next, and rings along the back.
        m = suave(0.35, 0.6, N[:, 2]) * suave(1.56, 1.45, P[:, 1]) * suave(0.19, 0.15, np.abs(P[:, 0]))
        q = P[:, 1] * 10.5 + 0.35 * np.cos(P[:, 0] * 9)
        g = q - np.floor(q)
        C = sombra(C, 0.75 * m * suave(0.16, 0.0, g))
        C = C + (1 - C) * (0.35 * m * suave(0.7, 0.95, g))[:, None]
        lomo = (N[:, 1] > -0.2) * (P[:, 2] < 0.05)
        s = np.sin(P[:, 2] * 11 + 1.5 * np.sin(np.abs(P[:, 0]) * 14))
        C = C + (hexa(osc) - C) * (0.65 * lomo * suave(0.55, 0.8, s))[:, None]
        k = lomo * suave(0.06, 0.02, np.abs(s - 0.55)) * 0.8
        return C + (hexa(ale) - C) * k[:, None], l
    e.retoque = vientre


def gusano(e, j):
    car, osc, boca = ('#6f3d42', '#2f1a20', '#ff4a26') if j else ('#cf9f66', '#875c3a', '#c9483e')
    luz = '#ff5a2e' if j else '#ffb04c'
    e.b.k, e.b.caras = 0.05, 6400
    f = 'piel'
    R = [0.36, 0.31, 0.255, 0.2, 0.14, 0.02]
    ctr = [-0.1, -0.6, -1.1, -1.6, -2.1, -2.95]
    for i in range(5):
        n = 3
        for k in range(n):
            t0 = k / n
            z = ctr[i] + (ctr[i + 1] - ctr[i]) * (t0 + 0.5 / n)
            r = R[i] + (R[i + 1] - R[i]) * (t0 + 0.5 / n)
            L = abs(ctr[i + 1] - ctr[i]) / n
            e.bola(f'link{i}', (0, 0.3, z), (r, r * 0.95, L * 0.78), car if k % 2 == 0 else osc, f, k=0.035, hacia=(0, 0, -1))
    eje = [(0.38, -0.02, 0.36), (0.55, 0.1, 0.36), (0.74, 0.14, 0.35), (0.93, 0.14, 0.34), (1.12, 0.13, 0.33), (1.3, 0.14, 0.325), (1.47, 0.2, 0.32), (1.61, 0.3, 0.32)]
    for i, (yy, z, r) in enumerate(eje):
        e.bola('torso', (0, yy, z), (r, 0.145, r), car if i % 2 else osc, f, k=0.035, giro_=(0.12 + 0.12 * i * (i > 4), 0, 0), hacia=(0, 1, 0))
    # A mouth that is all of the head.
    d = A([0, 0.24, 0.97])
    c = A([0, 1.76, 0.52])
    e.bola('head', tuple(c - d * 0.08), (0.36, 0.36, 0.3), car, f, k=0.05, giro_=(-0.24, 0, 0), hacia=(0, 1, 0))
    e.bola('head', tuple(c + d * 0.13), (0.33, 0.33, 0.12), osc, f, k=0.03, giro_=(-0.24, 0, 0))
    e.bola('head', tuple(c + d * 0.3), (0.255, 0.255, 0.3), tono(boca, 0.6), 'piel', menos=True, k=0.03, giro_=(-0.24, 0, 0))
    e.cuerno('head', [tuple(c - d * 0.02), tuple(c + d * 0.03), tuple(c + d * 0.08)], 0.12, luz, '#ffffff', 9, 4, estilo='liso', luz=0.95, forma=lambda t: math.sqrt(max(0, 1 - t * t)))
    e.bola('jaw', (0, 1.47, 0.62), (0.16, 0.1, 0.16), osc, f, k=0.03)
    u, s = A([0, 0.97, -0.24]), A([1.0, 0, 0])
    for ring, (rad, back, n, L) in enumerate(((0.262, 0.2, 15, 0.12), (0.2, 0.11, 12, 0.095), (0.14, 0.04, 9, 0.06))):
        for i in range(n):
            a = (i + ring * 0.5) / n * 2 * math.pi
            o = s * math.cos(a) + u * math.sin(a)
            p = c + d * back + o * rad
            e.cuerno('head', [p + o * 0.03, p - o * L * 0.45 + d * 0.05, p - o * L + d * 0.03], 0.03 - ring * 0.005, MARFIL, None, 5, 3, tinta=0)
    # Four jaws that open like a flower.
    for i in range(4):
        a = math.pi / 4 + i * math.pi / 2
        o = s * math.cos(a) + u * math.sin(a)
        p = c + d * 0.12 + o * 0.3
        e.cuerno('head', [p - o * 0.03, p + o * 0.17 + d * 0.16, p + o * 0.17 + d * 0.38, p + o * 0.02 + d * 0.54], 0.105, osc, MARFIL, 9, 9, 0.7, lambda t: (1 - t) ** 0.65 * (0.8 + 0.35 * math.sin(t * 3)), estilo='quitina', arriba=tuple(np.cross(d, o)))
    for i in range(5):
        for x in (-1, 1):
            z = ctr[i] - 0.22
            r = (R[i] + R[i + 1]) / 2
            e.cuerno(f'link{i}', [(x * r * 0.5, 0.3 + r * 0.72, z), (x * r * 0.75, 0.36 + r, z - 0.05), (x * r * 0.8, 0.38 + r * 1.35, z - 0.16)], 0.045 * r / 0.3 + 0.008, osc, MARFIL, 5, 4, estilo='quitina')
    for i in range(5):
        yy = 0.72 + i * 0.19
        e.cuerno('torso', [(0.17, yy, -0.12 + 0.03 * i), (0.24, yy + 0.07, -0.27 + 0.03 * i), (0.26, yy + 0.2, -0.36 + 0.03 * i)], 0.05, osc, MARFIL, 5, 4, par=True, estilo='quitina')

    def tierra(b, C, l, P, N, W):
        x = np.abs(P[:, 0])
        v = nubes(P, 6)
        C = C * (0.85 + 0.3 * nubes(P, 24))[:, None]
        low = suave(0.2, 0.0, P[:, 1])
        C = C + (hexa('#8a7355' if not j else '#241318') - C) * (0.5 * low)[:, None]
        if j:
            k = suave(0.02, 0.006, np.abs(v - 0.5)) * suave(0.1, 0.4, P[:, 1])
            return C + (hexa('#ff7a3a') - C) * k[:, None], np.maximum(l, k)
        return C, l
    e.retoque = tierra


# ---------- those that fly ----------
def dragon(e, j):
    esc, vie, osc = ('#7e2632', '#4a2a2c', '#240f18') if j else ('#5f2c40', '#c08a56', '#2a1420')
    cue = '#2e2630' if j else '#d6c7a8'
    luz = '#ff4a2e' if j else '#ffd23f'
    e.grano = 0.62
    e.b.k, e.b.caras, e.b.paso = 0.07, 6200, 0.014
    f = 'escama'
    e.tubo(['torso'] * 4, [(0, 0.86, -0.5, 0.2), (0, 0.96, -0.15, 0.3), (0, 1.14, 0.18, 0.33), (0, 1.42, 0.36, 0.23), (0, 1.62, 0.42, 0.165)], esc, f)
    e.tubo(['torso'] * 3, [(0, 1.6, 0.42, 0.165), (0, 1.8, 0.43, 0.135), (0, 1.97, 0.5, 0.115), (0, 2.03, 0.6, 0.11)], esc, f)
    e.tubo(['torso'] * 4, [(0, 0.8, -0.2, 0.2), (0, 0.98, 0.24, 0.25), (0, 1.3, 0.47, 0.19), (0, 1.62, 0.52, 0.125), (0, 1.9, 0.55, 0.085)], vie, 'liso', k=0.05)
    e.bola('torso', (0.2, 1.36, 0.1), (0.14, 0.19, 0.2), esc, f, par=True, hacia=(0, -0.3, -1))
    # Head: long, flat, with cheek bones and a brow.
    e.bola('head', (0, 2.08, 0.66), (0.125, 0.105, 0.17), esc, f, hacia=(0, 0.1, -1))
    e.tubo('head', [(0, 2.08, 0.76, 0.095), (0, 2.045, 0.94, 0.066), (0, 2.045, 1.08, 0.052)], esc, f, k=0.05)
    e.bola('head', (0.04, 2.085, 1.08), (0.026, 0.022, 0.035), esc, f, par=True, k=0.02)
    e.bola('head', (0.045, 2.095, 1.112), (0.011, 0.009, 0.016), '#0d0a10', 'liso', menos=True, par=True, k=0.008)
    e.bola('head', (0.08, 2.15, 0.76), (0.05, 0.026, 0.1), osc, f, par=True, k=0.025, giro_=(0.2, 0.25, -0.25))
    e.bola('head', (0.1, 2.02, 0.68), (0.045, 0.06, 0.1), esc, f, par=True, k=0.03)
    e.bola('head', (0.088, 2.112, 0.8), (0.035, 0.022, 0.04), '#0d0a10', 'liso', menos=True, par=True, k=0.02)
    e.tubo('jaw', [(0, 1.965, 0.68, 0.075), (0, 1.94, 0.88, 0.05), (0, 1.955, 1.03, 0.032)], osc, f, k=0.03)
    e.bola('jaw', (0, 1.98, 0.88), (0.045, 0.012, 0.13), '#8a2430', 'liso', k=0.01, luz=0.2)
    dientes(e, 'head', lambda t: (0.045 + 0.022 * t, 2.005, 1.09 - 0.27 * t), 6, 0.065, 0.013)
    dientes(e, 'jaw', lambda t: (0.03 + 0.025 * t, 1.972, 1.03 - 0.23 * t), 5, 0.05, 0.011, abajo=1)
    e.ojo('head', (0.093, 2.113, 0.805), 0.033, luz, (0.78, 0.15, 0.62), inclina=0.35)
    e.cuerno('head', [(0.075, 2.15, 0.58), (0.16, 2.27, 0.42), (0.2, 2.31, 0.18), (0.15, 2.44, 0.0)], 0.045, cue, tono(cue, 1.3), 8, 10, par=True)
    e.cuerno('head', [(0.12, 2.04, 0.58), (0.2, 2.06, 0.46), (0.27, 2.1, 0.3)], 0.032, cue, None, 6, 6, par=True)
    e.cuerno('head', [(0.12, 1.98, 0.6), (0.18, 1.95, 0.5), (0.23, 1.93, 0.38)], 0.024, cue, None, 6, 5, par=True)
    e.cuerno('head', [(0, 2.1, 1.0), (0, 2.16, 0.99), (0, 2.2, 0.94)], 0.022, cue, None, 6, 4)
    if j:
        e.cuerno('head', [(0.04, 2.17, 0.6), (0.07, 2.35, 0.5), (0.07, 2.52, 0.36)], 0.034, cue, luz, 7, 7, par=True)
    # Limbs.
    e.bola('legL', (0.25, 0.84, -0.16), (0.14, 0.24, 0.22), esc, f, par=True, hacia=(0, -1, 0))
    e.tubo('legL', [(0.26, 0.7, -0.08, 0.13), (0.27, 0.45, -0.24, 0.08), (0.26, 0.16, -0.18, 0.066)], esc, f, par=True, k=0.05)
    e.bola('legL', (0.26, 0.055, -0.08), (0.095, 0.06, 0.16), osc, f, par=True, k=0.03, hacia=(0, 0, 1))
    for i in range(3):
        x = 0.26 + (i - 1) * 0.07
        e.bola('legL', (x, 0.045, 0.07), (0.035, 0.045, 0.07), osc, f, par=True, k=0.015, hacia=(0, 0, 1))
        garra(e, 'legL', (x, 0.055, 0.12), (0, 0.1, 1), 0.024, '#1c161c', MARFIL, 0.13, cae=0.5)
    e.tubo('armL', [(0.23, 1.26, 0.38, 0.085), (0.3, 1.08, 0.42, 0.06), (0.29, 1.0, 0.6, 0.05)], esc, f, par=True, k=0.04)
    e.bola('armL', (0.285, 0.985, 0.66), (0.055, 0.04, 0.065), osc, f, par=True, k=0.02)
    for i in range(3):
        garra(e, 'armL', (0.255 + i * 0.032, 0.98, 0.7), (0, -0.1, 1), 0.014, '#1c161c', MARFIL, 0.1, cae=0.6)
    e.tubo('tail', [(0, 0.89, -0.42, 0.19), (0, 0.78, -0.85, 0.135), (0, 0.68, -1.25, 0.1)], esc, f)
    e.tubo('tail2', [(0, 0.68, -1.25, 0.1), (0, 0.62, -1.65, 0.062), (0, 0.6, -2.0, 0.02)], esc, f)
    e.cuerno('tail2', [(0, 0.6, -1.88), (0, 0.61, -2.06), (0, 0.6, -2.24)], 0.11, cue, luz if j else None, 6, 6, 0.25, lambda t: math.sin(math.pi * min(1, t ** 0.7)) * 0.9 + 0.1 * (1 - t))
    # Crest from the neck to the tail.
    esp = [('torso', (0, 2.05, 0.4), 0.13), ('torso', (0, 1.87, 0.3), 0.15), ('torso', (0, 1.68, 0.26), 0.18), ('torso', (0, 1.52, 0.17), 0.2), ('torso', (0, 1.42, -0.02), 0.2), ('torso', (0, 1.27, -0.22), 0.19), ('torso', (0, 1.09, -0.4), 0.17), ('tail', (0, 0.99, -0.62), 0.15), ('tail', (0, 0.88, -0.85), 0.13), ('tail', (0, 0.8, -1.08), 0.11), ('tail2', (0, 0.74, -1.32), 0.1), ('tail2', (0, 0.69, -1.55), 0.08)]
    for h, p, L in esp:
        p = A(p)
        e.cuerno(h, [p - A([0, 0.05, 0]), p + A([0, L * 0.6, -L * 0.4]), p + A([0, L * 1.05, -L * 1.2])], L * 0.26, cue, luz if j else None, 6, 4, 0.45)
    r = e.en('wingL')
    W = lambda x, y, z: (r[0] + x, r[1] + y, r[2] + z)
    ala(e, 'wingL', W(-0.04, -0.05, 0.02), W(0.36, 0.5, -0.1), W(0.66, 0.82, -0.06), [W(1.5, 1.22, -0.28), W(1.6, 0.52, -0.42), W(1.24, 0.0, -0.5), W(0.72, -0.24, -0.5)], W(0.02, -0.3, -0.42), tono(vie, 0.62) if not j else '#3a1420', '#e0a060' if not j else '#ff5a2e', esc, 0.055)

    def vientre(b, C, l, P, N, W):
        m = suave(0.2, 0.5, N[:, 2]) * suave(0.2, 0.14, np.abs(P[:, 0])) * suave(2.0, 1.9, P[:, 1]) * suave(0.72, 0.85, P[:, 1]) * suave(0.0, 0.2, P[:, 2])
        q = P[:, 1] * 12
        g = q - np.floor(q)
        C = C + (hexa(vie) - C) * (0.7 * m)[:, None]
        C = sombra(C, 0.75 * m * suave(0.18, 0.0, g))
        C = C + (1 - C) * C * (0.6 * m * suave(0.7, 0.95, g))[:, None]
        if j:
            k = m * suave(0.12, 0.03, np.abs(g - 0.04)) * suave(0.95, 1.2, P[:, 1])
            return C + (hexa('#ff7a2e') - C) * k[:, None], np.maximum(l, k)
        return C, l
    e.retoque = vientre


def murcielago(e, j):
    pelo, osc, piel = ('#6a2c3c', '#2a121c', '#a8324a') if j else ('#5a4d70', '#2c2438', '#8a5488')
    luz = '#ffd23f' if j else '#ff4f5e'
    e.b.k, e.b.caras, e.b.paso = 0.05, 3400, 0.01
    f = 'pelo'
    e.tubo(['torso'] * 2, [(0, 1.32, -0.24, 0.13), (0, 1.45, -0.02, 0.19), (0, 1.56, 0.16, 0.165)], pelo, f)
    e.bola('torso', (0, 1.42, 0.12), (0.13, 0.13, 0.12), tono(pelo, 1.35), f, hacia=(0, -1, -0.3))
    e.bola('head', (0, 1.67, 0.38), (0.145, 0.135, 0.13), pelo, f, hacia=(0, 0.4, -1))
    e.bola('head', (0, 1.625, 0.49), (0.075, 0.06, 0.06), tono(piel, 0.9), 'piel', k=0.03)
    e.bola('head', (0, 1.665, 0.535), (0.04, 0.045, 0.02), tono(piel, 1.2), 'piel', k=0.012)
    e.bola('head', (0.016, 1.655, 0.556), (0.009, 0.014, 0.012), '#120810', 'liso', menos=True, par=True, k=0.006)
    e.bola('head', (0.07, 1.735, 0.475), (0.055, 0.02, 0.04), osc, f, par=True, k=0.02, giro_=(0.2, 0, -0.3))
    e.bola('head', (0.072, 1.7, 0.488), (0.034, 0.022, 0.03), '#120810', 'liso', menos=True, par=True, k=0.015)
    e.tubo('jaw', [(0, 1.565, 0.44, 0.045), (0, 1.56, 0.52, 0.032)], osc, f, k=0.02)
    e.ojo('head', (0.074, 1.702, 0.483), 0.031, luz, (0.5, 0.1, 0.86), inclina=0.3, brillo=1.2)
    e.cuerno('head', [(0.035, 1.6, 0.525), (0.036, 1.55, 0.54), (0.032, 1.49, 0.53)], 0.013, '#ffffff', None, 5, 4, par=True, tinta=0)
    e.cuerno('jaw', [(0.025, 1.57, 0.535), (0.026, 1.595, 0.545), (0.025, 1.615, 0.54)], 0.009, '#ffffff', None, 4, 3, par=True, tinta=0)
    oreja(e, 'head', (0.09, 1.76, 0.36), (0.22, 2.16, 0.28), 0.095, osc, piel, f)
    e.tubo('legL', [(0.08, 1.3, -0.2, 0.045), (0.09, 1.18, -0.24, 0.026), (0.09, 1.09, -0.22, 0.02)], osc, f, par=True, k=0.03)
    for i in range(3):
        garra(e, 'legL', (0.09 + (i - 1) * 0.02, 1.09, -0.21), (0, -0.5, 0.6), 0.011, '#1c141c', MARFIL, 0.075, cae=0.5)
    e.cuerno('tail', [(0, 1.4, -0.32), (0.01, 1.37, -0.5), (0.03, 1.4, -0.7)], 0.026, osc, piel, 5, 5, estilo=f)
    r = e.en('wingL')
    W = lambda x, y, z: (r[0] + x, r[1] + y, r[2] + z)
    ala(e, 'wingL', W(-0.05, -0.02, 0), W(0.32, 0.28, 0.02), W(0.62, 0.3, 0.1), [W(1.52, 0.38, -0.14), W(1.42, 0.05, -0.5), W(1.0, 0.0, -0.72), W(0.52, -0.06, -0.76)], W(0.02, -0.14, -0.5), tono(piel, 0.62), piel, osc, 0.042, festón=0.2)
    e.mechones(lambda P, N: suave(0.32, 0.22, P[:, 2]) * suave(0.24, 0.2, np.abs(P[:, 0])), 78, 0.14, 0.03, alza=0.25, semilla=3)
    e.mechones(lambda P, N: suave(0.05, 0.15, P[:, 2]) * suave(0.3, 0.24, P[:, 2]) * suave(1.55, 1.45, P[:, 1]), 26, 0.17, 0.034, alza=0.3, semilla=4)
    e.mechones(lambda P, N: suave(1.7, 1.78, P[:, 1]) * suave(0.42, 0.36, P[:, 2]), 14, 0.12, 0.028, alza=0.4, semilla=5)


def fenix(e, j):
    oro, nar, roj = ('#ffd070', '#ff7a2a', '#c93a1e') if j else ('#ffc25e', '#ff7a34', '#c4283c')
    pico = '#4a3038'
    e.b.k, e.b.caras = 0.06, 3400
    f = 'pluma'
    e.tubo(['torso'] * 3, [(0, 1.3, -0.4, 0.12), (0, 1.33, -0.12, 0.21), (0, 1.42, 0.14, 0.22), (0, 1.58, 0.28, 0.14)], nar, f)
    e.bola('torso', (0, 1.32, 0.12), (0.16, 0.17, 0.17), oro, f, hacia=(0, -1, -0.5))
    e.tubo(['torso', 'head'], [(0, 1.56, 0.28, 0.14), (0, 1.72, 0.38, 0.1), (0, 1.8, 0.46, 0.1)], nar, f)
    e.bola('head', (0, 1.81, 0.48), (0.1, 0.1, 0.115), oro, f, hacia=(0, 0.3, -1))
    e.bola('head', (0.055, 1.855, 0.53), (0.045, 0.02, 0.055), roj, f, par=True, k=0.02, giro_=(0.2, 0.2, -0.3))
    e.bola('head', (0.075, 1.82, 0.555), (0.028, 0.02, 0.03), '#1a0a10', 'liso', menos=True, par=True, k=0.015)
    e.cuerno('head', [(0, 1.8, 0.55), (0, 1.82, 0.68), (0, 1.77, 0.78), (0, 1.68, 0.79)], 0.055, pico, '#8a6a5a', 8, 8, 0.8)
    e.cuerno('jaw', [(0, 1.755, 0.55), (0, 1.74, 0.64), (0, 1.72, 0.71)], 0.034, pico, None, 6, 4, 0.8)
    e.ojo('head', (0.08, 1.82, 0.552), 0.028, '#ffe98a', (0.82, 0.1, 0.55), inclina=0.3, brillo=1.1)
    pl = lambda t: math.sin(math.pi * min(1, 0.12 + 0.88 * t) ** 0.8) ** 0.75
    for i, (x, L) in enumerate(((0, 0.56), (0.035, 0.48), (0.07, 0.38), (0.1, 0.28))):
        e.cuerno('head', [(x, 1.88, 0.45), (x * 2.2, 1.9 + L * 0.55, 0.36), (x * 3.4, 1.86 + L * 0.85, 0.42 - L)], 0.032, roj, '#ffe98a', 5, 7, 0.3, pl, estilo='barba', par=x > 0, luz=0.35)
    for n, z in (('legL', -0.1),):
        e.tubo(n, [(0.09, 1.2, z, 0.085), (0.095, 1.04, z - 0.03, 0.036), (0.095, 0.85, z + 0.02, 0.02)], nar, f, par=True, k=0.03)
        for a in (-0.5, 0, 0.5, 3.1):
            q = A([math.sin(a), 0, math.cos(a)])
            p = A([0.095, 0.84, z + 0.02])
            e.cuerno(n, [p, p + q * 0.07 + A([0, 0.0, 0]), p + q * 0.12 - A([0, 0.07, 0])], 0.018, pico, '#d6c0a0', 5, 4, par=True)
    # Wings: an arm of feathers and three rows over it.
    r = e.en('wingL')
    W = lambda x, y, z: A([r[0] + x, r[1] + y, r[2] + z])
    arco = [W(-0.04, -0.03, 0), W(0.42, 0.24, 0.04), W(0.95, 0.2, 0.02), W(1.35, 0.34, -0.1)]
    e.cuerno('wingL', arco, 0.095, nar, oro, 8, 10, 0.75, lambda t: (1 - t) ** 0.45, estilo='barba', par=True)
    from taller import curva
    C, T, _ = curva([tuple(p) for p in arco], 40)
    for row, (n, L0, L1, w, cc, tip, up) in enumerate(((11, 0.5, 1.0, 0.075, roj, '#ffb03a', 0.0), (10, 0.36, 0.6, 0.07, nar, '#ffe07a', 0.03), (9, 0.2, 0.3, 0.062, oro, '#fff2b8', 0.055))):
        for i in range(n):
            t = (i + 0.4) / n
            p = C[int(t * 40)] + A([0, up, 0.01 * row])
            L = L0 + (L1 - L0) * t
            a = 0.1 + 1.0 * t ** 1.6
            d = A([math.sin(a), -0.16 + 0.22 * t, -math.cos(a)])
            e.cuerno('wingL', [p + A([0, 0, 0.03]), p + d * L * 0.5 + A([0, 0.03, 0]), p + d * L], w, cc, tip, 4, 5, 0.16, pl, estilo='barba', par=True, luz=0.12, arriba=(0, 1, 0))
    # Tail: long plumes that end in an eye of fire.
    for i in range(7):
        x = (i - 3) / 3
        L = 1.35 - abs(x) * 0.3
        P = [A([x * 0.05, 1.29, -0.4]), A([x * 0.26, 1.2 - 0.05 * abs(x), -0.4 - L * 0.5]), A([x * 0.55, 1.12 - 0.12 * (i % 2), -0.4 - L])]
        e.cuerno('tail', P, 0.05, roj if i % 2 else nar, '#ffd257', 5, 9, 0.25, lambda t: 0.45 + 0.5 * math.sin(math.pi * t), estilo='barba', ondea=0.35, luz=0.12)
        q = P[-1]
        e.cuerno('tail', [q + A([0, 0, 0.1]), q - A([0, 0, 0.05]), q - A([0, 0, 0.26])], 0.085, '#ffd257', '#ffffff', 7, 6, 0.3, pl, estilo='barba', luz=0.7, ondea=0.35)
    e.mechones(lambda P, N: suave(0.42, 0.34, P[:, 2]), 86, 0.15, 0.04, lambda p, r: tono([nar, oro, roj][r.integers(3)] if p[1] > 1.3 else oro, 0.9 + 0.2 * r.random()), alza=0.18, semilla=3, estilo='barba')

    def fuego(b, C, l, P, N, W):
        v = nubes(P * [1, 0.6, 1], 9)
        k = suave(0.55, 0.75, v) * suave(0.1, -0.35, P[:, 2]) * 0.6
        return C + (hexa('#ffe07a') - C) * (k * 0.6)[:, None], np.maximum(l, k * 0.7 + 0.08)
    e.retoque = fuego


# ---------- on two legs ----------
def cuerpo(e, piel, g=1.0, f='piel', vie=None, osc=None, mano='puño', pie=True, cabeza=None, abd=1.0, paso=0.011):
    """A body with its muscles. `g` is how broad it is."""
    vie, osc = vie or tono(piel, 1.12), osc or tono(piel, 0.72)
    b = e.b
    b.k, b.caras, b.paso = 0.035, 4000, paso
    sx = e.en('armL')[0]
    lx = e.en('thighL')[0]
    w = sx / 0.224
    T = 'torso'
    ab = (0, -1, 0)
    e.bola(T, (0, 1.1, 0), (0.12 * w * abd, 0.13, 0.088 * w * abd), piel, f, hacia=ab, k=0.05)
    e.bola(T, (0, 1.3, -0.012), (0.165 * w, 0.17, 0.115 * w), piel, f, hacia=ab, k=0.05)
    e.bola(T, (0.076 * w, 1.375, 0.076 * w), (0.085 * w, 0.062, 0.045 * w), vie, f, par=True, hacia=(1, 0.2, 0), k=0.022, giro_=(0, 0, 0.12))
    e.bola(T, (0.115 * w, 1.24, -0.03 * w), (0.06 * w, 0.14, 0.075 * w), osc, f, par=True, hacia=ab)
    for i, y in enumerate((1.265, 1.195, 1.125, 1.06)):
        e.bola(T, (0.032 * w, y, (0.098 - 0.004 * i) * w * (abd + 1) / 2), (0.032 * w, 0.034, 0.018 * w), vie, f, par=True, hacia=ab, k=0.012)
    e.tubo(T, [(0.05 * w, 1.55, -0.03, 0.05 * w), (0.13 * w, 1.5, -0.035, 0.052 * w), (sx, 1.47, -0.02, 0.05 * g)], piel, f, par=True, k=0.04)
    e.tubo([T, 'head'], [(0, 1.5, -0.012, 0.062 * w), (0, 1.6, 0.0, 0.056 * w), (0, 1.68, 0.01, 0.06 * w)], piel, f, k=0.03)
    # Arms.
    e.bola('armL', (sx + 0.012, 1.45, 0), (0.068 * g, 0.082 * g, 0.072 * g), vie, f, par=True, hacia=ab)
    e.tubo('armL', [(sx, 1.42, 0, 0.056 * g), (sx + 0.008, 1.3, 0.0, 0.054 * g), (sx + 0.012, 1.18, 0, 0.041 * g)], piel, f, par=True)
    e.bola('armL', (sx + 0.006, 1.315, 0.022 * g), (0.038 * g, 0.075, 0.036 * g), vie, f, par=True, hacia=ab, k=0.02)
    e.bola('armL', (sx + 0.018, 1.32, -0.026 * g), (0.036 * g, 0.085, 0.034 * g), osc, f, par=True, hacia=ab, k=0.02)
    e.tubo('foreL', [(sx + 0.012, 1.18, 0, 0.041 * g), (sx + 0.014, 1.1, 0.004, 0.048 * g), (sx + 0.013, 0.94, 0.012, 0.031 * g)], piel, f, par=True)
    e.bola('foreL', (sx + 0.032, 1.11, 0.006), (0.028 * g, 0.075, 0.034 * g), osc, f, par=True, hacia=ab, k=0.02)
    hx = sx + 0.012
    if mano == 'puño':
        e.bola('handL', (hx, 0.89, 0.014), (0.036 * g, 0.044 * g, 0.042 * g), piel, f, par=True, k=0.02)
        for i in range(4):
            y = 0.922 - i * 0.022 * g
            e.tubo('handL', [(hx + 0.02 * g, y, 0.044 * g, 0.013 * g), (hx - 0.012 * g, y, 0.056 * g, 0.013 * g), (hx - 0.032 * g, y, 0.034 * g, 0.012 * g)], piel, f, par=True, k=0.008)
    else:
        e.bola('handL', (hx, 0.87, 0.014), (0.028 * g, 0.048 * g, 0.04 * g), piel, f, par=True, k=0.02)
        for i in range(4):
            z = 0.014 + (i - 1.5) * 0.021 * g
            e.tubo('handL', [(hx, 0.84, z, 0.013 * g), (hx + 0.004, 0.795, z * 1.25, 0.012 * g), (hx - 0.012 * g, 0.75, z * 1.35, 0.009 * g)], piel, f, par=True, k=0.008)
        e.tubo('handL', [(hx - 0.01, 0.88, 0.04 * g, 0.014 * g), (hx - 0.02 * g, 0.84, 0.065 * g, 0.011 * g)], piel, f, par=True, k=0.01)
    # Legs: another skin, so that hands and thighs never melt.
    e.bloque(paso, 2000, 0.045)
    e.bola('hips', (0, 0.97, -0.005), (0.145 * w, 0.1, 0.105 * w), piel, f, hacia=ab, k=0.05)
    e.bola('hips', (0.06 * w, 0.93, -0.07 * w), (0.075 * w, 0.085, 0.06 * w), piel, f, par=True, hacia=ab)
    e.tubo('thighL', [(lx, 0.92, 0, 0.09 * g), (lx + 0.006, 0.72, 0.006, 0.076 * g), (lx + 0.006, 0.5, 0, 0.052 * g)], piel, f, par=True, k=0.04)
    e.bola('thighL', (lx + 0.02 * g, 0.72, 0.03 * g), (0.05 * g, 0.15, 0.045 * g), vie, f, par=True, hacia=ab, k=0.025)
    e.bola('shinL', (lx + 0.006, 0.485, 0.03 * g), (0.036 * g, 0.042, 0.03 * g), vie, f, par=True, k=0.02)
    e.tubo('shinL', [(lx + 0.006, 0.48, 0, 0.052 * g), (lx + 0.006, 0.34, -0.012, 0.052 * g), (lx + 0.006, 0.1, 0, 0.034 * g)], piel, f, par=True)
    e.bola('shinL', (lx + 0.014, 0.35, -0.032 * g), (0.04 * g, 0.1, 0.034 * g), osc, f, par=True, hacia=ab, k=0.02)
    if pie:
        e.tubo('footL', [(lx + 0.006, 0.07, -0.02, 0.042 * g), (lx + 0.01, 0.045, 0.06, 0.04 * g), (lx + 0.013, 0.032, 0.14, 0.03 * g)], piel, f, par=True, k=0.03)
    e.sobre(0)
    return sx, lx, w


def pies(e, lx, g, c, f, n=3, uña='#1c161c', punta=MARFIL):
    e.sobre(1)
    for i in range(n):
        x = lx + 0.012 + (i - (n - 1) / 2) * 0.038 * g
        e.bola('footL', (x, 0.03, 0.15), (0.02 * g, 0.028, 0.035), c, f, par=True, k=0.01, hacia=(0, 0, 1))
        garra(e, 'footL', (x, 0.035, 0.175), (0, 0.05, 1), 0.012 * g, uña, punta, 0.055 * g, cae=0.45)
    e.sobre(0)


def zarpas(e, sx, g, uña='#1c161c', punta=MARFIL, h='handL', largo=0.07, solo=None):
    hx = sx + 0.012
    for i in range(4):
        z = (0.014 + (i - 1.5) * 0.021 * g) * 1.35
        e.cuerno(h, [(hx - 0.01 * g, 0.756, z), (hx - 0.016 * g, 0.756 - largo * 0.5, z), (hx - 0.036 * g, 0.756 - largo, z)], 0.0095 * g, uña, punta, 5, 3, par=True, tinta=0)


def hombro(e, sx, g, c, borde, capas=3, r=0.105, punta=0.0, y=1.485, estilo='metal', luz=None, sube=0.0, h='armL'):
    """Shoulder guard in layers, each one under the one above."""
    for i in range(capas):
        q = i / max(1, capas)
        R = r * g * (1.08 - 0.14 * i)

        def f(u, v, i=i, R=R):
            a = (u - 0.5) * 2.9
            t = 0.12 + v * (1.05 + 0.1 * i)
            up = punta * max(0.0, 1 - abs(u - 0.5) * 5) * v if i == 0 else 0
            return (sx - 0.012 + math.cos(a) * math.sin(t) * R * 1.12 + up, y - 0.055 * i * g + math.cos(t) * R * 0.92 + up * 1.4 + sube * math.cos(a) * v, math.sin(a) * math.sin(t) * R * 1.05)
        e.placa(h, f, c, 12, 6, 0.012, metal=0.9, par=True, pinta=ribete(borde, 0.1), estilo=estilo)


def cinto(e, w, c, hebilla, y=0.985, alto=0.05, abd=1.0):
    e.manga('hips', (0, y + alto / 2, 0), (0, y - alto / 2, 0), c, (-3.14, 3.14), 0.25 * w, sobre=0.014, cols=24, filas=2, estilo='tela', metal=0.1)
    e.cuerno('hips', [(0, y + 0.045, 0.125 * w), (0, y, 0.15 * w), (0, y - 0.045, 0.125 * w)], 0.05, hebilla, None, 8, 6, 0.35, lambda t: math.sin(math.pi * min(1, max(0, t))) ** 0.5, estilo='metal', metal=1)


def falda(e, w, c, n=4, largo=0.42, y=0.97, borde=None, ang=0.62, par=True, ancho=0.16, sube=0.0):
    """Strips of cloth that hang from the belt."""
    for i in range(n):
        a = (i + 0.0) * ang
        L = largo * (1 - 0.06 * (i % 2) - sube * i)

        def f(u, v, a=a, L=L):
            q = a + (u - 0.5) * ancho / 0.13 * (1 - 0.35 * v)
            r = (0.135 + 0.06 * v) * w + 0.022 + 0.006 * math.sin(u * 14)
            return (math.sin(q) * r * 1.12, y - v * L * (1 - 0.12 * abs(u - 0.5) * 2), math.cos(q) * r * 0.92)
        e.lamina('hips', f, c, 5, 7, par=par and i > 0, ondea=0.3, pinta=ribete(borde, 0.06) if borde else None)


def capa(e, w, c, forro, borde=None, largo=1.18, rasgada=True):
    c0, c1 = hexa(c), hexa(forro)

    def f(u, v):
        a = (u - 0.5) * 2
        x = a * (0.2 + 0.2 * v) * w
        fold = 0.028 * math.sin(u * 22) * (0.25 + v)
        cut = 0.1 * abs(math.sin(u * 19)) * v ** 6 if rasgada else 0
        return (x, 1.53 - v * largo * (1 - cut) + 0.02 * (1 - v) * abs(a), -0.13 * w - 0.05 * v - 0.17 * v * v + 0.09 * abs(a) ** 2.4 * (1 - 0.5 * v) + fold)

    def pinta(C, uv, P):
        u, v = uv[:, 0], uv[:, 1]
        C = c0 + (c1 - c0) * suave(0.5, 1.05, v)[:, None]
        C = sombra(C, 0.55 * suave(0.2, -0.9, np.sin(u * 22)) * suave(0.05, 0.4, v))
        if borde:
            k = suave(0.05, 0.04, np.minimum(np.minimum(u, 1 - u) * 1.4, 1 - v))
            C = C + (hexa(borde) - C) * k[:, None]
        return C
    e.lamina('torso', f, c, 26, 14, pinta=pinta, ondea=0.45)


def hoja(e, h, base, largo, ancho, c, filo, guarda, luz=None, curva_=0.0, dientes_=0, grueso=0.18, empuñadura=0.16, dir_=1):
    """Blade that goes up from the hand, with its guard and its grip."""
    x, y, z = base
    Y = lambda t: y + dir_ * t
    e.cuerno(h, [(x, Y(-empuñadura), z), (x, Y(0), z), (x, Y(0.07), z)], 0.017, '#2a1c1c', None, 6, 4, estilo='venda', forma=lambda t: 1)
    e.cuerno(h, [(x, Y(-empuñadura - 0.05), z), (x, Y(-empuñadura - 0.02), z), (x, Y(-empuñadura + 0.01), z)], 0.028, guarda, None, 6, 4, estilo='metal', metal=1, forma=lambda t: math.sin(math.pi * min(1, max(0, t))) ** 0.6)
    e.cuerno(h, [(x, Y(0.06), z), (x, Y(0.08), z + 0.09), (x, Y(0.13), z + 0.17)], 0.03, guarda, None, 6, 5, 0.6, estilo='metal', metal=1)
    e.cuerno(h, [(x, Y(0.06), z), (x, Y(0.08), z - 0.09), (x, Y(0.13), z - 0.17)], 0.03, guarda, None, 6, 5, 0.6, estilo='metal', metal=1)
    c0, c1 = hexa(c), hexa(filo)

    def pinta(C, uv, P):
        a = uv[:, 0] * 2 * np.pi
        k = np.abs(np.cos(a))
        C = c0 + (c1 - c0) * suave(0.72, 0.9, k)[:, None]
        C = sombra(C, 0.5 * suave(0.12, 0.0, np.abs(k - 0.7)))
        if luz:
            g = suave(0.3, 0.12, k) * suave(0.9, 0.75, uv[:, 1])
            C = C + (hexa(luz) - C) * g[:, None]
            return np.concatenate([np.clip(C, 0, 1), g[:, None]], 1)
        return C
    q = largo
    e.cuerno(h, [(x, Y(0.07), z), (x, Y(0.07 + q * 0.5), z + curva_ * 0.25), (x, Y(0.07 + q), z + curva_)], ancho, c, None, 8, 10, grueso, lambda t: (0.85 + 0.25 * math.sin(t * 5.5)) * min(1, (1.0 - t) * 4.5) ** 0.8, estilo='metal', metal=1, arriba=(1, 0, 0), pinta=pinta)


def goblin(e, j):
    piel = '#4f8a3c' if j else '#79a850'
    ojo = '#ff5a2e' if j else '#ffe14a'
    cue, met, tela = ('#4a2c3c', '#c98a4a', '#8a2f4a') if j else ('#5a4032', '#8a8f9a', '#7a5a3a')
    sx, lx, w = cuerpo(e, piel, 0.92, abd=1.08, mano='zarpa')
    f = 'piel'
    # Big head, pointed chin, long nose and huge ears.
    e.bola('head', (0, 1.77, 0.0), (0.13, 0.12, 0.13), piel, f)
    e.bola('head', (0, 1.68, 0.045), (0.085, 0.07, 0.08), piel, f)
    e.bola('head', (0.075, 1.71, 0.065), (0.04, 0.04, 0.04), tono(piel, 1.15), f, par=True, k=0.03)
    e.bola('head', (0, 1.625, 0.085), (0.035, 0.03, 0.03), piel, f)
    e.bola('head', (0.055, 1.795, 0.112), (0.055, 0.02, 0.03), tono(piel, 0.8), f, par=True, k=0.02, giro_=(0, 0, 0.32))
    e.tubo('head', [(0, 1.77, 0.12, 0.02), (0, 1.735, 0.17, 0.024), (0, 1.69, 0.225, 0.02), (0, 1.66, 0.225, 0.012)], tono(piel, 1.1, 1, -0.02), f, k=0.02)
    e.bola('head', (0.054, 1.757, 0.13), (0.036, 0.026, 0.025), tono(piel, 0.5), 'liso', menos=True, par=True, k=0.015)
    e.bola('head', (0, 1.663, 0.13), (0.06, 0.012, 0.035), '#2a0c14', 'liso', menos=True, k=0.012)
    oreja(e, 'head', (0.115, 1.76, -0.01), (0.37, 1.87, -0.09), 0.062, piel, tono(piel, 1.1, 0.8, -0.1), f)
    e.ojo('head', (0.055, 1.757, 0.121), 0.033, ojo, (0.35, 0, 1), inclina=0.3, brillo=0.9, aplasta=0.5)
    dientes(e, 'head', lambda t: (0.045 - 0.03 * t, 1.655, 0.125 + 0.012 * t), 3, 0.022, 0.007, abajo=1)
    zarpas(e, sx, 0.92)
    pies(e, lx, 0.92, piel, f)
    # Leather that belonged to somebody else.
    e.manga('torso', (0, 1.4, 0), (0, 1.03, 0), cue, (-3.14, 3.14), 0.19 * w, sobre=0.012, cols=30, filas=9, estilo='tela', metal=0.05, borde=tono(cue, 1.6), ancho=0.05)
    cinto(e, w, tono(cue, 0.6), met)
    falda(e, w, tela, 4, 0.3, borde=tono(tela, 0.6), sube=0.05)
    e.manga('foreL', (sx + 0.012, 1.13, 0), (sx + 0.012, 0.96, 0.01), cue, (-3.14, 3.14), 0.1, sobre=0.01, cols=12, filas=4, estilo='venda', metal=0, par=True)
    e.manga('shinL', (lx, 0.42, 0), (lx, 0.12, 0), cue, (-3.14, 3.14), 0.12, sobre=0.01, cols=14, filas=5, estilo='venda', metal=0, par=True)
    # One shoulder only: it did not find the other.
    for i in range(2 if not j else 3):
        R = 0.1 - 0.012 * i
        s = -1

        def g(u, v, i=i, R=R):
            a, t = (u - 0.5) * 2.8, 0.15 + v * 1.15
            return (s * (sx - 0.01 + math.cos(a) * math.sin(t) * R * 1.1), 1.48 - 0.05 * i + math.cos(t) * R, math.sin(a) * math.sin(t) * R)
        e.placa('armR', g, met, 10, 5, 0.01, metal=0.9, pinta=ribete(tono(met, 1.4), 0.1))
        if j:
            e.placa('armL', lambda u, v, i=i, R=R: (lambda p: (-p[0], p[1], p[2]))(g(u, v, i, R)), met, 10, 5, 0.01, metal=0.9, pinta=ribete(tono(met, 1.4), 0.1))
    e.cuerno('armR', [(-sx - 0.03, 1.55, 0), (-sx - 0.09, 1.61, 0), (-sx - 0.12, 1.7, -0.01)], 0.022, MARFIL, None, 6, 4)
    for i in range(5):
        x = (i - 2) * 0.05
        e.cuerno('torso', [(x, 1.475 - abs(x) * 0.35, 0.1), (x * 1.05, 1.45 - abs(x) * 0.35, 0.125), (x * 1.1, 1.41 - abs(x) * 0.35, 0.128)], 0.012, MARFIL, None, 5, 3)
    if j:
        for i in range(5):
            x = (i - 2) * 0.05
            e.cuerno('head', [(x, 1.86, 0.03), (x * 1.3, 1.95, 0.03), (x * 1.5, 2.04 - abs(x) * 0.8, 0.02)], 0.02, '#ffce5a', None, 5, 4, estilo='metal', metal=1)
        e.manga('head', (0, 1.88, 0), (0, 1.83, 0), '#ffce5a', (-3.14, 3.14), 0.2, sobre=0.008, cols=20, filas=2, metal=1)
        capa(e, w * 0.9, tela, tono(tela, 0.5), '#c98a4a', 1.0)
    else:
        e.mechones(lambda P, N: suave(1.84, 1.87, P[:, 1]) * suave(0.05, 0.0, np.abs(P[:, 0])), 9, 0.13, 0.018, '#3a2a1e', alza=0.7, semilla=3)
    for s in (1, -1):
        h = 'handL' if s > 0 else 'handR'
        hoja(e, h, (s * (sx + 0.012), 0.89, 0.02), 0.34 if not j else 0.44, 0.032, '#5a6070', '#d6dde8', met, luz='#8dff3f' if j else None, curva_=0.09)


def orco(e, j):
    piel = '#7a4a46' if j else '#6a8a5a'
    ojo = '#ff3b2e' if j else '#ff9a3d'
    met, oro, tela = ('#3a3444', '#c98a4a', '#7a1f26') if j else ('#767d8c', '#b08a5a', '#6a4630')
    g = 1.36
    sx, lx, w = cuerpo(e, piel, g, abd=1.05)
    f = 'piel'
    e.bola('head', (0, 1.77, 0.0), (0.115, 0.125, 0.125), piel, f)
    e.bola('head', (0, 1.675, 0.045), (0.112, 0.065, 0.09), piel, f)
    e.bola('head', (0.08, 1.735, 0.055), (0.04, 0.045, 0.045), tono(piel, 1.12), f, par=True, k=0.03)
    e.bola('head', (0, 1.81, 0.11), (0.1, 0.022, 0.032), tono(piel, 0.78), f, k=0.02)
    e.bola('head', (0, 1.745, 0.135), (0.038, 0.032, 0.03), tono(piel, 1.1), f, k=0.02)
    e.bola('head', (0, 1.64, 0.105), (0.075, 0.032, 0.035), tono(piel, 1.1), f, k=0.025)
    e.bola('head', (0.048, 1.78, 0.13), (0.034, 0.018, 0.024), tono(piel, 0.5), 'liso', menos=True, par=True, k=0.014, giro_=(0, 0, 0.2))
    e.bola('head', (0, 1.68, 0.145), (0.062, 0.01, 0.03), '#240a10', 'liso', menos=True, k=0.012)
    oreja(e, 'head', (0.105, 1.745, 0), (0.23, 1.82, -0.05), 0.04, piel, tono(piel, 1.05, 0.8, -0.08), f)
    e.ojo('head', (0.049, 1.78, 0.12), 0.029, ojo, (0.3, 0, 1), inclina=0.28, aplasta=0.42)
    e.cuerno('head', [(0.047, 1.665, 0.135), (0.062, 1.715, 0.155), (0.06, 1.775, 0.145)], 0.016, MARFIL, None, 6, 5, par=True)
    cab = '#a3231c' if j else '#1f1a24'
    for i in range(7):
        t = i / 6
        e.cuerno('head', [(0, 1.88 - 0.1 * t * t, 0.06 - 0.17 * t), (0, 2.03 - 0.13 * t, 0.0 - 0.24 * t), (((i % 2) - 0.5) * 0.05, 1.98 - 0.42 * t, -0.13 - 0.2 * t)], 0.036, cab, tono(cab, 1.6), 5, 6, 0.6, lambda t: (0.7 + 0.8 * t) * (1 - t) ** 0.7, estilo='pelo')
    pies(e, lx, g, piel, f)
    # Armour of iron and fur.
    hombro(e, sx, g, met, oro, 3, 0.1, 0.03)
    for s in ((1,) if not j else (1,)):
        for k in range(3 if j else 2):
            a = -0.5 + k * 0.5 if j else -0.35 + k * 0.7
            p = A([sx + 0.07 * g, 1.53, math.sin(a) * 0.09])
            e.cuerno('armL', [p, p + A([0.06, 0.07, 0]), p + A([0.085, 0.18, 0])], 0.024, MARFIL, None, 6, 5, par=True)
    piel_ = '#4a382e' if not j else '#2a1c22'
    e.mechones(lambda P, N: suave(1.43, 1.47, P[:, 1]) * suave(1.57, 1.54, P[:, 1]) * suave(sx * 0.95, sx * 0.8, np.abs(P[:, 0])), 64, 0.17, 0.04, lambda p, r: tono(piel_, 0.8 + 0.7 * r.random()), alza=0.22, semilla=5, caida=0.7)
    if j:
        e.pegado('torso', lambda u, v: ((u - 0.5) * 0.44, 1.46 - 0.24 * v - 0.03 * abs(u - 0.5), 0.35), met, 0.022, 16, 9, borde=oro, ancho=0.08)
        capa(e, w, tela, '#2a0c14', oro)
    else:
        for s in (1, -1):
            e.pegado('torso', lambda u, v, s=s: (s * (-0.2 + 0.4 * v) + (u - 0.5) * 0.06, 1.47 - 0.42 * v, 0.35), '#4b3323', 0.012 if s > 0 else 0.02, 3, 14, estilo='tela', metal=0.05)
        e.cuerno('torso', [(0, 1.31, 0.13), (0, 1.27, 0.17), (0, 1.23, 0.13)], 0.045, oro, None, 8, 5, 0.4, lambda t: math.sin(math.pi * min(1, max(0, t))) ** 0.5, estilo='metal', metal=1)
    cinto(e, w, '#3a2a22', oro, alto=0.07)
    falda(e, w, tela, 4, 0.42, borde=oro if j else tono(tela, 0.6), sube=0.04)
    e.manga('foreL', (sx + 0.012, 1.14, 0), (sx + 0.012, 0.955, 0.01), met, (-3.14, 3.14), 0.12, sobre=0.013, cols=14, filas=5, par=True, borde=oro, ancho=0.12)
    e.manga('shinL', (lx, 0.46, 0), (lx, 0.1, 0.0), met, (-2.2, 2.2), 0.14, sobre=0.014, cols=12, filas=7, par=True, borde=oro, ancho=0.09, alto=lambda u: (-0.22 * max(0, 1 - abs(u - 0.5) * 4), 1))
    # Axe of two hands.
    x, y, z = -(sx + 0.012), 0.9, 0.014
    e.cuerno('handR', [(x, y - 0.36, z), (x, y + 0.2, z), (x, y + 0.9, z)], 0.02, '#4b3323', None, 7, 6, estilo='corteza', forma=lambda t: 1)
    e.cuerno('handR', [(x, y + 0.84, z), (x, y + 0.95, z), (x, y + 1.08, z)], 0.032, met, None, 6, 4, estilo='metal', metal=1)
    for s in ((1, -1) if j else (1,)):
        def filo(u, v, s=s):
            a = (v - 0.5) * (1.9 + 0.6 * u)
            r = 0.05 + u * 0.27
            return (x, y + 0.7 + math.sin(a) * r * 1.0, z + s * (math.cos(a) * r * 1.0))

        def pinta(C, uv, P):
            u = uv[:, 0]
            C = C + (hexa('#e3e9f4') - C) * suave(0.78, 0.86, u)[:, None]
            C = sombra(C, 0.6 * suave(0.05, 0.0, np.abs(u - 0.77)))
            k = suave(0.1, 0.05, np.abs(np.abs(uv[:, 1] - 0.5) - 0.2 * u)) * suave(0.7, 0.6, u)
            if j:
                C = C + (hexa(ojo) - C) * k[:, None]
                return np.concatenate([C, k[:, None]], 1)
            return sombra(C, 0.5 * k)
        e.placa('handR', filo, tono(met, 1.15), 8, 12, 0.022, metal=1, pinta=pinta)
        e.cuerno('handR', [(x, y + 0.7, z), (x, y + 0.7, z + s * 0.04), (x, y + 0.7, z + s * 0.1)], 0.075, met, None, 8, 4, 0.4, lambda t: 1 - 0.3 * t, estilo='metal', metal=1, arriba=(1, 0, 0))
    if not j:
        e.cuerno('handR', [(x, y + 0.7, z), (x, y + 0.72, z - 0.1), (x, y + 0.66, z - 0.22)], 0.04, met, None, 6, 5, estilo='metal', metal=1)


def armadura(e, sx, lx, w, met, borde, luz, g=1.0, hombros=3):
    """Full suit of plate: chest, belly in bands, arms, thighs, shins and feet."""
    hombro(e, sx, g * 1.08, met, borde, hombros, 0.105, 0.04)
    e.pegado('torso', lambda u, v: ((u - 0.5) * 0.42 * w * (1 - 0.16 * v), 1.5 - 0.25 * v + 0.035 * (abs(u - 0.5) * 2) ** 2 - 0.05 * v * (1 - abs(u - 0.5) * 2), 0.4), met, 0.018, 20, 10, borde=borde, ancho=0.07, comba=lambda u, v: 0.03 * max(0, 1 - abs(u - 0.5) * 7) * v)
    e.pegado('torso', lambda u, v: ((u - 0.5) * 0.42 * w, 1.5 - 0.3 * v, -0.4), met, 0.016, 14, 7, borde=borde, ancho=0.07)
    for i in range(3):
        y = 1.235 - i * 0.07
        e.manga('torso', (0, y, 0), (0, y - 0.085, 0), tono(met, 0.8), (-2.3, 2.3), 0.26 * w, sobre=0.013 - 0.002 * i, cols=18, filas=3, borde=borde, ancho=0.16)
    e.manga('armL', (sx + 0.005, 1.37, 0), (sx + 0.012, 1.215, 0), tono(met, 0.85), (-3.0, 3.0), 0.12, sobre=0.012, cols=12, filas=4, par=True, borde=borde, ancho=0.12)
    e.manga('foreL', (sx + 0.012, 1.17, 0), (sx + 0.012, 0.945, 0.01), met, (-3.0, 3.0), 0.12, sobre=0.014, cols=12, filas=6, par=True, borde=borde, ancho=0.1, comba=lambda u, v: 0.022 * (1 - v) ** 3)
    e.cuerno('foreL', [(sx + 0.04 * g, 1.16, -0.02), (sx + 0.08 * g, 1.19, -0.06), (sx + 0.09 * g, 1.27, -0.1)], 0.022, borde, None, 6, 5, estilo='metal', metal=1, par=True)
    e.manga('thighL', (lx + 0.01, 0.86, 0), (lx + 0.006, 0.56, 0), tono(met, 0.9), (-1.7, 2.1), 0.16, sobre=0.014, cols=12, filas=7, par=True, borde=borde, ancho=0.08)
    e.manga('shinL', (lx + 0.006, 0.47, 0), (lx + 0.006, 0.1, 0.0), met, (-2.6, 2.6), 0.14, sobre=0.014, cols=14, filas=8, par=True, borde=borde, ancho=0.08, alto=lambda u: (-0.2 * max(0, 1 - abs(u - 0.5) * 3.4), 1), comba=lambda u, v: 0.018 * max(0, 1 - abs(u - 0.5) * 6))
    e.cuerno('shinL', [(lx + 0.006, 0.46, 0.055 * g), (lx + 0.006, 0.52, 0.085 * g), (lx + 0.006, 0.6, 0.075 * g)], 0.03, borde, None, 6, 4, estilo='metal', metal=1, par=True)
    e.manga('footL', (lx + 0.008, 0.06, -0.06), (lx + 0.014, 0.035, 0.18), met, (-2.2, 2.2), 0.1, frente=(0, 1, 0), sobre=0.012, cols=10, filas=8, par=True, borde=borde, ancho=0.08)
    e.cuerno('torso', [(0, 1.42, 0.12 * w), (0, 1.36, 0.165 * w), (0, 1.3, 0.13 * w)], 0.036, luz, '#ffffff', 6, 5, 0.6, lambda t: math.sin(math.pi * min(1, max(0, t))) ** 0.7, estilo='liso', luz=0.9)
    for i in range(3):
        a = 0.25 + i * 0.5
        e.manga('hips', (math.sin(a) * 0.02, 0.99, 0), (math.sin(a) * 0.05, 0.99 - 0.24 + 0.03 * i, 0), met, (a - 0.27, a + 0.27), 0.3, sobre=0.03, cols=5, filas=6, par=True, borde=borde, ancho=0.12, comba=lambda u, v: 0.03 * v)


def yelmo(e, met, borde, luz, j):
    e.bloque(0.007, 1500, 0.02)
    f = 'metal'
    e.bola('head', (0, 1.765, -0.005), (0.115, 0.135, 0.135), met, f, metal=0.9)
    e.bola('head', (0, 1.69, 0.03), (0.095, 0.08, 0.105), met, f, metal=0.9)
    e.tubo('head', [(0, 1.89, 0.06, 0.016), (0, 1.77, 0.15, 0.014), (0, 1.64, 0.145, 0.014)], borde, f, k=0.015, metal=1)
    e.bola('head', (0.056, 1.765, 0.13), (0.055, 0.013, 0.05), '#07060c', 'liso', menos=True, par=True, k=0.008, giro_=(0, 0, 0.22))
    for i in range(3):
        e.bola('head', (0.045, 1.69 - i * 0.022, 0.135), (0.022, 0.005, 0.03), '#07060c', 'liso', menos=True, par=True, k=0.005, giro_=(0, 0, 0.3))
    e.bola('head', (0, 1.77, 0.03), (0.09, 0.06, 0.09), '#07060c', 'liso', k=0.004)
    e.cuerno('head', [(0.012, 1.752, 0.128), (0.05, 1.762, 0.124), (0.095, 1.788, 0.09)], 0.011, luz, '#ffffff', 5, 5, 0.6, estilo='liso', luz=1.0, par=True, tinta=0)
    e.manga('head', (0, 1.825, 0), (0, 1.8, 0), borde, (-2.7, 2.7), 0.25, bloque=len(e.bloques) - 1, sobre=0.006, cols=20, filas=2, metal=1, grueso=0.006)
    if j:
        # A crown that is part of the helm.
        for x, L, z in ((0.0, 0.2, 0.09), (0.05, 0.25, 0.07), (0.09, 0.32, 0.03), (0.11, 0.22, -0.04)):
            e.cuerno('head', [(x, 1.86, z), (x * 1.5, 1.86 + L * 0.5, z - 0.02), (x * 1.7, 1.86 + L, z - 0.07)], 0.022, met, borde, 6, 6, 0.6, estilo='metal', metal=1, par=x > 0)
        e.cuerno('head', [(0.1, 1.82, -0.02), (0.22, 1.9, -0.06), (0.26, 2.08, -0.04), (0.18, 2.24, 0.0)], 0.038, met, luz, 7, 10, estilo='metal', metal=1, par=True)
    else:
        for i in range(8):
            t = i / 7
            e.cuerno('head', [(0, 1.89 - 0.05 * t, 0.04 - 0.12 * t), (0, 2.02 - 0.05 * t, -0.08 - 0.14 * t), (((i % 2) - 0.5) * 0.05, 1.84 - 0.24 * t, -0.27 - 0.06 * t)], 0.036, luz, tono(luz, 0.55), 5, 7, 0.55, lambda t: (0.7 + 0.8 * t) * (1 - t) ** 0.7, estilo='pelo', ondea=0.08)


def caballero(e, j):
    met, borde, luz, tela = ('#2a2838', '#a99be8', '#ff3355', '#2a1440') if j else ('#56657f', '#b9cbe0', '#5ec8ff', '#22406e')
    g = 1.12
    sx, lx, w = cuerpo(e, '#15141d', g, f='tela', vie='#1c1b28', osc='#0e0d15')
    e.b.caras = 2600
    e.bloques[1].caras = 1200
    e.sobre(1)
    e.bola('footL', (lx + 0.012, 0.04, 0.12), (0.052, 0.045, 0.075), met, 'metal', par=True, metal=0.9)
    e.sobre(0)
    armadura(e, sx, lx, w, met, borde, luz, g)
    yelmo(e, met, borde, luz, j)
    capa(e, w, tela, '#0c0a18' if j else '#14203c', borde)
    e.manga('torso', (0, 1.57, 0), (0, 1.49, 0), met, (-3.14, 3.14), 0.2, sobre=0.016, cols=18, filas=3, borde=borde, ancho=0.2)
    x = -(sx + 0.012)
    hoja(e, 'handR', (x, 0.9, 0.014), 1.0 if not j else 1.2, 0.052 if not j else 0.075, '#3a4258' if not j else '#1c1a2a', '#d6e4f8' if not j else '#a99be8', borde, luz=luz)
    if not j:
        def escudo(u, v):
            a = (u - 0.5) * 2
            q = 1 - 0.75 * max(0, v - 0.35) ** 1.6
            return (e.en('shield')[0] + 0.05 - 0.05 * a * a, 1.015 + 0.3 - v * 0.66, 0.02 + a * 0.2 * q)

        def pinta(C, uv, P):
            C = ribete(borde, 0.08)(C, uv, P)
            a, v = np.abs(uv[:, 0] - 0.5) * 2, uv[:, 1]
            k = suave(0.1, 0.06, np.abs(np.hypot(a, (v - 0.42) * 1.6) - 0.34)) + suave(0.09, 0.05, a) * suave(0.15, 0.2, v) * suave(0.78, 0.72, v)
            k = np.clip(k, 0, 1)
            return np.concatenate([C + (hexa(luz) - C) * (k * 0.9)[:, None], (k * 0.8)[:, None]], 1)
        e.placa('shield', escudo, met, 10, 12, 0.02, metal=0.8, pinta=pinta)


def demonio(e, j):
    piel, osc, luz, mem = ('#2a1622', '#120a12', '#ff2f5a', '#a01f3a') if j else ('#54427a', '#231a3a', '#c04bff', '#7a2fa8')
    g = 1.24
    f = 'piel'
    sx, lx, w = cuerpo(e, piel, g, f, vie=tono(piel, 1.25), osc=osc, mano='zarpa')
    e.bola('head', (0, 1.77, 0.0), (0.105, 0.12, 0.12), piel, f)
    e.bola('head', (0, 1.68, 0.045), (0.08, 0.065, 0.08), piel, f)
    e.bola('head', (0.07, 1.735, 0.07), (0.035, 0.04, 0.035), tono(piel, 1.2), f, par=True, k=0.02)
    e.bola('head', (0, 1.625, 0.085), (0.034, 0.03, 0.03), piel, f, k=0.03)
    e.bola('head', (0.05, 1.808, 0.105), (0.055, 0.017, 0.028), osc, 'quitina', par=True, k=0.015, giro_=(0, 0, 0.4))
    e.bola('head', (0, 1.735, 0.125), (0.018, 0.032, 0.022), piel, f, k=0.02)
    e.bola('head', (0.048, 1.772, 0.125), (0.036, 0.016, 0.024), tono(piel, 0.35), 'liso', menos=True, par=True, k=0.012, giro_=(0, 0, 0.35))
    e.bola('head', (0, 1.672, 0.13), (0.052, 0.01, 0.03), '#1a040c', 'liso', menos=True, k=0.01)
    e.ojo('head', (0.049, 1.772, 0.114), 0.029, luz, (0.3, 0, 1), inclina=0.42, brillo=1.4, aplasta=0.5)
    e.cuerno('head', [(0.035, 1.685, 0.125), (0.036, 1.66, 0.13), (0.034, 1.632, 0.125)], 0.007, '#ffffff', None, 4, 3, par=True, tinta=0)
    e.cuerno('head', [(0.075, 1.84, 0.03), (0.2, 1.9, 0.0), (0.27, 2.06, -0.02), (0.2, 2.26, 0.04), (0.13, 2.34, 0.1)], 0.042, osc, luz, 8, 12, par=True, estilo='quitina')
    e.cuerno('head', [(0.05, 1.87, 0.05), (0.075, 1.96, 0.02), (0.08, 2.06, -0.03)], 0.024, osc, None, 6, 5, par=True, estilo='quitina')
    e.mechones(lambda P, N: suave(1.76, 1.84, P[:, 1]) * suave(0.07, 0.0, P[:, 2]), 26, 0.3, 0.03, lambda p, r: tono(osc, 1 + 0.7 * r.random()), alza=0.12, semilla=4, caida=0.5, tramos=5)
    zarpas(e, sx, g, osc, luz, largo=0.09)
    pies(e, lx, g, osc, 'quitina', punta=luz)
    # Shell of black horn that grows out of the body.
    hombro(e, sx, g, osc, tono(osc, 1.9), 3, 0.105, 0.05, estilo='quitina')
    for k, (dy, dz, L) in enumerate(((0.02, 0.0, 0.26), (0.0, -0.07, 0.2), (-0.02, 0.07, 0.15))):
        p = A([sx + 0.07 * g, 1.54 + dy, dz])
        e.cuerno('armL', [p, p + A([0.08, L * 0.45, dz * 0.4]), p + A([0.08, L, dz])], 0.032, osc, luz, 6, 6, par=True, estilo='quitina')
    e.manga('foreL', (sx + 0.012, 1.17, 0), (sx + 0.012, 0.95, 0.01), osc, (-2.6, 2.6), 0.12, sobre=0.012, cols=12, filas=6, par=True, borde=tono(osc, 1.9), ancho=0.1, estilo='quitina')
    e.cuerno('foreL', [(sx + 0.05 * g, 1.1, -0.03), (sx + 0.1 * g, 1.13, -0.1), (sx + 0.1 * g, 1.24, -0.18)], 0.026, osc, luz, 6, 5, estilo='quitina', par=True)
    e.manga('shinL', (lx + 0.006, 0.47, 0), (lx + 0.006, 0.1, 0.0), osc, (-2.4, 2.4), 0.14, sobre=0.013, cols=12, filas=8, par=True, borde=tono(osc, 1.9), ancho=0.09, estilo='quitina', alto=lambda u: (-0.35 * max(0, 1 - abs(u - 0.5) * 3.4), 1))
    cinto(e, w, osc, luz)
    falda(e, w, mem, 5, 0.6, borde=osc, sube=0.05)
    r = e.en('wingL')
    W = lambda x, y, z: (r[0] + x, r[1] + y, r[2] + z)
    ala(e, 'wingL', W(-0.02, -0.02, 0.02), W(0.24, 0.42, -0.14), W(0.45, 0.68, -0.24), [W(1.02, 1.06, -0.62), W(1.14, 0.42, -0.74), W(0.92, -0.2, -0.74), W(0.5, -0.55, -0.62)], W(0.04, -0.3, -0.2), tono(mem, 0.42), mem, osc, 0.04)

    def runas(b, C, l, P, N, W):
        x, y = np.abs(P[:, 0]), P[:, 1]
        front = P[:, 2] > 0
        v = nubes(P * [1, 0.7, 1], 8)
        k = suave(0.024, 0.008, np.abs(v - 0.5)) * suave(1.05, 1.2, y) * suave(1.62, 1.5, y) * suave(sx, sx * 0.6, x)
        k = np.maximum(k, suave(0.02, 0.008, np.abs(np.hypot(x, (y - 1.33) * 0.8) - 0.055)) * front * (x < 0.1))
        k = np.maximum(k, suave(0.03, 0.012, np.hypot(x * 1.6, y - 1.33)) * front)
        k = np.maximum(k, suave(0.018, 0.007, np.abs(v - 0.5)) * suave(sx - 0.03, sx, x) * (y > 0.95) * (y < 1.4) * 0.9)
        return C + (hexa(luz) - C) * k[:, None], np.maximum(l, k)
    e.retoque = runas
    # Sword with fangs.
    X, y = -(sx + 0.012), 0.9
    hoja(e, 'handR', (X, y, 0.014), 1.05, 0.062, osc, tono(piel, 1.9), osc, luz=luz, curva_=0.2)
    for i in range(5):
        t = 0.25 + i * 0.15
        p = A([X, y + 0.07 + t, 0.014 + 0.2 * t * t - 0.045])
        e.cuerno('handR', [p, p + A([0, 0.03, -0.06]), p + A([0, 0.1, -0.1])], 0.022, luz, '#ffffff', 5, 3, 0.4, luz=0.8, estilo='liso')


def minotauro(e, j):
    pelo, osc, piel = ('#3a2532', '#1c1018', '#6a3c44') if j else ('#7a4c34', '#42281e', '#b3754c')
    luz = '#ff4f2e' if j else '#ffd23f'
    oro, met, tela = '#ffce5a', ('#4a4454' if j else '#aeb8c6'), ('#5e1f28' if j else '#8a2f2f')
    g = 1.5
    f = 'piel'
    sx, lx, w = cuerpo(e, piel, g, f, vie=tono(piel, 1.1), osc=tono(piel, 0.75), pie=False)
    p = 'pelo'
    e.bola('head', (0, 1.77, 0.02), (0.12, 0.12, 0.13), pelo, p, hacia=(0, 0.3, -1))
    e.tubo('head', [(0, 1.76, 0.1, 0.09), (0, 1.7, 0.21, 0.068), (0, 1.675, 0.27, 0.06)], pelo, p, k=0.04)
    e.bola('head', (0, 1.675, 0.3), (0.062, 0.05, 0.035), tono(piel, 0.7), 'piel', k=0.02)
    e.bola('head', (0.03, 1.685, 0.33), (0.013, 0.013, 0.016), '#140a10', 'liso', menos=True, par=True, k=0.008)
    e.bola('head', (0, 1.635, 0.245), (0.05, 0.025, 0.07), osc, p, k=0.02)
    e.bola('head', (0.07, 1.82, 0.115), (0.05, 0.02, 0.045), osc, p, par=True, k=0.02, giro_=(0.2, 0, 0.3))
    e.bola('head', (0.075, 1.783, 0.13), (0.03, 0.02, 0.03), tono(pelo, 0.45), 'liso', menos=True, par=True, k=0.014)
    e.ojo('head', (0.077, 1.785, 0.127), 0.027, luz, (0.6, 0, 0.8), inclina=0.32, brillo=1.1)
    e.cuerno('head', [(0.09, 1.85, 0.0), (0.24, 1.88, 0.0), (0.36, 1.98, 0.05), (0.36, 2.15, 0.14), (0.28, 2.27, 0.2)], 0.056, '#d9c9a6' if not j else '#4a4048', '#fff7e0' if not j else luz, 9, 13, par=True)
    e.cuerno('head', [(0.125, 1.862, 0.0), (0.155, 1.866, 0.0), (0.185, 1.872, 0.003)], 0.058, oro, None, 9, 3, 1, lambda t: 1, estilo='metal', metal=1, par=True)
    oreja(e, 'head', (0.11, 1.79, -0.01), (0.27, 1.76, -0.05), 0.042, pelo, piel, p)
    a = [(0.028 * math.sin(t), 1.65 - 0.03 * math.cos(t) - 0.012, 0.335) for t in np.linspace(-2.4, 2.4, 9)]
    e.cuerno('head', a, 0.007, oro, None, 5, 14, forma=lambda t: 1, estilo='metal', metal=1)
    e.mechones(lambda P, N: suave(1.42, 1.5, P[:, 1]) * suave(1.9, 1.84, P[:, 1]) * suave(0.09, 0.0, P[:, 2]) * suave(0.2, 0.14, np.abs(P[:, 0])), 70, 0.2, 0.036, osc, alza=0.25, semilla=3)
    e.mechones(lambda P, N: suave(1.7, 1.65, P[:, 1]) * suave(0.1, 0.16, P[:, 2]), 8, 0.12, 0.022, osc, alza=0.0, semilla=4, caida=0.8)
    # Legs of a bull: fur and hooves.
    e.sobre(1)
    e.bola('thighL', (lx + 0.01, 0.74, 0.0), (0.115 * g, 0.2, 0.1 * g), pelo, p, par=True, hacia=(0, -1, 0), k=0.04)
    e.tubo('shinL', [(lx + 0.006, 0.5, 0.01, 0.07 * g), (lx + 0.006, 0.3, -0.03, 0.055 * g), (lx + 0.006, 0.12, 0, 0.045 * g)], osc, p, par=True)
    for s in (-1, 1):
        e.bola('footL', (lx + 0.006 + s * 0.034, 0.045, 0.05), (0.042, 0.055, 0.075), '#1a141a', 'hueso', par=True, k=0.012, hacia=(0, -1, 0))
    e.mechones(lambda P, N: suave(0.7, 0.6, P[:, 1]) * suave(0.14, 0.2, P[:, 1]), 74, 0.16, 0.032, alza=0.16, semilla=5, caida=0.5, bloque=1)
    e.sobre(0)
    # Gladiator of nobody.
    hombro(e, sx, g * 0.95, met, oro, 2, 0.1, 0.05)
    for k in (-1, 0, 1):
        q = A([sx + 0.085 * g, 1.54 - 0.02 * abs(k), k * 0.075])
        e.cuerno('armL', [q, q + A([0.05, 0.07, k * 0.01]), q + A([0.07, 0.17, k * 0.02])], 0.024, oro if k == 0 else met, None, 6, 4, par=True, estilo='metal', metal=1)
    for s in (1, -1):
        e.pegado('torso', lambda u, v, s=s: (s * (-0.24 + 0.48 * v) + (u - 0.5) * 0.07, 1.48 - 0.44 * v, 0.4), '#3a241c', 0.012 if s > 0 else 0.02, 3, 16, estilo='tela', metal=0.05, borde=oro, ancho=0.12)
    e.cuerno('torso', [(0, 1.33, 0.15), (0, 1.27, 0.2), (0, 1.21, 0.15)], 0.055, oro, None, 9, 5, 0.4, lambda t: math.sin(math.pi * min(1, max(0, t))) ** 0.5, estilo='metal', metal=1)
    cinto(e, w, '#2c1a16', oro, alto=0.09)
    falda(e, w, tela, 5, 0.42, borde=oro, sube=0.03)
    e.manga('foreL', (sx + 0.012, 1.15, 0), (sx + 0.012, 0.955, 0.01), met, (-3.14, 3.14), 0.13, sobre=0.013, cols=14, filas=5, par=True, borde=oro, ancho=0.13)
    if j:
        capa(e, w, tela, '#1c0a10', oro, 0.95)
    # Labrys.
    x, y, z = -(sx + 0.012), 0.9, 0.014
    e.cuerno('handR', [(x, y - 0.4, z), (x, y + 0.2, z), (x, y + 0.98, z)], 0.022, '#3a241c', None, 7, 6, estilo='venda', forma=lambda t: 1)
    e.cuerno('handR', [(x, y + 0.92, z), (x, y + 1.04, z), (x, y + 1.2, z)], 0.036, oro, None, 6, 4, estilo='metal', metal=1)
    for s in (1, -1):
        def filo(u, v, s=s):
            a = (v - 0.5) * (1.7 + 1.0 * u)
            r = 0.04 + u * 0.33
            return (x, y + 0.76 + math.sin(a) * r, z + s * math.cos(a) * r)

        def pinta(C, uv, P):
            u, v = uv[:, 0], uv[:, 1]
            C = C + (hexa('#eef2fa') - C) * suave(0.82, 0.9, u)[:, None]
            C = sombra(C, 0.6 * suave(0.05, 0.0, np.abs(u - 0.8)))
            k = suave(0.06, 0.02, np.abs(np.hypot((u - 0.45) * 1.2, (v - 0.5) * 1.6) - 0.2))
            C = C + (hexa(luz if j else oro) - C) * k[:, None]
            return np.concatenate([C, (k * (1 if j else 0))[:, None]], 1)
        e.placa('handR', filo, met, 8, 14, 0.024, metal=1, pinta=pinta)


def momia(e, j):
    ven, osc, oro, azul = ('#7a6888', '#3a3048', '#ffc94a', '#3a5ac0') if j else ('#d8c69c', '#8a7352', '#f0b040', '#2f8fc8')
    luz = '#ffd257' if j else '#5fe8ff'
    g = 0.98
    f = 'venda'
    sx, lx, w = cuerpo(e, ven, g, f, vie=ven, osc=tono(ven, 0.88), mano='zarpa', abd=0.86)
    e.bola('head', (0, 1.775, 0.0), (0.1, 0.12, 0.115), ven, f, hacia=(0.25, -1, 0))
    e.bola('head', (0, 1.68, 0.035), (0.07, 0.065, 0.075), ven, f, hacia=(-0.2, -1, 0))
    e.bola('head', (0, 1.73, 0.105), (0.016, 0.03, 0.02), ven, f, k=0.02)
    e.bola('head', (0.045, 1.765, 0.112), (0.03, 0.018, 0.03), '#2a1c18', 'liso', menos=True, par=True, k=0.015, giro_=(0, 0, 0.12))
    e.bola('head', (0, 1.665, 0.112), (0.034, 0.007, 0.03), '#3a2620', 'liso', menos=True, k=0.012)
    e.ojo('head', (0.045, 1.765, 0.096), 0.023, luz, (0.2, 0, 1), rasgado=False, aplasta=0.6, inclina=0.2, blanco='#0c0810', brillo=1.4)
    # Headcloth of a king, with stripes.
    def nemes(u, v):
        a = (u - 0.5) * 2 * 2.25
        r = 0.128 + 0.07 * v * (1 if abs(a) > 0.9 else 0.4)
        fall = 0.34 * v * suave(0.6, 1.1, np.array(abs(a)))
        q = 0.98 - 0.35 * v
        return (math.sin(a) * r * 1.05, 1.9 - 0.075 * v - float(fall) + 0.02 * math.cos(a), -0.012 + math.cos(a) * r * 0.98 - 0.02 * v)

    def rayas(C, uv, P):
        k = suave(0.42, 0.5, np.abs(np.modf(uv[:, 1] * 9)[0] - 0.5) * 2)
        return hexa(oro) + (hexa(azul) - hexa(oro)) * k[:, None]
    e.placa('head', lambda u, v: nemes(u, v), oro, 24, 10, 0.012, metal=0.5, pinta=rayas, estilo='tela')
    e.bola('head', (0, 1.86, -0.02), (0.128, 0.09, 0.13), oro, 'tela', k=0.01)
    e.cuerno('head', [(0, 1.86, 0.125), (0, 1.93, 0.16), (0, 1.99, 0.135), (0, 1.97, 0.18)], 0.02, oro, luz, 6, 7, estilo='metal', metal=1)
    zarpas(e, sx, g, '#2a2028')
    # Collar and gold.
    for i in range(3):
        def aro(u, v, i=i):
            a = (u - 0.5) * 5.2
            r = 0.11 + 0.036 * i + 0.036 * v
            return (math.sin(a) * r * 1.3, 1.53 - 0.03 * i - 0.03 * v - 0.03 * (math.cos(a) > 0) * math.cos(a) * i, math.cos(a) * r * 0.85 + 0.02)
        e.pegado('torso', aro, (oro, azul, oro)[i], 0.02 - 0.002 * i, 22, 2, metal=0.8, borde=tono(oro, 1.2), ancho=0.12)
    e.cuerno('torso', [(0, 1.38, 0.11), (0, 1.33, 0.15), (0, 1.28, 0.11)], 0.04, luz, '#ffffff', 6, 5, 0.6, lambda t: math.sin(math.pi * min(1, max(0, t))) ** 0.7, estilo='liso', luz=0.95)
    hombro(e, sx, 1.0, oro, tono(oro, 1.35), 2, 0.1)
    e.manga('foreL', (sx + 0.012, 1.08, 0), (sx + 0.012, 0.955, 0.01), oro, (-3.14, 3.14), 0.1, sobre=0.012, cols=12, filas=3, par=True, borde=azul, ancho=0.16)
    cinto(e, w, oro, azul, alto=0.06)
    falda(e, w, '#efe3c4' if not j else '#4a3e55', 3, 0.44, borde=oro, sube=0.04, ang=0.75)
    e.lamina('hips', lambda u, v: ((u - 0.5) * 0.13 * (1 + 0.3 * v), 0.97 - 0.52 * v, 0.17 + 0.05 * v), azul, 4, 7, ondea=0.3, pinta=ribete(oro, 0.1))
    # Loose ends.
    for h, p, d in (('foreL', (sx + 0.03, 0.98, -0.02), (0.05, -0.3, -0.12)), ('foreR', (-sx - 0.03, 1.05, -0.02), (-0.06, -0.34, -0.1)), ('torso', (0.1, 1.2, -0.12), (0.05, -0.4, -0.2)), ('shinR', (-lx - 0.03, 0.3, -0.03), (-0.05, -0.22, -0.12)), ('head', (0.05, 1.72, -0.12), (0.06, -0.3, -0.15))):
        p, d = A(p), A(d)
        e.lamina(h, lambda u, v, p=p, d=d: tuple(p + d * v + A([(u - 0.5) * 0.045, 0.02 * math.sin(v * 5), 0.02 * math.sin(v * 6 + 1)])), ven, 2, 7, estilo='tela', ondea=0.7)
    # Curved sword.
    x, y, z = -(sx + 0.012), 0.9, 0.014
    e.cuerno('handR', [(x, y - 0.14, z), (x, y + 0.12, z), (x, y + 0.36, z)], 0.018, oro, None, 7, 5, estilo='metal', metal=1, forma=lambda t: 1)
    e.cuerno('handR', [(x, y + 0.34, z), (x, y + 0.52, z + 0.13), (x, y + 0.74, z + 0.1), (x, y + 0.88, z - 0.08), (x, y + 0.98, z - 0.1)], 0.05, oro, '#fff2c0' if not j else luz, 6, 12, 0.18, lambda t: (0.6 + 0.8 * t) * min(1, (1 - t) * 5), estilo='metal', metal=1, arriba=(1, 0, 0))

    def runas(b, C, l, P, N, W):
        if not j:
            return C, l
        v = nubes(P, 9)
        k = suave(0.02, 0.007, np.abs(v - 0.5)) * suave(0.5, 0.56, nubes(P + 4, 3)) * (P[:, 1] < 1.6)
        return C + (hexa(luz) - C) * k[:, None], np.maximum(l, k)
    e.retoque = runas


def lagarto(e, j):
    esc, vie, cre = ('#8a3344', '#e8bb88', '#ffb02e') if j else ('#3f8f5c', '#e0d892', '#ff7a3c')
    luz = '#ffc94a' if j else '#ffe14a'
    osc = tono(esc, 0.6)
    g = 1.04
    f = 'escama'
    sx, lx, w = cuerpo(e, esc, g, f, vie=tono(esc, 1.12), osc=osc, mano='zarpa')
    e.tubo(['torso'] * 2, [(0, 1.0, 0.055 * w, 0.075), (0, 1.2, 0.055 * w, 0.082), (0, 1.42, 0.045 * w, 0.07)], vie, 'liso', k=0.03)
    e.bola('head', (0, 1.8, 0.02), (0.095, 0.095, 0.13), esc, f, hacia=(0, 0.1, -1))
    e.tubo('head', [(0, 1.795, 0.1, 0.075), (0, 1.77, 0.24, 0.052), (0, 1.765, 0.345, 0.038)], esc, f, k=0.04)
    e.bola('head', (0.06, 1.86, 0.08), (0.035, 0.03, 0.055), osc, f, par=True, k=0.02)
    e.bola('head', (0.075, 1.845, 0.1), (0.026, 0.02, 0.03), '#0d0a10', 'liso', menos=True, par=True, k=0.012)
    e.bola('head', (0.02, 1.795, 0.375), (0.008, 0.007, 0.012), '#0d0a10', 'liso', menos=True, par=True, k=0.006)
    e.tubo('head', [(0, 1.725, 0.05, 0.062), (0, 1.71, 0.2, 0.04), (0, 1.718, 0.32, 0.024)], vie, 'liso', k=0.012)
    dientes(e, 'head', lambda t: (0.034 + 0.025 * t, 1.745, 0.335 - 0.2 * t), 6, 0.028, 0.008)
    e.ojo('head', (0.079, 1.847, 0.103), 0.026, luz, (0.85, 0.15, 0.5), inclina=0.25)
    for i in range(7):
        t = i / 6
        e.cuerno('head' if i < 4 else 'torso', [(0, 1.88 - 0.36 * t * t, 0.06 - 0.17 * t), (0, 1.99 - 0.34 * t, 0.0 - 0.25 * t), (0, 2.05 - 0.42 * t, -0.1 - 0.28 * t)], 0.05, cre, tono(cre, 1.3), 5, 5, 0.22, estilo='barba', luz=0.05)
    e.cuerno('head', [(0.07, 1.83, -0.04), (0.13, 1.87, -0.14), (0.16, 1.93, -0.26)], 0.024, MARFIL, None, 6, 6, par=True)
    zarpas(e, sx, g)
    pies(e, lx, g, osc, f)
    e.tubo('tail', [(0, 0.96, -0.08, 0.1), (0, 0.84, -0.32, 0.09), (0, 0.65, -0.6, 0.07)], esc, f)
    e.tubo('tail2', [(0, 0.65, -0.6, 0.07), (0, 0.55, -0.9, 0.042), (0, 0.52, -1.24, 0.008)], esc, f)
    for i in range(7):
        h = 'tail' if i < 4 else 'tail2'
        t = i / 6
        p = A([0, 1.02 - 0.44 * t ** 0.85, -0.16 - 0.92 * t])
        e.cuerno(h, [p, p + A([0, 0.06, -0.04]), p + A([0, 0.09, -0.13])], 0.036 * (1 - 0.5 * t), cre, None, 5, 3, 0.25, estilo='barba')
    # Hunter of the marsh: hide, bones and feathers.
    cue = '#6a4630' if not j else '#4a2430'
    hombro(e, sx, 1.02, cue, tono(cue, 1.7), 2, 0.1)
    for k in (-1, 0, 1):
        q = A([sx + 0.075, 1.53, k * 0.06])
        e.cuerno('armL', [q, q + A([0.04, 0.05, k * 0.01]), q + A([0.055, 0.13, k * 0.02])], 0.018, MARFIL, None, 6, 4, par=True)
    e.pegado('torso', lambda u, v: (-0.2 + 0.4 * v + (u - 0.5) * 0.06, 1.47 - 0.43 * v, 0.35), cue, 0.014, 3, 14, estilo='tela', metal=0.05, borde=tono(cue, 1.7), ancho=0.12)
    for i in range(6):
        a = (i - 2.5) * 0.36
        p = A([math.sin(a) * 0.115, 1.5 - 0.05 * math.cos(a), math.cos(a) * 0.105 + 0.01])
        e.cuerno('torso', [p, p + A([math.sin(a) * 0.01, -0.03, 0.02]), p + A([math.sin(a) * 0.012, -0.075, 0.018])], 0.013, MARFIL, None, 5, 3)
    cinto(e, w, cue, MARFIL)
    falda(e, w, cue, 4, 0.38, borde=tono(cue, 1.6), sube=0.05)
    pl = lambda t: math.sin(math.pi * min(1, 0.12 + 0.88 * t) ** 0.8) ** 0.75
    for i in range(3):
        e.cuerno('foreL', [(sx + 0.045, 1.12 - i * 0.02, -0.02 + i * 0.012), (sx + 0.1, 1.06 - i * 0.02, -0.06), (sx + 0.11, 0.95 - i * 0.03, -0.11)], 0.024, ('#2f8fc8', cre, '#2f8fc8')[i], '#ffffff', 5, 4, 0.2, pl, estilo='barba', par=True)
    x, y, z = -(sx + 0.012), 0.9, 0.014
    e.cuerno('handR', [(x, y - 0.75, z), (x, y + 0.2, z), (x, y + 0.85, z)], 0.017, '#6a4a30', None, 7, 6, estilo='corteza', forma=lambda t: 1)
    e.cuerno('handR', [(x, y + 0.78, z), (x, y + 1.0, z), (x, y + 1.28, z)], 0.065, '#cfd8e6', '#ffffff' if not j else luz, 6, 9, 0.2, lambda t: math.sin(math.pi * min(1, 0.08 + 0.92 * t) ** 0.62) ** 0.9, estilo='metal', metal=1, arriba=(1, 0, 0))
    for i in range(4):
        a = i * 1.57 + 0.4
        p = A([x, y + 0.76, z])
        d = A([math.cos(a), 0, math.sin(a)])
        e.cuerno('handR', [p, p + d * 0.05 - A([0, 0.06, 0]), p + d * 0.06 - A([0, 0.2, 0])], 0.026, cre if i % 2 else '#2f8fc8', None, 5, 4, 0.2, pl, estilo='barba', ondea=0.1)

    def vientre(b, C, l, P, N, W):
        m = suave(0.3, 0.6, N[:, 2]) * suave(0.09, 0.07, np.abs(P[:, 0])) * suave(1.5, 1.44, P[:, 1]) * suave(0.94, 1.0, P[:, 1])
        q = P[:, 1] * 17
        s = q - np.floor(q)
        C = sombra(C, 0.6 * m * suave(0.2, 0.0, s))
        st = suave(0.55, 0.8, np.sin(P[:, 1] * 38 + 2 * np.sin(np.abs(P[:, 0]) * 20))) * (N[:, 2] < 0.25)
        C = C + (hexa(osc) - C) * (0.6 * st)[:, None]
        return C, l
    e.retoque = vientre


def espectro(e, j):
    tela, osc, hue, luz = ('#28422c', '#0a120d', '#d3cdb8', '#b4ff3d') if j else ('#3a3566', '#110e22', '#dcd6c6', '#8f7bff')
    e.b.k, e.b.caras, e.b.paso = 0.04, 3600, 0.011
    f = 'tela'
    ab = (0, -1, 0)
    e.tubo(['torso'] * 3, [(0, 1.5, -0.01, 0.15), (0, 1.25, 0.0, 0.15), (0, 0.95, -0.01, 0.17), (0, 0.72, -0.03, 0.2)], tela, f)
    e.bola('torso', (0, 1.5, -0.01), (0.23, 0.09, 0.13), tela, f, hacia=ab)
    # Hood: hollow, and a skull in it.
    e.bola('head', (0, 1.8, -0.03), (0.185, 0.2, 0.2), tela, f, hacia=(0, -0.6, -1))
    e.tubo('head', [(0, 1.93, -0.02, 0.09), (0, 1.99, -0.12, 0.05), (0, 1.97, -0.23, 0.02)], tela, f, k=0.06)
    e.bola('head', (0, 1.775, 0.12), (0.125, 0.155, 0.16), '#040308', 'liso', menos=True, k=0.03)
    e.tubo('torso', [(0, 1.62, 0.0, 0.13), (0, 1.52, 0.0, 0.17)], tela, f, k=0.05)
    e.bloque(0.005, 1300, 0.018)
    e.bola('head', (0, 1.81, 0.045), (0.078, 0.082, 0.085), hue, 'hueso')
    e.bola('head', (0, 1.735, 0.085), (0.048, 0.04, 0.045), hue, 'hueso')
    e.bola('head', (0.05, 1.775, 0.095), (0.024, 0.018, 0.026), hue, 'hueso', par=True)
    e.bola('head', (0, 1.685, 0.08), (0.04, 0.02, 0.042), hue, 'hueso', k=0.008)
    e.bola('head', (0.032, 1.8, 0.13), (0.025, 0.024, 0.035), '#06040c', 'liso', menos=True, par=True, k=0.01)
    e.bola('head', (0, 1.765, 0.14), (0.01, 0.018, 0.02), '#06040c', 'liso', menos=True, k=0.006)
    e.bola('head', (0, 1.711, 0.13), (0.045, 0.004, 0.03), '#06040c', 'liso', menos=True, k=0.004)
    dientes(e, 'head', lambda t: (0.005 + 0.027 * t, 1.722, 0.131 - 0.012 * t * t), 4, 0.018, 0.006)
    dientes(e, 'head', lambda t: (0.005 + 0.027 * t, 1.697, 0.123 - 0.012 * t * t), 4, 0.014, 0.0055, abajo=1)
    e.ojo('head', (0.032, 1.8, 0.108), 0.021, luz, (0.1, 0, 1), rasgado=False, aplasta=1, blanco='#06040c', brillo=1.5)
    # Robe in rags that never touch the ground.
    c0, c1 = hexa(tela), hexa(osc)

    def harapo(C, uv, P):
        v = uv[:, 1]
        C = c0 + (c1 - c0) * suave(0.2, 1, v)[:, None]
        C = C + (hexa(luz) - C) * (0.5 * suave(0.75, 1, v))[:, None]
        return np.concatenate([C, (0.45 * suave(0.8, 1, v))[:, None]], 1)
    for lay in range(2):
        n = 11
        for i in range(n):
            a = (i + lay * 0.5) / n * 2 * math.pi
            L = (0.98 if lay else 0.8) * (0.86 + 0.26 * ((i * 7) % 5) / 5)
            R0, R1 = 0.17 - 0.02 * lay, 0.33 + 0.03 * lay

            def g(u, v, a=a, L=L, R0=R0, R1=R1):
                q = a + (u - 0.5) * (0.72 * (1 - v) ** 0.55)
                r = R0 + (R1 - R0) * v ** 1.3 + 0.015 * math.sin(u * 12)
                return (math.sin(q) * r, 1.06 - 0.0 * lay - v * L, math.cos(q) * r * 0.85 - 0.02 - 0.12 * v * v)
            e.lamina('torso', g, tela, 4, 8, pinta=harapo, ondea=0.5)
    capa(e, 0.98, tela, osc, None, 1.25)
    # Wide sleeves and hands of bone.
    for s in (1,):
        P0, P1, P2 = A([0.19, 1.51, 0]), A([0.34, 1.3, 0.08]), A([0.42, 1.12, 0.22])

        def manga(u, v):
            a = u * 2 * math.pi
            c = (1 - v) ** 2 * P0 + 2 * v * (1 - v) * P1 + v * v * P2
            d = 2 * (1 - v) * (P1 - P0) + 2 * v * (P2 - P1)
            d /= np.linalg.norm(d)
            x = np.cross(d, [0, 0, 1.0])
            x /= np.linalg.norm(x)
            y = np.cross(x, d)
            r = 0.075 + 0.075 * v * v
            o = x * math.cos(a) + y * math.sin(a)
            return tuple(c + o * r + A([0, -0.16, -0.04]) * v ** 3 * max(0, -o[1]) * 1.2)
        e.lamina('armL', manga, tela, 14, 8, par=True, ondea=0.06)
        e.cuerno('armL', [(0.36, 1.26, 0.12), (0.42, 1.12, 0.23), (0.45, 1.05, 0.29)], 0.02, hue, None, 6, 5, par=True, forma=lambda t: 1 + 0.4 * (t > 0.8))
        for i in range(4):
            q = (i - 1.5) * 0.024
            e.cuerno('armL', [(0.445 + q, 1.06, 0.29), (0.455 + q * 1.3, 1.0, 0.34), (0.45 + q * 1.5, 0.93, 0.32)], 0.0095, hue, None, 5, 5, par=True, tinta=0, forma=lambda t: 1 - 0.6 * t + 0.35 * (abs(t - 0.5) < 0.12))
    guadaña(e, j)


def guadaña(e, j):
    """In the axes of its own bone, as the old one was."""
    luz = '#b4ff3d' if j else '#8f7bff'
    lo, hi = GUADAÑA
    p, q = A(lo), A(hi)
    d = (q - p) / np.linalg.norm(q - p)
    e.cuerno('scythe', [p, lin(p, q, 0.5), q], 0.02, '#2a2230', None, 7, 8, forma=lambda t: 1 + 0.25 * math.sin(t * 40) * 0.4, estilo='corteza')
    e.cuerno('scythe', [q - d * 0.05, q + d * 0.02, q + d * 0.1], 0.04, '#4a4460', luz, 6, 4, estilo='metal', metal=1)
    f = A([0, 0, 1.0]) - d * d[2]
    f /= np.linalg.norm(f)
    s = np.cross(d, f)
    B = [q - d * 0.02, q + d * 0.13 + f * 0.3, q + d * 0.05 + f * 0.62, q - d * 0.22 + f * 0.86]

    def pinta(C, uv, P):
        k = np.sin(uv[:, 0] * 2 * np.pi)
        g = suave(0.2, 0.7, np.cos(uv[:, 0] * 2 * np.pi))
        C = hexa('#3a3650') + (hexa('#e8ecff') - hexa('#3a3650')) * g[:, None]
        C = C + (hexa(luz) - C) * (0.8 * suave(0.35, 0.1, np.abs(np.cos(uv[:, 0] * 2 * np.pi))) * suave(1.0, 0.7, uv[:, 1]))[:, None]
        return np.concatenate([C, (0.7 * suave(0.35, 0.1, np.abs(np.cos(uv[:, 0] * 2 * np.pi))))[:, None]], 1)
    e.cuerno('scythe', B, 0.085, '#c4cbe0', None, 8, 14, 0.14, lambda t: (1 - t) ** 0.7 * (0.8 + 0.5 * math.sin(t * 2.6)), estilo='metal', metal=1, arriba=tuple(s), pinta=pinta)
    e.cuerno('scythe', [q, q - f * 0.08 + d * 0.03, q - f * 0.2 + d * 0.0], 0.034, '#4a4460', luz, 6, 5, estilo='metal', metal=1)


# Ends of the pole of the scythe, at rest.
GUADAÑA = ((-0.592, 0.527, 0.108), (-0.262, 2.024, 0.727))


TODAS = {f.__name__: f for f in (lobo, goblin, arana, golem, orco, espectro, caballero, dragon, jabali, escorpion, minotauro, serpiente, ent, fenix, demonio, murcielago, hongo, oso, lagarto, yeti, momia, gusano)}  # fmt: skip
