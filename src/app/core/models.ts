import type { Arts } from './arts';
import type { Piece } from './build';
import type { ElementId } from './elements';
import type { SchoolId } from './fighters';
import type { Life } from './life';
import type { QuirkId } from './quirks';

export type ClassId = 'guerrero' | 'asesino' | 'mago' | 'tanque' | 'arquero' | 'sanador';
export type StatId = 'fuerza' | 'agilidad' | 'vitalidad' | 'inteligencia' | 'percepcion';
export type Slot = 'arma' | 'casco' | 'pecho' | 'guantes' | 'botas' | 'capa' | 'reliquia';
/** 0 = E, 1 = D, 2 = C, 3 = B, 4 = A, 5 = S */
export type Rank = 0 | 1 | 2 | 3 | 4 | 5;
export type Stats = Record<StatId, number>;

export interface Look {
  /** a = chico, b = chica */
  body: 'a' | 'b';
  hair: number;
  hairColor: string;
  /** Fringe of another style; without it, the one that belongs to `hair`. */
  fringe?: number;
  /** Second colour at the tips. */
  hairTip?: string;
  skin: string;
  aura: string;
  /** Missing in the first saves: falls back to the aura. */
  eyes?: string;
  /** Face pieces, by position in the lists of art/head.ts. */
  eyeShape?: number;
  nose?: number;
  jaw?: number;
  mouth?: number;
  /** Expression and mark of the face. */
  mood?: number;
  mark?: number;
  /** Which face, clothes and hair it is made of. Missing in the first saves: see `piecesFor`. */
  kit?: Kit;
  /** One among many: its paintings are smaller. */
  extra?: boolean;
  /** As tall as who is played, although it is one among many. */
  tall?: boolean;
  /** Colour of its clothes, when it is not their own. */
  cloth?: string;
  /** Colours of the other suit, the one for being someone else. */
  hero?: Costume;
  /** Wearing it right now. */
  masked?: boolean;
  /** One of the warriors of art/guise.ts, with everything that is theirs. */
  guise?: string;
}
/** What a hero hides in. */
export interface Costume {
  suit: string;
  cape: string;
  mask: string;
}
/** Positions in the lists of art/vroid.ts. */
export interface Kit {
  face: number;
  suit: number;
  hair: number;
  /** Belts, straps and bracers over the clothes. Missing in the first saves: the first of the list. */
  gear?: number;
}

export interface Item {
  id: string;
  slot: Slot;
  rank: Rank;
  level: number;
  plus: number;
  name: string;
  /** Weapons only: the role that comes with it. */
  cls?: ClassId;
  /** Picks between silhouettes of the same slot and rank. */
  variant: number;
  /** Weapons only, set by the smith. Without it the element comes from the id. */
  element?: ElementId;
  /** Dyed: only its cloth changes. */
  tint?: string;
}

export interface Hero {
  name: string;
  /** Nobody is only one thing: it is the role of the weapon in hand. */
  cls: ClassId;
  look: Look;
}

/** A fallen monster that now follows the player. */
export interface Shadow {
  key: string;
  monster: MonsterId;
  boss: boolean;
  name: string;
  rank: Rank;
}

/** Those that answer a wish. */
export type WarriorId = 'rhaz' | 'nivara' | 'zharek' | 'vespera' | 'solarion' | 'korvus';
/** One that has answered, and that one can turn into. */
export interface Spirit {
  id: WarriorId;
  /** Times it has come: each of them makes it stronger. */
  n: number;
}
/** Wishes made since the last time that somebody of each kind came. */
export interface Hopes {
  legend: number;
  myth: number;
}

/** A board of missions: its goals count from the numbers in `base`. */
export interface Round {
  id: string;
  picks: string[];
  base: Record<string, number>;
  claimed: string[];
}
export type CountId =
  | 'duels'
  | 'ambushes'
  | 'flawless'
  | 'gold'
  | 'pieces'
  | 'legends'
  | 'forged'
  | 'upgrades'
  | 'bestPlus'
  | 'infused'
  | 'potions'
  | 'meals'
  | 'dismantled'
  | 'quests'
  | 'days'
  | 'raidRank'
  | 'dungeons'
  | 'rifts'
  | 'uniques'
  | 'shadows'
  | 'camps'
  | 'wishes'
  | 'shifts';

export interface Save {
  v: 1;
  hero: Hero;
  level: number;
  xp: number;
  points: number;
  stats: Stats;
  /** The gift one was born with, what practice has made of it, and the two techniques at hand.
   * Characters from before the gifts have none, and fight with weapons. */
  quirk?: QuirkId;
  mastery?: Record<string, number>;
  moves?: [number, number];
  /** The natures that the breath takes, and the art at hand. */
  arts?: Arts;
  /** The other life: trade, farm and secret. */
  life?: Life;
  /** Ranks bought in the skill tree, by node. */
  skills?: Record<string, number>;
  /** Speciality chosen for each role, and the creatures they have bound. */
  specs?: Partial<Record<ClassId, string>>;
  shadows?: Shadow[];
  squad?: string[];
  /** The spirits that have answered a wish, and the one at hand. */
  spirits?: Spirit[];
  form?: string;
  /** Skills in the two fight buttons with each weapon. */
  loadouts?: Partial<Record<ClassId, string[]>>;
  /** One weapon of each kind has already been handed out. */
  arsenal?: boolean;
  /** Weapons put away while the game has none. */
  rack?: Item[];
  /** Roles one has awakened. Characters from before had them all, and have none written. */
  roles?: ClassId[];
  gold: number;
  essence: number;
  /** What wishes cost, how they are going, and the last day that brought its own. */
  gems?: number;
  hopes?: Hopes;
  gift?: string;
  potions: number;
  /** Fraction of max health, 0..1 */
  hp: number;
  equip: Partial<Record<Slot, Item>>;
  bag: Item[];
  /** World spots already used -> timestamp when the entry can be forgotten. */
  used: Record<string, number>;
  /** XP bonus from the tavern, until this timestamp. */
  fedUntil: number;
  /** Only in old saves, from before the boards. */
  daily?: { date: string; walk: number; wins: number; chests: number };
  rounds?: { day: Round; week: Round };
  counts?: Partial<Record<CountId, number>>;
  /** Pieces seen and monsters beaten; leaders end in *. */
  codex?: { items: string[]; kills: Record<string, number> };
  /** Story missions already paid. */
  story?: string[];
  /** Achievement tiers already paid. */
  feats?: Record<string, number>;
  /** Achievement whose title is worn. */
  title?: string;
  /** Test mode: everything unlocked and within reach. */
  dev?: boolean;
  /** Dungeon left halfway. */
  run?: Run;
  /** How one last went out to play. */
  mode?: 'real' | 'virtual';
  /** Place in the virtual world, and towns whose crystal has been touched. */
  realm?: { x: number; z: number; face: number; towns: number[]; map?: number };
  /** Mounts won, and the one in use. */
  mounts?: string[];
  mount?: string;
  /** What has been found or done once: towers, ruins, pages, uniques. */
  finds?: string[];
  mats?: Partial<Record<MatId, number>>;
  /** Until when each brew lasts. */
  /** What has been put up in the virtual world. */
  built?: Piece[];
  brews?: Partial<Record<'atk' | 'def' | 'ward', number>>;
  /** Place in the tale of the virtual world, and how much of the step is done. */
  tale?: { step: number; n: number };
  /** Errands of the day, by their id: how much is done, or -1 once paid. */
  errands?: { day: number; list: Record<string, number> };
  home?: { stands: (Item | null)[]; store: Item[] };
  /** Highest floor ever and this week, lords already paid this week, and the climb left halfway. */
  tower?: { best: number; week: string; top: number; paid: number[]; floor?: number };
  /** Of the Seven: those beaten, the power at hand, when the next one may come and whose mark one
   * carries since the last defeat. */
  seven?: { won: number[]; boon?: number; next?: number; mark?: { by: number; until: number } };
  /** Passed the exam; the rest comes once the monarch has been chosen. */
  monarch?: { id?: string; level: number; xp: number; paths: Record<string, number> };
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
  | 'lobo'
  | 'goblin'
  | 'arana'
  | 'golem'
  | 'orco'
  | 'espectro'
  | 'caballero'
  | 'dragon'
  | 'jabali'
  | 'escorpion'
  | 'minotauro'
  | 'serpiente'
  | 'ent'
  | 'fenix'
  | 'demonio'
  | 'murcielago'
  | 'hongo'
  | 'oso'
  | 'lagarto'
  | 'yeti'
  | 'momia'
  | 'gusano';

export interface Foe {
  name: string;
  level: number;
  hp: number;
  atk: number;
  boss: boolean;
  monster?: MonsterId;
  hunter?: { hero: Hero; equip: Partial<Record<Slot, Item>> };
  /** Fights with fists and legs, as the hunter does: where it learnt. */
  school?: SchoolId;
}

export interface Encounter {
  kind: 'monstruo' | 'emboscada' | 'rival' | 'incursion' | 'mazmorra';
  title: string;
  foes: Foe[];
  allies: { hero: Hero; equip: Partial<Record<Slot, Item>>; level: number }[];
  rank: Rank;
  seed: number;
  spotKey?: string;
  spotUntil?: number;
  /** Dungeons only: which group of monsters this is. */
  pack?: number;
  /** Met in the virtual world, where one goes back to afterwards. */
  world?: boolean;
  /** One of the unique monsters of that world. */
  unique?: number;
  /** One of the best with fists and legs: its place in MASTERS. */
  master?: number;
  /** After dark there is more to win. */
  night?: boolean;
  /** One of the Seven. */
  legend?: number;
}
export type MatId =
  | 'madera'
  | 'piedra'
  | 'hierba'
  | 'escudo'
  | 'flor'
  | 'hierro'
  | 'cristal'
  | 'diamante'
  | 'pez'
  | 'dorado';

/** A dungeon being explored. The map itself comes from the seed. */
export interface Run {
  v: number;
  seed: number;
  rank: Rank;
  level: number;
  x: number;
  z: number;
  face: number;
  /** Indexes of beaten groups, opened chests and visited rooms. */
  dead: number[];
  opened: number[];
  seen: number[];
  key: boolean;
  door: boolean;
  /** The spring heals once. */
  drunk: boolean;
  /** A cave: nothing is locked, and there are veins to work on. */
  cave?: boolean;
  /** One of those in the mountains, that go much further down. */
  deep?: boolean;
  mined?: number[];
  /** Rift of the virtual world it was entered by; it closes with the boss. */
  rift?: { key: string; until: number };
}

export interface Loot {
  xp: number;
  gold: number;
  essence: number;
  potions: number;
  items: Item[];
  gems?: number;
}
