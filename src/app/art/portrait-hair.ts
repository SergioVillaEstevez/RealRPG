import { Look } from '../core/models';
import { CUTS, hairBase } from './hair';
import { alpha, cel, dusk, G, light, mix, P, pen, rnd } from './ink';
import { shade } from './kit';

/*
 * Hair of the illustrated hunter. A cut is a list of locks, each one a curved spine with a
 * belly and a split tip; every lock carries its own shadow, its strands and its piece of the
 * ring of light that runs around the skull.
 * Units of the head: eyes at y = 10, crown at -250, skull half width 118.
 */
interface Lock {
  p: P[];
  w: number;
  /** Smaller tips that leave the lock near its end. */
  split?: number;
  /** Narrow root, for hair gathered at a point. */
  thin?: boolean;
}
interface Tone {
  base: string;
  soft: string;
  dark: string;
  line: string;
  lit: string;
  tip?: string;
}
function toneOf(look: Look): Tone {
  const h = look.hairColor;
  const dim = light(h) < 0.16;
  const pale = light(h) > 0.72;
  const base = hairBase(h);
  return {
    base,
    soft: dim ? mix(h, '#262536', 0.75) : mix(shade(base, 0.86), '#43285c', pale ? 0.16 : 0.12),
    dark: dim ? '#15141f' : mix(shade(base, 0.66), '#33205a', pale ? 0.3 : 0.26),
    line: dim ? '#07060c' : mix(shade(base, 0.3), '#140a20', 0.5),
    lit: dim ? '#7f8fc4' : mix(base, '#ffffff', pale ? 0.9 : 0.56),
    tip: look.hairTip,
  };
}

/* ---------- one lock ---------- */
const N = 18;
function spine(p: P[]): P[] {
  const out: P[] = [];
  const m = p.length - 1;
  for (let i = 0; i <= N; i++) {
    const u = (i / N) * m;
    const k = Math.min(m - 1, Math.floor(u));
    const t = u - k;
    const [a, b, c, d] = [p[k - 1] ?? p[k], p[k], p[k + 1], p[k + 2] ?? p[k + 1]];
    const f = (j: 0 | 1) =>
      0.5 *
      (2 * b[j] +
        (c[j] - a[j]) * t +
        (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t +
        (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3);
    out.push([f(0), f(1)]);
  }
  return out;
}
interface Shape {
  s: P[];
  n: P[];
  h: number[];
  path: Path2D;
}
function build({ p, w, thin }: Lock): Shape {
  const s = spine(p);
  const n = s.map((_, i): P => {
    const a = s[Math.max(0, i - 1)];
    const b = s[Math.min(N, i + 1)];
    const m = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [-(b[1] - a[1]) / m, (b[0] - a[0]) / m];
  });
  const h = s.map((_, i) => {
    const t = i / N;
    const root = thin ? 0.3 + 0.7 * Math.min(1, t / 0.45) : 0.62 + 0.38 * Math.min(1, t / 0.35);
    // Full to the middle, then a long sharp tip.
    return (w / 2) * root * (1 - Math.max(0, (t - 0.28) / 0.72) ** 1.35);
  });
  const path = new Path2D();
  const flow = (q: P[]) => {
    for (let i = 1; i < N; i++) {
      const last = i === N - 1;
      const e: P = last ? q[N] : [(q[i][0] + q[i + 1][0]) / 2, (q[i][1] + q[i + 1][1]) / 2];
      path.quadraticCurveTo(...q[i], ...e);
    }
  };
  const l = s.map(([x, y], i): P => [x + n[i][0] * h[i], y + n[i][1] * h[i]]);
  const r = s.map(([x, y], i): P => [x - n[i][0] * h[i], y - n[i][1] * h[i]]).reverse();
  path.moveTo(...l[0]);
  flow(l);
  path.lineTo(...r[0]);
  flow(r);
  path.closePath();
  return { s, n, h, path };
}
/** The tips that open near the end, on alternate sides. */
function splits(k: Lock, seed: number): Lock[] {
  const s = spine(k.p);
  const e = s[N];
  return Array.from({ length: k.split ?? 0 }, (_, i) => {
    const from = s[Math.round(N * (0.34 + i * 0.13))];
    const mid = s[Math.round(N * 0.72)];
    const side = (i + seed) % 2 ? 1 : -1;
    const d: P = [e[0] - mid[0], e[1] - mid[1]];
    const m = Math.hypot(...d) || 1;
    const q: P = [(-d[1] / m) * side, (d[0] / m) * side];
    const out = k.w * (0.42 + 0.3 * rnd(seed + i));
    const back = 0.16 + 0.22 * rnd(seed * 3 + i);
    return {
      p: [
        from,
        [mid[0] + q[0] * out * 0.55, mid[1] + q[1] * out * 0.55],
        [e[0] + q[0] * out - d[0] * back, e[1] + q[1] * out - d[1] * back],
      ],
      w: k.w * 0.5,
    };
  });
}
/** Height of the ring of light at each side of the head. */
const ring = (x: number) => -176 + (x / 150) ** 2 * 62;

function mass(g: G, locks: Lock[], t: Tone, back = false, cap?: Path2D) {
  const list = locks.flatMap((k, i) => [...splits(k, i + 1), k]);
  const parts = list.map(build);
  // Silhouette first: a single heavier line around everything.
  g.strokeStyle = t.line;
  g.lineJoin = 'round';
  g.lineWidth = 8;
  if (cap) g.stroke(cap);
  for (const { path } of parts) g.stroke(path);
  if (cap) {
    g.fillStyle = t.base;
    g.fill(cap);
  }
  parts.forEach(({ s, n, h, path }, i) => {
    const [a, e] = [s[0], s[N]];
    const l = g.createLinearGradient(a[0], a[1], e[0], e[1] + 1);
    l.addColorStop(0, back ? t.dark : t.soft);
    l.addColorStop(0.3, back ? t.dark : t.base);
    l.addColorStop(1, back ? mix(t.dark, t.soft, 0.5) : mix(t.base, t.soft, 0.55));
    g.fillStyle = l;
    g.fill(path);
    g.save();
    g.clip(path);
    if (t.tip) {
      const c = g.createLinearGradient(...s[Math.round(N * 0.45)], e[0], e[1] + 1);
      const col = back ? dusk(t.tip, 0.3) : t.tip;
      c.addColorStop(0, alpha(col, 0));
      c.addColorStop(1, col);
      g.fillStyle = c;
      g.fill(path);
    }
    // Hard shadow on the side away from the light, wavering like a brush.
    const far = n[9][0] * 0.8 + n[9][1] * 0.6 > 0 ? 1 : -1;
    const strip = new Path2D();
    const edge = s.map(([x, y], j): P => {
      const q = far * h[j] * (0.34 + 0.22 * Math.sin(j * 0.9 + i));
      return [x + n[j][0] * q, y + n[j][1] * q];
    });
    edge.forEach((q, j) => (j ? strip.lineTo(...q) : strip.moveTo(...q)));
    for (let j = N; j >= 0; j--)
      strip.lineTo(s[j][0] + n[j][0] * h[j] * far * 1.4, s[j][1] + n[j][1] * h[j] * far * 1.4);
    g.fillStyle = back ? alpha(t.line, 0.4) : alpha(t.dark, 0.85);
    g.fill(strip);
    // Strands.
    for (const [q, from, to] of [
      [-0.3, 4, 13],
      [0.12, 7, 16],
    ]) {
      if (h[9] < 9) break;
      const at = (j: number): P => [
        s[j][0] + n[j][0] * h[j] * q * far,
        s[j][1] + n[j][1] * h[j] * q * far,
      ];
      const m = Math.round((from + to) / 2);
      const [u, v, z] = [at(from), at(m), at(to)];
      pen(
        g,
        u,
        [2 * v[0] - (u[0] + z[0]) / 2, 2 * v[1] - (u[1] + z[1]) / 2],
        z,
        2.6,
        alpha(back ? t.line : t.dark, 0.95),
      );
    }
    // Its piece of the ring of light: a few strokes of uneven length.
    if (!back) {
      const hit = s.findIndex(
        ([x, y], j) => j > 1 && y > ring(x) && s[j - 1][1] <= ring(s[j - 1][0]),
      );
      if (hit > 0 && hit < N - 3)
        for (const [q, grow, wide] of [
          [-0.42, 1, 0.34],
          [-0.02, 0.6, 0.2],
          [0.26, 0.36, 0.12],
        ]) {
          const len = (1.6 + rnd(i * 7 + q * 10) * 1.5) * grow;
          const at = (u: number): P => {
            const j = Math.max(0, Math.min(N, u));
            const b = Math.min(N - 1, Math.floor(j));
            const f = j - b;
            const mixed = (c: 0 | 1) => {
              const v = (r: number) => s[r][c] + n[r][c] * h[r] * q * far;
              return v(b) + (v(b + 1) - v(b)) * f;
            };
            return [mixed(0), mixed(1)];
          };
          pen(g, at(hit - len), at(hit), at(hit + len * 0.8), h[hit] * wide * 1.5, t.lit);
        }
    }
    g.restore();
    g.strokeStyle = t.line;
    g.lineWidth = 2.8;
    g.stroke(path);
  });
}

/* ---------- fringes ---------- */
/** Fringes: tip x, tip y, width, bend. Same order as the 3D ones. */
export const FRINGE: { part: number; c: [number, number, number, number][] }[] = [
  {
    part: 34,
    c: [
      [-116, 38, 48, -20],
      [-88, -14, 56, -20],
      [-52, -14, 58, -16],
      [118, 40, 44, 20],
      [96, -16, 48, 20],
      [66, -24, 46, 14],
      [-16, -20, 54, -12],
      [24, 14, 74, -10],
    ],
  },
  {
    part: 0,
    c: [
      [-126, 112, 54, -46],
      [-104, 54, 58, -46],
      [-78, -12, 50, -38],
      [126, 108, 54, 46],
      [104, 48, 58, 46],
      [78, -18, 50, 38],
    ],
  },
  {
    part: 50,
    c: [
      [-122, 74, 52, -44],
      [-100, 22, 64, -44],
      [122, 66, 50, 36],
      [102, -14, 48, 32],
      [-62, 0, 70, -38],
      [-16, -10, 64, -28],
      [22, -44, 48, -16],
    ],
  },
  {
    part: 0,
    c: [
      [-112, 8, 50, -16],
      [112, 8, 50, 16],
      [-84, -10, 56, -14],
      [84, -10, 56, 14],
      [-50, -6, 58, -8],
      [52, -8, 58, 8],
      [18, -4, 56, 2],
      [-16, -10, 50, -4],
    ],
  },
  {
    part: 58,
    c: [
      [-122, 100, 54, -46],
      [-98, 66, 66, -48],
      [122, 60, 50, 36],
      [104, -16, 48, 32],
      [-60, 52, 74, -42],
      [-22, 16, 62, -30],
      [14, -38, 50, -18],
    ],
  },
  {
    part: 24,
    c: [
      [-108, -36, 44, -20],
      [108, -34, 44, 20],
      [-78, -54, 48, -18],
      [82, -52, 46, 18],
      [-44, -46, 50, -12],
      [54, -66, 46, 10],
      [-8, -60, 48, -8],
      [26, -50, 44, 2],
    ],
  },
];
/** Locks that start behind the crown, ride over it and fall on the forehead. */
function fringe(look: Look, vol: number): Lock[] {
  const cut = CUTS[look.hair] ?? CUTS[0];
  const f = FRINGE[look.fringe ?? cut.fringe] ?? FRINGE[cut.fringe];
  return f.c.map(([x, y, w, bend], i) => {
    const top = -214 - vol + Math.abs(x - f.part) * 0.16;
    const d = x - f.part;
    return {
      p: [
        [f.part * 0.75 + d * 0.06, -240 - vol * 0.7],
        [f.part + d * 0.34, top],
        [f.part + d * 0.78 + bend * 0.5, -118 + y * 0.18],
        [x + bend * 0.36, y * 0.55 - 46],
        [x, y],
      ],
      w: w * 1.42,
      split: 1 + (i % 2),
    };
  });
}
/** Shade the fringe casts on the forehead. */
export function castShadow(g: G, look: Look) {
  const cut = CUTS[look.hair] ?? CUTS[0];
  if (cut.flow === 'back')
    return g.fill(
      new Path2D(
        'M-120 -40 C-100 -130 -60 -148 6 -126 C60 -146 100 -130 120 -40 L120 -200 L-120 -200Z',
      ),
    );
  g.save();
  g.translate(9, 17);
  for (const k of fringe(look, 0)) g.fill(build(k).path);
  g.restore();
}

/* ---------- cuts ---------- */
const flip = (l: Lock): Lock => ({ ...l, p: l.p.map(([x, y]): P => [-x, y]) });
const pair = (l: Lock[]) => l.flatMap((k) => [flip(k), k]);
/** Tousled locks: they arch over the skull from the crown and fall with the tip kicked out. */
const tousled = (from: P, tips: [x: number, y: number, w: number, kick?: number][]): Lock[] =>
  tips.map(([x, y, w, kick = 18]) => {
    const k = Math.sign(x - from[0]) || 1;
    const dx = x - from[0];
    return {
      p: [
        [from[0] + dx * 0.08, from[1]],
        [from[0] + dx * 0.44, Math.min(from[1], y) + 8 + Math.abs(dx) * 0.08],
        [x - k * kick * 1.1, from[1] * 0.42 + y * 0.58 - 16],
        [x - k * kick, y - 20],
        [x, y],
      ],
      w,
      split: 1,
    };
  });
/** Tufts that stand up from the top. */
const tufts = (tips: [x0: number, x: number, y: number, w: number][]): Lock[] =>
  tips.map(([x0, x, y, w]) => {
    const [dx, dy] = [x - x0, y + 140];
    // All of them bend clockwise, like a flame.
    const at = (t: number, k: number): P => [x0 + dx * t + dy * k, -140 + dy * t - dx * k];
    return { p: [[x0, -140], at(0.45, 0.1), at(0.78, 0.09), [x, y]], w };
  });

/** Hair that hugs the skull and falls beside the face. */
const curtain = (end: number, out: number, inn: number, w = 1, wave = 0): Lock[] => {
  const ripple = (y: number, i: number) => Math.sin(y / 46 + i) * wave;
  const fall = (x: number, i: number, to: number, tip: number): P[] => {
    const p: P[] = [];
    for (let j = 1; j <= (wave ? 5 : 3); j++) {
      const t = j / (wave ? 5 : 3);
      const y = -60 + (to + 60) * t;
      p.push([x + (tip - x) * t ** 2 + ripple(y, i), y]);
    }
    return p;
  };
  return pair([
    {
      p: [[-20, -246], [84, -226], [150 * w, -128], ...fall(156 * w, 0, end, out)],
      w: 84,
      split: 2,
    },
    {
      p: [
        [-16, -246],
        [64, -226],
        [134 * w, -128],
        ...fall(142 * w, 1.6, end * 0.9, (out + inn) / 2),
      ],
      w: 74,
      split: 2,
    },
    {
      p: [[-8, -240], [50, -218], [112, -124], ...fall(124 * w, 3, end * 0.72, inn)],
      w: 54,
      split: 1,
    },
  ]);
};
/** Strands combed from the hairline to the point where they are tied. */
const gathered = (to: P): Lock[] =>
  (
    [
      [-124, 0, 46],
      [122, 0, 44],
      [-128, -50, 50],
      [124, -54, 46],
      [-120, -100, 54],
      [118, -104, 48],
      [-94, -146, 56],
      [94, -146, 48],
      [-56, -160, 56],
      [58, -160, 48],
      [-10, -162, 54],
    ] as [number, number, number][]
  ).map(([x, y, w]) => ({
    p: [
      [x, y],
      [x * 1.16 + to[0] * 0.06, y - 74 - (150 + y) * 0.2],
      [(x + to[0]) / 2, to[1] - 2],
      to,
    ],
    w,
  }));
/** Cropped sides: short strokes over a darker tone. */
function cropped(g: G, t: Tone) {
  for (const k of [-1, 1]) {
    g.save();
    g.scale(k, 1);
    cel(
      g,
      'M84 -196 C138 -186 146 -110 130 -20 L122 34 L108 22 C112 -30 108 -84 84 -130Z',
      t.dark,
      () => {
        for (let i = 0; i < 18; i++) {
          const [x, y] = [92 + rnd(i) * 44, -176 + i * 11];
          pen(g, [x, y], [x + 5, y + 14], [x + 4, y + 28], 3, i % 3 ? t.soft : t.line);
        }
      },
      3,
    );
    g.restore();
  }
}
interface Style {
  back: Lock[];
  main: Lock[];
  /** Lift of the fringe over the skull. */
  vol: number;
  crop?: boolean;
  /** Nothing falls on the forehead. */
  bare?: boolean;
}
const mane = (end: number, wide: number, n: number, wave = 0): Lock[] =>
  Array.from({ length: n }, (_, i) => (i / (n - 1)) * 2 - 1)
    .sort((a, b) => Math.abs(b) - Math.abs(a))
    .map((k, i) => {
      const e = end * (1 - Math.abs(k) * 0.16) + (rnd(i + 20) - 0.5) * 60;
      const x = k * 118;
      const p: P[] = [[x * 0.7, -190]];
      for (let j = 1; j <= 5; j++) {
        const y = -90 + ((e + 90) * j) / 5;
        p.push([x * (1.15 + (wide - 1.15) * (j / 5)) + Math.sin(j * 1.5 + i) * wave, y]);
      }
      return { p, w: 122, split: 2 };
    });
const NAPE: Lock[] = [
  [-124, 74, 70],
  [124, 72, 70],
  [-88, 112, 72],
  [86, 110, 72],
  [-30, 122, 66],
  [32, 120, 66],
].map(([x, y, w]) => ({
  p: [
    [x * 0.5, -140],
    [x * 1.02, -60],
    [x * 0.98, y - 50],
    [x * 1.12, y],
  ],
  w,
  split: 1,
}));
const STYLES: (() => Style)[] = [
  // Despeinado: thick locks in every direction, as if just out of a fight.
  () => ({
    vol: 24,
    back: NAPE,
    main: [
      ...tufts([
        [-92, -218, -246, 116],
        [96, 214, -262, 116],
        [-62, -142, -330, 124],
        [58, 136, -340, 122],
        [-8, -14, -362, 128],
      ]),
      ...tousled(
        [12, -252],
        [
          [-204, -170, 92, 34],
          [212, -164, 92, 36],
          [-208, -86, 92, 38],
          [208, -80, 90, 38],
          [-184, -14, 80, 32],
          [182, -10, 78, 32],
          [-132, 46, 58, 8],
          [130, 42, 56, 8],
        ],
      ),
    ],
  }),
  // Largo liso: a sheet of hair with loose ends.
  () => ({ vol: 10, back: mane(720, 1.62, 9, 10), main: curtain(430, 150, 116, 1.0) }),
  // Corto: textured top swept to one side, over cropped sides.
  () => ({
    vol: 26,
    crop: true,
    back: [],
    main: [
      ...tufts([
        [-88, -158, -246, 92],
        [92, 178, -248, 92],
        [-54, -92, -300, 100],
        [56, 118, -302, 100],
        [0, 14, -326, 104],
      ]),
      ...tousled(
        [24, -250],
        [
          [-146, -118, 72, 14],
          [150, -114, 70, 16],
        ],
      ),
    ],
  }),
  // Coleta alta.
  () => ({
    vol: 6,
    back: [],
    main: [
      ...gathered([66, -262]),
      ...pair([
        {
          p: [
            [100, -150],
            [138, -70],
            [130, 50],
            [112, 190],
          ],
          w: 36,
          split: 1,
        },
      ]),
    ],
  }),
  // Hacia atras.
  () => ({
    vol: 0,
    crop: true,
    bare: true,
    back: [],
    main: [
      ...(
        [
          [-104, -118, 60],
          [98, -126, 60],
          [-84, -146, 68],
          [78, -150, 66],
          [-56, -158, 72],
          [50, -160, 70],
          [-28, -150, 72],
          [22, -152, 68],
          [-2, -144, 62],
        ] as [number, number, number][]
      ).map(([x, y, w], i): Lock => ({
        p: [
          [x, y + 6],
          [x * 1.2 - 14, y - 62],
          [x * 1.16 + 16, y - 132 - (i % 2) * 10],
          [x * 1.3 + 96, y - 146 + Math.abs(x) * 0.3],
        ],
        w,
        split: 1,
        thin: true,
      })),
      {
        p: [
          [8, -156],
          [-46, -178],
          [-66, -110],
          [-36, -26],
        ],
        w: 24,
        split: 1,
      },
      {
        p: [
          [16, -154],
          [-6, -168],
          [-26, -110],
          [-8, -58],
        ],
        w: 14,
      },
    ],
  }),
  // Ondulado: wide waves over the shoulders.
  () => ({ vol: 20, back: mane(540, 2.0, 8, 40), main: curtain(380, 214, 134, 1.08, 20) }),
  // Bob: heavy, turned in under the jaw.
  () => ({ vol: 14, back: mane(150, 1.0, 7), main: curtain(212, 92, 88, 1.1) }),
  // Recogido: a bun with loose locks.
  () => ({
    vol: 6,
    back: pair([
      {
        p: [
          [60, 40],
          [70, 110],
          [58, 176],
        ],
        w: 18,
      },
    ]),
    main: [
      ...gathered([30, -266]),
      ...pair([
        {
          p: [
            [96, -156],
            [140, -80],
            [126, 50],
            [144, 200],
          ],
          w: 34,
          split: 1,
        },
        {
          p: [
            [100, -120],
            [130, -40],
            [116, 60],
            [122, 130],
          ],
          w: 18,
        },
      ]),
    ],
  }),
  // Raya al medio.
  () => ({ vol: 26, back: NAPE, main: curtain(92, 176, 126, 1.04) }),
  // Lobo: short wild crown, long nape.
  () => ({
    vol: 24,
    back: mane(300, 1.9, 7, 14),
    main: [
      ...tufts([
        [-88, -190, -272, 112],
        [90, 184, -286, 112],
        [-40, -78, -336, 120],
        [36, 66, -344, 120],
      ]),
      ...tousled(
        [10, -250],
        [
          [-222, 210, 70, 60],
          [220, 204, 70, 60],
          [-226, 104, 80, 58],
          [224, 98, 80, 58],
          [-220, 6, 86, 48],
          [220, 0, 86, 48],
          [-206, -92, 90, 38],
          [208, -98, 90, 38],
          [-128, 112, 46, 12],
          [126, 106, 44, 12],
        ],
      ),
    ],
  }),
];
const styleOf = (look: Look) => (STYLES[look.hair] ?? STYLES[0])();
const CAP =
  'M-122 6 C-160 -76 -152 -254 0 -258 C152 -254 160 -76 122 6 L112 -50 C104 -112 62 -138 0 -142 C-62 -138 -104 -112 -112 -50 Z';

/** The same cap opened up to the parting. */
const PARTED =
  'M-122 6 C-160 -76 -152 -254 0 -258 C152 -254 160 -76 122 6 L112 -50 C106 -104 44 -132 2 -196 C-44 -132 -106 -104 -112 -50 Z';

/** Hair behind the neck and shoulders. */
export function drawBack(g: G, look: Look) {
  const t = toneOf(look);
  const cut = CUTS[look.hair] ?? CUTS[0];
  if (cut.flow !== 'back') {
    // The skull itself, so no light shows between locks.
    g.fillStyle = t.dark;
    g.fill(new Path2D('M-116 -60 C-124 40 -96 96 -62 112 L62 112 C96 96 124 40 116 -60Z'));
  }
  const s = styleOf(look);
  if (s.back.length) mass(g, s.back, t, true);
  if (cut.flow !== 'tie') return;
  if (cut.bun) {
    const o: P = [34, -304];
    const turn = (a: number, r: number): P => [
      o[0] + Math.cos(a) * r * 1.12,
      o[1] + Math.sin(a) * r,
    ];
    // Pin through the bun.
    pen(g, [-64, -356], [30, -306], [136, -250], 13, t.line, 1);
    pen(g, [-60, -354], [30, -306], [132, -252], 7, look.aura, 1);
    const core = new Path2D();
    core.ellipse(...o, 74, 62, 0, 0, 7);
    mass(
      g,
      [0.2, 1.4, 2.6, 3.8, 5].map((a) => ({
        p: [turn(a, 58), turn(a + 0.8, 60), turn(a + 1.7, 48), turn(a + 2.7, 16)],
        w: 52,
      })),
      t,
      false,
      core,
    );
    return;
  }
  // The tail swings to one side and opens in tips.
  mass(
    g,
    (
      [
        [330, 210, 60, 60],
        [130, 330, 0, 64],
        [300, 330, 40, 76],
        [180, 420, 6, 80],
        [262, 440, 24, 84],
        [222, 380, 14, 66],
      ] as [number, number, number, number][]
    ).map(([x, y, bow, w]) => ({
      p: [
        [66, -262],
        [150 + bow * 0.6, -330],
        [226 + bow, -230],
        [206 + bow, -40],
        [(214 + bow + x) / 2 - 20, y * 0.45],
        [x, y],
      ],
      w,
      split: 2,
      thin: true,
    })),
    t,
  );
}
export function drawFront(g: G, look: Look) {
  const t = toneOf(look);
  const s = styleOf(look);
  const cut = CUTS[look.hair] ?? CUTS[0];
  if (s.crop) cropped(g, t);
  const cap = s.bare
    ? new Path2D(
        'M-104 -110 C-136 -190 -100 -256 0 -258 C100 -256 136 -190 104 -110 C92 -146 60 -158 26 -146 C-14 -164 -84 -156 -104 -110Z',
      )
    : new Path2D((look.fringe ?? cut.fringe) === 1 ? PARTED : CAP);
  mass(g, [...s.main, ...(s.bare ? [] : fringe(look, s.vol))], t, false, cap);
  if (cut.flow === 'tie' && !cut.bun) {
    // Band of the tail.
    cel(g, 'M44 -286 L88 -292 L98 -246 L54 -238Z', look.aura, undefined, 4);
    pen(g, [50, -274], [70, -280], [92, -278], 6, mix(look.aura, '#ffffff', 0.6));
  }
}
