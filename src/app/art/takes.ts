import { Hold, weighty } from '../core/styles';
import type { Anim, Clip } from './actor';
import type { Take } from './mover';

/** Which move answers to each thing it is asked for. What is not here is drawn for the game. */
export type Takes = Partial<Record<Anim, Part | (Part | null)[]>>;
type Part = Omit<Take, 'at'> & { at?: number };

/** Seconds until the blow of a clip of the game lands. */
export function impactOf(c: Clip): number {
  let t = 0;
  for (const [d, , snap = 0] of c.keys) {
    t += d;
    if (Math.abs(snap) >= 34) return t - d * 0.35;
  }
  return t * 0.5;
}

/** The move, where it begins, where it lands, where it is over, and how fast it goes on after that. */
const part = (move: string, from: number, hit: number, to: number, rate = 1, more: Partial<Take> = {}): Part => ({ move, from, hit, to, rate, ...more }); // prettier-ignore
const TWO = { both: true };

/** Each way of fighting twice, as its blows are given one way and then the other. */
const BLOWS: Record<Hold, (Part | null)[]> = {
  punos: [
    part('fighting-left-jab', 0.2, 0.36, 0.87, 1.5),
    part('fighting-right-jab', 0.14, 0.33, 0.83, 1.5),
    part('kick-side', 0.17, 0.43, 1.2, 1.5),
    part('hook', 0.1, 0.26, 1.05, 1),
    part('kick-spin', 0.12, 0.47, 1.6, 1.4),
    part('fighting-left-jab', 0.2, 0.36, 0.87, 1.5, { flip: true }),
    null,
    part('kick-front', 0.2, 0.44, 1.2, 1.6),
    part('hook', 0.1, 0.26, 1.05, 1, { flip: true }),
    part('kick-roundhouse', 0.1, 0.45, 1.2, 1.4),
  ],
  guerrero: [
    part('slash-a', 0.1, 0.25, 1.3, 1, TWO),
    part('slash-b', 0.1, 0.26, 1.5, 1, TWO),
    part('Sword_Regular_C', 0.12, 0.63, 1.9, 1.1),
    null,
    part('two-handed-overhead-slam', 0.4, 0.7, 1.6, 1.1, TWO),
    part('jump-attack', 0.62, 1.24, 2.2, 1.1, TWO),
  ],
  tanque: [
    part('slash-a', 0.1, 0.25, 1.3, 0.8),
    part('slash-b', 0.1, 0.26, 1.5, 0.85),
    part('Shield_OneShot', 0.0, 0.17, 0.83, 1),
    part('Sword_Regular_C', 0.2, 0.63, 1.9, 1.1),
    null,
    null,
    part('Shield_Dash_RM', 0.05, 0.22, 1, 1),
    part('sword-attack', 0.3, 0.55, 1.7, 1.2),
  ],
  asesino: [
    part('slash-a', 0.12, 0.25, 1.3, 0.9),
    part('slash-a', 0.12, 0.25, 1.3, 0.9, { flip: true }),
    part('slash-b', 0.12, 0.26, 1.5, 0.9),
    part('Sword_Regular_C', 0.24, 0.4, 1.9, 1.15),
    null,
    null,
    part('slash-b', 0.12, 0.26, 1.5, 0.9, { flip: true }),
    part('dual-wield-cross-slash', 0.36, 0.53, 1.4, 1.1),
    part('Sword_Regular_C', 0.24, 0.4, 1.9, 1.15, { flip: true }),
    null,
  ],
  mago: [null, part('spear-thrust', 0.33, 0.55, 1.25, 1.3, TWO), null, null, null, null],
  sanador: [null, null, null, null, null, null],
  arquero: [null, null, null, null, null, null, null, null],
};

export const takesOf = (hold: Hold): Takes => {
  const steps = weighty(hold);
  return {
    attack: BLOWS[hold].map((p, i) => p && { ...p, at: steps[i % steps.length].at! }),
    roll: part('roll', 0.16, 0.75, 1.75, 1.6, { free: true, at: 0.37 }),
    backstep: part('dodge-back', 0.1, 0.3, 1, 1.6, { at: 0.13 }),
    land: part('jump-land', 0.1, 0.25, 1.5, 1.9, { at: 0.09 }),
    chop: part('chop-wood', 0, 0.27, 1.63, 2.2, { both: true }),
    mine: part('mining', 0.32, 0.62, 1.47, 1.8, { both: true }),
    pick: part('pick-up', 0.25, 0.8, 1.7, 1.7, { at: 0.35 }),
    open: part('Chest_Open', 0.05, 0.5, 1.37, 1.15, { at: 0.36 }),
    drink: part('Consume', 0.08, 0.5, 1.33, 1.25, { at: 0.3 }),
  };
};
