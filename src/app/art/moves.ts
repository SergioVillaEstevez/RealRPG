import { Quaternion, Vector3 } from 'three';

/**
 * Moves made by animators, joint by joint, for a body with a real spine, collarbones and toes. They
 * come from two free libraries (see public/modelos/LICENCIAS.txt) through tools/bake-moves.mjs.
 */

export const BONES = [
  'hips',
  'spine',
  'chest',
  'top',
  'neck',
  'head',
  'collarL',
  'armL',
  'foreL',
  'handL',
  'collarR',
  'armR',
  'foreR',
  'handR',
  'thighL',
  'shinL',
  'footL',
  'toesL',
  'thighR',
  'shinR',
  'footR',
  'toesR',
] as const;
export type BoneName = (typeof BONES)[number];
/** Which one each hangs from. */
export const UP = [-1, 0, 1, 2, 3, 4, 3, 6, 7, 8, 3, 10, 11, 12, 0, 14, 15, 16, 0, 18, 19, 20];
export const B = Object.fromEntries(BONES.map((n, i) => [n, i])) as Record<BoneName, number>;

/** Besides, how what is held lies in each fist. */
export const HELD = { L: BONES.length, R: BONES.length + 1 };
/** A pose: each turn from the bone above, being none with arms open, and where the hip is, for a
 * leg of one. */
export interface Body {
  q: Quaternion[];
  p: Vector3;
}
const other = new Quaternion();
export const blank = (): Body => ({
  q: Array.from({ length: BONES.length + 2 }, () => new Quaternion()),
  p: new Vector3(),
});
export function copy(to: Body, from: Body): Body {
  to.q.forEach((q, i) => q.copy(from.q[i]));
  to.p.copy(from.p);
  return to;
}
/** Goes from one pose towards another. */
export function mingle(to: Body, from: Body, k: number, only?: (bone: number) => number): Body {
  to.q.forEach((q, i) => q.slerp(from.q[i], only ? k * only(i) : k));
  to.p.lerp(from.p, only ? k * only(0) : k);
  return to;
}

/** Which one is on the other side. */
const TWIN = BONES.map(
  (n) => B[(/[LR]$/.test(n) ? n.slice(0, -1) + (n.endsWith('L') ? 'R' : 'L') : n) as BoneName],
);
/** The same pose as seen in a mirror. */
export function mirror(b: Body): Body {
  b.p.x *= -1;
  TWIN.forEach((j, i) => {
    if (j > i) {
      other.copy(b.q[i]);
      b.q[i].copy(b.q[j]);
      b.q[j].copy(other);
    }
  });
  for (const q of b.q) q.set(q.x, -q.y, -q.z, q.w);
  return b;
}

interface Library {
  fps: number;
  clips: Record<string, [number, number]>;
  data: Int16Array;
}
const WIDE = 3 + BONES.length * 4;
let library: Library | null = null;

export function open(raw: ArrayBuffer): Library {
  const n = new DataView(raw).getUint32(0, true);
  const { fps, clips } = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, n)));
  return (library = { fps, clips, data: new Int16Array(raw, 4 + n) });
}
let asked: Promise<boolean> | null = null;
/** Brings them all, once. Without them the body moves as it did before. */
export function bringMoves(): Promise<boolean> {
  return (asked ??= fetch('modelos/movimientos.bin')
    .then(async (r) => {
      if (!r.ok) throw new Error('movimientos: ' + r.status);
      open(await r.arrayBuffer());
      return true;
    })
    .catch(() => {
      asked = null;
      return false;
    }));
}
export const movesHere = () => !!library;
export const knows = (name: string) => !!library?.clips[name];
export const namesOf = () => Object.keys(library?.clips ?? {});
/** Seconds that one lasts. */
export const long = (name: string) => (library!.clips[name][1] - 1) / library!.fps;

/** The pose of a move at a time; one that goes round never ends. */
export function sample(to: Body, name: string, t: number, round = false): Body {
  const { fps, clips, data } = library!;
  const [at, n] = clips[name];
  const last = n - 1;
  let x = t * fps;
  x = round ? ((x % last) + last) % last : Math.max(0, Math.min(last, x));
  const i = Math.min(last - 1, Math.floor(x));
  const u = x - i;
  const [a, b] = [(at + i) * WIDE, (at + i + 1) * WIDE];
  to.p.set(
    (data[a] + (data[b] - data[a]) * u) / 8000,
    (data[a + 1] + (data[b + 1] - data[a + 1]) * u) / 8000,
    (data[a + 2] + (data[b + 2] - data[a + 2]) * u) / 8000,
  );
  to.q.forEach((q, k) => {
    if (k >= BONES.length) return q.identity();
    const [c, d] = [a + 3 + k * 4, b + 3 + k * 4];
    q.set(data[c], data[c + 1], data[c + 2], data[c + 3]).normalize();
    q.slerp(other.set(data[d], data[d + 1], data[d + 2], data[d + 3]).normalize(), u);
    return q;
  });
  return to;
}
