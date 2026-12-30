import { Euler, Group, Matrix4, Quaternion, Vector3 } from 'three';
import type { Rig } from './kit';
import { GRIP, palmOf, riseOf } from './limbs';
import { B, Body, BoneName, BONES, HELD, UP } from './moves';

/** What the figure that is seen has and the bones that move it do not. */
export type Fine = Record<
  'spine' | 'chest' | 'neck' | 'collarL' | 'collarR' | 'toesL' | 'toesR',
  Quaternion
>;
const SIDES = ['L', 'R'] as const;
type Side = (typeof SIDES)[number];
const Q = () => new Quaternion();
const V = () => new Vector3();
const [X, Y, Z] = [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1)];
/** From arms open to arms down, that is how the bones of the game rest. */
const LIFT = {
  L: Q().setFromAxisAngle(Z, Math.PI / 2),
  R: Q().setFromAxisAngle(Z, -Math.PI / 2),
};
const DROP = { L: LIFT.L.clone().invert(), R: LIFT.R.clone().invert() };
/** And their hands are turned forwards. */
const TURNED = Q().setFromAxisAngle(X, Math.PI / 2);
const PALM = TURNED.clone().invert();
const [a, b, c, d] = [Q(), Q(), Q(), Q()];
const m = new Matrix4();

/** Reads poses from the bones of the game, puts others on them, and gives them back what they had. */
export class Wear {
  readonly world = BONES.map(Q);
  readonly fine: Fine;
  /** What the hands that are seen do from their forearms. */
  readonly wrist = { L: Q(), R: Q() };
  private readonly kept: [Group, Euler][] = [];
  private readonly spots: [Group, Vector3][] = [];

  constructor(private readonly rig: Rig) {
    const at = (n: BoneName) => this.world[B[n]];
    this.fine = {
      ...{ spine: at('spine'), chest: at('chest'), neck: at('neck') },
      ...{ collarL: at('collarL'), collarR: at('collarR') },
      // These go with the foot, wherever the ground puts it.
      ...{ toesL: Q(), toesR: Q() },
    };
  }
  undo() {
    for (const [o, r] of this.kept) o.rotation.copy(r);
    for (const [o, p] of this.spots) o.position.copy(p);
    this.kept.length = this.spots.length = 0;
  }
  private keep(o: Group) {
    this.kept.push([o, o.rotation.clone()]);
    this.spots.push([o, o.position.clone()]);
  }
  /** Length of the legs: all that the hip travels goes with it. */
  private get leg() {
    return this.rig.rest['bodyPos'][1] - 0.02;
  }
  /** The pose that the bones have now, with what they lack worked out. */
  read(to: Body, wrist: Partial<Record<Side, Quaternion>>, full: Record<Side, boolean>): Body {
    const { bones, rest } = this.rig;
    const { world: w, leg } = this;
    const body = bones['body'];
    to.p.copy(body.position).divideScalar(leg);
    to.p.y = (body.position.y - rest['bodyPos'][1]) / leg;
    const hip = w[B.hips].copy(body.quaternion);
    const top = w[B.top].copy(hip).multiply(bones['torso'].quaternion);
    const head = w[B.head].copy(top).multiply(bones['head'].quaternion);
    // One bend of the back is shared between all of it.
    w[B.spine].copy(hip).slerp(top, 0.34);
    w[B.chest].copy(hip).slerp(top, 0.7);
    w[B.neck].copy(top).slerp(head, 0.45);
    for (const s of SIDES) {
      const k = s === 'L' ? 1 : -1;
      const arm = bones['arm' + s].quaternion;
      const way = V().set(0, -1, 0).applyQuaternion(arm);
      // The shoulder goes up with an arm that is raised, and forth or back with one that is thrown.
      a.setFromAxisAngle(Y, -k * Math.max(-0.7, Math.min(1, way.z)) * 0.34);
      a.multiply(b.setFromAxisAngle(Z, k * Math.max(0, way.y + 0.15) * 0.42));
      w[B[`collar${s}`]].copy(top).multiply(a);
      a.copy(top).multiply(arm);
      w[B[`arm${s}`]].copy(a).multiply(DROP[s]);
      a.multiply(bones['fore' + s].quaternion);
      w[B[`fore${s}`]].copy(a).multiply(DROP[s]);
      const hand = bones['hand' + s].quaternion;
      b.copy(wrist[s] ?? c.copy(hand).multiply(PALM));
      if (!wrist[s] && !full[s]) b.slerp(d.identity(), 0.7);
      w[B[`hand${s}`]].copy(a).multiply(b).multiply(DROP[s]);
      // What is held may lie across the fist.
      to.q[HELD[s]].copy(b).invert().multiply(hand).multiply(PALM);
      const up = w[B[`thigh${s}`]].copy(hip).multiply(bones['thigh' + s].quaternion);
      const low = w[B[`shin${s}`]].copy(up).multiply(bones['shin' + s].quaternion);
      const foot = w[B[`foot${s}`]].copy(low).multiply(bones['foot' + s].quaternion);
      w[B[`toes${s}`]].copy(foot);
    }
    UP.forEach((up, i) => {
      if (up < 0) to.q[i].copy(w[i]);
      else to.q[i].copy(w[up]).invert().multiply(w[i]);
    });
    return to;
  }
  put({ q, p }: Body) {
    const { world: w, rig, leg } = this;
    const { bones, rest } = rig;
    UP.forEach((up, i) => {
      if (up < 0) w[i].copy(q[i]);
      else w[i].copy(w[up]).multiply(q[i]);
    });
    this.fine.toesL.copy(q[B.toesL]);
    this.fine.toesR.copy(q[B.toesR]);
    const set = (name: string, up: Quaternion, own: Quaternion) => {
      const o = bones[name];
      this.keep(o);
      o.quaternion.copy(up).invert().multiply(own);
    };
    const body = bones['body'];
    this.keep(body);
    body.quaternion.copy(w[B.hips]);
    body.position.set(p.x * leg, rest['bodyPos'][1] + p.y * leg, p.z * leg);
    set('torso', w[B.hips], w[B.top]);
    set('head', w[B.top], w[B.head]);
    for (const s of SIDES) {
      const [arm, low, seen] = [Q(), Q(), Q()];
      arm.copy(w[B[`arm${s}`]]).multiply(LIFT[s]);
      low.copy(w[B[`fore${s}`]]).multiply(LIFT[s]);
      seen.copy(w[B[`hand${s}`]]).multiply(LIFT[s]);
      set('arm' + s, w[B.top], arm);
      set('fore' + s, arm, low);
      this.wrist[s].copy(low).invert().multiply(seen);
      set('hand' + s, low, seen.multiply(q[HELD[s]]).multiply(TURNED));
      this.hold(s, q[HELD[s]]);
      set('thigh' + s, w[B.hips], w[B[`thigh${s}`]]);
      set('shin' + s, w[B[`thigh${s}`]], w[B[`shin${s}`]]);
      set('foot' + s, w[B[`shin${s}`]], w[B[`foot${s}`]]);
    }
  }
  /** What is held stays in the middle of the fist that is seen, however it lies in it. */
  private hold(s: Side, lies: Quaternion) {
    const { bones } = this.rig;
    const [hand, held] = [bones['hand' + s], bones['arms' + s]];
    if (held?.parent !== hand) return;
    const own: Vector3 = (held.userData['grip'] ??= held.position.clone());
    if (own.z < GRIP / 2) return;
    this.keep(held);
    a.copy(lies).multiply(TURNED).invert();
    held.position.copy(palmOf(held)).applyQuaternion(a);
    held.position.y += riseOf(held);
    for (const o of hand.children)
      if (o.userData['held']) {
        this.keep(o as Group);
        o.position.copy(held.position);
      }
  }
  /** The left hand closes around the hilt that the right one holds. */
  clasp(k: number, down = 0.115) {
    const { bones } = this.rig;
    const [rh, held] = [bones['handR'], bones['armsR']];
    if (k < 0.01 || held?.parent !== rh) return this.forget('L');
    const { at, q } = this.place('R');
    const blade = V().set(0, 1, 0).applyQuaternion(q);
    at.addScaledVector(blade, -down - riseOf(held));
    const way = at.clone().sub(bones['armL'].position).add(V().set(-0.1, 0.12, 0.1)); // prettier-ignore
    way.addScaledVector(blade, -way.dot(blade)).normalize();
    // The fingers cross the hilt, coming from where the arm does.
    const grip = Q().setFromRotationMatrix(m.makeBasis(V().crossVectors(blade, way), blade, way));
    const seen = grip.clone().multiply(PALM);
    at.sub(palmOf(bones['armsL']).clone().applyQuaternion(seen));
    // The elbow falls down and out.
    this.reach('L', at, grip, V().set(0.55, -1, -0.25), k);
  }
  /** Where what a hand holds is, and how it lies, seen from the chest. */
  private place(s: Side) {
    const { bones } = this.rig;
    const [arm, low, hand, held] = ['arm', 'fore', 'hand', 'arms'].map((n) => bones[n + s]);
    const q = arm.quaternion.clone();
    const at = low.position.clone().applyQuaternion(q).add(arm.position);
    at.add(hand.position.clone().applyQuaternion(q.multiply(low.quaternion)));
    at.add(held.position.clone().applyQuaternion(q.multiply(hand.quaternion)));
    return { at, q };
  }
  private readonly bent: Partial<Record<Side, { elbow: Vector3; twist: number }>> = {};
  private forget(s: Side) {
    delete this.bent[s];
  }
  /** Takes a wrist to a place of the chest, with the hand as `grip` says. */
  private reach(s: Side, at: Vector3, grip: Quaternion, elbow: Vector3, k: number) {
    const { bones } = this.rig;
    const [arm, low, hand] = ['arm', 'fore', 'hand'].map((n) => bones[n + s]);
    const [l1, l2] = [low.position.length(), hand.position.length()];
    const from = arm.position;
    const n = at.clone().sub(from);
    const far = Math.max((l1 + l2) * 0.3, Math.min((l1 + l2) * 0.985, n.length()));
    n.normalize();
    // It never jumps to the other side.
    const old = this.bent[s];
    if (old) elbow.normalize().multiplyScalar(1.15).add(old.elbow);
    elbow.addScaledVector(n, -elbow.dot(n)).normalize();
    const along = (l1 * l1 - l2 * l2 + far * far) / (2 * far);
    const e = n.clone().multiplyScalar(along);
    e.addScaledVector(elbow, Math.sqrt(Math.max(0, l1 * l1 - along * along)));
    const wrist = n.clone().multiplyScalar(far);
    // Both bones bend around the same side.
    const [down1, down2] = [e.clone().normalize(), wrist.sub(e).normalize()];
    const side = V().crossVectors(down2, down1).normalize();
    const bone = (to: Vector3) => {
      const y = to.clone().negate();
      return Q().setFromRotationMatrix(m.makeBasis(side, y, V().crossVectors(side, y)));
    };
    const [up, fore] = [bone(down1), bone(down2)];
    // Half of what the hand turns is turned by the forearm.
    const seen = grip.clone().multiply(PALM);
    const left = fore.clone().invert().multiply(seen);
    const last = old?.twist ?? 0;
    let twist = 2 * Math.atan2(left.y, left.w);
    // It goes on turning the way it was, instead of leaping to the other end.
    twist -= Math.round((twist - last) / (Math.PI * 2)) * Math.PI * 2;
    if (Math.abs(twist) > 3.6) twist -= Math.sign(twist) * Math.PI * 2;
    twist = last + Math.max(-0.3, Math.min(0.3, twist - last));
    this.bent[s] = { elbow: elbow.clone(), twist };
    fore.multiply(a.setFromAxisAngle(Y, Math.max(-1.5, Math.min(1.5, twist * 0.6))));
    arm.quaternion.slerp(up, k);
    low.quaternion.slerp(up.clone().invert().multiply(fore), k);
    hand.quaternion.slerp(fore.clone().invert().multiply(grip), k);
    this.wrist[s].slerp(fore.clone().invert().multiply(seen), k);
  }
  /** Leans the back to look up or down, all of it at once. */
  tilt(up: number) {
    const { bones } = this.rig;
    const hip = bones['body'].quaternion;
    const own = (k: number) => a.setFromAxisAngle(X, -up * k);
    const { world: w } = this;
    for (const [n, k] of [
      ['spine', 0.34],
      ['chest', 0.7],
      ['neck', 1],
      ['collarL', 1],
      ['collarR', 1],
    ] as const)
      // prettier-ignore
      w[B[n]].premultiply(own(k));
    b.copy(hip).invert().multiply(own(1)).multiply(hip);
    bones['torso'].quaternion.premultiply(b);
  }
  /**
   * A bow in both hands: the left one points it along the arrow, and the right one takes the string
   * from where it rests to the cheek. With `to`, seen from the feet, it is
   * aimed that way. Says where the string is held, as the bow sees it.
   */
  shoot(k: number, pull: number, hook: Vector3, rest: Vector3, to?: Vector3): Vector3 | null {
    const { bones } = this.rig;
    const [bow, other, head] = [bones['armsL'], bones['armsR'], bones['head']];
    if (k < 0.01 || bow?.parent !== bones['handL'] || !other) {
      this.forget('L');
      this.forget('R');
      return null;
    }
    const { at, q } = this.place('L');
    const cheek = V().copy(CHEEK).applyQuaternion(head.quaternion).add(head.position);
    const y = V().set(0, 1, 0).applyQuaternion(q);
    const ahead = at.clone().addScaledVector(y, rest.y).sub(cheek).normalize();
    if (to) {
      // Aimed by hand: along that line exactly, with the arm all but straight.
      const chest = bones['torso'].quaternion.clone();
      chest.premultiply(b.copy(bones['body'].quaternion)).invert();
      ahead.copy(to).applyQuaternion(chest);
      y.set(0, 1, 0).applyQuaternion(chest);
      const arm = bones['foreL'].position.length() + bones['handL'].position.length();
      const from = cheek.clone().sub(bones['armL'].position);
      const c = from.dot(ahead);
      const far = Math.sqrt(Math.max(0, c * c - from.lengthSq() + (arm * 1.06) ** 2)) - c;
      at.copy(cheek).addScaledVector(ahead, far).addScaledVector(y, -rest.y);
    }
    y.addScaledVector(ahead, -y.dot(ahead)).normalize();
    // The bow leans over, as whoever knows holds it.
    y.applyAxisAngle(ahead, CANT);
    const line = Q().setFromRotationMatrix(m.makeBasis(V().crossVectors(y, ahead), y, ahead));
    const seen = line.clone().multiply(PALM);
    this.reach(
      'L',
      at.clone().sub(palmOf(bow).clone().applyQuaternion(seen)),
      line,
      V().set(0.7, -0.8, -0.2),
      k,
    );
    const nock = rest.clone().applyQuaternion(line).add(at).lerp(cheek, pull);
    const wrist = nock.clone().sub(hook.clone().applyQuaternion(seen));
    this.reach(
      'R',
      wrist,
      line,
      ahead
        .clone()
        .negate()
        .add(V().set(0, 0.12, 0)),
      k,
    );
    return nock.sub(at).applyQuaternion(line.invert());
  }
}
const CANT = 0.24;
/** Where the hand that draws stops: the corner of the mouth, from the joint of the neck. */
const CHEEK = new Vector3(-0.062, 0.014, 0.088);
