import { Quaternion, Vector3 } from 'three';
import type { Rig } from './kit';
import {
  B,
  blank,
  Body,
  BoneName,
  copy,
  HELD,
  knows,
  long,
  mingle,
  mirror,
  movesHere,
  sample,
} from './moves';
import { Fine, Wear } from './wear';

/**
 * What moves the hunter. Each instant it chooses where the pose comes from: a move made by an
 * animator, the steps that the ground asks for, or the poses drawn for the game. Going from one to
 * another every joint keeps the speed it had, and on top of all of them the body has weight: it stays
 * behind when it sets off, goes on when it stops, and feels every blow.
 */

/** A move and how it is fitted to what the game asks for. */
export interface Take {
  move: string;
  /** Seconds of the move where it begins, where the blow lands and where it is over. */
  from: number;
  hit: number;
  to: number;
  /** Seconds from the start until the blow lands. */
  at: number;
  /** How fast it goes on after it. */
  rate?: number;
  /** While the blade cuts, around the blow. */
  cut?: [number, number];
  /** Both hands on the hilt. */
  both?: boolean;
  /** It leaves the ground, or rolls on it. */
  free?: boolean;
  /** How much of the way of its hip it keeps. */
  way?: number;
  /** The other way round: what the right side did, the left one does. */
  flip?: boolean;
}

/** Each gait: the metres of two steps for a leg of one. The left foot lands at the start of it. */
const GAITS = { walk: 1.37, 'run-anime': 4.29, sprint: 5.92 } as const;
type Gait = keyof typeof GAITS;

export interface Now {
  dt: number;
  time: number;
  /** Metres per second over the ground, and the phase of its steps. */
  walking: number;
  phase: number;
  /** From walking (0) through running (1) to sprinting (2). */
  run: number;
  /** Where it goes from where it looks. */
  drift: number;
  lean: number;
  surge: number;
  /** Holds what it has ready while the legs walk. */
  ready: boolean;
  /** A clip of the game is on. */
  busy: boolean;
  /** The pose drawn for the game has to be seen as it is. */
  own: boolean;
  alert: boolean;
  /** Hands with a weapon, that carry it their own way. */
  armed: Record<'L' | 'R', boolean>;
  /** Fights with nothing but its body. */
  bare: boolean;
  both: boolean;
  air: 'sube' | 'baja' | null;
  loft: [number, number];
  gaze: readonly [number, number];
  wrist: Partial<Record<'L' | 'R', Quaternion>>;
  full: Record<'L' | 'R', boolean>;
}

const V = () => new Vector3();
const Q = () => new Quaternion();
const Y = new Vector3(0, 1, 0);
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const smooth = (u: number) => {
  u = clamp(u, 0, 1);
  return u * u * (3 - 2 * u);
};
/** A small turn as an arrow, and back. */
function log(q: Quaternion, to: Vector3): Vector3 {
  const s = q.w < 0 ? -1 : 1;
  const n = Math.hypot(q.x, q.y, q.z);
  const k = n < 1e-6 ? 2 * s : (2 * Math.atan2(n, q.w * s) * s) / n;
  return to.set(q.x * k, q.y * k, q.z * k);
}
function exp(v: Vector3, to: Quaternion): Quaternion {
  const n = v.length();
  if (n < 1e-6) return to.set(v.x / 2, v.y / 2, v.z / 2, 1).normalize();
  const k = Math.sin(n / 2) / n;
  return to.set(v.x * k, v.y * k, v.z * k, Math.cos(n / 2));
}
const [q1, q2, v1, v2] = [Q(), Q(), V(), V()];

/** Joints that give, how stiff they are, how soon they rest and how much the weight moves them. */
const SOFT: [BoneName, number, number, number][] = [
  ['spine', 13, 0.5, 0.35],
  ['chest', 12, 0.45, 0.35],
  ['neck', 12, 0.4, -0.25],
  ['head', 10, 0.35, -0.35],
  ['armL', 11, 0.35, 0.5],
  ['armR', 14, 0.5, 0.3],
  ['foreL', 12, 0.35, 0.4],
  ['foreR', 16, 0.5, 0.15],
];

export class Mover {
  readonly wear: Wear;
  private readonly goal = blank();
  private readonly was = blank();
  private readonly out = blank();
  /** What is seen: that, and what its weight does to it. */
  private readonly seen = blank();
  private readonly before = blank();
  private readonly aside = blank();
  private readonly third = blank();
  private readonly fourth = blank();
  /** What is left of the pose it comes from, and how fast that goes. */
  private readonly off = blank().q.map(V);
  private readonly speed = blank().q.map(V);
  private readonly offP = V();
  private readonly speedP = V();
  private readonly soft = SOFT.map(() => ({ x: V(), v: V() }));
  private key = '';
  /** The speed of the new pose is only known once it moves. */
  private learn = 0;
  private half = 0.12;
  private take: Take | null = null;
  private t = 0;
  private hug = 0;
  private born = false;
  /** Where it was, and how fast it went: weight comes from there. */
  private readonly spot = V();
  private readonly pace = V();
  private readonly push = V();
  private rise = 0;

  constructor(private readonly rig: Rig) {
    this.wear = new Wear(rig);
  }
  static get ready() {
    return movesHere();
  }
  get fine(): Fine {
    return this.wear.fine;
  }
  undo() {
    this.wear.undo();
  }
  /** Acts a move from now on. */
  begin(take: Take | null) {
    this.take = take && knows(take.move) ? take : null;
    this.t = 0;
    this.nth++;
  }
  private nth = 0;
  /** Whether one is still on. */
  get acting() {
    return !!this.take;
  }
  /** The blade is cutting now; null when the one that knows is the game. */
  get cutting(): boolean | null {
    if (!this.take) return null;
    const { cut = [-0.09, 0.07], hit } = this.take;
    const at = this.clock(this.take);
    return at > hit + cut[0] && at < hit + cut[1];
  }
  /** Seconds of the move for those of the game. */
  private clock({ from, hit, to, at, rate = 1 }: Take) {
    const { t } = this;
    // It gathers speed until it lands.
    if (t < at) return from + (hit - from) * (t / at) ** 1.2;
    return Math.min(to, hit + (t - at) * rate);
  }
  private get done() {
    const { take, t } = this;
    return !!take && t > take.at + (take.to - take.hit) / (take.rate ?? 1);
  }
  /** Metres of two steps at a pace. */
  stride(run: number) {
    const leg = this.rig.rest['bodyPos'][1] - 0.02;
    const [a, b, k] = this.gaits(run);
    return leg * (GAITS[a] + (GAITS[b] - GAITS[a]) * k);
  }
  /** Which gaits it is between: by the speed that it goes at, or what is asked if it stays put. */
  private gaits(run: number): [Gait, Gait, number] {
    const v = Math.hypot(this.pace.x, this.pace.z);
    if (v > 0.3) run = v < 6.4 ? smooth((v - 1.4) / 3.4) : 1 + smooth((v - 6.4) / 2.8);
    return run < 1 ? ['walk', 'run-anime', Math.max(0, run)] : ['run-anime', 'sprint', Math.min(1, run - 1)]; // prettier-ignore
  }
  /** Feels a blow that goes `way`, zero being ahead. */
  jar(power: number, way = Math.PI) {
    const [x, z] = [Math.cos(way) * 7 * power, -Math.sin(way) * 7 * power];
    SOFT.forEach(([n], i) => {
      const arm = /^(arm|fore)/.test(n);
      const k = arm ? 0.8 : n === 'head' ? 1.3 : 1;
      this.soft[i].v.x += x * k;
      this.soft[i].v.z += z * k;
      this.soft[i].v.y += (n === 'spine' ? 2.5 : 0) * power * (Math.random() < 0.5 ? -1 : 1);
    });
  }

  /** Chooses the pose of this instant and puts it on. True when the feet should hold the ground. */
  shape(n: Now): boolean {
    const { goal, out, wear } = this;
    this.t += n.dt;
    if (this.take && !n.busy && (this.done || n.walking > 0.05 || n.air || n.own)) this.take = null;
    copy(this.before, out);
    copy(this.was, goal);
    const key = this.aim(n);
    if (!this.born) {
      copy(out, goal);
      copy(this.before, goal);
      this.key = key;
      this.born = true;
    }
    if (key !== this.key) this.leave(key);
    this.settle(n.dt);
    copy(this.seen, out);
    if (n.own) this.soft.forEach(({ x, v }) => (x.set(0, 0, 0), v.set(0, 0, 0)));
    else this.weigh(n);
    wear.put(this.seen);
    const hold = n.both && (this.take ? !!this.take.both : key === 'go' && n.ready);
    this.hug += ((hold ? 1 : 0) - this.hug) * (1 - Math.exp(-n.dt * 18));
    wear.clasp(this.hug);
    return !n.own && !n.air && !this.take?.free;
  }

  /** Where the pose comes from now. */
  private aim(n: Now): string {
    const { goal, take } = this;
    if (take && !n.own) {
      sample(goal, take.move, this.clock(take));
      goal.p.x *= take.way ?? 0.3;
      goal.p.z *= take.way ?? 0.3;
      if (take.flip) mirror(goal);
      return 'take' + this.nth;
    }
    const drawn = () => this.wear.read(goal, n.wrist, n.full);
    if (n.own || n.busy) {
      drawn();
      return n.own ? 'own' : 'act' + this.nth;
    }
    if (n.air) {
      this.fly(n);
      return n.air;
    }
    if (n.walking > 0.05) {
      this.go(n);
      return n.ready ? 'ready' : 'go';
    }
    if (n.bare && n.ready && !n.own) {
      this.spar(n);
      return 'guard';
    }
    if (n.alert || n.ready) {
      drawn();
      return 'guard';
    }
    sample(goal, 'idle-subtle', n.time, true);
    goal.p.x *= 0.5;
    this.look(n);
    return 'idle';
  }
  /** On guard with bare hands: a boxer never stands still. */
  private spar(n: Now) {
    const { goal } = this;
    sample(goal, 'fighting-idle', n.time * 1.35, true);
    const beat = n.time * 8.2;
    const [hop, side] = [Math.abs(Math.sin(beat / 2)), Math.sin(beat / 2)];
    goal.p.y -= 0.075 - hop * 0.03;
    goal.p.x += side * 0.028;
    const bend = (b: BoneName, x: number, y = 0, z = 0) =>
      goal.q[B[b]].multiply(exp(v1.set(x, y, z), q1));
    bend('spine', 0.1 - hop * 0.03, side * 0.05, -side * 0.03);
    bend('top', 0.06, side * 0.05);
    bend('head', -0.1, -side * 0.08);
    bend('foreL', 0, -hop * 0.1);
    bend('foreR', 0, (1 - hop) * 0.1);
    this.look(n);
  }
  /** The steps: gaits that land together, melted by how fast it goes. */
  private go(n: Now) {
    const { goal, aside } = this;
    const [a, b, k] = this.gaits(n.run);
    const turn = (((n.phase / (Math.PI * 2)) % 1) + 1) % 1;
    sample(goal, a, turn * long(a), true);
    mingle(goal, sample(aside, b, turn * long(b), true), k);
    goal.p.x *= 0.6;
    goal.p.z *= 0.4;
    if (n.walking < 1) {
      // The first and the last steps are small ones.
      sample(aside, 'idle-subtle', n.time, true);
      mingle(goal, aside, 1 - n.walking);
    }
    const { drift } = n;
    if (Math.abs(drift) > 0.02) {
      // The hip turns to where it goes, the legs the rest, and the back undoes it little by little.
      goal.q[B.hips].premultiply(q1.setFromAxisAngle(Y, drift * 0.55));
      for (const s of ['L', 'R'] as const) {
        const { [B[`thigh${s}`]]: thigh, [B.hips]: hip } = goal.q;
        // Turned around the vertical of the world, seen from the hip.
        q1.setFromAxisAngle(v1.copy(Y).applyQuaternion(q2.copy(hip).invert()), drift * 0.45);
        thigh.premultiply(q1);
      }
      for (const s of ['spine', 'chest', 'top'] as const)
        goal.q[B[s]].premultiply(q1.setFromAxisAngle(Y, (-drift * 0.55) / 3));
    }
    // Into the turn, and against the wind.
    goal.q[B.hips].premultiply(q1.setFromAxisAngle(v1.set(0, 0, 1), n.lean));
    goal.q[B.spine].multiply(q1.setFromAxisAngle(v1.set(1, 0, 0), n.surge));
    if (n.ready) this.graft(n);
    else {
      this.look(n);
      if (n.armed.L || n.armed.R) this.carry(n);
    }
  }
  /** A weapon goes with the arm that knows how to carry it. */
  private carry(n: Now) {
    const { goal, third } = this;
    this.wear.read(third, n.wrist, n.full);
    for (const s of ['L', 'R'] as const) {
      if (!n.armed[s]) continue;
      for (const b of ['collar', 'arm', 'fore', 'hand'] as const)
        goal.q[B[`${b}${s}`]].copy(third.q[B[`${b}${s}`]]);
      goal.q[HELD[s]].copy(third.q[HELD[s]]);
    }
  }
  /** The legs of the steps, and from the waist up the pose drawn for the game. */
  private graft(n: Now) {
    const { goal, third } = this;
    if (n.bare) {
      copy(this.fourth, goal);
      this.spar(n);
      copy(third, goal);
      copy(goal, this.fourth);
    } else this.wear.read(third, n.wrist, n.full);
    const mine = q2.copy(goal.q[B.hips]);
    // The chest has to end up where the other one had it.
    const top = Q().copy(third.q[B.hips]);
    for (const s of ['spine', 'chest', 'top'] as const) top.multiply(third.q[B[s]]);
    const need = mine.invert().multiply(top);
    const part = Q().slerp(need, 1 / 3);
    for (const s of ['spine', 'chest', 'top'] as const) goal.q[B[s]].copy(part);
    for (let i = B.neck; i <= B.handR; i++) goal.q[i].copy(third.q[i]);
    for (let i = B.toesR + 1; i < goal.q.length; i++) goal.q[i].copy(third.q[i]);
  }
  /** Up, over and down: the drawing goes with the speed, not with a clock. */
  private fly(n: Now) {
    const { goal, aside } = this;
    const [up, on] = n.loft;
    this.rise = n.air === 'sube' ? 0 : this.rise + n.dt;
    if (n.air === 'sube') sample(goal, 'jump-start', 0.12 + clamp(1 - up, 0, 1) * 0.5);
    else {
      sample(goal, 'jump-start', 0.62 + Math.min(0.5, this.rise));
      mingle(goal, sample(aside, 'jump-air', this.rise * 1.6, true), clamp(this.rise * 2.2, 0, 1));
    }
    // With a run the legs stay open.
    if (on > 0.3)
      mingle(goal, sample(aside, 'jump-running', 0.25 + clamp(0.5 - up * 0.5, 0, 1) * 0.8), (on - 0.3) * 1.15 * clamp(up + 1, 0.35, 1)); // prettier-ignore
    goal.p.set(0, clamp(goal.p.y, -0.12, 0.02), 0);
    goal.q[B.hips].premultiply(q1.setFromAxisAngle(v1.set(0, 0, 1), n.lean));
  }
  private look(n: Now) {
    const [x, y] = n.gaze;
    if (Math.abs(x) + Math.abs(y) < 0.002) return;
    q1.setFromAxisAngle(v1.set(1, 0, 0), x * 0.4).premultiply(q2.setFromAxisAngle(Y, y * 0.4));
    this.goal.q[B.neck].multiply(q1);
    this.goal.q[B.head].multiply(q1);
    this.goal.q[B.chest].multiply(q2.setFromAxisAngle(Y, y * 0.2));
  }

  /* ---------- from one pose to another ---------- */
  /** What there was stays as something to be forgotten, with the speed that it had. */
  private leave(key: string) {
    const { goal, out, off, offP, speed, drive } = this;
    out.q.forEach((q, i) => log(q1.copy(q).multiply(q2.copy(goal.q[i]).invert()), off[i]));
    offP.copy(out.p).sub(goal.p);
    speed.forEach((v, i) => v.copy(drive[i]));
    this.speedP.set(0, 0, 0);
    this.learn = 2;
    const quick = key.startsWith('take') && this.take;
    this.half = quick ? clamp(quick.at * 0.34, 0.032, 0.09) : key.startsWith('act') ? 0.045 : 0.1;
    this.key = key;
  }
  private settle(dt: number) {
    const { goal, was, out, before, off, speed, offP, speedP } = this;
    if (dt <= 0) return;
    const learn = this.learn > 0 && --this.learn === 0;
    const y = 1.386 / this.half;
    goal.q.forEach((g, i) => {
      const [x, v] = [off[i], speed[i]];
      // A joint that the drawing turns at once goes there like anybody would. The
      // hip does not: that is a spin.
      const leap =
        i > 0 && !learn && !this.learn && 1 - Math.abs(g.dot(was.q[i])) > 0.12 && dt < 0.04;
      if (leap) {
        log(q1.copy(before.q[i]).multiply(q2.copy(g).invert()), x);
        v.set(0, 0, 0);
      }
      if (learn) {
        log(q1.copy(g).multiply(q2.copy(was.q[i]).invert()), v1).divideScalar(dt);
        v.sub(v1.clampLength(0, 25));
      }
      // The ends of the body get there later.
      const yy = y * (i === B.head || i === B.neck ? 0.75 : i === B.handL || i === B.handR ? 0.9 : 1); // prettier-ignore
      const e = Math.exp(-yy * dt);
      v2.copy(v).addScaledVector(x, yy);
      x.addScaledVector(v2, dt).multiplyScalar(e);
      v.addScaledVector(v2, -yy * dt).multiplyScalar(e);
      out.q[i].copy(exp(x, q1)).multiply(g);
      log(q1.copy(out.q[i]).multiply(q2.copy(before.q[i]).invert()), this.drive[i]);
      this.drive[i].divideScalar(dt).clampLength(0, 18);
    });
    const e = Math.exp(-y * dt);
    v2.copy(speedP).addScaledVector(offP, y);
    offP.addScaledVector(v2, dt).multiplyScalar(e);
    speedP.addScaledVector(v2, -y * dt).multiplyScalar(e);
    out.p.copy(goal.p).add(offP);
  }
  /** How fast each joint goes. */
  private readonly drive = blank().q.map(V);

  /* ---------- weight ---------- */
  private weigh(n: Now) {
    const { root } = this.rig;
    const dt = Math.max(n.dt, 1e-4);
    v1.copy(root.position).sub(this.spot);
    this.spot.copy(root.position);
    // It has been put somewhere else.
    if (v1.length() > 1.5) v1.set(0, 0, 0);
    v1.divideScalar(dt).applyQuaternion(q1.copy(root.quaternion).invert());
    v2.copy(this.pace).lerp(v1, 1 - Math.exp(-dt * 16));
    const pull = v1.copy(v2).sub(this.pace).divideScalar(dt).clampLength(0, 26);
    this.pace.copy(v2);
    this.push.lerp(pull, 1 - Math.exp(-dt * 20));
    const rolling = !!this.take?.free;
    const turn = this.drive[B.hips].y + this.drive[B.spine].y + this.drive[B.chest].y;
    const steps = Math.max(1, Math.ceil(dt * 120));
    const h = dt / steps;
    SOFT.forEach(([bone, w, z, k], i) => {
      const { x, v } = this.soft[i];
      const heavy = rolling ? 0 : k * 0.011;
      const arm = bone === 'armL' || bone === 'armR';
      const [tx, ty, tz] = [
        -this.push.z * heavy + this.push.y * heavy * 0.5,
        arm ? clamp(-turn * 0.018 * k, -0.16, 0.16) : 0,
        this.push.x * heavy,
      ];
      for (let j = 0; j < steps; j++) {
        v.x += (w * w * (tx - x.x) - 2 * z * w * v.x) * h;
        v.y += (w * w * (ty - x.y) - 2 * z * w * v.y) * h;
        v.z += (w * w * (tz - x.z) - 2 * z * w * v.z) * h;
        x.addScaledVector(v, h);
      }
      x.clampLength(0, 0.6);
      this.seen.q[B[bone]].premultiply(exp(x, q1));
    });
  }
}
