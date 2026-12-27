import { ELEMENTS, ElementId, elementOf } from '../core/elements';
import { BoxGeometry, OctahedronGeometry, SphereGeometry, TorusGeometry } from 'three';
import { ClassId, Item, Slot } from '../core/models';
import { alpha, blot, cel, dusk, mix, pen, steel } from './ink';
import { facet, loft, lock, Paint, panel, Rig, spike, tube, V3 } from './kit';

export interface Palette {
  plate: string;
  dark: string;
  trim: string;
  glow: string;
  cloth: string;
}
/** Low ranks are leather and dull iron; high ranks go black and burn. */
export const PALETTES: Palette[] = [
  { plate: '#5b5f6b', dark: '#3a2f2a', trim: '#7d6a4f', glow: '#8fa3c0', cloth: '#4a4038' },
  { plate: '#5f7a78', dark: '#22312f', trim: '#a9c4b4', glow: '#4dffa0', cloth: '#1f4a3a' },
  { plate: '#3f6597', dark: '#17243d', trim: '#b9d8f2', glow: '#3fc0ff', cloth: '#16386b' },
  { plate: '#4b3a78', dark: '#1a1330', trim: '#c9b2ff', glow: '#a15cff', cloth: '#3a1a6e' },
  { plate: '#6b1f2a', dark: '#1d0b10', trim: '#f0bd57', glow: '#ff9a2e', cloth: '#7a1420' },
  { plate: '#20202c', dark: '#0b0b13', trim: '#7d7f98', glow: '#ff2f55', cloth: '#12101c' },
];
const M = (color: string, metal = 1): Paint => ({ color, metal });
const G = (color: string): Paint => ({ color, glow: 1 });

export const paletteOf = (item: Item): Palette => {
  const p = PALETTES[item.rank];
  // S gear glows in one of three colours so two sets never look alike.
  return item.rank === 5 ? { ...p, glow: ['#ff2f55', '#7d5bff', '#2fd6ff'][item.variant % 3] } : p;
};

/** Slender blade of metal along a curve. */
export const fin = (pts: V3[], w: number, t = w * 0.3) => lock(pts, w, t, 8, 6, 0.01);

/* ---------- weapons: grip at the origin, business end along +Y ---------- */
/** Half widths along the blade: straight, broad towards the end, waisted. */
export const PROFILE: [number, number][][] = [
  [
    [0, 0.8],
    [0.05, 1.12],
    [0.1, 0.94],
    [0.5, 0.88],
    [0.8, 0.84],
    [0.9, 0.56],
    [1, 0],
  ],
  [
    [0, 0.7],
    [0.08, 0.86],
    [0.4, 0.92],
    [0.7, 1.2],
    [0.82, 1.16],
    [0.92, 0.66],
    [1, 0],
  ],
  [
    [0, 0.9],
    [0.06, 1.2],
    [0.14, 0.76],
    [0.45, 0.72],
    [0.68, 1.08],
    [0.85, 0.72],
    [1, 0],
  ],
];
function blade(
  rig: Rig,
  bone: string,
  len: number,
  w: number,
  curve: number,
  c: Palette,
  r: number,
  v: number,
  lit = false,
) {
  const base = r === 5 ? '#23212e' : r === 4 ? '#efe3c6' : r ? '#c3cee0' : '#b4bccb';
  const lamp = r >= 2 || lit;
  const map = rig.cloth(160, 420, (g, W, H) => {
    // v runs from the guard to the point; each face is half the width of the picture.
    g.fillStyle = base;
    g.fillRect(-4, -4, W + 8, H + 8);
    for (const o of [0, W / 2, W]) {
      // Fuller: a darker channel down the middle, lit inside when the weapon has power.
      const d = `M${o - 13} -6 L${o + 13} -6 L${o + 11} ${H * 0.62} L${o} ${H * 0.86} L${o - 11} ${H * 0.62}Z`;
      cel(g, d, dusk(base, 0.55), undefined, 4);
      if (lamp) pen(g, [o, 0], [o, H * 0.4], [o, H * 0.82], 11, c.glow, 0.5);
      // Both slopes of the edge.
      blot(
        g,
        `M${o + 15} -6 L${o + 24} -6 L${o + 22} ${H * 0.7} L${o + 3} ${H * 0.9} L${o + 13} ${H * 0.62}Z`,
        mix(base, '#ffffff', 0.55),
      );
      blot(
        g,
        `M${o - 15} -6 L${o - 27} -6 L${o - 24} ${H * 0.7} L${o - 3} ${H * 0.9} L${o - 13} ${H * 0.62}Z`,
        dusk(base, 0.24),
      );
      for (const y of [0.16, 0.44, 0.7])
        blot(
          g,
          `M${o - 34} ${H * y} l68 -44 l0 13 l-68 44Z`,
          alpha(mix(base, '#ffffff', 0.7), 0.4),
        );
    }
  });
  const y0 = 0.03;
  rig.add(
    bone,
    tube(
      PROFILE[v].map(([t, k]) => [
        y0 + (len - y0) * t,
        Math.max(0.0008, w * k),
        0.013 * (1 - t * 0.65),
        0,
        curve * t * t,
      ]),
      12,
      3,
    ),
    { color: '#ffffff', map, metal: 0.5 },
  );
  if (r >= 3)
    for (let i = 0; i < r - 2; i++)
      rig.add(
        bone,
        fin(
          [
            [-w * 0.6, len * (0.07 + i * 0.1), 0],
            [-w * 1.5, len * (0.12 + i * 0.1), 0],
            [-w * 1.75, len * (0.24 + i * 0.1), 0],
          ],
          w * 0.26,
          0.006,
        ),
        i === 0 && r === 5 ? G(c.glow) : M(c.trim),
      );
}
function guard(rig: Rig, bone: string, span: number, grip: number, c: Palette, r: number) {
  rig.add(
    bone,
    loft(
      [
        [-grip, 0.013, 0.013],
        [-grip * 0.5, 0.0155, 0.0155],
        [0.02, 0.014, 0.014],
      ],
      12,
      2,
    ),
    { color: mix(c.dark, '#1b1822', 0.5) },
  );
  const rings = Math.max(2, Math.round(grip / 0.05));
  for (let i = 0; i < rings; i++)
    rig.add(bone, new TorusGeometry(0.0148, 0.0028, 4, 9), M(c.trim), {
      p: [0, -grip + 0.02 + (i / rings) * grip, 0],
      r: [Math.PI / 2 + 0.3, 0, 0],
    });
  rig.add(bone, new SphereGeometry(0.02, 14, 10), r >= 2 ? G(c.glow) : M(c.trim), {
    p: [0, -grip - 0.014, 0],
    s: [1, 1.3, 1],
  });
  const rise = r >= 2 ? 0.075 : r ? 0.035 : 0.005;
  for (const s of [1, -1]) {
    rig.add(
      bone,
      fin(
        [
          [-s * 0.012, 0.022, 0],
          [s * span * 0.6, 0.026, 0],
          [s * span, 0.03 + rise, 0],
        ],
        0.02,
        0.013,
      ),
      M(c.trim),
    );
    if (r >= 2)
      rig.add(
        bone,
        fin(
          [
            [0, 0.02, 0],
            [s * span * 0.45, 0, 0],
            [s * span * 0.75, -0.05, 0],
          ],
          0.012,
          0.009,
        ),
        M(c.plate),
      );
  }
  rig.add(bone, facet(new OctahedronGeometry(0.021)), r ? G(c.glow) : M(c.plate), {
    p: [0, 0.03, 0.012],
    s: [1, 1.4, 0.7],
  });
}

/** The element growing on the weapon: `y0..y1` is the stretch it covers, `w` how wide it is there. */
function elemental(rig: Rig, bone: string, e: ElementId, y0: number, y1: number, w: number, z = 0) {
  const color = ELEMENTS[e].color;
  const glow = { ...G(color), ink: false };
  const n = Math.max(4, Math.round((y1 - y0) / 0.1));
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const y = y0 + (y1 - y0) * t;
    const s = i % 2 ? 1 : -1;
    const k = 0.75 + 0.5 * Math.abs(Math.sin(i * 2.4));
    switch (e) {
      case 'fuego':
        rig.add(
          bone,
          lock(
            [
              [s * w * 0.7, y - 0.03, z],
              [s * (w + 0.035 * k), y + 0.03, z],
              [s * (w + 0.012), y + 0.09 * k, z],
              [s * (w + 0.04 * k), y + 0.17 * k, z],
            ],
            0.021 * k,
            0.012,
            8,
            4,
          ),
          { ...glow, color: i % 3 ? color : '#ffc23d', sway: 0.35 },
        );
        break;
      case 'hielo':
        rig.add(bone, spike(0.11 * k, 0.017), i % 3 ? glow : { color: '#dff8ff', metal: 1 }, {
          p: [s * w * 0.75, y, z],
          r: [(i % 3) * 0.35 - 0.35, 0, -s * (0.75 + 0.25 * k)],
        });
        break;
      case 'rayo':
        // A broken arc jumping from side to side.
        for (const [a, b] of [
          [0, 1],
          [1, 2],
        ]) {
          const at = (q: number): V3 => [
            (q % 2 ? -1 : 1) * s * (w + 0.012 + 0.02 * k),
            y + (q - 1) * ((y1 - y0) / n) * 0.62,
            z + (q - 1) * 0.02 * s,
          ];
          rig.add(bone, lock([at(a), at(b)], 0.007, 0.007, 2, 4, 0.7), glow);
        }
        break;
      case 'veneno':
        rig.add(bone, new SphereGeometry(0.012 + 0.01 * k, 8, 6), glow, {
          p: [s * (w + 0.008), y, z],
        });
        rig.add(
          bone,
          lock(
            [
              [s * w * 0.9, y + 0.01, z],
              [s * (w + 0.012), y - 0.04, z],
              [s * (w + 0.01), y - 0.1 * k, z],
            ],
            0.009,
            0.009,
            5,
            5,
          ),
          { ...glow, sway: 0.1 },
        );
        break;
      case 'luz':
        if (i % 2 === 0)
          rig.add(bone, new TorusGeometry(w + 0.035 + 0.012 * k, 0.0045, 4, 26), glow, {
            p: [0, y, z],
            r: [Math.PI / 2 + 0.25, 0.15, 0],
          });
        else
          rig.add(bone, facet(new OctahedronGeometry(0.013)), glow, {
            p: [s * (w + 0.05), y, z],
            s: [0.6, 2.2, 0.6],
          });
        break;
      case 'sombra':
        rig.add(
          bone,
          lock(
            [
              [s * w * 0.6, y - 0.05, z],
              [s * (w + 0.05 * k), y, z + 0.02],
              [s * (w + 0.02), y + 0.07, z - 0.02],
              [s * (w + 0.075 * k), y + 0.15 * k, z - 0.03],
            ],
            0.02 * k,
            0.012,
            9,
            4,
          ),
          i % 3 === 0 ? { color: '#140a24', sway: 0.45 } : { ...glow, sway: 0.45 },
        );
    }
  }
}

export function addWeapon(rig: Rig, cls: ClassId, item: Item, right = 'handR', left = 'handL') {
  const e = elementOf(item);
  const c = e ? { ...paletteOf(item), glow: ELEMENTS[e].color } : paletteOf(item);
  const r = item.rank;
  const v = item.variant % 3;
  const big = 1 + r * 0.05;
  switch (cls) {
    case 'guerrero':
      guard(rig, right, 0.13 * big, 0.26, c, r);
      blade(rig, right, 1.05 * big, 0.052 * big, v === 0 ? 0 : 0.05, c, r, v, !!e);
      if (e) elemental(rig, right, e, 0.14, 0.92 * big, 0.05 * big);
      break;
    case 'asesino':
      for (const b of [right, left]) {
        guard(rig, b, 0.05, 0.1, c, r);
        blade(rig, b, 0.42 * big, 0.027, v === 2 ? 0.13 : 0.06, c, r, v, !!e);
        if (e) elemental(rig, b, e, 0.07, 0.36 * big, 0.026);
      }
      break;
    case 'tanque': {
      guard(rig, right, 0.09, 0.12, c, r);
      blade(rig, right, 0.74 * big, 0.034, 0, c, r, v, !!e);
      if (e) elemental(rig, right, e, 0.12, 0.62 * big, 0.034);
      const s = 0.95 + r * 0.05;
      const face = rig.cloth(300, 440, (g, W, H) => {
        const o = W / 2;
        // Three outlines, one inside the other: rim, plate and crest.
        const shape = (k: number) => {
          const p = (x: number, y: number) => `${o + x * k * o} ${H * 0.45 + y * k * H * 0.45}`;
          const top =
            v === 1
              ? `M${p(0, -0.98)} L${p(0.42, -0.72)} L${p(0.94, -0.86)}`
              : v === 2
                ? `M${p(0, -0.7)} L${p(0.62, -0.98)} L${p(0.94, -0.6)}`
                : `M${p(0, -0.98)} C${p(0.4, -0.94)} ${p(0.7, -0.84)} ${p(0.94, -0.7)}`;
          const back =
            v === 1
              ? `L${p(-0.94, -0.86)} L${p(-0.42, -0.72)}Z`
              : v === 2
                ? `L${p(-0.94, -0.6)} L${p(-0.62, -0.98)}Z`
                : `L${p(-0.94, -0.7)} C${p(-0.7, -0.84)} ${p(-0.4, -0.94)} ${p(0, -0.98)}Z`;
          return `${top} C${p(0.92, 0.1)} ${p(0.62, 0.72)} ${p(0, 1.18)} C${p(-0.62, 0.72)} ${p(-0.92, 0.1)} ${v === 0 ? p(-0.94, -0.7) : v === 1 ? p(-0.94, -0.86) : p(-0.94, -0.6)} ${back}`;
        };
        cel(g, shape(0.98), steel(g, 0, 0, W, H, c.trim), undefined, 7);
        cel(
          g,
          shape(0.82),
          steel(g, W * 0.2, 0, W * 0.8, H, c.plate),
          () => {
            blot(
              g,
              `M${o} -10 L${W} -10 L${W} ${H * 0.3} L${o} ${H * 0.62}Z`,
              'rgba(255,255,255,.16)',
            );
            blot(g, `M${o - 90} ${H * 0.3} l60 -70 l16 0 l-76 96Z`, 'rgba(255,255,255,.3)');
          },
          6,
        );
        for (const k of [1, -1]) {
          cel(
            g,
            `M${o + k * 5} ${H * 0.2} L${o + k * 34} ${H * 0.34} L${o + k * 92} ${H * 0.24} L${o + k * 46} ${H * 0.5} L${o + k * 5} ${H * 0.82}Z`,
            c.trim,
            undefined,
            5,
          );
          if (r >= 3)
            pen(
              g,
              [o + k * 104, H * 0.2],
              [o + k * 96, H * 0.5],
              [o + k * 20, H * 0.84],
              7,
              c.glow,
            );
        }
      });
      rig.add(
        'shield',
        panel(
          (u, t) => {
            const x = (u - 0.5) * 2;
            const y = (t - 0.45) * 2;
            return [x * 0.215, 0.05 - y * 0.36, 0.055 - x * x * 0.06 - y * y * 0.03];
          },
          14,
          14,
        ),
        { color: '#ffffff', map: face, metal: 1, ink: false },
        { s },
      );
      rig.add('shield', facet(new OctahedronGeometry(0.045)), r >= 2 ? G(c.glow) : M(c.trim), {
        p: [0, 0.07, 0.062],
        s: [0.85, 1.4, 0.45],
      });
      if (r >= 4)
        for (let i = 0; i < 3; i++)
          rig.pair(
            'shield',
            fin(
              [
                [0.17, 0.2 - i * 0.12, 0.01],
                [0.27, 0.24 - i * 0.12, 0],
                [0.33, 0.33 - i * 0.12, -0.02],
              ],
              0.02,
              0.007,
            ),
            M(c.trim),
          );
      break;
    }
    case 'arquero': {
      const L = 0.6 * big;
      for (const s of [1, -1]) {
        rig.add(
          left,
          lock(
            [
              [0, 0, 0.03],
              [0, s * L * 0.45, 0.1],
              [0, s * L * 0.85, 0.02],
              [0, s * L, -0.1],
            ],
            0.024,
            0.017,
            18,
            10,
            0.12,
          ),
          M(r >= 4 ? c.plate : r ? c.trim : '#6b4a2e', r ? 1 : 0.1),
        );
        if (r >= 2)
          rig.add(
            left,
            lock(
              [
                [0.018, s * 0.08, 0.05],
                [0.018, s * L * 0.45, 0.115],
                [0.01, s * L * 0.85, 0.035],
              ],
              0.007,
              0.007,
            ),
            G(c.glow),
          );
        if (r >= 3)
          for (let i = 0; i < 2; i++)
            rig.add(left, spike(0.13, 0.022, 0.03), M(c.trim), {
              p: [0, s * L * (0.4 + i * 0.25), 0.09 - i * 0.03],
              r: [s > 0 ? 0.7 : Math.PI - 0.7, 0, 0],
            });
      }
      rig.add(
        left,
        loft(
          [
            [-0.07, 0.02, 0.024],
            [0.07, 0.02, 0.024],
          ],
          6,
          1,
        ),
        { color: c.dark },
        { p: [0, 0, 0.03] },
      );
      if (e) {
        elemental(rig, left, e, 0.14, L * 0.85, 0.022, 0.08);
        elemental(rig, left, e, -L * 0.85, -0.14, 0.022, 0.08);
      }
      rig.add(left, new BoxGeometry(0.004, L * 2, 0.004), G(r >= 2 ? c.glow : '#d8d8e0'), {
        p: [0, 0, -0.1],
      });
      break;
    }
    case 'mago':
    case 'sanador': {
      const L = cls === 'mago' ? 0.78 : 0.62;
      rig.add(
        right,
        loft(
          [
            [-0.62, 0.012, 0.012],
            [-0.3, 0.015, 0.015],
            [L * 0.8, 0.018, 0.018],
          ],
          14,
          2,
        ),
        M(r >= 2 ? c.dark : '#5a4030', r >= 2 ? 0.8 : 0.1),
      );
      rig.add(right, facet(new OctahedronGeometry(0.03)), M(c.trim), {
        p: [0, -0.63, 0],
        s: [0.7, 1.8, 0.7],
      });
      const y = L + 0.06;
      rig.add(
        right,
        facet(new OctahedronGeometry(0.062 + r * 0.004, cls === 'sanador' ? 1 : 0)),
        G(r === 0 && !e ? '#4f7fd6' : c.glow),
        { p: [0, y, 0], s: [0.85, 1.35, 0.85] },
      );
      if (e) elemental(rig, right, e, y - 0.1, y + 0.22, 0.06);
      if (cls === 'sanador') {
        rig.add(right, new TorusGeometry(0.13 + r * 0.006, 0.009, 6, 32), M(c.trim), {
          p: [0, y, 0],
        });
        for (let i = 0; i < 4 + r; i++) {
          const a = (i / (4 + r)) * Math.PI * 2 + Math.PI / 2;
          rig.add(right, spike(0.05 + r * 0.014, 0.016), i % 2 && r >= 2 ? G(c.glow) : M(c.trim), {
            p: [Math.cos(a) * 0.135, y + Math.sin(a) * 0.135, 0],
            r: [0, 0, a - Math.PI / 2],
          });
        }
      } else
        for (const s of [1, -1]) {
          rig.add(
            right,
            lock(
              [
                [0, L * 0.72, 0],
                [s * 0.12, y - 0.06, 0],
                [s * 0.11, y + 0.09, 0],
                [s * 0.02, y + 0.2 + r * 0.02, 0],
              ],
              0.021,
              0.014,
              18,
              10,
            ),
            M(r >= 1 ? c.trim : '#5a4030', r ? 1 : 0.1),
          );
          if (r >= 3)
            rig.add(right, spike(0.13, 0.02, 0), M(c.trim), {
              p: [s * 0.12, y, 0],
              r: [0, 0, -s * 1],
            });
        }
      break;
    }
  }
}

export const GEAR_SLOTS: Slot[] = ['pecho', 'casco', 'guantes', 'botas', 'capa', 'reliquia'];
