import { FIELD } from './life';
import type { At, House } from './realm';

/**
 * The farm of the hero: a piece of land outside the capital, with its house, its barn, its field
 * and its beasts. Always in the same place. Nothing here draws.
 */
export const FARM = { x: 130, z: 62, r: 25, face: -2.02 };

/** A point of the farm: to its right, and to the front, where the gate is. */
export function onFarm(a: number, b: number): At {
  const [c, s] = [Math.cos(FARM.face), Math.sin(FARM.face)];
  return { x: FARM.x + a * c + b * s, z: FARM.z - a * s + b * c };
}
const yard = (
  kind: House['kind'],
  [w, d]: [number, number],
  a: number,
  b: number,
  turn = 0,
): House => ({
  kind,
  ...onFarm(a, b),
  w,
  d,
  face: FARM.face + turn,
});
/** What stands on it, as the houses of a town do. */
export const FARMHOUSE = yard('casona', [2.7, 2.3], -11, -11.5, 0.25);
export const BARN = yard('almacen', [3.4, 2.7], 11, -12.5, -0.3);
export const FARM_HOUSES: House[] = [
  FARMHOUSE,
  BARN,
  yard('molino', [2.4, 2.4], -17, 2, 0.9),
  yard('pozo', [0.8, 0.8], -7.6, 2.5),
  yard('puesto', [1.15, 0.7], 5.2, 16.5),
  yard('arbol', [0.75, 0.75], -11.5, 11.5),
  yard('arbol', [0.75, 0.75], 1.5, -17.5),
];
/** Where one stands to sell, to sleep and to see to the beasts. */
export const STALL = onFarm(5.2, 18.2);
export const BED: At = {
  x: FARMHOUSE.x + Math.sin(FARMHOUSE.face) * 3.4,
  z: FARMHOUSE.z + Math.cos(FARMHOUSE.face) * 3.4,
};
/** The pen: its middle, and how far it goes. */
export const PEN = { ...onFarm(14, 3.5), r: 5.6 };
export const PEN_GATE = onFarm(14, 9.2);

/** Metres between two plots. */
export const FURROW = 1.95;
export const plotAt = (i: number): At => {
  const [c, r] = [i % FIELD.across, Math.floor(i / FIELD.across)];
  return onFarm((c - (FIELD.across - 1) / 2) * FURROW + 0.4, (r - (FIELD.deep - 1) / 2) * FURROW);
};
/** The plot under one's feet, or a step ahead. */
export function plotNear(at: At, face: number, open: number): number {
  const p = { x: at.x + Math.sin(face) * 0.7, z: at.z + Math.cos(face) * 0.7 };
  let [best, near] = [-1, FURROW * 0.72];
  for (let i = 0; i < open; i++) {
    const q = plotAt(i);
    const d = Math.hypot(q.x - p.x, q.z - p.z);
    if (d < near) [best, near] = [i, d];
  }
  return best;
}

/** Posts of the fences: around the land, open at the front and behind the barn, and the pen. */
export const POSTS: (At & { a: number })[] = [
  ...Array.from({ length: 78 }, (_, i) => (i / 78) * Math.PI * 2)
    .filter((b) => Math.abs(Math.atan2(Math.sin(b), Math.cos(b))) > 0.13)
    .map((b) => ({ ...onFarm(Math.sin(b) * FARM.r, Math.cos(b) * FARM.r), a: FARM.face + b })),
];
export const PEN_POSTS: (At & { a: number })[] = Array.from(
  { length: 20 },
  (_, i) => (i / 20) * Math.PI * 2,
).map((b) => ({
  x: PEN.x + Math.sin(FARM.face + b) * PEN.r,
  z: PEN.z + Math.cos(FARM.face + b) * PEN.r,
  a: FARM.face + b,
}));
/** Round things one bumps into. */
export const FARM_BLOCKS: (At & { r: number })[] = [
  ...POSTS.map((p) => ({ x: p.x, z: p.z, r: 1.02 })),
  ...PEN_POSTS.map((p) => ({ x: p.x, z: p.z, r: 0.88 })),
];
/** Whether a point is on the farm, or this close to it. */
export const onLand = (x: number, z: number, more = 0) =>
  Math.hypot(x - FARM.x, z - FARM.z) < FARM.r + more;
