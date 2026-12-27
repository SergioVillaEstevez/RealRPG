import { OctahedronGeometry, SphereGeometry, TorusGeometry } from 'three';
import { Hero, Item } from '../core/models';
import { fin, paletteOf, Palette } from './gear';
import { alpha, blot, both, cel, dusk, INK, mix, P, pen, steel } from './ink';
import { bust, facet, lock, loft, Paint, panel, Patch, Place, Rig, tube, V3 } from './kit';

/*
 * Hunters' bodies and clothes. Every garment is a smooth volume wrapped in a painting made
 * with the pen of the illustrations: seams, folds, trims and polish are drawn, not modelled.
 */
type G = CanvasRenderingContext2D;
type Ring = [y: number, rx: number, rz: number, dz?: number, dx?: number];

/* ---------- body ---------- */
const TORSO: Record<'a' | 'b', Ring[]> = {
  a: [
    [0.56, 0.05, 0.053],
    [0.53, 0.049, 0.052],
    [0.485, 0.085, 0.064],
    [0.446, 0.146, 0.086],
    [0.41, 0.162, 0.098],
    [0.35, 0.166, 0.11, 0.004],
    [0.24, 0.153, 0.107, 0.006],
    [0.12, 0.125, 0.092, 0.002],
    [0.02, 0.114, 0.084],
    [-0.08, 0.122, 0.092],
  ],
  b: [
    [0.56, 0.041, 0.044],
    [0.53, 0.04, 0.043],
    [0.475, 0.064, 0.054],
    [0.43, 0.118, 0.076],
    [0.35, 0.129, 0.09, 0.002],
    [0.24, 0.115, 0.086, 0.004],
    [0.12, 0.085, 0.072, 0.002],
    [0.05, 0.084, 0.071],
    [-0.08, 0.126, 0.098, -0.003],
  ],
};
const HIPS: Record<'a' | 'b', Ring[]> = {
  a: [
    [0.06, 0.115, 0.086],
    [-0.02, 0.128, 0.1],
    [-0.09, 0.118, 0.096],
    [-0.14, 0.066, 0.06],
  ],
  b: [
    [0.06, 0.1, 0.08],
    [-0.02, 0.143, 0.106, -0.004],
    [-0.09, 0.158, 0.112, -0.006],
    [-0.15, 0.08, 0.07],
  ],
};
const THIGH: Record<'a' | 'b', Ring[]> = {
  a: [
    [0.05, 0.072, 0.084],
    [-0.05, 0.079, 0.088],
    [-0.24, 0.062, 0.069],
    [-0.42, 0.045, 0.051],
    [-0.5, 0.042, 0.047],
  ],
  b: [
    [0.05, 0.08, 0.09],
    [-0.05, 0.088, 0.096],
    [-0.24, 0.067, 0.073],
    [-0.42, 0.045, 0.05],
    [-0.5, 0.041, 0.046],
  ],
};
const SHIN: Ring[] = [
  [0.03, 0.042, 0.047],
  [-0.1, 0.048, 0.056, -0.01],
  [-0.28, 0.034, 0.038, -0.004],
  [-0.44, 0.031, 0.035],
];
const ARM: Ring[] = [
  [0.045, 0.018, 0.022],
  [0.025, 0.044, 0.048],
  [-0.04, 0.05, 0.053],
  [-0.16, 0.039, 0.043],
  [-0.31, 0.033, 0.037],
];
/** Sleeve, rounded over the shoulder. */
const CUFF: Ring[] = [
  [0.056, 0.004, 0.006, 0, -0.012],
  [0.048, 0.034, 0.038, 0, -0.005],
  [0.02, 0.055, 0.058],
  [-0.04, 0.058, 0.061],
  [-0.16, 0.046, 0.05],
  [-0.3, 0.041, 0.045],
];
const FORE: Ring[] = [
  [0.02, 0.033, 0.037],
  [-0.06, 0.037, 0.041],
  [-0.18, 0.026, 0.03],
  [-0.245, 0.021, 0.025],
];
export const kin = (girl: boolean) => (girl ? 'b' : 'a');
const ringAt = (list: Ring[], y: number): Ring => {
  if (y >= list[0][0]) return [y, ...list[0].slice(1)] as unknown as Ring;
  const i = list.findIndex((r) => r[0] <= y);
  if (i < 0) return [y, ...list[list.length - 1].slice(1)] as unknown as Ring;
  const [a, b] = [list[i - 1], list[i]];
  const t = (a[0] - y) / (a[0] - b[0]);
  return [0, 1, 2, 3, 4].map((k) => (a[k] ?? 0) + ((b[k] ?? 0) - (a[k] ?? 0)) * t) as Ring;
};
/** The part of a limb between two heights, a little wider: that is what clothes are. */
const over = (list: Ring[], top: number, low: number, grow: number, flare = 0): Ring[] =>
  [top, ...list.map((r) => r[0]).filter((y) => y < top - 0.01 && y > low + 0.01), low].map((y) => {
    const r = ringAt(list, y);
    const e = grow + flare * ((top - y) / (top - low)) ** 2;
    return [y, r[1] + e, r[2] + e, r[3] ?? 0, r[4] ?? 0];
  });
/** How far forward the chest is at a point. */
const chestZ = (girl: boolean, x: number, y: number) => {
  const [, rx, rz, dz] = ringAt(TORSO[kin(girl)], y);
  const z = (dz ?? 0) + rz * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2));
  return girl ? bust(0.068)(x, y, z)[2] : z;
};
const chest = (girl: boolean, amp = 0.068) =>
  girl
    ? bust(amp)
    : (x: number, y: number, z: number): V3 => {
        // Two flat pectorals and the hollow between them.
        if (z <= 0) return [x, y, z];
        const k = Math.exp(-(((Math.abs(x) - 0.07) / 0.05) ** 2) - ((y - 0.33) / 0.06) ** 2);
        return [x, y, z + 0.016 * k];
      };
const seat =
  (girl: boolean) =>
  (x: number, y: number, z: number): V3 => {
    if (z >= 0) return [x, y, z];
    const k = Math.exp(-(((Math.abs(x) - 0.06) / 0.05) ** 2) - ((y + 0.085) / 0.055) ** 2);
    return [x, y, z - (girl ? 0.03 : 0.014) * k];
  };
const SIDES = ['L', 'R'] as const;

function hand(rig: Rig, side: 'L' | 'R', paint: Paint, grow = 0) {
  const m = side === 'R';
  const bone = 'fore' + side;
  const g = 1 + grow;
  rig.add(
    bone,
    loft(
      [
        [-0.225, 0.019 * g, 0.024 * g],
        [-0.255, 0.019 * g, 0.034 * g],
        [-0.29, 0.017 * g, 0.036 * g],
        [-0.306, 0.012 * g, 0.03 * g],
      ],
      12,
      2,
    ),
    paint,
    {},
    m,
  );
  for (let i = 0; i < 4; i++) {
    const z = 0.027 - i * 0.0175;
    const l = [0.92, 1, 0.96, 0.8][i];
    rig.add(
      bone,
      lock(
        [
          [0.004, -0.292, z],
          [0.007, -0.292 - 0.03 * l, z],
          [-0.007, -0.292 - 0.05 * l, z],
          [-0.024, -0.292 - 0.046 * l, z],
        ],
        0.0078 * g,
        0.0082 * g,
        4,
        5,
        0.7,
      ),
      paint,
      {},
      m,
    );
  }
  rig.add(
    bone,
    lock(
      [
        [-0.004, -0.244, 0.024],
        [-0.014, -0.272, 0.042],
        [-0.026, -0.298, 0.04],
      ],
      0.0095 * g,
      0.0095 * g,
      7,
      6,
      0.7,
    ),
    paint,
    {},
    m,
  );
}

/** Fitted dark suit, skin and bare hands: what every hunter wears underneath. */
export function hunterBody(
  rig: Rig,
  girl: boolean,
  skin: string,
  aura: string,
  suit: string,
  worn: { hands: boolean; feet: boolean },
) {
  const k = kin(girl);
  const flesh: Paint = { color: skin, kind: 'skin' };
  const base: Paint = {
    color: '#ffffff',
    map: rig.cloth(240, 200, (g, w, h) => {
      flat(g, w, h, suit);
      both2(g, w, () => {
        cel(
          g,
          `M-2 -6 L34 -6 L52 ${h * 0.3} L30 ${h * 0.52} L-2 ${h * 0.6}Z`,
          mix(suit, '#ffffff', 0.12),
          undefined,
          3,
        );
        pen(g, [52, h * 0.3], [72, h * 0.34], [w / 2, h * 0.3], 3, '#100e18', 0.8);
        pen(g, [30, h * 0.52], [44, h * 0.8], [34, h], 3, '#100e18', 0.6);
        pen(g, [0, 0], [0, h * 0.4], [0, h * 0.6], 3, aura, 1);
      });
    }),
  };
  rig.add('torso', tube(TORSO[k], 20, 2, chest(girl)), base);
  rig.add('hips', tube(HIPS[k], 20, 2, seat(girl)), { color: suit, ink: false });
  rig.add(
    'torso',
    loft(
      [
        [0.47, girl ? 0.04 : 0.049, girl ? 0.043 : 0.052],
        [0.63, girl ? 0.036 : 0.044, girl ? 0.038 : 0.047],
      ],
      16,
      2,
    ),
    flesh,
  );
  const leg = {
    color: '#ffffff',
    map: rig.cloth(180, 230, (g, w, h) => {
      flat(g, w, h, suit);
      // Lighter panel down the front with its seams, knee folds and a coloured side stripe.
      cel(
        g,
        `M${w * 0.4} -6 L${w * 0.66} -6 L${w * 0.63} ${h * 0.5} L${w * 0.57} ${h * 0.78} L${w * 0.43} ${h * 0.78} L${w * 0.38} ${h * 0.5}Z`,
        mix(suit, '#ffffff', 0.09),
        undefined,
        3,
      );
      pen(g, [w * 0.76, 0], [w * 0.8, h * 0.5], [w * 0.76, h], 12, '#15131f', 1);
      pen(g, [w * 0.765, 0], [w * 0.805, h * 0.5], [w * 0.765, h], 4, mix(aura, suit, 0.25), 1);
      for (const [x, y, d] of [
        [70, 0.86, 34],
        [84, 0.91, 40],
        [60, 0.1, 40],
        [104, 0.16, 26],
      ])
        pen(g, [x, h * y], [x + d * 0.5, h * y + 9], [x + d, h * y - 5], 4, '#14121d');
    }),
  };
  for (const s of SIDES) {
    const m = s === 'R';
    rig.add('thigh' + s, tube(THIGH[k], 16, 2), leg, {}, m);
    rig.add('shin' + s, tube(SHIN, 12, 2), { color: suit }, {}, m);
    const slim: Place = { s: girl ? [0.86, 1, 0.86] : 1 };
    rig.add('arm' + s, tube(ARM, 12, 2), { color: suit }, slim, m);
    rig.add('fore' + s, tube(FORE, 12, 2), { color: suit }, slim, m);
    if (!worn.hands) hand(rig, s, flesh, girl ? -0.08 : 0);
    // Straps on one thigh, with a pouch.
    if (s === 'L') {
      for (const y of [-0.13, -0.19])
        rig.add('thighL', tube(over(THIGH[k], y, y - 0.02, 0.005), 14, 1), { color: '#4a382e' });
      rig.add(
        'thighL',
        tube(
          [
            [-0.105, 0.012, 0.03],
            [-0.115, 0.018, 0.036],
            [-0.2, 0.017, 0.034],
            [-0.215, 0.01, 0.026],
          ],
          12,
          2,
        ),
        { color: '#5d4636' },
        { p: [girl ? 0.09 : 0.084, 0, 0.004] },
      );
    }
    if (!worn.feet) shoe(rig, s, '#1c1a26', '#1c1a26', null);
  }
}

/* ---------- painting ---------- */
const flat = (g: G, w: number, h: number, c: string) => {
  g.fillStyle = c;
  g.fillRect(-4, -4, w + 8, h + 8);
};
const dye = (g: G, w: number, h: number, c: string) => {
  const l = g.createLinearGradient(0, 0, 0, h);
  l.addColorStop(0, mix(c, '#ffffff', 0.1));
  l.addColorStop(0.4, c);
  l.addColorStop(1, dusk(c, 0.3));
  g.fillStyle = l;
  g.fillRect(-4, -4, w + 8, h + 8);
};
/** Draws both halves of a garment around its front. */
const both2 = (g: G, w: number, f: (side: 1 | -1) => void) => {
  g.save();
  g.translate(w / 2, 0);
  both(g, f);
  g.restore();
};
/** Metal edging: ink on both sides, colour in the middle, a spark of light. */
const edging = (g: G, d: string, w: number, c: string) => {
  const p = new Path2D(d);
  g.lineJoin = 'miter';
  g.strokeStyle = INK;
  g.lineWidth = w + 5;
  g.stroke(p);
  g.strokeStyle = c;
  g.lineWidth = w;
  g.stroke(p);
  g.save();
  g.translate(0, -w * 0.22);
  g.strokeStyle = alpha(mix(c, '#ffffff', 0.75), 0.7);
  g.lineWidth = w * 0.24;
  g.stroke(p);
  g.restore();
};
const plain = (map: Patch, metal = 0): Paint => ({ color: '#ffffff', map, metal });

/** Front of the jacket: dark core, plates on both sides, trims that grow with the rank. */
function jacket(g: G, w: number, h: number, c: Palette, r: number, girl: boolean) {
  const trim = r ? c.trim : mix(c.trim, c.plate, 0.35);
  const cup = girl ? 0.5 : 0.42;
  dye(g, w, h, c.dark);
  both2(g, w, (s) => {
    const tone = s > 0 ? mix(c.plate, '#ffffff', 0.08) : c.plate;
    // Chest plate, wrapping to the back.
    const top = `M34 -6 C26 ${h * 0.12} 20 ${h * 0.2} 12 ${h * 0.3} L14 ${h * cup} C52 ${h * (cup + 0.09)} 96 ${h * (cup + 0.05)} 128 ${h * (cup - 0.08)} C170 ${h * (cup - 0.16)} 200 ${h * 0.34} ${w / 2 + 6} ${h * 0.36} L${w / 2 + 6} -6Z`;
    cel(
      g,
      top,
      steel(g, 28, 0, 120, h * 0.56, tone),
      () => {
        blot(
          g,
          `M58 ${h * 0.1} C92 ${h * 0.05} 116 ${h * 0.1} 122 ${h * 0.2} C98 ${h * 0.14} 74 ${h * 0.18} 60 ${h * 0.28}Z`,
          'rgba(255,255,255,.3)',
        );
        pen(g, [40, h * 0.02], [70, h * 0.09], [150, h * 0.03], 4, INK);
        // Shoulder blades.
        pen(g, [w / 2 - 20, h * 0.08], [w / 2 - 70, h * 0.16], [w / 2 - 62, h * 0.34], 4, INK);
      },
      4,
    );
    edging(
      g,
      `M14 ${h * cup} C52 ${h * (cup + 0.09)} 96 ${h * (cup + 0.05)} 128 ${h * (cup - 0.08)} C170 ${h * (cup - 0.16)} 200 ${h * 0.34} ${w / 2 + 6} ${h * 0.36}`,
      r ? 6 : 3,
      trim,
    );
    edging(g, `M34 -6 C26 ${h * 0.12} 20 ${h * 0.2} 12 ${h * 0.3} L14 ${h * cup}`, r ? 5 : 3, trim);
    // Waist: overlapping bands, or plain seams on the first gear.
    for (let i = 0; i < 3; i++) {
      const y = h * (0.6 + i * 0.13);
      cel(
        g,
        `M${22 + i * 3} ${y} C60 ${y + 16} 92 ${y + 8} 124 ${y - 12} L122 ${y + h * 0.1} C92 ${y + h * 0.13} 60 ${y + h * 0.15} ${22 + i * 3} ${y + h * 0.1}Z`,
        steel(g, 20, y, 60, y + h * 0.15, i % 2 ? mix(c.dark, c.plate, 0.35) : tone),
        undefined,
        3.4,
      );
    }
    pen(g, [140, h * 0.42], [122, h * 0.72], [142, h], 5, INK, 0.7);
    pen(g, [w / 2, h * 0.4], [w / 2 - 4, h * 0.7], [w / 2, h], 8, INK, 1);
    pen(g, [w / 2 - 60, h * 0.42], [w / 2 - 40, h * 0.7], [w / 2 - 66, h], 4, INK, 0.7);
    if (r >= 2) {
      const y = h * (cup + 0.03);
      pen(g, [16, y + 8], [64, y + 60], [104, h * 0.86], 6, c.glow, 0.7);
    }
    if (r >= 4)
      pen(g, [w / 2 - 14, h * 0.05], [w / 2 - 60, h * 0.2], [w / 2 - 14, h * 0.34], 5, c.glow);
  });
  // Core with its fastening.
  g.save();
  g.translate(w / 2, 0);
  pen(g, [0, 0], [0, h * 0.5], [0, h], 4, INK, 1);
  for (let i = 0; i < 5; i++) {
    const y = h * (0.08 + i * 0.075);
    pen(g, [-9, y], [0, y + 5], [9, y], 3.4, trim, 0.5);
  }
  g.restore();
}
function sleeve(g: G, w: number, h: number, c: Palette, r: number) {
  dye(g, w, h, mix(c.dark, c.cloth, 0.45));
  for (const [x, y, d] of [
    [30, 0.6, 50],
    [104, 0.68, 60],
    [40, 0.82, 44],
    [112, 0.88, 50],
    [20, 0.94, 60],
  ])
    pen(g, [x, h * y], [x + d * 0.5, h * y + 12], [x + d, h * y - 6], 4, alpha(INK, 0.8));
  pen(g, [w * 0.75, 0], [w * 0.77, h * 0.5], [w * 0.75, h], 16, INK, 1);
  pen(g, [w * 0.75, 0], [w * 0.77, h * 0.5], [w * 0.75, h], 9, r ? c.trim : c.plate, 1);
  edging(g, `M-6 ${h * 0.52} L${w + 6} ${h * 0.52}`, 7, r ? c.trim : c.plate);
}
function gauntlet(g: G, w: number, h: number, c: Palette, r: number) {
  dye(g, w, h, c.dark);
  const o = w * 0.75;
  cel(
    g,
    `M${o - 66} -6 L${o + 60} -6 L${o + 42} ${h * 0.62} L${o} ${h * 0.94} L${o - 44} ${h * 0.62}Z`,
    steel(g, o - 50, 0, o + 40, h * 0.7, c.plate),
    () => {
      blot(
        g,
        `M${o + 6} 24 L${o + 34} 18 L${o + 24} ${h * 0.5} L${o + 8} ${h * 0.6}Z`,
        'rgba(255,255,255,.28)',
      );
      pen(g, [o - 60, h * 0.36], [o, h * 0.5], [o + 56, h * 0.36], 4, INK, 0.6);
      pen(g, [o - 50, h * 0.56], [o, h * 0.7], [o + 46, h * 0.56], 4, INK, 0.6);
    },
    4,
  );
  if (r >= 2) pen(g, [o, h * 0.12], [o + 3, h * 0.5], [o, h * 0.86], 8, c.glow);
  for (const y of [0.42, 0.72]) {
    pen(g, [-4, h * y], [w * 0.22, h * y + 6], [w * 0.5, h * y], 12, INK, 1);
    pen(g, [-4, h * y], [w * 0.22, h * y + 6], [w * 0.5, h * y], 7, '#5a4334', 1);
  }
  edging(g, `M-6 8 L${w + 6} 8`, 10, r ? c.trim : mix(c.trim, c.plate, 0.4));
  edging(g, `M-6 ${h - 8} L${w + 6} ${h - 8}`, 6, r ? c.trim : mix(c.trim, c.plate, 0.4));
}
function boot(g: G, w: number, h: number, c: Palette, r: number) {
  dye(g, w, h, mix(c.dark, '#1b1924', 0.4));
  const o = w / 2;
  cel(
    g,
    `M${o - 46} 8 C${o - 20} 24 ${o + 20} 24 ${o + 46} 8 L${o + 34} ${h * 0.6} L${o} ${h * 0.88} L${o - 34} ${h * 0.6}Z`,
    steel(g, o - 40, 0, o + 36, h * 0.6, c.plate),
    () => {
      blot(
        g,
        `M${o + 6} 34 L${o + 30} 28 L${o + 24} ${h * 0.5} L${o + 6} ${h * 0.66}Z`,
        'rgba(255,255,255,.28)',
      );
      pen(g, [o, 20], [o - 2, h * 0.5], [o, h * 0.86], 4, INK, 0.6);
    },
    4,
  );
  if (r >= 2) both2(g, w, () => pen(g, [40, 22], [36, h * 0.45], [6, h * 0.86], 5, c.glow));
  for (const y of [0.34, 0.66]) {
    for (const s of [-1, 1]) {
      pen(g, [o + s * 34, h * y], [o + s * 70, h * y + 8], [o + s * (o + 4), h * y], 13, INK, 1);
      pen(
        g,
        [o + s * 34, h * y],
        [o + s * 70, h * y + 8],
        [o + s * (o + 4), h * y],
        8,
        '#5a4334',
        1,
      );
    }
  }
  for (const y of [0.86, 0.92]) pen(g, [o - 60, h * y], [o, h * y + 12], [o + 60, h * y], 4, INK);
  edging(g, `M-6 9 L${w + 6} 9`, 11, r ? c.trim : mix(c.trim, c.plate, 0.4));
}
/** Coat tails or cape: cloth cut to a shape, with folds and a border. */
function cloak(
  g: G,
  w: number,
  h: number,
  o: {
    cloth: string;
    trim: string;
    hem: (x: number) => number;
    folds: number;
    glow?: string;
    crest?: string;
  },
) {
  const pts: P[] = [];
  for (let i = 0; i <= 80; i++) pts.push([5 + ((w - 10) * i) / 80, o.hem(i / 80) * (h - 10)]);
  const line = (dx: number, dy: number) =>
    pts
      .map(([x, y], i) => `${i ? 'L' : 'M'}${w / 2 + (x - w / 2) * (1 - (dx * 2) / w)} ${y - dy}`)
      .join(' ');
  const shape = `M5 -6 ${line(0, 0).replace('M', 'L')} L${w - 5} -6Z`;
  const l = g.createLinearGradient(0, 0, 0, h);
  l.addColorStop(0, dusk(o.cloth, 0.3));
  l.addColorStop(0.3, o.cloth);
  l.addColorStop(1, mix(o.cloth, '#ffffff', 0.12));
  cel(
    g,
    shape,
    l,
    () => {
      for (let i = 1; i < o.folds; i++) {
        const x = (w * i) / o.folds;
        const lean = (x - w / 2) * 0.12;
        const end = o.hem(i / o.folds) * h;
        // Each fold: a wedge of shadow and a line.
        g.fillStyle = alpha(dusk(o.cloth, 0.62), 0.75);
        g.beginPath();
        g.moveTo(x - 2, h * 0.04);
        g.quadraticCurveTo(x + lean * 0.4, h * 0.5, x + lean + w / o.folds / 2.2, end);
        g.lineTo(x + lean - 4, end);
        g.fill();
        pen(g, [x, h * 0.03], [x + lean * 0.4, h * 0.5], [x + lean, end - 8], 4, INK, 0.6);
      }
      g.lineJoin = 'miter';
      const border = `M16 -6 ${line(12, 15).replace('M', 'L')} L${w - 16} -6`;
      g.strokeStyle = INK;
      g.lineWidth = 13;
      g.stroke(new Path2D(border));
      g.strokeStyle = o.glow ?? o.trim;
      g.lineWidth = 7;
      g.stroke(new Path2D(border));
      if (o.crest)
        both2(g, w, () => {
          for (let i = 0; i < 3; i++) {
            const y = h * (0.24 + i * 0.09);
            cel(
              g,
              `M10 ${y + 40} C40 ${y + 20} 76 ${y - 14} ${128 - i * 22} ${y - 26} C96 ${y + 16} 54 ${y + 48} 10 ${y + 64}Z`,
              o.crest!,
              undefined,
              4,
            );
          }
        });
    },
    7,
  );
}

/* ---------- pieces ---------- */
function shoe(rig: Rig, s: 'L' | 'R', main: string, cap: string, c: Palette | null) {
  const m = s === 'R';
  const bone = 'shin' + s;
  const g = c ? 1.08 : 1;
  const floor = 0.472;
  const up: Place = { r: [Math.PI / 2, 0, 0] };
  // The foot runs along its length; after turning it, "forward" of the tube points to the ground.
  const foot = (list: [number, number, number][], pad: number) =>
    tube(
      list.map(([z, x, y]): Ring => [z, (x + pad) * g, (y + pad) * g, floor - y * g]).reverse(),
      18,
      4,
      (x, y, z) => [x, y, Math.min(z, floor)],
    );
  rig.add(
    bone,
    foot(
      [
        [-0.062, 0.006, 0.02],
        [-0.048, 0.029, 0.048],
        [0.0, 0.036, 0.066],
        [0.05, 0.038, 0.045],
        [0.1, 0.041, 0.031],
        [0.14, 0.035, 0.025],
        [0.158, 0.026, 0.02],
        [0.166, 0.013, 0.012],
        [0.168, 0.001, 0.002],
      ],
      0,
    ),
    { color: main, metal: 0.25 },
    up,
    m,
  );
  if (c)
    rig.add(
      bone,
      foot(
        [
          [0.088, 0.043, 0.035],
          [0.13, 0.0395, 0.029],
          [0.156, 0.03, 0.022],
          [0.169, 0.016, 0.013],
          [0.172, 0.001, 0.002],
        ],
        0,
      ),
      { color: cap, metal: 1 },
      up,
      m,
    );
  // Sole with a low heel.
  rig.add(
    bone,
    loft(
      [
        [-0.482, 0.04 * g, 0.12 * g, 0.054],
        [-0.466, 0.04 * g, 0.12 * g, 0.054],
      ],
      18,
      1,
    ),
    { color: '#0f0e15' },
    {},
    m,
  );
}
const metal = (color: string): Paint => ({ color, metal: 1 });
const lamp = (color: string): Paint => ({ color, glow: 1 });
const gem = (s: number) => facet(new OctahedronGeometry(s));

/** `puff` is how far the hair stands off the head: crowns sit on top of it. */
export function addArmor(rig: Rig, item: Item, girl = false, puff = 0.012) {
  const c = paletteOf(item);
  const r = item.rank;
  const v = item.variant % 3;
  const k = kin(girl);
  const trim = r ? c.trim : mix(c.trim, c.plate, 0.4);
  const arm: Place = { s: girl ? [0.86, 1, 0.86] : 1 };
  switch (item.slot) {
    case 'pecho': {
      rig.add(
        'torso',
        tube(over(TORSO[k], 0.468, -0.03, 0.009), 28, 3, chest(girl, 0.07)),
        plain(
          rig.cloth(500, 380, (g, w, h) => jacket(g, w, h, c, r, girl)),
          r ? 0.8 : 0.25,
        ),
      );
      // Standing collar, open at the throat.
      const n = girl ? 0.84 : 1;
      rig.add(
        'torso',
        tube(
          [
            [0.565, 0.079 * n, 0.082 * n, -0.004],
            [0.52, 0.068 * n, 0.068 * n],
            [0.462, 0.094 * n, 0.078 * n],
          ],
          18,
          2,
          (x, y, z) => [x, y - (z > 0 ? z * 0.32 : 0), z],
        ),
        {
          ...plain(
            rig.cloth(240, 90, (g, w, h) => {
              const d = `M-6 6 L${w * 0.36} 6 L${w * 0.47} ${h + 6} L-6 ${h + 6}Z`;
              const e = `M${w + 6} 6 L${w * 0.64} 6 L${w * 0.53} ${h + 6} L${w + 6} ${h + 6}Z`;
              for (const p of [d, e]) cel(g, p, mix(c.dark, c.plate, 0.25), undefined, 5);
              edging(g, `M-6 10 L${w * 0.35} 10 L${w * 0.455} ${h}`, 6, trim);
              edging(g, `M${w + 6} 10 L${w * 0.65} 10 L${w * 0.545} ${h}`, 6, trim);
            }),
          ),
          ink: false,
        },
      );
      if (r >= 2) {
        const y = girl ? 0.385 : 0.36;
        rig.add('torso', gem(0.022), lamp(c.glow), {
          p: [0, y, chestZ(girl, 0, y) + 0.016],
          s: [0.8, 1.5, 0.5],
        });
        rig.add('torso', gem(0.029), metal(c.trim), {
          p: [0, y, chestZ(girl, 0, y) + 0.009],
          s: [0.85, 1.55, 0.3],
        });
      }
      const cuff = rig.cloth(200, 220, (g, w, h) => sleeve(g, w, h, c, r));
      const plate = rig.cloth(240, 150, (g, w, h) => {
        // Lower edge cut in three points.
        const d = `M-6 -6 L${w + 6} -6 L${w + 6} ${h * 0.66} C${w * 0.92} ${h * 0.7} ${w * 0.86} ${h * 0.94} ${w * 0.75} ${h * 0.97} C${w * 0.64} ${h * 0.94} ${w * 0.58} ${h * 0.7} ${w * 0.5} ${h * 0.66} C${w * 0.42} ${h * 0.7} ${w * 0.34} ${h * 0.7} ${w * 0.25} ${h * 0.68} L-6 ${h * 0.66}Z`;
        cel(
          g,
          d,
          steel(g, w * 0.5, 0, w * 0.86, h, c.plate),
          () => {
            blot(
              g,
              `M${w * 0.56} ${h * 0.3} C${w * 0.62} ${h * 0.16} ${w * 0.76} ${h * 0.14} ${w * 0.84} ${h * 0.26} C${w * 0.76} ${h * 0.26} ${w * 0.66} ${h * 0.32} ${w * 0.6} ${h * 0.5}Z`,
              'rgba(255,255,255,.34)',
            );
          },
          5,
        );
        edging(
          g,
          `M${w + 6} ${h * 0.58} C${w * 0.92} ${h * 0.62} ${w * 0.86} ${h * 0.84} ${w * 0.75} ${h * 0.87} C${w * 0.64} ${h * 0.84} ${w * 0.58} ${h * 0.62} ${w * 0.5} ${h * 0.58} C${w * 0.42} ${h * 0.62} ${w * 0.34} ${h * 0.62} ${w * 0.25} ${h * 0.6} L-6 ${h * 0.58}`,
          8,
          trim,
        );
        if (r >= 3)
          blot(
            g,
            `M${w * 0.75} ${h * 0.4} L${w * 0.79} ${h * 0.55} L${w * 0.75} ${h * 0.7} L${w * 0.71} ${h * 0.55}Z`,
            c.glow,
          );
      });
      for (const s of SIDES) {
        const m = s === 'R';
        const bone = 'arm' + s;
        rig.add(bone, tube(CUFF, 16, 3), plain(cuff), arm, m);
        // The left shoulder is the armoured one; the other gets its plate with rank.
        const big = m ? 0.86 : 1.06;
        const layers = m ? (r ? 1 + Math.floor(r / 3) : 0) : 1 + Math.floor((r + 1) / 2.5);
        for (let i = layers - 1; i >= 0; i--)
          rig.add(
            bone,
            tube(
              [
                [0.062, 0.004, 0.004, 0, -0.012],
                [0.052, 0.04, 0.044, 0, -0.006],
                [0.018, 0.071, 0.076],
                [-0.03, 0.082, 0.086, 0, 0.003],
                [-0.088, 0.083, 0.086, 0, 0.008],
              ],
              20,
              2,
            ),
            { ...plain(plate, r ? 1 : 0.3), ink: false },
            {
              p: [0.008 + i * 0.002, 0.012 - i * 0.052, 0],
              r: [0, 0, 0.14 - i * 0.05],
              s: big * (1 - i * 0.1) * (girl ? 0.8 : 1),
            },
            m,
          );
        const n = Math.max(0, [0, 0, 1, 2, 2, 3][r] - (m ? 1 : 0));
        for (let i = 0; i < n; i++) {
          const L = (0.11 + r * 0.018 - i * 0.03) * (girl ? 0.85 : 1);
          const o = (girl ? 0.8 : 1) * big;
          const x = (0.035 + i * 0.026) * o;
          const y = (0.062 - i * 0.03) * o;
          const lean = v === 1 ? 1.1 : v === 2 ? 0.45 : 0.8;
          rig.add(
            bone,
            fin(
              [
                [x - 0.012, y - 0.02, -0.005],
                [x + L * lean * 0.3, y + L * 0.45, -0.03],
                [x + L * lean * 0.55, y + L, -0.07],
              ],
              0.017,
              0.007,
            ),
            r === 5 && i === 0 ? lamp(c.glow) : metal(c.trim),
            {},
            m,
          );
        }
      }
      belt(rig, girl, r ? c.trim : '#b9a77c');
      if (r >= 1) hipPlates(rig, girl, c, r);
      break;
    }
    case 'casco': {
      // Crowns instead of pots: the hair is part of the character.
      const band = (y: number, dip: number): V3[] => {
        const x = 0.127 + puff * 0.4;
        const z = 0.127 + puff * 0.65;
        return [
          [-x, y - 0.03, -0.02],
          [-x * 0.84, y + 0.006, z * 0.6],
          [0, y - dip, z],
          [x * 0.84, y + 0.006, z * 0.6],
          [x, y - 0.03, -0.02],
        ];
      };
      rig.add('head', lock(band(0.196, 0.012), 0.011, 0.006, 18, 8, 0.75), metal(trim));
      if (r >= 1)
        rig.add('head', lock(band(0.213, 0.006), 0.005, 0.005, 18, 6, 0.75), metal(c.plate));
      // Wings over the ears.
      const blades = 2 + Math.floor(r / 2);
      rig.pair('head', new SphereGeometry(0.019, 14, 10), r >= 2 ? lamp(c.glow) : metal(trim), {
        p: [0.13 + puff * 0.4, 0.155, -0.012],
        s: [0.5, 1, 1],
      });
      for (let i = 0; i < blades; i++) {
        const L = 0.1 + r * 0.018 - i * 0.024;
        const up = v === 1 ? 0.35 : v === 2 ? 1.25 : 0.8;
        rig.pair(
          'head',
          fin(
            [
              [0.136, 0.15 - i * 0.012, 0.004],
              [0.15 + i * 0.006, 0.165 + L * up * 0.4 - i * 0.026, -0.03 - L * 0.4],
              [0.158 + i * 0.012, 0.16 + L * up - i * 0.03, -0.05 - L * (1.35 - up * 0.5)],
            ],
            0.019 - i * 0.002,
            0.004,
          ),
          i % 2 ? metal(c.plate) : metal(trim),
        );
      }
      if (r >= 2) {
        rig.add('head', gem(0.015), lamp(c.glow), {
          p: [0, 0.192, 0.135 + puff * 0.65],
          s: [0.8, 1.6, 0.6],
        });
        // Horns rising out of the hair.
        const L = 0.08 + r * 0.024;
        rig.pair(
          'head',
          fin(
            [
              [0.062, 0.232, 0.066],
              [0.098 + (v === 1 ? 0.03 : 0), 0.25 + L * 0.5, 0.05],
              [v === 2 ? 0.12 : 0.082, 0.25 + L, v === 1 ? -0.05 : 0.02],
            ],
            0.015,
            0.012,
          ),
          r === 5 ? lamp(c.glow) : metal(c.trim),
        );
      }
      if (r >= 4)
        for (const x of [-0.034, 0, 0.034])
          rig.add(
            'head',
            fin(
              [
                [x, 0.2, 0.128 + puff * 0.65 - Math.abs(x) * 0.3],
                [x * 1.3, 0.235, 0.13 + puff * 0.65 - Math.abs(x) * 0.3],
                [x * 1.7, x ? 0.262 : 0.29, 0.115 + puff * 0.65],
              ],
              0.01,
              0.005,
            ),
            metal(c.trim),
          );
      break;
    }
    case 'guantes': {
      const map = rig.cloth(200, 210, (g, w, h) => gauntlet(g, w, h, c, r));
      for (const s of SIDES) {
        const m = s === 'R';
        const bone = 'fore' + s;
        rig.add(
          bone,
          tube(
            [
              [0.012, 0.056, 0.06],
              [-0.03, 0.047, 0.051],
              [-0.1, 0.043, 0.047],
              [-0.19, 0.032, 0.036],
              [-0.238, 0.033, 0.037],
            ],
            18,
            3,
          ),
          plain(map, r ? 0.9 : 0.25),
          arm,
          m,
        );
        hand(rig, s, { color: mix(c.dark, '#1a1822', 0.4), metal: 0.2 }, girl ? 0.02 : 0.1);
        for (let i = 0; i < [0, 1, 1, 2, 2, 3][r]; i++) {
          const L = 0.09 + r * 0.012 - i * 0.02;
          rig.add(
            bone,
            fin(
              [
                [0.038, -0.09 - i * 0.045, -0.012],
                [0.058, -0.06 - i * 0.045 + L * 0.3, -0.04],
                [0.072, -0.08 - i * 0.045 + L, -0.075],
              ],
              0.015,
              0.005,
            ),
            r === 5 && i === 0 ? lamp(c.glow) : metal(c.trim),
            arm,
            m,
          );
        }
      }
      break;
    }
    case 'botas': {
      const map = rig.cloth(220, 260, (g, w, h) => boot(g, w, h, c, r));
      const guard = rig.cloth(130, 150, (g, w, h) => {
        const d = `M${w / 2} 6 L${w - 8} ${h * 0.24} L${w - 20} ${h * 0.7} L${w / 2} ${h - 8} L20 ${h * 0.7} L8 ${h * 0.24}Z`;
        cel(g, d, steel(g, 12, 0, w * 0.8, h, c.plate), undefined, 7);
        blot(
          g,
          `M${w * 0.54} 24 L${w * 0.8} ${h * 0.3} L${w * 0.74} ${h * 0.62} L${w * 0.54} ${h * 0.76}Z`,
          'rgba(255,255,255,.26)',
        );
        edging(
          g,
          `M${w / 2} 16 L${w - 18} ${h * 0.28} L${w - 28} ${h * 0.67} L${w / 2} ${h - 20} L28 ${h * 0.67} L18 ${h * 0.28}Z`,
          6,
          c.trim,
        );
      });
      for (const s of SIDES) {
        const m = s === 'R';
        const bone = 'shin' + s;
        rig.add(
          bone,
          tube(
            [
              [0.0, 0.061, 0.068, -0.002],
              [-0.05, 0.056, 0.064, -0.006],
              [-0.13, 0.053, 0.062, -0.01],
              [-0.28, 0.04, 0.045, -0.004],
              [-0.36, 0.037, 0.043],
              [-0.42, 0.039, 0.048, 0.003],
            ],
            18,
            3,
          ),
          plain(map, r ? 0.8 : 0.2),
          {},
          m,
        );
        shoe(rig, s, mix(c.dark, '#1b1924', 0.4), trim, c);
        // Knee guard: a shell with a point.
        rig.add(
          bone,
          tube(
            [
              [0.085, 0.004, 0.006],
              [0.055, 0.03, 0.018],
              [0.01, 0.045, 0.028],
              [-0.03, 0.03, 0.02],
              [-0.06, 0.004, 0.006],
            ],
            14,
            2,
          ),
          metal(r ? c.plate : mix(c.plate, c.dark, 0.3)),
          { p: [0, 0.004, 0.05] },
          m,
        );
        if (r >= 1)
          rig.add(
            bone,
            fin(
              [
                [0, -0.05, 0.072],
                [0, 0.02, 0.088],
                [0, 0.115, 0.076],
              ],
              0.009,
              0.007,
            ),
            r >= 4 ? lamp(c.glow) : metal(c.trim),
            {},
            m,
          );
        if (r >= 2)
          rig.add(
            'thigh' + s,
            panel(
              (u, t) => {
                const a = 0.25 + (u - 0.5) * 1.9;
                const y = -0.17 - t * 0.2;
                const [, rx, rz, dz] = ringAt(THIGH[k], y);
                return [Math.sin(a) * (rx + 0.012), y, (dz ?? 0) + Math.cos(a) * (rz + 0.012)];
              },
              12,
              6,
            ),
            { ...plain(guard, 1), ink: false },
            {},
            m,
          );
        if (r >= 3)
          rig.add(
            bone,
            fin(
              [
                [0.048, -0.1, -0.01],
                [0.072, -0.05, -0.04],
                [0.09, 0.03 + r * 0.012, -0.08],
              ],
              0.016,
              0.005,
            ),
            metal(c.trim),
            {},
            m,
          );
      }
      break;
    }
    case 'capa': {
      const long = 0.74 + r * 0.07;
      const wide = 0.2 + r * 0.026;
      const hem = (u: number) => {
        const t = Math.abs(u * 2 - 1);
        const cut = v === 1 ? (1 - t) * 0.24 : v === 2 ? t * 0.16 : 0.03;
        const teeth =
          r >= 2 ? Math.abs(((u * (v === 2 ? 5 : 7)) % 1) - 0.5) * (0.12 + r * 0.03) : 0;
        return 1 - cut - teeth;
      };
      const map = rig.cloth(500, 420, (g, w, h) =>
        cloak(g, w, h, {
          cloth: c.cloth,
          trim,
          glow: r >= 3 ? c.glow : undefined,
          hem,
          folds: 9,
          crest: r >= 2 ? (r >= 3 ? c.glow : c.trim) : undefined,
        }),
      );
      rig.add(
        'torso',
        panel(
          (u, t) => {
            const x = u * 2 - 1;
            const fold = Math.cos(u * Math.PI * 9) * 0.02 * (0.15 + t);
            const w = 0.135 + (wide - 0.135) * Math.pow(t, 0.8);
            const back = -0.1 - 0.075 * Math.sin(Math.min(1, t * 1.5) * Math.PI * 0.5) - t * 0.1;
            return [x * w, 0.5 - t * long, back + x * x * 0.07 * (1 - t * 0.6) + fold];
          },
          36,
          16,
        ),
        { ...plain(map), sway: 0.8, ink: false },
      );
      // Mantle over the shoulders and a clasp.
      rig.add(
        'torso',
        tube(
          [
            [0.55, 0.074, 0.078, -0.014],
            [0.51, 0.09, 0.086, -0.014],
            [0.47, 0.13, 0.098, -0.02],
            [0.425, 0.158, 0.106, -0.028],
          ],
          22,
          2,
          (x, y, z) => [x * (girl ? 0.84 : 1), y - Math.max(0, z) * 0.35, z],
        ),
        {
          ...plain(
            rig.cloth(240, 100, (g, w, h) => {
              cel(
                g,
                `M-6 -6 L${w * 0.44} -6 L${w * 0.4} ${h * 0.7} L${w * 0.3} ${h - 5} L-6 ${h * 0.86}Z`,
                c.cloth,
                undefined,
                6,
              );
              cel(
                g,
                `M${w + 6} -6 L${w * 0.56} -6 L${w * 0.6} ${h * 0.7} L${w * 0.7} ${h - 5} L${w + 6} ${h * 0.86}Z`,
                c.cloth,
                undefined,
                6,
              );
              for (const [a, b, d, e] of [
                [-6, 0.3, 0.4, 0.44],
                [w + 6, 0.7, 0.6, 0.56],
              ])
                edging(
                  g,
                  `M${a} ${h * 0.76} L${w * b} ${h * 0.86} L${w * d} ${h * 0.62} L${w * e} -6`,
                  6,
                  trim,
                );
            }),
          ),
          ink: false,
        },
      );
      if (r >= 4)
        for (let i = 0; i < 17; i++) {
          const a = Math.PI / 2 + ((i + 0.5) / 17) * Math.PI;
          const x = Math.sin(a) * 0 + Math.cos(a + Math.PI / 2) * -0.125 * (girl ? 0.84 : 1);
          const z = -0.02 - Math.abs(Math.sin(a + Math.PI / 2)) * 0.09;
          rig.add(
            'torso',
            lock(
              [
                [x * 0.7, 0.505, z * 0.7],
                [x * 1.12, 0.53 - (i % 2) * 0.012, z * 1.25],
                [x * 1.35, 0.455 - (i % 3) * 0.015, z * 1.6],
              ],
              0.026,
              0.018,
              5,
              4,
              0.02,
            ),
            { color: r === 5 ? '#1c1a28' : '#efe6d6' },
          );
        }
      break;
    }
    case 'reliquia': {
      rig.add(
        'relic',
        v === 1
          ? new SphereGeometry(0.045, 20, 14)
          : facet(new OctahedronGeometry(0.052, v === 2 ? 1 : 0)),
        lamp(c.glow),
        { s: v === 0 ? [0.8, 1.5, 0.8] : 1 },
      );
      for (let i = 0; i <= Math.min(2, r >> 1); i++)
        rig.add('relic', new TorusGeometry(0.085 + i * 0.026, 0.0045, 4, 28), metal(c.trim), {
          r: [i * 1.1 + 0.5, i * 0.8, 0],
        });
      if (r >= 3)
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2;
          rig.add('relic', gem(0.013), lamp(c.glow), {
            p: [Math.cos(a) * 0.15, Math.sin(a) * 0.15, 0],
            s: [1, 2, 1],
          });
        }
      break;
    }
  }
}

function belt(rig: Rig, girl: boolean, buckle: string) {
  const hips = HIPS[kin(girl)];
  const leather = rig.cloth(240, 34, (g, w, h) => {
    dye(g, w, h, '#4a382e');
    for (const y of [5, h - 5]) pen(g, [0, y], [w / 2, y], [w, y], 3, INK, 1);
    for (let i = 0; i < 12; i++) blot(g, `M${i * 20 + 8} 14 l5 0 l0 5 l-5 0Z`, buckle);
  });
  rig.add('hips', tube(over(hips, 0.056, 0.016, 0.018), 20, 2), plain(leather, 0.2));
  // A second one, loose and slanted.
  rig.add(
    'hips',
    tube(over(hips, 0.018, -0.012, 0.024), 20, 2, (x, y, z) => [x, y - 0.03 + x * 0.32, z]),
    plain(leather, 0.2),
  );
  const [, , z] = ringAt(hips, 0.036);
  rig.add('hips', gem(0.026), metal(buckle), { p: [0, 0.036, z + 0.022], s: [1.1, 1, 0.35] });
}
function hipPlates(rig: Rig, girl: boolean, c: Palette, r: number) {
  const len = 0.15 + r * 0.022;
  const map = rig.cloth(150, 200, (g, w, h) => {
    const d = `M8 6 L${w - 8} 6 L${w - 16} ${h * 0.58} L${w / 2} ${h - 8} L16 ${h * 0.58}Z`;
    cel(
      g,
      d,
      steel(g, 14, 0, w * 0.8, h * 0.8, c.plate),
      () => {
        blot(
          g,
          `M${w * 0.54} 26 L${w * 0.8} 26 L${w * 0.72} ${h * 0.52} L${w * 0.54} ${h * 0.7}Z`,
          'rgba(255,255,255,.28)',
        );
        pen(g, [w / 2, 10], [w / 2, h * 0.4], [w / 2, h * 0.86], 4, INK, 0.6);
        if (r >= 2) blot(g, `M${w / 2} ${h * 0.3} l12 22 l-12 26 l-12 -26Z`, c.glow);
      },
      8,
    );
    edging(
      g,
      `M18 14 L${w - 18} 14 L${w - 25} ${h * 0.56} L${w / 2} ${h - 24} L25 ${h * 0.56}Z`,
      7,
      c.trim,
    );
  });
  const hips = HIPS[kin(girl)];
  for (const s of [1, -1])
    for (const [mid, span, k] of [
      [1.72, 0.62, 1],
      [0.86, 0.42, 0.72],
    ])
      rig.add(
        'hips',
        panel(
          (u, t) => {
            const a = s * (mid + (0.5 - u) * span * 2 * (1 - t * 0.12));
            const y = 0.03 - t * len * k;
            const [, rx, rz, dz] = ringAt(hips, y);
            const e = 0.034 + t * 0.035;
            return [Math.sin(a) * (rx + e), y, (dz ?? 0) + Math.cos(a) * (rz + e)];
          },
          12,
          8,
        ),
        { ...plain(map, 1), ink: false },
      );
}

/* ---------- what sets each class apart ---------- */
interface Coat {
  cloth: string;
  len: number;
  /** How far round it goes: 1 is half a turn. */
  span: number;
  hem: (u: number) => number;
}
const tail = (n: number, deep: number) => (u: number) =>
  1 - deep * Math.abs(Math.cos(u * Math.PI * n)) - 0.02;
export function outfit(rig: Rig, hero: Hero, chestItem?: Item) {
  const aura = hero.look.aura;
  const girl = hero.look.body === 'b';
  const c = chestItem ? paletteOf(chestItem) : null;
  const own = c ? mix(c.cloth, c.dark, 0.25) : '#2a2738';
  const coats: Record<Hero['cls'], Coat> = {
    guerrero: { cloth: own, len: 0.46, span: 1.25, hem: tail(2, 0.3) },
    asesino: { cloth: mix(own, '#14121f', 0.45), len: 0.62, span: 1.3, hem: tail(3, 0.42) },
    mago: { cloth: '#33286b', len: 0.8, span: 1.55, hem: tail(4, 0.14) },
    sanador: { cloth: '#eceaf4', len: 0.78, span: 1.55, hem: tail(5, 0.1) },
    tanque: { cloth: own, len: 0.4, span: 1.4, hem: tail(4, 0.2) },
    arquero: {
      cloth: mix(own, '#1f4a3a', 0.5),
      len: 0.6,
      span: 1.3,
      // Long on one side only.
      hem: (u) => 0.52 + 0.46 * u - 0.1 * Math.abs(Math.cos(u * Math.PI * 4)),
    },
  };
  const o = coats[hero.cls];
  const hips = HIPS[kin(girl)];
  const map = rig.cloth(500, 380, (g, w, h) =>
    cloak(g, w, h, {
      cloth: o.cloth,
      trim: c?.trim ?? '#a99a78',
      glow: aura,
      hem: o.hem,
      folds: 11,
    }),
  );
  rig.add(
    'hips',
    panel(
      (u, t) => {
        const a = Math.PI + (0.5 - u) * Math.PI * o.span;
        const y = 0.03 - t * o.len;
        const [, rx, rz, dz] = ringAt(hips, Math.max(y, -0.09));
        const e = 0.022 + t * 0.085 * (0.6 + o.len) + Math.cos(u * Math.PI * 11 * 2) * 0.012 * t;
        return [Math.sin(a) * (rx + e), y, (dz ?? 0) + Math.cos(a) * (rz + e) - t * 0.04];
      },
      54,
      14,
    ),
    { ...plain(map), sway: 0.3, ink: false },
  );
  if (!c) belt(rig, girl, '#b9a77c');

  if (hero.cls === 'mago' || hero.cls === 'sanador') {
    // Stole: two long bands falling over the chest.
    const cloth = hero.cls === 'mago' ? '#4a3c94' : '#f4f2fa';
    const band = rig.cloth(90, 380, (g, w, h) => {
      cel(
        g,
        `M5 -6 L${w - 5} -6 L${w - 5} ${h - 40} L${w / 2} ${h - 6} L5 ${h - 40}Z`,
        cloth,
        () => {
          pen(g, [w * 0.3, 0], [w * 0.36, h * 0.5], [w * 0.28, h * 0.9], 4, alpha(INK, 0.6));
          edging(
            g,
            `M14 -6 L14 ${h - 46} L${w / 2} ${h - 20} L${w - 14} ${h - 46} L${w - 14} -6`,
            6,
            c?.trim ?? '#d9b765',
          );
          blot(g, `M${w / 2} ${h - 130} l13 26 l-13 30 l-13 -30Z`, aura);
        },
        8,
      );
    });
    for (const s of [1, -1])
      rig.add(
        'torso',
        panel(
          (u, t) => {
            const y = 0.485 - t * 0.7;
            const mid = 0.066 + (girl ? -0.012 : 0) + t * 0.022;
            const x = s * (mid + (0.5 - u) * s * 0.058);
            const z =
              y > -0.02
                ? chestZ(girl, x, Math.min(y, 0.44))
                : chestZ(girl, x, -0.02) + (-0.02 - y) * 0.16;
            return [x, y, z + 0.022 - (y > 0.44 ? (y - 0.44) * 0.7 : 0)];
          },
          6,
          26,
        ),
        { ...plain(band), sway: 0.16, ink: false },
      );
  }
  if (hero.cls === 'asesino') {
    const cloth = mix(aura, '#1a1230', 0.4);
    rig.add(
      'torso',
      tube(
        [
          [0.575, 0.07, 0.074, 0.004],
          [0.545, 0.093, 0.094, 0.008],
          [0.505, 0.1, 0.1, 0.01],
          [0.46, 0.086, 0.082, 0.006],
        ],
        20,
        2,
        (x, y, z) => [x * (girl ? 0.88 : 1), y - (z > 0 ? z * 0.22 : 0), z],
      ),
      plain(
        rig.cloth(240, 90, (g, w, h) => {
          dye(g, w, h, cloth);
          for (let i = 0; i < 6; i++)
            pen(
              g,
              [i * 44 - 30, 14 + (i % 3) * 20],
              [i * 44 + 30, 40 + (i % 2) * 26],
              [i * 44 + 90, 20 + (i % 3) * 18],
              5,
              dusk(cloth, 0.75),
            );
        }),
      ),
    );
    const strip = rig.cloth(80, 300, (g, w, h) =>
      cloak(g, w, h, { cloth, trim: aura, glow: aura, hem: (u) => 1 - u * 0.24, folds: 3 }),
    );
    for (const s of [1, -1])
      rig.add(
        'torso',
        panel(
          (u, t) => [
            s * (0.03 + t * 0.13) + (u - 0.5) * 0.085,
            0.53 - t * (0.6 + s * 0.08),
            -0.085 - Math.sin(t * 2.2) * 0.15 - (u - 0.5) * s * 0.03,
          ],
          5,
          16,
        ),
        { ...plain(strip), sway: 1, ink: false },
      );
  }
  if (hero.cls === 'arquero') {
    rig.add(
      'torso',
      tube(
        [
          [0.24, 0.05, 0.04],
          [0.21, 0.046, 0.036],
          [-0.18, 0.038, 0.03],
          [-0.2, 0.01, 0.01],
        ],
        14,
        2,
      ),
      plain(
        rig.cloth(160, 200, (g, w, h) => {
          dye(g, w, h, '#5a3f2a');
          for (const y of [0.1, 0.5, 0.86])
            edging(g, `M-6 ${h * y} L${w + 6} ${h * y}`, 8, c?.trim ?? '#c9b27a');
        }),
      ),
      { p: [-0.05, 0.27, -0.15], r: [0, 0, -0.4] },
    );
    for (let i = 0; i < 5; i++)
      rig.add(
        'torso',
        fin(
          [
            [0, 0, 0],
            [0, 0.05, 0],
            [0, 0.11, 0],
          ],
          0.015,
          0.003,
        ),
        { color: i % 2 ? '#eef2f8' : aura },
        { p: [0.028 + i * 0.017, 0.485 - i * 0.012, -0.15 + (i % 2) * 0.02], r: [0, 0.6, -0.4] },
      );
  }
  if (hero.cls === 'arquero' || hero.cls === 'guerrero') {
    const s = hero.cls === 'arquero' ? -1 : 1;
    const pts = Array.from({ length: 9 }, (_, i): V3 => {
      const t = i / 8;
      const x = s * ((girl ? 0.09 : 0.115) - t * (girl ? 0.165 : 0.215));
      const y = 0.445 - t * 0.41;
      return [x, y, chestZ(girl, x, y) + 0.017];
    });
    rig.add('torso', lock(pts, 0.014, 0.005, 22, 8, 0.8), { color: '#5d432f' });
    rig.add('torso', gem(0.02), metal(c?.trim ?? '#c9b27a'), { p: pts[4], s: [1, 1, 0.4] });
  }
  if (hero.cls === 'tanque')
    // Neck guards.
    rig.pair(
      'torso',
      panel(
        (u, t) => {
          const a = 0.7 + u * 1.7;
          const k = girl ? 0.86 : 1;
          return [
            Math.sin(a) * (0.125 + t * -0.02) * k,
            0.45 + (1 - t) * (0.13 - Math.abs(u - 0.5) * 0.08),
            Math.cos(a) * 0.115 - 0.01,
          ];
        },
        14,
        5,
      ),
      {
        ...plain(
          rig.cloth(200, 100, (g, w, h) => {
            cel(
              g,
              `M6 6 L${w - 6} 6 L${w - 6} ${h + 6} L6 ${h + 6}Z`,
              steel(g, 0, 0, w * 0.6, h, c?.plate ?? '#7d8396'),
              undefined,
              8,
            );
            edging(
              g,
              `M14 ${h + 6} L14 14 L${w - 14} 14 L${w - 14} ${h + 6}`,
              7,
              c?.trim ?? '#b9a77c',
            );
          }),
          1,
        ),
        ink: false,
      },
    );
}
