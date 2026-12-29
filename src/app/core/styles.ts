import { CLASSES } from './data';
import { ClassId } from './models';

/** How one gets out of the way of a blow: it comes with the weapon. */
export type Evasion = 'rueda' | 'sombra' | 'clon' | 'parada' | 'destello';

export interface Step {
  /** Seconds until the next one. */
  cd: number;
  /** Damage of each hit, as a part of the attack. */
  mult: number;
  hits?: number;
  /** Metres it reaches and half the angle it opens, for blades. */
  reach?: number;
  half?: number;
  /** Seconds that it leaves the foe out. */
  stun?: number;
  /** Seconds until the blade gets there. */
  at?: number;
}
export interface Style {
  icon: string;
  /** What is in the hands. */
  arm: string;
  /** How one fights with it. */
  text: string;
  color: string;
  steps: Step[];
  dodge: Evasion;
}
/** Each evasion: its name on the button, seconds of rest and what it does. */
export const EVASIONS: Record<
  Evasion,
  { label: string; icon: string; rest: number; text: string }
> = {
  rueda: { label: 'Rodar', icon: 'dodge', rest: 0, text: 'Ruedas y nada te toca.' },
  sombra: {
    label: 'Sombra',
    icon: 'spirit',
    rest: 0,
    text: 'Te vuelves una sombra: atraviesas a los enemigos y los cortas al pasar.',
  },
  clon: {
    label: 'Clon',
    icon: 'hunter',
    rest: 3.5,
    text: 'Te apartas y dejas un clon que ataca contigo. Los enemigos van a por él y estalla.',
  },
  parada: {
    label: 'Parry',
    icon: 'shield',
    rest: 0.8,
    text: 'Justo antes del golpe, lo devuelves y aturdes. Si lo mantienes quieto, te cubres.',
  },
  destello: {
    label: 'Destello',
    icon: 'sun',
    rest: 3.2,
    text: 'Un estallido de luz que aturde a todos los que tienes cerca y te cura un poco.',
  },
};

export const STYLES: Record<ClassId, Style> = {
  guerrero: {
    icon: 'sword',
    arm: 'Espada',
    text: 'Tajos lentos y enormes que barren todo lo que hay delante.',
    color: '#ff7a3c',
    steps: [
      { cd: 0.62, mult: 1.18, reach: 2.9, half: 1.35, at: 0.2 },
      { cd: 0.62, mult: 1.18, reach: 2.9, half: 1.35, at: 0.18 },
      { cd: 0.96, mult: 2.1, reach: 3.1, half: 1.3, at: 0.28 },
    ],
    dodge: 'rueda',
  },
  asesino: {
    icon: 'swords',
    arm: 'Duales',
    text: 'Cinco pasos sin respirar: tajo, tajo, cruz, giro y salto.',
    color: '#a24dff',
    steps: [
      { cd: 0.29, mult: 0.52, reach: 2.2, half: 1, at: 0.09 },
      { cd: 0.29, mult: 0.52, reach: 2.2, half: 1, at: 0.09 },
      { cd: 0.36, mult: 0.34, hits: 2, reach: 2.3, half: 1.1, at: 0.11 },
      { cd: 0.42, mult: 0.28, hits: 3, reach: 2.4, half: Math.PI, at: 0.09 },
      { cd: 0.6, mult: 0.54, hits: 2, reach: 2.4, half: 1.2, at: 0.24 },
    ],
    dodge: 'sombra',
  },
  tanque: {
    icon: 'shield',
    arm: 'Espada y escudo',
    text: 'Estocada, tajo, golpe de escudo que aturde y remate desde arriba.',
    color: '#4c9dff',
    steps: [
      { cd: 0.46, mult: 0.96, reach: 2.8, half: 0.6, at: 0.13 },
      { cd: 0.46, mult: 0.96, reach: 2.5, half: 1.2, at: 0.13 },
      { cd: 0.56, mult: 0.85, reach: 2.2, half: 1, stun: 0.45, at: 0.16 },
      { cd: 0.78, mult: 1.75, reach: 2.6, half: 1, at: 0.24 },
    ],
    dodge: 'parada',
  },
  mago: {
    icon: 'star',
    arm: 'Báculo',
    text: 'Orbes desde lejos. El tercero son tres que buscan al enemigo.',
    color: '#7a6bff',
    steps: [
      { cd: 0.5, mult: 0.86, at: 0.16 },
      { cd: 0.5, mult: 0.86, at: 0.16 },
      { cd: 0.84, mult: 0.58, hits: 3, at: 0.26 },
    ],
    dodge: 'clon',
  },
  arquero: {
    icon: 'bow',
    arm: 'Arco',
    text: 'Tres flechas seguidas y un salto atrás con una salva.',
    color: '#4fd08a',
    steps: [
      { cd: 0.42, mult: 0.74, at: 0.14 },
      { cd: 0.42, mult: 0.74, at: 0.14 },
      { cd: 0.46, mult: 0.8, at: 0.16 },
      { cd: 0.82, mult: 0.58, hits: 3, at: 0.26 },
    ],
    dodge: 'rueda',
  },
  sanador: {
    icon: 'sun',
    arm: 'Cetro',
    text: 'Luz que persigue y una columna que cae del cielo y te cura.',
    color: '#ffd76b',
    steps: [
      { cd: 0.5, mult: 0.88, at: 0.16 },
      { cd: 0.5, mult: 0.88, at: 0.16 },
      { cd: 0.84, mult: 1.6, at: 0.34 },
    ],
    dodge: 'destello',
  },
};
/**
 * Out in the world weapons weigh: every blow takes this many times longer, and hits as much harder
 * and a little more, so that fights with a lord do not drag on.
 */
export const TEMPO: Record<ClassId, number> = {
  guerrero: 1.2,
  asesino: 1,
  tanque: 1.14,
  mago: 1.05,
  arquero: 1.05,
  sanador: 1.05,
};
/** Breath that a blow takes from a hundred. */
const EFFORT: Record<ClassId, number> = {
  guerrero: 15,
  asesino: 7,
  tanque: 11,
  mago: 9,
  arquero: 9,
  sanador: 8,
};
/** The last of a chain, or one that has been charged, takes more. */
export const effortOf = (cls: ClassId, great: boolean) => EFFORT[cls] * (great ? 1.6 : 1);
const slowed = new Map<ClassId, Step[]>();
/** The chain of a weapon as it is in the world. */
export function weighty(cls: ClassId): Step[] {
  let l = slowed.get(cls);
  if (!l) {
    const k = TEMPO[cls];
    l = STYLES[cls].steps.map((s) => ({
      ...s,
      cd: s.cd * k,
      mult: s.mult * k * 1.05,
      at: (s.at ?? 0.15) * k,
    }));
    slowed.set(cls, l);
  }
  return l;
}
/** Of whoever has turned into a monster. */
export const BEAST: Step[] = [
  { cd: 0.5, mult: 0.92, at: 0.15 },
  { cd: 0.5, mult: 0.92, at: 0.15 },
  { cd: 0.72, mult: 1.35, at: 0.15 },
];
/** In the order they are shown everywhere. */
export const ROLES: ClassId[] = ['guerrero', 'asesino', 'tanque', 'mago', 'arquero', 'sanador'];
export const roleName = (c: ClassId) => CLASSES[c].name;
