import { Clip, Pose } from './actor';
import { V3 } from './kit';

/* ---------- short hands to write poses ---------- */
export type N3 = number | [number, number?, number?];
const v3 = (n: N3): V3 => (typeof n === 'number' ? [n, 0, 0] : [n[0], n[1] ?? 0, n[2] ?? 0]);
/** Torso, head, arm, forearm and hand of each side; `at` moves the body and `body` turns it. */
export interface Brief {
  t?: N3;
  h?: N3;
  ar?: N3;
  fr?: N3;
  hr?: N3;
  al?: N3;
  fl?: N3;
  hl?: N3;
  at?: N3;
  body?: N3;
  /** How far the string of the bow is drawn, from 0 to 1. */
  pull?: number;
}
const BONES: Record<keyof Brief, string> = {
  t: 'torso',
  h: 'head',
  ar: 'armR',
  fr: 'foreR',
  hr: 'handR',
  al: 'armL',
  fl: 'foreL',
  hl: 'handL',
  at: 'at',
  body: 'body',
  pull: 'string',
};
export const pose = (b: Brief, legs: Pose = {}): Pose => ({
  ...legs,
  ...Object.fromEntries(Object.entries(b).map(([k, v]) => [BONES[k as keyof Brief], v3(v)])),
});
export const legs = (tl: N3, sl: number, tr: N3, sr: number): Pose => ({
  thighL: v3(tl),
  shinL: [sl, 0, 0],
  thighR: v3(tr),
  shinR: [sr, 0, 0],
});
/** The same with the other hand. */
export const flip = (p: Pose): Pose =>
  Object.fromEntries(
    Object.entries(p).map(([k, [x, y, z]]) => {
      if (k === 'at') return [k, [-x, y, z]];
      const o = k.endsWith('L') ? k.slice(0, -1) + 'R' : k.endsWith('R') ? k.slice(0, -1) + 'L' : k;
      return [o, [x, -y, -z]];
    }),
  );
export const flipped = (c: Clip): Clip => ({ keys: c.keys.map(([d, p, s]) => [d, flip(p), s]) });

export const BACK = legs([-0.35, 0.1, 0.12], 0.35, [0.25, -0.15, -0.16], 0.6);
export const LUNGE = legs([-1.0, 0, 0.1], 0.95, [0.72, 0, -0.1], 0.22);
export const STEP = flip(LUNGE);
export const LOW = legs([-1.15, 0.1, 0.2], 1.4, [0.35, -0.2, -0.22], 1.05);
export const WIDE = legs([-0.45, 0.25, 0.32], 0.6, [-0.1, -0.3, -0.34], 0.55);
export const TUCK = legs([-1.5, 0, 0.12], 1.9, [-0.7, 0, -0.12], 1.7);
export const PLANT = legs([-0.9, 0.1, 0.2], 1.05, [-0.45, -0.1, -0.22], 1.1);
