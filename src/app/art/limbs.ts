import { Euler, Group, Matrix4, Quaternion, Vector3 } from 'three';
import type { Rig } from './kit';

/**
 * Arms like those of a person. A pose says where the hand is and where the weapon points; from that,
 * this finds the arm that would do it: the elbow hangs where it is comfortable, the forearm turns
 * with the weapon, the wrist bends only so far, and what is left the grip gives inside the fist.
 */

/** From the wrist to what is held. */
export const GRIP = 0.078;
type Side = 'L' | 'R';
/** How far up what is held goes, so that the fist closes under its guard. */
export const riseOf = (held?: Group) => (held?.userData['rise'] as number | undefined) ?? 0;
/** From the wrist to the middle of what a hand holds, as the hand hangs. */
export const palmOf = (held?: Group): Vector3 =>
  (held?.userData['palm'] as Vector3 | undefined) ?? new Vector3(0, -GRIP, 0);
const SIDES = [
  ['L', 1],
  ['R', -1],
] as const;
export interface Ask {
  /** Leaves the arms as the pose has them. */
  rest: boolean;
  /** The hilt asks for both hands. */
  both: boolean;
}
/** How far a wrist goes: towards either edge of the hand, and towards the palm or its back. */
export const WRIST = { edge: [-0.4, 0.62], palm: 0.75, turn: 1.35 } as const;
/** Ribs and belly, that no arm goes through. */
const RIBS = [0.15, 0.125];

const PALM = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2);
const BACK = PALM.clone().invert();
const V = () => new Vector3();
const Q = () => new Quaternion();
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const [n, u, v, e, up, fore, x, z, t1] = Array.from({ length: 9 }, V);
const [qa, qf, qr, qt, qs] = Array.from({ length: 5 }, Q);
const m = new Matrix4();
/** The bone that goes along `down`, and bends around `side`. */
const along = (q: Quaternion, side: Vector3, down: Vector3) => {
  t1.copy(down).negate();
  z.crossVectors(side, t1);
  return q.setFromRotationMatrix(m.makeBasis(side, t1, z));
};
/** Splits a turn in that around the forearm, and the bend of the wrist after it. */
function split(q: Quaternion, twist: Quaternion, bend: Quaternion) {
  if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w);
  const l = Math.hypot(q.y, q.w);
  if (l < 1e-5) twist.identity();
  else twist.set(0, q.y / l, 0, q.w / l);
  bend.copy(twist).invert().multiply(q);
  const w = clamp(bend.w, -1, 1);
  const k = Math.sqrt(1 - w * w) < 1e-5 ? 2 : (2 * Math.acos(w)) / Math.sqrt(1 - w * w);
  return { turn: 2 * Math.atan2(twist.y, twist.w), edge: bend.x * k, palm: bend.z * k };
}

interface Arm {
  /** Shoulder and wrist, and the way the weapon points, seen from the chest. */
  from: Vector3;
  to: Vector3;
  hand: Quaternion;
  l1: number;
  l2: number;
  side: number;
  /** How much what it holds commands the hand: an empty one just goes with its forearm. */
  firm: number;
}
/** Where the elbow falls for a turn of the arm around the line from shoulder to wrist. */
function bow(a: Arm, dir: Vector3, d: number) {
  const s = (a.l1 ** 2 - a.l2 ** 2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(1e-6, a.l1 ** 2 - s * s));
  e.copy(a.from).addScaledVector(n, s).addScaledVector(dir, h);
  up.copy(e).sub(a.from).normalize();
  fore.copy(a.to).sub(e).normalize();
  x.crossVectors(fore, up).normalize();
  along(qa, x, up);
  along(qf, x, fore);
  qr.copy(qf).invert().multiply(a.hand).multiply(PALM);
  return split(qr, qt, qs);
}
const inside = (p: Vector3) =>
  p.y > 0.42 ? 0 : Math.max(0, 1.1 - Math.hypot(p.x / RIBS[0], p.z / RIBS[1]));

export class Arms {
  /** What the hand that is seen does from its forearm. */
  readonly wrist: Partial<Record<Side, Quaternion>> = {};
  private readonly kept: [Group, Euler][] = [];
  private readonly elbow: Partial<Record<Side, Vector3>> = {};
  private readonly on: boolean;
  private k = 0;
  private hug = 0;

  constructor(private readonly rig: Rig) {
    this.on = !!rig.bones['armsR'];
  }
  /** Gives the arms back to the pose, for the springs to go on from there. */
  undo() {
    for (const [b, r] of this.kept) b.rotation.copy(r);
    this.kept.length = 0;
  }
  private read(s: Side, side: number): Arm {
    const b = this.rig.bones;
    const [arm, low, hand] = [b['arm' + s], b['fore' + s], b['hand' + s]];
    const q = arm.quaternion.clone();
    const to = low.position.clone().applyQuaternion(q).add(arm.position);
    q.multiply(low.quaternion);
    to.add(hand.position.clone().applyQuaternion(q));
    const held = b['arms' + s];
    const firm = held?.visible && held.children.length > 0 && held.parent === hand;
    const tool = hand.children.some((o) => o.userData['held'] && o.visible);
    return {
      firm: firm || tool ? 1 : 0,
      ...{ from: arm.position.clone(), to, hand: q.multiply(hand.quaternion).clone(), side },
      ...{ l1: low.position.length(), l2: hand.position.length() },
    };
  }
  shape(dt: number, { rest, both }: Ask) {
    if (!this.on) return;
    const { bones } = this.rig;
    this.k += ((rest ? 0 : 1) - this.k) * (1 - Math.exp(-dt * 12));
    delete this.wrist.L;
    delete this.wrist.R;
    if (this.k < 0.01) {
      delete this.elbow.L;
      delete this.elbow.R;
      return;
    }
    const arms = { L: this.read('L', 1), R: this.read('R', -1) };
    if (both && bones['armsR'].visible) this.join(arms.L, arms.R, dt);
    this.solve('R', arms.R, dt);
    // A shield is strapped to its forearm, and looks where the pose says.
    if (!bones['shield']?.children.length) this.solve('L', arms.L, dt);
  }
  /** The other hand closes around the same hilt, if the pose has it near. */
  private join(l: Arm, r: Arm, dt: number) {
    const held = this.rig.bones['armsR'];
    const blade = V().set(0, 1, 0).applyQuaternion(r.hand);
    const at = held.position.clone().applyQuaternion(r.hand).add(r.to);
    at.addScaledVector(blade, -0.115 - riseOf(held));
    const mine = palmOf(this.rig.bones['armsL']);
    const seen = (q: Quaternion) => mine.clone().applyQuaternion(Q().copy(q).multiply(PALM));
    const now = seen(l.hand).add(l.to);
    const far = now.distanceTo(at);
    const full = l.l1 + l.l2;
    const reach = at.distanceTo(l.from);
    const near = clamp((0.8 - far) / 0.25, 0, 1) * clamp((1.66 - reach / full) / 0.18, 0, 1);
    this.hug += (near - this.hug) * (1 - Math.exp(-dt * 16));
    const k = this.hug * this.hug * (3 - 2 * this.hug);
    if (k < 0.01) return;
    // Both hands stay where both arms can be: the hilt comes closer to the shoulder that is far.
    const pull = l.from.clone().sub(at);
    pull.multiplyScalar((k * Math.max(0, reach - full * 0.95)) / reach);
    at.add(pull);
    r.to.add(pull);
    // The fingers cross the hilt, coming from where the arm does.
    const way = at
      .clone()
      .sub(l.from)
      .add(V().set(-0.1, 0.12, 0.1));
    way.addScaledVector(blade, -way.dot(blade)).normalize();
    const hand = Q().setFromRotationMatrix(m.makeBasis(V().crossVectors(blade, way), blade, way));
    l.to.lerp(at.sub(seen(hand)), k);
    l.hand.slerp(hand, k);
    l.firm = Math.max(l.firm, k);
  }
  private solve(s: Side, a: Arm, dt: number) {
    const b = this.rig.bones;
    const [arm, low, hand, held] = ['arm', 'fore', 'hand', 'arms'].map((k) => b[k + s]);
    const { from, to, side } = a;
    // The hand stays out of the body.
    if (to.y < 0.45) {
      const [px, pz] = [to.x / (RIBS[0] + 0.05), to.z / (RIBS[1] + 0.05)];
      const r = Math.hypot(px, pz);
      if (r < 1 && r > 1e-3) {
        to.x /= r;
        to.z /= r;
      }
    }
    n.copy(to).sub(from);
    const far = n.length();
    n.divideScalar(far);
    // Never quite straight, nor folded on itself.
    const d = clamp(far, (a.l1 + a.l2) * 0.32, (a.l1 + a.l2) * 0.975);
    to.copy(from).addScaledVector(n, d);

    const was = V().copy(low.position).applyQuaternion(arm.quaternion);
    was.addScaledVector(n, -was.dot(n)).normalize();
    // Down and a little out; with the hand up high, out to the side.
    const high = clamp((to.y - from.y) / 0.35, 0, 1);
    const ease = V().set(side * (0.5 + 0.5 * high), -1 + 0.5 * high, -0.4 + 0.45 * high);
    ease.addScaledVector(n, -ease.dot(n));
    const sure = Math.min(1, ease.length());
    ease.normalize();
    const last = this.elbow[s] && V().copy(this.elbow[s]!);
    last?.addScaledVector(n, -last.dot(n)).normalize();
    u.copy(ease);
    v.crossVectors(n, u);
    const dir = V();
    const cost = (phi: number) => {
      dir.copy(u).multiplyScalar(Math.cos(phi)).addScaledVector(v, Math.sin(phi));
      const { turn, edge, palm } = bow(a, dir, d);
      const { edge: lim } = WRIST;
      const over = Math.max(0, edge - lim[1], lim[0] - edge);
      let c = 0.12 * edge * edge + 1.2 * over * over;
      c += 0.5 * palm * palm + 5 * Math.max(0, Math.abs(palm) - WRIST.palm) ** 2;
      c += 0.12 * turn * turn + 3 * Math.max(0, Math.abs(turn) - WRIST.turn) ** 2;
      c *= a.firm;
      c += 1.5 * sure * (1 - dir.dot(ease)) + 0.4 * (1 - dir.dot(was));
      if (last) c += 0.35 * (1 - dir.dot(last));
      // Elbows neither cross the chest nor go through it.
      c += 9 * Math.max(0, 0.03 - e.x * side) + 5 * inside(e);
      return c + 4 * inside(t1.copy(e).add(to).multiplyScalar(0.5));
    };
    let [best, least] = [0, 1e9];
    const look = (phi: number) => {
      const c = cost(phi);
      if (c < least) [best, least] = [phi, c];
    };
    for (let i = 0; i < 16; i++) look((i * Math.PI) / 8);
    for (let w = Math.PI / 16; w > 0.012; w /= 2) {
      const o = best;
      look(o - w);
      look(o + w);
    }
    dir.copy(u).multiplyScalar(Math.cos(best)).addScaledVector(v, Math.sin(best));
    if (last) {
      // Elbows have weight: they swing to their place.
      const [c, i] = [last.dot(dir), t1.crossVectors(last, dir).dot(n)];
      const go = Math.atan2(i, c) * (1 - Math.exp(-dt * 20));
      dir.copy(last).applyAxisAngle(n, go);
    }
    this.elbow[s] = dir.clone();

    const { edge, palm } = bow(a, dir, d);
    // The forearm takes more than half of the turn; the rest is in the wrist.
    const half = Q().slerp(qt, 0.6);
    const left = Q().copy(half).invert().multiply(qt);
    const [be, bp] = [
      clamp(edge, WRIST.edge[0], WRIST.edge[1]),
      clamp(palm, -WRIST.palm, WRIST.palm),
    ];
    const bent = Math.hypot(be, bp);
    if (bent > 1e-4) left.multiply(qs.setFromAxisAngle(t1.set(be / bent, 0, bp / bent), bent));
    const old = Q().copy(hand.quaternion).multiply(PALM);
    if (a.firm < 1) {
      half.slerp(Q(), 1 - a.firm);
      left.slerp(old, 1 - a.firm);
    }
    qf.multiply(half);
    // What nobody holds goes where the hand does.
    a.hand.slerp(Q().copy(qf).multiply(left).multiply(BACK), 1 - a.firm);
    const seen = Q().copy(qf).multiply(left);

    const { k } = this;
    const put = (bone: Group, q: Quaternion) => {
      this.kept.push([bone, bone.rotation.clone()]);
      bone.quaternion.slerp(q, k);
    };
    put(arm, qa);
    put(low, Q().copy(qa).invert().multiply(qf));
    put(hand, Q().copy(qf).invert().multiply(a.hand));
    this.wrist[s] = old.slerp(left, k);
    // The hilt stays in the middle of the fist that is seen.
    if (held?.parent !== hand) return;
    const own: Vector3 = (held.userData['grip'] ??= held.position.clone());
    if (own.z < GRIP / 2) return;
    held.position.copy(palmOf(held)).applyQuaternion(seen);
    held.position.applyQuaternion(Q().copy(a.hand).invert());
    held.position.y += riseOf(held);
    held.position.lerp(own, 1 - k);
    for (const o of hand.children) if (o.userData['held']) o.position.copy(held.position);
  }
}
