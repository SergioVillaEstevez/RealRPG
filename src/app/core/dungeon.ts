import { MONSTERS, RAID_LEVEL } from './data';
import { Encounter, Loot, MonsterId, Rank, Run } from './models';
import type { Ground } from './realm';
import { Rng } from './rng';
import { chestLoot, dungeonPiece, monsterFoe } from './rules';

/** Bumped when the same seed starts giving a different map, so half finished runs are dropped. */
export const RUN_VERSION = 2;

export const DUNGEONS: { name: string; text: string; foes: MonsterId[]; boss: MonsterId }[] = [
  {
    name: 'Cueva de los colmillos',
    text: 'Huele a pelo mojado y a hueso viejo.',
    foes: ['lobo', 'goblin', 'jabali', 'murcielago'],
    boss: 'lobo',
  },
  {
    name: 'Bosque helado',
    text: 'Nadie recuerda la última primavera.',
    foes: ['lobo', 'arana', 'golem', 'serpiente', 'yeti'],
    boss: 'arana',
  },
  {
    name: 'Fortaleza roja',
    text: 'Los tambores no paran desde que se abrió.',
    foes: ['orco', 'escorpion', 'minotauro', 'momia'],
    boss: 'minotauro',
  },
  {
    name: 'Cripta esmeralda',
    text: 'Aquí las tumbas se abren desde dentro.',
    foes: ['arana', 'espectro', 'ent', 'hongo', 'lagarto'],
    boss: 'espectro',
  },
  {
    name: 'Fragua del dragón',
    text: 'El suelo quema a través de las botas.',
    foes: ['golem', 'escorpion', 'fenix', 'dragon', 'gusano'],
    boss: 'dragon',
  },
  {
    name: 'Trono del vacío',
    text: 'Quien se sienta en él no vuelve a levantarse.',
    foes: ['espectro', 'caballero', 'demonio'],
    boss: 'demonio',
  },
];

/** Holes in the ground, one kind for each region. */
export const CAVES: typeof DUNGEONS = [
  {
    name: 'Gruta del Eco',
    text: 'Di tu nombre bajito. Te lo devolverán varias voces.',
    foes: ['murcielago', 'goblin', 'hongo'],
    boss: 'murcielago',
  },
  {
    name: 'Garganta Helada',
    text: 'El río se paró a mitad de una caída y ahí sigue.',
    foes: ['yeti', 'murcielago', 'arana'],
    boss: 'yeti',
  },
  {
    name: 'Nido de Ámbar',
    text: 'Las paredes son lisas. Algo muy grande pasa por aquí a menudo.',
    foes: ['escorpion', 'momia', 'murcielago'],
    boss: 'gusano',
  },
  {
    name: 'Jardín sin Sol',
    text: 'Nada de lo que crece aquí ha visto nunca el cielo.',
    foes: ['hongo', 'lagarto', 'arana'],
    boss: 'hongo',
  },
  {
    name: 'Venas del Volcán',
    text: 'La roca late despacio. Es mejor no contar los latidos.',
    foes: ['golem', 'gusano', 'escorpion'],
    boss: 'golem',
  },
  {
    name: 'Geoda Viva',
    text: 'Una montaña hueca con el cristal por dentro.',
    foes: ['espectro', 'murcielago', 'golem'],
    boss: 'arana',
  },
];
export const placeOf = (r: Pick<Run, 'rank' | 'cave'>) => (r.cave ? CAVES : DUNGEONS)[r.rank];

/** Hunters a few levels short may already try. */
export const canEnter = (rank: Rank, level: number) => RAID_LEVEL[rank] <= level + 3;
/** Follows the hunter inside the range of its rank, so a low dungeon never catches up. */
export const dungeonLevel = (rank: Rank, level: number) =>
  Math.min(Math.max(level, rank ? RAID_LEVEL[rank] : 1), rank < 5 ? RAID_LEVEL[rank + 1] - 1 : 99);

/* ---------- map ---------- */
export type RoomKind = 'entrada' | 'sala' | 'llave' | 'fuente' | 'jefe';
export interface Room {
  kind: RoomKind;
  x: number;
  z: number;
  /** Tiles from the centre to the wall. */
  half: number;
  cut: boolean;
}
export interface Pack {
  room: number;
  x: number;
  z: number;
  monster: MonsterId;
  count: number;
  boss: boolean;
}
export interface Chest {
  room: number;
  x: number;
  z: number;
  kind: 'cofre' | 'llave' | 'jefe';
}
export interface Solid {
  x: number;
  z: number;
  r: number;
  kind: 'pilar' | 'fuente' | 'cofre' | 'veta';
}
export interface Layout {
  /** Nothing but the hall: neither door nor spring. */
  bare?: boolean;
  /** Dug by water: round walls, pools and veins, and no door. */
  cave?: boolean;
  veins?: { x: number; z: number; rare: boolean; seed: number }[];
  pools?: { x: number; z: number; r: number }[];
  rooms: Room[];
  packs: Pack[];
  chests: Chest[];
  solids: Solid[];
  /** Middle of the sealed door; it is three tiles wide. */
  door: { x: number; z: number };
  spring: { x: number; z: number };
  exit: { x: number; z: number };
  portal: { x: number; z: number };
  width: number;
  depth: number;
  /** 1 floor of a room, 2 floor of a corridor, 0 rock. One metre per tile. */
  tiles: Uint8Array;
}

/** Distance between room centres. */
const PITCH = 14;
const COLS = 3;
const MARGIN = 8;

const near = (a: { x: number; z: number }, b: { x: number; z: number }) =>
  Math.hypot(a.x - b.x, a.z - b.z);

/** Main road of four rooms and the boss at the top, with two dead ends: the key and the spring. */
function plan(rng: Rng) {
  for (;;) {
    const road = [{ c: rng.int(0, COLS - 1), r: 0 }];
    const used = new Set([`${road[0].c},0`]);
    while (road.length < 4) {
      const { c, r } = road[road.length - 1];
      const ways = [
        { c: c - 1, r },
        { c: c + 1, r },
        { c, r: r + 1 },
      ].filter((w) => w.c >= 0 && w.c < COLS && !used.has(`${w.c},${w.r}`));
      if (!ways.length) break;
      const w = rng.pick(ways);
      road.push(w);
      used.add(`${w.c},${w.r}`);
    }
    if (road.length < 4) continue;
    const last = road[3];
    const ends: { c: number; r: number; from: number }[] = [];
    for (const from of [1, rng.int(2, 3)]) {
      const { c, r } = road[from];
      const free = [
        { c: c - 1, r },
        { c: c + 1, r },
        { c, r: r + 1 },
        { c, r: r - 1 },
      ].filter(
        (w) => w.c >= 0 && w.c < COLS && w.r >= 0 && w.r <= last.r && !used.has(`${w.c},${w.r}`),
      );
      if (!free.length) break;
      const w = rng.pick(free);
      used.add(`${w.c},${w.r}`);
      ends.push({ ...w, from });
    }
    if (ends.length === 2) return { road, ends, boss: { c: last.c, r: last.r + 1 } };
  }
}

export function layout(seed: number, rank: Rank, level: number): Layout {
  const rng = new Rng(seed);
  const { road, ends, boss } = plan(rng);
  const width = (COLS - 1) * PITCH + MARGIN * 2 + 1;
  const depth = boss.r * PITCH + MARGIN * 2 + 1;
  const tiles = new Uint8Array(width * depth);
  const room = (kind: RoomKind, at: { c: number; r: number }, half: number): Room => ({
    kind,
    x: MARGIN + at.c * PITCH,
    z: depth - 1 - MARGIN - at.r * PITCH,
    half,
    cut: rng.next() < 0.5,
  });
  const rooms = [
    room('entrada', road[0], 3),
    ...road.slice(1).map((r) => room('sala', r, 4)),
    room('llave', ends[0], 3),
    room('fuente', ends[1], 3),
    room('jefe', boss, 5),
  ];
  const [KEY, SPRING, BOSS] = [4, 5, 6];
  const set = (x: number, z: number, v: number) => {
    if (!tiles[z * width + x]) tiles[z * width + x] = v;
  };
  for (const r of rooms)
    for (let i = -r.half; i <= r.half; i++)
      for (let j = -r.half; j <= r.half; j++)
        if (!r.cut || Math.abs(i) + Math.abs(j) <= r.half * 2 - 2) set(r.x + i, r.z + j, 1);
  const join = (a: Room, b: Room) => {
    for (let x = Math.min(a.x, b.x); x <= Math.max(a.x, b.x); x++)
      for (let z = Math.min(a.z, b.z); z <= Math.max(a.z, b.z); z++)
        for (let k = -1; k <= 1; k++)
          if (a.x === b.x) set(x + k, z, 2);
          else set(x, z + k, 2);
  };
  for (let i = 0; i < 3; i++) join(rooms[i], rooms[i + 1]);
  join(rooms[ends[0].from], rooms[KEY]);
  join(rooms[ends[1].from], rooms[SPRING]);
  join(rooms[3], rooms[BOSS]);

  const { foes, boss: chief } = DUNGEONS[rank];
  const pack = (i: number, count: number): Pack => ({
    room: i,
    x: rooms[i].x + rng.pick([-1, 1]),
    z: rooms[i].z - 1,
    monster: rng.pick(foes),
    count: level >= 4 ? count : 1,
    boss: false,
  });
  const chest = (i: number, kind: Chest['kind'], side = rng.pick([-1, 1])): Chest => ({
    room: i,
    x: rooms[i].x + side * 2,
    z: rooms[i].z - rooms[i].half + 1,
    kind,
  });
  const end = rooms[BOSS];
  const chests = [
    chest(rng.int(1, 3), 'cofre'),
    chest(SPRING, 'cofre'),
    chest(KEY, 'llave'),
    chest(BOSS, 'jefe', -1),
  ];
  const spring = { x: rooms[SPRING].x, z: rooms[SPRING].z };
  const pillars = rooms.flatMap((r) => {
    if (r.half < 4) return [];
    const zs = r.half === 5 ? [-3, 0, 3] : [-2, 2];
    return zs.flatMap((z) =>
      [-1, 1].map((s) => ({ x: r.x + s * (r.half - 1), z: r.z + z, r: 0.45 })),
    );
  });
  return {
    rooms,
    packs: [
      pack(1, 1),
      pack(2, rng.int(1, 2)),
      pack(3, 2),
      pack(KEY, 1),
      { room: BOSS, x: end.x, z: end.z - 1, monster: chief, count: 1, boss: true },
    ],
    chests,
    solids: [
      ...pillars.map((p) => ({ ...p, kind: 'pilar' as const })),
      { ...spring, r: 0.95, kind: 'fuente' },
      ...chests.map((c) => ({ x: c.x, z: c.z, r: 0.5, kind: 'cofre' as const })),
    ],
    door: { x: end.x, z: end.z + end.half + 1 },
    spring,
    exit: { x: rooms[0].x, z: rooms[0].z + 2 },
    portal: { x: end.x + 2, z: end.z - 3 },
    width,
    depth,
    tiles,
  };
}

/* ---------- moving around ---------- */
export const tileAt = (l: Layout, x: number, z: number) => {
  const [i, j] = [Math.round(x), Math.round(z)];
  return i < 0 || j < 0 || i >= l.width || j >= l.depth ? 0 : l.tiles[j * l.width + i];
};
const open = (l: Layout, x: number, z: number, sealed: boolean) =>
  tileAt(l, x, z) > 0 && !(sealed && Math.round(z) === l.door.z && Math.abs(x - l.door.x) < 1.6);

/** Moves a round body, sliding along whatever it touches. */
export function slide(
  l: Layout,
  at: { x: number; z: number },
  dx: number,
  dz: number,
  r: number,
  sealed: boolean,
): { x: number; z: number } {
  const free = (x: number, z: number) =>
    [-r, r].every((a) => [-r, r].every((b) => open(l, x + a, z + b, sealed)));
  let { x, z } = at;
  // Small steps, so a slow frame cannot jump over a wall.
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.2));
  for (let i = 0; i < n; i++) {
    if (free(x + dx / n, z)) x += dx / n;
    if (free(x, z + dz / n)) z += dz / n;
    for (const s of l.solids) {
      const d = Math.hypot(x - s.x, z - s.z);
      const gap = s.r + r - d;
      if (gap <= 0) continue;
      const [ux, uz] = d > 0.001 ? [(x - s.x) / d, (z - s.z) / d] : [0, 1];
      if (free(x + ux * gap, z + uz * gap)) [x, z] = [x + ux * gap, z + uz * gap];
      else return at;
    }
  }
  return { x, z };
}
/** Nothing but floor between two points. */
export function sees(
  l: Layout,
  a: { x: number; z: number },
  b: { x: number; z: number },
  sealed: boolean,
): boolean {
  const n = Math.ceil(near(a, b) * 2);
  for (let i = 0; i <= n; i++) {
    const k = n ? i / n : 0;
    if (!open(l, a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k, sealed)) return false;
  }
  return true;
}
/** The dungeon as ground to walk and fight on; `sealed` tells whether the door is still shut. */
export const groundOf = (l: Layout, sealed: () => boolean): Ground => ({
  height: () => 0,
  move: (at, dx, dz, r) => slide(l, at, dx, dz, r, sealed()),
  clear: (a, b) => sees(l, a, b, sealed()),
});

export function roomAt(l: Layout, x: number, z: number): number {
  return l.rooms.findIndex((r) => Math.max(Math.abs(x - r.x), Math.abs(z - r.z)) <= r.half + 0.5);
}

/* ---------- the run ---------- */
export function newRun(seed: number, rank: Rank, playerLevel: number): Run {
  const level = dungeonLevel(rank, playerLevel);
  const { x, z } = layout(seed, rank, level).rooms[0];
  return {
    v: RUN_VERSION,
    seed,
    rank,
    level,
    x,
    z,
    face: Math.PI,
    dead: [],
    opened: [],
    seen: [0],
    key: false,
    door: false,
    drunk: false,
  };
}
export const bossPack = (l: Layout) => l.packs.length - 1;
export const cleared = (l: Layout, run: Run) => run.dead.includes(bossPack(l));

/** The fight behind a group of monsters. */
export function packEncounter(l: Layout, run: Run, i: number): Encounter {
  const p = l.packs[i];
  const level = p.boss ? run.level + 1 : p.count > 1 ? Math.max(1, run.level - 2) : run.level;
  const foes = Array.from({ length: p.count }, () => monsterFoe(p.monster, level, p.boss));
  // Street bosses are meant for four hunters; here there is only one.
  if (p.boss) {
    foes[0].hp = Math.round(foes[0].hp * 0.6);
    foes[0].atk = Math.round(foes[0].atk * 0.9);
  }
  return {
    kind: 'mazmorra',
    title: p.boss ? MONSTERS[p.monster].boss : placeOf(run).name,
    foes,
    allies: [],
    rank: run.rank,
    seed: run.seed + i * 977,
    pack: i,
  };
}

/** What a chest holds: always the same for the same run. */
export function chestIn(
  l: Layout,
  run: Run,
  i: number,
  cls: Parameters<typeof chestLoot>[3],
): Loot {
  const best = l.chests[i].kind === 'jefe';
  const rank = Math.min(5, run.rank + (best ? 1 : 0)) as Rank;
  const of = (n: number) => chestLoot(run.seed + i * 131 + n * 7919, rank, run.level, cls, 'calma');
  const loot = of(0);
  // The last one never comes without a piece.
  for (let n = 1; best && !loot.items.length; n++) loot.items = of(n).items;
  const rng = new Rng(run.seed + i * 131 + 17);
  loot.items = loot.items.map((p) => dungeonPiece(rng, run.level, cls, run.rank, best, p.slot));
  if (best) loot.gold *= 3;
  return loot;
}
