import { CAVES, dungeonLevel, layout, Layout, Pack, Room, RUN_VERSION, tileAt } from './dungeon';
import { Rank, Run } from './models';
import { Rng } from './rng';

interface Spot {
  x: number;
  z: number;
}
const W = 47;
const EDGE = 5;
const gap = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

/**
 * A cave dug by water: chambers without corners, joined by tunnels that wind. Nothing is locked.
 * Those of the mountains are `deep`: more chambers on the way, and more to find by getting lost.
 */
export function cavern(seed: number, rank: Rank, level: number, deep = false): Layout {
  const rng = new Rng(seed);
  /** Chambers on the way to the bottom. */
  const ROAD = deep ? 8 : 5;
  const D = deep ? 138 : 92;
  const tiles = new Uint8Array(W * D);
  const dig = (x: number, z: number, r: number, v: number, rag = 0) => {
    const [a, b] = [rng.range(0, 6), rng.range(0, 6)];
    for (let j = Math.floor(z - r - 1); j <= z + r + 1; j++)
      for (let i = Math.floor(x - r - 1); i <= x + r + 1; i++) {
        if (i < EDGE - 2 || j < EDGE - 2 || i > W - EDGE + 1 || j > D - EDGE + 1) continue;
        const t = Math.atan2(j - z, i - x);
        const edge = r * (1 - rag * (0.5 + 0.3 * Math.sin(t * 3 + a) + 0.2 * Math.sin(t * 5 + b)));
        if (Math.hypot(i - x, j - z) <= edge && !tiles[j * W + i]) tiles[j * W + i] = v;
      }
  };
  // The road goes from one side to the other as it climbs.
  const rooms: Room[] = [];
  const room = (kind: Room['kind'], x: number, z: number, half: number) => {
    rooms.push({ kind, x: Math.round(x), z: Math.round(z), half, cut: false });
    return rooms[rooms.length - 1];
  };
  let side = rng.pick([-1, 1]);
  let z = D - 11;
  for (let i = 0; i < ROAD; i++) {
    const wide = i === 0 ? 5 : rng.int(5, 7);
    room(i ? 'sala' : 'entrada', W / 2 + side * rng.range(5, 11), z, wide);
    side = -side;
    z -= rng.range(13, 15.5);
  }
  const boss = room('jefe', W / 2 + side * rng.range(0, 4), z - 1, 8);
  // Nooks on the free side of a chamber: treasure, water and more treasure.
  const nooks = (deep ? [1, 2, 3, 5, 6, 7] : [1, 2, 3]).map((n) => {
    const r = rooms[n];
    const away = r.x < W / 2 ? 1 : -1;
    return {
      from: n,
      at: room(
        n === 2 ? 'fuente' : 'sala',
        W / 2 + away * rng.range(11, 14),
        r.z + rng.range(-2, 2),
        4,
      ),
    };
  });
  for (const r of rooms) dig(r.x, r.z, r.half, 1, r.kind === 'jefe' ? 0.18 : 0.42);
  const tunnel = (a: Spot, b: Spot, r: number) => {
    const bow = rng.range(-1, 1) * 4.5;
    const d = gap(a, b);
    const [nx, nz] = [-(b.z - a.z) / d, (b.x - a.x) / d];
    const n = Math.ceil(d * 1.5);
    for (let i = 0; i <= n; i++) {
      const k = i / n;
      const off = Math.sin(k * Math.PI) * bow + Math.sin(k * Math.PI * 2) * bow * 0.35;
      dig(
        a.x + (b.x - a.x) * k + nx * off,
        a.z + (b.z - a.z) * k + nz * off,
        r + Math.sin(i * 0.9) * 0.3,
        2,
      );
    }
  };
  for (let i = 0; i < ROAD - 1; i++) tunnel(rooms[i], rooms[i + 1], 1.9);
  tunnel(rooms[ROAD - 1], boss, 2.2);
  nooks.forEach((n) => tunnel(rooms[n.from], n.at, 1.6));
  // Loose stones in the middle of a tunnel are gone: they only get in the way.
  for (let j = 1; j < D - 1; j++)
    for (let i = 1; i < W - 1; i++) {
      if (tiles[j * W + i]) continue;
      const near = [-1, 1, -W, W].filter((k) => tiles[j * W + i + k]).length;
      if (near >= 3) tiles[j * W + i] = 2;
    }

  const taken: (Spot & { r: number })[] = [];
  const map = { tiles, width: W, depth: D } as Layout;
  /** A free place in a chamber, with floor all around it. */
  const place = (r: Room, clear: number, from: number, to: number): Spot => {
    for (let t = 0; t < 400; t++) {
      const [a, d] = [rng.range(0, 6.283), r.half * rng.range(from, to) * (1 - t / 900)];
      const p = {
        x: Math.round((r.x + Math.cos(a) * d) * 2) / 2,
        z: Math.round((r.z + Math.sin(a) * d) * 2) / 2,
      };
      const floor = [-1, 0, 1].every((i) => [-1, 0, 1].every((j) => tileAt(map, p.x + i, p.z + j)));
      if (!floor || taken.some((q) => gap(p, q) < q.r + clear)) continue;
      taken.push({ ...p, r: clear });
      return p;
    }
    return { x: r.x, z: r.z };
  };
  const { foes, boss: chief } = CAVES[rank];
  const exit = { x: rooms[0].x, z: rooms[0].z + 2 };
  taken.push({ ...exit, r: 1.4 }, { ...rooms[0], r: 1.4 }, { x: boss.x, z: boss.z, r: 1.6 });
  const pack = (i: number, count: number): Pack => ({
    room: i,
    ...place(rooms[i], 0.9, 0, 0.35),
    monster: rng.pick(foes),
    count: level >= 4 ? count : 1,
    boss: false,
  });
  const packs = [
    pack(1, 1),
    pack(2, 2),
    pack(3, rng.int(1, 2)),
    pack(4, 2),
    ...(deep ? [pack(5, 2), pack(6, 2), pack(7, 3)] : []),
    ...nooks.slice(2).map((n) => pack(rooms.indexOf(n.at), 1)),
    { room: ROAD, x: boss.x, z: boss.z - 1, monster: chief, count: 1, boss: true },
  ];
  const [first, water, last, ...more] = nooks.map((n) => rooms.indexOf(n.at));
  const spring = place(rooms[water], 1.5, 0, 0.3);
  const portal = place(boss, 1.4, 0.4, 0.6);
  // The one of the boss is always the fourth.
  const chests: Layout['chests'] = [
    { room: first, ...place(rooms[first], 0.9, 0, 0.5), kind: 'cofre' },
    { room: last, ...place(rooms[last], 0.9, 0.2, 0.6), kind: 'cofre' },
    { room: 4, ...place(rooms[4], 0.9, 0.4, 0.7), kind: 'cofre' },
    { room: ROAD, ...place(boss, 1.2, 0.35, 0.6), kind: 'jefe' },
    ...more.map((room) => ({ room, ...place(rooms[room], 0.9, 0, 0.5), kind: 'cofre' as const })),
  ];
  const veins = [1, 2, 3, 4, first, last, ...(deep ? [5, 6, 7, ...more] : []), ROAD].flatMap((i) =>
    Array.from({ length: rng.int(1, 2) }, () => ({
      ...place(rooms[i], 0.9, 0.55, 0.85),
      rare: rng.next() < 0.3,
      seed: rng.int(1, 1e9),
    })),
  );
  const pillars = rooms.flatMap((r, i) =>
    r.half < 5 || !i ? [] : Array.from({ length: r.half - 3 }, () => place(r, 0.9, 0.5, 0.85)),
  );
  // What did not find a place fell on the middle of the room, where it would be in the way.
  const fits = (p: Spot) => rooms.every((r) => gap(p, r) > 1);
  const ore = veins.filter(fits);
  return {
    cave: true,
    rooms,
    packs,
    chests,
    veins: ore,
    pools: rooms
      .filter((r) => r.kind !== 'entrada')
      .map((r) => {
        const a = rng.range(0, 6.283);
        const d = r.half * 0.6;
        return {
          x: r.x + Math.cos(a) * d,
          z: r.z + Math.sin(a) * d,
          r: r.half * rng.range(0.32, 0.55),
        };
      }),
    solids: [
      ...pillars.filter(fits).map((p) => ({ ...p, r: 0.45, kind: 'pilar' as const })),
      { ...spring, r: 0.95, kind: 'fuente' },
      ...chests.map((c) => ({ x: c.x, z: c.z, r: 0.5, kind: 'cofre' as const })),
      ...ore.map((v) => ({ x: v.x, z: v.z, r: 0.5, kind: 'veta' as const })),
    ],
    door: { x: -99, z: -99 },
    spring,
    exit,
    portal,
    width: W,
    depth: D,
    tiles,
  };
}

/** The ground of a run, be it a dungeon or a cave. */
export const mapOf = (r: Pick<Run, 'seed' | 'rank' | 'level' | 'cave' | 'deep'>) =>
  r.cave ? cavern(r.seed, r.rank, r.level, r.deep) : layout(r.seed, r.rank, r.level);

export function newCave(seed: number, rank: Rank, playerLevel: number, deep = false): Run {
  const level = dungeonLevel(rank, playerLevel);
  const { x, z } = cavern(seed, rank, level, deep).rooms[0];
  return {
    ...{
      v: RUN_VERSION,
      seed,
      rank,
      level,
      x,
      z,
      face: Math.PI,
      cave: true,
      ...(deep && { deep }),
    },
    ...{ dead: [], opened: [], seen: [0], key: false, door: true, drunk: false },
  };
}
