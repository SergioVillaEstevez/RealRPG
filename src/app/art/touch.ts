import { Group, Matrix4, Object3D, Quaternion, Vector3 } from 'three';
import type { Rig } from './kit';
import type { Take } from './mover';
import { B, blank, knows, mirror, sample, UP } from './moves';

/**
 * Blows that really get there. A recorded move strikes the air where the actor had it; here the arm
 * or the leg that gives it bends a little more or a little less, so that the fist or the sole ends
 * on the body of whoever takes it.
 */

/** Which end of the body strikes, how far ahead of the hip it gets, and how high, for a leg of one. */
export interface Span {
  end: 'handL' | 'handR' | 'footL' | 'footR';
  far: number;
  high: number;
}
/** Those given with something that is not at the end of the limb. */
const SHORT = /elbow|knee/;
/** From the wrist to the knuckles, and from the ankle to the sole. */
const FIST = 0.1;
const SOLE = 0.09;
/** Seconds that the limb takes to look for the body, stays on it, and goes back. */
const [SEEK, STAY, BACK] = [0.09, 0.035, 0.14];
/** Metres that it may be moved from where the recording had it. */
const MOST = 0.42;

const V = () => new Vector3();
const Q = () => new Quaternion();
const [a, b, c, t, n, u, w] = Array.from({ length: 7 }, V);
const [q, p, r] = [Q(), Q(), Q()];
const m = new Matrix4();

const known = new Map<string, Span | null>();
/** Follows the bones of a pose down to their end, seen from the hip. Lengths are those of the game. */
export function spanOf(take: Take | null, limb: 'p' | 'k', rig: Rig): Span | null {
  if (!take || SHORT.test(take.move) || !knows(take.move)) return null;
  const key = take.move + take.hit + limb + (take.flip ? '<' : '');
  let s = known.get(key);
  if (s !== undefined) return s;
  const pose = blank();
  const { z } = sample(pose, take.move, take.from).p;
  sample(pose, take.move, take.hit);
  const on = (pose.p.z - z) * (take.way ?? 0.3);
  if (take.flip) mirror(pose);
  const world = pose.q.map(Q);
  UP.forEach((up, i) => {
    if (up < 0) world[i].copy(pose.q[i]);
    else world[i].copy(world[up]).multiply(pose.q[i]);
  });
  const { bones, rest } = rig;
  const leg = rest['bodyPos'][1] - 0.02;
  s = null;
  for (const [side, k] of [
    ['L', 1],
    ['R', -1],
  ] as const) {
    const at = V();
    const add = (bone: keyof typeof B, x: number, y: number, z: number) =>
      at.add(c.set(x, y, z).applyQuaternion(world[B[bone]]));
    if (limb === 'p') {
      const chest = bones['torso'].position;
      const from = bones['arm' + side].position;
      add('hips', chest.x, chest.y, chest.z);
      add('top', from.x, from.y, from.z);
      add(`arm${side}`, k * bones['fore' + side].position.length(), 0, 0);
      add(`fore${side}`, k * bones['hand' + side].position.length(), 0, 0);
    } else {
      const from = bones['thigh' + side].position;
      add('hips', from.x, from.y, from.z);
      add(`thigh${side}`, 0, -bones['shin' + side].position.length(), 0);
      add(`shin${side}`, 0, -bones['foot' + side].position.length(), 0);
    }
    const far = at.z + on * leg;
    if (!s || far > s.far)
      s = { end: `${limb === 'p' ? 'hand' : 'foot'}${side}`, far, high: at.y + leg };
  }
  known.set(key, s);
  return s;
}
/** Metres between the two bodies at which it lands as it was recorded. */
export const roomOf = (s: Span) => s.far + (s.end.startsWith('hand') ? FIST : SOLE) + 0.14;

/** Where the skin of somebody is at that height, on the side of whoever is at `from`. */
export function skinOf(root: Object3D, rig: Rig, y: number, from: Vector3, to: Vector3): Vector3 {
  const [hip, head] = [rig.bones['body'], rig.bones['head']];
  if (hip && head && rig.bones['footL']) {
    const low = hip.getWorldPosition(u);
    const top = head.getWorldPosition(w);
    top.y += 0.08;
    const k = Math.max(0, Math.min(1, (y - low.y) / Math.max(0.1, top.y - low.y)));
    to.lerpVectors(low, top, k);
    n.set(from.x - to.x, 0, from.z - to.z).normalize();
    // The chest is deeper than the belly and than the face.
    return to.addScaledVector(n, 0.12 + 0.05 * Math.sin(Math.PI * Math.min(1, k * 1.15)));
  }
  root.getWorldPosition(to);
  n.set(from.x - to.x, 0, from.z - to.z).normalize();
  to.y = y;
  return to.addScaledVector(n, 0.3 * root.scale.y);
}

/** Turns a bone so that what it holds goes from one direction of the world to another. */
function swing(bone: Group, from: Vector3, to: Vector3) {
  q.setFromUnitVectors(from, to);
  twist(bone, q);
}
function twist(bone: Group, by: Quaternion) {
  bone.parent!.getWorldQuaternion(p);
  r.copy(p).invert().multiply(by).multiply(p);
  bone.quaternion.premultiply(r);
  bone.updateWorldMatrix(false, true);
}

/** One blow on its way to somebody. */
export class Touch {
  private span: Span | null = null;
  private take: Take | null = null;
  private skin: ((y: number, from: Vector3, to: Vector3) => Vector3) | null = null;
  /** Where it ends, for whoever wants to show it. */
  readonly spot = V();
  landed = false;

  aim(take: Take | null, limb: 'p' | 'k', rig: Rig, skin: Touch['skin']) {
    this.span = spanOf(take, limb, rig);
    this.take = this.span && take;
    this.skin = skin;
    this.landed = false;
  }
  get side() {
    return this.span ? (this.span.end.slice(-1) as 'L' | 'R') : null;
  }
  drop() {
    this.take = this.skin = null;
  }
  /** After the pose of this instant is on: `at` seconds since the blow began. */
  reach(rig: Rig, at: number) {
    const { take, span, skin } = this;
    if (!take || !span || !skin) return;
    const off = at - take.at;
    if (off < -SEEK) return;
    if (off > STAY + BACK) return this.drop();
    const x = off < 0 ? 1 + off / SEEK : off < STAY ? 1 : 1 - (off - STAY) / BACK;
    const k = x * x * (3 - 2 * x);
    const side = span.end.slice(-1);
    const hand = span.end.startsWith('hand');
    const [up, low, end] = (hand ? ['arm', 'fore', 'hand'] : ['thigh', 'shin', 'foot']).map(
      (s) => rig.bones[s + side],
    );
    rig.root.updateWorldMatrix(true, true);
    up.getWorldPosition(a);
    end.getWorldPosition(c);
    // To the closest skin at the height where the blow goes.
    skin(c.y, a, t);
    this.spot.copy(t);
    this.landed = off >= 0;
    n.subVectors(t, a).normalize();
    t.addScaledVector(n, hand ? -FIST : -SOLE).sub(c);
    t.clampLength(0, MOST).multiplyScalar(k).add(c);
    low.getWorldPosition(b);
    const [l1, l2] = [a.distanceTo(b), b.distanceTo(c)];
    const far = Math.max(Math.abs(l1 - l2) + 0.05, Math.min(l1 + l2 - 0.004, a.distanceTo(t)));
    // The joint in the middle opens or closes first, around its own axis.
    u.subVectors(a, b).normalize();
    w.subVectors(c, b).normalize();
    const now = Math.acos(Math.max(-1, Math.min(1, u.dot(w))));
    const want = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + l2 * l2 - far * far) / (2 * l1 * l2)))); // prettier-ignore
    n.crossVectors(u, w);
    if (n.lengthSq() < 1e-5) {
      // Quite straight: it bends as elbows and knees do.
      m.extractRotation(low.matrixWorld);
      n.setFromMatrixColumn(m, 0).multiplyScalar(hand ? 1 : -1);
    }
    twist(low, r.setFromAxisAngle(n.normalize(), want - now).clone());
    end.getWorldPosition(c);
    swing(up, u.subVectors(c, a).normalize(), w.subVectors(t, a).normalize());
  }
}
