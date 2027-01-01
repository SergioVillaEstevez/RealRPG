import type { ElementId } from './elements';
import { ClassId, MonsterId, Slot, StatId, Stats } from './models';

export const RANKS = ['E', 'D', 'C', 'B', 'A', 'S'] as const;
export const RANK_COLORS = [
  '#9aa7b8',
  '#5fd08a',
  '#4cb8ff',
  '#a477ff',
  '#ffb84a',
  '#ff4f6d',
] as const;

/**
 * Whether there are weapons in the game. Without them everybody fights with the body and the gift:
 * those that a save had wait in its rack, and nothing shows, drops or makes any.
 */
export const ARMS: boolean = false;
export const SLOTS: { id: Slot; label: string }[] = [
  { id: 'arma', label: 'Arma' },
  { id: 'casco', label: 'Casco' },
  { id: 'pecho', label: 'Armadura' },
  { id: 'guantes', label: 'Guantes' },
  { id: 'botas', label: 'Botas' },
  { id: 'capa', label: 'Capa' },
  { id: 'reliquia', label: 'Reliquia' },
];
/** Those that can be worn now. */
export const WORN = SLOTS.filter((s) => ARMS || s.id !== 'arma');

export const STATS: { id: StatId; label: string; hint: string }[] = [
  { id: 'fuerza', label: 'Fuerza', hint: 'Ataque. Cuenta tu mejor atributo de los tres' },
  { id: 'agilidad', label: 'Agilidad', hint: 'Velocidad de los golpes y ataque' },
  { id: 'vitalidad', label: 'Vitalidad', hint: 'Vida y defensa' },
  { id: 'inteligencia', label: 'Inteligencia', hint: 'Ataque, para quien pelea con la cabeza' },
  { id: 'percepcion', label: 'Percepción', hint: 'Golpes críticos' },
];

export interface Skill {
  name: string;
  /** Damage as a multiple of attack, split between hits. */
  mult: number;
  hits: number;
  cd: number;
  mana: number;
  level: number;
  /** Fraction of max health. */
  heal?: number;
  shield?: number;
  stun?: number;
  /** Others like oneself that come to fight. */
  clones?: number;
  /** Signs that the hands make before it comes out. */
  signs?: number;
  /** Seconds that it goes on burning. */
  ember?: number;
  /** What it is made of, whatever the hands carry; nothing at all when it is null. */
  own?: ElementId | null;
  /** Seconds that nothing cuts its blows short. */
  firm?: number;
  /** Seconds in which every blow brings lightning down, or gives back what it is given. */
  storm?: number;
  oath?: number;
  /** Part of the damage that comes back as life. */
  drain?: number;
  /** Leaves its double there, and comes out behind the foe. */
  double?: boolean;
  behind?: boolean;
  /** What it does with whoever it hits with its last blow. */
  feat?: 'alza' | 'tumba' | 'lanza' | 'aplasta' | 'aturde';
  /** Every hit triggers the weapon's element. */
  element?: boolean;
  color: string;
  anim: 'slash' | 'cast' | 'shoot';
  text: string;
}

export interface ClassDef {
  id: ClassId;
  name: string;
  weapon: string;
  text: string;
  main: StatId;
  base: Stats;
  /** Multiplies incoming damage. */
  taken: number;
  basic: 'slash' | 'cast' | 'shoot';
  skills: [Skill, Skill];
  ultimate: Skill;
}

const stats = (
  fuerza: number,
  agilidad: number,
  vitalidad: number,
  inteligencia: number,
  percepcion: number,
): Stats => ({
  fuerza,
  agilidad,
  vitalidad,
  inteligencia,
  percepcion,
});

export const CLASSES: Record<ClassId, ClassDef> = {
  guerrero: {
    id: 'guerrero',
    name: 'Guerrero',
    weapon: 'Mandoble',
    main: 'fuerza',
    basic: 'slash',
    taken: 0.95,
    text: 'Golpes lentos y demoledores. Aguanta y castiga.',
    base: stats(14, 8, 12, 5, 8),
    skills: [
      {
        name: 'Tajo sísmico',
        mult: 3.2,
        hits: 1,
        cd: 5,
        mana: 20,
        level: 1,
        stun: 0.8,
        color: '#ff8a4c',
        anim: 'slash',
        text: 'Un golpe enorme que aturde.',
      },
      {
        name: 'Grito de guerra',
        mult: 0,
        hits: 0,
        cd: 14,
        mana: 30,
        level: 5,
        heal: 0.12,
        shield: 0.22,
        color: '#ffc46b',
        anim: 'cast',
        text: 'Recupera vida y levanta un escudo.',
      },
    ],
    ultimate: {
      name: 'Verdugo del abismo',
      mult: 11,
      hits: 5,
      cd: 0,
      mana: 0,
      level: 1,
      stun: 1.2,
      color: '#ff5a3c',
      anim: 'slash',
      text: 'Cinco tajos que parten la mazmorra.',
    },
  },
  asesino: {
    id: 'asesino',
    name: 'Asesino',
    weapon: 'Dagas gemelas',
    main: 'agilidad',
    basic: 'slash',
    taken: 1.05,
    text: 'Pura velocidad. Vive de esquivar y del crítico.',
    base: stats(8, 14, 9, 5, 11),
    skills: [
      {
        name: 'Danza de sombras',
        mult: 3,
        hits: 6,
        cd: 4.5,
        mana: 20,
        level: 1,
        color: '#a06bff',
        anim: 'slash',
        text: 'Seis cortes en un parpadeo.',
      },
      {
        name: 'Punto vital',
        mult: 3.6,
        hits: 1,
        cd: 9,
        mana: 30,
        level: 5,
        stun: 1.4,
        color: '#6f8dff',
        anim: 'slash',
        text: 'Paraliza y abre la guardia.',
      },
    ],
    ultimate: {
      name: 'Mil cuchillas',
      mult: 11.5,
      hits: 12,
      cd: 0,
      mana: 0,
      level: 1,
      color: '#8a4dff',
      anim: 'slash',
      text: 'Desapareces. Solo quedan los cortes.',
    },
  },
  mago: {
    id: 'mago',
    name: 'Mago',
    weapon: 'Báculo',
    main: 'inteligencia',
    basic: 'cast',
    taken: 1.12,
    text: 'Frágil, pero nadie hace más daño.',
    base: stats(5, 8, 8, 16, 10),
    skills: [
      {
        name: 'Lanza glacial',
        mult: 3.4,
        hits: 1,
        cd: 4.5,
        mana: 22,
        level: 1,
        stun: 0.7,
        color: '#69d6ff',
        anim: 'cast',
        text: 'Hielo que atraviesa y ralentiza.',
      },
      {
        name: 'Tormenta de fuego',
        mult: 5,
        hits: 5,
        cd: 10,
        mana: 38,
        level: 5,
        color: '#ff7a3d',
        anim: 'cast',
        text: 'Lluvia de fuego sobre el enemigo.',
      },
    ],
    ultimate: {
      name: 'Colapso estelar',
      mult: 13,
      hits: 3,
      cd: 0,
      mana: 0,
      level: 1,
      stun: 1,
      color: '#b58bff',
      anim: 'cast',
      text: 'Una estrella muere encima del rival.',
    },
  },
  tanque: {
    id: 'tanque',
    name: 'Tanque',
    weapon: 'Espada y escudo',
    main: 'fuerza',
    basic: 'slash',
    taken: 0.8,
    text: 'Un muro. Gana los combates largos.',
    base: stats(12, 6, 17, 5, 7),
    skills: [
      {
        name: 'Embate de escudo',
        mult: 2.4,
        hits: 1,
        cd: 5,
        mana: 18,
        level: 1,
        stun: 1.3,
        color: '#7fc4ff',
        anim: 'slash',
        text: 'Aturde e interrumpe el ataque.',
      },
      {
        name: 'Bastión',
        mult: 0,
        hits: 0,
        cd: 12,
        mana: 28,
        level: 5,
        shield: 0.4,
        color: '#9fe0ff',
        anim: 'cast',
        text: 'Un escudo que absorbe casi todo.',
      },
    ],
    ultimate: {
      name: 'Juicio del coloso',
      mult: 9.5,
      hits: 3,
      cd: 0,
      mana: 0,
      level: 1,
      shield: 0.3,
      stun: 1.5,
      color: '#ffd66b',
      anim: 'slash',
      text: 'Aplasta al enemigo y te protege.',
    },
  },
  arquero: {
    id: 'arquero',
    name: 'Arquero',
    weapon: 'Arco',
    main: 'agilidad',
    basic: 'shoot',
    taken: 1.05,
    text: 'Críticos letales desde lejos.',
    base: stats(7, 13, 9, 6, 13),
    skills: [
      {
        name: 'Flecha perforante',
        mult: 3.4,
        hits: 1,
        cd: 4.5,
        mana: 20,
        level: 1,
        color: '#7dffb0',
        anim: 'shoot',
        text: 'Un disparo cargado a la armadura.',
      },
      {
        name: 'Lluvia de flechas',
        mult: 4.6,
        hits: 8,
        cd: 9.5,
        mana: 34,
        level: 5,
        color: '#c8ff6b',
        anim: 'shoot',
        text: 'Ocho flechas caen del cielo.',
      },
    ],
    ultimate: {
      name: 'Cometa cazador',
      mult: 12,
      hits: 2,
      cd: 0,
      mana: 0,
      level: 1,
      stun: 1,
      color: '#4dffd2',
      anim: 'shoot',
      text: 'Una flecha del tamaño de una torre.',
    },
  },
  sanador: {
    id: 'sanador',
    name: 'Sanador',
    weapon: 'Cetro',
    main: 'inteligencia',
    basic: 'cast',
    taken: 1,
    text: 'Cura sus heridas y las de su grupo. Ideal para jugar en solitario.',
    base: stats(5, 8, 12, 14, 8),
    skills: [
      {
        name: 'Luz sanadora',
        mult: 0,
        hits: 0,
        cd: 8,
        mana: 26,
        level: 1,
        heal: 0.28,
        color: '#8dffb8',
        anim: 'cast',
        text: 'Cura a todo el grupo.',
      },
      {
        name: 'Castigo sagrado',
        mult: 4,
        hits: 2,
        cd: 6,
        mana: 26,
        level: 5,
        stun: 0.6,
        color: '#ffe27a',
        anim: 'cast',
        text: 'Luz que quema a los monstruos.',
      },
    ],
    ultimate: {
      name: 'Amanecer',
      mult: 9,
      hits: 4,
      cd: 0,
      mana: 0,
      level: 1,
      heal: 0.5,
      color: '#fff0a8',
      anim: 'cast',
      text: 'Daño y curación a la vez.',
    },
  },
};
/** Where everyone starts, whatever they fight with. */
export const START = stats(12, 12, 11, 12, 8);
export const CLASS_LIST = Object.values(CLASSES);
const FEMALE: Partial<Record<ClassId, string>> = {
  guerrero: 'Guerrera',
  asesino: 'Asesina',
  mago: 'Maga',
  arquero: 'Arquera',
  sanador: 'Sanadora',
};
export const className = (cls: ClassId, body: 'a' | 'b') =>
  (body === 'b' && FEMALE[cls]) || CLASSES[cls].name;

export const MONSTERS: Record<
  MonsterId,
  { name: string; boss: string; minLevel: number; tempo: number }
> = {
  lobo: { name: 'Lobo de niebla', boss: 'Alfa de colmillos azules', minLevel: 1, tempo: 0.85 },
  goblin: { name: 'Goblin saqueador', boss: 'Jefe goblin', minLevel: 1, tempo: 0.95 },
  arana: { name: 'Araña de cristal', boss: 'Tejedora de la grieta', minLevel: 3, tempo: 0.9 },
  golem: { name: 'Gólem de granito', boss: 'Gólem del núcleo', minLevel: 5, tempo: 1.3 },
  orco: { name: 'Orco devastador', boss: 'Gran chamán orco', minLevel: 8, tempo: 1.1 },
  espectro: { name: 'Espectro errante', boss: 'Segador sin rostro', minLevel: 12, tempo: 0.95 },
  caballero: { name: 'Caballero hueco', boss: 'Comandante del vacío', minLevel: 16, tempo: 1 },
  dragon: { name: 'Cría de dragón', boss: 'Dragón de la grieta', minLevel: 24, tempo: 1.2 },
  jabali: { name: 'Jabalí de hierro', boss: 'Tronchasendas', minLevel: 2, tempo: 1.1 },
  escorpion: { name: 'Escorpión de basalto', boss: 'Aguijón del cañón', minLevel: 9, tempo: 0.9 },
  minotauro: { name: 'Minotauro errante', boss: 'Señor del laberinto', minLevel: 13, tempo: 1.15 },
  serpiente: { name: 'Sierpe de hielo', boss: 'Reina de las sierpes', minLevel: 7, tempo: 0.9 },
  ent: { name: 'Ent podrido', boss: 'Corazón del bosque muerto', minLevel: 15, tempo: 1.3 },
  fenix: { name: 'Fénix de ceniza', boss: 'Ave del último sol', minLevel: 23, tempo: 0.95 },
  demonio: { name: 'Demonio del vacío', boss: 'Archidemonio', minLevel: 30, tempo: 1.05 },
  murcielago: { name: 'Murciélago de gruta', boss: 'Madre del eco', minLevel: 2, tempo: 0.8 },
  hongo: { name: 'Seta caminante', boss: 'Rey de las esporas', minLevel: 4, tempo: 1.15 },
  oso: { name: 'Oso de musgo', boss: 'Abuelo del bosque', minLevel: 6, tempo: 1.2 },
  lagarto: { name: 'Lancero escamado', boss: 'Cacique de jade', minLevel: 10, tempo: 0.95 },
  yeti: { name: 'Yeti de las cumbres', boss: 'Señor de la ventisca', minLevel: 11, tempo: 1.25 },
  momia: { name: 'Guardián vendado', boss: 'Faraón sin nombre', minLevel: 14, tempo: 1.05 },
  gusano: {
    name: 'Gusano de las dunas',
    boss: 'Devorador de caravanas',
    minLevel: 18,
    tempo: 1.15,
  },
};

/** Recommended level for a raid of each rank. */
export const RAID_LEVEL = [2, 7, 14, 22, 32, 45] as const;

export const MATERIAL = [
  ['gastado', 'de hierro', 'de recluta'],
  ['de acero', 'del bosque', 'de vanguardia'],
  ['de escarcha', 'del centinela', 'de cobalto'],
  ['del crepúsculo', 'de la grieta', 'de obsidiana'],
  ['del rey dorado', 'del fénix', 'del sol negro'],
  ['del monarca caído', 'del fin de los días', 'del abismo'],
];
export const NOUN: Record<Exclude<Slot, 'arma'>, string[]> = {
  casco: ['Yelmo', 'Casco', 'Celada'],
  pecho: ['Peto', 'Coraza', 'Armadura'],
  guantes: ['Guanteletes', 'Brazales', 'Garras'],
  botas: ['Botas', 'Grebas', 'Escarpes'],
  capa: ['Capa', 'Manto', 'Estandarte'],
  reliquia: ['Orbe', 'Ojo', 'Corazón'],
};
export const WEAPON_NOUN: Record<ClassId, string[]> = {
  guerrero: ['Mandoble', 'Espadón', 'Hoja'],
  asesino: ['Dagas', 'Colmillos', 'Kukris'],
  mago: ['Báculo', 'Vara', 'Bastón'],
  tanque: ['Espada y égida', 'Baluarte', 'Espada y escudo'],
  arquero: ['Arco', 'Arco largo', 'Arco recurvo'],
  sanador: ['Cetro', 'Cetro solar', 'Cayado'],
};
const FEMININE = /^(Hoja|Dagas|Vara|Espada|Celada|Coraza|Armadura|Garras|Botas|Grebas|Capa)/;
const PLURAL = /^(Dagas|Colmillos|Kukris|Guanteletes|Brazales|Garras|Botas|Grebas|Escarpes)/;
const worn = (noun: string) =>
  `gastad${FEMININE.test(noun) ? 'a' : 'o'}${PLURAL.test(noun) ? 's' : ''}`;
export function itemName(slot: Slot, rank: number, variant: number, cls: ClassId): string {
  const nouns = slot === 'arma' ? WEAPON_NOUN[cls] : NOUN[slot];
  const noun = nouns[variant % 3];
  const material = MATERIAL[rank][Math.floor(variant / 3) % 3];
  // The only adjective of the list agrees with the noun; the rest start with "de".
  return `${noun} ${material === 'gastado' ? worn(noun) : material}`;
}

export const HUNTER_NAMES = {
  a: ['Bruno', 'Unai', 'Kai', 'Hugo', 'Dario', 'Izan', 'Marc', 'Teo'],
  b: ['Iria', 'Vega', 'Nora', 'Leire', 'Alma', 'Nerea', 'Lía', 'Sira'],
};
export const HUNTER_TITLES = [
  'Colmillo Gris',
  'la Tormenta',
  'Mano de Hierro',
  'Ojo de Halcón',
  'el Silencioso',
  'Sangre Fría',
  'la Centella',
  'Paso Nocturno',
];
