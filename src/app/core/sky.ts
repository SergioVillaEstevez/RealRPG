import { Rank } from './models';
import { hash, Rng } from './rng';

/** Day, night and weather of the virtual world, the same for everybody. Nothing here draws. */
const DAY = 24 * 60_000;
/** Sleeping puts this world ahead of the clock on the wall. */
export const clock = { ahead: 0 };
export const skyNow = () => Date.now() + clock.ahead;
/** Part of each turn of the clock with the sun up. */
const SUN = 0.62;

/** Hour of the virtual day, 0..24. Daytime (6 to 20) lasts 15 minutes and the night 9. */
export function hourAt(now: number): number {
  const f = (now % DAY) / DAY;
  return (f < SUN ? 6 + (f / SUN) * 14 : 20 + ((f - SUN) / (1 - SUN)) * 10) % 24;
}
const ramp = (a: number, b: number, x: number) => {
  const k = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
/** 0 by day, 1 deep in the night. */
export const nightAt = (now: number) => {
  const h = hourAt(now);
  return h > 12 ? ramp(19.2, 21.2, h) : 1 - ramp(4.4, 6.6, h);
};
/** Orange light when the sun is low. */
export const duskAt = (now: number) => {
  const h = hourAt(now);
  const at = h > 12 ? 19.4 : 6.6;
  return Math.max(0, 1 - Math.abs(h - at) / 1.5);
};
export const isNight = (now: number) => nightAt(now) > 0.5;

export type Weather = 'claro' | 'lluvia' | 'nieve' | 'arena' | 'niebla' | 'ceniza' | 'esquirlas';
export const WEATHER: Record<Weather, string> = {
  claro: 'Despejado',
  lluvia: 'Lluvia',
  nieve: 'Nevada',
  arena: 'Tormenta de arena',
  niebla: 'Niebla',
  ceniza: 'Lluvia de ceniza',
  esquirlas: 'Esquirlas del vacío',
};
/** What may fall in each region, and how often. */
const CLIMATE: [Weather, number][][] = [
  [['lluvia', 0.3]],
  [['nieve', 0.55]],
  [['arena', 0.32]],
  [
    ['lluvia', 0.35],
    ['niebla', 0.25],
  ],
  [['ceniza', 0.55]],
  [['esquirlas', 0.5]],
];
const SPELL = 7 * 60_000;
/** Weather of a region, and how strong it is: it comes and goes little by little. */
export function weatherAt(rank: Rank, now: number): { kind: Weather; k: number } {
  const slot = Math.floor(now / SPELL);
  const f = (now % SPELL) / SPELL;
  let dice = new Rng(hash(`w,${rank},${slot}`)).next();
  for (const [kind, odds] of CLIMATE[rank]) {
    if (dice < odds) return { kind, k: Math.min(1, f * 12, (1 - f) * 12) };
    dice -= odds;
  }
  return { kind: 'claro', k: 0 };
}
