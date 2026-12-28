import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Vector3 } from 'three';
import { Hero } from '../core/models';
import { light, mix } from './ink';
import { loft, Paint, Rig, shade, sheet, V3 } from './kit';

/**
 * A haircut is one surface split into clumps that share their edges, so nothing ever lies
 * on top of something else: the fringe is simply the front hem of that same surface.
 */
interface Cut {
  name: string;
  /** Down from the crown, combed back, gathered at a point, or shaved. */
  flow: 'fall' | 'back' | 'tie' | 'none';
  fringe: number;
  /** Heights where it ends: beside the face, over the ear, at the nape. */
  hem: V3;
  /** Lift of the crown, how far tips flick out, disorder of the clumps, waves. */
  vol: number;
  flick: number;
  mess: number;
  wave?: number;
  bun?: boolean;
  /** Combed back flat and shiny. */
  slick?: boolean;
  /** Volume over the forehead: height, where it peaks, and how far it is combed to a side. */
  quiff?: { high: number; at: number; side: number };
  /** Sides cropped so short that some skin shows. */
  fade?: boolean;
  /** Short all round but the nape. */
  mullet?: boolean;
  /** Some strands fall over the forehead. */
  loose?: boolean;
}
export const CUTS: Cut[] = [
  {
    name: 'Despeinado',
    flow: 'fall',
    fringe: 0,
    hem: [0.035, 0.07, 0.0],
    vol: 0.024,
    flick: 0.03,
    mess: 1,
  },
  {
    name: 'Largo liso',
    flow: 'fall',
    fringe: 1,
    hem: [-0.14, -0.3, -0.5],
    vol: 0.008,
    flick: 0,
    mess: 0.25,
  },
  {
    name: 'Corto',
    flow: 'fall',
    fringe: 5,
    hem: [0.075, 0.1, 0.045],
    vol: 0.01,
    flick: 0.014,
    mess: 0.7,
  },
  {
    name: 'Coleta alta',
    flow: 'tie',
    fringe: 2,
    hem: [-0.07, 0, 0],
    vol: 0.004,
    flick: 0,
    mess: 0.3,
  },
  {
    name: 'Hacia atrás',
    flow: 'back',
    fringe: 0,
    hem: [0, 0, 0.0],
    vol: 0.02,
    flick: 0.03,
    mess: 0.8,
  },
  {
    name: 'Ondulado',
    flow: 'fall',
    fringe: 2,
    hem: [-0.1, -0.22, -0.4],
    vol: 0.014,
    flick: 0.012,
    mess: 0.5,
    wave: 1,
  },
  {
    name: 'Bob',
    flow: 'fall',
    fringe: 2,
    hem: [-0.045, -0.05, -0.045],
    vol: 0.012,
    flick: -0.014,
    mess: 0.25,
  },
  {
    name: 'Recogido',
    flow: 'tie',
    fringe: 1,
    hem: [-0.05, 0, 0],
    vol: 0.004,
    flick: 0,
    mess: 0.3,
    bun: true,
  },
  {
    name: 'Raya al medio',
    flow: 'fall',
    fringe: 1,
    hem: [0.0, 0.035, -0.015],
    vol: 0.016,
    flick: 0.004,
    mess: 0.4,
  },
  {
    name: 'Lobo',
    flow: 'fall',
    fringe: 4,
    hem: [-0.02, 0.0, -0.12],
    vol: 0.02,
    flick: 0.034,
    mess: 1,
  },
  {
    name: 'Tupé',
    flow: 'back',
    fringe: 0,
    hem: [0, 0, 0],
    vol: 0.01,
    flick: 0.012,
    mess: 0.45,
    quiff: { high: 0.05, at: 0.06, side: 0 },
    fade: true,
  },
  {
    name: 'Tupé de lado',
    flow: 'back',
    fringe: 0,
    hem: [0, 0, 0],
    vol: 0.01,
    flick: 0.012,
    mess: 0.5,
    quiff: { high: 0.044, at: 0.065, side: 0.55 },
    fade: true,
  },
  {
    name: 'Tupé suelto',
    flow: 'back',
    fringe: 0,
    hem: [0, 0, 0],
    vol: 0.01,
    flick: 0.034,
    mess: 1,
    quiff: { high: 0.04, at: 0.07, side: 0.25 },
    loose: true,
  },
  {
    name: 'Engominado',
    flow: 'back',
    fringe: 0,
    hem: [0, 0, 0],
    vol: 0.007,
    flick: 0.004,
    mess: 0.3,
    slick: true,
  },
  {
    name: 'Raya al lado',
    flow: 'back',
    fringe: 0,
    hem: [0, 0, 0],
    vol: 0.008,
    flick: 0.006,
    mess: 0.35,
    quiff: { high: 0.022, at: 0.08, side: 0.95 },
    fade: true,
  },
  {
    name: 'Mullet',
    flow: 'fall',
    fringe: 5,
    hem: [0.07, 0.088, -0.14],
    vol: 0.018,
    flick: 0.02,
    mess: 0.8,
    mullet: true,
  },
  {
    name: 'Mullet revuelto',
    flow: 'fall',
    fringe: 0,
    hem: [0.035, 0.07, -0.17],
    vol: 0.026,
    flick: 0.036,
    mess: 1,
    mullet: true,
  },
  {
    name: 'Mullet con tupé',
    flow: 'back',
    fringe: 0,
    hem: [0, 0, -0.14],
    vol: 0.01,
    flick: 0.02,
    mess: 0.7,
    quiff: { high: 0.042, at: 0.06, side: 0.15 },
    mullet: true,
  },
  {
    name: 'Mullet ondulado',
    flow: 'fall',
    fringe: 1,
    hem: [0.03, 0.07, -0.17],
    vol: 0.02,
    flick: 0.02,
    mess: 0.7,
    wave: 1,
    mullet: true,
  },
  {
    name: 'Rapado',
    flow: 'none',
    fringe: 0,
    hem: [0, 0, 0],
    vol: 0,
    flick: 0,
    mess: 0,
    fade: true,
  },
];

interface Fringe {
  name: string;
  /** Edges of the clumps, as angles from the front, and the height of each tip. */
  edge: number[];
  tip: number[];
  /** Where the parting is and how the hair is pushed away from it. */
  part: number;
  sweep: (a: number) => number;
  tooth: number;
  /** Angle where the hair parts and the forehead shows. */
  split?: number;
}
export const FRINGE_CUTS: Fringe[] = [
  {
    name: 'Revuelto',
    edge: [-0.98, -0.64, -0.34, -0.06, 0.2, 0.5, 0.98],
    tip: [0.042, 0.076, 0.042, 0.074, 0.082, 0.048],
    part: 0.015,
    sweep: (a) => 0.1 * Math.exp(-((a / 0.8) ** 2)),
    tooth: 0.062,
  },
  {
    name: 'Cortina',
    edge: [-0.98, -0.66, -0.33, 0, 0.33, 0.66, 0.98],
    tip: [0.0, 0.026, 0.05, 0.05, 0.026, 0.0],
    part: 0,
    sweep: (a) => Math.sign(a || 1) * 0.34 * Math.exp(-((a / 0.62) ** 2)),
    tooth: 0.06,
    split: 0,
  },
  {
    name: 'De lado',
    edge: [-0.98, -0.62, -0.28, 0.06, 0.38, 0.66, 0.98],
    tip: [0.012, 0.042, 0.066, 0.078, 0.068, 0.02],
    part: 0.045,
    sweep: (a) => (a > 0.38 ? 0.06 : -0.24 * Math.exp(-(((a - 0.1) / 0.62) ** 2))),
    tooth: 0.055,
    split: 0.38,
  },
  {
    name: 'Recto',
    edge: [-0.98, -0.7, -0.42, -0.14, 0.14, 0.42, 0.7, 0.98],
    tip: [0.067, 0.078, 0.074, 0.078, 0.074, 0.078, 0.067],
    part: 0,
    sweep: () => 0,
    tooth: 0.018,
  },
  {
    name: 'Sobre un ojo',
    edge: [-0.98, -0.66, -0.36, -0.08, 0.2, 0.52, 0.98],
    tip: [-0.01, 0.026, 0.032, 0.07, 0.088, 0.042],
    part: 0.05,
    sweep: (a) => (a > 0.52 ? 0.05 : -0.18 * Math.exp(-(((a - 0.1) / 0.7) ** 2))),
    tooth: 0.066,
    split: 0.52,
  },
  {
    name: 'Corto',
    edge: [-0.98, -0.66, -0.36, -0.08, 0.2, 0.52, 0.98],
    tip: [0.076, 0.09, 0.074, 0.094, 0.078, 0.084],
    part: 0.03,
    sweep: (a) => 0.16 * Math.exp(-((a / 0.8) ** 2)),
    tooth: 0.044,
  },
];

const C = new Vector3(0, 0.15, -0.016);
const R = [0.105, 0.112, 0.118];
/** Length of hair from the crown to the widest point of the head. */
const DOME = 0.19;
/** Lengths between which a parting opens: from the hairline, not from the crown. */
const PARTING: [number, number] = [0.18, 0.27];
function ss(a: number, b: number, v: number) {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
/** 1 where the hairline goes up, at each side of the forehead. */
const temple = (u: number) => Math.exp(-(((Math.abs(u) - 0.5) / 0.2) ** 2));
const rnd = (i: number) => {
  const v = Math.sin(i * 127.1 + 3.7) * 43758.5453;
  return v - Math.floor(v);
};
const onHead = (d: Vector3, off: number): V3 => {
  d.normalize();
  return [C.x + d.x * (R[0] + off), C.y + d.y * (R[1] + off), C.z + d.z * (R[2] + off)];
};
const slerp = (a: Vector3, b: Vector3, t: number) => {
  const w = Math.acos(Math.max(-1, Math.min(1, a.dot(b))));
  if (w < 1e-4) return a.clone();
  const k = Math.sin(w);
  return a
    .clone()
    .multiplyScalar(Math.sin((1 - t) * w) / k)
    .addScaledVector(b, Math.sin(t * w) / k);
};

/** Edges between clumps, wider and narrower the messier the cut. */
const split = (from: number, span: number, count: number, mess: number, seed: number) =>
  Array.from({ length: count + 1 }, (_, i) => {
    const j = i && i < count ? (rnd(i * 7 + seed) - 0.5) * 0.75 * mess : 0;
    return from + (span * (i + j)) / count;
  });

/** Point at a place across the hair, a length along it and a height over the surface. */
type Surface = (u: number, s: number, off: number) => V3;
interface Clump {
  from: number;
  to: number;
  s0: number;
  /** Where neighbours part ways, and where the point ends. */
  notch: number;
  end: number;
  bulge: number;
  base: (s: number, q: number) => number;
  drift?: number;
  /** Length over which the clump rises from the scalp. */
  root?: number;
  rows?: number;
}
function clump(f: Surface, c: Clump): BufferGeometry {
  const rows = c.rows ?? 13;
  const M = 4;
  const sides = M + 3;
  const mid = (c.from + c.to) / 2;
  const half = (c.to - c.from) / 2;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= rows; i++) {
    const t = i / rows;
    const s = c.s0 + (c.end - c.s0) * t;
    const q = c.notch < c.end ? Math.max(0, (s - c.notch) / (c.end - c.notch)) : 0;
    const w = q >= 1 ? 0.01 : Math.pow(1 - q, 0.95);
    const at = mid + (c.drift ?? 0) * q * q;
    const b = c.base(s, q);
    const thick = c.bulge * (0.35 + 0.65 * w) * (c.root ? ss(0, c.root, s - c.s0) : 1);
    const put = (x: number, off: number) => {
      // Never quite on the edge: the two sides of a parting go opposite ways.
      pos.push(...f(at + x * half * w * 0.998, s, off));
      uv.push(x, t);
    };
    for (let j = 0; j <= M; j++) {
      const x = (j / M) * 2 - 1;
      // A sharp ridge a little off centre reads as a brushed lock.
      put(x, b + thick * Math.pow(1 - x * x, 0.8));
    }
    put(0.5, b - 0.005);
    put(-0.5, b - 0.005);
  }
  for (let i = 0; i < rows; i++)
    for (let s = 0; s < sides; s++) {
      const a = i * sides + s,
        b = i * sides + ((s + 1) % sides),
        d = a + sides,
        e = b + sides;
      idx.push(a, d, e, a, e, b);
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Black hair is painted as a cold dark grey, or no shape would show in it. */
export const hairBase = (h: string) =>
  light(h) < 0.16 ? mix(h, '#3c3b4c', 0.62) : mix(h, '#8a7f8c', light(h) > 0.72 ? 0.06 : 0.12);

export function buildHair(rig: Rig, hero: Hero, face: (x: number, y: number) => number) {
  const look = hero.look;
  const cut = CUTS[look.hair] ?? CUTS[0];
  const fr = FRINGE_CUTS[look.fringe ?? cut.fringe] ?? FRINGE_CUTS[cut.fringe];
  const base = hairBase(look.hairColor);
  const tones = [1, 0.9, 1.08].map((k): Paint => ({
    color: shade(base, k),
    kind: 'hair',
    tip: look.hairTip && shade(look.hairTip, k),
  }));
  let n = 0;
  const add = (f: Surface, c: Clump, sway = 0) =>
    rig.add('head', clump(f, c), { ...tones[n++ % 3], sway });
  const vol = cut.vol;

  // Scalp: what shows between clumps, and the shaved sides of the cuts combed back.
  const scalp = (u: number) => {
    const a = Math.abs(u);
    // Combed back it shows whole: a peak in the middle and higher at the temples.
    const front =
      cut.flow === 'back'
        ? 0.198 - 0.01 * temple(u)
        : 0.198 + (cut.flow === 'none' ? 0.0035 * Math.sin(u * 23) : 0);
    return (
      front +
      (0.255 - front) * ss(0.62, 1.15, a) -
      0.02 * ss(1.15, 1.4, a) +
      (cut.flow === 'back' || cut.flow === 'none' ? 0.045 + 0.03 * ss(2.4, 3.1, a) : 0.025) *
        ss(1.65, 2.1, a)
    );
  };
  rig.add(
    'head',
    sheet(
      (k, t) => {
        const u = Math.PI - k * Math.PI * 2;
        const s = t * scalp(u);
        const d = new Vector3(Math.sin(u), 0, Math.cos(u));
        if (s <= DOME) {
          const p = onHead(
            slerp(new Vector3(0, 1, 0), d, s / DOME),
            0.0065 - 0.011 * (1 - ss(0.02, 0.085, s)),
          );
          if (d.z > 0.3) p[2] = Math.max(p[2], face(p[0], p[1]) + 0.002);
          return p;
        }
        const y = C.y - (s - DOME);
        const hug = 1 - (0.15 - y) * 0.75;
        const x = d.x * (R[0] + 0.004) * hug;
        const z = C.z + d.z * (R[2] + 0.0065) * hug - (0.15 - y) * 0.1;
        return [x, y, d.z > 0.3 ? Math.max(z, face(x, y) + 0.002) : z];
      },
      cut.flow === 'none' ? 72 : 30,
      10,
      0.002,
    ),
    {
      color: shade(base, cut.flow === 'back' ? 0.78 : cut.flow === 'none' ? 0.72 : 0.66),
      kind: 'hair',
    },
  );

  const fall: Surface = (u, s, off) => {
    const front = Math.exp(-((u / 1.0) ** 2));
    const a = u + fr.sweep(u) * ss(...PARTING, s) * (1 - ss(0.9, 1.5, Math.abs(u)));
    const pole = new Vector3(fr.part, 0.112, -0.01 + 0.045 * Math.cos(u)).normalize();
    const lift = vol * Math.sin(Math.PI * Math.min(1, s / 0.27)) * (0.75 + 0.45 * front);
    const o = off + lift;
    if (s <= DOME)
      return onHead(slerp(pole, new Vector3(Math.sin(a), 0, Math.cos(a)), s / DOME), o);
    const drop = s - DOME;
    const y = C.y - drop;
    // Eases in, or the clumps would show a corner where the head starts to narrow.
    const ease = (drop * drop) / (drop + 0.05);
    // Long hair slides behind the shoulders; short hair follows the nape.
    const behind = ss(1.25, 1.8, Math.abs(a));
    const b = a + (Math.sign(a) * Math.PI - a) * behind * Math.min(0.32, ease * 1.1);
    const hug =
      cut.hem[2] > -0.08 ? 1 - behind * Math.min(0.3, ease * 2.8) * (cut.flick < 0 ? 0.3 : 1) : 1;
    const x = Math.sin(b) * (R[0] + o) * hug;
    let z = C.z + Math.cos(b) * (R[2] + o) * hug;
    if (cut.hem[2] < -0.08) z -= behind * ease * 0.13;
    if (Math.cos(a) > 0) {
      const min = face(x, y) + 0.005 + o * 0.75;
      const d = z - min;
      z = min + (d + Math.sqrt(d * d + 0.00004)) / 2;
    }
    if (cut.wave) {
      const k = ss(0.02, 0.16, drop) * 0.012;
      const w = Math.sin(drop * 34 + Math.abs(a) * 1.5) * k;
      return [x + Math.sin(b) * w + Math.cos(b) * w * 0.8, y, z + Math.cos(b) * w];
    }
    return [x, y, z];
  };
  const S = (y: number) => DOME + C.y - y;

  const fringe = (s0: number) => {
    // Thinner points in the gaps, a little shorter and lower.
    for (let i = 1; i < fr.tip.length; i++) {
      if (fr.split !== undefined && Math.abs(fr.edge[i] - fr.split) < 0.05) continue;
      const end = S(Math.max(fr.tip[i - 1], fr.tip[i]) + 0.004);
      add(fall, {
        from: fr.edge[i] - 0.13,
        to: fr.edge[i] + 0.11,
        s0: 0.1,
        notch: end - fr.tooth,
        end,
        bulge: 0.007,
        drift: i % 2 ? -0.07 : 0.06,
        base: () => 0.004,
      });
    }
    for (let i = 0; i < fr.tip.length; i++) {
      const end = S(fr.tip[i]);
      add(fall, {
        from: fr.edge[i],
        to: fr.edge[i + 1],
        s0,
        notch: end - fr.tooth * 1.45,
        end,
        bulge: 0.0135,
        drift: (i % 2 ? 0.05 : -0.04) * (fr.tooth / 0.06),
        base: (_, q) => 0.0085 - 0.003 * q + cut.flick * 0.35 * q * q * (i % 2),
        rows: 15,
      });
    }
  };
  /** Clumps from one temple to the other around the back. */
  const around = (
    count: number,
    seed: number,
    s0: number,
    end: (a: number, i: number) => number,
    tooth: number,
    base: Clump['base'],
  ) => {
    const from = 0.98,
      span = Math.PI * 2 - from * 2;
    const edge = split(from, span, count, cut.mess, seed);
    for (let i = 0; i < count; i++) {
      const wrap = (v: number) => (v > Math.PI ? v - Math.PI * 2 : v);
      const half = (edge[i + 1] - edge[i]) / 2;
      const m = wrap(edge[i] + half);
      const e = end(Math.abs(m), i);
      const long = e - DOME > 0.3;
      add(
        fall,
        {
          from: m - half,
          to: m + half,
          s0,
          notch: Math.max(
            // Short points over the ears, or the scalp would show between them.
            e - tooth * (Math.abs(m) < 1.7 ? 0.5 : 1) * (0.8 + rnd(i + count) * 0.5),
            // Long hair stays closed until it is past the ear.
            long ? Math.min(e - 0.08, 0.35 + rnd(i) * 0.05) : 0,
          ),
          end: e,
          bulge: 0.017,
          drift: (rnd(i * 3) - 0.5) * 0.3 * cut.mess,
          base,
          rows: long ? 20 : 14,
        },
        long ? 0.18 : 0,
      );
    }
  };

  /** Strands that did not stay up or back, over the forehead. */
  const loose = () => {
    const up = !!cut.quiff;
    for (const [a, w, tip] of [
      [0.2, 0.09, 0.096],
      [0.38, 0.06, 0.118],
      [-0.3, 0.055, 0.112],
      [-0.05, 0.05, 0.124],
    ])
      add(fall, {
        from: a - w,
        to: a + w,
        s0: up ? 0.15 : 0.07,
        notch: up ? 0.17 : 0.1,
        end: S(tip),
        bulge: 0.008,
        drift: a > 0 ? 0.14 : -0.1,
        base: (s) => (up ? 0.008 : 0.008 + 0.014 * ss(0.07, 0.12, s) * (1 - ss(0.12, 0.2, s))),
        root: 0.03,
      });
  };

  if (cut.flow === 'fall') {
    const [side, ear, nape] = cut.hem;
    const hem = (a: number) =>
      a < 1.4
        ? side + (ear - side) * ss(1.1, 1.4, a)
        : ear + (nape - ear) * (cut.mullet ? ss(1.85, 2.35, a) : ss(1.55, 2.3, a));
    const out = (_: number, q: number) => 0.0075 + cut.flick * q * q;
    around(
      14,
      1,
      0.05,
      (a, i) => S(hem(a) + (rnd(i) - 0.5) * 0.034 * cut.mess),
      nape < -0.2 ? 0.24 : 0.07 + 0.045 * cut.mess,
      out,
    );
    fringe(0.004);
    // Shorter layer of the crown. Its points sink into the clumps below.
    around(
      9,
      2,
      0.004,
      (a, i) => (nape < -0.2 ? 0.26 : 0.215) + (rnd(i + 40) - 0.5) * 0.1 * cut.mess,
      0.11,
      (_, q) => 0.0145 - 0.009 * q * (1 - cut.mess * 0.55) + cut.flick * 0.8 * q * q,
    );
  } else if (cut.flow === 'back') {
    // Combed over the top: clumps run side by side from the forehead to the nape.
    const top = 1.63;
    const back: Surface = (u, s, off) => {
      const q = cut.quiff;
      // A quiff climbs at once from the hairline and comes down slowly to the crown.
      const puff = q
        ? q.high *
          ss(0, q.at, s) *
          (1 - ss(q.at, 0.26, s)) *
          Math.pow(Math.max(0, Math.cos(u)), 0.7)
        : vol * Math.exp(-(((s - 0.085) / 0.06) ** 2)) * Math.cos(u);
      if (q) u += q.side * ss(0, 0.2, s) * Math.cos(u);
      const o = off + puff;
      const psi = top - 0.09 * temple(u) - s / 0.114;
      const p = Math.max(psi, -1.45);
      const pt = onHead(
        new Vector3(Math.sin(u), Math.cos(u) * Math.cos(p), Math.cos(u) * Math.sin(p)),
        o,
      );
      if (psi > 0.5) pt[2] = Math.max(pt[2], face(pt[0], pt[1]) + off * 0.8);
      if (psi < p) {
        const d = (p - psi) * 0.114;
        pt[1] -= d;
        pt[2] += d * 0.12;
        pt[0] *= 1 - d * 1.2;
      }
      return pt;
    };
    const rows = (count: number, s0: number, end: number, base: Clump['base'], seed: number) => {
      const span = 1.3;
      const edge = split(-span, span * 2, count, cut.mess, seed);
      for (let i = 0; i < count; i++) {
        const e = end + (rnd(i + seed) - 0.5) * 0.1 - Math.abs(i - (count - 1) / 2) * 0.02;
        add(back, {
          from: edge[i],
          to: edge[i + 1],
          s0,
          notch: e - 0.16,
          end: e,
          bulge: s0 ? 0.017 : 0.0135,
          drift: (rnd(i + seed * 2) - 0.5) * 0.3,
          base,
          root: s0 ? 0 : 0.16,
          rows: 16,
        });
      }
    };
    if (cut.slick) {
      rows(13, 0, 0.36, () => 0.01, 5);
      rows(11, 0.12, 0.44, () => 0.0065, 9);
      return;
    }
    if (cut.mullet)
      // The nape, long, comes out from under the top.
      for (let i = 0; i < 9; i++) {
        const w = 2.3 / 9;
        const a = Math.PI - 1.15 + (i + 0.5) * w;
        const m = a > Math.PI ? a - Math.PI * 2 : a;
        const end = S(cut.hem[2] + (rnd(i + 3) - 0.5) * 0.06 + 0.025 * Math.abs(i - 4));
        add(
          fall,
          {
            from: m - w / 2,
            to: m + w / 2,
            s0: 0.12,
            notch: end - 0.17,
            end,
            bulge: 0.016,
            drift: (rnd(i * 3) - 0.5) * 0.3,
            base: (_, q) => 0.004 + cut.flick * q * q,
            rows: 18,
          },
          0.14,
        );
      }
    rows(9, 0, 0.27, (_, q) => 0.012 + cut.flick * q * q, 5);
    rows(10, 0.1, 0.41, (_, q) => 0.0075 + cut.flick * 0.6 * q * q, 9);
    if (!cut.quiff || cut.loose) loose();
  } else if (cut.flow === 'tie') {
    // Gathered: every clump goes from the hairline to the tie.
    const tie = cut.bun ? new Vector3(0, -0.12, -1) : new Vector3(0, 0.62, -0.8);
    tie.normalize();
    const pull: Surface = (u, s, off) => {
      const c = Math.cos(u);
      const el = c > 0 ? 0.62 * c * c - 0.12 : -0.12 - 1.5 * c * c;
      const root = new Vector3(Math.sin(u), el, c).normalize();
      return onHead(slerp(root, tie, s), off + vol * Math.sin(Math.PI * s));
    };
    for (let i = 0; i < 16; i++) {
      const w = (Math.PI * 2) / 16;
      add(pull, {
        from: -Math.PI + i * w,
        to: -Math.PI + (i + 1) * w,
        s0: 0,
        notch: 2,
        end: 0.97,
        bulge: 0.007,
        base: (s) => 0.007 + 0.002 * ss(0, 0.2, s),
        root: 0.25,
        rows: 11,
      });
    }
    fringe(0.02);
    // One long lock beside each cheek.
    for (const k of [1, -1])
      add(
        fall,
        {
          from: k * 1.12 - 0.15,
          to: k * 1.12 + 0.15,
          s0: 0.08,
          notch: S(0.06),
          end: S(cut.hem[0]),
          bulge: 0.008,
          base: () => 0.006,
        },
        0.05,
      );
    const root = new Vector3(...onHead(tie.clone(), 0.004));
    const path = cut.bun
      ? [
          root,
          root.clone().add(new Vector3(0, -0.004, -0.03)),
          root.clone().add(new Vector3(0, -0.012, -0.078)),
        ]
      : [
          root,
          root.clone().add(new Vector3(0, 0.045, -0.055)),
          root.clone().add(new Vector3(0, -0.03, -0.125)),
          root.clone().add(new Vector3(0, -0.22, -0.135)),
          root.clone().add(new Vector3(0, -0.47, -0.1)),
        ];
    const curve = new CatmullRomCurve3(path);
    const tail: Surface = (u, s, off) => {
      const t = Math.max(0, Math.min(1, s));
      const p = curve.getPoint(t);
      const tan = curve.getTangent(t);
      const x = new Vector3(1, 0, 0);
      const y = new Vector3().crossVectors(x, tan).normalize();
      const r = cut.bun
        ? 0.052 * Math.sqrt(Math.max(0, Math.sin(Math.PI * (0.1 + t * 0.9))))
        : 0.018 + 0.034 * ss(0, 0.4, t) - 0.016 * ss(0.6, 1, t);
      const a = u + (cut.bun ? t * 1.5 : 0);
      p.addScaledVector(x, Math.cos(a) * (r * 1.15 + off)).addScaledVector(
        y,
        Math.sin(a) * (r + off),
      );
      return [p.x, p.y, p.z];
    };
    const count = cut.bun ? 7 : 9;
    for (let i = 0; i < count; i++) {
      const w = (Math.PI * 2) / count;
      const end = cut.bun ? 0.99 : 0.82 + rnd(i + 3) * 0.18;
      add(
        tail,
        {
          from: i * w,
          to: (i + 1) * w,
          s0: 0,
          notch: cut.bun ? 2 : end - 0.34,
          end,
          bulge: 0.009,
          base: () => 0.002,
          rows: cut.bun ? 10 : 18,
        },
        cut.bun ? 0 : 0.28,
      );
    }
    const q = root.clone().addScaledVector(tie, 0.006);
    rig.add(
      'head',
      loft(
        [
          [-0.013, 0.025, 0.025],
          [0, 0.029, 0.029],
          [0.013, 0.025, 0.025],
        ],
        12,
        1,
      ),
      { color: look.aura, glow: 0.7 },
      { p: [q.x, q.y, q.z], r: [cut.bun ? -1.5 : -0.85, 0, 0] },
    );
  }
}
