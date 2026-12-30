import { Group, Vector3 } from 'three';
import type { Clip, Pose } from './actor';
import type { Rig, V3 } from './kit';

/**
 * What goes between two drawn poses. The clip gives a path without corners, each joint reaches it a
 * little later than the one it hangs from, and a spring gives every joint its own weight: the hip
 * starts, the chest follows, and shoulder, elbow and wrist crack like a whip.
 */

/** Seconds that each joint goes behind the hip. */
const LATE: Record<string, number> = {
  torso: 0.012,
  head: 0.03,
  arm: 0.024,
  fore: 0.038,
  hand: 0.05,
  shin: 0.008,
  string: 0.04,
};
/** The same for those who are not people: what hangs from the body is left behind. */
const TRAIL: Record<string, number> = {
  torso: 0.01,
  head: 0.028,
  jaw: 0.012,
  rump: 0.02,
  tail: 0.045,
  tail2: 0.085,
  scythe: 0.03,
  wing: 0.02,
};
/** How much each one swings past its place before it settles: 1 is nothing. */
const HEAVY: Record<string, number> = {
  torso: 0.86,
  head: 0.72,
  arm: 0.78,
  fore: 0.68,
  hand: 0.66,
  tail: 0.6,
  tail2: 0.52,
  jaw: 0.7,
  string: 0.16,
};
/** The springs are always a little behind, so everything looks ahead that much. */
const LEAD = 0.032;
/** Part of the turn of the chest that comes from the hip. */
const HIP = 0.42;
const kin = (bone: string) => bone.replace(/[LR]$/, '');
const smooth = (u: number) => u * u * (3 - 2 * u);

/** One curve through all the poses, that never stops at any of them. */
function sweep(clip: Clip, name: string, t: number, from: V3, rest: V3): V3 {
  const at: [number, V3][] = [[0, from]];
  let end = 0;
  for (const [d, pose] of clip.keys) at.push([(end += d), pose[name] ?? rest]);
  const n = at.length - 1;
  let i = 0;
  while (i < n - 1 && t > at[i + 1][0]) i++;
  const [[t0, p], [t1, q]] = [at[i], at[i + 1]];
  const d = t1 - t0;
  const u = Math.max(0, Math.min(1, (t - t0) / d));
  // Speed at each pose: that of going from the one before to the one after.
  const speed = (j: number, a: number) =>
    j <= 0 || j >= n ? 0 : (at[j + 1][1][a] - at[j - 1][1][a]) / (at[j + 1][0] - at[j - 1][0]);
  const [u2, u3] = [u * u, u * u * u];
  return [0, 1, 2].map(
    (a) =>
      (2 * u3 - 3 * u2 + 1) * p[a] +
      (u3 - 2 * u2 + u) * d * speed(i, a) +
      (3 * u2 - 2 * u3) * q[a] +
      (u3 - u2) * d * speed(i + 1, a),
  ) as V3;
}

/** The same, but it never goes past a pose: it slows down only where it has to turn back. */
function glide(clip: Clip, name: string, t: number, from: V3, rest: V3): V3 {
  const at: [number, V3][] = [[0, from]];
  let end = 0;
  for (const [d, pose, snap] of clip.keys) {
    end += d;
    // Poses in between only speak of the joints that they name.
    if (snap && snap < 0 && !pose[name]) continue;
    at.push([end, pose[name] ?? rest]);
  }
  const n = at.length - 1;
  let i = 0;
  while (i < n - 1 && t > at[i + 1][0]) i++;
  const [[t0, p], [t1, q]] = [at[i], at[i + 1]];
  const d = t1 - t0;
  const u = Math.max(0, Math.min(1, (t - t0) / d));
  const [u2, u3] = [u * u, u * u * u];
  const slope = (j: number, a: number) =>
    (at[j + 1][1][a] - at[j][1][a]) / (at[j + 1][0] - at[j][0]);
  const speed = (j: number, a: number) => {
    if (j <= 0 || j >= n) return 0;
    const [x, y] = [slope(j - 1, a), slope(j, a)];
    return x * y <= 0 ? 0 : (2 * x * y) / (x + y);
  };
  const v = [0, 1, 2].map(
    (a) =>
      (2 * u3 - 3 * u2 + 1) * p[a] +
      (u3 - 2 * u2 + u) * d * speed(i, a) +
      (3 * u2 - 2 * u3) * q[a] +
      (u3 - u2) * d * speed(i + 1, a),
  ) as V3;
  if (name === 'body') return v;
  // Before it is over the body is already on its way back to its guard.
  const last = clip.keys[clip.keys.length - 1][0];
  const back = smooth(Math.max(0, Math.min(1, ((t - end + last) / last) * 1.7 - 0.7))) * 0.5;
  // A weapon that has spun in the fist rests a lap further on.
  const lap = kin(name) === 'hand' ? Math.round((v[0] - rest[0]) / (Math.PI * 2)) * Math.PI * 2 : 0;
  return v.map((x, a) => x + (rest[a] + (a ? 0 : lap) - x) * back) as V3;
}

/** Where a joint should be at `t` seconds of a clip that began at `from`. */
export function between(clip: Clip, name: string, t: number, from: V3, rest: V3): V3 {
  if (clip.tumble) return sweep(clip, name, t, from, rest);
  if (clip.fluid) return glide(clip, name, t, from, rest);
  const v: V3 = [...from];
  let start = 0;
  clip.keys.forEach(([d, pose, snap = 18], i) => {
    // A pose begins to leave before the one it comes from is over: no blow starts from stillness.
    const early = i ? Math.min(0.085, clip.keys[i - 1][0] * 0.5) : 0;
    // The last one is never still: it follows what the blow began until it runs out.
    const last = !clip.hold && i > 0 && i === clip.keys.length - 1;
    const rise = last ? d : Math.min(d, Math.max(0.06, 2.3 / snap));
    const u = (t - start + early) / (early + rise);
    start += d;
    if (u <= 0) return;
    // Blows gather speed; the rest comes and goes evenly.
    const blow = i > 0 && snap >= 34;
    const k = u >= 1 ? 1 : last && !blow ? 1 - (1 - u) ** 2.4 : smooth(blow ? u ** 1.25 : u);
    const to = pose[name] ?? rest;
    for (let a = 0; a < 3; a++) v[a] += (to[a] - v[a]) * k;
    // Halfway through a blow the elbow opens, and the weapon draws a wide arc.
    if (blow && u < 1 && kin(name) === 'fore') v[0] *= 1 - 0.45 * Math.sin(u * Math.PI);
    // And before it ends the body is already on its way back to its guard.
    const back =
      last && name !== 'body' ? smooth(Math.max(0, Math.min(1, u * 2.2 - 1.2))) * 0.35 : 0;
    for (let a = 0; a < 3; a++) v[a] += (rest[a] - v[a]) * back;
  });
  return v;
}

/** The turn of the chest is shared with the hip, and the feet stay where they were. */
export function coil(p: Pose, rest: (n: string) => V3): Pose {
  const o = { ...p };
  const [x, y, z] = o['torso'] ?? rest('torso');
  const hip = Math.max(-0.62, Math.min(0.62, y * HIP));
  const body = o['body'] ?? rest('body');
  const [l, r] = [o['thighL'] ?? rest('thighL'), o['thighR'] ?? rest('thighR')];
  o['torso'] = [x, y - hip, z];
  // The hip also drops on the side of the leg that is behind.
  const drop = Math.max(-0.16, Math.min(0.16, (r[0] - l[0]) * 0.085));
  o['body'] = [body[0], body[1] + hip, body[2] + drop];
  o['thighL'] = [l[0], l[1] - hip * 0.8, l[2] - drop];
  o['thighR'] = [r[0], r[1] - hip * 0.8, r[2] - drop];
  return o;
}

/** What follows the steps to the letter. */
const STEPS = new Set(['body', 'thigh', 'shin', 'foot']);

const POINTS: [boolean, Vector3][] = [
  [false, new Vector3(0, -0.45, 0.05)],
  [true, new Vector3(0, -0.06, -0.04)],
  [true, new Vector3(0, -0.06, 0.13)],
];
const p = new Vector3();
/** How far the lowest point of the legs is from the body, down. */
function reach(bones: Record<string, Group>): number {
  let low = 0;
  const body = bones['body'];
  body.updateMatrix();
  for (const s of ['L', 'R']) {
    const [thigh, shin] = [bones['thigh' + s], bones['shin' + s]];
    thigh.updateMatrix();
    shin.updateMatrix();
    const sole = bones['foot' + s];
    sole?.updateMatrix();
    for (const [foot, at] of POINTS) {
      p.copy(at);
      if (foot && sole) p.applyMatrix4(sole.matrix);
      if (foot) p.applyMatrix4(shin.matrix);
      p.applyMatrix4(thigh.matrix).applyQuaternion(body.quaternion);
      low = Math.min(low, p.y);
    }
  }
  return -low;
}

/** The joints of one body, each with its speed. */
export class Flow {
  private readonly v: Record<string, V3> = {};
  private from: Record<string, V3> = {};
  /** How much the feet hold the body up, instead of the height that the pose says. */
  private planted = 0;

  constructor(
    private readonly rig: Rig,
    private readonly at: V3,
  ) {}

  private get human() {
    return !!this.rig.bones['shinL'] && !!this.rig.bones['foreL'];
  }
  /** A clip begins from wherever the body is now. */
  start() {
    this.from = { at: [...this.at] };
    for (const [n, b] of Object.entries(this.rig.bones))
      this.from[n] = [b.rotation.x, b.rotation.y, b.rotation.z];
  }
  /** A blow given or taken shakes the joints, away from where it comes: `way` is where it goes, zero
   * being ahead. */
  jar(power: number, way = Math.PI) {
    const push = (n: string, a: number, w: number) => {
      if (this.rig.bones[n]) (this.v[n] ??= [0, 0, 0])[a] += w * power;
    };
    const [ahead, side] = [Math.cos(way), Math.sin(way)];
    push('torso', 0, 6 * ahead);
    push('torso', 2, -6 * side);
    push('torso', 1, (Math.random() < 0.5 ? -1 : 1) * 3 + side * 3);
    push('head', 0, 9 * ahead);
    push('head', 2, -7 * side);
    push('armL', 0, 6);
    push('armL', 2, 4);
    push('armR', 2, -3);
    push('foreR', 0, -7);
    push('foreL', 0, -6);
  }
  /** Of a clip, the pose of this instant, joint by joint. */
  aim(clip: Clip, t: number, idle: Pose): Pose {
    const { bones, rest } = this.rig;
    const { human } = this;
    const still = (n: string): V3 => idle[n] ?? rest[n] ?? [0, 0, 0];
    const keys = human
      ? {
          ...clip,
          keys: clip.keys.map(([d, q, s]) => [d, coil(q, still), s] as Clip['keys'][number]),
        }
      : clip;
    const out: Pose = {};
    for (const n of [...Object.keys(bones), 'at'])
      out[n] = between(
        keys,
        n,
        t + LEAD - ((human ? LATE : TRAIL)[kin(n)] ?? 0),
        this.from[n] ?? still(n),
        n === 'body' && human ? coil({}, still)['body'] : still(n),
      );
    return out;
  }
  /** The soles look for the ground, as far as the ankles go; in the air the toes hang. */
  level(pose: Pose, air: boolean) {
    const { bones, rest } = this.rig;
    if (!bones['footL']) return;
    const x = (n: string) => (pose[n] ?? rest[n])[0];
    for (const s of ['L', 'R']) {
      const leg = x('body') + x('thigh' + s) + x('shin' + s);
      const hang = air || Math.abs(x('body')) > 0.9;
      pose['foot' + s] = [hang ? 0.6 : Math.max(-0.65, Math.min(0.6, -leg)), 0, 0];
    }
  }
  /** Moves every joint towards a pose. `stiff` is how fast it gets there. With `firm`, the steps are
   * followed that closely, or the feet would slide. */
  chase(pose: Pose, stiff: number, dt: number, firm = 0) {
    const { bones, rest } = this.rig;
    const n = Math.max(1, Math.ceil(dt * 240));
    const h = dt / n;
    const pull = (name: string, x: number, a: number, to: number, w: number, z: number) => {
      const v = (this.v[name] ??= [0, 0, 0]);
      for (let i = 0; i < n; i++) {
        v[a] += (w * w * (to - x) - 2 * z * w * v[a]) * h;
        x += v[a] * h;
      }
      return x;
    };
    // Keeps the speed, for when the spring takes over.
    const near = 1 - Math.exp(-dt * firm);
    const ease = (name: string, x: number, a: number, to: number) => {
      const go = (to - x) * near;
      (this.v[name] ??= [0, 0, 0])[a] = dt ? Math.max(-9, Math.min(9, go / dt)) : 0;
      return x + go;
    };
    const w = Math.min(110, stiff * 1.8);
    for (const [name, b] of Object.entries(bones)) {
      const to = pose[name] ?? rest[name];
      const z = HEAVY[name] ?? HEAVY[kin(name)] ?? 1;
      const r = b.rotation;
      if (firm && (STEPS.has(kin(name)) || !this.human)) {
        r.set(ease(name, r.x, 0, to[0]), ease(name, r.y, 1, to[1]), ease(name, r.z, 2, to[2]));
        continue;
      }
      r.set(
        pull(name, r.x, 0, to[0], w, z),
        pull(name, r.y, 1, to[1], w, z),
        pull(name, r.z, 2, to[2], w, z),
      );
    }
    const at = pose['at'] ?? [0, 0, 0];
    for (let a = 0; a < 3; a++)
      this.at[a] = firm ? ease('at', this.at[a], a, at[a]) : pull('at', this.at[a], a, at[a], w, 1);
  }
  /** Height of the body so that its lowest foot is on the ground, unless the pose is a jump. */
  plant(dt: number, held: boolean, loose = false): number {
    if (!this.human) return this.at[1];
    if (loose) this.planted = 0;
    this.planted += ((held && this.at[1] < 0.08 ? 1 : 0) - this.planted) * Math.min(1, dt * 14);
    if (this.planted < 0.01) return this.at[1];
    // Standing straight, the soles are at the end of both bones.
    const y = reach(this.rig.bones) - 0.92;
    return this.at[1] + (Math.max(-0.5, Math.min(0.02, y)) - this.at[1]) * this.planted;
  }
  /** Without springs there is no speed to keep. */
  calm() {
    for (const v of Object.values(this.v)) v[0] = v[1] = v[2] = 0;
  }
}
