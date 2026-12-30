import type { Step } from './styles';

/** The two buttons of a fight with nothing in the hands: the fists and the legs. */
export type Limb = 'p' | 'k';
/** What a blow does to whoever takes it, besides hurting. */
export type Feat = 'alza' | 'tumba' | 'lanza' | 'aplasta' | 'aturde';
export const FEATS_OF: Record<Feat, string> = {
  alza: 'Lo levanta del suelo: sigue pegándole en el aire',
  tumba: 'Lo tira al suelo',
  lanza: 'Lo manda volando lejos',
  aplasta: 'Golpea a todos los que tengas alrededor',
  aturde: 'Lo deja aturdido',
};
export interface Move extends Step {
  id: string;
  limb: Limb;
  feat?: Feat;
  /** Metres that it steps into it. */
  go?: number;
  /** The clip drawn for the game that stands for it while the recorded ones are not here. */
  clip: number;
}
const m = (id: string, limb: Limb, clip: number, cd: number, mult: number, at: number, more: Partial<Move> = {}): Move => ({ id, limb, clip, cd, mult, at, reach: 2.1, half: 0.9, ...more }); // prettier-ignore

/** Every blow, by its place: animations and sounds go by the same number. New ones go at the end. */
export const MOVES: Move[] = [
  m('directo', 'p', 0, 0.25, 0.44, 0.09),
  m('cruzado', 'p', 1, 0.27, 0.52, 0.1),
  m('gancho', 'p', 2, 0.33, 0.66, 0.12, { half: 1 }),
  m('reves', 'p', 1, 0.33, 0.68, 0.12, { half: 1.2 }),
  m('rafaga', 'p', 2, 0.78, 0.54, 0.17, { hits: 3, gap: 0.21, stun: 0.5, feat: 'aturde' }),
  m('ascenso', 'p', 3, 0.52, 1.05, 0.17, { reach: 2.5, go: 1.1, feat: 'alza' }),
  m('codo', 'p', 2, 0.52, 1.3, 0.18, { stun: 0.8, half: 1.3, feat: 'aturde' }),
  m('palmas', 'p', 1, 0.62, 1.35, 0.2, { reach: 3.2, half: 1.1, go: 1, feat: 'lanza' }),
  m('meteoro', 'p', 4, 0.96, 2.1, 0.42, { reach: 3.3, half: Math.PI, go: 0.3, feat: 'aplasta' }),
  m('frontal', 'k', 0, 0.34, 0.62, 0.13, { reach: 2.4, half: 0.8 }),
  m('circular', 'k', 2, 0.38, 0.76, 0.15, { reach: 2.4, half: 1.2 }),
  m('lateral', 'k', 1, 0.42, 0.9, 0.16, { reach: 2.6, half: 0.8 }),
  m('tornado', 'k', 4, 0.74, 1.7, 0.27, { reach: 2.7, half: 1.4, feat: 'lanza' }),
  m('hacha', 'k', 4, 0.72, 1.8, 0.27, { reach: 2.6, feat: 'tumba' }),
  m('doble', 'k', 4, 0.74, 0.78, 0.17, { hits: 2, gap: 0.22, reach: 2.6, feat: 'tumba' }),
  m('huracan', 'k', 4, 0.8, 1.9, 0.26, { reach: 3, half: Math.PI, go: 0.3, feat: 'aplasta' }),
  m('rodilla', 'k', 3, 0.6, 1.3, 0.24, { reach: 2.6, go: 1.7, feat: 'alza' }),
  // Those that are not part of a string: at a full run, held back, and from the air.
  m('superman', 'p', 4, 0.7, 1.35, 0.26, { reach: 2.6, feat: 'tumba' }),
  m('volador', 'k', 4, 0.72, 1.35, 0.26, { reach: 2.8, feat: 'lanza' }),
  m('demoledor', 'p', 3, 0.68, 1.6, 0.16, { reach: 2.6, feat: 'lanza' }),
  m('guillotina', 'k', 4, 0.88, 1.75, 0.32, { reach: 2.8, half: 1.2, feat: 'tumba' }),
];
export const placeOf = (id: string) => MOVES.findIndex((o) => o.id === id);

/** Which blow each string ends in. Those that lead nowhere else close it. */
const TREE: Record<string, string> = {
  p: 'directo',
  pp: 'cruzado',
  ppp: 'gancho',
  pppp: 'rafaga',
  pppk: 'hacha',
  ppk: 'tornado',
  pk: 'circular',
  pkp: 'ascenso',
  pkk: 'doble',
  k: 'frontal',
  kk: 'circular',
  kkk: 'lateral',
  kkkk: 'huracan',
  kkkp: 'meteoro',
  kkp: 'palmas',
  kp: 'reves',
  kpp: 'codo',
  kpk: 'rodilla',
};
const LIMBS: Limb[] = ['p', 'k'];
/** Whether nothing comes after it. */
export const closes = (path: string) => !LIMBS.some((l) => path + l in TREE);
/** Where a string goes with one more press: on, or back to its beginning. */
export function follow(path: string, limb: Limb): { path: string; step: number } {
  const next = path + limb in TREE ? path + limb : limb;
  return { path: next, step: placeOf(TREE[next]) };
}

/** The strings that have a name: how they are written, and what they are good for. */
export interface Combo {
  path: string;
  name: string;
  text: string;
  feat: Feat;
}
const c = (path: string, name: string, text: string): Combo => {
  return { path, name, text, feat: MOVES[placeOf(TREE[path])].feat! };
};
export const COMBOS: Combo[] = [
  c('pppp', 'Ráfaga', 'Tres puños más cuando ya creía que habías terminado.'),
  c('ppk', 'Tornado', 'Giro en el aire y el talón por delante.'),
  c('pppk', 'Hacha', 'La pierna sube recta, y baja como una puerta.'),
  c('pkp', 'Ascenso', 'Un gancho desde las rodillas hasta el cielo.'),
  c('pkk', 'Doble filo', 'Dos patadas en el mismo salto, una con cada pierna.'),
  c('kkkk', 'Huracán', 'Una vuelta entera con la pierna abierta.'),
  c('kkp', 'Palmas del trueno', 'Las dos manos abiertas contra el pecho.'),
  c('kkkp', 'Meteoro', 'Los dos puños contra el suelo, y el suelo contesta.'),
  c('kpk', 'Rodilla voladora', 'Un salto corto con la rodilla por delante.'),
  c('kpp', 'Codo giratorio', 'Media vuelta, y donde estaba el puño llega el codo.'),
];
export const comboAt = (path: string) => COMBOS.find((o) => o.path === path);
/** The strings that can still be closed from here with one more press. */
export const near = (path: string): { limb: Limb; combo: Combo }[] =>
  path
    ? LIMBS.flatMap((limb) => {
        const combo = comboAt(path + limb);
        return combo ? [{ limb, combo }] : [];
      })
    : [];

/** The blows of their own: how each is asked for, and what comes out. */
export const SINGLE = {
  rush: { p: 'superman', k: 'volador' },
  charge: { p: 'demoledor', k: 'guillotina' },
  plunge: { p: 'meteoro', k: 'hacha' },
} as const;

/** Breath that it takes to end it with somebody. */
export const SPENT = 40;
/** The ways of ending it with somebody whose balance is gone: a string that nobody can stop, given
 * as one. Each blow lands `at` those seconds, and is `k` times the strength of the hands. */
export interface Ending {
  name: string;
  beats: { move: number; at: number; k: number }[];
}
const e = (name: string, ...beats: [string, number, number][]): Ending => {
  return { name, beats: beats.map(([id, at, k]) => ({ move: placeOf(id), at, k })) };
};
export const ENDINGS: Record<Limb, Ending[]> = {
  p: [
    e('Sentencia', ['directo', 0.16, 0.45], ['cruzado', 0.42, 0.52], ['gancho', 0.74, 0.75], ['demoledor', 1.42, 2.85]), // prettier-ignore
    e('Trueno', ['gancho', 0.18, 0.6], ['reves', 0.54, 0.75], ['frontal', 0.98, 0.9], ['palmas', 1.62, 2.4]), // prettier-ignore
  ],
  k: [
    e('Guadaña', ['frontal', 0.2, 0.68], ['circular', 0.62, 0.83], ['tornado', 1.36, 3.15]),
    e('Vendaval', ['circular', 0.2, 0.68], ['reves', 0.6, 0.68], ['lateral', 1.0, 0.9], ['tornado', 1.74, 2.55]), // prettier-ignore
  ],
};
/** Seconds that whoever fights like the hunter takes to be back on its feet. */
export const RISE = 0.75;
