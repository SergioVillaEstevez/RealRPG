import { Look } from '../core/models';
import { CUTS, hairBase } from './hair';
import { EYE_SHAPES, NOSE_SHAPES } from './face-shapes';
import { alpha, blot, cel, dusk, G, glow, light, mix, P, pen, rnd } from './ink';
import { shade } from './kit';

/*
 * Webtoon head: long sharp face, narrow eyes under a fine lid, a nose told by its shadow,
 * a black shadow under the chin and hair in a few large flat locks.
 * Units: eyes at y = 8, chin at 222 (196 for her), skull half width 118.
 */

/* ---------- hair ---------- */
interface Lock {
  a: P;
  c: P;
  b: P;
  w: number;
}
const lerp = (u: P, v: P, t: number): P => [u[0] + (v[0] - u[0]) * t, u[1] + (v[1] - u[1]) * t];
const normal = ({ a, b }: Lock): P => {
  const m = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [-(b[1] - a[1]) / m, (b[0] - a[0]) / m];
};
const push = (p: P, n: P, k: number): P => [p[0] + n[0] * k, p[1] + n[1] * k];
/** One lock: wide at the root, a belly, and a sharp tip. */
function shape(k: Lock): Path2D {
  const n = normal(k);
  const h = k.w / 2;
  const p = new Path2D();
  // Same direction as the caps: paths joined with the opposite one would cancel out.
  p.moveTo(...push(k.a, n, -h * 0.75));
  p.quadraticCurveTo(...push(k.c, n, -h * 1.1), ...k.b);
  p.quadraticCurveTo(...push(k.c, n, h * 1.3), ...push(k.a, n, h * 0.75));
  p.closePath();
  return p;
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
  const base = hairBase(h);
  return {
    base,
    soft: dim ? mix(h, '#23222f', 0.7) : mix(shade(base, 0.84), '#3a2450', 0.14),
    dark: dim ? '#14131d' : mix(shade(base, 0.6), '#2a1638', 0.32),
    line: dim ? '#08070d' : mix(shade(base, 0.3), '#120a1c', 0.5),
    lit: dim ? '#8b9ed0' : mix(base, '#ffffff', 0.62),
    tip: look.hairTip,
  };
}
/** Same light for every lock, so roots melt together and only the tips separate. */
function wash(g: G, t: Tone, back: boolean) {
  const l = g.createLinearGradient(-130, -220, 120, 90);
  l.addColorStop(0, back ? t.soft : t.base);
  l.addColorStop(0.45, back ? t.dark : t.base);
  l.addColorStop(1, back ? t.dark : t.soft);
  return l;
}
function mass(g: G, locks: Lock[], t: Tone, cap?: string, back = false): Path2D {
  const all = new Path2D();
  const parts = locks.map(shape);
  if (cap) all.addPath(new Path2D(cap));
  parts.forEach((p) => all.addPath(p));
  g.strokeStyle = t.line;
  g.lineWidth = 6.5;
  g.lineJoin = 'miter';
  g.miterLimit = 4;
  g.stroke(all);
  const fill = wash(g, t, back);
  g.fillStyle = fill;
  if (cap) g.fill(new Path2D(cap));
  locks.forEach((k, i) => {
    g.fillStyle = fill;
    g.fill(parts[i]);
    if (t.tip) {
      const l = g.createLinearGradient(...lerp(k.a, k.b, 0.45), ...k.b);
      const c = back ? dusk(t.tip, 0.3) : t.tip;
      l.addColorStop(0, alpha(c, 0));
      l.addColorStop(1, c);
      g.fillStyle = l;
      g.fill(parts[i]);
    }
    const n = normal(k);
    const s = n[0] > 0 ? 1 : -1;
    const h = k.w / 2;
    // A hard shadow on the far side of every other lock.
    if (i % 2 === 0 || back) {
      g.save();
      g.clip(parts[i]);
      const from = push(lerp(k.a, k.c, 0.5), n, s * h * 0.9);
      const mid = push(lerp(k.c, k.b, 0.2), n, s * h * 0.75);
      pen(g, from, mid, k.b, k.w * 0.55, alpha(back ? t.line : t.dark, back ? 0.45 : 0.6));
      g.restore();
    }
    // Contour only from the middle down.
    for (const e of [1, -1]) {
      const root = push(k.a, n, e * h * 0.75);
      const belly = push(k.c, n, e * h * (e > 0 ? 1.3 : 1.1));
      const t0 = e === s ? 0.14 : 0.36;
      const p = lerp(lerp(root, belly, t0), lerp(belly, k.b, t0), t0);
      pen(g, p, lerp(belly, k.b, t0), k.b, 3.4, t.line);
    }
  });
  return all;
}
/** Two groups of short glints, as if painted with the edge of a brush. */
function glints(g: G, hair: Path2D, t: Tone, x: number, y: number) {
  g.save();
  g.clip(hair);
  for (const [dx, dy, len, w] of [
    [0, 0, 46, 9],
    [15, 6, 34, 4],
    [27, 14, 26, 3.4],
  ])
    pen(
      g,
      [x + dx, y + dy],
      [x + dx - 9, y + dy + len * 0.5],
      [x + dx - 8, y + dy + len],
      w,
      t.lit,
    );
  for (const [dx, dy, len, w] of [
    [0, 0, 40, 7],
    [-10, 10, 26, 3],
  ])
    pen(
      g,
      [-x + 40 + dx, y - 12 + dy],
      [-x + 60 + dx, y + dy + len * 0.4],
      [-x + 63 + dx, y + dy + len],
      w,
      alpha(t.lit, 0.75),
    );
  g.restore();
}

/** Fringes: tip x, tip y, width, bend. Same order as the 3D ones. */
const FRINGE: { part: number; c: [number, number, number, number][] }[] = [
  {
    part: 34,
    c: [
      [-116, 38, 48, -20],
      [-88, 2, 56, -20],
      [-52, -14, 58, -16],
      [118, 40, 44, 20],
      [96, -2, 48, 20],
      [66, -24, 46, 14],
      [-16, -4, 54, -12],
      [24, 36, 74, -10],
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
/** Ends of the back hair and side locks, width, and angles where tips leave the outline. */
const FORM: { back: number; side: number; wide: number; tips: number[] }[] = [
  { back: 84, side: 46, wide: 1, tips: [-1.62, -1.25, -0.8, 0.95, 1.36, 1.7] },
  { back: 760, side: 330, wide: 1.04, tips: [] },
  { back: 46, side: 16, wide: 0.94, tips: [-1.4, 1.3, 1.62] },
  { back: 0, side: 220, wide: 0.98, tips: [] },
  { back: 34, side: 0, wide: 0.9, tips: [] },
  { back: 600, side: 290, wide: 1.18, tips: [] },
  { back: 206, side: 172, wide: 1.1, tips: [] },
  { back: 0, side: 190, wide: 0.98, tips: [] },
  { back: 92, side: 74, wide: 1, tips: [] },
  { back: 300, side: 120, wide: 1.04, tips: [-1.75, -1.4, -1, 1.05, 1.45, 1.8] },
];
const CAP =
  'M-122 6 C-172 -76 -160 -250 0 -252 C160 -250 172 -76 122 6 L112 -50 C104 -112 62 -138 0 -142 C-62 -138 -104 -112 -112 -50 Z';

/** Hair behind the neck and shoulders. */
export function drawBack(g: G, look: Look) {
  const t = toneOf(look);
  const cut = CUTS[look.hair] ?? CUTS[0];
  const s = FORM[look.hair] ?? FORM[0];
  const list: Lock[] = [];
  if (cut.flow === 'tie') {
    if (cut.bun) {
      g.save();
      g.translate(66, -238);
      cel(
        g,
        'M-70 20 C-88 -44 -32 -86 20 -74 C76 -64 90 -8 62 34 C34 70 -44 70 -70 20Z',
        t.base,
        () => {
          blot(g, 'M100 -60 C60 24 0 36 -80 34 L-60 90 L110 90Z', t.soft);
          pen(g, [-60, 30], [-26, -46], [50, -46], 4, t.line);
          pen(g, [-36, 46], [4, -18], [70, -20], 4, t.line);
          pen(g, [-46, -14], [-34, -50], [6, -62], 8, t.lit);
        },
        4,
      );
      g.restore();
    } else {
      for (const [x, y, w, bend] of [
        [286, 250, 96, 70],
        [150, 300, 90, 20],
        [252, 330, 104, 56],
        [196, 400, 110, 36],
      ])
        list.push({ a: [52, -226], c: [190 + bend, -250], b: [x, y], w });
      mass(g, list, t);
    }
    blot(g, 'M-116 -60 C-122 40 -90 90 -60 104 L60 104 C90 90 122 40 116 -60Z', t.dark);
    return;
  }
  const long = s.back > 400;
  const n = long ? 9 : 8;
  const wave = look.hair === 5 ? 1 : 0;
  // From the outside in, so the middle covers the roots.
  const order = Array.from({ length: n }, (_, i) => (i / (n - 1)) * 2 - 1).sort(
    (p, q) => Math.abs(q) - Math.abs(p),
  );
  order.forEach((k, i) => {
    const end = s.back - Math.abs(k) * (long ? 110 : s.back * 0.3) + (rnd(i + 20) - 0.5) * 44;
    const x = k * 116 * s.wide;
    const out = long ? 1.45 + wave * 0.35 : s.back > 250 ? 1.24 : 1.02;
    list.push({
      a: [x * 0.8, -100],
      c: [x * (long ? 1.6 : 1.3) + wave * Math.sin(i * 2.1) * 46, end * 0.45],
      b: [x * out + (rnd(i) - 0.5) * 20, end],
      w: long ? 116 : 74,
    });
  });
  mass(g, list, t, undefined, true);
}

/** Swept back: a clear forehead, hair flowing over the skull and cropped sides. */
function slicked(g: G, t: Tone) {
  const list: Lock[] = [
    // Sideburns and temples.
    { a: [-116, -130], c: [-136, -60], b: [-113, 36], w: 32 },
    { a: [116, -130], c: [136, -60], b: [111, 32], w: 32 },
    // Everything leans to the right, over the skull.
    { a: [-100, -150], c: [-156, -190], b: [-170, -140], w: 44 },
    { a: [-96, -180], c: [-150, -232], b: [-166, -196], w: 46 },
    { a: [110, -150], c: [160, -170], b: [184, -128], w: 48 },
    { a: [100, -186], c: [160, -226], b: [192, -188], w: 54 },
    { a: [60, -210], c: [124, -274], b: [174, -244], w: 58 },
  ];
  const cap =
    'M-122 -10 C-152 -80 -152 -190 -92 -232 C-30 -286 70 -290 118 -230 C154 -180 150 -70 122 -10 L112 -40 C114 -100 100 -136 72 -152 C46 -166 26 -156 12 -140 C-14 -162 -54 -164 -80 -146 C-102 -130 -114 -96 -112 -40 Z';
  const all = mass(g, list, t, cap);
  g.save();
  g.clip(all);
  for (const [x, y, x2, y2, bx, by] of [
    [-104, -110, -134, -150, -132, -196],
    [-78, -144, -104, -196, -62, -248],
    [-42, -156, -58, -222, 10, -268],
    [6, -144, -14, -226, 70, -264],
    [44, -158, 48, -222, 116, -232],
    [80, -146, 110, -186, 146, -176],
    [104, -106, 134, -136, 142, -110],
  ]) {
    // Dark at the root, opening into the lock.
    g.fillStyle = alpha(t.dark, 0.62);
    g.fill(shape({ a: [x + 6, y + 4], c: [x2 + 12, y2 + 6], b: [bx, by], w: 17 }));
    pen(g, [x, y], [x2, y2], [bx, by], 3.8, t.line);
  }
  g.restore();
  glints(g, all, t, -34, -226);
  // The one strand that never obeys.
  mass(g, [{ a: [18, -166], c: [-52, -150], b: [-20, -48], w: 15 }], t);
}

function hairFront(g: G, look: Look, t: Tone) {
  const cut = CUTS[look.hair] ?? CUTS[0];
  const s = FORM[look.hair] ?? FORM[0];
  if (cut.flow === 'back') return slicked(g, t);
  const f = FRINGE[look.fringe ?? cut.fringe] ?? FRINGE[cut.fringe];
  const list: Lock[] = [];
  s.tips.forEach((a, i) => {
    const r = 186 + rnd(i + look.hair) * 26;
    const q = a + (a > 0 ? 0.3 : -0.3);
    list.push({
      a: [Math.sin(a) * 124, -108 - Math.cos(a) * 100],
      c: [Math.sin(a) * 166, -84 - Math.cos(a) * 150],
      b: [Math.sin(q) * r, -92 - Math.cos(q) * r * 0.9],
      w: 50,
    });
  });
  const wave = look.hair === 5 ? 30 : 0;
  for (const k of [-1, 1]) {
    const y = s.side + (k > 0 ? -8 : 6);
    const far = y > 150;
    if (far)
      list.push({
        a: [k * 118, -130],
        c: [k * (156 * s.wide - wave * 0.4), y * 0.36],
        b: [k * (128 * s.wide + wave * 0.7), y * 1.14],
        w: 60,
      });
    list.push({
      a: [k * 116, -130],
      c: [k * ((far ? 140 : 134) * s.wide + wave), y * 0.4],
      b: [k * (far ? 112 * s.wide : 116), y],
      w: far ? 50 : 42,
    });
  }
  for (const [x, y, w, bend] of f.c) {
    const rx = f.part + (x - f.part) * 0.46;
    list.push({
      a: [rx, -190 + Math.abs(x - f.part) * 0.14],
      c: [(rx + x) / 2 + bend, (-176 + y) / 2 - 14],
      b: [x, y],
      w: w * 1.1,
    });
  }
  const all = mass(g, list, t, CAP);
  g.save();
  g.clip(all);
  // The turn of the skull.
  g.fillStyle = alpha(t.dark, 0.4);
  g.fill(new Path2D('M190 -280 L40 -262 C118 -226 140 -120 118 10 L118 420 L190 420Z'));
  // Long strokes from the crown, open at both ends.
  const o = f.part * 0.7;
  for (const [x, y, w] of [
    [-128, -120, 3.4],
    [-92, -164, 2.6],
    [-44, -186, 2.8],
    [62, -186, 2.6],
    [108, -150, 3.4],
    [132, -96, 2.8],
  ])
    pen(g, [o + (x - o) * 0.24, -240], [o + (x - o) * 0.8, -232], [x, y], w, t.line);
  g.restore();
  glints(g, all, t, -58, -176);
  // Loose hairs.
  if (s.tips.length) {
    pen(g, [-140, -120], [-168, -84], [-196, -92], 4, t.line, 0.8);
    pen(g, [142, -70], [156, -34], [178, -30], 4, t.line, 0.8);
  }
}

/* ---------- face ---------- */
function eye(g: G, look: Look, girl: boolean, closed: boolean, fierce: boolean) {
  const s = EYE_SHAPES[look.eyeShape ?? 0] ?? EYE_SHAPES[0];
  const w = s.w * (girl ? 1.06 : 1.04);
  const up = s.up * (girl ? 1.5 : 1.04);
  const lo = s.low * (girl ? 1.35 : 1.05);
  const out = s.out * (girl ? 1.15 : 1);
  const r = s.iris * (girl ? 1.46 : 1.1);
  const thick = girl ? 7.5 : 5.4;
  const line = '#0d0911';
  const iris = look.eyes ?? look.aura;
  const brow =
    light(look.hairColor) > 0.42 ? mix(shade(look.hairColor, 0.5), '#1d0f1c', 0.4) : line;
  const top = up - (girl ? 21 : 13);
  // Brow: thin, almost straight, pressing on the eye.
  g.fillStyle = brow;
  g.fill(
    new Path2D(
      girl
        ? `M${-w + 2} ${top + 6} Q${w * 0.3} ${top - 9} ${w + 12} ${top + 3} Q${w * 0.3} ${top - 3} ${-w + 1} ${top + 11}Z`
        : `M${-w - 4} ${top + 9} Q${w * 0.2} ${top - 5} ${w + 18} ${top - 4 + out * 0.4} Q${w * 0.2} ${top + 3} ${-w - 2} ${top + 15}Z`,
    ),
  );
  if (closed) {
    pen(g, [-w, 5], [0, lo + 8], [w + 6, out + 6], thick, line, 0.2);
    return;
  }
  const lid = new Path2D(
    `M${-w} 6 C${-w * 0.55} ${up * 1.2} ${w * 0.3} ${up * 1.5} ${w} ${out} C${w * 0.7} ${lo * 1.25} ${-w * 0.35} ${lo * 1.5} ${-w} 6Z`,
  );
  g.fillStyle = '#f3f3f7';
  g.fill(lid);
  g.save();
  g.clip(lid);
  const cy = lo - r * 0.84;
  const cx = -1;
  const disc = (k: number, q = k) => {
    g.beginPath();
    g.ellipse(cx, cy, r * k, r * q, 0, 0, 7);
    g.fill();
  };
  g.fillStyle = mix(iris, '#0c0716', 0.84);
  disc(1, 1.08);
  const l = g.createLinearGradient(0, cy - r, 0, cy + r);
  l.addColorStop(0, mix(iris, '#120c20', fierce ? 0.2 : 0.72));
  l.addColorStop(0.55, fierce ? iris : mix(iris, '#2a2238', 0.24));
  l.addColorStop(1, mix(iris, '#ffffff', fierce ? 0.6 : 0.34));
  g.fillStyle = l;
  disc(0.84, 0.92);
  g.fillStyle = '#0a0610';
  disc(fierce ? 0.22 : 0.38, 0.44);
  // Shadow of the lid.
  g.fillStyle = 'rgba(46,34,62,.45)';
  g.fill(
    new Path2D(
      `M${-w} 6 C${-w * 0.55} ${up * 1.2} ${w * 0.3} ${up * 1.5} ${w} ${out} L${w} ${out + 6} C${w * 0.3} ${up * 0.9} ${-w * 0.45} ${up * 0.66} ${-w} 9Z`,
    ),
  );
  g.fillStyle = '#fff';
  g.beginPath();
  g.ellipse(cx - r * 0.42, cy - r * 0.12, r * 0.22, r * 0.27, 0.2, 0, 7);
  g.fill();
  g.beginPath();
  g.ellipse(cx + r * 0.42, cy + r * 0.42, r * 0.11, r * 0.13, 0, 0, 7);
  g.fill();
  g.restore();
  if (fierce)
    glow(g, iris, 30, () => {
      g.globalAlpha = 0.55;
      g.fillStyle = mix(iris, '#ffffff', 0.3);
      disc(0.5, 0.5);
      pen(g, [4, cy], [w + 20, out - 8], [w + 74, out - 34], 6, mix(iris, '#ffffff', 0.35), 0.6);
      g.globalAlpha = 1;
    });
  // Lid: a fine line that gains weight outwards and overshoots.
  const wing = girl ? 13 : 9;
  g.fillStyle = line;
  g.fill(
    new Path2D(
      `M${-w - 2} 8 C${-w * 0.56} ${up * 1.2 - 2} ${w * 0.3} ${up * 1.5 - thick} ${w + 2} ${out - thick * 0.6} L${w + wing} ${out - (girl ? 7 : 1)} L${w + 2} ${out + 3} C${w * 0.34} ${up * 1.5 + thick * 0.3} ${-w * 0.5} ${up * 1.2 + 2.4} ${-w - 2} 8Z`,
    ),
  );
  if (girl) {
    pen(g, [w * 0.74, up * 0.62], [w * 0.98, up * 0.72], [w + 9, up * 0.96], 4.4, line, 1);
    pen(g, [w * 0.98, out + 2], [w * 0.9, out + 8], [w + 5, out + 9], 3, line, 1);
  }
  pen(g, [w * 0.94, out + 5], [w * 0.62, lo * 1.12], [-w * 0.12, lo * 1.16], 2.6, line);
  pen(g, [-w - 1, 6], [-w - 5, 9], [-w - 8, 13], 2.4, line, 0.8);
  // Fold above the eye.
  pen(
    g,
    [-w * 0.5, up * 1.02 - 5],
    [w * 0.3, up * 1.36 - 8],
    [w * 0.96, out - thick - 5],
    2.2,
    alpha(mix(shade(look.skin, 0.42), '#2a1020', 0.4), 0.9),
  );
}

const tones = (skin: string) => ({
  dark: mix(shade(skin, 0.79), '#8a3a4c', 0.22),
  line: mix(shade(skin, 0.24), '#12070f', 0.55),
});
/** Eyes, nose and mouth: the same pen for the illustration and for the skin of the 3D head. */
export function paintFeatures(
  g: G,
  look: Look,
  o: { turn: number; closed: boolean; fierce?: boolean; flip?: boolean },
) {
  const { turn: T, closed, fierce = false, flip = false } = o;
  const girl = look.body === 'b';
  const { dark, line } = tones(look.skin);
  for (const k of [-1, 1]) {
    g.save();
    g.translate(k * (girl ? 60 : 65) + 14 * T - (k > 0 ? 3 * T : 0), 10);
    g.scale(k * (k > 0 ? 1 - 0.13 * T : 1), 1);
    eye(g, look, girl, closed, fierce);
    g.restore();
  }

  g.save();
  if (flip) g.scale(-1, 1);
  // Nose: the shadow of the bridge and a broken line.
  const n = NOSE_SHAPES[look.nose ?? 0] ?? NOSE_SHAPES[0];
  const x = 1 + 21 * T;
  const ny = girl ? 34 + 54 * n.len : 26 + 80 * n.len;
  const nw = (girl ? 13 : 21) * (0.45 + 0.55 * n.wide) * n.out;
  const hump = n.hump * 1400;
  if (girl) {
    blot(g, `M${x - 3} ${ny - 24} L${x + nw} ${ny - 5} L${x - 1} ${ny + 4}Z`, dark);
    pen(g, [x + 1, ny - 13], [x + 5, ny - 2], [x - 4, ny + 3], 3, line);
  } else {
    blot(
      g,
      `M${x - 2} 30 L${x + 6 + hump} ${ny - 52} L${x + nw} ${ny - 20} L${x + 4} ${ny + 3} L${x - 2} ${ny - 4}Z`,
      dark,
    );
    pen(g, [x - 1, 30], [x + 1 + hump, ny - 50], [x, ny - 26], 2.8, line);
    pen(g, [x, ny - 20], [x + 2, ny - 6], [x - 1, ny + 3], 3.6, line, 0.4);
  }
  if (n.wide > 1.2)
    for (const k of [-1, 1])
      pen(g, [x + k * 16, ny - 10], [x + k * 21, ny - 2], [x + k * 13, ny + 1], 2.6, line);
  g.restore();

  // Mouth: a line that breaks in the middle and the shadow of the lip.
  const kind = look.mouth ?? 0;
  const my = girl ? 128 : 151;
  const mx = 17 * T;
  const w = (girl ? 20 : 33) * [1, 1.08, 1.05, 0.62, 1, 1.1][kind];
  const [a, b, c] = [
    [1, 1, -1],
    [-7, -7, 6],
    [2, -9, 2],
    [0, 0, 0],
    [1, 1, 0],
    [0, -8, 3],
  ][kind];
  const lip = girl ? mix(dark, '#c23f58', 0.5) : dark;
  if (girl || kind === 4)
    blot(
      g,
      `M${mx - w * 0.72} ${my + 1} Q${mx - 5} ${my - 6} ${mx} ${my - 3} Q${mx + 5} ${my - 6} ${mx + w * 0.72} ${my + 1} Q${mx} ${my + (kind === 4 ? 21 : 13) + c} ${mx - w * 0.72} ${my + 1}Z`,
      alpha(lip, girl ? 0.75 : 0.6),
    );
  const ends: [P, P] = [
    [mx - w, my + a],
    [mx + w, my + b],
  ];
  if (girl || c > 1) pen(g, ends[0], [mx, my + c * 1.8], ends[1], girl ? 3.2 : 3.4, line, 0.2);
  else {
    pen(g, ends[0], [mx - w * 0.5, my - 2], [mx - 4, my], 3.2, line);
    pen(g, [mx + 4, my], [mx + w * 0.5, my - 2], ends[1], 3.2, line);
  }
  if (kind === 5) {
    const tooth = new Path2D(
      `M${mx + w * 0.34} ${my - 1} L${mx + w * 0.66} ${my - 5} L${mx + w * 0.54} ${my + 9}Z`,
    );
    g.fillStyle = '#fff';
    g.fill(tooth);
    g.strokeStyle = line;
    g.lineWidth = 1.6;
    g.stroke(tooth);
  }
  const ly = my + (girl ? 15 : 17);
  pen(g, [mx - w * 0.36, ly], [mx, ly + 4], [mx + w * 0.4, ly - 1], girl ? 3 : 4.4, dark);
}

export function drawHead(g: G, look: Look, closed: boolean, fierce: boolean) {
  const girl = look.body === 'b';
  const t = toneOf(look);
  const skin = look.skin;
  const { dark, line } = tones(skin);
  // How far the face turns to the right: features slide, the far side narrows.
  const T = girl ? 0.4 : 0.35;
  const chin = girl ? 180 : 212;
  const jaw = girl ? 98 : 122;
  const jw = girl ? 88 : 99;
  const tip = girl ? 15 : 19;
  const cx = 15 * T;
  const outline = `M${-117 + 3 * T} -80 C${-120 + 3 * T} 0 ${-jw - 14 + 5 * T} ${jaw - 50} ${-jw + 8 * T} ${jaw} C${-jw + (girl ? 8 : 15) + 9 * T} ${jaw + (girl ? 42 : 34)} ${-tip - 26 + cx} ${chin - 14} ${-tip + cx} ${chin - 4} Q${cx} ${chin + 6} ${tip + cx} ${chin - 4} C${tip + 26 + cx} ${chin - 14} ${jw - (girl ? 8 : 16) - 2 * T} ${jaw + (girl ? 42 : 34)} ${jw - 5 * T} ${jaw} C${jw + 14 - 7 * T} ${jaw - 50} ${118 - 10 * T} 0 ${116 - 9 * T} -80 C112 -212 -112 -212 ${-117 + 3 * T} -80Z`;

  // The solid black under the chin.
  const nk = girl ? 48 : 73;
  blot(
    g,
    `M${-nk} ${jaw + 10} L${-nk} ${jaw + 40} C${-nk + 20} ${chin + 6} ${-20 + cx} ${chin + 34} ${cx} ${chin + 38} C${26 + cx} ${chin + 36} ${nk - 8} ${chin + 10} ${nk} ${jaw + 56} L${nk} ${jaw + 10}Z`,
    '#120c14',
  );

  // Ears, unless the hair covers them. The far one turns out of sight.
  const flow = (CUTS[look.hair] ?? CUTS[0]).flow;
  const bare = flow !== 'fall' || (FORM[look.hair] ?? FORM[0]).side < 80;
  for (const k of [-1, 1]) {
    if (!bare || (k > 0 && girl && flow === 'fall')) continue;
    g.save();
    g.scale(k, 1);
    g.translate(k > 0 ? -15 * T : -3 * T, 0);
    cel(
      g,
      'M108 -8 C120 -38 154 -34 157 -2 C158 32 140 70 118 78 C110 80 108 60 108 40Z',
      k > 0 ? mix(skin, dark, 0.6) : skin,
      () => blot(g, 'M112 8 C122 -20 142 -18 143 4 C143 26 130 44 122 56 L108 60Z', dark),
      2.8,
    );
    pen(g, [120, -12], [148, -26], [147, 6], 2.6, line);
    pen(g, [147, 6], [144, 30], [126, 42], 2.6, line);
    pen(g, [124, 10], [136, 16], [124, 34], 2.4, line);
    g.restore();
  }

  cel(
    g,
    outline,
    skin,
    () => {
      // One hard shadow from temple to chin.
      blot(
        g,
        girl
          ? `M140 -120 L92 -60 C88 -10 96 20 86 52 C78 92 62 120 ${34 + cx} 160 L${6 + cx} 204 L150 220Z`
          : `M140 -120 L88 -60 C82 -20 94 10 84 44 L72 78 C74 116 58 152 ${30 + cx} 190 L${2 + cx} 230 L150 240Z`,
        dark,
      );
      // The hair drops its own shape on the forehead.
      const cut = CUTS[look.hair] ?? CUTS[0];
      g.fillStyle = dark;
      if (cut.flow === 'back')
        g.fill(
          new Path2D(
            'M-120 -40 C-100 -130 -60 -148 6 -126 C60 -146 100 -130 120 -40 L120 -200 L-120 -200Z',
          ),
        );
      else {
        const f = FRINGE[look.fringe ?? cut.fringe] ?? FRINGE[cut.fringe];
        for (const [x, y, w, bend] of f.c) {
          const rx = f.part + (x - f.part) * 0.46;
          g.fill(
            shape({
              a: [rx + 8, -170],
              c: [(rx + x) / 2 + bend + 10, (-160 + y) / 2],
              b: [x + 13, y + 15],
              w: w * 1.15,
            }),
          );
        }
      }
      if (girl)
        for (const x of [-62, 78]) {
          const b = g.createRadialGradient(x, 58, 2, x, 58, 34);
          b.addColorStop(0, 'rgba(226,84,100,.09)');
          b.addColorStop(1, 'rgba(226,84,100,0)');
          g.fillStyle = b;
          g.fillRect(x - 40, 18, 80, 80);
        }
    },
    3.4,
  );

  paintFeatures(g, look, { turn: T, closed, fierce });
  hairFront(g, look, t);
}
