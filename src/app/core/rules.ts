import {
  ARMS,
  CLASSES,
  HUNTER_NAMES,
  HUNTER_TITLES,
  itemName,
  MONSTERS,
  RAID_LEVEL,
  SLOTS,
} from './data';
import {
  ClassId,
  Derived,
  Encounter,
  Foe,
  Hero,
  Look,
  Item,
  Loot,
  MonsterId,
  Rank,
  Slot,
  Spot,
  Stats,
} from './models';
import { Rng } from './rng';
import { Bonus, noBonus } from './skills';

export const xpNeeded = (level: number) => Math.round(70 * Math.pow(level, 1.45));
export const hunterRank = (level: number): Rank =>
  (level >= 45
    ? 5
    : level >= 32
      ? 4
      : level >= 22
        ? 3
        : level >= 14
          ? 2
          : level >= 7
            ? 1
            : 0) as Rank;

const SHARE: Record<Slot, { atk: number; def: number; hp: number; crit: number }> = {
  arma: { atk: 1, def: 0, hp: 0, crit: 0 },
  casco: { atk: 0, def: 0.5, hp: 1.5, crit: 0 },
  pecho: { atk: 0, def: 1, hp: 3, crit: 0 },
  guantes: { atk: 0.15, def: 0.35, hp: 0, crit: 0.03 },
  botas: { atk: 0, def: 0.4, hp: 1, crit: 0.02 },
  capa: { atk: 0, def: 0.25, hp: 2, crit: 0.02 },
  reliquia: { atk: 0.25, def: 0, hp: 0, crit: 0.05 },
};

export function itemStats(item: Item) {
  const base = (6 + item.level * 1.6) * (1 + item.rank * 0.28) * (1 + item.plus * 0.1);
  const s = SHARE[item.slot];
  return {
    atk: Math.round(base * s.atk),
    def: Math.round(base * s.def),
    hp: Math.round(base * s.hp),
    crit: s.crit * (1 + item.rank * 0.4),
  };
}
export const itemPower = (item: Item) => {
  const s = itemStats(item);
  return Math.round(s.atk * 4 + s.def * 3 + s.hp * 0.6 + s.crit * 200);
};

/** What the best attribute is worth with a weapon that asks for another. */
const OTHER_HAND = 0.85;

export function derive(
  cls: ClassId,
  level: number,
  stats: Stats,
  equip: Partial<Record<Slot, Item>>,
  bonus: Bonus = noBonus(),
): Derived {
  const def = CLASSES[cls];
  const d = {
    // Strength is of some use to a mage too, but not as much as brains.
    atk:
      Math.max(
        stats[def.main],
        Math.max(stats.fuerza, stats.agilidad, stats.inteligencia) * OTHER_HAND,
      ) * 1.5,
    def: stats.vitalidad * 0.8,
    hp: 180 + stats.vitalidad * 13 + level * 14,
    crit: 0.04 + stats.percepcion * 0.0045,
    haste: 1 + stats.agilidad * 0.006,
  };
  for (const item of Object.values(equip)) {
    if (!item) continue;
    const s = itemStats(item);
    d.atk += s.atk;
    d.def += s.def;
    d.hp += s.hp;
    d.crit += s.crit;
  }
  // Bare hands harden with the levels, and the body puts the rest. A good weapon still wins.
  if (!equip.arma) {
    const rank = hunterRank(level) as Rank;
    d.atk =
      Math.max(stats.fuerza, stats.agilidad, stats.inteligencia) * 1.5 +
      itemStats({ slot: 'arma', rank, level, plus: 0 } as Item).atk;
  }
  d.atk *= 1 + bonus.atk;
  d.def *= 1 + bonus.def;
  d.hp *= 1 + bonus.hp;
  d.haste *= 1 + bonus.haste;
  d.crit = Math.min(d.crit + bonus.crit, 0.75);
  return {
    atk: Math.round(d.atk),
    def: Math.round(d.def),
    hp: Math.round(d.hp),
    crit: d.crit,
    haste: d.haste,
    power: Math.round(d.atk * 5 * d.haste * (1 + d.crit) + d.def * 3 + d.hp * 0.6),
  };
}

export function rollItem(rng: Rng, level: number, cls: ClassId, minRank = 0, slot?: Slot): Item {
  const lucky = Math.min(level, 50) / 50;
  const rank = Math.max(
    minRank,
    rng.weighted([
      50 - lucky * 40,
      28,
      13 + lucky * 10,
      6 + lucky * 10,
      2.4 + lucky * 7,
      0.6 + lucky * 4,
    ]),
  ) as Rank;
  const s = slot ?? rng.pick(SLOTS).id;
  const variant = rng.int(0, 8);
  return {
    id: Math.floor(rng.next() * 1e12).toString(36) + Date.now().toString(36),
    slot: s,
    rank,
    level: Math.max(1, level + rng.int(-1, 1)),
    plus: 0,
    variant,
    name: itemName(s, rank, variant, cls),
    ...(s === 'arma' ? { cls } : {}),
  };
}

/** What is found by chance: armour of any kind, and weapons of any role. */
export function rollLoot(rng: Rng, level: number, cls: ClassId, minRank = 0, slot?: Slot): Item {
  const item = rollItem(rng, level, cls, minRank, slot);
  if (item.slot !== 'arma' || rng.next() < 0.4) return item;
  const other = rng.pick(Object.keys(CLASSES) as ClassId[]);
  return { ...item, cls: other, name: itemName('arma', item.rank, item.variant, other) };
}

/** Out of a dungeon come pieces of its rank. Very, very seldom, one of the highest. */
export const MIRACLE = [0.0008, 0.0015, 0.003, 0.006, 0.02, 1] as const;
export function dungeonPiece(
  rng: Rng,
  level: number,
  cls: ClassId,
  own: Rank,
  lord = false,
  slot?: Slot,
): Item {
  const item = rollLoot(rng, level, cls, 0, slot);
  // Whoever rules the place keeps the best.
  const rank: Rank = rng.next() < MIRACLE[own] * (lord ? 4 : 1) ? 5 : own;
  return { ...item, rank, name: itemName(item.slot, rank, item.variant, item.cls ?? cls) };
}

/** One weapon of each kind, as good as what someone of that level would have at hand. */
export function arsenal(level: number, rank: Rank, own: ClassId[]): Item[] {
  return (Object.keys(CLASSES) as ClassId[])
    .filter((c) => !own.includes(c))
    .map((c) => ({
      id: `arsenal-${c}`,
      slot: 'arma',
      rank,
      level,
      plus: 0,
      variant: 0,
      name: itemName('arma', rank, 0, c),
      cls: c,
    }));
}

/** What would have been a weapon, for those who have no use for one: a piece of armour. */
export function disarmed(item: Item): Item {
  if (item.slot !== 'arma') return item;
  const { cls: _, element: __, ...rest } = item;
  const slot = (['pecho', 'guantes', 'botas', 'casco'] as const)[(item.variant + item.level) % 4];
  return { ...rest, slot, name: itemName(slot, item.rank, item.variant, 'guerrero') };
}
export function starterGear(cls: ClassId): Partial<Record<Slot, Item>> {
  const make = (slot: Slot): Item => ({
    id: 'inicio-' + slot,
    slot,
    rank: 0,
    level: 1,
    plus: 0,
    variant: 0,
    name: itemName(slot, 0, 0, cls),
    ...(slot === 'arma' ? { cls } : {}),
  });
  return { arma: make('arma'), pecho: make('pecho'), botas: make('botas') };
}

/* ---------- forge ---------- */
export const MAX_PLUS = 10;
export const upgradeCost = (item: Item) => ({
  gold: 35 * (item.rank + 1) * (item.plus + 1),
  essence: (item.rank + 1) * (1 + Math.floor(item.plus / 2)),
});
export const upgradeChance = (item: Item) =>
  [1, 1, 1, 1, 1, 0.8, 0.65, 0.5, 0.4, 0.3][item.plus] ?? 0;
export const dismantleValue = (item: Item) => (item.rank + 1) * 2 + item.plus;
export const forgeCost = (level: number) => ({ gold: 120 + level * 15, essence: 12 });
export const infuseCost = (item: Item) => ({
  gold: 60 * (item.rank + 1),
  essence: 4 * (item.rank + 1),
});
export const respecCost = (level: number) => 40 + level * 20;
export const potionCost = (level: number) => 20 + level * 4;

/* ---------- encounters ---------- */
function monsterFor(rng: Rng, level: number): MonsterId {
  const ids = (Object.keys(MONSTERS) as MonsterId[]).filter(
    (m) => MONSTERS[m].minLevel <= level + 1,
  );
  // Prefer the ones recently unlocked so the bestiary keeps moving.
  return ids[rng.weighted(ids.map((_, i) => 1 + i * 0.5))];
}
export function monsterFoe(id: MonsterId, level: number, boss = false): Foe {
  return {
    name: boss ? MONSTERS[id].boss : MONSTERS[id].name,
    monster: id,
    level,
    boss,
    // Grows with the skill tree, or high level fights would end in two hits.
    hp: Math.round((420 + level * 235) * (1 + Math.min(level, 50) * 0.022) * (boss ? 4.5 : 1)),
    atk: Math.round((44 + level * 12) * (1 + Math.min(level, 50) * 0.006) * (boss ? 1.25 : 1)),
  };
}
export function randomHunter(rng: Rng, level: number, cls?: ClassId) {
  const c = cls ?? rng.pick(Object.keys(CLASSES) as ClassId[]);
  const body = rng.next() < 0.5 ? 'a' : 'b';
  const hero: Hero = {
    name: rng.pick(HUNTER_NAMES[body]),
    cls: c,
    look: {
      body,
      hair: rng.pick(HAIR_FOR[body]),
      hairTip: rng.next() < 0.2 ? rng.pick(HAIR_COLORS) : undefined,
      hairColor: rng.pick(HAIR_COLORS),
      skin: rng.pick(SKINS),
      aura: rng.pick(AURAS),
      eyes: rng.pick(EYES),
      eyeShape: rng.int(0, 5),
      nose: rng.int(0, 4),
      mouth: rng.int(0, 7),
      mood: rng.int(0, 5),
      mark: rng.next() < 0.5 ? rng.int(1, 7) : 0,
      extra: true,
    },
  };
  const equip: Partial<Record<Slot, Item>> = {};
  for (const { id } of SLOTS)
    if (id === 'arma' || rng.next() < 0.45 + level * 0.02)
      equip[id] = rollItem(rng, level, c, 0, id);
  if (!ARMS) delete equip.arma;
  hero.look.jaw = rng.int(0, 7);
  return { hero, equip };
}
/** Styles that suit each body best, first one by default. Players can pick any. */
export const HAIR_FOR = {
  a: [0, 8, 4, 2, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19],
  b: [6, 1, 3, 5, 7, 11, 12, 16, 18],
};
export const HAIR_COLORS = [
  '#14131c',
  '#e9eef7',
  '#5b3420',
  '#d8a742',
  '#a3202f',
  '#3557c9',
  '#7a3fd1',
  '#1f8f7b',
  '#ff8fc4',
  '#ff6a2b',
  '#39c6e8',
  '#8b93a7',
  '#cdb5f2',
  '#3f8a45',
  '#33211a',
];
export const SKINS = ['#ffe0cc', '#f2c4a0', '#d99f72', '#a86f48', '#704428'];
export const EYES = [
  '#7a5cff',
  '#2f9bff',
  '#ff3f5a',
  '#e8a020',
  '#23c97e',
  '#e85bc0',
  '#8a5a3a',
  '#8fa3b8',
];
export const AURAS = ['#7a5cff', '#3fb6ff', '#ff4766', '#ffb13d', '#3dffa8', '#ff6bd6'];

export function fieldEncounter(seed: number, playerLevel: number, ambush: boolean): Encounter {
  const rng = new Rng(seed);
  const level = Math.max(1, playerLevel + rng.int(-2, 1));
  const n = ambush && playerLevel >= 4 ? rng.int(1, 2) : 1;
  const foes = Array.from({ length: n }, () =>
    monsterFoe(monsterFor(rng, level), n > 1 ? Math.max(1, level - 2) : level),
  );
  return {
    kind: ambush ? 'emboscada' : 'monstruo',
    title: ambush ? 'Emboscada' : foes[0].name,
    foes,
    allies: [],
    rank: hunterRank(level),
    seed,
  };
}

export function rivalEncounter(seed: number, playerLevel: number): Encounter {
  const rng = new Rng(seed);
  const level = Math.max(1, playerLevel + rng.int(-1, 2));
  const h = randomHunter(rng, level);
  const name = `${h.hero.name}, ${rng.pick(HUNTER_TITLES)}`;
  const base = monsterFoe('goblin', level);
  return {
    kind: 'rival',
    title: name,
    rank: hunterRank(level),
    seed,
    allies: [],
    foes: [
      {
        name,
        level,
        boss: false,
        hunter: h,
        hp: Math.round(base.hp * 1.5),
        atk: Math.round(base.atk * 1.1),
      },
    ],
  };
}

export function raidEncounter(spot: Spot, playerLevel: number): Encounter {
  const rng = new Rng(spot.seed);
  const level = RAID_LEVEL[spot.rank] + rng.int(0, 2);
  const boss = monsterFor(rng, level + 2);
  const guard = monsterFor(rng, level);
  const roles: ClassId[] = [
    'tanque',
    'sanador',
    rng.pick(['mago', 'arquero', 'asesino', 'guerrero'] as ClassId[]),
  ];
  const names = new Set<string>();
  return {
    kind: 'incursion',
    title: spot.name,
    rank: spot.rank,
    seed: spot.seed,
    foes: [monsterFoe(guard, level), monsterFoe(guard, level), monsterFoe(boss, level + 1, true)],
    allies: roles.map((c) => {
      const l = Math.max(1, Math.min(level, playerLevel + 2) + rng.int(-1, 1));
      const h = randomHunter(rng, l, c);
      while (names.has(h.hero.name)) h.hero.name = rng.pick(HUNTER_NAMES[h.hero.look.body]);
      names.add(h.hero.name);
      return { ...h, level: l };
    }),
  };
}

export function rewards(
  enc: Encounter,
  cls: ClassId,
  playerLevel: number,
  zone: ZoneId,
  seed: number,
): Loot {
  const rng = new Rng(seed);
  const loot: Loot = { xp: 0, gold: 0, essence: 0, potions: 0, items: [] };
  for (const f of enc.foes) {
    // Farming much weaker enemies pays less.
    const gap = Math.max(0.2, Math.min(1.4, 1 + (f.level - playerLevel) * 0.08));
    const k = f.boss ? 5 : f.hunter ? 1.8 : 1;
    loot.xp += Math.round((24 + f.level * 9) * k * gap);
    loot.gold += Math.round((10 + f.level * 4) * k * rng.range(0.8, 1.3));
    loot.essence += f.boss ? 6 + enc.rank * 4 : rng.int(0, 2);
  }
  if (enc.night) {
    loot.xp = Math.round(loot.xp * 1.3);
    loot.gold = Math.round(loot.gold * 1.4);
    loot.essence += 2;
  }
  const top = enc.foes[enc.foes.length - 1].level;
  if (enc.kind === 'incursion') {
    loot.items.push(
      dungeonPiece(rng, top, cls, enc.rank, true),
      dungeonPiece(rng, top, cls, enc.rank, true),
    );
    loot.potions += 1;
  } else if (enc.pack !== undefined) {
    const lord = enc.foes.some((f) => f.boss);
    if (lord || rng.next() < 0.4) loot.items.push(dungeonPiece(rng, top, cls, enc.rank, lord));
  } else if (enc.legend !== undefined) {
    // Of each of the Seven, two pieces of the highest.
    loot.items.push(
      dungeonPiece(rng, top, cls, 5, true, 'arma'),
      dungeonPiece(rng, top, cls, 5, true),
    );
    loot.gold *= 6;
    loot.essence += 120;
  } else if (enc.unique !== undefined || enc.master !== undefined) {
    loot.items.push(rollLoot(rng, top, cls, Math.min(5, enc.rank + 1)));
  } else if (
    rng.next() < (enc.kind === 'rival' ? (enc.world ? 0.5 : 0.8) : enc.night ? 0.5 : 0.32)
  ) {
    loot.items.push(
      rollLoot(rng, top, cls, enc.night ? 1 : 0, zone === 'armas' ? 'arma' : undefined),
    );
  }
  if (rng.next() < 0.18) loot.potions += 1;
  const gems = gemsOf(enc);
  return { ...applyZone(loot, zone), ...(gems && { gems }) };
}
/** Only those who rule something keep gems. */
export function gemsOf(enc: Encounter): number {
  if (enc.legend !== undefined) return 200;
  if (enc.unique !== undefined) return 30 + enc.rank * 6;
  if (enc.master !== undefined) return 20 + enc.rank * 4;
  if (!enc.foes.some((f) => f.boss)) return 0;
  if (enc.kind === 'incursion') return 25 + enc.rank * 5;
  return enc.pack !== undefined ? 15 + enc.rank * 5 : 4 + enc.rank * 2;
}

export function chestLoot(
  seed: number,
  rank: Rank,
  level: number,
  cls: ClassId,
  zone: ZoneId,
): Loot {
  const rng = new Rng(seed);
  return applyZone(
    {
      xp: 12 + level * 4,
      gold: Math.round((25 + level * 6) * (1 + rank * 0.4) * rng.range(0.8, 1.4)),
      essence: 1 + rank * 2 + rng.int(0, 2),
      potions: rng.next() < 0.4 ? 1 : 0,
      items:
        rng.next() < 0.55 + rank * 0.15
          ? [rollLoot(rng, level, cls, rank, zone === 'armas' ? 'arma' : undefined)]
          : [],
    },
    zone,
  );
}

/* ---------- zones ---------- */
export type ZoneId = 'armas' | 'tesoro' | 'caza' | 'calma';
export const ZONES: Record<ZoneId, { name: string; text: string; color: string }> = {
  armas: {
    name: 'Cementerio de guerreros',
    text: 'Solo quedaron sus armaduras, y son para ti',
    color: '#ff7a5c',
  },
  tesoro: { name: 'Ruinas doradas', text: 'El doble de oro y más cofres', color: '#ffc94d' },
  caza: {
    name: 'Coto de sombras',
    text: 'Más emboscadas y un 30% más de experiencia',
    color: '#a477ff',
  },
  calma: {
    name: 'Distrito vigilado',
    text: 'Pocas emboscadas. Te curas más rápido andando',
    color: '#58c7ff',
  },
};
function applyZone(loot: Loot, zone: ZoneId): Loot {
  if (zone === 'tesoro') loot.gold *= 2;
  if (zone === 'caza') loot.xp = Math.round(loot.xp * 1.3);
  return loot;
}

/** The one who wears the face of the player: the same, without blood in it. */
export const pale = (look: Look): Look => ({
  ...look,
  hairColor: '#e8ebff',
  hairTip: undefined,
  skin: '#c3bfd2',
  aura: '#ff2b4a',
  eyes: '#ff2b4a',
  mood: 0,
  mark: 0,
});

const WOMEN =
  /^(Capitana|Hermana|Exploradora|Madre|Centinela|Molinera|Abuela|Regatera|Raicera|Fundidora|Niña|Pía)/;
/** A neighbour of the virtual world: always the same one for the same name, with the face in view. */
export function neighbour(name: string, level: number, as?: 'a' | 'b') {
  const rng = new Rng(name.length * 977 + name.charCodeAt(0));
  const child = name.startsWith('Niña');
  const guard = /^(Capitana|Centinela|Vigía)/.test(name);
  const { hero, equip: worn } = randomHunter(rng, level, guard ? 'tanque' : undefined);
  const { look } = hero;
  const body = as ?? (WOMEN.test(name) ? 'b' : 'a');
  look.hair = rng.pick(HAIR_FOR[body].slice(0, 5));
  look.body = child ? 'a' : body;
  if (/^(Abuel|Madre|Veterano)/.test(name)) {
    look.hairColor = '#d8dbe6';
    look.hairTip = undefined;
  }
  // In a town only those who guard it, or hide in it, go armed. The rest wear plain clothes.
  const equip: typeof worn =
    guard || name === 'El Encapuchado' ? { ...worn, casco: undefined } : {};
  return { hero, equip, size: child ? 0.8 : 1 };
}
