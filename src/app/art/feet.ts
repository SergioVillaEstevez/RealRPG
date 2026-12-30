import { Euler, Group, Matrix4, Quaternion, Vector3 } from 'three';
import type { Rig } from './kit';

/**
 * Feet that hold the ground. Whatever the pose says, a foot that carries weight stays where it was
 * put; when the body gets too far from it, it is lifted and takes a real step to its new place.
 */

/** From the ankle to the ball of the foot. */
const BALL = 0.115;
const SIDES = ['L', 'R'] as const;
type Side = (typeof SIDES)[number];
interface Foot {
  /** Where it stands in the world, and where its toes point. */
  x: number;
  z: number;
  yaw: number;
  /** Where the step it is taking began. */
  fx: number;
  fz: number;
  fy: number;
  fyaw: number;
  /** Part of that step already done: one when it is on the ground. */
  t: number;
  time: number;
  lift: number;
  /** How much the pose lets it hold the ground. */
  k: number;
}
export interface Ask {
  /** The feet hold the ground; otherwise they follow the pose. */
  hold: boolean;
  /** In the middle of a blow steps are short and quick. */
  quick: boolean;
  /** What the pose sinks into the ground comes out of it. */
  solid?: boolean;
  /** Height of the ground under a point of the world. */
  floor?: (x: number, z: number) => number;
}

const short = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const smooth = (u: number) => u * u * (3 - 2 * u);
const [v, d, hip, knee] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
const [bodyQ, thighQ, footQ, q] = [
  new Quaternion(),
  new Quaternion(),
  new Quaternion(),
  new Quaternion(),
];
const back = new Matrix4();
const e = new Euler();

export class Feet {
  private readonly feet: Partial<Record<Side, Foot>> = {};
  /** The pose before the ground had a say in it. */
  private readonly kept: [Group, Euler][] = [];
  private readonly on: boolean;
  private low = 0;
  private spin = 0;
  private dip = 0;
  private px = 0;
  private pz = 0;
  private rush = 0;

  constructor(private readonly rig: Rig) {
    this.on = !!rig.bones['footL'] && !!rig.bones['shinL'];
  }
  /** Gives the legs back to the pose, for the springs to go on from there. */
  undo() {
    for (const [b, r] of this.kept) b.rotation.copy(r);
    this.kept.length = 0;
    if (this.low) this.rig.bones['body'].position.y += this.low;
    this.low = 0;
  }
  /** Forgets the ground: it was a jump, or somewhere else. */
  lose() {
    delete this.feet.L;
    delete this.feet.R;
  }
  plant(dt: number, { hold, quick, floor, solid }: Ask) {
    const { bones, rest } = this.rig;
    if (!this.on) return;
    dt = Math.max(dt, 1e-4);
    const root = this.rig.root;
    root.updateWorldMatrix(true, false);
    const m = root.matrixWorld;
    const size = v.setFromMatrixScale(m).x;
    const face = Math.atan2(m.elements[8], m.elements[10]);
    const base = m.elements[13];
    const body = bones['body'];
    // Lying down, or turning like a top, there is no ground to hold.
    const turning = Math.abs(short(body.rotation.y - this.spin)) / dt;
    this.spin = body.rotation.y;
    // Thrown into a blow, the legs fly with the body and look for the ground where it ends.
    const gone = Math.hypot(m.elements[12] - this.px, m.elements[14] - this.pz) / dt;
    [this.px, this.pz] = [m.elements[12], m.elements[14]];
    this.rush = quick && gone < 60 ? gone / size : 0;
    if (this.rush > 3.6) hold = false;
    if (Math.abs(body.rotation.x) > 0.8 || turning > 9) hold = false;
    if (!hold && !floor && !solid && !this.feet.L) return;

    const sole =
      rest['bodyPos'][1] +
      bones['thighL'].position.y +
      bones['shinL'].position.y +
      bones['footL'].position.y;
    bodyQ.copy(body.quaternion);
    const goals: { s: Side; at: Vector3; yaw: number; pitch: number; k: number; up: number }[] = [];
    for (const s of SIDES) {
      const [thigh, shin, foot] = [bones['thigh' + s], bones['shin' + s], bones['foot' + s]];
      thighQ.copy(bodyQ).multiply(thigh.quaternion);
      footQ.copy(thighQ).multiply(shin.quaternion);
      const at = foot.position
        .clone()
        .applyQuaternion(footQ)
        .add(knee.copy(shin.position).applyQuaternion(thighQ))
        .add(hip.copy(thigh.position).applyQuaternion(bodyQ))
        .add(body.position);
      footQ.multiply(foot.quaternion);
      d.set(0, 0, 1).applyQuaternion(footQ);
      const pitch = Math.asin(Math.max(-1, Math.min(1, -d.y)));
      const yaw = face + (Math.abs(d.y) > 0.9 ? 0 : Math.atan2(d.x, d.z));
      // What the ankle is above the ground beyond what its own tilt lifts it.
      const flat = sole * Math.cos(pitch) + BALL * Math.max(0, Math.sin(pitch));
      const up = Math.max(0, at.y - flat);
      // Never through the floor.
      if (solid) at.y = Math.max(at.y, flat);
      const seen = at.clone().applyMatrix4(m);
      goals.push({ s, at: seen, yaw, pitch, up, k: this.hold(s, seen, yaw, up, hold, dt) });
    }
    for (const g of goals) if (hold) this.tread(g, goals, size, quick, dt);

    // Where each foot goes at last, and how much the hip has to give so that they reach.
    back.copy(m).invert();
    let give = 0;
    const full = -(bones['shinL'].position.y + bones['footL'].position.y);
    for (const g of goals) {
      const f = this.feet[g.s];
      if (f && f.k > 0) {
        const u = smooth(Math.min(1, f.t));
        const x = f.t >= 1 ? f.x : f.fx + (f.x - f.fx) * u;
        const z = f.t >= 1 ? f.z : f.fz + (f.z - f.fz) * u;
        const air = f.t >= 1 ? 0 : f.fy * (1 - u) + f.lift * Math.sin(Math.PI * u);
        g.at.x += (x - g.at.x) * f.k;
        g.at.z += (z - g.at.z) * f.k;
        g.at.y += (air - g.up * size) * f.k;
        const yaw = f.t >= 1 ? f.yaw : f.fyaw + short(f.yaw - f.fyaw) * u;
        g.yaw += short(yaw - g.yaw) * f.k;
        // The heel leaves first and lands first.
        if (f.t < 1) g.pitch += 0.5 * Math.sin(Math.PI * smooth(Math.min(1, f.t * 1.4))) * f.k;
      }
      if (floor) {
        const h = Math.max(-0.45, Math.min(0.45, floor(g.at.x, g.at.z) - base));
        g.at.y += h;
        const ahead = floor(g.at.x + Math.sin(g.yaw) * 0.2, g.at.z + Math.cos(g.yaw) * 0.2);
        const slope = Math.atan2(ahead - base - h, 0.2);
        g.pitch -= Math.max(-0.5, Math.min(0.5, slope)) * Math.max(0, 1 - g.up * 5);
      }
      g.at.applyMatrix4(back);
      hip
        .copy(bones['thigh' + g.s].position)
        .applyQuaternion(bodyQ)
        .add(body.position);
      const flat = Math.hypot(g.at.x - hip.x, g.at.z - hip.z);
      const most = Math.sqrt(Math.max(0.05, (full * 0.965) ** 2 - flat * flat));
      if (g.up < 0.06) give = Math.max(give, hip.y - g.at.y - most);
    }
    this.dip += (Math.min(0.3, give) - this.dip) * Math.min(1, dt * 18);
    this.low = this.dip > 0.002 ? this.dip : 0;
    body.position.y -= this.low;
    for (const g of goals) this.reach(g.s, g.at, g.yaw - face, g.pitch);
  }
  /** How much a foot belongs to the ground now. */
  private hold(s: Side, at: Vector3, yaw: number, up: number, hold: boolean, dt: number): number {
    let f = this.feet[s];
    if (!f) {
      if (!hold) return 0;
      f = this.feet[s] = {
        ...{ x: at.x, z: at.z, yaw, fx: at.x, fz: at.z, fy: up, fyaw: yaw },
        ...{ t: up > 0.03 ? 0 : 1, time: 0.14, lift: 0, k: 1 },
      };
    }
    // A knee drawn on purpose, or a kick: that leg is the pose's.
    const own = hold && up < 0.13 ? 1 : 0;
    f.k +=
      Math.sign(own - f.k) *
      Math.min(Math.abs(own - f.k), dt * (own ? 14 : this.rush > 3.6 ? 40 : 11));
    if (!f.k && !hold) delete this.feet[s];
    // Coming back to the ground it does so where the pose wants it.
    if (f.k < 0.15 && own) [f.x, f.z, f.yaw, f.t] = [at.x, at.z, yaw, 1];
    return f.k;
  }
  /** Takes a step when the foot is no longer where the body needs it. */
  private tread(
    g: { s: Side; at: Vector3; yaw: number },
    all: { s: Side }[],
    size: number,
    quick: boolean,
    dt: number,
  ) {
    const f = this.feet[g.s];
    if (!f) return;
    const far = Math.hypot(g.at.x - f.x, g.at.z - f.z) / size;
    if (far > 1.6) {
      [f.x, f.z, f.yaw, f.t] = [g.at.x, g.at.z, g.yaw, 1];
      return;
    }
    if (f.t < 1) {
      f.t += dt / f.time;
      // The place is chosen on the way, while the body still moves.
      if (f.t < 0.85) [f.x, f.z, f.yaw] = [g.at.x, g.at.z, g.yaw];
      return;
    }
    const other = this.feet[all.find((o) => o.s !== g.s)!.s];
    const busy = !!other && other.t < 0.6;
    const twist = Math.abs(short(g.yaw - f.yaw));
    if (far < (quick ? 0.12 : 0.085) && twist < (quick ? 0.8 : 0.5)) return;
    if (busy && far < 0.5) return;
    Object.assign(f, { fx: f.x, fz: f.z, fy: 0, fyaw: f.yaw, t: 0 });
    f.time = quick ? 0.1 + Math.min(0.06, far * 0.08) : 0.2 + Math.min(0.08, far * 0.2);
    f.lift = (quick ? 0.03 : 0.04) + Math.min(0.09, far * 0.16);
  }
  /** Bends hip and knee until the ankle is there, with the knee looking where it did. */
  private reach(s: Side, at: Vector3, yaw: number, pitch: number) {
    const { bones } = this.rig;
    const [body, thigh, shin, foot] = ['body', 'thigh' + s, 'shin' + s, 'foot' + s].map(
      (n) => bones[n],
    );
    for (const b of [thigh, shin, foot]) this.kept.push([b, b.rotation.clone()]);
    const [a, c] = [shin.position.length(), foot.position.length()];
    hip.copy(thigh.position).applyQuaternion(bodyQ).add(body.position);
    d.copy(at).sub(hip);
    // It never gets to be quite straight, or the knee would snap.
    const over = d.length() / (a + c) - 0.94;
    const soft = 0.94 + 0.055 * (1 - Math.exp(-over / 0.055));
    const far = Math.max(0.25, over > 0 ? (a + c) * soft : d.length());
    const bend = Math.PI - Math.acos((a * a + c * c - far * far) / (2 * a * c));
    shin.rotation.set(bend, 0, 0);
    thighQ.copy(bodyQ).multiply(thigh.quaternion);
    v.copy(foot.position).applyQuaternion(shin.quaternion).add(shin.position);
    v.applyQuaternion(thighQ).normalize();
    thighQ.premultiply(q.setFromUnitVectors(v, d.normalize()));
    thigh.quaternion.copy(q.copy(bodyQ).invert()).multiply(thighQ);
    footQ.setFromEuler(e.set(pitch, yaw, 0, 'YXZ'));
    foot.quaternion.copy(q.copy(thighQ).multiply(shin.quaternion).invert()).multiply(footQ);
  }
}
