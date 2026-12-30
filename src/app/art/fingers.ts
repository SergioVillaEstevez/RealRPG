import { Bone, Quaternion, Vector3 } from 'three';

/** Resting, closed around something, bare fist, hooked on a string, or letting it go. */
export type Hand = 'suelta' | 'agarra' | 'puno' | 'gancho' | 'abre';
type Side = 'L' | 'R';
const SIDES = [
  ['L', 'left', 1],
  ['R', 'right', -1],
] as const;
const FINGERS = ['Index', 'Middle', 'Ring', 'Little'] as const;
const PARTS = ['Proximal', 'Intermediate', 'Distal'] as const;
/** Half the thickness of a finger, and from its bones to the skin of the palm. */
const [FLESH, SKIN] = [0.0075, 0.012];
/** What hilts and staffs measure from their middle. */
export const HILT = 0.0165;
const Z = new Vector3(0, 0, 1);
const REST = [0.36, 0.62, 0.4];
const FIST = [1.3, 1.6, 0.95];
/** The three that draw, and the one that stays out of it. */
const HOOK = [0.62, 1.3, 0.62];
const OPEN = [0.12, 0.34, 0.26];

/** How much each joint bends so that a finger lies on something round, seen from its side. */
export function wrapped(at: [number, number], long: number[], c: [number, number], r: number) {
  let [x, y] = at;
  let was = 0;
  return long.map((l) => {
    const [dx, dy] = [c[0] - x, c[1] - y];
    const d = Math.hypot(dx, dy);
    // Along the tangent that goes over it, never back.
    let to = Math.atan2(dy, dx);
    if (to > 0) to -= Math.PI * 2;
    to += Math.asin(Math.min(1, r / Math.max(d, 1e-4)));
    const turn = Math.max(0, Math.min(1.75, was - to));
    was -= turn;
    x += Math.cos(was) * l;
    y += Math.sin(was) * l;
    return turn;
  });
}

/** Hands that know the shape of what they hold. All in the measures of the game. */
export class Fingers {
  /** From the wrist to the middle of what is held, and to the string between the fingers, as the
   * hand hangs. */
  readonly palm = {} as Record<Side, Vector3>;
  readonly hook = {} as Record<Side, Vector3>;
  private readonly goal = new Map<Bone, Quaternion>();
  private readonly mode: Partial<Record<Side, string>> = {};
  private left = 0;

  constructor(
    private readonly bones: Record<string, Bone>,
    private readonly rest: Record<string, Vector3>,
    private readonly size: number,
  ) {
    for (const [s, n, side] of SIDES) {
      const [knuckle, , low] = this.of(n, 'Middle', side);
      const mid = (this.of(n, 'Index', side)[0].z + this.of(n, 'Little', side)[0].z) / 2;
      this.palm[s] = this.hung(side, knuckle.x - 0.004, -SKIN - HILT, mid);
      // In the crook of the middle finger.
      const second = this.of(n, 'Middle', side)[1];
      let [x, y] = [knuckle.x, knuckle.y];
      x += Math.cos(HOOK[0]) * (second.x - knuckle.x);
      y -= Math.sin(HOOK[0]) * (second.x - knuckle.x);
      const a = HOOK[0] + HOOK[1];
      const half = (low.x - second.x) * 0.55;
      x += Math.cos(a) * half - Math.sin(a) * 0.01;
      y -= Math.sin(a) * half + Math.cos(a) * 0.01;
      this.hook[s] = this.hung(side, x, y, second.z);
    }
  }
  /** The joints of a finger seen from the wrist: along the hand, over its back, and to the thumb. */
  private of(n: string, finger: string, side: number) {
    const wrist = this.rest[n + 'Hand'];
    return PARTS.map((p) => {
      const at = this.rest[n + finger + p] ?? wrist;
      return at
        .clone()
        .sub(wrist)
        .multiply(new Vector3(side, 1, 1))
        .multiplyScalar(this.size);
    });
  }
  private hung(side: number, x: number, y: number, z: number) {
    return new Vector3(side * y, -x, z);
  }

  /** Takes a hand to a shape; `r` is how thick what it holds is. */
  take(s: Side, how: Hand, r = HILT) {
    const key = how + r;
    if (this.mode[s] === key) return;
    const first = this.mode[s] === undefined;
    this.mode[s] = key;
    this.left = 0.6;
    const [, n, side] = SIDES[s === 'L' ? 0 : 1];
    const [mid] = this.of(n, 'Middle', side);
    for (const [i, f] of FINGERS.entries()) {
      const at = this.of(n, f, side);
      const long = [at[1].x - at[0].x, at[2].x - at[1].x, (at[2].x - at[1].x) * 0.85];
      const bend =
        how === 'agarra'
          ? wrapped([at[0].x, at[0].y], long, [mid.x - 0.004, -SKIN - r], r + FLESH)
          : how === 'gancho'
            ? HOOK.map((a) => (i === 3 ? a * 1.25 : a))
            : { suelta: REST, abre: OPEN, puno: FIST }[how].map((a) =>
                how === 'puno' ? a : a * (1 + i * 0.13),
              );
      PARTS.forEach((p, j) => this.aim(n + f + p, side * -bend[j], first));
    }
    this.thumb(n, side, how, first);
  }
  private aim(name: string, turn: number, now: boolean) {
    const b = this.bones[name];
    if (b) this.put(b, new Quaternion().setFromAxisAngle(Z, turn), now);
  }
  private put(b: Bone, q: Quaternion, now: boolean) {
    this.goal.set(b, q);
    if (now) b.quaternion.copy(q);
  }
  /** It goes under what is held and lies over the other fingers. */
  private thumb(n: string, side: number, how: Hand, now: boolean) {
    const at = this.of(n, 'Thumb', side);
    const ways: [number, number, number][] =
      how === 'agarra'
        ? [[0.5, -0.72, 0.42], [0.86, -0.42, 0.1], [0.92, 0.1, -0.12]] // prettier-ignore
        : how === 'puno'
          ? [[0.52, -0.72, 0.4], [0.93, -0.2, -0.1], [0.75, 0.1, -0.6]] // prettier-ignore
          : how === 'gancho'
            ? [[0.8, -0.45, 0.38], [0.95, -0.25, 0.05], [0.95, -0.2, -0.05]] // prettier-ignore
            : [[0.72, -0.2, 0.62], [0.82, -0.18, 0.5], [0.88, -0.2, 0.4]]; // prettier-ignore
    const up = new Quaternion();
    PARTS.forEach((p, i) => {
      const b = this.bones[n + 'Thumb' + p];
      if (!b) return;
      const was = (i < 2 ? at[i + 1].clone().sub(at[i]) : at[2].clone().sub(at[1])).normalize();
      was.x *= side;
      const way = new Vector3(...ways[i]).normalize();
      way.x *= side;
      const own = new Quaternion().setFromUnitVectors(was, way);
      this.put(b, up.clone().invert().multiply(own), now);
      up.copy(own);
    });
  }
  /** Fingers take a moment to close. */
  update(dt: number, quick = 26) {
    if (this.left <= 0) return;
    this.left -= dt;
    const k = this.left <= 0 ? 1 : 1 - Math.exp(-dt * quick);
    for (const [b, q] of this.goal) b.quaternion.slerp(q, k);
  }
}
