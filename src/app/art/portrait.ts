import { ELEMENTS, elementOf } from '../core/elements';
import { Hero, Item, Look, Slot } from '../core/models';
import { paletteOf, Palette } from './gear';
import { CUTS } from './hair';
import { EYE_SHAPES, NOSE_SHAPES } from './head';
import { shade } from './kit';

/** Size of the drawing; the figure stands on x = 500 and runs off the lower edge. */
export const ART_W = 1000;
export const ART_H = 1300;

type G = CanvasRenderingContext2D;
type P = [number, number];
const INK = '#0b0912';

/* ---------- colour ---------- */
const rgb = (h: string) => {
  const n = parseInt(h.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
};
const mix = (a: string, b: string, k: number) => {
  const y = rgb(b);
  return (
    '#' +
    rgb(a)
      .map((v, i) =>
        Math.round(v + (y[i] - v) * k)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  );
};
const alpha = (h: string, a: number) => `rgba(${rgb(h).join()},${a})`;
const light = (h: string) => rgb(h).reduce((s, v, i) => s + (v / 255) * [0.3, 0.59, 0.11][i], 0);
/** Shadows lean to violet instead of going grey. */
const dusk = (h: string, k = 0.45) => mix(shade(h, 0.78), '#1c1038', k);

/* ---------- strokes ---------- */
/** Pen line: thin at both ends, thick in the middle. */
function pen(g: G, a: P, c: P, b: P, w: number, color = INK, tail = 0) {
  const at = (t: number): P => [
    (1 - t) ** 2 * a[0] + 2 * t * (1 - t) * c[0] + t * t * b[0],
    (1 - t) ** 2 * a[1] + 2 * t * (1 - t) * c[1] + t * t * b[1],
  ];
  const l: P[] = [];
  const r: P[] = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const [x, y] = at(t);
    const [x2, y2] = at(Math.min(1, t + 0.01));
    const [x1, y1] = at(Math.max(0, t - 0.01));
    const m = Math.hypot(x2 - x1, y2 - y1) || 1;
    const k = (w / 2) * Math.max(tail * (1 - t), Math.sin(Math.PI * t) ** 0.7);
    l.push([x - ((y2 - y1) / m) * k, y + ((x2 - x1) / m) * k]);
    r.unshift([x + ((y2 - y1) / m) * k, y - ((x2 - x1) / m) * k]);
  }
  g.fillStyle = color;
  g.beginPath();
  [...l, ...r].forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.fill();
}
/** Flat colour, hard shadows clipped inside, and the ink outline on top. */
function cel(
  g: G,
  d: string | Path2D,
  fill: string | CanvasGradient,
  inside?: () => void,
  line = 5,
) {
  const p = typeof d === 'string' ? new Path2D(d) : d;
  g.fillStyle = fill;
  g.fill(p);
  if (inside) {
    g.save();
    g.clip(p);
    inside();
    g.restore();
  }
  if (line) {
    g.strokeStyle = INK;
    g.lineWidth = line;
    g.lineJoin = 'round';
    g.stroke(p);
  }
}
const blot = (g: G, d: string, color: string) => {
  g.fillStyle = color;
  g.fill(new Path2D(d));
};
const both = (g: G, f: (side: 1 | -1) => void) => {
  for (const s of [-1, 1] as const) {
    g.save();
    g.scale(s, 1);
    f(s);
    g.restore();
  }
};
function glow(g: G, color: string, blur: number, f: () => void) {
  g.save();
  g.shadowColor = color;
  // Canvas shadows ignore the scale of the drawing.
  const m = g.getTransform();
  g.shadowBlur = blur * Math.hypot(m.a, m.b);
  f();
  g.restore();
}
/** Light from the upper left: metal goes from pale to dark with a hard break. */
function steel(g: G, x0: number, y0: number, x1: number, y1: number, c: string) {
  const l = g.createLinearGradient(x0, y0, x1, y1);
  l.addColorStop(0, mix(c, '#ffffff', 0.5));
  l.addColorStop(0.2, mix(c, '#ffffff', 0.16));
  l.addColorStop(0.5, c);
  l.addColorStop(0.52, dusk(c, 0.4));
  l.addColorStop(1, dusk(c, 0.66));
  return l;
}

/* ---------- hair ---------- */
interface Clump {
  a: P;
  c: P;
  b: P;
  w: number;
}
const rnd = (i: number) => {
  const v = Math.sin(i * 91.7 + 1.3) * 43758.5453;
  return v - Math.floor(v);
};
/** Curved blade: wide at the root, sharp at the tip. */
function blade({ a, c, b, w }: Clump): Path2D {
  const m = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const n: P = [-(b[1] - a[1]) / m, (b[0] - a[0]) / m];
  const p = new Path2D();
  const h = w / 2;
  p.moveTo(a[0] + n[0] * h * 0.7, a[1] + n[1] * h * 0.7);
  p.quadraticCurveTo(c[0] + n[0] * h * 1.25, c[1] + n[1] * h * 1.25, b[0], b[1]);
  p.quadraticCurveTo(
    c[0] - n[0] * h * 1.05,
    c[1] - n[1] * h * 1.05,
    a[0] - n[0] * h * 0.7,
    a[1] - n[1] * h * 0.7,
  );
  p.closePath();
  return p;
}
interface HairTone {
  base: string;
  dark: string;
  deep: string;
  lit: string;
  tip?: string;
}
function hairTone(look: Look): HairTone {
  const h = look.hairColor;
  const dim = light(h) < 0.16;
  return {
    base: dim ? mix(h, '#2b2e4a', 0.5) : h,
    dark: dim ? mix(h, '#10101f', 0.5) : dusk(h, 0.28),
    deep: dim ? '#08080f' : dusk(h, 0.6),
    lit: dim ? '#8790c4' : mix(h, '#ffffff', 0.62),
    tip: look.hairTip,
  };
}
/**
 * One mass of hair: outlined as a whole, then split by thin lines and hard shadows,
 * so clumps read as parts of the same cut and never as pieces laid on top.
 */
function hairMass(g: G, clumps: Clump[], t: HairTone, cap?: string, back = false) {
  const all = new Path2D();
  const parts = clumps.map(blade);
  if (cap) all.addPath(new Path2D(cap));
  parts.forEach((p) => all.addPath(p));
  g.strokeStyle = INK;
  g.lineWidth = 9;
  g.lineJoin = 'miter';
  g.miterLimit = 3;
  g.stroke(all);
  g.fillStyle = back ? t.dark : t.base;
  if (cap) g.fill(new Path2D(cap));
  clumps.forEach((k, i) => {
    const [a, b] = [k.a, k.b];
    const l = g.createLinearGradient(a[0], a[1], b[0], b[1]);
    const from = back ? t.deep : t.base;
    const to = back ? t.dark : mix(t.base, t.dark, 0.55);
    l.addColorStop(0, from);
    l.addColorStop(0.5, back ? t.dark : t.base);
    l.addColorStop(1, t.tip ? (back ? dusk(t.tip, 0.3) : t.tip) : to);
    if (t.tip) l.addColorStop(0.62, back ? t.dark : t.base);
    g.fillStyle = l;
    g.fill(parts[i]);
    g.save();
    g.clip(parts[i]);
    // Hard shadow on the side away from the light.
    const m = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const n: P = [-(b[1] - a[1]) / m, (b[0] - a[0]) / m];
    const s = n[0] > 0 ? 1 : -1;
    const o = k.w * 0.6 * s;
    g.globalAlpha = 0.85;
    g.fillStyle = back ? t.deep : t.tip ? alpha(t.deep, 0.55) : t.dark;
    g.fill(
      blade({
        a: [a[0] + n[0] * o, a[1] + n[1] * o],
        c: [k.c[0] + n[0] * o, k.c[1] + n[1] * o],
        b: [b[0] + n[0] * 4 * s, b[1]],
        w: k.w * 0.75,
      }),
    );
    g.globalAlpha = 1;
    // Strands.
    for (let j = 0; j < 3; j++) {
      const q = (rnd(i * 5 + j) - 0.5) * k.w * 0.62;
      const e = 0.7 + rnd(i * 3 + j * 7) * 0.28;
      const mid = (u: number, v: number, z: number) => u + (v - u) * z;
      pen(
        g,
        [mid(a[0], k.c[0], 0.35) + n[0] * q, mid(a[1], k.c[1], 0.35) + n[1] * q],
        [k.c[0] + n[0] * q * 0.9, k.c[1] + n[1] * q * 0.9],
        [mid(k.c[0], b[0], e) + n[0] * q * 0.3, mid(k.c[1], b[1], e) + n[1] * q * 0.3],
        j ? 2.2 : 3.4,
        j === 2 && !back ? alpha(t.lit, 0.55) : alpha(t.deep, 0.8),
      );
    }
    g.restore();
    // Edge between this clump and the next.
    const h = k.w / 2;
    pen(
      g,
      [a[0] + n[0] * h * 0.7, a[1] + n[1] * h * 0.7],
      [k.c[0] + n[0] * h * 1.1, k.c[1] + n[1] * h * 1.1],
      b,
      4,
      alpha(t.deep, 0.95),
    );
  });
  return all;
}
/** Zigzag shine across the crown, cut to the hair. */
function shine(g: G, mass: Path2D, t: HairTone, y: number, r: number) {
  g.save();
  g.clip(mass);
  g.fillStyle = t.lit;
  for (let i = 0; i < 17; i++) {
    const a = -1.12 + (i / 16) * 2.24;
    if (Math.abs(a - 0.35) < 0.16 || rnd(i + 9) < 0.14) continue;
    const x = Math.sin(a) * r;
    const yy = y - Math.cos(a) * r * 0.34 + r * 0.34;
    const h = 20 + rnd(i) * 26;
    g.globalAlpha = a > 0.35 ? 0.3 : 0.66;
    g.beginPath();
    g.moveTo(x - 11, yy - h * 0.45);
    g.quadraticCurveTo(x, yy - h * 0.2, x + 11, yy - h * 0.55);
    g.lineTo(x + Math.sin(a) * 9 + 1, yy + h);
    g.closePath();
    g.fill();
  }
  g.restore();
}

/** Fringes in head units: tip x, tip y, width, bend. Same order as the 3D ones. */
const FRINGE: { part: number; c: [number, number, number, number][] }[] = [
  {
    part: 12,
    c: [
      [-122, 6, 62, -26],
      [-84, -14, 66, -20],
      [-46, -34, 60, -12],
      [-8, 34, 62, -14],
      [30, -26, 56, 8],
      [66, -8, 60, 20],
      [98, -30, 56, 24],
      [124, 14, 58, 26],
    ],
  },
  {
    part: 0,
    c: [
      [-134, 96, 62, -56],
      [-108, 52, 62, -52],
      [-82, -4, 56, -44],
      [82, -8, 56, 44],
      [108, 46, 62, 52],
      [134, 90, 62, 56],
    ],
  },
  {
    part: 52,
    c: [
      [-132, 70, 62, -54],
      [-106, 22, 68, -48],
      [-66, -2, 70, -40],
      [-24, -18, 66, -30],
      [14, -46, 54, -20],
      [104, -12, 56, 34],
      [130, 66, 60, 42],
    ],
  },
  {
    part: 0,
    c: [
      [-118, -8, 58, -18],
      [-84, -24, 60, -12],
      [-50, -20, 60, -8],
      [-16, -26, 60, -4],
      [18, -20, 60, 4],
      [52, -26, 60, 8],
      [86, -20, 60, 12],
      [118, -6, 58, 18],
    ],
  },
  {
    part: 60,
    c: [
      [-134, 90, 62, -54],
      [-104, 56, 70, -52],
      [-64, 40, 76, -44],
      [-30, 4, 66, -34],
      [8, -36, 56, -22],
      [108, -20, 54, 34],
      [132, 54, 58, 40],
    ],
  },
  {
    part: 28,
    c: [
      [-116, -46, 56, -24],
      [-84, -64, 58, -20],
      [-50, -56, 58, -16],
      [-16, -72, 56, -10],
      [20, -58, 56, 6],
      [56, -72, 54, 14],
      [90, -54, 54, 18],
      [116, -36, 52, 20],
    ],
  },
];
/** Lower end of the hair behind the head and beside the face, and how wild the outline is. */
const SHAPE: { back: number; side: number; wild: number; wide: number }[] = [
  { back: 128, side: 44, wild: 1, wide: 1 },
  { back: 760, side: 330, wild: 0, wide: 1.05 },
  { back: 74, side: 4, wild: 0.45, wide: 0.92 },
  { back: 0, side: 236, wild: 0, wide: 1 },
  { back: 20, side: -20, wild: 0.6, wide: 0.78 },
  { back: 600, side: 300, wild: 0.15, wide: 1.2 },
  { back: 196, side: 168, wild: 0, wide: 1.12 },
  { back: 0, side: 200, wild: 0, wide: 1 },
  { back: 126, side: 92, wild: 0.1, wide: 1 },
  { back: 300, side: 128, wild: 1, wide: 1.06 },
];
const CAP =
  'M-134 14 C-172 -70 -168 -196 -98 -250 C-52 -284 52 -284 98 -250 C168 -196 172 -70 134 14 L112 -50 C104 -116 62 -146 0 -150 C-62 -146 -104 -116 -112 -50 Z';

function hairBack(g: G, look: Look, t: HairTone) {
  const flow = CUTS[look.hair]?.flow ?? 'fall';
  const s = SHAPE[look.hair] ?? SHAPE[0];
  const list: Clump[] = [];
  if (flow === 'tie') {
    if (CUTS[look.hair].bun) {
      g.save();
      g.translate(74, -262);
      const bun = 'M-74 20 C-92 -46 -34 -92 20 -80 C80 -68 96 -8 66 36 C36 74 -46 74 -74 20Z';
      cel(
        g,
        bun,
        t.base,
        () => {
          blot(g, 'M100 -60 C60 20 0 40 -80 30 L-60 90 L110 90Z', t.dark);
          for (let i = 0; i < 6; i++)
            pen(
              g,
              [-62 + i * 14, 40 - i * 4],
              [-30 + i * 22, -60 + i * 8],
              [50 + i * 5, -40 + i * 20],
              4,
              t.deep,
            );
          pen(g, [-48, -10], [-30, -62], [22, -62], 9, alpha(t.lit, 0.8));
        },
        7,
      );
      g.restore();
    } else
      for (let i = 0; i < 9; i++) {
        const k = i / 8;
        list.push({
          a: [40 + k * 34, -250 + k * 16],
          c: [250 + k * 40 - (i % 2) * 24, -330 + k * 170],
          b: [186 + k * 96 + (i % 3) * 22, 330 + rnd(i) * 130 - k * 70],
          w: 86,
        });
      }
    if (list.length) hairMass(g, list, t, undefined, false);
    // Nape, combed up.
    blot(g, 'M-124 -60 C-128 40 -90 96 -60 110 L60 110 C90 96 128 40 124 -60Z', t.deep);
    return;
  }
  const long = s.back > 400;
  const n = long ? 13 : 11;
  for (let i = 0; i < n; i++) {
    const k = (i / (n - 1)) * 2 - 1;
    const edge = Math.abs(k);
    const x = k * 118 * s.wide;
    const end =
      s.back - edge * (long ? 90 : s.back * 0.24) + (rnd(i + 20) - 0.5) * (30 + s.wild * 60);
    const spread = long ? 1.5 + (look.hair === 5 ? 0.35 : 0) : 1.12 + s.wild * 0.2;
    list.push({
      a: [x * 0.9, -90],
      c: [x * (long ? 1.62 : 1.34) + (look.hair === 5 ? Math.sin(i * 2) * 60 : 0), end * 0.42],
      b: [x * spread, end],
      w: long ? 96 : 78,
    });
  }
  hairMass(g, list, t, undefined, true);
}

function hairFront(g: G, look: Look, t: HairTone): Path2D {
  const cut = CUTS[look.hair] ?? CUTS[0];
  const s = SHAPE[look.hair] ?? SHAPE[0];
  const list: Clump[] = [];
  if (cut.flow === 'back') {
    // Shaved sides, then the top combed up and back.
    const side =
      'M-120 6 C-146 -70 -140 -150 -106 -196 L106 -196 C140 -150 146 -70 120 6 L108 -58 C104 -104 92 -140 74 -158 L-74 -158 C-92 -140 -104 -104 -108 -58 Z';
    cel(g, side, mix(t.base, look.skin, 0.22), () => {
      for (let i = 0; i < 46; i++) {
        const k = i % 2 ? 1 : -1;
        const x = k * (92 + rnd(i) * 46);
        const y = -176 + rnd(i + 60) * 170;
        pen(g, [x, y], [x + k * 2, y + 9], [x + k * 2, y + 20], 3, alpha(t.deep, 0.6));
      }
    });
    // Combed up from the hairline and over the skull, a little to one side.
    for (const i of [0, 10, 1, 9, 2, 8, 3, 7, 4, 6, 5]) {
      const k = i / 5 - 1;
      const q = k * 1.12 + 0.14;
      const R = 176 + rnd(i + 3) * 22;
      list.push({
        a: [k * 94, -146 - (1 - k * k) * 14],
        c: [k * 122 - 6, -222 - (1 - k * k) * 34],
        b: [Math.sin(q) * R * 0.94, -122 - Math.cos(q) * R],
        w: 62,
      });
    }
    // One lock that got away.
    list.push({ a: [-26, -176], c: [-84, -150], b: [-62, -44], w: 30 });
    list.push({ a: [-10, -176], c: [-50, -156], b: [-30, -78], w: 22 });
    const m = hairMass(
      g,
      list,
      t,
      'M-106 -146 C-84 -170 84 -170 106 -146 C134 -210 90 -262 0 -268 C-90 -262 -134 -210 -106 -146Z',
    );
    shine(g, m, t, -216, 104);
    return m;
  }
  const f = FRINGE[look.fringe ?? cut.fringe] ?? FRINGE[cut.fringe];
  // Outline of the crown: loose tips on the wild cuts, a few flyaways on the rest.
  const tips = s.wild > 0.4 ? 11 : 0;
  for (let i = 0; i < tips; i++) {
    const a = -1.4 + (i / (tips - 1)) * 2.8;
    const r = 176 + s.wild * (26 + rnd(i + 2) * 34);
    const q = a + (a >= 0 ? 0.24 : -0.24);
    list.push({
      a: [Math.sin(a) * 96, -104 - Math.cos(a) * 110],
      c: [Math.sin(a) * 158, -104 - Math.cos(a) * 168],
      b: [Math.sin(q) * r * 0.98, -100 - Math.cos(q) * r],
      w: 74,
    });
  }
  // Locks in front of the ears.
  for (const k of [-1, 1]) {
    const y = s.side;
    const far = y > 150;
    const wave = look.hair === 5 ? 34 : 0;
    list.push({
      a: [k * 116, -120],
      c: [k * (142 * s.wide + wave), y * 0.42],
      b: [k * (far ? 118 * s.wide : 114), y],
      w: far ? 58 : 50,
    });
    if (s.wide > 1.03)
      list.push({
        a: [k * 128, -110],
        c: [k * (164 * s.wide - wave * 0.4), y * 0.4],
        b: [k * (134 * s.wide + wave * 0.6), y * 1.12],
        w: 58,
      });
  }
  // The outer clumps go first, so the ones by the parting close the drawing.
  const order = [...f.c].sort((p, q) => Math.abs(q[0] - f.part) - Math.abs(p[0] - f.part));
  for (const [x, y, w, bend] of order) {
    const rx = f.part + (x - f.part) * 0.42;
    list.push({
      a: [rx, -214 + Math.abs(x - f.part) * 0.16],
      c: [(rx + x) / 2 + bend, (-190 + y) / 2 - 24],
      b: [x, y],
      w: w * 1.12,
    });
  }
  const m = hairMass(g, list, t, CAP);
  // Hair grows out of the parting.
  for (let i = 0; i < 13; i++) {
    const a = -1.5 + (i / 12) * 3;
    pen(
      g,
      [f.part * 0.8, -262],
      [f.part * 0.4 + Math.sin(a) * 92, -262 + (1 - Math.cos(a)) * 40],
      [Math.sin(a) * 146, -180 + (1 - Math.cos(a)) * 90],
      i % 3 ? 2.6 : 4.4,
      alpha(t.deep, 0.75),
    );
  }
  shine(g, m, t, -184, 138);
  return m;
}

/* ---------- face ---------- */
const faceShape = (girl: boolean) =>
  girl
    ? 'M-116 -80 C-122 -10 -114 44 -92 88 C-70 122 -30 152 0 164 C30 152 70 122 92 88 C114 44 122 -10 116 -80 C112 -190 -112 -190 -116 -80Z'
    : 'M-118 -80 C-121 -10 -118 44 -104 92 C-88 130 -44 172 -16 182 L16 182 C44 172 88 130 104 92 C118 44 121 -10 118 -80 C112 -190 -112 -190 -118 -80Z';

function eye(g: G, look: Look, girl: boolean, closed: boolean) {
  const s = EYE_SHAPES[look.eyeShape ?? 0] ?? EYE_SHAPES[0];
  const k = 0.66;
  const w = s.w * k * (girl ? 0.95 : 0.93);
  const top = s.top * k * (girl ? 1.3 : 1.08) - (girl ? 5 : 1);
  const low = s.low * k * (girl ? 1.22 : 1.05);
  const out = s.slant * k * 0.62;
  const iris = look.eyes ?? look.aura;
  const r = s.iris * k * (girl ? 1.42 : 1.3);
  const lash = girl ? 11 : 9;
  if (closed) {
    pen(g, [-w, 6], [0, low + 9], [w + 6, out + 6], lash, INK, 0.2);
    if (girl)
      for (const q of [0.6, 0.85])
        pen(g, [w * q, low * 0.6], [w * q + 6, low], [w * q + 15, low + 7], 4);
    return;
  }
  const lid = new Path2D(
    `M${-w} 7 C${-w * 0.62} ${top * 1.12} ${w * 0.22} ${top * 1.36} ${w} ${out} C${w * 0.72} ${low * 1.1} ${-w * 0.3} ${low * 1.5} ${-w} 7Z`,
  );
  g.fillStyle = '#eef0fa';
  g.fill(lid);
  g.save();
  g.clip(lid);
  // Iris: dark above, burning below.
  const cy = (top + low) * 0.42;
  const l = g.createLinearGradient(0, cy - r, 0, cy + r * 1.1);
  l.addColorStop(0, mix(iris, '#0a0718', 0.82));
  l.addColorStop(0.42, mix(iris, '#0a0718', 0.3));
  l.addColorStop(0.75, iris);
  l.addColorStop(1, mix(iris, '#ffffff', 0.55));
  g.fillStyle = l;
  g.beginPath();
  g.ellipse(-1, cy, r * 0.92, r * 1.12, 0, 0, 7);
  g.fill();
  g.strokeStyle = mix(iris, '#07050f', 0.86);
  g.lineWidth = 3.4;
  g.stroke();
  for (let i = 0; i < 14; i++) {
    const a = 0.25 + (i / 13) * 2.64;
    g.strokeStyle = alpha(mix(iris, '#ffffff', 0.7), 0.6);
    g.lineWidth = 1.3;
    g.beginPath();
    g.moveTo(-1 + Math.cos(a) * r * 0.46, cy + Math.sin(a) * r * 0.55);
    g.lineTo(-1 + Math.cos(a) * r * 0.8, cy + Math.sin(a) * r * 0.98);
    g.stroke();
  }
  g.fillStyle = '#06040c';
  g.beginPath();
  g.ellipse(-1, cy, r * (girl ? 0.38 : 0.3), r * (girl ? 0.52 : 0.46), 0, 0, 7);
  g.fill();
  // Shadow of the lid over the eyeball.
  g.fillStyle = 'rgba(34,24,72,.42)';
  g.fill(
    new Path2D(
      `M${-w} 7 C${-w * 0.62} ${top * 1.12} ${w * 0.22} ${top * 1.36} ${w} ${out} L${w} ${out + 9} C${w * 0.22} ${top * 0.66} ${-w * 0.5} ${top * 0.5} ${-w} 12Z`,
    ),
  );
  g.fillStyle = '#fff';
  g.beginPath();
  g.ellipse(-r * 0.4, cy - r * 0.42, r * 0.27, r * 0.34, 0.3, 0, 7);
  g.fill();
  g.beginPath();
  g.ellipse(r * 0.42, cy + r * 0.5, r * 0.12, r * 0.15, 0, 0, 7);
  g.fill();
  g.restore();
  // Upper lash line, heavier outwards and ending in a point.
  g.fillStyle = INK;
  g.fill(
    new Path2D(
      `M${-w - 3} 10 C${-w * 0.64} ${top * 1.12 - 3} ${w * 0.2} ${top * 1.36 - lash * 0.8} ${w + 3} ${out - lash * 0.55} L${w + (girl ? 19 : 13)} ${out - (girl ? 15 : 7)} L${w + 5} ${out + 6} C${w * 0.3} ${top * 1.16} ${-w * 0.5} ${top * 0.92} ${-w - 3} 10Z`,
    ),
  );
  if (girl)
    for (const [x, y, dx, dy] of [
      [w * 0.62, top * 0.92, 11, -15],
      [w * 0.9, top * 0.45, 17, -12],
    ])
      pen(g, [x, y], [x + dx * 0.5, y + dy * 0.3], [x + dx, y + dy], 6, INK, 1);
  pen(g, [w + 3, out + 5], [w * 0.7, low * 1.02], [w * 0.05, low * 1.24], girl ? 4 : 3.4, INK, 0.6);
  pen(
    g,
    [-w * 0.66, top - 9],
    [w * 0.2, top * 1.36 - (girl ? 17 : 13)],
    [w * 0.98, out - 17],
    3,
    alpha(dusk(look.skin, 0.55), 0.95),
  );
}

function face(g: G, look: Look, closed: boolean, shadow: (color: string) => void) {
  const girl = look.body === 'b';
  const skin = look.skin;
  const dark = mix(shade(skin, 0.84), '#a8406a', 0.26);
  const line = mix(shade(skin, 0.3), '#1a0818', 0.45);
  // Ears.
  both(g, () => {
    cel(g, 'M112 -26 C130 -46 146 -34 142 -4 C138 26 124 44 110 40Z', skin, () =>
      blot(g, 'M116 -14 C130 -30 138 -18 133 0 C128 18 120 26 112 26Z', dark),
    );
  });
  cel(g, faceShape(girl), skin, () => {
    // Side away from the light, broken by the cheekbone.
    blot(
      g,
      girl
        ? 'M140 -110 L104 -70 C104 -10 100 26 82 62 C66 98 34 132 0 170 L140 190Z'
        : 'M140 -120 L96 -76 C100 -24 98 6 84 28 L66 60 C76 88 54 130 16 158 L-14 190 L140 200Z',
      dark,
    );
    if (!girl) blot(g, 'M-124 20 C-108 48 -100 80 -76 112 L-92 128 L-130 70Z', alpha(dark, 0.55));
    const s = g.createRadialGradient(-40, -20, 20, -40, -20, 190);
    s.addColorStop(0, 'rgba(255,255,255,.26)');
    s.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = s;
    g.fillRect(-140, -200, 280, 400);
    if (girl)
      both(g, () => {
        const b = g.createRadialGradient(64, 44, 2, 64, 44, 36);
        b.addColorStop(0, 'rgba(240,86,108,.36)');
        b.addColorStop(1, 'rgba(240,86,108,0)');
        g.fillStyle = b;
        g.fillRect(20, 0, 90, 90);
        for (let i = 0; i < 3; i++)
          pen(g, [54 + i * 9, 50], [56 + i * 9, 45], [59 + i * 9, 40], 2.4, 'rgba(206,60,84,.6)');
      });
    shadow(dark);
  });

  both(g, () => {
    g.save();
    g.translate(girl ? 56 : 57, 8);
    eye(g, look, girl, closed);
    // Brows: straight and low for him, a fine arch for her.
    const brow = light(look.hairColor) > 0.5 ? dusk(look.hairColor, 0.4) : '#0d0b16';
    g.fillStyle = brow;
    g.fill(
      new Path2D(
        girl
          ? 'M-36 -42 C-8 -58 26 -60 50 -44 C26 -53 -6 -51 -35 -35Z'
          : 'M-42 -24 L-36 -40 C-6 -51 26 -56 56 -45 C28 -45 -4 -38 -42 -24Z',
      ),
    );
    g.restore();
  });

  // Nose: a hard shadow and very little line.
  const n = NOSE_SHAPES[look.nose ?? 0] ?? NOSE_SHAPES[0];
  const nw = n.wide * (girl ? 0.8 : 1);
  const ny = 20 + 48 * n.len * (girl ? 0.86 : 1);
  const h = n.hump * 1200;
  blot(
    g,
    `M${4 + h} ${ny - 42} L${17 * nw * n.out} ${ny - 4} L${8 * nw} ${ny + 6} L-6 ${ny + 2} L3 ${ny - 6}Z`,
    dark,
  );
  pen(g, [-9 * nw, ny + 1], [-2, ny + 8], [9 * nw, ny + 3], girl ? 3 : 4, line);
  if (!girl || n.hump > 0)
    pen(g, [8, -14], [4 + h, ny - 40], [10 + h * 0.6, ny - 18], 3, alpha(line, 0.65));

  // Mouth.
  const kind = look.mouth ?? 0;
  const my = girl ? 108 : 120;
  const w = (girl ? 21 : 29) * [1, 1.15, 1.1, 0.62, 1, 1.12][kind];
  const [a, b, c] = [
    [2, 3, -3],
    [-9, -9, 9],
    [2, -12, 3],
    [0, 0, 1],
    [1, 1, 1],
    [-2, -11, 4],
  ][kind];
  if (girl || kind === 4) {
    const lip = girl ? '#d2546c' : dark;
    const f = kind === 4 ? 1.7 : 1;
    blot(
      g,
      `M${-w} ${my + a} Q${-w * 0.4} ${my - 5 * f} 0 ${my - 3 * f + c * 0.4} Q${w * 0.4} ${my - 5 * f} ${w} ${my + b} Q0 ${my + 15 * f + c} ${-w} ${my + a}Z`,
      alpha(lip, girl ? 0.8 : 1),
    );
    blot(
      g,
      `M-8 ${my + 7 * f} Q0 ${my + 4 * f} 9 ${my + 7 * f} Q0 ${my + 10 * f} -8 ${my + 7 * f}Z`,
      'rgba(255,255,255,.55)',
    );
  }
  pen(
    g,
    [-w, my + a],
    [0, my + c * 1.6],
    [w, my + b],
    girl ? 4.4 : 5.4,
    girl ? '#5a1428' : line,
    0.25,
  );
  if (kind === 5) {
    g.fillStyle = '#fff';
    g.strokeStyle = line;
    g.lineWidth = 2;
    const t = new Path2D(`M${w * 0.32} ${my + 1} L${w * 0.68} ${my - 3} L${w * 0.54} ${my + 13}Z`);
    g.fill(t);
    g.stroke(t);
  }
  pen(g, [-9, my + 21], [0, my + 25], [10, my + 20], 4, alpha(dark, 0.95));
}

/* ---------- body ---------- */
interface Fit {
  girl: boolean;
  /** Shoulder, waist and hip half widths. */
  sh: number;
  torso: string;
  arm: string;
}
const fit = (girl: boolean): Fit =>
  girl
    ? {
        girl,
        sh: 186,
        torso:
          'M0 640 L-58 640 C-96 668 -150 670 -176 706 C-168 770 -164 800 -160 838 C-172 884 -164 918 -140 950 C-122 1000 -108 1030 -108 1064 C-116 1130 -168 1170 -186 1310 L0 1310Z',
        arm: 'M-168 690 C-222 692 -244 742 -240 812 C-238 890 -236 960 -244 1040 C-250 1130 -252 1220 -246 1310 L-180 1310 C-176 1200 -176 1120 -180 1040 C-178 960 -170 880 -160 800Z',
      }
    : {
        girl,
        sh: 262,
        torso:
          'M0 636 L-78 632 C-130 664 -216 668 -252 712 C-240 780 -226 830 -218 868 C-206 950 -176 1030 -168 1100 C-168 1170 -178 1240 -184 1310 L0 1310Z',
        arm: 'M-236 690 C-308 694 -338 756 -332 838 C-328 920 -322 980 -324 1060 C-328 1150 -324 1240 -312 1310 L-222 1310 C-214 1210 -220 1130 -226 1060 C-224 980 -222 920 -212 846Z',
      };

function body(g: G, hero: Hero, gear: Partial<Record<Slot, Item>>) {
  const look = hero.look;
  const f = fit(look.body === 'b');
  const { girl } = f;
  const skin = look.skin;
  const suit = '#262536';
  const suitDark = '#100e1b';
  // Neck.
  cel(
    g,
    girl
      ? 'M-46 500 L-48 610 C-60 640 -90 652 -120 664 L120 664 C90 652 60 640 48 610 L46 500Z'
      : 'M-70 500 L-72 604 C-92 638 -132 648 -170 662 L170 662 C132 648 92 638 72 604 L70 500Z',
    skin,
    () => {
      const d = mix(shade(skin, 0.76), '#8a3464', 0.34);
      blot(
        g,
        girl
          ? 'M-60 500 L-50 560 C-20 600 30 610 60 640 L140 670 L140 500Z'
          : 'M-80 500 L-74 556 C-30 612 30 622 60 660 L180 670 L180 500Z',
        d,
      );
    },
  );
  both(g, (s) => {
    const lit = s === -1;
    // Arms.
    cel(g, f.arm, lit ? suit : mix(suit, suitDark, 0.4), () => {
      blot(
        g,
        girl
          ? 'M-160 690 L-206 760 C-200 900 -196 1040 -212 1310 L-150 1310Z'
          : 'M-210 690 L-276 780 C-262 900 -262 1060 -274 1310 L-200 1310Z',
        suitDark,
      );
      const x = girl ? -236 : -322;
      for (const y of [1010, 1046, 1078])
        pen(g, [x, y], [x + 40, y + 16], [x + 84, y - 4], 4, suitDark);
      if (lit) pen(g, [x + 8, 780], [x + 4, 900], [x + 8, 1010], 7, 'rgba(150,170,255,.35)');
    });
    if (gear.guantes) gauntlet(g, f, gear.guantes, lit);
  });
  const whole = new Path2D(f.torso);
  whole.addPath(new Path2D(f.torso), new DOMMatrix([-1, 0, 0, 1, 0, 0]));
  cel(g, whole, suit, () => {
    blot(g, 'M40 640 C90 800 70 1000 40 1310 L300 1310 L300 640Z', suitDark);
    pen(g, [0, 960], [-4, 1100], [0, 1300], 4, suitDark);
    both(g, () => pen(g, [-108, 960], [-70, 1100], [-120, 1250], 4, suitDark));
  });
  // Join the two halves: the outline of the clipped paths leaves a seam in the middle.
  blot(g, 'M-5 650 L5 650 L5 1310 L-5 1310Z', suit);
  if (gear.pecho) plate(g, f, gear.pecho);
  belt(g, f, gear.pecho ? paletteOf(gear.pecho) : null);
  outfit(g, hero, f);
  if (gear.pecho) both(g, (s) => pauldron(g, f, gear.pecho!, s === -1));
}

function plate(g: G, f: Fit, item: Item) {
  const c = paletteOf(item);
  const r = item.rank;
  const edge = r ? c.trim : mix(c.trim, '#000000', 0.2);
  both(g, (s) => {
    const lit = s === -1;
    const tone = lit ? c.plate : dusk(c.plate, 0.35);
    if (f.girl) {
      // Corset, then the cuirass over it.
      cel(
        g,
        'M0 934 L-124 916 C-116 990 -104 1030 -104 1066 L0 1096Z',
        steel(g, -120, 920, 30, 1090, c.dark),
        () => {
          for (let i = 0; i < 3; i++)
            pen(g, [-120, 968 + i * 38], [-60, 988 + i * 38], [0, 984 + i * 40], 5, INK);
        },
      );
      cel(
        g,
        'M0 712 C-40 676 -104 668 -146 694 C-168 746 -176 800 -172 846 C-170 904 -126 942 -72 936 C-34 930 -8 910 0 884Z',
        steel(g, -170, 700, -20, 930, tone),
        () => {
          blot(g, 'M-172 850 C-130 912 -60 914 0 850 L0 960 L-190 960Z', dusk(tone, 0.5));
          blot(
            g,
            'M-148 772 C-140 742 -112 726 -92 730 C-116 748 -128 776 -130 806Z',
            'rgba(255,255,255,.5)',
          );
          pen(g, [-146, 700], [-70, 742], [0, 730], 5, INK);
        },
      );
      pen(g, [-172, 850], [-130, 950], [0, 892], 9, edge, 0.4);
    } else {
      for (let i = 0; i < 3; i++) {
        const y = 946 + i * 48;
        const w = 172 - i * 8;
        cel(
          g,
          `M0 ${y} L${-w} ${y - 18} L${-w + 14} ${y + 34} L0 ${y + 56}Z`,
          steel(g, -w, y, 10, y + 60, i % 2 ? tone : c.dark),
        );
      }
      cel(
        g,
        'M0 700 L-92 672 L-206 704 C-234 760 -222 830 -196 886 L-120 944 L0 962Z',
        steel(g, -210, 690, 10, 950, tone),
        () => {
          blot(g, 'M-230 820 L-120 868 L0 850 L0 980 L-240 980Z', dusk(tone, 0.5));
          blot(g, 'M-194 734 L-150 712 L-170 800 L-196 800Z', 'rgba(255,255,255,.42)');
          pen(g, [-206, 706], [-110, 760], [0, 744], 6, INK);
        },
      );
      pen(g, [-206, 832], [-120, 886], [0, 860], 8, edge, 0.4);
    }
    if (r >= 2)
      glow(g, c.glow, 26, () => {
        const y = f.girl ? 960 : 900;
        pen(
          g,
          [-10, y - 20],
          [-70, y + 20],
          [f.girl ? -96 : -160, y - 40],
          7,
          mix(c.glow, '#ffffff', 0.35),
        );
      });
  });
  const y = f.girl ? 744 : 772;
  if (r >= 1)
    cel(
      g,
      `M0 ${y - 70} L20 ${y} L9 ${y + 190} L0 ${y + 214} L-9 ${y + 190} L-20 ${y}Z`,
      steel(g, -20, y, 20, y + 60, c.trim),
    );
  if (r >= 2)
    glow(g, c.glow, 40, () =>
      cel(g, `M0 ${y - 36} L24 ${y} L0 ${y + 42} L-24 ${y}Z`, mix(c.glow, '#ffffff', 0.3), () =>
        blot(g, `M0 ${y - 36} L-24 ${y} L0 ${y + 4}Z`, '#ffffff'),
      ),
    );
  // Gorget.
  const n = f.girl ? 62 : 90;
  cel(
    g,
    `M${-n} 604 C${-n * 0.4} 646 ${n * 0.4} 646 ${n} 604 L${n + 34} 676 C${n * 0.5} 716 ${-n * 0.5} 716 ${-n - 34} 676Z`,
    steel(g, -n, 610, n, 700, c.dark),
    () => pen(g, [-n, 616], [0, 664], [n, 616], 6, edge),
  );
}

function pauldron(g: G, f: Fit, item: Item, lit: boolean) {
  const c = paletteOf(item);
  const r = item.rank;
  const v = item.variant % 3;
  const tone = lit ? c.plate : dusk(c.plate, 0.32);
  g.save();
  // Drawn for his shoulder and brought in for hers.
  g.translate(f.girl ? -196 : -276, f.girl ? 706 : 716);
  g.scale(f.girl ? 0.72 : 1, f.girl ? 0.76 : 1);
  const layers = 1 + Math.min(3, Math.ceil(r / 1.5));
  for (let i = layers - 1; i > 0; i--)
    cel(
      g,
      `M56 ${20 + i * 42} C0 ${10 + i * 42} -56 ${22 + i * 42} -92 ${58 + i * 44} L-78 ${112 + i * 42} C-44 ${82 + i * 42} 10 ${76 + i * 42} 54 ${90 + i * 40}Z`,
      steel(g, -90, i * 42, 60, 120 + i * 42, i % 2 ? c.dark : tone),
    );
  const spikes = [0, 0, 1, 2, 2, 3][r];
  for (let i = 0; i < spikes; i++) {
    const x = -20 - i * 40;
    const y = -44 + i * 34;
    const L = 120 + r * 18 - i * 30;
    const tip: P =
      v === 1
        ? [x - L * 0.75, y - L * 0.55]
        : v === 2
          ? [x - L * 0.2, y - L]
          : [x - L * 0.5, y - L * 0.85];
    const hot = r === 5 && i === 0;
    const spike = () =>
      cel(
        g,
        `M${x - 24} ${y + 22} Q${(x + tip[0]) / 2 - 22} ${(y + tip[1]) / 2 + 8} ${tip[0]} ${tip[1]} Q${(x + tip[0]) / 2 + 26} ${(y + tip[1]) / 2 + 6} ${x + 26} ${y + 6}Z`,
        hot ? c.glow : steel(g, x - 24, y, x + 26, y + 10, c.trim),
      );
    if (hot) glow(g, c.glow, 34, spike);
    else spike();
  }
  cel(
    g,
    'M92 -52 C40 -86 -40 -74 -82 -20 C-108 20 -112 66 -100 106 C-66 60 0 44 78 62 C98 30 104 -14 92 -52Z',
    steel(g, -96, -60, 80, 80, tone),
    () => {
      blot(g, 'M-120 44 C-40 0 40 6 110 26 L110 130 L-120 130Z', dusk(tone, 0.5));
      blot(g, 'M-70 -14 C-46 -46 -10 -58 24 -56 C-10 -40 -44 -14 -58 18Z', 'rgba(255,255,255,.5)');
    },
  );
  if (r >= 1) {
    pen(g, [-100, 100], [-60, 44], [80, 58], 13, c.trim, 0.5);
    pen(g, [-100, 104], [-60, 50], [80, 64], 4, INK, 0.3);
  }
  if (r >= 3)
    glow(g, c.glow, 34, () =>
      cel(g, 'M-14 -34 L10 -6 L-14 26 L-38 -6Z', mix(c.glow, '#ffffff', 0.3), undefined, 4),
    );
  g.restore();
}

function gauntlet(g: G, f: Fit, item: Item, lit: boolean) {
  const c = paletteOf(item);
  const tone = lit ? c.plate : dusk(c.plate, 0.32);
  const [a, b] = f.girl ? [-256, -170] : [-338, -212];
  cel(
    g,
    `M${a - 4} 1104 L${(a + b) / 2} 1072 L${b + 4} 1112 L${b - 4} 1320 L${a + 6} 1320Z`,
    steel(g, a, 1090, b, 1200, tone),
    () => {
      pen(g, [a, 1190], [(a + b) / 2, 1216], [b, 1190], 7, item.rank ? c.trim : INK);
      pen(g, [a, 1250], [(a + b) / 2, 1276], [b, 1250], 5, INK);
    },
  );
  if (item.rank >= 2)
    cel(
      g,
      `M${a + 2} 1130 L${a - 52} 1050 L${a + 4} 1200Z`,
      steel(g, a - 40, 1060, a, 1160, c.trim),
    );
}

function belt(g: G, f: Fit, c: Palette | null) {
  const w = f.girl ? 112 : 172;
  const h = f.girl ? 176 : 182;
  const metal = c?.trim ?? '#b9a77c';
  if (c)
    both(g, (s) => {
      for (let i = 2; i >= 0; i--)
        cel(
          g,
          `M${-20 - i * (h / 3.4)} ${1108 - i * 5} L${-74 - i * (h / 3)} ${1100 - i * 6} L${-92 - i * (h / 2.7)} 1310 L${-14 - i * (h / 3)} 1320Z`,
          steel(
            g,
            -90 - i * 60,
            1100,
            0,
            1320,
            i % 2 ? c.dark : s === -1 ? c.plate : dusk(c.plate, 0.3),
          ),
        );
    });
  cel(
    g,
    `M${-w} 1062 C${-w * 0.4} 1092 ${w * 0.4} 1092 ${w} 1062 L${w + 8} 1106 C${w * 0.4} 1138 ${-w * 0.4} 1138 ${-w - 8} 1106Z`,
    '#3f3028',
    () => blot(g, `M20 1040 L${w + 20} 1040 L${w + 20} 1150 L40 1150Z`, '#211611'),
  );
  cel(g, 'M0 1072 L32 1106 L0 1144 L-32 1106Z', steel(g, -30, 1080, 30, 1140, metal));
}

/** What sets each class apart above the armour. */
function outfit(g: G, hero: Hero, f: Fit) {
  const a = hero.look.aura;
  const k = f.sh / 262;
  if (hero.cls === 'mago' || hero.cls === 'sanador') {
    const cloth = hero.cls === 'mago' ? '#2f2860' : '#e2e3ee';
    both(g, (s) => {
      const c = s === -1 ? cloth : dusk(cloth, hero.cls === 'mago' ? 0.4 : 0.2);
      cel(
        g,
        `M${-74 * k - 8} 612 C${-150 * k} 650 ${-230 * k} 668 ${-258 * k} 712 C${-236 * k} 860 ${-196 * k} 1000 ${-230 * k} 1310 L${-126 * k} 1310 C${-120 * k} 1080 ${-146 * k} 900 ${-126 * k} 780 C${-116 * k} 720 ${-92 * k} 680 ${-60 * k - 8} 650Z`,
        c,
        () => {
          for (const x of [150, 190, 222])
            pen(g, [-x * k, 740], [-x * k + 14, 960], [-x * k - 6, 1300], 5, dusk(c, 0.5));
        },
      );
      glow(g, a, 18, () => pen(g, [-70 * k, 664], [-168 * k, 860], [-130 * k, 1300], 8, a, 0.8));
    });
  }
  if (hero.cls === 'asesino') {
    // Long scarf, one end flying.
    const c = mix(a, '#120c22', 0.35);
    cel(
      g,
      `M60 640 C170 640 260 560 402 604 C330 620 340 660 430 690 C310 720 190 740 70 690Z`,
      dusk(c, 0.3),
      () => pen(g, [80, 676], [220, 640], [380, 640], 6, INK),
    );
    cel(
      g,
      `M${-104 * k - 14} 588 C-70 640 70 640 ${104 * k + 14} 588 C${150 * k + 10} 640 ${130 * k + 10} 700 60 716 C10 728 -60 726 ${-96 * k} 700 C${-140 * k - 6} 670 ${-140 * k - 6} 630 ${-104 * k - 14} 588Z`,
      c,
      () => {
        blot(
          g,
          'M20 640 C80 640 120 610 190 560 L190 760 L-30 760 C40 720 60 690 20 640Z',
          dusk(c, 0.5),
        );
        for (let i = 0; i < 3; i++)
          pen(
            g,
            [-116 + i * 22, 640 + i * 14],
            [-10, 690 + i * 14],
            [110 - i * 18, 634 + i * 16],
            5,
            INK,
          );
      },
    );
  }
  if (hero.cls === 'arquero' || hero.cls === 'guerrero') {
    const s = hero.cls === 'arquero' ? 1 : -1;
    g.save();
    g.scale(s, 1);
    cel(g, `M${-190 * k} 690 L${-140 * k} 672 L${166 * k} 1040 L${150 * k} 1086Z`, '#5d4128', () =>
      blot(g, `M${-190 * k} 710 L${150 * k} 1100 L${100 * k} 1100Z`, '#2f1f12'),
    );
    cel(
      g,
      `M${-30 * k} 820 L${10 * k} 800 L${40 * k} 846 L${-2 * k} 868Z`,
      steel(g, -30, 800, 40, 860, '#c9b27a'),
    );
    g.restore();
  }
  if (hero.cls === 'tanque')
    both(g, (s) =>
      cel(
        g,
        `M${-76 * k - 6} 560 L${-150 * k} 540 L${-200 * k} 664 L${-96 * k} 690Z`,
        steel(g, -200 * k, 540, -70 * k, 690, s === -1 ? '#8d93a6' : '#4a4e60'),
      ),
    );
}

function cape(g: G, f: Fit, item: Item) {
  const c = paletteOf(item);
  const w = f.sh;
  const cloth = mix(c.cloth, '#ffffff', 0.06);
  cel(
    g,
    `M${-w * 0.5} 640 C${-w * 1.2} 660 ${-w * 1.5} 800 ${-w * 1.62} 1000 C${-w * 1.74} 1130 ${-w * 1.6} 1220 ${-w * 1.9} 1320 L${w * 2} 1320 C${w * 1.5} 1200 ${w * 1.9} 1080 ${w * 1.6} 930 C${w * 1.46} 780 ${w * 1.2} 660 ${w * 0.5} 640Z`,
    cloth,
    () => {
      blot(
        g,
        `M${w * 0.7} 640 L${w * 2.4} 640 L${w * 2.4} 1320 L${w * 1.1} 1320 C${w * 1.5} 1100 ${w * 1.1} 900 ${w * 0.7} 640Z`,
        dusk(cloth, 0.5),
      );
      both(g, () => {
        for (const k of [1.2, 1.38, 1.52])
          pen(
            g,
            [-w * (k - 0.18), 740],
            [-w * (k + 0.08), 1000],
            [-w * k, 1310],
            7,
            dusk(cloth, 0.7),
            0.4,
          );
      });
    },
  );
  if (item.rank >= 2)
    glow(g, c.glow, 16, () => {
      pen(g, [-w * 1.14, 690], [-w * 1.6, 960], [-w * 1.8, 1320], 7, c.glow, 0.8);
      pen(g, [w * 1.14, 690], [w * 1.72, 900], [w * 1.84, 1320], 7, c.glow, 0.8);
    });
}

/** The weapon hangs behind the shoulder, lit by its element. */
function weapon(g: G, hero: Hero, f: Fit, item: Item) {
  const c = paletteOf(item);
  const r = item.rank;
  const el = elementOf(item);
  const fire = el ? ELEMENTS[el].color : c.glow;
  const metal = r === 5 ? '#4a4c62' : mix(c.trim, '#e8eefc', 0.6);
  g.save();
  g.translate(f.sh * 0.72, 720);
  g.rotate(0.5);
  if (f.girl) g.scale(0.88, 0.88);
  const blade = (x: number, w: number, L: number) => {
    g.save();
    g.translate(x, 0);
    glow(g, fire, el ? 60 : 0, () =>
      cel(
        g,
        `M${-w} -60 L${-w * 1.12} ${-L + w * 2.4} L${w * 0.3} ${-L} L${w} ${-L + w * 2.2} L${w} -60Z`,
        steel(g, -w, 0, w, 0, metal),
      ),
    );
    cel(
      g,
      `M${-w * 0.16} -70 L${-w * 0.16} ${-L + w * 3.2} L${w * 0.16} ${-L + w * 3} L${w * 0.16} -70Z`,
      el || r >= 3 ? mix(fire, '#ffffff', 0.4) : dusk(metal, 0.3),
      undefined,
      3,
    );
    for (let i = 0; i < Math.max(0, r - 2); i++) {
      const y = -150 - i * 90;
      cel(
        g,
        `M${-w} ${y} L${-w - 34} ${y - 50} L${-w * 1.05} ${y - 56}Z`,
        steel(g, -w - 30, y, -w, y, metal),
      );
    }
    const gw = w * 1.4 + 26;
    cel(
      g,
      `M${-gw} -76 L0 -54 L${gw} -76 L${gw * 0.7} -38 L0 -22 L${-gw * 0.7} -38Z`,
      steel(g, -gw, -80, gw, -20, c.trim),
    );
    cel(g, 'M-13 -30 L13 -30 L13 110 L-13 110Z', '#2a1c18', () => {
      for (let i = 0; i < 6; i++)
        pen(g, [-14, -10 + i * 22], [0, -2 + i * 22], [14, -18 + i * 22], 5, '#6b4a34');
    });
    g.restore();
  };
  if (hero.cls === 'guerrero') blade(0, 50, 640);
  else if (hero.cls === 'tanque') blade(0, 34, 520);
  else if (hero.cls === 'asesino') {
    blade(-10, 21, 430);
    g.restore();
    g.save();
    g.translate(-f.sh * 0.72, 720);
    g.rotate(-0.5);
    blade(10, 21, 430);
  } else if (hero.cls === 'arquero') {
    glow(g, fire, el ? 46 : 0, () =>
      cel(
        g,
        'M20 300 C-150 180 -170 40 -96 -90 C-170 -240 -140 -380 40 -520 C-60 -380 -86 -240 -30 -90 C-86 40 -70 180 20 300Z',
        steel(g, -170, -300, 20, 100, r ? c.plate : '#6b4a2e'),
      ),
    );
    g.strokeStyle = el ? mix(fire, '#ffffff', 0.5) : '#dfe6ee';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(20, 300);
    g.lineTo(40, -520);
    g.stroke();
  } else {
    cel(g, 'M-12 420 L-10 -330 L10 -330 L12 420Z', steel(g, -12, 0, 12, 0, r ? c.dark : '#5a4030'));
    cel(
      g,
      'M-14 -330 C-110 -380 -106 -480 -30 -560 C-64 -470 -50 -420 0 -392 C50 -420 64 -470 30 -560 C106 -480 110 -380 14 -330Z',
      steel(g, -100, -520, 100, -340, c.trim),
    );
    glow(g, fire, 80, () =>
      cel(g, 'M0 -560 L36 -484 L0 -410 L-36 -484Z', mix(fire, '#ffffff', 0.25), () =>
        blot(g, 'M0 -560 L-36 -484 L0 -470Z', '#ffffff'),
      ),
    );
  }
  g.restore();
}

/* ---------- whole drawing ---------- */
export function drawPortrait(g: G, hero: Hero, gear: Partial<Record<Slot, Item>>, closed = false) {
  const look = hero.look;
  const girl = look.body === 'b';
  const f = fit(girl);
  const t = hairTone(look);
  const head = (fn: () => void) => {
    g.save();
    g.translate(girl ? -10 : 8, girl ? 424 : 404);
    g.rotate(girl ? -0.1 : 0.075);
    g.scale(1.06, 1.06);
    fn();
    g.restore();
  };
  g.save();
  g.translate(ART_W / 2, ART_H);
  // A slight lean, answered by the head, keeps the pose from being a passport photo.
  g.rotate(girl ? 0.05 : -0.035);
  g.translate(0, -ART_H);
  g.lineCap = 'round';
  if (gear.capa) cape(g, f, gear.capa);
  if (gear.arma) weapon(g, hero, f, gear.arma);
  head(() => hairBack(g, look, t));
  body(g, hero, gear);
  head(() => {
    // The fringe drops its own shape as a shadow on the face.
    face(g, look, closed, (color) => {
      if (CUTS[look.hair]?.flow === 'back') return;
      const cut = CUTS[look.hair] ?? CUTS[0];
      const fr = FRINGE[look.fringe ?? cut.fringe] ?? FRINGE[cut.fringe];
      g.fillStyle = color;
      for (const [x, y, w, bend] of fr.c) {
        const rx = fr.part + (x - fr.part) * 0.42;
        g.fill(
          blade({
            a: [rx + 8, -200],
            c: [(rx + x) / 2 + bend + 10, (-190 + y) / 2],
            b: [x + 13, y + 17],
            w: w * 1.2,
          }),
        );
      }
    });
    hairFront(g, look, t);
  });
  g.restore();
}
