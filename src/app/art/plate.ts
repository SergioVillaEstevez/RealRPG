import {
  BufferAttribute,
  BufferGeometry,
  MathUtils,
  Mesh,
  OctahedronGeometry,
  Texture,
  Vector2,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Costume, Item, Slot } from '../core/models';
import { Palette, paletteOf, sagaOf } from './gear';
import { mix } from './ink';
import { facet, Paint, panel, Rig, Skin, V3 } from './kit';
import { buckleUp, STRAPS } from './straps';

/**
 * Armour for the figures of vroid.ts. Nothing here has sizes of its own: each plate is shaped over
 * the body that wears it, measured in slices, so one design fits everybody.
 * All is laid out with the arms open, on the left side, and mirrored.
 */

/** Something with an axis and a surface around it: an arm, a leg, the trunk. */
export interface Limb {
  /** Point at `t` along the axis (0 to 1) and `a` degrees around, `lift` over the surface. */
  at(t: number, a: number, lift: number): Vector3;
  /** Straight out of the axis. */
  out(a: number): Vector3;
}
const STEPS = 14;
const TURNS = 36;

export function limbOf(
  from: Vector3,
  to: Vector3,
  zero: V3,
  radius: (t: number, a: number) => number,
) {
  const axis = to.clone().sub(from);
  const d = axis.clone().normalize();
  const e1 = new Vector3(...zero);
  e1.addScaledVector(d, -e1.dot(d)).normalize();
  const e2 = new Vector3().crossVectors(d, e1);
  const out = (a: number) => {
    const r = MathUtils.degToRad(a);
    return e1.clone().multiplyScalar(Math.cos(r)).addScaledVector(e2, Math.sin(r));
  };
  const at = (t: number, a: number, lift: number) =>
    out(a)
      .multiplyScalar(radius(t, a) + lift)
      .add(from)
      .addScaledVector(axis, t);
  return { at, out } satisfies Limb;
}

/** The body as it comes from the file, ready to be measured. */
export class Mould {
  private readonly pos: BufferAttribute;
  private readonly idx: BufferAttribute;
  /** The bone that rules each triangle, or nothing for those that are not seen. */
  private readonly rule: string[] = [];
  constructor(
    g: BufferGeometry,
    names: string[],
    readonly joint: (name: string) => Vector3,
    /** Whether the painting has something there. */
    seen: (u: number, v: number) => boolean,
  ) {
    this.pos = g.attributes['position'] as BufferAttribute;
    this.idx = g.index!;
    const [j, w] = [g.attributes['skinIndex'], g.attributes['skinWeight']];
    const uv = g.attributes['uv'];
    for (let i = 0; i < this.idx.count; i += 3) {
      const v = this.idx.getX(i);
      const at = [0, 1, 2].map((k) => this.idx.getX(i + k));
      const [x, y] = [0, 1].map((k) => at.map((n) => uv.getComponent(n, k)));
      const mid = (l: number[]) => (l[0] + l[1] + l[2]) / 3;
      if (!seen(mid(x), mid(y)) && !at.some((_, k) => seen(x[k], y[k]))) {
        this.rule.push('');
        continue;
      }
      let best = 0;
      for (let k = 1; k < 4; k++) if (w.getComponent(v, k) > w.getComponent(v, best)) best = k;
      this.rule.push(names[j.getComponent(v, best)]);
    }
  }
  /** Lowest z at each height from `low` (0) to `high` (1), only growing downwards. */
  behind(low: number, high: number, wide: number) {
    const n = 16;
    const z = new Array<number>(n + 1).fill(0);
    for (let c = 0; c < this.idx.count; c++) {
      const i = this.idx.getX(c);
      if (!this.rule[Math.floor(c / 3)] || Math.abs(this.pos.getX(i)) > wide) continue;
      const k = Math.round(((this.pos.getY(i) - low) / (high - low)) * n);
      if (k >= 0 && k <= n) z[k] = Math.min(z[k], this.pos.getZ(i));
    }
    for (let k = n - 1; k >= 0; k--) z[k] = Math.min(z[k], z[k + 1]);
    return (t: number) => {
      const x = MathUtils.clamp(t, 0, 1) * n;
      const k = Math.min(n - 1, Math.floor(x));
      return MathUtils.lerp(z[k], z[k + 1], x - k);
    };
  }
  /** What was measured before, that does not change. */
  private readonly known = new Map<string, Limb>();
  limb(
    from: Vector3,
    to: Vector3,
    zero: V3,
    of: RegExp,
    reach = 0.4,
    span = [0, 1],
    even = 3,
  ): Limb {
    const key = [...from.toArray(), ...to.toArray(), of, reach, span, even].join();
    const old = this.known.get(key);
    if (old) return old;
    const made = this.measure(from, to, zero, of, reach, span, even);
    this.known.set(key, made);
    return made;
  }
  private measure(
    from: Vector3,
    to: Vector3,
    zero: V3,
    of: RegExp,
    reach: number,
    span: number[],
    /** How many times it is made smooth: metal needs it more than a strap. */
    even: number,
  ): Limb {
    const { pos, idx, rule } = this;
    const bare = limbOf(from, to, zero, () => 0);
    const raw = Array.from({ length: STEPS + 1 }, () => new Array<number>(TURNS).fill(0));
    const [e1, e2] = [bare.out(0), bare.out(90)];
    const axis = to.clone().sub(from);
    const long = axis.length();
    axis.divideScalar(long);
    const fits = new Map<string, boolean>();
    // Corners seen along the axis: which slice they are in, and where.
    const v = new Vector3();
    const p = [new Vector3(), new Vector3(), new Vector3()];
    for (let i = 0; i < rule.length; i++) {
      let ok = fits.get(rule[i]);
      if (ok === undefined) fits.set(rule[i], (ok = !!rule[i] && of.test(rule[i])));
      if (!ok) continue;
      for (let k = 0; k < 3; k++) {
        v.fromBufferAttribute(pos, idx.getX(i * 3 + k)).sub(from);
        const t = (v.dot(axis) / long - span[0]) / (span[1] - span[0]);
        p[k].set(v.dot(e1), v.dot(e2), t * STEPS);
      }
      const low = Math.max(0, Math.ceil(Math.min(p[0].z, p[1].z, p[2].z)));
      const high = Math.min(STEPS, Math.floor(Math.max(p[0].z, p[1].z, p[2].z)));
      for (let s = low; s <= high; s++) {
        // The slice cuts two sides of the triangle.
        const cut: number[] = [];
        for (let k = 0; k < 3; k++) {
          const [a, b] = [p[k], p[(k + 1) % 3]];
          if (a.z > s === b.z > s) continue;
          const f = (s - a.z) / (b.z - a.z);
          cut.push(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f);
        }
        if (cut.length === 4) swipe(raw[s], cut, reach);
      }
    }
    // Holes take after what is around them.
    for (const row of raw) {
      const some = row.filter((x) => x > 0);
      const mean = some.reduce((a, b) => a + b, 0) / Math.max(1, some.length);
      row.forEach((x, k) => x || (row[k] = mean));
    }
    raw.forEach((row, s) => {
      if (row[0]) return;
      const near = raw.reduce((b, r, i) => (r[0] && Math.abs(i - s) < Math.abs(b - s) ? i : b), 99);
      if (raw[near]) raw[s] = [...raw[near]];
    });
    // Metal has no folds: over the highest of each place, and then smooth.
    const pick = (m: number[][], s: number, k: number) =>
      m[MathUtils.clamp(s, 0, STEPS)][(k + TURNS) % TURNS];
    const pass = (m: number[][], f: (v: number[]) => number) =>
      m.map((row, s) =>
        row.map((_, k) =>
          f([-1, 0, 1].flatMap((i) => [-1, 0, 1].map((j) => pick(m, s + i, k + j)))),
        ),
      );
    const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
    let table = pass(raw, (v) => Math.max(...v));
    for (let i = 0; i < even; i++) table = pass(table, mean);
    return limbOf(from, to, zero, (t, a) => {
      const s = MathUtils.clamp((t - span[0]) / (span[1] - span[0]), 0, 1) * STEPS;
      const k = ((((a % 360) + 360) % 360) / 360) * TURNS;
      const [s0, k0] = [Math.floor(s), Math.floor(k)];
      const row = (i: number) => MathUtils.lerp(pick(table, i, k0), pick(table, i, k0 + 1), k - k0);
      return MathUtils.lerp(row(s0), row(Math.min(STEPS, s0 + 1)), s - s0);
    });
  }
}
/** Notes how far a stretch is, seen from the middle, in each direction that it covers. */
function swipe(row: number[], [x0, y0, x1, y1]: number[], reach: number) {
  const step = (Math.PI * 2) / TURNS;
  const a = Math.atan2(y0, x0);
  let d = Math.atan2(y1, x1) - a;
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  const [lo, hi] = d < 0 ? [a + d, a] : [a, a + d];
  for (let k = Math.ceil(lo / step); k * step <= hi; k++) {
    const [cx, cy] = [Math.cos(k * step), Math.sin(k * step)];
    const [dx, dy] = [x1 - x0, y1 - y0];
    const det = cx * dy - cy * dx;
    if (Math.abs(det) < 1e-9) continue;
    const far = (x0 * dy - y0 * dx) / det;
    const at = (k + TURNS) % TURNS;
    if (far > row[at] && far < reach) row[at] = far;
  }
}

/* ---------- plates ---------- */
export interface Cut {
  /** From where to where along the limb. */
  t: [number, number];
  /** Middle and half width in degrees, this at the top, the middle and the end. */
  a: number;
  half: [number, number, number];
  lift?: number;
  /** How much the middle line stands out. */
  ridge?: number;
  /** Extra height at the top, the middle and the end. */
  swell?: [number, number, number];
  /** How much longer the middle is than the sides, at each end. */
  tip?: [number, number];
  /** Edge of another metal, in metres. */
  hem?: number;
  thick?: number;
}
const curve = ([a, b, c]: number[], v: number) =>
  a * (1 - v) * (1 - 2 * v) + b * 4 * v * (1 - v) + c * v * (2 * v - 1);
const bend = (k: [number, number, number], v: number) => {
  // Without going beyond its three values.
  const x = curve(k, v);
  return MathUtils.clamp(x, Math.min(...k), Math.max(...k));
};

/** One plate: the point at (s, v), with s from -1 to 1 across and v from 0 to 1 along. */
export function shape(l: Limb, c: Cut) {
  const { tip = [0, 0], ridge = 0, swell = [0, 0, 0], lift = 0.006 } = c;
  return (s: number, v: number, over = 0) => {
    const mid = 1 - Math.abs(s);
    const t = MathUtils.lerp(c.t[0] - tip[0] * mid, c.t[1] + tip[1] * mid, v);
    const h = lift + ridge * mid ** 1.4 + bend(swell, v) + over;
    return l.at(t, c.a + s * bend(c.half, v), h);
  };
}
export type Spot = ReturnType<typeof shape>;

export function forge(
  f: Spot,
  c: Cut,
  cols = 8,
  rows = 6,
): { body: BufferGeometry; hem: BufferGeometry } {
  const { hem = 0.0065 } = c;
  const across = f(-1, 0.5).distanceTo(f(0, 0.5)) + f(0, 0.5).distanceTo(f(1, 0.5));
  const along = f(0, 0).distanceTo(f(0, 0.5)) + f(0, 0.5).distanceTo(f(0, 1));
  const thick = c.thick ?? 0.007;
  const line = (n: number, e: number) => {
    const inner = Array.from({ length: n - 1 }, (_, i) => e + ((1 - 2 * e) * i) / (n - 2));
    return [0, ...inner, 1];
  };
  const us = line(cols, Math.min(0.2, hem / across));
  const vs = line(rows, Math.min(0.2, hem / along));
  const out = { body: [] as number[], hem: [] as number[] };
  const tri = (list: number[], ...p: Vector3[]) => p.forEach((q) => list.push(q.x, q.y, q.z));
  const pt = (i: number, j: number, up: number) => f(us[i] * 2 - 1, vs[j], up);
  const quad = (list: number[], a: Vector3, b: Vector3, d: Vector3, e: Vector3) => {
    tri(list, a, b, d);
    tri(list, b, e, d);
  };
  for (let i = 0; i < cols; i++)
    for (let j = 0; j < rows; j++) {
      const edge = i === 0 || j === 0 || i === cols - 1 || j === rows - 1;
      const up = edge ? 0.0025 : 0;
      quad(
        edge ? out.hem : out.body,
        pt(i, j, up),
        pt(i + 1, j, up),
        pt(i, j + 1, up),
        pt(i + 1, j + 1, up),
      );
    }
  // It turns inwards all around, so that its thickness is seen.
  const wall = (i: number, j: number, i2: number, j2: number) =>
    quad(out.hem, pt(i, j, 0.0025), pt(i, j, -thick), pt(i2, j2, 0.0025), pt(i2, j2, -thick));
  for (let i = 0; i < cols; i++) {
    wall(i, 0, i + 1, 0);
    wall(i + 1, rows, i, rows);
  }
  for (let j = 0; j < rows; j++) {
    wall(0, j + 1, 0, j);
    wall(cols, j, cols, j + 1);
  }
  return { body: solid(out.body), hem: solid(out.hem) };
}
export function solid(list: number[]): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(list), 3));
  g.computeVertexNormals();
  return soften(g);
}
/** Smooth where the surface turns little, sharp at the edges. */
function soften(g: BufferGeometry, cos = 0.8): BufferGeometry {
  const [p, n] = [g.attributes['position'], g.attributes['normal']];
  const key = (i: number) =>
    (Math.round(p.getX(i) * 5e3) + 16384) * 2 ** 32 +
    (Math.round(p.getY(i) * 5e3) + 32768) * 2 ** 16 +
    Math.round(p.getZ(i) * 5e3) +
    32768;
  const at = new Map<number, number[]>();
  for (let i = 0; i < p.count; i++) {
    const k = key(i);
    const l = at.get(k);
    if (l) l.push(i);
    else at.set(k, [i]);
  }
  const out = new Float32Array(p.count * 3);
  const [a, b, s] = [new Vector3(), new Vector3(), new Vector3()];
  for (const l of at.values())
    for (const i of l) {
      a.fromBufferAttribute(n, i);
      s.set(0, 0, 0);
      for (const j of l) if (b.fromBufferAttribute(n, j).dot(a) > cos) s.add(b);
      s.normalize().toArray(out, i * 3);
    }
  g.setAttribute('normal', new BufferAttribute(out, 3));
  return g;
}
/** Horn or blade with four faces, that comes to a point along a curve. */
export function thorn(
  from: Vector3,
  by: Vector3,
  to: Vector3,
  w: number,
  flat = 0.5,
): BufferGeometry {
  const n = 9;
  const at = (t: number) =>
    from
      .clone()
      .addScaledVector(by, 2 * t * (1 - t))
      .addScaledVector(to, t * t);
  const side = new Vector3().crossVectors(by, to);
  if (side.lengthSq() < 1e-9) side.set(0, 0, 1);
  side.normalize();
  const list: number[] = [];
  const rows = Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const way = by.clone().multiplyScalar(1 - 2 * t).addScaledVector(to, t); // prettier-ignore
    const out = new Vector3().crossVectors(way, side).normalize();
    const k = w * (1 - t) ** 0.75 * (0.8 + 0.5 * t);
    const c = at(t);
    return [
      c.clone().addScaledVector(out, k),
      c.clone().addScaledVector(side, k * flat),
      c.clone().addScaledVector(out, -k),
      c.clone().addScaledVector(side, -k * flat),
    ];
  });
  for (let i = 0; i < n; i++)
    for (let s = 0; s < 4; s++) {
      const [a, b] = [rows[i][s], rows[i][(s + 1) % 4]];
      const [c, d] = [rows[i + 1][s], rows[i + 1][(s + 1) % 4]];
      for (const q of [a, b, c, b, d, c]) list.push(q.x, q.y, q.z);
    }
  return solid(list);
}
/** Line of light over a plate, through points (s, v), thinner at its ends. */
export function vein(f: Spot, path: [number, number][], w: number, over = 0.004): BufferGeometry {
  const n = 5;
  const line: { p: Vector3; up: Vector3 }[] = [];
  for (let i = 0; i < path.length - 1; i++)
    for (let k = i ? 1 : 0; k <= n; k++) {
      const s = MathUtils.lerp(path[i][0], path[i + 1][0], k / n);
      const v = MathUtils.lerp(path[i][1], path[i + 1][1], k / n);
      const p = f(s, v, over);
      line.push({
        p,
        up: f(s, v, over + 0.05)
          .sub(p)
          .normalize(),
      });
    }
  const list: number[] = [];
  const sides = line.map(({ p, up }, i) => {
    const way = line[Math.min(line.length - 1, i + 1)].p.clone().sub(line[Math.max(0, i - 1)].p);
    const x = way.cross(up).normalize();
    const k = i / (line.length - 1);
    x.multiplyScalar(w * Math.min(1, 0.25 + 5 * Math.min(k, 1 - k)));
    return [p.clone().sub(x), p.clone().add(x)];
  });
  for (let i = 0; i < sides.length - 1; i++) {
    const [[a, b], [c, d]] = [sides[i], sides[i + 1]];
    for (const q of [a, b, c, b, d, c]) list.push(q.x, q.y, q.z);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(list), 3));
  g.computeVertexNormals();
  return g;
}

/* ---------- the set ---------- */
/** Places where plates are fastened: a bone, or halfway between two. */
export interface Seat {
  name: string;
  bone: string;
  /** The bone that it follows only in part. */
  half?: [string, number];
  /** The middle of what turns by itself, when it is not at the joint. */
  at?: (m: Mould) => Vector3;
}
export const SEATS: Seat[] = [
  { name: 'breast', bone: 'upperChest' },
  { name: 'belly', bone: 'chest' },
  { name: 'waist', bone: 'spine' },
  { name: 'belt', bone: 'hips' },
  { name: 'helm', bone: 'head' },
  ...(['left', 'right'] as const).flatMap((s): Seat[] => [
    { name: s + 'Pauldron', bone: s + 'Shoulder', half: [s + 'UpperArm', 0.74] },
    { name: s + 'Tasset', bone: 'hips', half: [s + 'UpperLeg', 0.62] },
    { name: s + 'Arm', bone: s + 'UpperArm' },
    { name: s + 'Fore', bone: s + 'LowerArm' },
    { name: s + 'Hand', bone: s + 'Hand' },
    { name: s + 'Thigh', bone: s + 'UpperLeg' },
    { name: s + 'Shin', bone: s + 'LowerLeg' },
    { name: s + 'Foot', bone: s + 'Foot' },
  ]),
];
/** Joint that is the origin of a seat. */
export const originOf = (s: Seat) => s.half?.[0] ?? s.bone;

export const TRUNK = /^(hips|spine|chest|upperChest|neck|.*Shoulder|J_Sec_._Bust.*)$/;

/** The head without its hair, as something that plates can go round: up from the jaw. */
export function skullOf(m: Mould, head = m.joint('head')) {
  // Bigger or smaller like the head under it.
  const size = m.limb(head, head.clone().add(new Vector3(0, 0.2, 0)), [0, 0, 1], /^head$/, 0.2);
  const s = MathUtils.clamp((size.at(0.6, 90, 0).x - head.x) / 0.088, 0.85, 1.2);
  const from = head.clone().add(new Vector3(0, -0.05 * s, 0.006 * s));
  const to = from.clone().add(new Vector3(0, 0.29 * s, 0));
  // Half widths from the jaw to the crown: to the sides, in front and behind.
  const SIDE = [0.046, 0.06, 0.073, 0.083, 0.09, 0.094, 0.093, 0.086, 0.071, 0.045, 0.003];
  const FACE = [0.088, 0.1, 0.103, 0.102, 0.102, 0.104, 0.104, 0.098, 0.082, 0.052, 0.003];
  const NAPE = [0.064, 0.075, 0.088, 0.101, 0.111, 0.117, 0.116, 0.107, 0.088, 0.055, 0.003];
  const skull = limbOf(from, to, [0, 0, 1], (t, a) => {
    const x = MathUtils.clamp(t, 0, 1) * (SIDE.length - 1);
    const i = Math.min(SIDE.length - 2, Math.floor(x));
    const w = (l: number[]) => MathUtils.lerp(l[i], l[i + 1], x - i);
    const r = MathUtils.degToRad(a);
    const z = Math.cos(r) / w(Math.cos(r) > 0 ? FACE : NAPE);
    return s / Math.hypot(z, Math.sin(r) / w(SIDE));
  });
  return { skull, s };
}

function forgeSet(rig: Rig, m: Mould, equip: Partial<Record<Slot, Item>>, girl: boolean) {
  const J = m.joint;
  /** Puts a piece in its seat; those of the left are repeated on the right. */
  const put = (seat: string, g: BufferGeometry, paint: Paint) => {
    rig.add(seat, g, paint);
    if (seat.startsWith('left')) rig.add(seat.replace('left', 'right'), g, paint, {}, true);
  };
  const inks = (p: Palette) => ({
    plate: { color: p.plate, metal: 1 } as Paint,
    dark: { color: p.dark, metal: 0.7 } as Paint,
    trim: { color: p.trim, metal: 1 } as Paint,
    edge: { color: mix(p.plate, p.trim, 0.42), metal: 1 } as Paint,
    glow: { color: p.glow, glow: 1, ink: false } as Paint,
  });
  type Inks = ReturnType<typeof inks>;
  const plate = (seat: string, l: Limb, c: Cut, k: Inks, tone: keyof Inks = 'plate', cols = 8) => {
    const f = shape(l, c);
    const { body, hem } = forge(f, c, cols);
    put(seat, body, k[tone]);
    put(seat, hem, tone === 'dark' ? k.plate : k.edge);
    return f;
  };
  const gem = (seat: string, at: Vector3, size: V3, k: Inks) => {
    const g = facet(new OctahedronGeometry(1)).scale(...size);
    put(seat, g.translate(at.x, at.y, at.z), k.glow);
  };
  /** Blade that grows from a point: outwards and then towards where it says. */
  const blade = (seat: string, from: Vector3, by: V3, to: V3, w: number, paint: Paint) => {
    put(seat, thorn(from, new Vector3(...by), new Vector3(...to), w), paint);
  };

  const { pecho, guantes, botas, casco } = equip;
  if (pecho) {
    const k = inks(paletteOf(pecho));
    const r = pecho.rank;
    const trunk = m.limb(J('hips'), J('neck'), [0, 0, 1], TRUNK, 0.3, [-0.1, 1]);
    const tall = J('neck').y - J('hips').y;
    const up = (y: number) => (y - J('hips').y) / tall;
    const low = up(J('chest').y);
    const full = isFull(pecho);
    const lower = () => {
      // Belly and back: bands one over another.
      for (const a of [0, 180])
        for (const i of [0, 1, 2]) {
          const t0 = MathUtils.lerp(low + (a ? 0.09 : 0.06), 0.12, i / 3);
          plate(
            i ? 'waist' : 'belly',
            trunk,
            {
              t: [t0 + 0.03, t0 - 0.1],
              a,
              half: a ? [44, 40, 34] : [62 - i * 4, 60 - i * 4, 52 - i * 4],
              ridge: 0.008,
              tip: [0, 0.05],
              lift: 0.006 - i * 0.0015,
            },
            k,
            'dark',
          );
        }
      // Belt.
      const belt = m.limb(
        J('hips'),
        J('hips').add(new Vector3(0, 0.13, 0)),
        [0, 0, 1],
        /./,
        0.24,
        [-0.6, 1],
      );
      const drop = girl ? 0.32 : 0.05;
      plate('belt', belt, { t: [drop + 0.22, drop - 0.14], a: 0, half: [179.5, 179.5, 179.5], lift: 0.007 }, k, 'dark', 30); // prettier-ignore
      const buckle = plate('belt', belt, { t: [drop + 0.42, drop - 0.34], a: 0, half: [9, 17, 6], lift: 0.013, ridge: 0.01, tip: [0.1, 0.3] }, k); // prettier-ignore
      gem('belt', buckle(0, 0.45, 0.008), [0.011, 0.018, 0.009], k);
      // Hips: long leaves over each thigh.
      const [hip, knee] = [J('leftUpperLeg'), J('leftLowerLeg')];
      const thigh = m.limb(hip, knee, [0, 0, 1], /^(hips|leftUpperLeg|J_Sec_L_(Skirt|Upper).*)$/, 0.3, [-0.15, 0.75]); // prettier-ignore
      const long = girl ? 0.34 : 0.5;
      for (const [a, l, end] of [
        [-128, 0.012, long * 0.86],
        [-42, 0.012, long * 0.9],
        [-85, 0.024, long],
      ] as const) {
        const f = plate('leftTasset', thigh, { t: [-0.09, end - 0.1], a, half: [26, 29, 10], lift: l, ridge: 0.012, tip: [0, 0.12] }, k, a === -85 ? 'plate' : 'dark', 8); // prettier-ignore
        if (a === -85) put('leftTasset', vein(f, [[0, 0.2], [0, 0.9]], 0.0035), k.glow); // prettier-ignore
      }
      if (!girl) plate('leftThigh', thigh, { t: [0.3, 0.74], a: 0, half: [52, 66, 38], lift: 0.007, ridge: 0.012, tip: [0.06, 0.08] }, k, 'dark'); // prettier-ignore
    };
    // Breast, in two halves that meet on a keel.
    const front = plate(
      'breast',
      trunk,
      {
        t: [0.93, low + 0.06],
        a: 0,
        half: [38, 76, 46],
        ridge: 0.016,
        swell: [0.004, 0.01, 0.004],
        tip: [-0.1, 0.14],
        lift: 0.008,
      },
      k,
      'plate',
      14,
    );
    // A second skin over it, like folded wings.
    for (const s of [-1, 1]) {
      const wing = shape(trunk, {
        t: [0.9, low + 0.24],
        a: s * 46,
        half: [13, 25, 17],
        lift: 0.027,
        ridge: 0.003,
        tip: [0.03, 0.07],
      });
      const { body, hem } = forge(wing, { t: [0, 1], a: 0, half: [0, 0, 0] }, 8, 7);
      put('breast', body, k.dark);
      put('breast', hem, k.edge);
    }
    const heart = front(0, 0.36, 0.012);
    gem('breast', heart, [0.017, 0.03, 0.012], k);
    for (const s of [-1, 1]) {
      put('breast', vein(front, [[s * 0.03, 0.46], [s * 0.1, 0.7], [s * 0.02, 0.95]], 0.0035), k.glow); // prettier-ignore
      if (r > 1)
        put('breast', vein(front, [[s * 0.06, 0.3], [s * 0.16, 0.14], [s * 0.42, 0.06]], 0.003), k.glow); // prettier-ignore
    }
    // Back, with its spine.
    const back = plate(
      'breast',
      trunk,
      {
        t: [0.96, low + 0.05],
        a: 180,
        half: [44, 70, 40],
        ridge: 0.012,
        tip: [0, 0.14],
        lift: 0.008,
      },
      k,
      'plate',
      10,
    );
    put('breast', vein(back, [[0, 0.12], [0, 0.92]], 0.004), k.glow); // prettier-ignore
    if (full) lower();
    // Shoulders: three shells and what grows from them.
    const [sh, el] = [J('leftUpperArm'), J('leftLowerArm')];
    const arm = m.limb(sh, el, [0, 1, 0], /^left(UpperArm|Shoulder)$|J_Sec_L_UpperArm/, 0.16, [-0.1, 1]); // prettier-ignore
    (full ? [2, 1, 0] : [1, 0]).forEach((i) => {
      const f = plate(
        'leftPauldron',
        arm,
        {
          t: [-0.3 + i * 0.2, 0.2 + i * 0.17],
          a: 0,
          half: [70, 104 - i * 6, 74 - i * 6],
          lift: 0.03 - i * 0.007,
          ridge: 0.022,
          swell: [0, 0.014, 0.004],
          tip: [0.02, 0.09],
        },
        k,
        i === 1 ? 'dark' : 'plate',
        10,
      );
      if (!i) {
        put('leftPauldron', vein(f, [[-0.5, 0.75], [0, 0.95], [0.5, 0.75]], 0.0035), k.glow); // prettier-ignore
        const top = f(0, 0.55, 0);
        if (r > 1) blade('leftPauldron', top, [-0.01, 0.09, -0.01], [-0.13, 0.17, -0.06], 0.03, k.plate); // prettier-ignore
        if (r > 2) blade('leftPauldron', f(-0.4, 0.6, -0.004), [0.01, 0.06, -0.03], [-0.07, 0.12, -0.08], 0.022, k.edge); // prettier-ignore
        if (r > 3) blade('leftPauldron', f(0.4, 0.6, -0.004), [0.01, 0.06, 0.02], [-0.07, 0.12, 0.03], 0.022, k.edge); // prettier-ignore
      }
    });
    if (full) plate('leftArm', arm, { t: [0.66, 0.92], a: 0, half: [70, 82, 60], lift: 0.008, ridge: 0.008 }, k, 'dark'); // prettier-ignore
    // Collar that stands behind the head.
    if (r > 1) {
      const neck = m.limb(J('neck'), J('head'), [0, 0, 1], /^(neck|upperChest|head)$/, 0.12);
      const wide = r > 3 ? 0.055 : 0.035;
      for (const s of [-1, 1])
        plate('breast', neck, { t: [-0.32, 0.62], a: s * 118, half: [44, 50, 26], lift: 0.022, swell: [0.02, 0.022, wide], tip: [0, 0.5], ridge: 0.006 }, k, 'dark'); // prettier-ignore
    }
  }

  if (guantes) {
    const k = inks(paletteOf(guantes));
    const r = guantes.rank;
    const [el, wr] = [J('leftLowerArm'), J('leftHand')];
    const fore = m.limb(el, wr, [0, 1, 0], /^left(LowerArm|Hand)$|J_Sec_L_(Lower|Tip)/, 0.12);
    const bracer = plate('leftFore', fore, { t: [0.16, 0.95], a: 0, half: [92, 112, 100], lift: 0.007, ridge: 0.012, swell: [0.014, 0.002, 0.004], tip: [0.16, 0] }, k, 'plate', 14); // prettier-ignore
    plate('leftFore', fore, { t: [0.24, 0.9], a: 180, half: [64, 70, 62], lift: 0.004 }, k, 'dark'); // prettier-ignore
    plate('leftFore', fore, { t: [0.3, 0.74], a: 0, half: [26, 38, 10], lift: 0.02, ridge: 0.008, tip: [0.08, 0.14] }, k, 'dark', 8); // prettier-ignore
    put('leftFore', vein(bracer, [[-0.42, 0.22], [-0.3, 0.6], [-0.08, 0.97]], 0.003), k.glow); // prettier-ignore
    put('leftFore', vein(bracer, [[0.42, 0.22], [0.3, 0.6], [0.08, 0.97]], 0.003), k.glow); // prettier-ignore
    if (r > 1) blade('leftFore', bracer(0, 0.12, 0), [-0.05, 0.03, -0.004], [-0.13, 0.075, -0.02], 0.02, k.edge); // prettier-ignore
    // Back of the hand.
    const kn = J('leftMiddleProximal');
    const hand = m.limb(wr, kn, [0, 1, 0], /^left(Hand|(Index|Middle|Ring|Little)Proximal)$/, 0.07);
    plate('leftHand', hand, { t: [0.05, 0.98], a: 0, half: [62, 66, 58], lift: 0.005, ridge: 0.004, tip: [0, 0.12] }, k, 'plate', 8); // prettier-ignore
  }

  if (botas) {
    const k = inks(paletteOf(botas));
    const r = botas.rank;
    const [kn, an, toe] = [J('leftLowerLeg'), J('leftFoot'), J('leftToes')];
    const shin = m.limb(kn, an, [0, 0, 1], /^left(LowerLeg|UpperLeg|Foot)$|J_Sec_L_LowerLeg/, 0.16, [-0.15, 1]); // prettier-ignore
    const greave = plate('leftShin', shin, { t: [0.16, 0.95], a: 0, half: [78, 92, 74], lift: 0.007, ridge: 0.014, swell: [0.006, 0.002, 0.008], tip: [0.05, 0.02] }, k, 'plate', 14); // prettier-ignore
    plate('leftShin', shin, { t: [0.2, 0.9], a: 180, half: [80, 84, 72], lift: 0.007, swell: [0.012, 0.004, 0.003], tip: [0.04, 0] }, k, 'dark'); // prettier-ignore
    const cap = plate('leftShin', shin, { t: [-0.06, 0.2], a: 0, half: [36, 66, 26], lift: 0.02, ridge: 0.022, tip: [0.1, 0.08] }, k, 'plate'); // prettier-ignore
    gem('leftShin', cap(0, 0.5, 0.004), [0.009, 0.014, 0.007], k);
    put('leftShin', vein(greave, [[-0.36, 0.14], [-0.22, 0.55], [-0.04, 0.95]], 0.0032), k.glow); // prettier-ignore
    put('leftShin', vein(greave, [[0.36, 0.14], [0.22, 0.55], [0.04, 0.95]], 0.0032), k.glow); // prettier-ignore
    if (r > 1) blade('leftShin', greave(-0.8, 0.1, 0), [0.02, 0.05, -0.005], [0.03, 0.13, -0.03], 0.018, k.edge); // prettier-ignore
    // Foot: scales from the ankle to the toes.
    const sole = Math.max(0.03, toe.y);
    const heel = new Vector3(an.x, sole, an.z);
    const end = new Vector3(toe.x, sole, toe.z + 0.075);
    const foot = m.limb(heel, end, [0, 1, 0], /^left(Foot|Toes)$/, 0.14, [-0.1, 1]);
    [2, 1, 0].forEach(
      (i) =>
      plate('leftFoot', foot, { t: [0.12 + i * 0.27, 0.42 + i * 0.26], a: 0, half: [84, 88, i === 2 ? 60 : 84], lift: 0.011 - i * 0.003, ridge: 0.008, tip: [0.02, 0.07] }, k, i === 1 ? 'dark' : 'plate', 8), // prettier-ignore
    );
  }

  if (casco) {
    const k = inks(paletteOf(casco));
    const r = casco.rank;
    helm(put, plate, blade, k, r, J('head'));
  }

  function helm(
    put: (seat: string, g: BufferGeometry, paint: Paint) => void,
    plate: (seat: string, l: Limb, c: Cut, k: Inks, tone?: keyof Inks, cols?: number) => Spot,
    blade: (seat: string, from: Vector3, by: V3, to: V3, w: number, paint: Paint) => void,
    k: Inks,
    r: number,
    head: Vector3,
  ) {
    const { skull, s } = skullOf(m, head);
    // Darkness inside.
    const { body } = forge(
      shape(skull, { t: [0.03, 0.97], a: 0, half: [180, 180, 180], lift: -0.004 }),
      { t: [0, 1], a: 0, half: [0, 0, 0], hem: 0.001 },
      24,
      12,
    );
    put('helm', body, { color: '#05040a', ink: false });
    // Dome from the brow to the nape.
    const dome = plate('helm', skull, { t: [0.99, 0.02], a: 180, half: [178, 112, 74], lift: 0.004, tip: [0, 0.12], ridge: 0.01, swell: [0, 0, 0.012] }, k, 'plate', 26); // prettier-ignore
    put('helm', vein(dome, [[0, 0.34], [0, 0.94]], 0.0035), k.glow); // prettier-ignore
    // Mask that comes to an edge: between it and the brow, the eyes.
    const mask = plate('helm', skull, { t: [0.44, 0.06], a: 0, half: [66, 56, 20], lift: 0.004, ridge: 0.024, swell: [0, 0.003, 0.004], tip: [-0.12, 0.13] }, k, 'plate', 16); // prettier-ignore
    const brow = plate('helm', skull, { t: [0.86, 0.6], a: 0, half: [22, 60, 88], lift: 0.01, ridge: 0.02, tip: [0.06, 0.05] }, k, 'dark', 18); // prettier-ignore
    gem('helm', brow(0, 0.42, 0.004), [0.007 * s, 0.018 * s, 0.007 * s], k);
    // Crest over the middle of the head.
    if (r > 0) blade('helm', brow(0, 0.2, -0.01), [0, 0.085 * s, -0.03 * s], [0, 0.09 * s, -0.2 * s], 0.026 * s, k.edge); // prettier-ignore
    for (const x of [-1, 1]) {
      for (const [a, b] of [[0.3, 0.12], [0.5, 0.2]] as const) // prettier-ignore
        put('helm', vein(mask, [[x * a, 0.42], [x * (a - 0.1), 0.66], [x * b, 0.86]], 0.0024), k.glow); // prettier-ignore
      const eye = shape(skull, { t: [0.62, 0.42], a: x * 32, half: [23, 23, 23], lift: 0.001 });
      put('helm', vein(eye, [[-x * 0.95, 0.86], [-x * 0.1, 0.56], [x * 0.95, 0.12]], 0.0085 * s, 0.003), k.glow); // prettier-ignore
      // Cheeks that close over the mask, with a fin behind.
      const cheek = plate('helm', skull, { t: [0.54, 0.06], a: x * 82, half: [30, 27, 9], lift: 0.012, ridge: 0.008, tip: [0, 0.12] }, k, 'dark', 8); // prettier-ignore
      blade('helm', cheek(x * 0.3, 0.3, -0.004), [x * 0.03 * s, 0.01 * s, -0.05 * s], [x * 0.03 * s, 0.05 * s, -0.13 * s], 0.018 * s, k.edge); // prettier-ignore
      // Horns that go back along the head.
      const root = brow(x * 0.66, 0.34, -0.012);
      if (r > 1) blade('helm', root, [x * 0.075 * s, 0.05 * s, -0.02 * s], [x * 0.05 * s, 0.2 * s, -0.13 * s], 0.027 * s, k.plate); // prettier-ignore
      if (r > 3) blade('helm', brow(x * 0.36, 0.22, -0.01), [x * 0.03 * s, 0.06 * s, -0.02 * s], [x * 0.02 * s, 0.11 * s, -0.12 * s], 0.017 * s, k.edge); // prettier-ignore
    }
  }
}

/* ---------- cloth ---------- */
/** How a joint hangs: how much it wants to stay, its weight, what it loses at each step, and how far
 * it can turn, as a cosine. */
export type Give = { k?: number; g?: number; d?: number; most?: number };
/** A tail of hard pieces. */
export interface Chain {
  bone: string;
  /** Its joints, and the tip. */
  at: Vector3[];
  give?: Give;
  piece: (i: number) => [BufferGeometry, Paint][];
}
/** Somebody that one can turn into: what they wear is part of them. */
export interface Guise {
  id: string;
  /** Places of its own, over those of any armour. */
  seats: Seat[];
  forge(rig: Rig, m: Mould): Generator<void>;
  drapes(m: Mould): Drape[];
  chains?(m: Mould): Chain[];
}
/** A cloth that hangs: a surface, with threads of bones down it. */
export interface Drape {
  /** Bone that it hangs from. */
  bone: string;
  f: (u: number, v: number) => Vector3;
  threads: number;
  joints: number;
  /** Points across; without it, as many as a cape. */
  cols?: number;
  give?: Give;
  paint: (g: CanvasRenderingContext2D, w: number, h: number) => void;
}
function clothPaint(p: Palette, back: boolean, mark = back) {
  return (g: CanvasRenderingContext2D, w: number, h: number) => {
    // Its lower edge ends in points.
    const n = back ? 5 : 8;
    const edge = (y: number) => {
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(w, 0);
      for (let i = n; i >= 0; i--) {
        const x = (i / n) * w;
        g.lineTo(x, y - (i % 2 ? 0 : h * 0.1));
        if (i) g.lineTo(x - w / n / 2, y - h * 0.045);
      }
      g.closePath();
    };
    edge(h);
    const fall = g.createLinearGradient(0, 0, 0, h);
    fall.addColorStop(0, p.dark);
    fall.addColorStop(0.55, p.cloth);
    fall.addColorStop(1, p.cloth);
    g.fillStyle = fall;
    g.fill();
    g.save();
    g.clip();
    for (let i = 0; i < 26; i++) {
      const x = ((i + 0.5) / 26) * w + Math.sin(i * 5.1) * 8;
      g.strokeStyle = i % 2 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.24)';
      g.lineWidth = 5 + ((i * 7) % 9);
      g.beginPath();
      g.moveTo(x, h * (0.02 + ((i * 13) % 10) / 40));
      g.quadraticCurveTo(x + 9 * Math.sin(i * 3), h * 0.5, x + 14 * Math.sin(i), h);
      g.stroke();
    }
    g.lineJoin = 'miter';
    for (const [c, l] of [
      [p.trim, 26],
      [p.dark, 15],
    ] as const) {
      edge(h);
      g.strokeStyle = c;
      g.lineWidth = l;
      g.stroke();
    }
    g.restore();
    if (!mark) return;
    // Mark of the set: a crown over a blade.
    g.save();
    g.translate(w / 2, h * 0.4);
    g.scale(w / 512, w / 512);
    g.fillStyle = g.strokeStyle = p.glow;
    g.beginPath();
    for (const [x, y] of [[-92, 0], [-112, -88], [-52, -40], [0, -128], [52, -40], [112, -88], [92, 0], [0, 26]]) g.lineTo(x, y); // prettier-ignore
    g.fill();
    g.beginPath();
    for (const [x, y] of [[0, 44], [24, 74], [11, 100], [0, 262], [-11, 100], [-24, 74]]) g.lineTo(x, y); // prettier-ignore
    g.fill();
    g.lineWidth = 8;
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(s * 40, 70);
      g.quadraticCurveTo(s * 118, 92, s * 74, 190);
      g.stroke();
    }
    g.restore();
  };
}
function drapesOf(m: Mould, equip: Partial<Record<Slot, Item>>, girl: boolean): Drape[] {
  const J = m.joint;
  const out: Drape[] = [];
  const floor = J('leftFoot').y;
  if (equip.capa) {
    const top = J('leftUpperArm').y + 0.03;
    const wide = J('leftUpperArm').x + (girl ? 0.03 : 0);
    // How far the clothes go behind at each height, folds included.
    const drop = J('neck').y - floor;
    const back = m.behind(floor, J('neck').y, wide * 1.3);
    const plated = equip.pecho ? 0.034 : 0.014;
    out.push({
      bone: 'upperChest',
      threads: 7,
      joints: 6,
      paint: clothPaint(paletteOf(equip.capa), true, !equip.capa.tint),
      f: (u, v) => {
        const s = u * 2 - 1;
        const y = MathUtils.lerp(top - 0.03 * s * s, floor + 0.04, v);
        // Skirts swing.
        const z = back((y - floor) / drop) - plated - (girl ? 0.085 * Math.min(1, v * 3.5) : 0);
        return new Vector3(
          s * wide * (1.2 + v * 1.55),
          y,
          Math.min(z, z * 0.5 - 0.09 - v * 0.09) +
            0.075 * s * s * (1 - v * 0.6) +
            Math.cos(s * 10) * 0.018 * v,
        );
      },
    });
  }
  // Tails of the coat.
  if (equip.pecho && isFull(equip.pecho)) {
    const waist = J('hips').add(new Vector3(0, girl ? 0.035 : 0, 0));
    const hips = m.limb(
      waist,
      waist.clone().add(new Vector3(0, 0.13, 0)),
      [0, 0, 1],
      /^(hips|spine|(left|right)UpperLeg|J_Sec_._Skirt.*)$/,
      0.34,
      [-1.6, 1],
    );
    // Over the skirt of hers, that opens more.
    const flare = girl ? 0.05 : 0.1;
    out.push({
      bone: 'hips',
      threads: 9,
      joints: 4,
      paint: clothPaint(paletteOf(equip.pecho), false),
      f: (u, v) => {
        const a = MathUtils.lerp(girl ? 62 : 48, girl ? 298 : 312, u);
        const p = hips.at(
          girl ? -Math.min(1.6, v * 4) : 0,
          a,
          0.008 + v * (flare + 0.02 * Math.cos(u * 46)),
        );
        p.y = waist.y;
        // Longer behind than at the sides.
        const long = MathUtils.lerp(0.42, 0.62, Math.sin(u * Math.PI));
        p.y -= v * (waist.y - floor) * long * 1.12;
        return p;
      },
    });
  }
  return out;
}

/* ---------- all together ---------- */
/** One stretch of a thread of cloth: a bone, what it hangs from and where. */
export interface Joint {
  /** Name of a bone of the body, or the place of another joint in the list. */
  up: string | number;
  at: Vector3;
  /** From here to the next one. */
  way: Vector3;
  give?: Give;
}
/** Everything that somebody wears as a single surface. Its first bones are the seats. */
export interface Armour {
  geometry: BufferGeometry;
  map: Texture;
  size: Vector2;
  seats: Seat[];
  /** Where the seats are with the arms open. */
  homes: Vector3[];
  joints: Joint[];
}
/** The first ranks are a few plates over one's own clothes; the others, a whole suit. */
export const isFull = (chest?: Item) => !!chest && chest.rank > 1;
const forged = new Map<string, Armour>();
const moulds = new Map<string, Mould>();
export const PLATED: Slot[] = ['pecho', 'casco', 'guantes', 'botas', 'capa'];

/** Shapes a whole set over a body, or finds the one that was made before. */
export function armourFor(...of: Parameters<typeof forging>): Armour | undefined {
  const job = forging(...of);
  for (;;) {
    const { done, value } = job.next();
    if (done) return value;
  }
}
/** The same, a little each time. */
export function* forging(
  equip: Partial<Record<Slot, Item>>,
  body: string,
  girl: boolean,
  mould: () => Mould,
  /** Which of `STRAPS` it wears over its clothes. */
  gear = -1,
  /** The colours of a hero, who has a belt of its own. */
  suit?: Costume,
  /** Somebody else, with a set that nobody can take off. */
  guise?: Guise,
): Generator<void, Armour | undefined> {
  if (guise) equip = {};
  const worn = PLATED.filter((s) => equip[s]);
  const own = suit && { hide: mix(suit.mask, '#000000', 0.2), worn: suit.cape, metal: '#d8b45a' };
  const straps = guise || isFull(equip.pecho) ? undefined : (own ?? STRAPS[gear]?.of);
  if (!worn.length && !straps && !guise) return undefined;
  const key =
    body +
    (guise?.id ?? '') +
    (straps ? gear + Object.values(straps).join() : '') +
    worn.map((s) => s + sagaOf(equip[s]!) + (equip[s]!.tint ?? '')).join();
  const old = forged.get(key);
  if (old) {
    // The last one used is the last one to go.
    forged.delete(key);
    forged.set(key, old);
    return old;
  }
  const m = moulds.get(body) ?? mould();
  moulds.set(body, m);
  yield;
  // Whoever asks for it decides how long it takes.
  const { patient } = Rig;
  Rig.patient = true;
  const rig = new Rig(new Skin());
  Rig.patient = patient;
  const seats = guise ? [...SEATS, ...guise.seats] : SEATS;
  for (const s of seats) rig.bone(s.name, null, [0, 0, 0]);
  if (guise) yield* guise.forge(rig, m);
  else forgeSet(rig, m, equip, girl);
  if (straps) buckleUp(rig, m, straps, girl, equip, !!suit);
  const joints: Joint[] = [];
  const cloths = (guise ? guise.drapes(m) : drapesOf(m, equip, girl)).map((d, i) => {
    const first = seats.length + joints.length;
    for (let t = 0; t < d.threads; t++)
      for (let j = 0; j < d.joints; j++) {
        const at = d.f(t / (d.threads - 1), j / d.joints);
        const way = d.f(t / (d.threads - 1), (j + 1) / d.joints).sub(at);
        joints.push({ up: j ? joints.length - 1 : d.bone, at, way, give: d.give });
      }
    const name = 'cloth' + i;
    rig.bone(name, null, [0, 0, 0]);
    rig.add(
      name,
      panel((u, v) => d.f(u, v).toArray(), d.cols ?? 30, 18),
      {
        color: '#ffffff',
        map: rig.cloth(500, 640, d.paint),
        ink: false,
      },
    );
    return { d, first, name };
  });
  // Tails: each piece goes with its own joint.
  const links = (guise?.chains?.(m) ?? []).flatMap((c, i) => {
    const first = seats.length + joints.length;
    return c.at.slice(0, -1).map((at, j) => {
      const way = c.at[j + 1].clone().sub(at);
      joints.push({ up: j ? joints.length - 1 : c.bone, at, way, give: c.give });
      const name = `link${i}_${j}`;
      rig.bone(name, null, [0, 0, 0]);
      for (const [g, paint] of c.piece(j)) rig.add(name, g, paint);
      return { name, index: first + j };
    });
  });
  yield;
  rig.bake();
  yield* rig.toil();
  const parts: BufferGeometry[] = [];
  const bind = (name: string, weigh: (p: Vector3) => [number[], number[]]) => {
    const g = (rig.bones[name].children[0] as Mesh | undefined)?.geometry;
    if (!g) return;
    const p = g.attributes['position'];
    const index = new Uint8Array(p.count * 4);
    const weight = new Float32Array(p.count * 4);
    const v = new Vector3();
    for (let i = 0; i < p.count; i++) {
      const [who, much] = weigh(v.fromBufferAttribute(p, i));
      index.set(who, i * 4);
      weight.set(much, i * 4);
    }
    g.setAttribute('skinIndex', new BufferAttribute(index, 4));
    g.setAttribute('skinWeight', new BufferAttribute(weight, 4));
    parts.push(g);
  };
  seats.forEach((s, i) => bind(s.name, () => [[i, 0, 0, 0], [1, 0, 0, 0]])); // prettier-ignore
  yield;
  for (const l of links) bind(l.name, () => [[l.index, 0, 0, 0], [1, 0, 0, 0]]); // prettier-ignore
  for (const { d, first, name } of cloths) {
    // The painting tells where on the cloth each point is.
    const g = (rig.bones[name].children[0] as Mesh).geometry;
    const uv = g.attributes['puv'];
    let i = 0;
    const [x0, y0] = [uv, uv].map((a, k) => {
      let low = 1e9;
      for (let n = 0; n < a.count; n++) low = Math.min(low, a.getComponent(n, k));
      return low;
    });
    bind(name, () => {
      const x = ((uv.getX(i) - x0) / 500) * (d.threads - 1);
      const y = MathUtils.clamp(((uv.getY(i++) - y0) / 640) * d.joints - 0.5, 0, d.joints - 1);
      const [t, j] = [Math.min(d.threads - 2, Math.floor(x)), Math.min(d.joints - 2, Math.floor(y))]; // prettier-ignore
      const [a, b] = [x - t, y - j];
      const at = first + t * d.joints + j;
      return [
        [at, at + 1, at + d.joints, at + d.joints + 1],
        [(1 - a) * (1 - b), (1 - a) * b, a * (1 - b), a * b],
      ];
    });
  }
  yield;
  const { uMap, uMapSize } = rig.skin.u;
  const made: Armour = {
    geometry: mergeGeometries(parts),
    map: uMap.value,
    size: uMapSize.value,
    seats,
    homes: seats.map((s) => s.at?.(m) ?? m.joint(originOf(s))),
    joints,
  };
  parts.forEach((g) => g.dispose());
  rig.skin.fill.dispose();
  rig.skin.ink.dispose();
  forged.set(key, made);
  if (forged.size > 8) {
    const [last, gone] = forged.entries().next().value!;
    forged.delete(last);
    gone.geometry.dispose();
    gone.map.dispose();
  }
  return made;
}
