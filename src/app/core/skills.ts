import { CLASSES, Skill } from './data';
import { ElementId, elementOf } from './elements';
import { ClassId, Item, Save, Slot } from './models';
import type { QuirkId } from './quirks';
import { Evasion, FIST_SKILLS, FIST_ULTIMATE } from './styles';
import { crownFx } from './monarch';
import { artOf } from './arts';
import { movesOf, quirkFx, quirkOf, Trait } from './quirks';
import { specOf, squadOf, worth } from './specs';

/** Everything a node can improve. All values add up; fractions unless noted. */
export interface Bonus {
  atk: number;
  hp: number;
  def: number;
  crit: number;
  critDmg: number;
  haste: number;
  /** Damage of skills / of the ultimate. */
  skill: number;
  ult: number;
  ultGain: number;
  mana: number;
  cdr: number;
  /** Part of the damage dealt returned as health. */
  leech: number;
  /** Extra damage of the counter after a perfect dodge. */
  counter: number;
  /** Chance and strength of the weapon's element. */
  elem: number;
  taken: number;
  heal: number;
  stun: number;
  /** Keystones. */
  execute: number;
  fury: number;
  opener: number;
  barrier: number;
  revive: number;
  echo: number;
  thorns: number;
  combo: number;
}
const pct = (n: number) => Math.round(n * 100) + '%';
const BONUS_TEXT: Record<keyof Bonus, (n: number) => string> = {
  atk: (n) => `+${pct(n)} de ataque`,
  hp: (n) => `+${pct(n)} de vida`,
  def: (n) => `+${pct(n)} de defensa`,
  crit: (n) => `+${pct(n)} de probabilidad de crítico`,
  critDmg: (n) => `+${pct(n)} de daño crítico`,
  haste: (n) => `+${pct(n)} de velocidad de ataque`,
  skill: (n) => `+${pct(n)} de daño de habilidades`,
  ult: (n) => `+${pct(n)} de daño de la definitiva`,
  ultGain: (n) => `La definitiva se carga un ${pct(n)} más rápido`,
  mana: (n) => `+${pct(n)} de recuperación de maná`,
  cdr: (n) => `Las habilidades vuelven un ${pct(n)} antes`,
  leech: (n) =>
    `Recuperas el ${(n * 100).toFixed(1).replace('.0', '').replace('.', ',')}% del daño que haces`,
  counter: (n) => `+${pct(n)} de daño tras una esquiva perfecta`,
  elem: (n) => `+${pct(n)} de poder elemental`,
  taken: (n) => `Recibes un ${pct(n)} menos de daño`,
  heal: (n) => `+${pct(n)} a curaciones y escudos`,
  stun: (n) => `+${pct(n)} de duración de los aturdimientos`,
  execute: (n) => `+${pct(n)} de daño a enemigos por debajo del 35% de vida`,
  fury: (n) => `Cuanta menos vida te queda, más pegas: hasta un +${pct(n)}`,
  opener: (n) => `Empiezas cada combate con la definitiva al ${pct(n)}`,
  barrier: (n) => `Ante cada enemigo levantas un escudo del ${pct(n)} de tu vida`,
  revive: (n) => `Una vez por combate, al caer te levantas con el ${pct(n)} de vida`,
  echo: (n) => `${pct(n)} de probabilidad de que una habilidad se repita a media potencia`,
  thorns: (n) => `Devuelves el ${pct(n)} de tu ataque cuando te golpean`,
  combo: (n) => `Cada golpe seguido suma un ${pct(n)} de daño, hasta 10. Se pierde si te dan`,
};
export const noBonus = () =>
  Object.fromEntries(Object.keys(BONUS_TEXT).map((k) => [k, 0])) as unknown as Bonus;
export const describe = (fx: Partial<Bonus>, rank = 1): string[] =>
  Object.entries(fx).map(([k, v]) => BONUS_TEXT[k as keyof Bonus](v * rank));

export interface TreeNode {
  id: string;
  cls: ClassId;
  branch: number;
  tier: number;
  /** -1 left, 0 centre, 1 right. */
  side: number;
  name: string;
  icon: string;
  max: number;
  kind: 'pasiva' | 'activa' | 'maestria';
  fx?: Partial<Bonus>;
  skill?: Skill;
}
export interface Branch {
  name: string;
  text: string;
  color: string;
  nodes: TreeNode[];
}

/** Points needed in the lower tiers of the same branch. */
export const TIER_NEED = [0, 2, 5, 6, 8];

type Passive = [name: string, icon: string, fx: Partial<Bonus>];
interface BranchDef {
  name: string;
  text: string;
  color: string;
  first: Passive;
  second: [Passive, Passive];
  skill: Omit<Skill, 'color' | 'level'>;
  icon: string;
  third: [Passive, Passive];
  key: Passive;
}

const DEFS: Record<ClassId, [BranchDef, BranchDef, BranchDef]> = {
  guerrero: [
    {
      name: 'Berserker',
      text: 'Más daño cuanto peor lo pasas',
      color: '#ff5a3c',
      first: ['Brazo pesado', 'sword', { atk: 0.04 }],
      second: [
        ['Sed de sangre', 'drop', { leech: 0.01 }],
        ['Ímpetu', 'up', { haste: 0.04 }],
      ],
      icon: 'swords',
      skill: {
        name: 'Torbellino carmesí',
        mult: 4.4,
        hits: 6,
        cd: 7,
        mana: 28,
        anim: 'slash',
        text: 'Giras con el mandoble y golpeas seis veces.',
      },
      third: [
        ['Golpe brutal', 'skull', { critDmg: 0.15 }],
        ['Rabia fría', 'flame', { skill: 0.08 }],
      ],
      key: ['Furia del abismo', 'crown', { fury: 0.6 }],
    },
    {
      name: 'Coloso',
      text: 'Aguantar y devolver',
      color: '#ffc46b',
      first: ['Piel curtida', 'shield', { hp: 0.05 }],
      second: [
        ['Placas dobles', 'shield', { def: 0.07 }],
        ['Voz de mando', 'heart', { heal: 0.08 }],
      ],
      icon: 'hammer',
      skill: {
        name: 'Rompetierra',
        mult: 3,
        hits: 1,
        cd: 9,
        mana: 26,
        stun: 1.8,
        shield: 0.12,
        anim: 'slash',
        text: 'Parte el suelo: aturde y te cubre.',
      },
      third: [
        ['Inamovible', 'chest', { taken: 0.04 }],
        ['Eco sísmico', 'portal', { stun: 0.15 }],
      ],
      key: ['Último en pie', 'crown', { revive: 0.4 }],
    },
    {
      name: 'Hoja rúnica',
      text: 'Domina el elemento de tu arma',
      color: '#58c7ff',
      first: ['Filo encantado', 'gem', { elem: 0.12 }],
      second: [
        ['Flujo', 'potion', { mana: 0.12 }],
        ['Runa veloz', 'scroll', { cdr: 0.04 }],
      ],
      icon: 'star',
      skill: {
        name: 'Onda rúnica',
        mult: 4.2,
        hits: 3,
        cd: 6,
        mana: 24,
        element: true,
        anim: 'slash',
        text: 'Tres ondas que siempre activan tu elemento.',
      },
      third: [
        ['Catalizador', 'flask', { elem: 0.15 }],
        ['Sello de poder', 'star', { ult: 0.1 }],
      ],
      key: ['Runa del eco', 'crown', { echo: 0.35 }],
    },
  ],
  asesino: [
    {
      name: 'Verdugo',
      text: 'Críticos que rematan',
      color: '#ff4f6d',
      first: ['Filo certero', 'eye', { crit: 0.025 }],
      second: [
        ['Hemorragia', 'drop', { critDmg: 0.12 }],
        ['Afilado', 'sword', { atk: 0.035 }],
      ],
      icon: 'skull',
      skill: {
        name: 'Sentencia',
        mult: 5.2,
        hits: 1,
        cd: 8,
        mana: 32,
        anim: 'slash',
        text: 'Un único corte directo a la garganta.',
      },
      third: [
        ['Sangre fría', 'snow', { critDmg: 0.15 }],
        ['Técnica letal', 'swords', { skill: 0.08 }],
      ],
      key: ['Ejecución', 'crown', { execute: 0.6 }],
    },
    {
      name: 'Fantasma',
      text: 'Que no te toquen nunca',
      color: '#58c7ff',
      first: ['Pies ligeros', 'walk', { haste: 0.035 }],
      second: [
        ['Contragolpe', 'dodge', { counter: 0.25 }],
        ['Velo', 'moon', { taken: 0.03 }],
      ],
      icon: 'wing',
      skill: {
        name: 'Paso espectral',
        mult: 3,
        hits: 3,
        cd: 7,
        mana: 24,
        shield: 0.18,
        anim: 'slash',
        text: 'Atraviesas al enemigo y su golpe no te alcanza.',
      },
      third: [
        ['Reflejos', 'eye', { counter: 0.3 }],
        ['Aliento de sombra', 'heart', { leech: 0.012 }],
      ],
      key: ['Ritmo mortal', 'crown', { combo: 0.05 }],
    },
    {
      name: 'Toxina',
      text: 'Elementos en cada corte',
      color: '#8dff3f',
      first: ['Hoja impregnada', 'drop', { elem: 0.12 }],
      second: [
        ['Frascos ocultos', 'flask', { cdr: 0.04 }],
        ['Adrenalina', 'bolt', { ultGain: 0.1 }],
      ],
      icon: 'flask',
      skill: {
        name: 'Lluvia de dagas',
        mult: 3.6,
        hits: 9,
        cd: 7,
        mana: 28,
        element: true,
        anim: 'shoot',
        text: 'Nueve dagas cargadas con tu elemento.',
      },
      third: [
        ['Dosis doble', 'drop', { elem: 0.15 }],
        ['Mil cortes', 'swords', { ult: 0.1 }],
      ],
      key: ['Sombra gemela', 'crown', { echo: 0.35 }],
    },
  ],
  mago: [
    {
      name: 'Piromante',
      text: 'Todo el daño, ahora',
      color: '#ff7a3d',
      first: ['Chispa', 'flame', { atk: 0.04 }],
      second: [
        ['Foco ardiente', 'eye', { crit: 0.025 }],
        ['Combustión', 'flame', { skill: 0.06 }],
      ],
      icon: 'flame',
      skill: {
        name: 'Meteoro',
        mult: 6,
        hits: 1,
        cd: 11,
        mana: 42,
        stun: 0.6,
        anim: 'cast',
        text: 'Una roca en llamas cae sobre el enemigo.',
      },
      third: [
        ['Incineración', 'skull', { critDmg: 0.16 }],
        ['Estrella rota', 'star', { ult: 0.12 }],
      ],
      key: ['Cenizas', 'crown', { execute: 0.55 }],
    },
    {
      name: 'Criomante',
      text: 'Control y protección',
      color: '#69d6ff',
      first: ['Escarcha interior', 'snow', { hp: 0.05 }],
      second: [
        ['Hielo duro', 'shield', { def: 0.08 }],
        ['Frío persistente', 'snow', { stun: 0.12 }],
      ],
      icon: 'snow',
      skill: {
        name: 'Prisión de hielo',
        mult: 2.6,
        hits: 2,
        cd: 10,
        mana: 30,
        stun: 2.4,
        anim: 'cast',
        text: 'Encierra al enemigo en un bloque de hielo.',
      },
      third: [
        ['Coraza glacial', 'shield', { taken: 0.045 }],
        ['Agua de vida', 'heart', { heal: 0.12 }],
      ],
      key: ['Barrera eterna', 'crown', { barrier: 0.25 }],
    },
    {
      name: 'Arcano',
      text: 'Más hechizos y más seguidos',
      color: '#b58bff',
      first: ['Mente clara', 'potion', { mana: 0.12 }],
      second: [
        ['Canalizar', 'scroll', { cdr: 0.045 }],
        ['Afinidad', 'gem', { elem: 0.12 }],
      ],
      icon: 'portal',
      skill: {
        name: 'Singularidad',
        mult: 4.8,
        hits: 6,
        cd: 8,
        mana: 34,
        element: true,
        anim: 'cast',
        text: 'Un vacío que dispara tu elemento seis veces.',
      },
      third: [
        ['Resonancia', 'gem', { elem: 0.15 }],
        ['Reserva estelar', 'star', { ultGain: 0.14 }],
      ],
      key: ['Hechizo gemelo', 'crown', { echo: 0.4 }],
    },
  ],
  tanque: [
    {
      name: 'Bastión',
      text: 'Un muro imposible de derribar',
      color: '#7fc4ff',
      first: ['Muralla', 'shield', { hp: 0.05 }],
      second: [
        ['Acero vivo', 'shield', { def: 0.07 }],
        ['Guardia alta', 'chest', { taken: 0.03 }],
      ],
      icon: 'shield',
      skill: {
        name: 'Fortaleza',
        mult: 0,
        hits: 0,
        cd: 13,
        mana: 30,
        heal: 0.18,
        shield: 0.32,
        anim: 'cast',
        text: 'Te curas y levantas un muro de luz.',
      },
      third: [
        ['Vigor', 'heart', { hp: 0.07 }],
        ['Temple', 'heart', { heal: 0.12 }],
      ],
      key: ['Murallas del rey', 'crown', { barrier: 0.3 }],
    },
    {
      name: 'Vengador',
      text: 'Que se hagan daño ellos solos',
      color: '#ff7a5c',
      first: ['Castigo', 'hammer', { atk: 0.045 }],
      second: [
        ['Represalia', 'swords', { counter: 0.25 }],
        ['Robo de vida', 'drop', { leech: 0.01 }],
      ],
      icon: 'hammer',
      skill: {
        name: 'Martillo del juicio',
        mult: 4.6,
        hits: 2,
        cd: 8,
        mana: 28,
        stun: 1,
        anim: 'slash',
        text: 'Dos mazazos que hacen temblar la mazmorra.',
      },
      third: [
        ['Puño de hierro', 'skull', { critDmg: 0.16 }],
        ['Brío', 'up', { haste: 0.05 }],
      ],
      key: ['Armadura de espinas', 'crown', { thorns: 1.2 }],
    },
    {
      name: 'Paladín',
      text: 'Fe, luz y elementos',
      color: '#ffd66b',
      first: ['Devoción', 'sun', { mana: 0.12 }],
      second: [
        ['Égida rúnica', 'gem', { elem: 0.12 }],
        ['Plegaria', 'scroll', { cdr: 0.04 }],
      ],
      icon: 'sun',
      skill: {
        name: 'Consagración',
        mult: 3.8,
        hits: 4,
        cd: 7,
        mana: 26,
        heal: 0.06,
        element: true,
        anim: 'cast',
        text: 'El suelo arde con tu elemento y te cura.',
      },
      third: [
        ['Coloso sagrado', 'star', { ult: 0.12 }],
        ['Fervor', 'bolt', { ultGain: 0.12 }],
      ],
      key: ['Milagro', 'crown', { revive: 0.5 }],
    },
  ],
  arquero: [
    {
      name: 'Francotirador',
      text: 'Un disparo, un muerto',
      color: '#4dffd2',
      first: ['Ojo de halcón', 'eye', { crit: 0.025 }],
      second: [
        ['Punta de acero', 'up', { critDmg: 0.12 }],
        ['Cuerda tensa', 'sword', { atk: 0.035 }],
      ],
      icon: 'eye',
      skill: {
        name: 'Disparo al corazón',
        mult: 5.6,
        hits: 1,
        cd: 9,
        mana: 34,
        stun: 0.5,
        anim: 'shoot',
        text: 'Aguantas la respiración y no fallas.',
      },
      third: [
        ['Punto débil', 'skull', { critDmg: 0.16 }],
        ['Flecha pesada', 'hammer', { skill: 0.08 }],
      ],
      key: ['Tiro de gracia', 'crown', { execute: 0.6 }],
    },
    {
      name: 'Viento',
      text: 'Velocidad sin freno',
      color: '#c8ff6b',
      first: ['Dedos rápidos', 'walk', { haste: 0.035 }],
      second: [
        ['Salto atrás', 'dodge', { counter: 0.25 }],
        ['Brisa', 'potion', { mana: 0.12 }],
      ],
      icon: 'wing',
      skill: {
        name: 'Vendaval',
        mult: 4,
        hits: 10,
        cd: 7,
        mana: 28,
        anim: 'shoot',
        text: 'Diez flechas empujadas por el viento.',
      },
      third: [
        ['Manos de viento', 'wing', { haste: 0.05 }],
        ['Segundo aire', 'heart', { leech: 0.012 }],
      ],
      key: ['Racha', 'crown', { combo: 0.05 }],
    },
    {
      name: 'Elementalista',
      text: 'Flechas de fuego, hielo y rayo',
      color: '#ff9a4c',
      first: ['Punta encantada', 'gem', { elem: 0.12 }],
      second: [
        ['Carcaj infinito', 'scroll', { cdr: 0.04 }],
        ['Chispa', 'bolt', { ultGain: 0.1 }],
      ],
      icon: 'bolt',
      skill: {
        name: 'Flecha primordial',
        mult: 4.2,
        hits: 3,
        cd: 6.5,
        mana: 26,
        element: true,
        anim: 'shoot',
        text: 'Tres flechas que siempre activan tu elemento.',
      },
      third: [
        ['Núcleo primordial', 'gem', { elem: 0.15 }],
        ['Estela', 'star', { ult: 0.1 }],
      ],
      key: ['Flecha gemela', 'crown', { echo: 0.35 }],
    },
  ],
  sanador: [
    {
      name: 'Gracia',
      text: 'Curar más y a todos',
      color: '#8dffb8',
      first: ['Manos cálidas', 'heart', { heal: 0.07 }],
      second: [
        ['Vitalidad', 'heart', { hp: 0.05 }],
        ['Serenidad', 'potion', { mana: 0.12 }],
      ],
      icon: 'heart',
      skill: {
        name: 'Santuario',
        mult: 0,
        hits: 0,
        cd: 14,
        mana: 32,
        heal: 0.2,
        shield: 0.3,
        anim: 'cast',
        text: 'Cura al grupo y te envuelve en un escudo.',
      },
      third: [
        ['Manto', 'shield', { taken: 0.045 }],
        ['Bendición mayor', 'sun', { heal: 0.12 }],
      ],
      key: ['Ángel guardián', 'crown', { revive: 0.6 }],
    },
    {
      name: 'Inquisidor',
      text: 'La luz también quema',
      color: '#ffe27a',
      first: ['Celo', 'sun', { atk: 0.045 }],
      second: [
        ['Juicio', 'eye', { crit: 0.025 }],
        ['Verbo ardiente', 'flame', { skill: 0.06 }],
      ],
      icon: 'sun',
      skill: {
        name: 'Lanza del alba',
        mult: 5,
        hits: 1,
        cd: 8,
        mana: 32,
        stun: 0.8,
        anim: 'cast',
        text: 'Una lanza de luz cae desde el cielo.',
      },
      third: [
        ['Condena', 'skull', { critDmg: 0.16 }],
        ['Alba eterna', 'star', { ult: 0.12 }],
      ],
      key: ['Sentencia divina', 'crown', { execute: 0.55 }],
    },
    {
      name: 'Oráculo',
      text: 'Elementos, ritmo y definitiva',
      color: '#d59bff',
      first: ['Visión', 'gem', { elem: 0.12 }],
      second: [
        ['Profecía', 'scroll', { cdr: 0.045 }],
        ['Presagio', 'bolt', { ultGain: 0.1 }],
      ],
      icon: 'moon',
      skill: {
        name: 'Eclipse',
        mult: 4.4,
        hits: 5,
        cd: 7.5,
        mana: 30,
        element: true,
        anim: 'cast',
        text: 'Cinco pulsos de tu elemento.',
      },
      third: [
        ['Trance', 'gem', { elem: 0.15 }],
        ['Néctar', 'drop', { leech: 0.012 }],
      ],
      key: ['Destino escrito', 'crown', { opener: 0.6 }],
    },
  ],
};

function branch(cls: ClassId, b: number, d: BranchDef): Branch {
  const id = (n: string) => `${cls}-${b}-${n}`;
  const p = (
    n: string,
    tier: number,
    side: number,
    max: number,
    [name, icon, fx]: Passive,
    kind: TreeNode['kind'] = 'pasiva',
  ): TreeNode => ({
    id: id(n),
    cls,
    branch: b,
    tier,
    side,
    name,
    icon,
    max,
    kind,
    fx,
  });
  return {
    name: d.name,
    text: d.text,
    color: d.color,
    nodes: [
      p('a', 0, 0, 3, d.first),
      p('b', 1, -1, 3, d.second[0]),
      p('c', 1, 1, 3, d.second[1]),
      {
        id: id('s'),
        cls,
        branch: b,
        tier: 2,
        side: 0,
        name: d.skill.name,
        icon: d.icon,
        max: 1,
        kind: 'activa',
        skill: { ...d.skill, color: d.color, level: 1 },
      },
      p('d', 3, -1, 2, d.third[0]),
      p('e', 3, 1, 2, d.third[1]),
      p('k', 4, 0, 1, d.key, 'maestria'),
    ],
  };
}
export const TREES = Object.fromEntries(
  (Object.keys(DEFS) as ClassId[]).map((c) => [c, DEFS[c].map((d, i) => branch(c, i, d))]),
) as Record<ClassId, Branch[]>;
/** All of them grow from the same root, and anyone can climb any. */
const NODES = Object.values(TREES).flatMap((t) => t.flatMap((b) => b.nodes));
export const nodeOf = (id: string) => NODES.find((n) => n.id === id);

export type Learned = Record<string, number>;

/** Drops anything unknown, so an edited or older save can never break a fight. */
export function cleanLearned(learned: Learned | undefined): Learned {
  const out: Learned = {};
  for (const n of NODES) {
    const r = Math.floor(Number(learned?.[n.id]) || 0);
    if (r > 0) out[n.id] = Math.min(n.max, r);
  }
  return out;
}
/** One point per level, the first one included. */
export const spent = (learned: Learned) => Object.values(learned).reduce((a, n) => a + n, 0);
export const freePoints = (level: number, learned?: Learned) =>
  Math.max(0, level - spent(cleanLearned(learned)));

/** Points still missing in lower tiers before the node opens. */
export function missing(node: TreeNode, learned: Learned): number {
  const below = TREES[node.cls][node.branch].nodes
    .filter((n) => n.tier < node.tier)
    .reduce((a, n) => a + (learned[n.id] ?? 0), 0);
  return Math.max(0, TIER_NEED[node.tier] - below);
}
export const canLearn = (level: number, node: TreeNode, learned: Learned) =>
  freePoints(level, learned) > 0 &&
  (learned[node.id] ?? 0) < node.max &&
  missing(node, learned) === 0;

/** Nobody gets past these, however many roads are mixed. */
const LIMIT: Partial<Bonus> = {
  taken: 0.45,
  cdr: 0.45,
  leech: 0.09,
  revive: 0.6,
  opener: 1,
  echo: 0.5,
  barrier: 0.45,
  fury: 1,
  execute: 1,
  haste: 0.6,
  thorns: 1.2,
  combo: 0.08,
};
type Trained = {
  hero: { cls: ClassId };
  skills?: Learned;
  specs?: Save['specs'];
  monarch?: Save['monarch'];
  quirk?: Save['quirk'];
  mastery?: Save['mastery'];
};
/** What is learnt counts with any weapon; the speciality, only with that of its role. */
export function bonusOf({ hero, skills, specs, monarch, quirk, mastery }: Trained): Bonus {
  const total = noBonus();
  const l = cleanLearned(skills);
  for (const n of NODES)
    for (const [k, v] of Object.entries(n.fx ?? {})) total[k as keyof Bonus] += v * (l[n.id] ?? 0);
  for (const [k, v] of Object.entries(specOf(hero.cls, specs)?.fx ?? {}))
    total[k as keyof Bonus] += v;
  for (const fx of [crownFx({ monarch }), ...quirkFx({ quirk, mastery })])
    for (const [k, v] of Object.entries(fx)) total[k as keyof Bonus] += v;
  for (const [k, v] of Object.entries(LIMIT))
    total[k as keyof Bonus] = Math.min(v, total[k as keyof Bonus]);
  return total;
}

export interface KnownSkill {
  id: string;
  icon: string;
  skill: Skill;
}
export function knownSkills(cls: ClassId, learned?: Learned): KnownSkill[] {
  const l = cleanLearned(learned);
  return [
    ...CLASSES[cls].skills.map((skill, i) => ({
      id: `base-${i}`,
      icon: i ? 'star' : 'bolt',
      skill,
    })),
    ...TREES[cls].flatMap((b) =>
      b.nodes
        .filter((n) => n.skill && l[n.id])
        .map((n) => ({ id: n.id, icon: n.icon, skill: n.skill! })),
    ),
  ];
}
/** The two skills taken into a fight. */
export function equippedSkills(
  cls: ClassId,
  learned?: Learned,
  loadout?: string[],
): [KnownSkill, KnownSkill] {
  const known = knownSkills(cls, learned);
  const a = known.find((k) => k.id === loadout?.[0]) ?? known[0];
  const b =
    known.find((k) => k.id === loadout?.[1] && k !== a) ?? known.slice(0, 2).find((k) => k !== a)!;
  return [a, b];
}

/** What a fighter brings to combat besides raw numbers. */
export interface Kit {
  bonus: Bonus;
  skills: [Skill, Skill];
  element?: ElementId;
  /** Instead of the one of the class. */
  ultimate?: Skill;
  /** Strength of each creature that fights along, as a part of the player's attack. */
  pets?: number[];
  /** Nothing in the hands. */
  fists?: boolean;
  /** The gift that takes the place of the weapon. */
  quirk?: QuirkId;
  /** Its blows reach far, and how it gets out of the way. */
  far?: boolean;
  dodge?: Evasion;
  trait?: Trait;
  /** What the signs of the hands bring out. */
  art?: Skill;
}
export function kitOf(s: {
  hero: { cls: ClassId };
  equip: Partial<Record<Slot, Item>>;
  skills?: Learned;
  loadouts?: Save['loadouts'];
  specs?: Save['specs'];
  shadows?: Save['shadows'];
  squad?: string[];
  brews?: Save['brews'];
  monarch?: Save['monarch'];
  quirk?: Save['quirk'];
  mastery?: Save['mastery'];
  moves?: Save['moves'];
  arts?: Save['arts'];
  level?: number;
}): Kit {
  const { cls } = s.hero;
  const bare = !s.equip.arma;
  const spec = specOf(cls, s.specs);
  const [a, b] = equippedSkills(cls, s.skills, s.loadouts?.[cls]);
  const bonus = bonusOf(s);
  if ((s.brews?.ward ?? 0) > Date.now()) bonus.barrier += 0.2;
  const q = bare ? quirkOf(s) : undefined;
  if (q)
    return {
      ...{ bonus, ...movesOf(s), element: q.element, fists: true },
      // All of them fight hand to hand: what reaches far are the techniques.
      ...{ quirk: q.id, dodge: q.dodge, trait: q.trait.kind },
      art: artOf({ ...s, level: s.level ?? 1 }),
    };
  return {
    bonus,
    ultimate: bare ? FIST_ULTIMATE : spec?.ultimate,
    pets: squadOf(s).map((p) => spec!.pets!.power * worth(p)),
    skills: bare ? FIST_SKILLS : [a.skill, b.skill],
    element: elementOf(s.equip.arma),
    ...(bare && { fists: true }),
  };
}
