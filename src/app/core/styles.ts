import { CLASSES } from './data';
import type { Skill } from './data';
import { ClassId, Item, Save } from './models';

/** What one fights with: the weapon of a role, or nothing but the hands. */
export type Hold = ClassId | 'punos';
export const holdOf = (s: { hero: { cls: ClassId }; equip: { arma?: Item } }): Hold =>
  s.equip.arma ? s.hero.cls : 'punos';

/** Levels between one role and the next. */
export const ROLE_EVERY = 5;
type Woken = Pick<Save, 'roles' | 'level'>;
export const rolesOf = (s: Pick<Save, 'roles'>): ClassId[] => s.roles ?? ROLES;
/** How many can be awakened now. */
export const rolesDue = (s: Woken) =>
  Math.max(0, Math.min(ROLES.length, 1 + Math.floor(s.level / ROLE_EVERY)) - rolesOf(s).length);
/** Level at which the next one comes. */
export const nextRole = (s: Pick<Save, 'roles'>) => rolesOf(s).length * ROLE_EVERY;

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
  rueda: {
    label: 'Rodar',
    icon: 'dodge',
    rest: 0,
    text: 'Ruedas y nada te toca. Con espada o puños, si lo mantienes quieto te cubres.',
  },
  sombra: {
    label: 'Sombra',
    icon: 'spirit',
    rest: 0,
    text: 'Te vuelves una sombra: atraviesas a los enemigos y los cortas al pasar. Si lo mantienes quieto, cruzas las hojas y te cubres.',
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

export const STYLES: Record<Hold, Style> = {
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
      { cd: 0.56, mult: 0.98, at: 0.27 },
      { cd: 0.56, mult: 0.98, at: 0.26 },
      { cd: 0.6, mult: 1.04, at: 0.26 },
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
  punos: {
    icon: 'fist',
    arm: 'Puños',
    text: 'Puñetazos, codos, rodillas y patadas. Cinco golpes por cadena, y el gancho aturde.',
    color: '#ff9d4a',
    steps: [
      { cd: 0.25, mult: 0.44, reach: 2, half: 0.8, at: 0.09 },
      { cd: 0.27, mult: 0.52, reach: 2, half: 0.8, at: 0.1 },
      { cd: 0.33, mult: 0.66, reach: 2, half: 1, at: 0.12 },
      { cd: 0.42, mult: 0.86, reach: 2, half: 0.9, stun: 0.4, at: 0.15 },
      { cd: 0.66, mult: 1.5, reach: 2.4, half: 1.5, at: 0.24 },
    ],
    dodge: 'rueda',
  },
};
/** What the hands know without any weapon: nobody has to teach it. */
const FISTS: Skill[] = [
  {
    name: 'Mil puños',
    text: 'Ocho golpes en un suspiro, y el último lleva los otros siete dentro.',
    mult: 3,
    hits: 8,
    cd: 9,
    mana: 26,
    level: 1,
    color: '#ff9d4a',
    anim: 'slash',
  },
  {
    name: 'Palma del dragón',
    text: 'La mano abierta contra el pecho. Lo que atraviesa ya no es la mano. Aturde.',
    mult: 2.4,
    hits: 1,
    cd: 11,
    mana: 32,
    level: 1,
    stun: 1.2,
    color: '#ffd76b',
    anim: 'slash',
  },
  {
    name: 'Puño que parte la tierra',
    text: 'Salta, cae con el puño por delante, y el suelo se rinde antes que el enemigo.',
    mult: 7.2,
    hits: 1,
    cd: 0,
    mana: 0,
    level: 1,
    stun: 1.2,
    color: '#ff7a3c',
    anim: 'slash',
  },
];
export const FIST_SKILLS: [Skill, Skill] = [FISTS[0], FISTS[1]];
export const FIST_ULTIMATE = FISTS[2];
/**
 * Out in the world weapons weigh: every blow takes this many times longer, and hits as much harder
 * and a little more, so that fights with a lord do not drag on.
 */
export const TEMPO: Record<Hold, number> = {
  guerrero: 1.2,
  asesino: 1,
  tanque: 1.14,
  mago: 1.05,
  arquero: 1.05,
  sanador: 1.05,
  punos: 1.08,
};
/** Breath that a blow takes from a hundred. */
const EFFORT: Record<Hold, number> = {
  guerrero: 15,
  asesino: 7,
  tanque: 11,
  mago: 9,
  arquero: 9,
  sanador: 8,
  punos: 6,
};
/** The last of a chain, or one that has been charged, takes more. */
export const effortOf = (cls: Hold, great: boolean) => EFFORT[cls] * (great ? 1.6 : 1);
const slowed = new Map<Hold, Step[]>();
/** The chain of a weapon as it is in the world. */
export function weighty(cls: Hold): Step[] {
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
