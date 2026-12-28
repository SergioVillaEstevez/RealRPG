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
  /** Blades. */
  steel: string;
}
const tones = (
  plate: string,
  dark: string,
  trim: string,
  glow: string,
  cloth: string,
  steel: string,
): Palette => ({ plate, dark, trim, glow, cloth, steel });
/** One for each material, three by rank, in the order of the names in data.ts. */
export const PALETTES: Palette[] = [
  // E: worn, iron, recruit
  tones('#7a664c', '#3a2a20', '#a88a58', '#d9b26a', '#5e4934', '#ab947a'),
  tones('#666c7a', '#2a2c35', '#a3abb9', '#9fc0e8', '#454b5c', '#b9c2d2'),
  tones('#4f6f9c', '#1f2b42', '#d1a75c', '#ffd76e', '#2f4d80', '#c9d3e2'),
  // D: steel, forest, vanguard
  tones('#8d9fb8', '#26303f', '#e6eef8', '#6fd3ff', '#35587c', '#e2ecf8'),
  tones('#4f8450', '#1c2e1c', '#d3bd6c', '#8dff6a', '#1f6038', '#bfe0ae'),
  tones('#c55f2c', '#33180e', '#f7f0df', '#ffbf4d', '#a8431f', '#f0e7d8'),
  // C: frost, sentinel, cobalt
  tones('#5fa9da', '#143350', '#e6f8ff', '#8feaff', '#1f669e', '#c6efff'),
  tones('#8a7440', '#2b2314', '#ecca7c', '#3dffcf', '#22615c', '#ead49a'),
  tones('#2b52d6', '#0e1845', '#b3c9ff', '#5a8dff', '#1b2f96', '#7ea2ff'),
  // B: twilight, rift, obsidian
  tones('#a3488a', '#321238', '#ffc39c', '#ff7ac2', '#782a70', '#f7bfd2'),
  tones('#5b43a0', '#1b1236', '#cdb6ff', '#a864ff', '#451d86', '#bda3ff'),
  tones('#302c42', '#0f0d17', '#a39bc4', '#ff7a3d', '#26213a', '#453f5c'),
  // A: golden king, phoenix, black sun
  tones('#dba32f', '#43160f', '#fff0b3', '#ffd34d', '#93182a', '#fbdc82'),
  tones('#cf3f1f', '#3d0e0a', '#ffc64f', '#ff8420', '#b92a14', '#ffa266'),
  tones('#26222e', '#0b090f', '#efae3e', '#ffd23f', '#1f1a28', '#38313f'),
  // S: fallen monarch, end of days, abyss
  tones('#2a2545', '#0c0a18', '#a99be8', '#8257ff', '#1d1538', '#3f3769'),
  tones('#e6dde2', '#3c0f18', '#d8354c', '#ff2f55', '#86101f', '#f6eff1'),
  tones('#123a4a', '#040b12', '#62dce8', '#2fe0ff', '#0b2436', '#2b7a90'),
];
const M = (color: string, metal = 1): Paint => ({ color, metal });
const G = (color: string): Paint => ({ color, glow: 1 });

/** Position of the material of a piece in the list above. */
export const sagaOf = (item: Item) => item.rank * 3 + (Math.floor(item.variant / 3) % 3);
export const paletteOf = (item: Item): Palette => PALETTES[sagaOf(item)];

/** Slender blade of metal along a curve. */
export const fin = (pts: V3[], w: number, t = w * 0.3) => lock(pts, w, t, 8, 6, 0.01);

/* ---------- weapons: grip at the origin, business end along +Y ---------- */
/** Half widths along the blade, as in the drawings of portrait-arms.ts. */
type Outline = [t: number, half: number][];
const CLAYMORE: Outline = [
  [0, 0.86],
  [0.07, 0.8],
  [0.12, 1.75],
  [0.17, 0.9],
  [0.8, 0.8],
  [0.9, 0.58],
  [1, 0],
];
const CLEAVER: Outline = [
  [0, 0.9],
  [0.06, 1],
  [0.1, 1.5],
  [0.72, 1.56],
  [0.9, 1.3],
  [0.985, 0.7],
  [1, 0],
];
const ODACHI: Outline = [
  [0, 0.58],
  [0.3, 0.62],
  [0.6, 0.6],
  [0.86, 0.5],
  [0.95, 0.3],
  [1, 0],
];
const LEAF: Outline = [
  [0, 0.8],
  [0.12, 0.6],
  [0.4, 1.05],
  [0.6, 1.1],
  [0.85, 0.6],
  [1, 0],
];
const FANG: Outline = [
  [0, 0.9],
  [0.13, 1.15],
  [0.2, 0.95],
  [0.5, 0.86],
  [0.8, 0.5],
  [1, 0],
];
const KUKRI: Outline = [
  [0, 0.7],
  [0.25, 0.66],
  [0.62, 1.3],
  [0.8, 1.4],
  [0.93, 0.85],
  [1, 0],
];
function blade(
  rig: Rig,
  bone: string,
  len: number,
  w: number,
  curve: number,
  c: Palette,
  r: number,
  shape: Outline,
  lit = false,
) {
  const base = c.steel;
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
      shape.map(([t, k]) => [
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
      blade(
        rig,
        right,
        1.05 * big,
        0.052 * big,
        v === 2 ? 0.16 : 0,
        c,
        r,
        [CLAYMORE, CLEAVER, ODACHI][v],
        !!e,
      );
      if (e) elemental(rig, right, e, 0.14, 0.92 * big, 0.05 * big);
      break;
    case 'asesino':
      for (const b of [right, left]) {
        guard(rig, b, 0.05, 0.1, c, r);
        blade(rig, b, 0.42 * big, 0.027, [0, 0.1, 0.13][v], c, r, [LEAF, FANG, KUKRI][v], !!e);
        if (e) elemental(rig, b, e, 0.07, 0.36 * big, 0.026);
      }
      break;
    case 'tanque': {
      guard(rig, right, 0.09, 0.12, c, r);
      blade(rig, right, 0.74 * big, 0.034, 0, c, r, [LEAF, CLEAVER, CLAYMORE][v], !!e);
      if (e) elemental(rig, right, e, 0.12, 0.62 * big, 0.034);
      const s = (0.95 + r * 0.05) * (v === 0 ? 1.2 : 1);
      const face = rig.cloth(300, 440, (g, W, H) => {
        const o = W / 2;
        // Three outlines, one inside the other: rim, plate and crest.
        const shape = (k: number) => {
          const p = (x: number, y: number) => `${o + x * k * o} ${H * 0.45 + y * k * H * 0.45}`;
          // Round, tower and kite.
          if (v === 0) {
            const [a, b] = [k * o, k * H * 0.29];
            const y = H * 0.45;
            return `M${o - a} ${y} A${a} ${b} 0 1 1 ${o + a} ${y} A${a} ${b} 0 1 1 ${o - a} ${y}Z`;
          }
          return v === 1
            ? `M${p(0, -0.98)} L${p(0.52, -0.84)} L${p(0.9, -0.8)} L${p(0.96, 0.1)} L${p(0.88, 0.94)} L${p(0, 1.18)} L${p(-0.88, 0.94)} L${p(-0.96, 0.1)} L${p(-0.9, -0.8)} L${p(-0.52, -0.84)}Z`
            : `M${p(0, -0.7)} L${p(0.58, -0.98)} L${p(0.96, -0.6)} C${p(0.92, 0.1)} ${p(0.62, 0.72)} ${p(0, 1.18)} C${p(-0.62, 0.72)} ${p(-0.92, 0.1)} ${p(-0.96, -0.6)} L${p(-0.58, -0.98)}Z`;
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
        // The crest stays inside the round one.
        const end = v ? 0.82 : 0.68;
        for (const k of [1, -1]) {
          cel(
            g,
            `M${o + k * 5} ${H * 0.2} L${o + k * 34} ${H * 0.34} L${o + k * 92} ${H * 0.24} L${o + k * 46} ${H * 0.5} L${o + k * 5} ${H * end}Z`,
            c.trim,
            undefined,
            5,
          );
          if (r >= 3 && v)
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
      const L = [0.6, 0.72, 0.52][v] * big;
      // How far the limbs stand off the string.
      const out = [0.1, 0.07, 0.17][v];
      for (const s of [1, -1]) {
        rig.add(
          left,
          lock(
            [
              [0, 0, 0.03],
              [0, s * L * 0.45, out],
              [0, s * L * 0.85, v === 1 ? -0.02 : 0.02],
              [0, s * L, -0.1],
            ],
            0.024,
            0.017,
            18,
            10,
            0.12,
          ),
          M(r ? c.plate : '#6b4a2e', r ? 1 : 0.1),
        );
        if (r >= 2)
          rig.add(
            left,
            lock(
              [
                [0.018, s * 0.08, 0.05],
                [0.018, s * L * 0.45, out + 0.015],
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
              p: [0, s * L * (0.4 + i * 0.25), out - 0.01 - i * 0.03],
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
            [L * 0.93, 0.018, 0.018],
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
      const wood = M(r ? c.trim : '#5a4030', r ? 1 : 0.1);
      /** Metal that grows from the shaft: the points are mirrored by `s`. */
      const branch = (pts: V3[], w: number, m = wood) =>
        rig.add(right, lock(pts, w, w * 0.66, 18, 10), m);
      if (cls === 'sanador') {
        if (v === 0) {
          // Open wings.
          for (const s of [1, -1])
            for (let i = 0; i < 2 + (r >> 1); i++)
              branch(
                [
                  [s * 0.015, y - 0.09 - i * 0.015, 0],
                  [s * (0.12 - i * 0.012), y - 0.08 - i * 0.02, 0],
                  [s * (0.2 + r * 0.012 - i * 0.025), y + 0.1 - i * 0.05, 0],
                ],
                0.018,
                i % 2 ? M(c.plate) : wood,
              );
        } else if (v === 1) {
          rig.add(right, new TorusGeometry(0.13 + r * 0.006, 0.013, 6, 32), M(c.trim), {
            p: [0, y, 0],
          });
          const n = 8 + r;
          for (let i = 0; i < n; i++) {
            const a = (i / n) * Math.PI * 2 + Math.PI / 2;
            rig.add(
              right,
              spike(0.05 + r * 0.014, 0.016),
              i % 2 && r >= 2 ? G(c.glow) : M(c.trim),
              {
                p: [Math.cos(a) * 0.135, y + Math.sin(a) * 0.135, 0],
                r: [0, 0, a - Math.PI / 2],
              },
            );
          }
        } else
          // Crook around the light.
          branch(
            [
              [0, y - 0.16, 0],
              [-0.13, y - 0.04, 0],
              [-0.12, y + 0.15, 0],
              [0.04, y + 0.22, 0],
              [0.13, y + 0.1, 0],
              [0.07, y + 0.04, 0],
            ],
            0.02,
          );
      } else if (v === 1) {
        // Crescent.
        for (const s of [1, -1])
          branch(
            [
              [-s * 0.03, y - 0.135, 0],
              [s * 0.13, y - 0.09, 0],
              [s * 0.17, y + 0.04, 0],
              [s * 0.11, y + 0.16 + r * 0.008, 0],
            ],
            0.034,
          );
      } else
        for (const s of [1, -1]) {
          // Roots are longer on one side.
          const k = v === 2 && s < 0 ? 1.45 : 1;
          branch(
            [
              [0, L * 0.72, 0],
              [s * 0.12 * k, y - 0.06, 0],
              [s * 0.11 * k, y + 0.09, 0],
              [s * 0.02 - (k - 1) * 0.05, y + 0.2 + r * 0.02, 0],
            ],
            0.021,
            v === 2 ? M(r ? c.plate : '#5a4030', r ? 1 : 0.1) : wood,
          );
          if (r >= 3)
            rig.add(right, spike(0.13, 0.02, 0), M(c.trim), {
              p: [s * 0.12 * k, y, 0],
              r: [0, 0, -s * 1],
            });
        }
      break;
    }
  }
}

export const GEAR_SLOTS: Slot[] = ['pecho', 'casco', 'guantes', 'botas', 'capa', 'reliquia'];
