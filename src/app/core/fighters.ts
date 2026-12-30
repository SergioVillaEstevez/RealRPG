import { Encounter, Foe, Rank } from './models';
import { monsterFoe, randomHunter } from './rules';
import { Rng } from './rng';
import type { Blow } from './skirmish';
import { MOVES } from './strings';

/** How somebody learnt to fight with nothing in the hands. */
export type SchoolId = 'puno' | 'pierna' | 'hierro' | 'sombra';
export interface School {
  id: SchoolId;
  name: string;
  /** Of their clothes, and of what the masters let out. */
  cloth: string;
  color: string;
  /** What they are called by those who have met them. */
  names: string[];
  /** The strings that they know, the same ones as the hunter. */
  strings: string[];
  /** How often they cover themselves, or get out of the way, on seeing a blow come. */
  cover: number;
  slip: number;
  /** Times the warning of their blows lasts, and seconds between two strings. */
  tempo: number;
  rest: [number, number];
  /** What the masters add once they take it seriously. */
  gift: Blow;
  /** Turns up behind one's back. */
  vanish?: boolean;
}
export const SCHOOLS: Record<SchoolId, School> = {
  puno: {
    ...{ id: 'puno', name: 'Escuela del Puño', cloth: '#8c2f2a', color: '#ff7a3c' },
    names: ['Nudillos', 'la Campana', 'Tres Asaltos', 'Mandíbula de Piedra'],
    strings: ['pp', 'ppp', 'pppp', 'kpp', 'pkp'],
    ...{ cover: 0.34, slip: 0.12, tempo: 0.95, rest: [0.45, 1.1], gift: 'embestida' },
  },
  pierna: {
    ...{ id: 'pierna', name: 'Escuela de la Garza', cloth: '#dfe3ea', color: '#57c8ff' },
    names: ['Pie Ligero', 'la Garza', 'Talón Alto', 'Paso de Viento'],
    strings: ['kk', 'kkk', 'ppk', 'pkk', 'kkkk'],
    ...{ cover: 0.12, slip: 0.32, tempo: 1, rest: [0.5, 1.2], gift: 'onda' },
  },
  hierro: {
    ...{ id: 'hierro', name: 'Escuela del Yunque', cloth: '#4a4f58', color: '#ffc14a' },
    names: ['el Yunque', 'Hombros Anchos', 'Medio Muro', 'Sin Prisa'],
    strings: ['kkp', 'kpp', 'pppk', 'kkkp'],
    ...{ cover: 0.45, slip: 0.04, tempo: 1.15, rest: [0.6, 1.4], gift: 'pisoton' },
  },
  sombra: {
    ...{ id: 'sombra', name: 'Escuela de la Sombra', cloth: '#2c2540', color: '#a56bff' },
    names: ['Nadie', 'Media Luna', 'Ojos Cerrados', 'la Vela Apagada'],
    strings: ['pk', 'ppk', 'kpk', 'pkp', 'pkk'],
    ...{ cover: 0.08, slip: 0.4, tempo: 0.88, rest: [0.4, 1], gift: 'lluvia', vanish: true },
  },
};
export const SCHOOL_IDS = Object.keys(SCHOOLS) as SchoolId[];
/** Who is more often met in each region. */
const HABIT: SchoolId[][] = [
  ['puno', 'puno', 'pierna'],
  ['pierna', 'pierna', 'puno'],
  ['hierro', 'puno', 'pierna'],
  ['sombra', 'pierna', 'sombra'],
  ['hierro', 'hierro', 'sombra'],
  ['sombra', 'hierro', 'pierna', 'puno'],
];
export const schoolOf = (rng: Rng, rank: Rank): SchoolId => rng.pick(HABIT[rank]);

/** The best of each region. There is only one, and it takes on whoever wants it, once a day. */
export interface Master {
  name: string;
  school: SchoolId;
  body: 'a' | 'b';
  hair: string;
  /** What it says before, and once it has lost. */
  hail: string;
  bow: string;
}
export const MASTERS: Master[] = [
  {
    ...{ name: 'Bruna Nudillos', school: 'puno', body: 'b', hair: '#a3202f' },
    hail: 'Primero saludas. Luego ya veremos.',
    bow: 'Bien. Mañana no te aviso.',
  },
  {
    ...{ name: 'Ivar de la Escarcha', school: 'pierna', body: 'a', hair: '#e9eef7' },
    hail: 'Aquí las manos se congelan. Usa las piernas.',
    bow: 'Has aprendido a caerte. Es lo difícil.',
  },
  {
    ...{ name: 'Kasim el Yunque', school: 'hierro', body: 'a', hair: '#33211a' },
    hail: 'Pega tú. Yo tengo todo el día.',
    bow: 'Me has movido. Un paso entero.',
  },
  {
    ...{ name: 'Nana Media Luna', school: 'sombra', body: 'b', hair: '#7a3fd1' },
    hail: 'No me mires a mí. Mira detrás.',
    bow: 'Me has encontrado. No se lo cuentes a nadie.',
  },
  {
    ...{ name: 'Rok Dos Montañas', school: 'hierro', body: 'a', hair: '#ff6a2b' },
    hail: 'La última persona que ganó ya no sube cuestas.',
    bow: 'Vale. Tres montañas, contigo.',
  },
  {
    ...{ name: 'La que no Avisa', school: 'sombra', body: 'b', hair: '#14131c' },
    hail: '…',
    bow: 'Buen combate.',
  },
];
/** What those who come looking for a fight say. */
export const DARES = [
  '¿Eres quien da esas patadas? Enséñame una.',
  'He andado dos días para esto. No corras.',
  'Me han dicho que pegas fuerte. Yo también.',
  'Sin armas. Como debe ser.',
  'Si gano, me invitas a cenar. Si pierdo, también.',
];

/** Someone like the hunter, with a school. */
export function fighterFoe(rng: Rng, school: SchoolId, level: number, master?: Master): Foe {
  const s = SCHOOLS[school];
  const { hero, equip } = randomHunter(rng, level);
  const base = monsterFoe('goblin', level, !!master);
  if (master) {
    hero.name = master.name;
    hero.look.body = master.body;
    hero.look.hair = master.body === 'b' ? 5 : 8;
    hero.look.hairColor = master.hair;
    hero.look.hairTip = undefined;
  }
  hero.look.tall = true;
  hero.look.cloth = s.cloth;
  hero.look.aura = s.color;
  return {
    name: master?.name ?? `${hero.name}, ${rng.pick(s.names)}`,
    level,
    boss: !!master,
    school,
    // The face in view, and what the clothes are like: that says which school it is of.
    hunter: { hero, equip: { guantes: equip.guantes, botas: equip.botas } },
    hp: Math.round(base.hp * (master ? 0.5 : 1.15)),
    atk: Math.round(base.atk * (master ? 0.5 : 0.55)),
  };
}
/** One, or a few of the same school. */
export function fighterFight(
  o: { school: SchoolId; count: number; rank: Rank; chief?: boolean; master?: number },
  level: number,
  seed: number,
): Encounter {
  const rng = new Rng(seed);
  const m = o.master === undefined ? undefined : MASTERS[o.master];
  const foes = Array.from({ length: o.count }, () => fighterFoe(rng, o.school, level, m));
  if (o.chief) {
    foes[0].boss = true;
    const lord = monsterFoe('goblin', level, true);
    foes[0].hp = Math.round(lord.hp * 0.36);
    foes[0].atk = Math.round(lord.atk * 0.8);
  }
  return {
    ...{ kind: 'rival', title: foes[0].name, foes, allies: [], rank: o.rank, seed },
    ...(o.master !== undefined && { master: o.master }),
  };
}

/** How each blow of the hunter is when it comes from somebody else: they have to see it coming. */
export const ARTS = MOVES.map((m) => {
  const light = m.hits ? 0.42 : 0.36 + m.mult * 0.2;
  return {
    reach: m.reach! * 0.85 - 0.5,
    half: m.half!,
    wind: m.feat ? 0.58 : 0.38,
    power: m.feat && !m.hits ? 0.8 + m.mult * 0.28 : light,
    from: 0,
    to: 2,
  };
});
