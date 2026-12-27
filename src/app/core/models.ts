export type ClassId = 'guerrero' | 'asesino' | 'mago' | 'tanque' | 'arquero' | 'sanador';
export type StatId = 'fuerza' | 'agilidad' | 'vitalidad' | 'inteligencia' | 'percepcion';
export type Slot = 'arma' | 'casco' | 'pecho' | 'guantes' | 'botas' | 'capa' | 'reliquia';
/** 0 = E, 1 = D, 2 = C, 3 = B, 4 = A, 5 = S */
export type Rank = 0 | 1 | 2 | 3 | 4 | 5;
export type Stats = Record<StatId, number>;

export interface Look {
  body: 'a' | 'b';
  hair: number;
  hairColor: string;
  skin: string;
  aura: string;
}

export interface Item {
  id: string;
  slot: Slot;
  rank: Rank;
  level: number;
  plus: number;
  name: string;
  /** Only weapons are class bound. */
  cls?: ClassId;
  /** Picks between silhouettes of the same slot and rank. */
  variant: number;
}

export interface Hero {
  name: string;
  cls: ClassId;
  look: Look;
}

export interface Daily {
  date: string;
  walk: number;
  wins: number;
  chests: number;
  claimed: string[];
}

export interface Save {
  v: 1;
  hero: Hero;
  level: number;
  xp: number;
  points: number;
  stats: Stats;
  gold: number;
  essence: number;
  potions: number;
  /** Fraction of max health, 0..1 */
  hp: number;
  equip: Partial<Record<Slot, Item>>;
  bag: Item[];
  /** World spots already used -> timestamp when the entry can be forgotten. */
  used: Record<string, number>;
  /** XP bonus from the tavern, until this timestamp. */
  fedUntil: number;
  daily: Daily;
  totals: { walk: number; wins: number; raids: number; chests: number };
}

export interface Derived {
  atk: number;
  def: number;
  hp: number;
  crit: number;
  haste: number;
  power: number;
}

export interface LatLng {
  lat: number;
  lng: number;
}

export type SpotKind =
  'herrero' | 'alquimista' | 'taberna' | 'cofre' | 'monstruo' | 'rival' | 'incursion';

export interface Spot {
  key: string;
  kind: SpotKind;
  pos: LatLng;
  name: string;
  /** Seed for whatever is inside. */
  seed: number;
  rank: Rank;
  until: number;
  /** Shops only: false when the town has no such place on the map. */
  real?: boolean;
}

export type MonsterId =
  'lobo' | 'goblin' | 'arana' | 'golem' | 'orco' | 'espectro' | 'caballero' | 'dragon';

export interface Foe {
  name: string;
  level: number;
  hp: number;
  atk: number;
  boss: boolean;
  monster?: MonsterId;
  hunter?: { hero: Hero; equip: Partial<Record<Slot, Item>> };
}

export interface Encounter {
  kind: 'monstruo' | 'emboscada' | 'rival' | 'incursion';
  title: string;
  foes: Foe[];
  allies: { hero: Hero; equip: Partial<Record<Slot, Item>>; level: number }[];
  rank: Rank;
  seed: number;
  spotKey?: string;
  spotUntil?: number;
}

export interface Loot {
  xp: number;
  gold: number;
  essence: number;
  potions: number;
  items: Item[];
}
