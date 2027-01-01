import {
  Bone,
  BufferGeometry,
  CatmullRomCurve3,
  IcosahedronGeometry,
  OctahedronGeometry,
  Vector3,
} from 'three';
import type { ElementId } from '../core/elements';
import type { Look } from '../core/models';
import type { Light } from './guise-light';
import type { Part } from './takes';
import { chance } from './tissue';
import { clay, Lump, lump } from './clay';
import { facet, Paint, Rig, V3 } from './kit';
import { Cut, forge, Guise, Limb, Mould, Seat, shape, skullOf, solid, Spot, thorn, TRUNK, vein } from './plate'; // prettier-ignore

/** Burning rock, ice, fur, shell, light and feathers of smoke. */
export type Hide = 2 | 3 | 4 | 5 | 6 | 7;
/** How a body stops being that of a person. Each row says where, and how thick it is there. */
export interface Build {
  /** From the shoulder (0) to the elbow (1), the wrist (2) and the fingers (3). */
  arm: [at: number, k: number][];
  /** From the hip (0) to the knee (1) and the ankle (2); and how far back it goes. */
  leg: [at: number, k: number, back?: number][];
  /** From the hips (0) to the neck (1): across, and from front to back. */
  trunk: [at: number, x: number, z: number][];
  /** Metres between the shoulders that it gains at each side, and how much longer arms and legs are. */
  broad: number;
  reach: number;
  high: number;
  /** How far it bends its back, in radians. */
  hunch: number;
  /** How big its head is: cartoons have big ones. */
  head: number;
}
/**
 * The spirits that answer a wish. None of them is a person: each has a head, a body and a way of
 * being of its own, and moves with the bones of a fighter. As all armour, what they are made of is
 * measured over a body, on the left side with the arms open, and mirrored unless it is alone.
 */
export interface Warrior extends Guise {
  name: string;
  title: string;
  element: ElementId;
  look: Look;
  /** Colours of its body, over which everything else goes. */
  suit: [string, string];
  /** What shines through its seams and its skin. */
  glow: string;
  /** What it is made of, in the order of `uCurse` in vroid.ts. */
  hide: Hide;
  build: Build;
  /** Times bigger than a person. */
  size?: number;
  /** Metres over the ground, for those who never tread on it. */
  hover?: number;
  /** How it waits for a fight, and its own string of blows; the last one is the great one. */
  guard: string;
  blows: Part[];
  lights(m: Mould): Light[];
  /** What it holds in its right hand, up along y. */
  wield?(rig: Rig): void;
  /** Moves what floats around it; `heat` goes up to 1 in the middle of a blow. */
  live?(seats: Record<string, { bone: Bone; home: Vector3 }>, t: number, heat: number): void;
}

export const V = (x: number, y: number, z: number) => new Vector3(x, y, z);

export type Row = [a: V3, b: V3, ra: number, rb: number, melt?: number, more?: Partial<Lump>];
const FINGERS = ['Thumb', 'Index', 'Middle', 'Ring', 'Little'];
/** The seats that `claws` needs. */
export const NAILS: Seat[] = ['left', 'right'].flatMap((s) =>
  FINGERS.map((f) => ({ name: s + f, bone: `${s}${f}Distal` })),
);
/** The colours of a set and the hands that make it. */
export class Smith {
  readonly plate_: Paint;
  readonly dark: Paint;
  readonly trim: Paint;
  readonly glow: Paint;
  constructor(
    readonly rig: Rig,
    readonly m: Mould,
    c: { plate: string; dark: string; trim: string; glow: string },
    metal = 1,
  ) {
    this.plate_ = { color: c.plate, metal };
    this.dark = { color: c.dark, metal: metal * 0.7 };
    this.trim = { color: c.trim, metal: 1 };
    this.glow = { color: c.glow, glow: 1, ink: false };
  }
  J = (n: string) => this.m.joint(n);

  /** A piece in its place, and on the other side too if it is on the left and not alone. */
  put(seat: string, g: BufferGeometry, paint: Paint, alone = false) {
    this.rig.add(seat, g, paint);
    if (seat.startsWith('left') && !alone)
      this.rig.add(seat.replace('left', 'right'), g, paint, {}, true);
  }
  /** On both sides of a seat that is in the middle. */
  both(seat: string, g: BufferGeometry, paint: Paint) {
    this.rig.add(seat, g, paint);
    this.rig.add(seat, g, paint, {}, true);
  }
  plate(
    seat: string,
    l: Limb,
    c: Cut,
    tone = this.plate_,
    hem = this.trim,
    cols = 8,
    alone = false,
  ): Spot {
    // prettier-ignore
    const f = shape(l, c);
    const g = forge(f, c, cols);
    this.put(seat, g.body, tone, alone);
    this.put(seat, g.hem, hem, alone);
    return f;
  }
  /** Something round that gets thinner along a curve: a horn, a tail, a rope. */
  horn(points: Vector3[], w: (t: number) => number, sides = 7, rings = 16, flat = 1) {
    const curve = new CatmullRomCurve3(points);
    const list: number[] = [];
    const frames = curve.computeFrenetFrames(rings);
    const row = (i: number) => {
      const p = curve.getPointAt(i / rings);
      const r = w(i / rings);
      return Array.from({ length: sides }, (_, k) => {
        const a = (k / sides) * Math.PI * 2;
        return p
          .clone()
          .addScaledVector(frames.normals[i], Math.cos(a) * r)
          .addScaledVector(frames.binormals[i], Math.sin(a) * r * flat);
      });
    };
    let last = row(0);
    for (let i = 1; i <= rings; i++) {
      const now = row(i);
      for (let k = 0; k < sides; k++) {
        const n = (k + 1) % sides;
        for (const q of [last[k], last[n], now[k], last[n], now[n], now[k]]) list.push(q.x, q.y, q.z); // prettier-ignore
      }
      last = now;
    }
    return solid(list);
  }
  /** A stone with edges, longer towards its tip. */
  shard(from: Vector3, to: Vector3, w: number, sides = 6, belly = 0.32, flat = 0.7) {
    const d = to.clone().sub(from);
    const e1 = V(d.y, -d.x, 0.13 * d.length())
      .cross(d)
      .normalize();
    const e2 = d.clone().normalize().cross(e1);
    const at = (t: number, k: number, r: number) => {
      const a = (k / sides) * Math.PI * 2;
      return from
        .clone()
        .addScaledVector(d, t)
        .addScaledVector(e1, Math.cos(a) * r)
        .addScaledVector(e2, Math.sin(a) * r * flat);
    };
    const list: number[] = [];
    const tri = (...p: Vector3[]) => p.forEach((q) => list.push(q.x, q.y, q.z));
    for (let k = 0; k < sides; k++) {
      const [a, b] = [at(belly * 0.4, k, w * 0.72), at(belly * 0.4, k + 1, w * 0.72)];
      const [c, e] = [at(belly, k, w), at(belly, k + 1, w)];
      tri(from, b, a);
      tri(a, b, c);
      tri(b, e, c);
      tri(c, e, to);
    }
    return facet(solid(list));
  }
  /** Flesh or stone made of lumps, each from a point to another of its seat: from, to, how thick. */
  *flesh(
    at: Vector3,
    rows: Row[],
    cell?: number,
    rough?: (x: number, y: number, z: number) => number,
    twin = true,
  ) {
    // prettier-ignore
    const lumps: Lump[] = rows.map(([a, b, ra, rb, melt = 0.02, more]) =>
      lump(V(...a).add(at), V(...b).add(at), ra, rb, melt, more),
    );
    return yield* clay(lumps, cell, rough, twin);
  }
  /** Something round, for eyes and for what burns inside a mouth. */
  ball(at: Vector3, size: V3) {
    return new IcosahedronGeometry(1, 3).scale(...size).translate(at.x, at.y, at.z);
  }
  /** An eye that says it all: a slanted cut of light in a dark socket, with a white spark. */
  eye(inner: Vector3, outer: Vector3, h: number, tone: Paint = this.glow) {
    const way = outer.clone().sub(inner);
    const out = way
      .clone()
      .cross(V(0, 1, 0))
      .normalize();
    const at = (t: number, o: number) => inner.clone().addScaledVector(way, t).addScaledVector(out, o * h); // prettier-ignore
    this.both('helm', this.shard(at(-0.16, -0.75), at(1.3, -0.75), h * 1.75, 6, 0.35, 0.8), { color: '#07050c' }); // prettier-ignore
    this.both('helm', this.shard(at(0, 0.3), at(1, 0.3), h, 6, 0.4, 0.8), { ...tone, ink: false });
    this.both('helm', this.ball(at(0.42, 0.72), [h * 0.42, h * 0.5, h * 0.42]), { color: '#ffffff', glow: 1, ink: false }); // prettier-ignore
  }
  /** Nails that grow out of the last bone of each finger. */
  claws(long: number, w: number, paint: Paint) {
    for (const f of FINGERS) {
      const [mid, tip] = [this.J(`left${f}Intermediate`) ?? this.J('leftThumbProximal'), this.J(`left${f}Distal`)]; // prettier-ignore
      const way = tip.clone().sub(mid).normalize();
      const from = tip.clone().addScaledVector(way, 0.004);
      const by = way.clone().multiplyScalar(long * 0.7).add(V(0, long * 0.16, 0)); // prettier-ignore
      this.put('left' + f, thorn(from, by, way.multiplyScalar(long).add(V(0, -long * 0.3, 0)), w, 0.7), paint); // prettier-ignore
    }
  }
  /** Feathers, fur or petals: flat, with a line in the middle, one over another. */
  feather(from: Vector3, way: Vector3, w: number, bow = 0.12, flat = 0.16) {
    const by = way
      .clone()
      .multiplyScalar(0.55)
      .add(V(0, bow * way.length(), 0));
    return thorn(from, by, way, w, flat);
  }
  /** Ring or part of one, in any plane: middle, radius, from where to where in degrees. */
  arc(
    at: Vector3,
    r: number,
    from: number,
    to: number,
    w: (t: number) => number,
    sides = 6,
    flat = 1,
    tilt = 0,
  ) {
    // prettier-ignore
    const n = Math.max(6, Math.round(Math.abs(to - from) / 9));
    const points = Array.from({ length: n + 1 }, (_, i) => {
      const a = ((from + ((to - from) * i) / n) * Math.PI) / 180;
      return V(Math.sin(a) * r, Math.cos(a) * r * Math.cos(tilt), Math.cos(a) * r * Math.sin(tilt)).add(at); // prettier-ignore
    });
    return this.horn(points, w, sides, n * 2, flat);
  }
  /** Greave, calf and boot, that nearly all of them have in their own way. */
  boots(tone: Paint, dark: Paint, hem: Paint, high = 0.12) {
    const shin = this.shin();
    this.plate('leftShin', shin, { t: [0.06, 0.92], a: 180, half: [62, 80, 60], lift: 0.007, tip: [0, 0.05] }, dark, hem); // prettier-ignore
    const g = this.plate('leftShin', shin, { t: [-0.04, 0.94], a: 0, half: [56, 86, 58], lift: 0.009, ridge: 0.018, swell: [0.01, 0.004, 0.008], tip: [high, 0.06] }, tone, hem, 12); // prettier-ignore
    const foot = this.foot();
    [2, 1, 0].forEach((i) => this.plate('leftFoot', foot, { t: [0.1 + i * 0.27, 0.42 + i * 0.26], a: 0, half: [86, 90, i === 2 ? 60 : 86], lift: 0.012 - i * 0.003, ridge: 0.01, tip: [0.02, 0.07] }, i === 1 ? dark : tone, hem)); // prettier-ignore
    return g;
  }
  gem(seat: string, at: Vector3, size: V3, paint = this.glow, alone = false) {
    this.put(seat, this.gemAt(at, size), paint, alone);
  }
  gemAt = (at: Vector3, size: V3) =>
    facet(new OctahedronGeometry(1))
      .scale(...size)
      .translate(at.x, at.y, at.z);
  blade(
    seat: string,
    from: Vector3,
    by: V3,
    to: V3,
    w: number,
    paint: Paint,
    alone = false,
    flat = 0.5,
  ) {
    // prettier-ignore
    this.put(seat, thorn(from, V(...by), V(...to), w, flat), paint, alone);
  }
  vein(seat: string, f: Spot, path: [number, number][], w = 0.0035, alone = false) {
    this.put(seat, vein(f, path, w), this.glow, alone);
  }

  /** Fur or feathers all around a limb, in rows one over another; `paint` chooses for each tuft. */
  coat(
    seat: string,
    l: Limb,
    t: [number, number],
    rows: number,
    around: number,
    long: number,
    w: number,
    paint: (row: number, i: number) => Paint,
    lift = 0.35,
  ) {
    // prettier-ignore
    for (let r = rows - 1; r >= 0; r--)
      for (let i = 0; i < around; i++) {
        const at = t[0] + ((t[1] - t[0]) * (r + chance(i * 3 + r) * 0.6)) / rows;
        const a = ((i + (r % 2) / 2 + chance(i + r * 9) * 0.4) / around) * 360;
        const from = l.at(at, a, -0.003);
        const down = l.at(at + 0.1, a, 0).sub(l.at(at, a, 0)).normalize();
        const n = long * (0.75 + 0.5 * chance(i * 7 + r * 13));
        this.put(seat, this.feather(from, down.addScaledVector(l.out(a), lift).multiplyScalar(n), w, 0, 0.5), paint(r, i)); // prettier-ignore
      }
  }

  /* ---------- what things are fastened to ---------- */
  trunk = () => this.m.limb(this.J('hips'), this.J('neck'), [0, 0, 1], TRUNK, 0.5, [-0.1, 1]);
  /** Height on the trunk of a joint. */
  up = (n: string) => (this.J(n).y - this.J('hips').y) / (this.J('neck').y - this.J('hips').y);
  skull = () => skullOf(this.m);
  neck = () => this.m.limb(this.J('neck'), this.J('head'), [0, 0, 1], /^(neck|upperChest|head)$/, 0.2); // prettier-ignore
  arm = () => this.m.limb(this.J('leftUpperArm'), this.J('leftLowerArm'), [0, 1, 0], /^left(UpperArm|Shoulder)$|J_Sec_L_UpperArm/, 0.24, [-0.1, 1]); // prettier-ignore
  fore = () => this.m.limb(this.J('leftLowerArm'), this.J('leftHand'), [0, 1, 0], /^leftLowerArm$/, 0.24); // prettier-ignore
  thigh = () => this.m.limb(this.J('leftUpperLeg'), this.J('leftLowerLeg'), [0, 0, 1], /^(hips|leftUpperLeg|J_Sec_L_(Skirt|Upper).*)$/, 0.34, [-0.15, 0.95]); // prettier-ignore
  shin = () => this.m.limb(this.J('leftLowerLeg'), this.J('leftFoot'), [0, 0, 1], /^left(LowerLeg|Foot)$/, 0.24, [-0.12, 0.95]); // prettier-ignore
  /** Of a leg that bends back, only as far as its heel, that is up in the air. */
  hock = (at = 0.66, back = 0.1) => {
    const [a, b] = [this.J('leftLowerLeg'), this.J('leftFoot')];
    return this.m.limb(a, a.clone().lerp(b, at).add(V(0, 0, -back)), [0, 0, 1], /^left(LowerLeg|Foot)$/, 0.15, [-0.05, 1]); // prettier-ignore
  };
  belt = () => {
    const h = this.J('hips');
    return this.m.limb(
      h,
      h.clone().add(V(0, 0.13, 0)),
      [0, 0, 1],
      /^(hips|spine|(left|right)UpperLeg)$/,
      0.34,
      [-0.6, 1],
    );
  };
  foot = () => {
    const [an, toe] = [this.J('leftFoot'), this.J('leftToes')];
    const sole = Math.max(0.03, toe.y);
    return this.m.limb(V(an.x, sole, an.z), V(toe.x, sole, toe.z + 0.075), [0, 1, 0], /^left(Foot|Toes)$/, 0.14, [-0.1, 1]); // prettier-ignore
  };
}
