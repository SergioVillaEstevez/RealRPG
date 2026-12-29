import { MONSTERS } from './data';
import { DUNGEONS, Layout } from './dungeon';
import { Encounter, Loot, MonsterId, Rank, Save } from './models';
import { weekId } from './quests';
import { hash, Rng } from './rng';
import { chestLoot, monsterFoe } from './rules';

export const TOWER_LEVEL = 25;
/** Floors that share a look, with their lord at the top. */
export const BLOCK = 10;

/** What changes in the tower each week. Those marked are also known by the fight itself. */
export const LAWS = {
  estalla: {
    name: 'Última chispa',
    icon: 'flame',
    color: '#ff8a3c',
    text: 'Los enemigos explotan un segundo después de caer. Apártate.',
  },
  coraza: {
    name: 'Coraza',
    icon: 'shield',
    color: '#9fc4ff',
    text: 'Casi no les haces daño hasta que logras un parry, una esquiva perfecta o los aturdes.',
  },
  sangre: {
    name: 'Sed de sangre',
    icon: 'drop',
    color: '#ff4f6d',
    text: 'Cada golpe que te dan les devuelve vida.',
  },
  prisa: {
    name: 'Sin aliento',
    icon: 'bolt',
    color: '#ffe05c',
    text: 'Los enemigos se mueven y atacan más rápido.',
  },
  cristal: {
    name: 'Cristal',
    icon: 'gem',
    color: '#c9a6ff',
    text: 'Haces mucho más daño, y también lo recibes.',
  },
  ayuno: {
    name: 'Ayuno',
    icon: 'potion',
    color: '#7fe08a',
    text: 'No puedes beber pociones, pero cada enemigo que cae te cura.',
  },
  manada: {
    name: 'Manada',
    icon: 'paw',
    color: '#ffb066',
    text: 'Hay un enemigo más en cada sala, y todos tienen menos vida.',
  },
} as const;
export type LawId = keyof typeof LAWS;
const LAW_IDS = Object.keys(LAWS) as LawId[];

/** Two each week, never the same pair twice in a row. */
export function lawsOf(week: string): [LawId, LawId] {
  const n = Math.round(Date.parse(week + 'T12:00:00Z') / 604_800_000);
  const pairs = LAW_IDS.flatMap((a, i) => LAW_IDS.slice(i + 1).map((b): [LawId, LawId] => [a, b]));
  // The step shares no factor with their number, so all of them come round.
  return pairs[(n * 8) % pairs.length];
}
/** Whole days until the next Monday. */
export const daysLeft = (d = new Date()) => 7 - ((d.getDay() + 6) % 7);

/* ---------- floors ---------- */
export const blockOf = (floor: number) => Math.floor((floor - 1) / BLOCK);
/** Look of the walls, and who lives there. */
export const themeOf = (floor: number) => (blockOf(floor) % DUNGEONS.length) as Rank;
export const isLord = (floor: number) => floor % BLOCK === 0;
export const floorLevel = (floor: number) => TOWER_LEVEL - 1 + floor;
/** From here on it grows faster than any level can. */
const steep = (floor: number, k: number) => k ** Math.max(0, floor - 30);

const LORDS: MonsterId[] = [
  'lobo',
  'arana',
  'minotauro',
  'espectro',
  'dragon',
  'demonio',
  'caballero',
  'golem',
  'serpiente',
  'fenix',
  'orco',
  'escorpion',
  'ent',
  'jabali',
  'goblin',
  'yeti',
  'momia',
  'gusano',
  'oso',
  'lagarto',
  'hongo',
  'murcielago',
];
export const lordOf = (floor: number) => LORDS[blockOf(floor) % LORDS.length];

function wave(floor: number, ids: MonsterId[], laws: readonly LawId[], n: number): Encounter {
  const level = floorLevel(floor);
  const lord = isLord(floor);
  const thin = laws.includes('manada') ? 0.75 : 1;
  const foes = ids.map((id, i) => {
    const boss = lord && !i;
    const f = monsterFoe(id, level, boss);
    f.hp = Math.round(f.hp * (boss ? 1.2 : 1.15 * thin) * steep(floor, 1.034));
    f.atk = Math.round(f.atk * (boss ? 1.5 : 1.35) * steep(floor, 1.032));
    return f;
  });
  return {
    kind: 'mazmorra',
    title: lord ? MONSTERS[ids[0]].boss : `Piso ${floor}`,
    foes,
    allies: [],
    rank: Math.min(5, Math.floor(floor / BLOCK)) as Rank,
    seed: hash(`torre${floor}.${n}`),
  };
}
/** Who waits on a floor, in the order they come. */
export function floorOf(floor: number, laws: readonly LawId[], seed = 0): Encounter[] {
  const rng = new Rng(hash(`piso${floor}`) ^ seed);
  const more = laws.includes('manada') ? 1 : 0;
  const some = (n: number) =>
    Array.from({ length: n }, () => rng.pick(DUNGEONS[themeOf(floor)].foes));
  if (isLord(floor)) return [wave(floor, [lordOf(floor), ...some(more)], laws, 0)];
  const k = floor % BLOCK;
  const first = wave(floor, some((k > 5 ? 3 : 2) + more), laws, 0);
  return k === 4 || k === 7 || k === 9 ? [first, wave(floor, some(2 + more), laws, 1)] : [first];
}

/* ---------- the climb ---------- */
export type Tower = NonNullable<Save['tower']>;
/** What is kept of the tower, with the board of the week clean if it is a new one. */
export function towerOf(s: Pick<Save, 'tower'>, week = weekId()): Tower {
  const t = s.tower ?? { best: 0, week, top: 0, paid: [] };
  return t.week === week ? t : { ...t, week, top: 0, paid: [] };
}
/** Floors one may start from: after each lord already beaten, or far below one's level. */
export function starts(best: number, level: number): number[] {
  const free = Math.floor((level - 8 - TOWER_LEVEL) / BLOCK) * BLOCK;
  const top = Math.max(Math.floor(best / BLOCK) * BLOCK, free, 0);
  return Array.from({ length: top / BLOCK + 1 }, (_, i) => i * BLOCK + 1);
}
/** The chest of a lord, once a week. */
export function prize(floor: number, cls: Parameters<typeof chestLoot>[3], seed: number): Loot {
  const rank = Math.min(5, 2 + Math.floor(floor / 15)) as Rank;
  const of = (n: number) => chestLoot(seed + n * 7919, rank, floorLevel(floor), cls, 'calma');
  const loot = of(0);
  // It never comes without a piece.
  for (let n = 1; !loot.items.length; n++) loot.items = of(n).items;
  loot.gold *= 3;
  loot.essence += 10 + floor;
  return loot;
}

/* ---------- the hall ---------- */
const HALF = 6;
const EDGE = 8;
/** Every floor is a single hall: one arrives from the south and leaves by the north. */
export function hall(): Layout {
  const c = EDGE + HALF;
  const width = c * 2 + 1;
  const tiles = new Uint8Array(width * width);
  for (let i = -HALF; i <= HALF; i++)
    for (let j = -HALF; j <= HALF; j++)
      if (Math.abs(i) + Math.abs(j) <= HALF * 2 - 3) tiles[(c + j) * width + c + i] = 1;
  const out = { x: c, z: c + HALF + 1 };
  return {
    bare: true,
    rooms: [{ kind: 'jefe', x: c, z: c, half: HALF, cut: true }],
    packs: [],
    chests: [],
    solids: [-1, 1].flatMap((s) =>
      [-3, 3].map((z) => ({ x: c + s * (HALF - 0.6), z: c + z, r: 0.45, kind: 'pilar' as const })),
    ),
    door: out,
    spring: out,
    exit: { x: c, z: c + HALF - 1.4 },
    portal: { x: c, z: c - HALF + 1.6 },
    width,
    depth: width,
    tiles,
  };
}
