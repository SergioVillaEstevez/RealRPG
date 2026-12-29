import { Skill } from './data';
import { ClassId, Encounter, MonsterId, Rank, Save, Shadow } from './models';
import type { Bonus } from './skills';

/** Level at which a role splits in two. */
export const SPEC_LEVEL = 10;
export const MAX_SHADOWS = 24;
/** Tries to bind each fallen monster. */
export const TRIES = 3;

export interface Spec {
  id: string;
  cls: ClassId;
  name: string;
  kanji: string;
  icon: string;
  color: string;
  text: string;
  fx: Partial<Bonus>;
  ultimate: Skill;
  /** Fallen monsters that fight for you: how many at once, and how hard each hits. */
  pets?: { kind: 'sombra' | 'bestia'; count: number; power: number };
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

export const SPECS: Spec[] = [
  {
    id: 'senor-guerra',
    cls: 'guerrero',
    name: 'Señor de la guerra',
    kanji: '戦',
    icon: 'crown',
    color: '#ff5a3c',
    text: 'Cada golpe seguido pega más fuerte. Aguanta poco, pero nadie llega a comprobarlo.',
    fx: { atk: 0.12, combo: 0.02, haste: 0.06 },
    ultimate: ult('Mil batallas', '#ff5a3c', 'slash', 14, 9, 'Nueve tajos sin respirar.'),
  },
  {
    id: 'caballero-dragon',
    cls: 'guerrero',
    name: 'Caballero dragón',
    kanji: '竜',
    icon: 'flame',
    color: '#ffb13d',
    text: 'Escamas en la piel y fuego en la hoja. Resiste, y tu elemento arde más.',
    fx: { def: 0.12, taken: 0.06, elem: 0.35, skill: 0.1 },
    ultimate: ult(
      'Aliento del dragón',
      '#ff8a2a',
      'cast',
      12.5,
      6,
      'Seis llamaradas que activan tu elemento.',
      { element: true, shield: 0.2 },
    ),
  },
  {
    id: 'senor-sombras',
    cls: 'asesino',
    name: 'Señor de las sombras',
    kanji: '影',
    icon: 'eye',
    color: '#8f6bff',
    text: 'Extrae la sombra de lo que matas. Dos de ellas pelean siempre a tu lado.',
    fx: { crit: 0.03 },
    pets: { kind: 'sombra', count: 2, power: 0.34 },
    ultimate: ult('Legión oscura', '#8f6bff', 'slash', 13, 10, 'Tu ejército ataca a la vez.', {
      stun: 1,
    }),
  },
  {
    id: 'hoja-fantasma',
    cls: 'asesino',
    name: 'Hoja fantasma',
    kanji: '幻',
    icon: 'swords',
    color: '#ff5fa8',
    text: 'Nadie la ve venir. Críticos brutales y contraataques tras esquivar.',
    fx: { crit: 0.08, critDmg: 0.3, counter: 0.5 },
    ultimate: ult(
      'Última campanada',
      '#ff5fa8',
      'slash',
      14.5,
      3,
      'Tres cortes que ya han ocurrido.',
    ),
  },
  {
    id: 'nigromante',
    cls: 'mago',
    name: 'Nigromante',
    kanji: '冥',
    icon: 'skull',
    color: '#5fe0b0',
    text: 'Los muertos obedecen. Levanta a tus enemigos y lleva tres contigo a cada combate.',
    fx: { leech: 0.012, mana: 0.1 },
    pets: { kind: 'sombra', count: 3, power: 0.24 },
    ultimate: ult('Marcha fúnebre', '#5fe0b0', 'cast', 13, 8, 'Se alzan todos. Y te curan.', {
      heal: 0.25,
    }),
  },
  {
    id: 'archimago',
    cls: 'mago',
    name: 'Archimago',
    kanji: '魔',
    icon: 'star',
    color: '#58a8ff',
    text: 'Magia sin pausa: hechizos más fuertes, más seguidos y que a veces se repiten.',
    fx: { skill: 0.2, cdr: 0.12, echo: 0.2 },
    ultimate: ult('Lluvia de astros', '#58a8ff', 'cast', 16, 8, 'El cielo entero, sobre uno solo.'),
  },
  {
    id: 'paladin',
    cls: 'tanque',
    name: 'Paladín',
    kanji: '聖',
    icon: 'sun',
    color: '#ffe27a',
    text: 'Un juramento de luz: escudos ante cada enemigo y mejores curaciones.',
    fx: { barrier: 0.14, heal: 0.25, atk: 0.1 },
    ultimate: ult('Veredicto de luz', '#ffe27a', 'slash', 11, 4, 'Golpea, cura y protege.', {
      heal: 0.3,
      shield: 0.25,
    }),
  },
  {
    id: 'guardian-piedra',
    cls: 'tanque',
    name: 'Guardián de piedra',
    kanji: '岩',
    icon: 'shield',
    color: '#d08a5c',
    text: 'Una montaña con espinas. Quien le pega se hace daño.',
    fx: { taken: 0.1, hp: 0.12, thorns: 0.9 },
    ultimate: ult('Derrumbe', '#d08a5c', 'slash', 11.5, 2, 'Aturde y te cubre de roca.', {
      stun: 2.4,
      shield: 0.4,
    }),
  },
  {
    id: 'domador',
    cls: 'arquero',
    name: 'Domador',
    kanji: '獣',
    icon: 'wing',
    color: '#7be05a',
    text: 'Doma lobos, arañas, gólems y dragones. Tu bestia ataca contigo en cada combate.',
    fx: { haste: 0.05 },
    pets: { kind: 'bestia', count: 1, power: 0.66 },
    ultimate: ult('Cacería salvaje', '#7be05a', 'shoot', 13, 6, 'Flechas y colmillos a la vez.'),
  },
  {
    id: 'francotirador',
    cls: 'arquero',
    name: 'Francotirador',
    kanji: '狙',
    icon: 'eye',
    color: '#ff6b5c',
    text: 'Un disparo, un final. Más daño a los enemigos heridos.',
    fx: { execute: 0.35, critDmg: 0.25, crit: 0.04 },
    ultimate: ult('Horizonte', '#ff6b5c', 'shoot', 17, 1, 'Una sola flecha.'),
  },
  {
    id: 'druida',
    cls: 'sanador',
    name: 'Druida',
    kanji: '森',
    icon: 'tree',
    color: '#58d68a',
    text: 'El bosque responde. Una bestia te acompaña y tus curas van más lejos.',
    fx: { heal: 0.2, hp: 0.06 },
    pets: { kind: 'bestia', count: 1, power: 0.52 },
    ultimate: ult(
      'Ira del bosque',
      '#58d68a',
      'cast',
      11,
      6,
      'Raíces que sujetan, savia que cura.',
      {
        heal: 0.4,
        stun: 1.4,
      },
    ),
  },
  {
    id: 'inquisidor',
    cls: 'sanador',
    name: 'Inquisidor',
    kanji: '裁',
    icon: 'bolt',
    color: '#ff9ad5',
    text: 'La luz también quema. Cambia curación por castigo.',
    fx: { atk: 0.14, skill: 0.15, ultGain: 0.2 },
    ultimate: ult('Juicio final', '#ff9ad5', 'cast', 14, 5, 'Cinco columnas de luz.', {
      heal: 0.2,
    }),
  },
];
export const specsOf = (cls: ClassId) => SPECS.filter((s) => s.cls === cls);
/** Ignores anything that does not belong to the class, whatever the save says. */
export const specOf = (cls: ClassId, specs?: Save['specs']): Spec | undefined =>
  SPECS.find((s) => s.id === specs?.[cls] && s.cls === cls);
export const specCost = (level: number) => 200 + level * 40;

/* ---------- shadows and beasts ---------- */
const TAMEABLE: MonsterId[] = [
  'lobo',
  'arana',
  'golem',
  'dragon',
  'jabali',
  'escorpion',
  'serpiente',
  'fenix',
  'oso',
  'yeti',
  'gusano',
  'murcielago',
];
/** Place in the list of legends of the one who wears the face of the player. */
export const SELF = 12;
export const shadowKey = (m: MonsterId, boss: boolean, unique?: number) =>
  unique === undefined ? m + (boss ? '*' : '') : `u${unique}`;
export const follows = (spec: Spec | undefined, s: Pick<Shadow, 'monster'>) =>
  spec?.pets?.kind === 'sombra' || (spec?.pets?.kind === 'bestia' && TAMEABLE.includes(s.monster));

/** The monster that can be bound after a victory, if it would add anything. */
export function prey(save: Save, enc: Encounter): Shadow | null {
  if (enc.unique === SELF || enc.legend !== undefined) return null;
  const spec = specOf(save.hero.cls, save.specs);
  const foe = enc.foes[enc.foes.length - 1];
  if (!spec?.pets || !foe.monster) return null;
  const s: Shadow = {
    key: shadowKey(foe.monster, foe.boss, enc.unique),
    monster: foe.monster,
    boss: foe.boss,
    name: foe.name,
    rank: enc.rank,
  };
  if (!follows(spec, s)) return null;
  const own = save.shadows?.find((o) => o.key === s.key);
  if (own ? own.rank >= s.rank : (save.shadows?.length ?? 0) >= MAX_SHADOWS) return null;
  return s;
}
export const bindChance = (s: Shadow, level: number, rank: Rank) =>
  Math.min(
    0.95,
    (s.key[0] === 'u' ? 0.32 : s.boss ? 0.42 : 0.68) + (level / 50) * 0.2 - rank * 0.02,
  );
/** 1 for a common one of the lowest rank. */
export const worth = (s: Shadow) =>
  (1 + s.rank * 0.1) * (s.key[0] === 'u' ? 1.7 : s.boss ? 1.4 : 1);

/** Those that go along now: the chosen ones first, and then the strongest. */
export function squadOf(
  save: Pick<Save, 'specs' | 'shadows' | 'squad'> & { hero: { cls: ClassId } },
): Shadow[] {
  const spec = specOf(save.hero.cls, save.specs);
  if (!spec?.pets) return [];
  const all = (save.shadows ?? []).filter((s) => follows(spec, s));
  const chosen = (save.squad ?? []).flatMap((k) => all.filter((s) => s.key === k));
  const rest = all.filter((s) => !chosen.includes(s)).sort((a, b) => worth(b) - worth(a));
  return [...chosen, ...rest].slice(0, spec.pets.count);
}
