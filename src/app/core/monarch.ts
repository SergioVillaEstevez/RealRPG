import { Skill } from './data';
import type { ElementId } from './elements';
import { Encounter, Save } from './models';
import { monsterFoe } from './rules';
import { LOOSE_TIME, Quirk } from './quirks';
import type { Bonus } from './skills';

/** To be let into the exam: a level, and a floor of the tower. */
export const EXAM_LEVEL = 50;
export const EXAM_FLOOR = 20;
/** The form of a monarch in `save.form`, where the key of a spirit would be. */
export const CROWN = 'monarca';

export type MonarchId = 'sombras' | 'hielo' | 'bestias' | 'fuego' | 'tormenta';
export interface Monarch {
  id: MonarchId | 'don';
  /** When it is not a monarch, but a gift let loose. */
  gift?: Quirk;
  name: string;
  kanji: string;
  icon: string;
  color: string;
  /** The second colour of its regalia. */
  dark: string;
  element?: ElementId;
  text: string;
  /** Always, and only while transformed. */
  fx: Partial<Bonus>;
  form: Partial<Bonus>;
  /** What its presence does by itself every few seconds. */
  pulse: {
    every: number;
    reach: number;
    mult: number;
    who: 'cerca' | 'todos' | 'azar';
    stun?: number;
  };
  power: string;
  ultimate: Skill;
}
const ult = (
  name: string,
  color: string,
  anim: Skill['anim'],
  mult: number,
  hits: number,
  text: string,
  more: Partial<Skill> = {},
): Skill => ({ name, color, anim, mult, hits, text, cd: 0, mana: 0, level: 1, ...more });

export type Enthroned = Monarch & { id: MonarchId };
export const MONARCHS: Enthroned[] = [
  {
    id: 'sombras',
    name: 'Monarca de las Sombras',
    kanji: '影',
    icon: 'eye',
    color: '#8f5bff',
    dark: '#130c26',
    element: 'sombra',
    text: 'Los que caen no descansan: se arrodillan ante ti.',
    fx: { critDmg: 0.15, skill: 0.06 },
    form: { crit: 0.1, critDmg: 0.3 },
    pulse: { every: 0.9, reach: 9, mult: 0.75, who: 'cerca' },
    power: 'Soldados de sombra salen del suelo y atacan a tu objetivo.',
    ultimate: ult('Levantaos', '#8f5bff', 'slash', 18, 12, 'Tu ejército entero responde.', {
      stun: 1.2,
    }),
  },
  {
    id: 'hielo',
    name: 'Monarca de la Escarcha',
    kanji: '氷',
    icon: 'snow',
    color: '#7fdcff',
    dark: '#1d3d66',
    element: 'hielo',
    text: 'Donde pisa se acaba el verano. Y las prisas.',
    fx: { stun: 0.15, taken: 0.03 },
    form: { stun: 0.3, taken: 0.1 },
    pulse: { every: 3.2, reach: 5, mult: 0.8, who: 'todos', stun: 0.9 },
    power: 'Una ola de escarcha congela a todos los que tienes cerca.',
    ultimate: ult('Era glacial', '#7fdcff', 'cast', 16.5, 6, 'El mundo se queda quieto.', {
      stun: 2.4,
      element: true,
    }),
  },
  {
    id: 'bestias',
    name: 'Monarca de los Colmillos',
    kanji: '獣',
    icon: 'paw',
    color: '#ff9a3c',
    dark: '#4a2414',
    element: 'veneno',
    text: 'La manada no obedece al más listo, sino al que muerde más fuerte.',
    fx: { haste: 0.05, leech: 0.006 },
    form: { haste: 0.25, leech: 0.03 },
    pulse: { every: 1.3, reach: 3.6, mult: 1, who: 'cerca' },
    power: 'Zarpas invisibles desgarran a quien se te acerca, y cada golpe te cura.',
    ultimate: ult('Ley del colmillo', '#ff9a3c', 'slash', 18, 10, 'Diez zarpazos en un suspiro.', {
      heal: 0.2,
    }),
  },
  {
    id: 'fuego',
    name: 'Monarca de las Llamas Blancas',
    kanji: '炎',
    icon: 'flame',
    color: '#ff6a2e',
    dark: '#5a0f14',
    element: 'fuego',
    text: 'Su fuego no calienta. Solo borra.',
    fx: { elem: 0.15, atk: 0.03 },
    form: { elem: 0.5, skill: 0.15 },
    pulse: { every: 0.8, reach: 3.4, mult: 0.38, who: 'todos' },
    power: 'El suelo arde a tu alrededor y quema a todos a la vez.',
    ultimate: ult('Sol blanco', '#ff6a2e', 'cast', 18.5, 6, 'Baja un sol, y no hay sombra.', {
      element: true,
    }),
  },
  {
    id: 'tormenta',
    name: 'Monarca de la Tormenta',
    kanji: '雷',
    icon: 'bolt',
    color: '#ffe14a',
    dark: '#2a2b63',
    element: 'rayo',
    text: 'Primero llega el silencio. El trueno es para los que quedan.',
    fx: { ultGain: 0.1, cdr: 0.04 },
    form: { ultGain: 0.4, cdr: 0.2 },
    pulse: { every: 1.1, reach: 12, mult: 0.85, who: 'azar' },
    power: 'Caen rayos sobre los enemigos, estén donde estén.',
    ultimate: ult('Juicio del cielo', '#ffe14a', 'cast', 17.5, 9, 'Nueve truenos, uno por reino.', {
      element: true,
      stun: 0.8,
    }),
  },
];
export type Crowned = NonNullable<Save['monarch']>;
export const monarchOf = (s: Pick<Save, 'monarch'>): Enthroned | undefined =>
  MONARCHS.find((m) => m.id === s.monarch?.id);

/* ---------- growing without end ---------- */
/** Small and for ever: one step for each level of monarch. */
export const PATHS = [
  { id: 'fuerza', name: 'Fuerza', icon: 'sword', text: '+1,5% de ataque' },
  { id: 'temple', name: 'Temple', icon: 'heart', text: '+1,5% de vida y +1% de defensa' },
  { id: 'dominio', name: 'Dominio', icon: 'crown', text: '+3% de definitiva y +0,5 s de monarca' },
] as const;
export type PathId = (typeof PATHS)[number]['id'];

export const crownNeed = (level: number) => 4000 + level * 1200;
/** Adds experience and says how far it goes. */
export function reach(c: Crowned, xp: number): Crowned {
  let level = c.level;
  let left = c.xp + xp;
  while (left >= crownNeed(level)) left -= crownNeed(level++);
  return { ...c, level, xp: left };
}
export const pointsLeft = (c: Crowned) =>
  Math.max(0, c.level - PATHS.reduce((a, p) => a + (c.paths[p.id] ?? 0), 0));

/** What a monarch adds at all times. */
export function crownFx(s: Pick<Save, 'monarch'>): Partial<Bonus> {
  const m = monarchOf(s);
  if (!m) return {};
  const p = (id: PathId) => s.monarch!.paths[id] ?? 0;
  const add: Partial<Bonus> = {
    atk: p('fuerza') * 0.015,
    hp: p('temple') * 0.015,
    def: p('temple') * 0.01,
    ult: p('dominio') * 0.03,
  };
  for (const [k, v] of Object.entries(m.fx) as [keyof Bonus, number][]) add[k] = (add[k] ?? 0) + v;
  return add;
}

/* ---------- the transformation ---------- */
export const REIGN_POWER = 1.35;
export const REIGN_TAKEN = 0.75;
export const REIGN_REST = 60;
/** The gift with nothing to hold it back: for a while one is something like a monarch. */
export function looseOf(q: Quirk, ultimate: Skill): Monarch {
  const wide = q.id === 'escarcha' || q.id === 'ceniza' || q.trait.kind === 'sudor';
  return {
    ...{ id: 'don', gift: q, name: q.mode.name, kanji: '', icon: q.icon, color: q.color },
    ...{ dark: '#14101f', element: q.element, text: q.mode.text, ultimate, power: q.mode.text },
    fx: {},
    form: { haste: 0.12, crit: 0.08, mana: 0.8, cdr: 0.12 },
    pulse: wide
      ? { every: 1.5, reach: 5.5, mult: 0.45, who: 'todos' }
      : { every: 0.95, reach: 8, mult: 0.55, who: 'cerca' },
  };
}
export const LOOSE_REST = 50;
export const looseTime = (level: number) => LOOSE_TIME + Math.min(10, Math.floor(level / 6));
export const reignTime = (c: Crowned) => Math.round(25 + (c.paths['dominio'] ?? 0) * 0.5);
export const swapCost = (level: number) => 100 + level * 2;

/** One fights as a monarch: it changes what is in hand, but not the hand. */
export function reignKit<K extends { bonus: Bonus; element?: ElementId; ultimate?: Skill }>(
  kit: K,
  m: Monarch,
): K {
  const bonus = { ...kit.bonus };
  for (const [k, v] of Object.entries(m.form) as [keyof Bonus, number][]) bonus[k] += v;
  bonus.taken = Math.min(0.5, bonus.taken);
  bonus.cdr = Math.min(0.55, bonus.cdr);
  return { ...kit, bonus, element: m.element, ultimate: m.ultimate };
}

/* ---------- the exam ---------- */
export const canTry = (s: Pick<Save, 'level' | 'tower' | 'monarch'>) =>
  !s.monarch && s.level >= EXAM_LEVEL && (s.tower?.best ?? 0) >= EXAM_FLOOR;
/** Three rounds, alone. The last one guards the throne. */
export function exam(): Encounter[] {
  const round = (n: number, foes: Encounter['foes']): Encounter => ({
    kind: 'mazmorra',
    title: 'Examen de ascenso',
    foes: foes.map((f) => ({
      ...f,
      hp: Math.round(f.hp * (f.boss ? 2.2 : 1.7)),
      atk: Math.round(f.atk * 4),
    })),
    allies: [],
    rank: 5,
    seed: 7001 + n,
  });
  return [
    round(0, [
      monsterFoe('caballero', 46),
      monsterFoe('caballero', 46),
      monsterFoe('caballero', 46),
    ]),
    round(1, [monsterFoe('demonio', 50), monsterFoe('espectro', 48), monsterFoe('golem', 48)]),
    round(2, [{ ...monsterFoe('caballero', 52, true), name: 'Guardián del Trono' }]),
  ];
}
