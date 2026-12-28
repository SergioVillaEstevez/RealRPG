import { MONSTERS } from './data';
import { DUNGEONS, dungeonLevel } from './dungeon';
import { Encounter, MonsterId, Rank } from './models';
import { hash, Rng } from './rng';
import { monsterFoe } from './rules';

/**
 * The virtual world: always the same land, with monsters, chests and rifts that change with the
 * clock. Metres; north is -z. Nothing here draws.
 */
export interface At {
  x: number;
  z: number;
}
/** Nobody gets further than this from the centre. */
export const EDGE = 158;

/* ---------- regions ---------- */
export const REGIONS: { name: string; text: string; x: number; z: number }[] = [
  { name: 'Pradera del Alba', text: 'Tierra tranquila', x: 0, z: 0 },
  { name: 'Valle de Escarcha', text: 'Nieve que no se derrite', x: 10, z: -112 },
  { name: 'Cañón Rojo', text: 'Territorio orco', x: 114, z: -22 },
  { name: 'Marisma Esmeralda', text: 'No sigas las luces', x: -112, z: -22 },
  { name: 'Tierras de Ceniza', text: 'El suelo aún arde', x: 78, z: 104 },
  { name: 'Páramo del Vacío', text: 'Donde se rompió el cielo', x: -78, z: 104 },
];
const lattice = (x: number, z: number) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(z, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const smooth = (x: number, z: number) => {
  const [i, j] = [Math.floor(x), Math.floor(z)];
  const [a, b] = [x - i, z - j];
  const [u, v] = [a * a * (3 - 2 * a), b * b * (3 - 2 * b)];
  const mix = (p: number, q: number, k: number) => p + (q - p) * k;
  return mix(
    mix(lattice(i, j), lattice(i + 1, j), u),
    mix(lattice(i, j + 1), lattice(i + 1, j + 1), u),
    v,
  );
};
export function regionAt(x: number, z: number): Rank {
  const [a, b] = [
    x + (smooth(x / 17, z / 17) - 0.5) * 26,
    z + (smooth(x / 17 + 90, z / 17) - 0.5) * 26,
  ];
  let best = 0;
  let near = Infinity;
  REGIONS.forEach((r, i) => {
    const d = Math.hypot(a - r.x, b - r.z) - (i ? 0 : 4);
    if (d < near) [best, near] = [i, d];
  });
  return best as Rank;
}

/* ---------- towns ---------- */
export type HouseKind = 'casa' | 'herrero' | 'alquimista' | 'taberna' | 'torre';
export interface House {
  kind: HouseKind;
  x: number;
  z: number;
  /** Half sizes, and the way its door looks. */
  w: number;
  d: number;
  face: number;
}
export interface Town {
  name: string;
  x: number;
  z: number;
  r: number;
  rank: Rank;
  /** Angles of the openings in the wall, one per road. */
  gates: number[];
  houses: House[];
  folk: { x: number; z: number; name: string; lines: string[] }[];
}
const PLACES: Pick<Town, 'name' | 'x' | 'z' | 'r' | 'rank'>[] = [
  { name: 'Ciudad de Albor', x: 0, z: 0, r: 27, rank: 0 },
  { name: 'Villa Escarcha', x: 18, z: -116, r: 19, rank: 1 },
  { name: 'Puerta Roja', x: 118, z: -12, r: 19, rank: 2 },
  { name: 'Último Fuego', x: 4, z: 122, r: 19, rank: 4 },
];
/** Roads wander a little; the last one only leads into the marsh. */
const ROADS: At[][] = [
  [PLACES[0], PLACES[1]],
  [PLACES[0], PLACES[2]],
  [PLACES[0], PLACES[3]],
  [PLACES[0], { x: -108, z: -18 }],
].map(([a, b], n) => {
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  const l = Math.hypot(dx, dz);
  return Array.from({ length: 25 }, (_, i) => {
    const t = i / 24;
    const s = Math.sin(t * Math.PI) * Math.sin(t * 7 + n * 2) * 13;
    return { x: a.x + dx * t - (dz / l) * s, z: a.z + dz * t + (dx / l) * s };
  });
});
export function roadGap(x: number, z: number): number {
  let best = 99;
  for (const road of ROADS)
    for (let i = 1; i < road.length; i++) {
      const [a, b] = [road[i - 1], road[i]];
      if (Math.abs(a.x - x) > 24 || Math.abs(a.z - z) > 24) continue;
      const [dx, dz] = [b.x - a.x, b.z - a.z];
      const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
      best = Math.min(best, Math.hypot(x - a.x - dx * t, z - a.z - dz * t));
    }
  return best;
}
const apart = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

const FOLK: { name: string; lines: string[] }[][] = [
  [
    {
      name: 'Capitana Ruth',
      lines: [
        '¿Primera vez fuera? Sigue el camino y no te metas en las columnas de luz sin estar listo.',
        'Cada columna es una brecha. Dentro hay una mazmorra. Si vences al jefe, se cierra.',
      ],
    },
    {
      name: 'Abuelo Tomé',
      lines: [
        'En cada región vive un monstruo único. Solo hay uno, y solo vuelve al día siguiente.',
        'El de esta pradera es Colmillo Blanco. Se llevó a tres de los míos.',
      ],
    },
    {
      name: 'Pía, la mensajera',
      lines: [
        'Toca el cristal de cada ciudad. Luego puedes viajar entre ellos en un parpadeo.',
        'Al norte está la nieve, al este los orcos. Al sur no vayas todavía.',
      ],
    },
  ],
  [
    {
      name: 'Leñador Oso',
      lines: ['Las arañas de aquí tejen con hielo. Un arma de fuego te hará la vida más fácil.'],
    },
    {
      name: 'Hermana Nieve',
      lines: ['Descansa en la taberna antes de seguir. Afuera el frío no perdona.'],
    },
  ],
  [
    {
      name: 'Exploradora Zaira',
      lines: ['Pega tú primero. Quien da el primer golpe empieza con ventaja.'],
    },
    {
      name: 'Mercader Galo',
      lines: ['Los orcos guardan cofres por todo el cañón. Yo no pienso ir a buscarlos. ¿Y tú?'],
    },
  ],
  [
    {
      name: 'Vigía Ceniza',
      lines: ['A un lado, el fuego. Al otro, el vacío. Esta es la última cama antes del final.'],
    },
    {
      name: 'El Encapuchado',
      lines: ['Dicen que en el Páramo hay un rey sin corona. Dicen que espera a alguien.'],
    },
  ],
];

export const TOWNS: Town[] = PLACES.map((p, n) => {
  const gates = ROADS.filter((r) => r.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 1)).map(
    (road) => {
      const at = road.reduce((a, b) =>
        Math.abs(Math.hypot(a.x - p.x, a.z - p.z) - p.r) <
        Math.abs(Math.hypot(b.x - p.x, b.z - p.z) - p.r)
          ? a
          : b,
      );
      return Math.atan2(at.x - p.x, at.z - p.z);
    },
  );
  // Small towns get a second way out, on the far side.
  if (gates.length === 1) gates.push(gates[0] + Math.PI);
  const ring = p.r * 0.68;
  const slots = Math.floor((Math.PI * 2 * ring) / 8.2);
  const free = Array.from({ length: slots }, (_, i) => (i / slots) * Math.PI * 2 + 0.2).filter(
    (a) => gates.every((g) => apart(a, g) * ring > 5.4),
  );
  const kinds: HouseKind[] = ['herrero', 'taberna', 'alquimista'];
  if (!n) kinds.push('torre');
  const houses = free.map((a, i): House => {
    // Shops spread around the square instead of standing in a row.
    const k = Math.floor((i * kinds.length) / free.length);
    const first = Math.ceil((k * free.length) / kinds.length) === i;
    const kind = first ? kinds[k] : 'casa';
    const big = kind === 'torre' ? 3.4 : kind === 'casa' ? 2.3 : 2.8;
    return {
      kind,
      x: p.x + Math.sin(a) * ring,
      z: p.z + Math.cos(a) * ring,
      w: big,
      d: big * 0.85,
      face: a + Math.PI,
    };
  });
  return {
    ...p,
    gates,
    houses,
    folk: FOLK[n].map((f, i) => {
      const a = gates[0] + 0.75 + i * 2.1;
      return { ...f, x: p.x + Math.sin(a) * 6.4, z: p.z + Math.cos(a) * 6.4 };
    }),
  };
});
/** Where a shop is attended from. */
export const doorOf = (h: House): At => ({
  x: h.x + Math.sin(h.face) * (h.d + 0.9),
  z: h.z + Math.cos(h.face) * (h.d + 0.9),
});
export function townAt(x: number, z: number, margin = 0): number {
  return TOWNS.findIndex((t) => Math.hypot(x - t.x, z - t.z) < t.r + margin);
}
/** Front of the crystal, where one appears after travelling or falling. */
export const plaza = (t: Town): At => ({ x: t.x, z: t.z + 3 });

/* ---------- ground ---------- */
export const STEP = 2;
export const SIDE = 171;
export const WATER = -1.35;
const HALF = ((SIDE - 1) * STEP) / 2;
let ground: Float32Array | undefined;
/** Heights every two metres, worked out once. */
export function heights(): Float32Array {
  if (ground) return ground;
  const g = new Float32Array(SIDE * SIDE);
  for (let j = 0; j < SIDE; j++)
    for (let i = 0; i < SIDE; i++) {
      const [x, z] = [i * STEP - HALF, j * STEP - HALF];
      let h = (smooth(x / 30 + 7, z / 30) - 0.5) * 7 + (smooth(x / 11, z / 11 + 40) - 0.5) * 1.6;
      const road = Math.min(1, Math.max(0, (roadGap(x, z) - 2) / 7));
      h = Math.max(h * 0.35, 0) * (1 - road) + h * road;
      for (const t of TOWNS) {
        const k = Math.min(1, Math.max(0, (Math.hypot(x - t.x, z - t.z) - t.r - 3) / 12));
        h *= k;
      }
      // A ring of mountains closes the world.
      const r = Math.hypot(x, z);
      if (r > EDGE - 3) h = Math.max(h, 0) + (r - EDGE + 3) ** 1.45 * 0.62;
      g[j * SIDE + i] = h;
    }
  return (ground = g);
}
export function heightAt(x: number, z: number): number {
  const g = heights();
  const a = Math.max(0, Math.min(SIDE - 1.001, (x + HALF) / STEP));
  const b = Math.max(0, Math.min(SIDE - 1.001, (z + HALF) / STEP));
  const [i, j] = [Math.floor(a), Math.floor(b)];
  const [u, v] = [a - i, b - j];
  const k = j * SIDE + i;
  // The same two triangles that are drawn.
  return u + v < 1
    ? g[k] + (g[k + 1] - g[k]) * u + (g[k + SIDE] - g[k]) * v
    : g[k + SIDE + 1] +
        (g[k + SIDE] - g[k + SIDE + 1]) * (1 - u) +
        (g[k + 1] - g[k + SIDE + 1]) * (1 - v);
}

/* ---------- things that grow ---------- */
export type PropKind = 'arbol' | 'alto' | 'roca' | 'mata';
export interface Prop extends At {
  kind: PropKind;
  region: Rank;
  size: number;
  turn: number;
  /** Zero when it can be walked through. */
  r: number;
}
export const CELL = 5;
const props = new Map<number, Prop | null>();
const seedOf = (...n: (string | number)[]) => hash(n.join());
export function propIn(i: number, j: number): Prop | null {
  const key = i * 1000 + j;
  const known = props.get(key);
  if (known !== undefined) return known;
  const rng = new Rng(seedOf('p', i, j));
  const x = (i + rng.range(0.15, 0.85)) * CELL;
  const z = (j + rng.range(0.15, 0.85)) * CELL;
  const dice = rng.next();
  const kind: PropKind | null =
    dice < 0.2
      ? 'arbol'
      : dice < 0.32
        ? 'alto'
        : dice < 0.44
          ? 'roca'
          : dice < 0.68
            ? 'mata'
            : null;
  let prop: Prop | null = null;
  if (
    kind &&
    Math.hypot(x, z) < EDGE &&
    townAt(x, z, 4) < 0 &&
    roadGap(x, z) > (kind === 'mata' ? 2.2 : 3.6) &&
    heightAt(x, z) > WATER + 0.35 &&
    UNIQUES.every((u) => Math.hypot(u.x - x, u.z - z) > 7)
  ) {
    const size = rng.range(0.8, 1.35);
    prop = {
      kind,
      x,
      z,
      size,
      region: regionAt(x, z),
      turn: rng.range(0, 6.28),
      r: kind === 'mata' ? 0 : (kind === 'roca' ? 0.95 : 0.42) * size,
    };
  }
  props.set(key, prop);
  return prop;
}
export function propsNear(at: At, d: number): Prop[] {
  const out: Prop[] = [];
  for (let i = Math.floor((at.x - d) / CELL); i <= (at.x + d) / CELL; i++)
    for (let j = Math.floor((at.z - d) / CELL); j <= (at.z + d) / CELL; j++) {
      const p = propIn(i, j);
      if (p && Math.hypot(p.x - at.x, p.z - at.z) < d) out.push(p);
    }
  return out;
}

/* ---------- walking ---------- */
const wet = (x: number, z: number) => heightAt(x, z) < WATER - 0.45;
/** Moves a round body, sliding along trees, houses, walls and shores. */
export function wander(at: At, dx: number, dz: number, r: number): At {
  let { x, z } = at;
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.25));
  for (let i = 0; i < n; i++) {
    const old = { x, z };
    if (!wet(x + dx / n, z)) x += dx / n;
    if (!wet(x, z + dz / n)) z += dz / n;
    const push = (px: number, pz: number, reach: number) => {
      const d = Math.hypot(x - px, z - pz);
      if (d >= reach) return;
      const [ux, uz] = d > 0.001 ? [(x - px) / d, (z - pz) / d] : [0, 1];
      [x, z] = [px + ux * reach, pz + uz * reach];
    };
    for (const p of propsNear({ x, z }, 3)) if (p.r) push(p.x, p.z, p.r + r);
    const t = TOWNS[townAt(x, z, 3)];
    if (t) {
      push(t.x, t.z, 1.5 + r);
      for (const f of t.folk) push(f.x, f.z, 0.45 + r);
      for (const h of t.houses) {
        const [c, s] = [Math.cos(h.face), Math.sin(h.face)];
        const [ox, oz] = [x - h.x, z - h.z];
        const [a, b] = [ox * c - oz * s, ox * s + oz * c];
        const [ga, gb] = [h.w + r - Math.abs(a), h.d + r - Math.abs(b)];
        if (ga <= 0 || gb <= 0) continue;
        const [na, nb] =
          ga < gb ? [a + ga * (Math.sign(a) || 1), b] : [a, b + gb * (Math.sign(b) || 1)];
        [x, z] = [h.x + na * c + nb * s, h.z - na * s + nb * c];
      }
      // The wall, open at its gates.
      const d = Math.hypot(x - t.x, z - t.z);
      const a = Math.atan2(x - t.x, z - t.z);
      if (Math.abs(d - t.r) < 0.6 + r && !t.gates.some((g) => apart(a, g) * t.r < 2.7 - r)) {
        const inside = Math.hypot(old.x - t.x, old.z - t.z) < t.r;
        const to = t.r + (inside ? -1 : 1) * (0.6 + r);
        [x, z] = [t.x + Math.sin(a) * to, t.z + Math.cos(a) * to];
      }
    }
    const far = Math.hypot(x, z);
    if (far > EDGE) [x, z] = [(x / far) * EDGE, (z / far) * EDGE];
    if (wet(x, z)) [x, z] = [old.x, old.z];
  }
  return { x, z };
}

/* ---------- what the clock brings ---------- */
const MINUTE = 60_000;
/** Dry open ground, away from towns and roads. */
const wild = (x: number, z: number, road: number) =>
  Math.hypot(x, z) < EDGE - 8 &&
  townAt(x, z, 9) < 0 &&
  roadGap(x, z) > road &&
  heightAt(x, z) > WATER + 0.3;

/** No trunk or rock on top of it. */
const bare = (x: number, z: number) => propsNear({ x, z }, 3.4).every((p) => !p.r);

/** The only one of its kind in each region. It comes back the next day. */
export const UNIQUES: (At & { name: string; monster: MonsterId; rank: Rank })[] = [
  { name: 'Colmillo Blanco', monster: 'lobo', rank: 0, x: -44, z: 36 },
  { name: 'Vidriera, la Tejedora', monster: 'arana', rank: 1, x: -34, z: -124 },
  { name: 'Grom Rompemontes', monster: 'orco', rank: 2, x: 112, z: -72 },
  { name: 'La Dama del Fango', monster: 'espectro', rank: 3, x: -108, z: -60 },
  { name: 'Ignaroth', monster: 'dragon', rank: 4, x: 104, z: 92 },
  { name: 'El Rey sin Corona', monster: 'caballero', rank: 5, x: -92, z: 108 },
];
export interface Roamer extends At {
  key: string;
  until: number;
  monster: MonsterId;
  count: number;
  rank: Rank;
  /** Index in UNIQUES. */
  unique?: number;
}
export interface Rift extends At {
  key: string;
  until: number;
  rank: Rank;
}
export interface Cache extends At {
  key: string;
  until: number;
  rank: Rank;
  seed: number;
}

const BLOCK = 24;
/** Groups of monsters around a point; new ones every quarter of an hour. */
export function roamers(at: At, d: number, now: number): Roamer[] {
  const slot = Math.floor(now / (15 * MINUTE));
  const out: Roamer[] = [];
  for (let i = Math.floor((at.x - d) / BLOCK); i <= (at.x + d) / BLOCK; i++)
    for (let j = Math.floor((at.z - d) / BLOCK); j <= (at.z + d) / BLOCK; j++) {
      const rng = new Rng(seedOf('m', i, j, slot));
      const x = (i + rng.range(0.2, 0.8)) * BLOCK;
      const z = (j + rng.range(0.2, 0.8)) * BLOCK;
      if (rng.next() > 0.8 || !wild(x, z, 5) || Math.hypot(x - at.x, z - at.z) > d) continue;
      if (UNIQUES.some((u) => Math.hypot(u.x - x, u.z - z) < 16)) continue;
      const rank = regionAt(x, z);
      out.push({
        x,
        z,
        rank,
        key: `rm:${i},${j}`,
        until: (slot + 1) * 15 * MINUTE,
        monster: rng.pick(DUNGEONS[rank].foes),
        count: rng.next() < 0.4 ? 2 : 1,
      });
    }
  const tomorrow = new Date(now).setHours(24, 0, 0, 0);
  UNIQUES.forEach((u, i) => {
    if (Math.hypot(u.x - at.x, u.z - at.z) < d)
      out.push({ ...u, key: `ru:${i}`, until: tomorrow, count: 1, unique: i });
  });
  return out;
}
/** Two rifts open in each region every hour. */
export function rifts(now: number): Rift[] {
  const slot = Math.floor(now / (60 * MINUTE));
  return REGIONS.flatMap((r, rank) => {
    const rng = new Rng(seedOf('b', rank, slot));
    const out: Rift[] = [];
    for (let tries = 0; out.length < 2 && tries < 400; tries++) {
      const [a, d] = [rng.range(0, Math.PI * 2), rng.range(12, 62)];
      const [x, z] = [r.x + Math.cos(a) * d, r.z + Math.sin(a) * d];
      if (regionAt(x, z) !== rank || !wild(x, z, 6) || !bare(x, z)) continue;
      if (UNIQUES.some((u) => Math.hypot(u.x - x, u.z - z) < 16)) continue;
      if (out.some((o) => Math.hypot(o.x - x, o.z - z) < 30)) continue;
      out.push({
        x,
        z,
        rank: rank as Rank,
        key: `rb:${rank}:${out.length}`,
        until: (slot + 1) * 60 * MINUTE,
      });
    }
    return out;
  });
}
/** Chests by the wayside, refilled every day. */
export function caches(at: At, d: number, now: number): Cache[] {
  const midnight = new Date(now).setHours(24, 0, 0, 0);
  const out: Cache[] = [];
  const B = 40;
  for (let i = Math.floor((at.x - d) / B); i <= (at.x + d) / B; i++)
    for (let j = Math.floor((at.z - d) / B); j <= (at.z + d) / B; j++) {
      const seed = seedOf('c', i, j, midnight);
      const rng = new Rng(seed);
      if (rng.next() > 0.7) continue;
      // Tries a few places, as many have a tree, water or a road.
      let [x, z] = [0, 0];
      let free = false;
      for (let k = 0; k < 8 && !free; k++) {
        x = (i + rng.range(0.1, 0.9)) * B;
        z = (j + rng.range(0.1, 0.9)) * B;
        free = wild(x, z, 4) && bare(x, z);
      }
      if (!free || Math.hypot(x - at.x, z - at.z) > d) continue;
      out.push({ x, z, seed, rank: regionAt(x, z), key: `rc:${i},${j}`, until: midnight });
    }
  return out;
}

export function roamerFight(g: Roamer, playerLevel: number, seed: number, first: boolean) {
  const base = dungeonLevel(g.rank, playerLevel);
  const u = g.unique === undefined ? null : UNIQUES[g.unique];
  const count = playerLevel >= 4 ? g.count : 1;
  const level = u ? base + 2 : count > 1 ? Math.max(1, base - 2) : base;
  const foes = Array.from({ length: count }, () => monsterFoe(g.monster, level, !!u));
  if (u) {
    foes[0].name = u.name;
    // Tuned for one hunter, but tougher than the lord of a dungeon.
    foes[0].hp = Math.round(foes[0].hp * 0.7);
    foes[0].atk = Math.round(foes[0].atk * 0.92);
  }
  const enc: Encounter = {
    kind: 'monstruo',
    title: u?.name ?? MONSTERS[g.monster].name,
    foes,
    allies: [],
    rank: g.rank,
    seed,
    spotKey: g.key,
    spotUntil: g.until,
    world: true,
    unique: g.unique,
    opening: first ? 0.15 : 0,
  };
  return enc;
}
