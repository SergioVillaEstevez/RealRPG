import { MOVES } from '../core/strings';
import { Hold, weighty } from '../core/styles';
import type { Anim, Clip } from './actor';
import type { Take } from './mover';

/** Which move answers to each thing it is asked for. What is not here is drawn for the game. */
export type Takes = Partial<Record<Anim, Part | (Part | null)[]>>;
export type Part = Omit<Take, 'at'> & { at?: number };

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
export const part = (move: string, from: number, hit: number, to: number, rate = 1, more: Partial<Take> = {}): Part => ({ move, from, hit, to, rate, ...more }); // prettier-ignore
const TWO = { both: true };
const FREE = { free: true, way: 0.25 };

/** Every blow of the fists and of the legs. One foot ahead all along, and the hip behind each. */
const HANDS: Record<string, Part> = {
  directo: part('jab', 0.2, 0.4, 0.9, 1.3, { flip: true }),
  cruzado: part('cross', 0.17, 0.4, 1.4, 1.3, { flip: true }),
  gancho: part('hook-right', 0.14, 0.4, 1.25, 1.3),
  reves: part('backfist', 0.12, 0.42, 1.25, 1.3),
  rafaga: part('flurry', 0.12, 0.42, 2, 2.05),
  ascenso: part('comet', 0.2, 0.5, 1.8, 1.75, FREE),
  codo: part('spin-elbow', 0.16, 0.53, 1.45, 1.2),
  palmas: part('wave', 0.24, 0.6, 1.7, 1.3),
  meteoro: part('comet', 0.26, 1.21, 1.9, 1.7, FREE),
  frontal: part('front-kick', 0.12, 0.4, 1.25, 1.35),
  circular: part('roundhouse', 0.04, 0.29, 1.2, 1.3),
  lateral: part('side-kick', 0.1, 0.42, 1.25, 1.35),
  tornado: part('tornado-kick', 0.16, 0.66, 1.55, 1.3, FREE),
  hacha: part('axe-kick', 0.16, 0.6, 1.4, 1.3),
  doble: part('air-kicks', 0.16, 0.43, 1.6, 2.1, FREE),
  huracan: part('crescent-spin', 0.06, 0.5, 1.45, 1.25),
  rodilla: part('flying-knee', 0.14, 0.58, 1.4, 1.35, FREE),
  superman: part('superman-punch', 0.14, 0.58, 1.5, 1.35, FREE),
  volador: part('flying-kick', 0.12, 0.66, 1.45, 1.35, FREE),
  demoledor: part('haymaker', 0.2, 0.6, 1.4, 1.2),
  guillotina: part('flip-heel', 0.14, 0.8, 1.55, 1.3, FREE),
};
/** Each way of fighting twice, as its blows are given one way and then the other. */
const BLOWS: Record<Hold, (Part | null)[]> = {
  punos: MOVES.map((m) => HANDS[m.id]),
  guerrero: [
    part('great-across', 0.2, 0.6, 1.9, 1.3, TWO),
    part('great-cleave', 0.38, 0.74, 1.8, 1.25),
    part('great-spin', 0.22, 0.72, 2, 1.3, TWO),
    part('great-cleave', 0.38, 0.74, 1.8, 1.25),
    part('great-across', 0.2, 0.6, 1.9, 1.3, TWO),
    part('great-leap', 0.5, 1.02, 2.4, 1.3),
  ],
  tanque: [
    part('shield-slash', 0.22, 0.58, 1.8, 1.3),
    part('shield-fury', 0.1, 0.4, 0.9, 1.3),
    part('shield-bash', 0.12, 0.42, 1.4, 1.3),
    part('shield-fury', 0.75, 1.15, 2.2, 1.3),
    part('slash-a', 0.1, 0.25, 1.3, 0.8),
    part('slash-b', 0.1, 0.26, 1.5, 0.85),
    part('shield-bash', 0.12, 0.42, 1.4, 1.3),
    part('shield-fury', 0.75, 1.15, 2.2, 1.3),
  ],
  asesino: [
    part('dual-lunge', 0.18, 0.38, 1.2, 1.5),
    part('dual-cross', 0.12, 0.33, 1.2, 1.5),
    part('dual-fury', 0.12, 0.36, 1, 1.6),
    part('dual-spin', 0.05, 0.32, 1.9, 3.3),
    part('dual-leap', 0.8, 1.5, 2.4, 1.5, { free: true, way: 0.12 }),
    part('dual-lunge', 0.18, 0.38, 1.2, 1.5),
    part('dual-fury', 0.12, 0.36, 1, 1.6),
    part('dual-fury', 0.85, 1.1, 2.2, 1.5),
    part('dual-spin', 0.05, 0.32, 1.9, 3.3),
    part('dual-leap', 0.8, 1.5, 2.4, 1.5, { free: true, way: 0.12 }),
  ],
  mago: [
    part('staff-swing', 0.3, 0.74, 1.6, 1.3),
    part('spear-thrust', 0.33, 0.55, 1.25, 1.3, TWO),
    part('great-leap', 0.5, 1.02, 2.4, 1.3),
    part('throw', 0.15, 0.48, 1.4, 1.3, { flip: true }),
    part('staff-swing', 0.3, 0.74, 1.6, 1.3),
    part('great-leap', 0.5, 1.02, 2.4, 1.3),
  ],
  sanador: [
    part('throw', 0.15, 0.48, 1.4, 1.3),
    part('palm', 0.12, 0.46, 1.4, 1.3),
    part('great-leap', 0.4, 1.02, 2.4, 1.3),
    part('staff-swing', 0.3, 0.74, 1.6, 1.3),
    part('palm', 0.12, 0.46, 1.4, 1.3),
    part('great-leap', 0.4, 1.02, 2.4, 1.3),
  ],
  arquero: [null, null, null, null, null, null, null, null],
};

/** The powers land all at the same time, and until then the whole body goes into them. */
const POWER = { at: 0.3 };
/** The free hand goes ahead, the ground is told to rise, and the weapon falls on it. */
const [CAST, RISE, FALL] = [
  part('palm', 0.05, 0.46, 1.4, 1.1, POWER),
  part('rise', 0.2, 0.86, 1.55, 0.9, POWER),
  part('great-leap', 0.4, 1.02, 2.4, 1.2, POWER),
];
const POWERS: Record<Hold, Takes> = {
  punos: {
    cast: part('wave', 0.2, 0.6, 1.7, 1.2, POWER),
    thrust: part('palm', 0.05, 0.46, 1.4, 1.2, POWER),
    slam: part('pound', 0.32, 1.36, 2.4, 1.3, { ...POWER, free: true, way: 0.1 }),
    nova: RISE,
  },
  guerrero: {
    cast: CAST,
    thrust: part('great-cleave', 0.3, 0.74, 1.8, 1.2, POWER),
    slam: FALL,
    spin: part('great-spin', 0.1, 0.72, 2, 1.3, { ...POWER, ...TWO }),
    nova: RISE,
  },
  tanque: {
    cast: CAST,
    thrust: part('shield-bash', 0.05, 0.42, 1.4, 1.2, POWER),
    slam: part('shield-fury', 0.7, 1.15, 2.2, 1.2, POWER),
    spin: part('shield-fury', 0.1, 0.4, 2.2, 1.7, POWER),
    nova: RISE,
  },
  asesino: {
    cast: CAST,
    thrust: part('dual-cross', 0.08, 0.38, 1.2, 1.2, POWER),
    slam: part('dual-leap', 0.7, 1.5, 2.4, 1.4, { ...POWER, free: true, way: 0.1 }),
    spin: part('dual-spin', 0.05, 0.32, 1.9, 2.8, { at: 0.15 }),
    nova: RISE,
  },
  mago: {
    cast: CAST,
    thrust: part('spear-thrust', 0.28, 0.55, 1.25, 1.1, { ...POWER, ...TWO }),
    slam: FALL,
    nova: RISE,
  },
  sanador: { cast: CAST, slam: FALL, nova: RISE },
  arquero: { cast: CAST, nova: RISE },
};

/** Taking a blow: in the face, from the left, from the right, in the back, in the belly and under
 * the chin. */
const HURT: (Part | null)[] = [
  part('hit-face', 0.12, 0.3, 1.3, 1.35, { at: 0.075 }),
  part('hit-side', 0.12, 0.34, 1.2, 1.3, { at: 0.075 }),
  part('hit-side', 0.12, 0.34, 1.2, 1.3, { at: 0.075, flip: true }),
  null,
  part('hit-belly', 0.1, 0.42, 1.75, 1.5, { at: 0.085 }),
  part('hit-chin', 0.12, 0.42, 1.25, 1.35, { at: 0.085 }),
];
/** Knocked down, or sent flying; getting up over the shoulder; and not getting up. */
const DOWN: Takes = {
  fall: [
    part('knockdown', 0.3, 1.15, 2.15, 1.3, { free: true, way: 0.12 }),
    part('thrown', 0.08, 1.05, 2.45, 1.25, { free: true, way: 0.12 }),
  ],
  getup: part('roll-up', 0.2, 1.3, 2.15, 2.7, { free: true, way: 0.12 }),
  ko: [
    part('crumple', 0.28, 1.15, 2.35, 1.1, { free: true, way: 0.8, at: 0.6 }),
    part('knockdown', 0.3, 1.1, 2.15, 1.1, { free: true, way: 1.5, at: 0.5 }),
  ],
};
/** How each one waits for a fight. */
export const GUARDS: Partial<Record<Hold, string>> = {
  punos: 'boxer',
  guerrero: 'great-guard',
  asesino: 'dual-guard',
  tanque: 'shield-guard',
};

export const takesOf = (hold: Hold): Takes => {
  const steps = weighty(hold);
  return {
    ...POWERS[hold],
    attack: BLOWS[hold].map((p, i) => p && { ...p, at: steps[i % steps.length].at! }),
    roll: part('dodge-roll', 0.08, 0.84, 2.2, 2.1, { free: true, at: 0.36, way: 0 }),
    backstep: part('dodge-back', 0.1, 0.3, 1, 1.6, { at: 0.13 }),
    knock: part('reel', 0.05, 0.4, 1.55, 1.5, { at: 0.12 }),
    hurt: HURT,
    ...DOWN,
    ...(hold === 'punos' && {
      block: [
        part('hold-off', 0.1, 0.3, 1.25, 1.7, { at: 0.06 }),
        part('hold-off', 0.1, 0.42, 1.25, 1.2, { at: 0.08 }),
      ],
      deflect: part('turn-aside', 0.05, 0.3, 1.35, 1.5, { at: 0.07 }),
    }),
    land: part('jump-land', 0.1, 0.25, 1.5, 1.9, { at: 0.09 }),
    chop: part('chop-wood', 0, 0.27, 1.63, 2.2, { both: true }),
    mine: part('mining', 0.32, 0.62, 1.47, 1.8, { both: true }),
    pick: part('pick-up', 0.25, 0.8, 1.7, 1.7, { at: 0.35 }),
    open: part('Chest_Open', 0.05, 0.5, 1.37, 1.15, { at: 0.36 }),
    drink: part('Consume', 0.08, 0.5, 1.33, 1.25, { at: 0.3 }),
  };
};
