import { STRING, strung } from './archery';
import { ELEMENTS, ElementId, elementOf } from '../core/elements';
import { BoxGeometry, OctahedronGeometry, SphereGeometry, TorusGeometry } from 'three';
import { ClassId, Item, Slot } from '../core/models';
import { Edge, infuse } from './infuse';
import { alpha, blot, cel, dusk, mix, pen, rnd, steel } from './ink';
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
export const paletteOf = (item: Item): Palette =>
  item.tint ? dyed(PALETTES[sagaOf(item)], item.tint) : PALETTES[sagaOf(item)];
const dyed = (p: Palette, c: string): Palette => ({
  ...p,
  cloth: c,
  dark: mix(c, '#05060c', 0.62),
  trim: mix(c, '#ffffff', 0.55),
  glow: mix(c, '#ffffff', 0.72),
});

/** Slender blade of metal along a curve. */
export const fin = (pts: V3[], w: number, t = w * 0.3) => lock(pts, w, t, 8, 6, 0.01);

/* ---------- weapons: grip at the origin, business end along +Y ---------- */
/** Half widths along the blade, as in the drawings of portrait-arms.ts. */
type Outline = [t: number, half: number][];
const CLAYMORE: Outline = [
  [0, 0.7],
  [0.05, 0.75],
  [0.1, 1.75],
  [0.15, 1.05],
  [0.2, 0.86],
  [0.55, 0.92],
  [0.78, 1.12],
  [0.88, 0.8],
  [1, 0],
];
const CLEAVER: Outline = [
  [0, 0.8],
  [0.06, 0.95],
  [0.11, 1.5],
  [0.3, 1.34],
  [0.6, 1.46],
  [0.82, 1.62],
  [0.93, 1],
  [1, 0],
];
const ODACHI: Outline = [
  [0, 0.62],
  [0.3, 0.66],
  [0.6, 0.66],
  [0.86, 0.58],
  [0.95, 0.36],
  [1, 0],
];
const LEAF: Outline = [
  [0, 0.75],
  [0.08, 1.2],
  [0.16, 0.72],
  [0.42, 1.05],
  [0.62, 1.14],
  [0.85, 0.62],
  [1, 0],
];
const FANG: Outline = [
  [0, 0.9],
  [0.13, 1.3],
  [0.22, 0.95],
  [0.5, 0.92],
  [0.8, 0.55],
  [1, 0],
];
const KUKRI: Outline = [
  [0, 0.7],
  [0.25, 0.68],
  [0.62, 1.35],
  [0.8, 1.45],
  [0.93, 0.85],
  [1, 0],
];
/** A letter of a tongue that nobody speaks: a stem with one or two strokes. */
function rune(g: CanvasRenderingContext2D, x: number, y: number, k: number, seed: number) {
  g.beginPath();
  g.moveTo(x, y - 13 * k);
  g.lineTo(x, y + 13 * k);
  for (let i = 0; i < 2; i++) {
    const at = y + (rnd(seed + i * 7) - 0.5) * 18 * k;
    const s = rnd(seed + i * 3 + 1) < 0.5 ? -1 : 1;
    g.moveTo(x, at);
    g.lineTo(x + s * 8 * k, at + (rnd(seed + i) < 0.5 ? -8 : 8) * k);
    if (i) g.lineTo(x + s * 8 * k, at + 2 * k);
  }
  g.stroke();
}
/** The painting of a blade: `v` runs from the guard to the point, and each face is half of it. */
function etch(rig: Rig, c: Palette, r: number, wavy: boolean, element?: ElementId | null) {
  return rig.cloth(256, 640, (g, W, H) => {
    const base = mix(c.steel, '#dde5f2', 0.4);
    const q = W / 4;
    const deep = mix(dusk(c.plate, 0.5), c.dark, 0.35);
    for (const o of [0, W / 2, W]) {
      // One slope in the light and the other in shade, with a clean line between them.
      blot(g, `M${o - q} -8 L${o} -8 L${o} ${H + 8} L${o - q} ${H + 8}Z`, dusk(base, 0.34));
      blot(g, `M${o} -8 L${o + q} -8 L${o + q} ${H + 8} L${o} ${H + 8}Z`, base);
      // Colour of the metal, that climbs from the guard.
      const wash = g.createLinearGradient(0, 0, 0, H);
      wash.addColorStop(0, alpha(deep, 0.85));
      wash.addColorStop(0.35, alpha(c.plate, 0.35));
      wash.addColorStop(0.7, alpha(c.plate, 0));
      g.fillStyle = wash;
      g.fillRect(o - q, -8, q * 2, H + 16);
      if (element) {
        const tip = g.createLinearGradient(0, H * 0.5, 0, H);
        tip.addColorStop(0, alpha(c.glow, 0));
        tip.addColorStop(1, alpha(c.glow, 0.5));
        g.fillStyle = tip;
        g.fillRect(o - q, -8, q * 2, H + 16);
      }
      // Grain of the forge: long flakes of two tones.
      for (let i = 0; i < 26; i++) {
        const [x, y] = [o + (rnd(i * 3) - 0.5) * q * 1.5, rnd(i * 5 + 2) * H];
        const l = 30 + rnd(i) * 90;
        blot(
          g,
          `M${x} ${y} l3 ${l * 0.4} l-2 ${l * 0.6} l-3 ${-l * 0.5}Z`,
          alpha(i % 2 ? '#ffffff' : c.dark, i % 2 ? 0.2 : 0.16),
        );
      }
      // The edge that cuts: pale, with the line of the temper.
      for (const s of [1, -1]) {
        let d = `M${o + s * (q + 4)} -8`;
        for (let y = -8; y <= H + 8; y += 16) {
          const w = wavy ? Math.sin(y * 0.05) * 4 + Math.sin(y * 0.13) * 2.5 : (y / 16) % 6 ? 0 : 3;
          d += ` L${o + s * (q * 0.67 + w)} ${y}`;
        }
        d += ` L${o + s * (q + 4)} ${H + 8}Z`;
        blot(g, d, mix(base, '#ffffff', s > 0 ? 0.78 : 0.45));
        g.strokeStyle = alpha(deep, 0.55);
        g.lineWidth = 2;
        g.stroke(new Path2D(d));
      }
      // Channel down the middle, with letters that shine when there is power in it.
      const end = H * 0.66;
      cel(
        g,
        `M${o - 13} -8 L${o + 13} -8 L${o + 12} ${end - 60} L${o} ${end} L${o - 12} ${end - 60}Z`,
        deep,
        undefined,
        4,
      );
      const lit = r >= 2 || !!element;
      g.lineWidth = 3.4;
      g.lineJoin = 'round';
      g.strokeStyle = lit ? mix(c.glow, '#ffffff', 0.35) : mix(deep, base, 0.4);
      for (let i = 0; i < 9; i++) rune(g, o, 118 + i * 31, 0.8, i * 11 + (o ? 5 : 0));
      // Plate by the guard: arrows of the metal of the ornaments.
      for (let i = 0; i < (r >= 3 ? 3 : 2); i++) {
        const y = 14 + i * 26;
        const w = q * (0.92 - i * 0.2);
        cel(
          g,
          `M${o - w} ${y} L${o} ${y + 30} L${o + w} ${y} L${o + w} ${y + 11} L${o} ${y + 43} L${o - w} ${y + 11}Z`,
          i % 2 ? c.plate : c.trim,
          undefined,
          3,
        );
      }
      // Two clean glints across it, those of a drawing.
      for (const [y, h] of [
        [0.5, 26],
        [0.56, 9],
        [0.82, 14],
      ])
        blot(
          g,
          `M${o + 2} ${H * y} L${o + q} ${H * y - 58} l0 ${h} L${o + 2} ${H * y + h}Z`,
          'rgba(255,255,255,.62)',
        );
    }
  });
}
function blade(
  rig: Rig,
  bone: string,
  len: number,
  w: number,
  curve: number,
  c: Palette,
  r: number,
  shape: Outline,
  element?: ElementId | null,
) {
  const y0 = 0.03;
  const at = (t: number) => y0 + (len - y0) * t;
  rig.add(
    bone,
    tube(
      shape.map(([t, k]) => [
        at(t),
        Math.max(0.0008, w * k),
        0.0145 * (1 - t * 0.6),
        0,
        curve * t * t,
      ]),
      12,
      3,
    ),
    { color: '#ffffff', map: etch(rig, c, r, shape === ODACHI, element), metal: 0.32 },
  );
  // Barbs that grow by the guard: they are what tells a fine weapon from a common one.
  if (r >= 2)
    for (const s of [1, -1])
      for (let i = 0; i < Math.min(3, r - 1); i++)
        rig.add(
          bone,
          fin(
            [
              [s * w * 0.5, len * (0.07 + i * 0.07), 0],
              [s * w * (1.9 - i * 0.3), len * (0.1 + i * 0.07), 0],
              [s * w * (2.3 - i * 0.35), len * (0.2 + i * 0.07), 0],
            ],
            w * 0.3,
            0.009,
          ),
          i % 2 ? M(c.plate) : M(c.trim),
        );
  // A gem set in the blade.
  if (r >= 1)
    for (const s of [1, -1])
      rig.add(bone, facet(new OctahedronGeometry(w * 0.42)), G(c.glow), {
        p: [curve * 0.017, at(0.13), s * 0.012],
        s: [0.7, 1.7, 0.3],
      });
  // The aura follows the outline and goes past the point.
  if (!element && r < 4) return;
  const edge: Edge = [];
  for (let i = 0; i <= 14; i++) {
    const t = (i / 14) * 1.12;
    const j = shape.findIndex(([q]) => q >= Math.min(1, t));
    const [[a, ka], [b, kb]] = [shape[Math.max(0, j - 1)], shape[Math.max(1, j)]];
    const k = t >= 1 ? 0 : ka + ((kb - ka) * (t - a)) / Math.max(1e-3, b - a);
    edge.push([at(t), w * Math.max(0, k), curve * t * t]);
  }
  infuse(rig, bone, edge, c.glow, element ?? 'puro', 0.045 + w * 0.7, element ? 1 : 0.5);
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

/** The element around a stretch of something round, such as a staff or the limb of a bow. */
function wrap(rig: Rig, bone: string, e: ElementId, y0: number, y1: number, w: number, z = 0) {
  const edge: Edge = Array.from({ length: 9 }, (_, i) => [y0 + ((y1 - y0) * i) / 8, w, 0, z]);
  infuse(rig, bone, edge, ELEMENTS[e].color, e, 0.05 + w * 0.5);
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
        0.06 * big,
        v === 2 ? 0.16 : 0,
        c,
        r,
        [CLAYMORE, CLEAVER, ODACHI][v],
        e,
      );
      break;
    case 'asesino':
      for (const b of [right, left]) {
        guard(rig, b, 0.05, 0.1, c, r);
        blade(rig, b, 0.44 * big, 0.031, [0, 0.1, 0.13][v], c, r, [LEAF, FANG, KUKRI][v], e);
      }
      break;
    case 'tanque': {
      guard(rig, right, 0.09, 0.12, c, r);
      blade(rig, right, 0.76 * big, 0.04, 0, c, r, [LEAF, CLEAVER, CLAYMORE][v], e);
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
              [0, s * 0.02, 0],
              [0, s * L * 0.45, out - 0.035],
              [0, s * L * 0.85, v === 1 ? -0.09 : -0.055],
              [0, s * L, STRING],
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
                [0.018, s * 0.08, 0.018],
                [0.018, s * L * 0.45, out - 0.02],
                [0.01, s * L * 0.85, -0.04],
              ],
              0.007,
              0.007,
            ),
            G(c.glow),
          );
        if (r >= 3)
          for (let i = 0; i < 2; i++)
            rig.add(left, spike(0.13, 0.022, 0.03), M(c.trim), {
              p: [0, s * L * (0.4 + i * 0.25), out - 0.045 - i * 0.04],
              r: [s > 0 ? 0.7 : Math.PI - 0.7, 0, 0],
            });
      }
      rig.add(
        left,
        loft(
          [
            [-0.075, 0.018, 0.021],
            [-0.03, 0.0165, 0.0185],
            [0.03, 0.0165, 0.0185],
            [0.075, 0.018, 0.021],
          ],
          6,
          1,
        ),
        { color: mix(c.dark, '#1b1822', 0.4) },
      );
      if (e) {
        wrap(rig, left, e, 0.14, L * 0.85, 0.022, 0.045);
        wrap(rig, left, e, -L * 0.85, -0.14, 0.022, 0.045);
      }
      // In the hands of a hunter it can be drawn.
      if (rig.bones['string']) strung(rig, L, r >= 2 ? c.glow : '#d8d8e0');
      else
        rig.add(left, new BoxGeometry(0.004, L * 2, 0.004), G(r >= 2 ? c.glow : '#d8d8e0'), {
          p: [0, 0, STRING],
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
      if (e) wrap(rig, right, e, y - 0.12, y + 0.3, 0.055);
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
