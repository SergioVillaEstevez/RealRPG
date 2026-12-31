import { lift, mouthsOf, peakAt, PEAKS, trailGap } from './peaks';
import { dungeonLevel } from './dungeon';
import { FARM, FARM_BLOCKS, FARM_HOUSES, onFarm, onLand } from './farm';
import { Encounter, MonsterId, Rank } from './models';
import { hash, Rng } from './rng';
import { monsterFoe } from './rules';
import { fighterFight, MASTERS, SchoolId, schoolOf } from './fighters';
import { SELF } from './specs';
import { isNight } from './sky';

/**
 * The virtual world: always the same land, with monsters, chests and rifts that change with the
 * clock. Metres; north is -z. Nothing here draws.
 */
export interface At {
  x: number;
  z: number;
}
/** Changes when the places of the world move. */
export const MAP = 6;
/** Nobody gets further than this from the centre. */
export const EDGE = 1003;
/** The world grew: what was laid out for the first one is now this many times further apart. */
const GROWN = 1.45;
const spread = <T extends At>(list: T[]): T[] =>
  list.map((p) => ({ ...p, x: Math.round(p.x * GROWN), z: Math.round(p.z * GROWN) }));

/* ---------- regions ---------- */
export const REGIONS: { name: string; text: string; x: number; z: number }[] = spread([
  { name: 'Pradera del Alba', text: 'Tierra tranquila', x: 0, z: 0 },
  { name: 'Valle de Escarcha', text: 'Nieve que no se derrite', x: 44, z: -466 },
  { name: 'Cañón Rojo', text: 'Territorio orco', x: 475, z: -92 },
  { name: 'Marisma Esmeralda', text: 'No sigas las luces', x: -466, z: -92 },
  { name: 'Tierras de Ceniza', text: 'El suelo aún arde', x: 330, z: 436 },
  { name: 'Páramo del Vacío', text: 'Donde se rompió el cielo', x: -330, z: 436 },
]);
const lattice = (x: number, z: number) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(z, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
export const smooth = (x: number, z: number) => {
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
    x + (smooth(x / 70, z / 70) - 0.5) * 120,
    z + (smooth(x / 70 + 90, z / 70) - 0.5) * 120,
  ];
  let best = 0;
  let near = Infinity;
  REGIONS.forEach((r, i) => {
    const d = Math.hypot(a - r.x, b - r.z) - (i ? 0 : 4);
    if (d < near) [best, near] = [i, d];
  });
  return best as Rank;
}

/* ---------- landscapes ---------- */
/**
 * Places inside a region with a nature of their own: how the ground rises, what grows and who
 * lives there. How dangerous it is still depends on the region. Their number goes after those
 * of the regions, so that both can be looked up in the same tables.
 */
export interface Landscape extends At {
  name: string;
  text: string;
  r: number;
  /** A valley is long: half its length, and the way it runs. */
  long?: number;
  way?: number;
}
export const LANDSCAPES: Landscape[] = [
  ...spread<Landscape>([
    { name: 'Bosque Hondo', text: 'Las copas no dejan pasar el sol', x: -150, z: -115, r: 122 },
    {
      name: 'Valle del Eco',
      text: 'El río habla y la roca contesta',
      ...{ x: 172, z: -182, r: 58, long: 128, way: 2.78 },
    },
    { name: 'Pinar de la Luna', text: 'Abetos que ya eran viejos', x: -112, z: -418, r: 116 },
    { name: 'Mar de Dunas', text: 'El desierto borra las huellas', x: 505, z: 135, r: 158 },
    { name: 'Selva de Jade', text: 'Todo respira a la vez', x: -545, z: -200, r: 122 },
    { name: 'Volcán Dormido', text: 'Dormido, no muerto', x: 232, z: 372, r: 86 },
    {
      name: 'Jardín de Cristal',
      text: 'Las piedras cantan si nadie habla',
      x: -205,
      z: 318,
      r: 98,
    },
  ]),
  { name: 'Campos de Oro', text: 'El trigo suena como el mar', x: 250, z: 95, r: 118 },
  { name: 'Bosque de los Cerezos', text: 'Aquí siempre es abril', x: -255, z: 78, r: 104 },
  { name: 'Mil Agujas', text: 'Torres que nadie levantó', x: 500, z: -330, r: 108 },
];
export const [WOOD, VALE, PINES, SANDS, JUNGLE, CRATER, GLASS, WHEAT, BLOOM, SPIRES] = [
  6, 7, 8, 9, 10, 11, 12, 13, 14, 15,
];
const ease = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** Along a valley and across it, with the river in the middle. */
function along(l: Landscape, x: number, z: number): [number, number] {
  const [sx, sz] = [Math.sin(l.way!), Math.cos(l.way!)];
  const s = (x - l.x) * sx + (z - l.z) * sz;
  return [s, (x - l.x) * sz - (z - l.z) * sx + Math.sin(s / 21) * 10];
}
/** How much of a landscape a point is, from 0 to 1, with a ragged border. */
export function withinLand(n: number, x: number, z: number): number {
  const l = LANDSCAPES[n];
  if (Math.abs(x - l.x) > 175 || Math.abs(z - l.z) > 175) return 0;
  const rag = (smooth(x / 17 + n * 9, z / 17) - 0.5) * 20;
  if (l.long === undefined) return 1 - ease(l.r * 0.72, l.r, Math.hypot(x - l.x, z - l.z) + rag);
  const [s, c] = along(l, x, z);
  return (
    (1 - ease(l.r * 0.72, l.r, Math.abs(c) + rag * 0.4)) *
    (1 - ease(l.long * 0.75, l.long, Math.abs(s)))
  );
}
/** The landscape one is in, or else the region. */
export function landAt(x: number, z: number): number {
  for (let n = 0; n < LANDSCAPES.length; n++) if (withinLand(n, x, z) > 0.4) return 6 + n;
  return regionAt(x, z);
}
/** Region that each landscape belongs to. */
export const rankOf = (land: number) =>
  (land < 6 ? land : [0, 0, 1, 2, 3, 4, 5, 0, 0, 2][land - 6]) as Rank;
export const landName = (n: number) => (n < 6 ? REGIONS[n] : LANDSCAPES[n - 6]);
/** Height of the ground in a landscape, given the one it would have. */
function mould(x: number, z: number, h: number, gap: number): number {
  for (let n = 0; n < LANDSCAPES.length; n++) {
    let k = withinLand(n, x, z);
    if (!k) continue;
    // Roads, towns and lords keep the ground they had.
    k *= ease(5, 26, gap);
    for (const t of TOWNS) k *= ease(4, 30, Math.hypot(x - t.x, z - t.z) - t.r);
    k *= ease(2, 22, Math.hypot(x - FARM.x, z - FARM.z) - FARM.r);
    const l = LANDSCAPES[n];
    const d = Math.hypot(x - l.x, z - l.z);
    let to = h;
    switch (n + 6) {
      case WOOD:
        to = Math.max(0.2, h * 0.7) + smooth(x / 9, z / 9 + 80) * 1.1;
        break;
      case VALE: {
        const [s, c] = along(l, x, z);
        const off = Math.abs(c);
        // Walls in two steps, with a ledge to walk on halfway up.
        const wall = ease(17, 27, off) * 8 + ease(32, 41, off) * 9;
        const crag = (smooth(x / 6, z / 6 + 20) - 0.5) * 2.4 * ease(17, 22, off);
        const ford = Math.abs(((s + 400) % 38) - 19) < 3.4;
        const river = (1 - ease(3, 7.5, off)) * (ford ? 1.75 : 3.1);
        to = 0.35 + smooth(x / 12, z / 12) * 0.5 + wall + crag - river;
        break;
      }
      case PINES:
        to = Math.max(0.3, h) + smooth(x / 26 + 3, z / 26) * 5;
        break;
      case SANDS: {
        // Dunes: a long climb with the wind, and a sudden fall behind.
        const w = (x * 0.8 + z * 0.6 + smooth(x / 34, z / 34 + 60) * 46) / 27;
        const f = w - Math.floor(w);
        const dune = f < 0.72 ? ease(0, 0.72, f) : 1 - ease(0.72, 1, f);
        const ripple = Math.sin((x * 0.6 - z * 0.8) / 7 + smooth(x / 20, z / 20) * 5) * 0.35;
        to = 0.6 + dune * (3 + smooth(x / 48, z / 48 + 8) * 5.5) + ripple;
        // An oasis in the middle.
        to += (0.3 - to) * (1 - ease(17, 30, d)) - 2.9 * (1 - ease(6, 13, d));
        break;
      }
      case JUNGLE:
        to = h * 0.6 + (smooth(x / 14 + 50, z / 14) - 0.36) * 7;
        break;
      case CRATER: {
        // A cone with a mouth so deep that it reaches the fire.
        const rim = 19 + (smooth(x / 9, z / 9 + 5) - 0.5) * 6;
        const cone = rim * Math.max(0, 1 - Math.max(0, d - 21) / 52) ** 1.5;
        to = d < 21 ? rim + (-4.5 - rim) * (1 - ease(9, 20, d)) : cone + Math.max(0, h) * 0.3;
        break;
      }
      case GLASS: {
        // Terraces, as if someone had cut the land with a knife.
        const v = smooth(x / 24 + 70, z / 24) * 5;
        const f = v - Math.floor(v);
        to = (Math.floor(v) + ease(0.72, 1, f)) * 2.1 + 0.2;
        break;
      }
      case WHEAT:
        // Long soft waves, made for the plough.
        to = 0.5 + smooth(x / 60 + 11, z / 60) * 5 + Math.sin(x / 26 + z / 41) * 0.7;
        break;
      case BLOOM: {
        // Hills with a brook that winds between them.
        const c = Math.abs(z - l.z - 14 + Math.sin(x / 24) * 15);
        const ford = Math.abs(((x + 400) % 34) - 17) < 3;
        to = 0.7 + smooth(x / 33 + 21, z / 33) * 6.5 * ease(6, 26, c);
        to -= (1 - ease(2.4, 6.5, c)) * (ford ? 1.7 : 3.2);
        break;
      }
      case SPIRES: {
        // Needles of rock, as tall as towers, on a floor one can walk.
        to = 0.4 + smooth(x / 18, z / 18 + 33) * 1.4;
        const [i, j] = [Math.floor(x / 27), Math.floor(z / 27)];
        for (let a = i - 1; a <= i + 1; a++)
          for (let b = j - 1; b <= j + 1; b++) {
            if (lattice(a + 71, b) > 0.72) continue;
            const [px, pz] = [
              (a + 0.25 + lattice(a, b) * 0.5) * 27,
              (b + 0.25 + lattice(b, a + 9) * 0.5) * 27,
            ];
            const wide = 4 + lattice(a + 5, b + 3) * 4.5;
            const e = Math.hypot(x - px, z - pz);
            const top = 14 + lattice(a, b + 40) * 22;
            to = Math.max(to, top * (1 - ease(wide * 0.62, wide, e)));
          }
      }
    }
    h += (to - h) * k;
  }
  return h;
}

/* ---------- towns ---------- */
export type HouseKind =
  | 'casa'
  | 'hogar'
  | 'herrero'
  | 'alquimista'
  | 'taberna'
  | 'gremio'
  | 'torre'
  | 'templo'
  | 'molino'
  | 'mansion'
  | 'almacen'
  | 'casona'
  | 'palacio'
  // Small things in the streets.
  | 'puesto'
  | 'pozo'
  | 'fuente'
  | 'jardin'
  | 'arbol';
/** Those with somebody at the door. */
export const OPEN: HouseKind[] = ['hogar', 'herrero', 'alquimista', 'taberna', 'gremio'];
/** Half the front of each building, half its depth if it is not in proportion, and its height. */
export const SIZES: Record<HouseKind, [number, number, number]> = {
  casa: [2.3, 1.95, 5.1],
  hogar: [2.3, 1.95, 5.1],
  herrero: [2.8, 2.4, 5.1],
  alquimista: [2.8, 2.4, 5.1],
  taberna: [2.8, 2.4, 6.1],
  gremio: [3.4, 2.6, 7.2],
  torre: [3.4, 2.9, 26],
  templo: [3, 3, 13],
  molino: [2.4, 2.4, 11],
  mansion: [2.8, 2.4, 7.4],
  almacen: [3, 2.5, 5.4],
  casona: [2.5, 2.2, 9.4],
  palacio: [8.6, 6.4, 30],
  puesto: [1.15, 0.7, 2.6],
  pozo: [0.8, 0.8, 2.4],
  fuente: [1.5, 1.5, 3.2],
  jardin: [1.7, 1.3, 2.6],
  arbol: [0.75, 0.75, 1],
};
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
  /** Radius of each circle of houses. */
  rings: number[];
  /** Angles of the openings in the wall, one per road. */
  gates: number[];
  houses: House[];
  folk: { x: number; z: number; name: string; lines: string[] }[];
}
type Place = Pick<Town, 'name' | 'x' | 'z' | 'r' | 'rank' | 'rings'> & {
  /** What stands by the shops, and what lines the outer street. */
  more: HouseKind[];
  outer: HouseKind[];
};
const PLACES: Place[] = [
  ...spread<Place>([
    {
      ...{
        name: 'Ciudad de Albor',
        x: 0,
        z: 0,
        r: 82,
        rank: 0,
        rings: [18.4, 33.4, 47.6, 61.6, 74],
      },
      more: ['gremio', 'templo'],
      outer: [
        'casona',
        'mansion',
        'casa',
        'torre',
        'casona',
        'almacen',
        'mansion',
        'casa',
        'molino',
      ],
    },
    {
      ...{ name: 'Villa Escarcha', x: 66, z: -473, r: 52, rank: 1, rings: [13.6, 27, 42.6] },
      more: [],
      outer: ['casa', 'templo', 'casa', 'mansion', 'almacen', 'casa', 'casa'],
    },
    {
      ...{ name: 'Puerta Roja', x: 488, z: -57, r: 52, rank: 2, rings: [13.6, 27, 42.6] },
      more: [],
      outer: ['mansion', 'casa', 'torre', 'casa', 'almacen', 'casa', 'casa'],
    },
    {
      ...{ name: 'Último Fuego', x: 136, z: 497, r: 52, rank: 4, rings: [13.6, 27, 42.6] },
      more: [],
      outer: ['casa', 'torre', 'casa', 'almacen', 'mansion', 'casa', 'templo'],
    },
    {
      ...{ name: 'Candil', x: -453, z: -110, r: 52, rank: 3, rings: [13.6, 27, 42.6] },
      more: [],
      outer: ['casa', 'casa', 'almacen', 'casa', 'mansion', 'casa', 'molino'],
    },
    {
      ...{ name: 'Bastión del Eclipse', x: -321, z: 409, r: 53, rank: 5, rings: [13.6, 26.4, 43] },
      more: [],
      outer: ['torre', 'casa', 'mansion', 'casa', 'templo', 'casa', 'torre', 'casa'],
    },
    // Villages. New ones go last: a save keeps the towns it knows by their number.
    {
      ...{ name: 'Molinos de Trigal', x: -60, z: 190, r: 32, rank: 0, rings: [13, 24.6] },
      more: ['almacen'],
      outer: ['molino', 'casa', 'casa', 'almacen', 'jardin', 'casa'],
    },
    {
      ...{ name: 'Abrigo del Glaciar', x: 270, z: -430, r: 32, rank: 1, rings: [13, 24.6] },
      more: ['almacen'],
      outer: ['casa', 'templo', 'casa', 'almacen', 'casa'],
    },
    {
      ...{ name: 'Mercado del Cobre', x: 560, z: -250, r: 33, rank: 2, rings: [13.6, 25.6] },
      more: ['mansion'],
      outer: ['almacen', 'casa', 'mansion', 'casa', 'casona', 'casa'],
    },
    {
      ...{ name: 'Raíz Honda', x: -420, z: 120, r: 32, rank: 3, rings: [13, 24.6] },
      more: ['molino'],
      outer: ['casa', 'templo', 'casa', 'casa', 'almacen'],
    },
    {
      ...{ name: 'Forja Cenicienta', x: 330, z: 470, r: 32, rank: 4, rings: [13, 24.6] },
      more: ['almacen'],
      outer: ['casa', 'torre', 'casa', 'almacen', 'casa'],
    },
    {
      ...{ name: 'Santuario del Velo', x: -520, z: 300, r: 32, rank: 5, rings: [13, 24.6] },
      more: ['templo'],
      outer: ['casa', 'torre', 'casa', 'casona', 'casa'],
    },
  ]),
  // Those of the bigger world.
  {
    ...{ name: 'Vega Dorada', x: 312, z: 36, r: 32, rank: 0, rings: [13, 24.6] },
    more: ['almacen'],
    outer: ['molino', 'casa', 'almacen', 'casa', 'casa'],
  },
  {
    ...{ name: 'Aldea del Cerezo', x: -262, z: 116, r: 33, rank: 0, rings: [13.6, 25.6] },
    more: ['templo'],
    outer: ['casa', 'casona', 'casa', 'mansion', 'casa'],
  },
  {
    ...{ name: 'Puerto Espejo', x: -300, z: -800, r: 52, rank: 1, rings: [13.6, 27, 42.6] },
    more: ['gremio'],
    outer: ['casona', 'almacen', 'casa', 'mansion', 'casa', 'casona', 'templo'],
  },
  {
    ...{ name: 'Oasis de Zafir', x: 846, z: 262, r: 52, rank: 2, rings: [13.6, 27, 42.6] },
    more: ['gremio'],
    outer: ['mansion', 'casona', 'casa', 'almacen', 'casa', 'torre', 'casa'],
  },
  {
    ...{ name: 'Colonia del Loto', x: -560, z: -385, r: 32, rank: 3, rings: [13, 24.6] },
    more: ['templo'],
    outer: ['casa', 'casa', 'casona', 'almacen', 'casa'],
  },
  {
    ...{ name: 'Ciudadela Ámbar', x: 735, z: 420, r: 52, rank: 4, rings: [13.6, 27, 42.6] },
    more: ['gremio'],
    outer: ['torre', 'casona', 'casa', 'almacen', 'mansion', 'casa', 'casona'],
  },
  {
    ...{ name: 'Umbral', x: -140, z: 850, r: 33, rank: 5, rings: [13.6, 25.6] },
    more: ['torre'],
    outer: ['casa', 'casona', 'casa', 'templo', 'casa'],
  },
];
/** Roads wander a little. The way to the last town starts in the one before. */
const WAYS: At[][] = [
  [PLACES[0], PLACES[1]],
  [PLACES[0], PLACES[2]],
  [PLACES[0], PLACES[3]],
  [PLACES[0], PLACES[4]],
  [PLACES[3], PLACES[5]],
  [PLACES[0], PLACES[6]],
  [PLACES[1], PLACES[7]],
  [PLACES[2], PLACES[8]],
  [PLACES[4], PLACES[9]],
  [PLACES[3], PLACES[10]],
  [PLACES[5], PLACES[11]],
  [PLACES[0], PLACES[12]],
  [PLACES[0], PLACES[13]],
  [PLACES[1], PLACES[14]],
  [PLACES[2], PLACES[15]],
  [PLACES[4], PLACES[16]],
  [PLACES[10], PLACES[17]],
  [PLACES[3], PLACES[18]],
].map(([a, b], n) => {
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  const l = Math.hypot(dx, dz);
  return Array.from({ length: 65 }, (_, i) => {
    const t = i / 64;
    const s = Math.sin(t * Math.PI) * Math.sin(t * 7 + n * 2) * Math.min(62, l * 0.12);
    return { x: a.x + dx * t - (dz / l) * s, z: a.z + dz * t + (dx / l) * s };
  });
});
/** The lane that goes from the farm to the nearest road. */
const LANE = (() => {
  const from = onFarm(0, FARM.r);
  const to = WAYS.flat().reduce((a, b) =>
    Math.hypot(b.x - from.x, b.z - from.z) < Math.hypot(a.x - from.x, a.z - from.z) ? b : a,
  );
  return [0, 0.25, 0.5, 0.75, 1].map((t) => ({
    x: from.x + (to.x - from.x) * t + Math.sin(t * Math.PI) * 4,
    z: from.z + (to.z - from.z) * t,
  }));
})();
export const ROADS: At[][] = [...WAYS, LANE];
/** How far a road is still felt. */
const ROADSIDE = 42;
const BOXES = ROADS.map((r) => ({
  x0: Math.min(...r.map((p) => p.x)) - ROADSIDE,
  x1: Math.max(...r.map((p) => p.x)) + ROADSIDE,
  z0: Math.min(...r.map((p) => p.z)) - ROADSIDE,
  z1: Math.max(...r.map((p) => p.z)) + ROADSIDE,
}));
/** Metres to the nearest road, up to about 40. */
export function roadGap(x: number, z: number): number {
  let best = 99;
  for (const [n, road] of ROADS.entries()) {
    const box = BOXES[n];
    if (x < box.x0 || x > box.x1 || z < box.z0 || z > box.z1) continue;
    for (let i = 1; i < road.length; i++) {
      const [a, b] = [road[i - 1], road[i]];
      if (Math.abs(a.x - x) > ROADSIDE || Math.abs(a.z - z) > ROADSIDE) continue;
      const [dx, dz] = [b.x - a.x, b.z - a.z];
      const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
      best = Math.min(best, Math.hypot(x - a.x - dx * t, z - a.z - dz * t));
    }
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
      lines: ['Las arañas de aquí tejen con hielo. Un poder de fuego te hará la vida más fácil.'],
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
  [
    {
      name: 'Madre Candil',
      lines: ['Colgamos un farol por cada uno que volvió. Hay más clavos que faroles.'],
    },
    {
      name: 'Pescador Ulises',
      lines: [
        'Donde el agua hace círculos, hay pez. Espera a que el corcho esté en lo verde y tira.',
        'Con lluvia pican más grandes. No sé por qué. Ellos tampoco.',
      ],
    },
  ],
  [
    {
      name: 'Centinela Iria',
      lines: ['Aquí la noche no se va del todo. Si oyes que te llaman, no contestes.'],
    },
    {
      name: 'Cartógrafo Nilo',
      lines: [
        'En cada región hay una torre alta. Sube y dibujarás todo lo que veas.',
        'Y hay cuevas que no salen en ningún mapa. Ni en el mío.',
      ],
    },
  ],
  [
    {
      name: 'Molinera Jimena',
      lines: ['Si las aspas giran deprisa, viene lluvia. Si se paran, viene otra cosa.'],
    },
    {
      name: 'Aprendiz Lucho',
      lines: ['Conté los sacos tres veces. Falta uno, y las huellas son de jabalí. De uno grande.'],
    },
  ],
  [
    {
      name: 'Guía Sorel',
      lines: ['El hielo cruje antes de romperse. Si no cruje, es que hay algo debajo escuchando.'],
    },
    {
      name: 'Abuela Bruma',
      lines: ['Este fuego lleva encendido desde antes de las brechas. Siéntate, que no muerde.'],
    },
  ],
  [
    {
      name: 'Regatera Samira',
      lines: ['Todo se vende y todo se compra. Menos la sombra: esa, guárdatela bien.'],
    },
    {
      name: 'Curtidor Rasil',
      lines: ['Un minotauro no embiste recto. Rueda hacia su lado malo, el del cuerno roto.'],
    },
  ],
  [
    {
      name: 'Raicera Nuna',
      lines: ['Los árboles de aquí caminan, pero despacio. Lo malo es que nunca se cansan.'],
    },
    {
      name: 'Farolero Edu',
      lines: ['Si ves una luz verde en el agua, no es mía. Las mías son amarillas.'],
    },
  ],
  [
    {
      name: 'Fundidora Brasa',
      lines: ['Aquí no hace falta carbón: el suelo ya pone el fuego. Nosotros, los golpes.'],
    },
    {
      name: 'Veterano Cinco',
      lines: ['Me llaman así por los dedos que me quedan. El dragón se llevó los otros.'],
    },
  ],
  [
    {
      name: 'Hermano Velo',
      lines: ['Rezamos para que el cielo aguante. De momento, funciona.'],
    },
    {
      name: 'Niña Eco',
      lines: ['La voz del Páramo sabe mi nombre. Yo también sé el suyo, pero no lo digo.'],
    },
  ],
  [
    {
      name: 'Segadora Alma',
      lines: ['El trigo se corta con la luna menguante. Si no, sabe a prisa.'],
    },
    {
      name: 'Tío Granero',
      lines: [
        'Cien sacos guardé el año de la helada. Ese invierno nadie se fue a dormir sin cenar.',
      ],
    },
  ],
  [
    {
      name: 'Maestra Sakiko',
      lines: ['Un pétalo pesa lo mismo que una espada, si cae sobre quien no lo espera.'],
    },
    {
      name: 'Jardinero Haru',
      lines: ['Los planté yo, el año en que nació mi hija. Ella ya es más alta que ellos.'],
    },
  ],
  [
    {
      name: 'Almirante Brea',
      lines: ['El mar se heló con mis barcos dentro. Un día se cansará él, no yo.'],
    },
    {
      name: 'Pescadora Lin',
      lines: ['Haces un agujero, esperas y no piensas. Lo difícil es lo último.'],
    },
  ],
  [
    {
      name: 'Sultana Nadira',
      lines: [
        'Una ciudad en el desierto no se conquista. Se le corta el agua. Por eso duermo en el pozo.',
      ],
    },
    {
      name: 'Aguador Tariq',
      lines: ['El primer vaso es gratis. El segundo también. Es que aquí el agua no se vende.'],
    },
  ],
  [
    {
      name: 'Boticaria Olmo',
      lines: ['El loto se abre de noche y se cierra si le mientes. Es mejor juez que muchos.'],
    },
    {
      name: 'Barquero Tuc',
      lines: ['Yo cruzo a todos. A los que tienen prisa, más despacio.'],
    },
  ],
  [
    {
      name: 'Condesa Ámbar',
      lines: ['Construimos con lava fría. Las casas salen negras, pero ninguna arde dos veces.'],
    },
    {
      name: 'Forjador Tizón',
      lines: [
        'La Ciudadela la levantó un gigante enamorado. Las puertas le quedaron un poco grandes.',
      ],
    },
  ],
  [
    {
      name: 'Vigilante Sexto',
      lines: ['Más allá de esta puerta no hay camino. Hay gente que sale igual, a mirar.'],
    },
    {
      name: 'Costurera Nin',
      lines: ['Remiendo capas. También remendaría el cielo, pero no me alcanza el hilo.'],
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
  /** Where the palace stands, in towns that have one: as far from the gates as can be. */
  const court = p.rings.length > 3 ? 62.5 : p.rings.length > 2 ? 41 : -99;
  const seat = Array.from({ length: 72 }, (_, i) => (i / 72) * Math.PI * 2).reduce((a, b) =>
    Math.min(...gates.map((g) => apart(b, g))) > Math.min(...gates.map((g) => apart(a, g))) + 1e-6
      ? b
      : a,
  );
  const houses: House[] = [];
  const add = (kind: HouseKind, a: number, ring: number, face = a + Math.PI) => {
    const [w, d] = SIZES[kind];
    houses.push({ kind, x: p.x + Math.sin(a) * ring, z: p.z + Math.cos(a) * ring, w, d, face });
  };
  /** Angles with room for a house, away from the gates. */
  const row = (ring: number, wide: number) => {
    const slots = Math.floor((Math.PI * 2 * ring) / wide);
    return Array.from({ length: slots }, (_, i) => (i / slots) * Math.PI * 2 + 0.2).filter(
      (a) =>
        gates.every((g) => apart(a, g) * ring > 5.6) &&
        // Room for the palace, and for the square before it.
        (Math.abs(ring - court) > 13 || apart(a, seat) * ring > SIZES.palacio[0] + 4.2),
    );
  };
  const kinds: HouseKind[] = ['herrero', 'taberna', 'alquimista', ...p.more];
  const free = row(p.rings[0], 8.2);
  free.forEach((a, i) => {
    // Shops spread around the square instead of standing in a row.
    const k = Math.floor((i * kinds.length) / free.length);
    const first = Math.ceil((k * free.length) / kinds.length) === i;
    add(first ? kinds[k] : 'casa', a, p.rings[0]);
  });
  if (court > 0) add('palacio', seat, court);
  for (let k = 1; k < p.rings.length; k++) {
    const ring = p.rings[k];
    const shift = (k - 1) * 4;
    row(ring, k > 1 ? 8.4 : 7.5).forEach((a, i) => {
      const kind = p.outer[(i + shift) % p.outer.length];
      // Towers only by the wall, or they would hide everything, and one temple is enough.
      const much =
        ['templo', 'molino'].includes(kind) &&
        houses.filter((h) => h.kind === kind).length > (kind === 'molino' ? 2 : 0);
      add(much || (kind === 'torre' && k < p.rings.length - 1) ? 'casona' : kind, a, ring);
    });
    // Stalls, trees and wells down the middle of the street between both rows.
    const mid = (p.rings[k - 1] + ring) / 2 + 0.2;
    const small: HouseKind[][] = [
      ['puesto', 'arbol', 'fuente', 'puesto', 'arbol', 'puesto'],
      ['arbol', 'jardin', 'puesto', 'arbol', 'pozo', 'jardin'],
      ['jardin', 'arbol', 'fuente', 'arbol', 'jardin', 'puesto'],
      ['arbol', 'puesto', 'arbol', 'jardin', 'pozo', 'arbol'],
    ];
    row(mid, n ? 8.6 : 6.6 + k).forEach((a, i) =>
      add(small[k - 1][i % 6], a, mid, a + (i % 2 ? Math.PI : 0)),
    );
  }
  // One of the capital is for sale.
  const own = n ? undefined : houses.find((h) => h.kind === 'casa');
  if (own) own.kind = 'hogar';
  const { name, x, z, r, rank, rings } = p;
  return {
    ...{ name, x, z, r, rank, rings },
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

/** Where one wakes up for the first time: on the road, with the city in sight. */
export const ARRIVAL: At & { face: number } = (() => {
  const [t, road] = [TOWNS[0], ROADS[0]];
  const far = (p: At) => Math.abs(Math.hypot(p.x - t.x, p.z - t.z) - t.r - 88);
  const p = road.reduce((a, b) => (far(b) < far(a) ? b : a));
  const face = Math.atan2(t.x - p.x, t.z - p.z);
  return { ...p, face };
})();
/** Nothing with teeth lives this close to it. */
const PEACE = 34;

/* ---------- ground ---------- */
export const STEP = 2.5;
export const SIDE = 834;
export const WATER = -1.35;
/** Width of the whole square that is drawn. */
export const SPAN = (SIDE - 1) * STEP;
const HALF = SPAN / 2;
let ground: Float32Array | undefined;
/** Metres to the nearest road at each corner, as they were found on the way. */
const gaps = new Float32Array(SIDE * SIDE).fill(99);
/** Places where the ground is levelled. */
const FLAT = [...TOWNS, FARM];
/** Heights at the corners of a grid, worked out once. */
export function heights(): Float32Array {
  if (ground) return ground;
  const g = new Float32Array(SIDE * SIDE);
  for (let j = 0; j < SIDE; j++)
    for (let i = 0; i < SIDE; i++) {
      const [x, z] = [i * STEP - HALF, j * STEP - HALF];
      const r = Math.hypot(x, z);
      // Nobody will ever see past the mountains.
      if (r > EDGE + 32) {
        g[j * SIDE + i] = 95;
        continue;
      }
      let h = (smooth(x / 30 + 7, z / 30) - 0.5) * 7 + (smooth(x / 11, z / 11 + 40) - 0.5) * 1.6;
      const gap = (gaps[j * SIDE + i] = roadGap(x, z));
      const road = Math.min(1, Math.max(0, (gap - 2) / 7));
      h = Math.max(h * 0.35, 0) * (1 - road) + h * road;
      // Broad hills, that open up before roads and towns.
      let hill = Math.max(0, smooth(x / 95 + 31, z / 95 + 5) - 0.42) * 30;
      hill *= Math.min(1, Math.max(0, (gap - 4) / 34));
      for (const t of FLAT) {
        if (Math.abs(x - t.x) > t.r + 46 || Math.abs(z - t.z) > t.r + 46) continue;
        const d = Math.hypot(x - t.x, z - t.z) - t.r;
        h *= Math.min(1, Math.max(0, (d - 3) / 12));
        hill *= Math.min(1, Math.max(0, (d - 6) / 40));
      }
      h = lift(x, z, mould(x, z, h + hill, gap), smooth);
      // Lords do not live under water.
      for (const u of UNIQUES) {
        const k = Math.min(1, (26 - Math.hypot(x - u.x, z - u.z)) / 12);
        if (k > 0) h += (Math.max(h, 0.6) - h) * k;
      }
      // A ring of mountains closes the world.
      if (r > EDGE - 3) h = Math.max(h, 0) + (r - EDGE + 3) ** 1.45 * 0.62;
      g[j * SIDE + i] = h;
    }
  return (ground = g);
}
/** Metres to the nearest road at a corner of the grid. */
export const gapAt = (i: number, j: number) => (heights(), gaps[j * SIDE + i]);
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

/* ---------- places worth finding ---------- */
export type SiteKind = 'mirador' | 'ruina' | 'cueva' | 'cumbre';
export interface Site extends At {
  kind: SiteKind;
  rank: Rank;
  /** Second of its kind in the region. */
  n?: number;
  /** The mountain it is on. */
  peak?: number;
  /** Way it looks. */
  face: number;
  /** Round things one bumps into. */
  blocks: { x: number; z: number; r: number }[];
}
/** Metres kept clear of trees around each one. */
const ROOM: Record<SiteKind, number> = { mirador: 6, ruina: 9, cueva: 7, cumbre: 8 };
/** The four stones of a ruin, always in the same corners. */
export const stonesOf = (s: Site): At[] =>
  [0, 1, 2, 3].map((i) => {
    const a = s.face + 0.9 + i * 1.5;
    return { x: s.x + Math.sin(a) * 4.6, z: s.z + Math.cos(a) * 4.6 };
  });
export const siteKey = (s: Site) =>
  s.kind === 'cumbre' ? 'k' + s.peak : s.kind[0] + s.rank + (s.n ? '-' + s.n : '');
/** How much bigger the doors of the caves in the mountains are. */
export const GRAND = 1.7;
/** The rock on both sides of the door of a cave, and the one behind. */
const jambs = (x: number, z: number, face: number, k: number) =>
  [-1, 1, 0].map((s) => ({
    x: x + Math.sin(face + s * 1.9) * (s ? 1.9 : -0.9) * k,
    z: z + Math.cos(face + s * 1.9) * (s ? 1.9 : -0.9) * k,
    r: (s ? 1.25 : 1.7) * k,
  }));
let places: Site[] | undefined;
/** A watchtower, a ruin and three hidden caves in each region, and what the mountains hold. */
export function sites(): Site[] {
  if (places) return places;
  const out: Site[] = [];
  const kinds: [SiteKind, number, number, number?][] = [
    ['mirador', 7, 17],
    ['ruina', 14, 99],
    ['cueva', 20, 99],
    ['cueva', 16, 99, 1],
    ['cueva', 16, 99, 2],
  ];
  REGIONS.forEach((r, n) => {
    const rank = n as Rank;
    for (const [kind, near, far, n] of kinds) {
      const rng = new Rng(n ? seedOf('s', kind, rank, n) : seedOf('s', kind, rank));
      // Fewer demands with every try, so there is always one.
      for (let t = 0; t < 6000; t++) {
        const [a, d] = [rng.range(0, Math.PI * 2), rng.range(kind === 'cueva' ? 150 : 115, 340)];
        const [x, z] = [r.x + Math.cos(a) * d, r.z + Math.sin(a) * d];
        // Against the mountains there would be no room to look at it.
        if (Math.hypot(x, z) > EDGE - 38) continue;
        const road = roadGap(x, z);
        if (road < near || (road > far && t < 3000) || !wild(x, z, near)) continue;
        if ([0, 1, 2, 3].some((k) => regionAt(x + (k - 1.5) * 8, z + (k % 2) * 8) !== rank))
          continue;
        if (UNIQUES.some((u) => Math.hypot(u.x - x, u.z - z) < 45)) continue;
        if (out.some((o) => Math.hypot(o.x - x, o.z - z) < 110)) continue;
        const h = [0, 1, 2, 3, 4, 5, 6, 7].map((k) =>
          heightAt(x + Math.cos(k * 0.785) * 5.5, z + Math.sin(k * 0.785) * 5.5),
        );
        if (Math.max(...h) - Math.min(...h) > 0.9 + t / 4000 || Math.min(...h) < WATER + 0.5)
          continue;
        const face = rng.range(0, 6.28);
        const s: Site = { kind, rank, x, z, face, blocks: [], ...(n && { n }) };
        s.blocks =
          kind === 'mirador'
            ? [{ x, z, r: 1.9 }]
            : kind === 'ruina'
              ? [...stonesOf(s).map((p) => ({ ...p, r: 0.6 })), { x, z, r: 0.75 }]
              : jambs(x, z, face, 1);
        out.push(s);
        break;
      }
    }
  });
  PEAKS.forEach((p, peak) => {
    const { rank } = p;
    mouthsOf(p).forEach((m, i) => {
      const n = 10 + peak * 2 + i;
      const { x, z, face } = m;
      out.push({ kind: 'cueva', rank, n, peak, x, z, face, blocks: jambs(x, z, face, GRAND) });
    });
    const at = { x: p.x, z: p.z };
    out.push({ kind: 'cumbre', rank, peak, ...at, face: p.from, blocks: [{ ...at, r: 1.1 }] });
  });
  return (places = out);
}
let sheets: (At & { rank: Rank })[] | undefined;
/** Twelve pages of a diary, two in each region. */
export function pages(): (At & { rank: Rank })[] {
  if (sheets) return sheets;
  const out: (At & { rank: Rank })[] = [];
  REGIONS.forEach((r, rank) => {
    const rng = new Rng(seedOf('n', rank));
    for (let t = 0, n = 0; n < 2 && t < 4000; t++) {
      const [a, d] = [rng.range(0, Math.PI * 2), rng.range(100, 345)];
      const [x, z] = [r.x + Math.cos(a) * d, r.z + Math.sin(a) * d];
      if (regionAt(x, z) !== rank || !wild(x, z, 5) || !bare(x, z)) continue;
      if (taken(x, z, 14)) continue;
      if (out.some((o) => Math.hypot(o.x - x, o.z - z) < 90)) continue;
      out.push({ x, z, rank: rank as Rank });
      n++;
    }
  });
  return (sheets = out);
}
let stones: (At & { rank: Rank; face: number })[] | undefined;
/** The seven steles: one hidden in each region, and the last one not far from where all begins. */
export function steles(): (At & { rank: Rank; face: number })[] {
  if (stones) return stones;
  const out: (At & { rank: Rank; face: number })[] = [];
  for (let i = 0; i < 7; i++) {
    const rank = (i < 6 ? i : 0) as Rank;
    const [r, rng] = [REGIONS[rank], new Rng(seedOf('st', i))];
    for (let t = 0; t < 8000; t++) {
      const [a, d] = [rng.range(0, Math.PI * 2), rng.range(120, 350)];
      const [x, z] = [r.x + Math.cos(a) * d, r.z + Math.sin(a) * d];
      if (regionAt(x, z) !== rank || !wild(x, z, 16) || !bare(x, z)) continue;
      // Not down in a dip, where it would be lost to sight.
      if (heightAt(x, z) < 0.2) continue;
      if (taken(x, z, 20) || pages().some((o) => Math.hypot(o.x - x, o.z - z) < 25)) continue;
      if (out.some((o) => Math.hypot(o.x - x, o.z - z) < 90)) continue;
      out.push({ x, z, rank, face: rng.range(0, 6.28) });
      break;
    }
  }
  return (stones = out);
}
const WINDS = ['norte', 'noreste', 'este', 'sureste', 'sur', 'suroeste', 'oeste', 'noroeste'];
/** Where a place is, as someone from the nearest town would tell it. */
export function rumour(p: At): string {
  const near = [...TOWNS].sort(
    (a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z),
  )[0];
  const [dx, dz] = [p.x - near.x, p.z - near.z];
  // On the map the north is up, and that is where z goes down.
  const wind = WINDS[(Math.round(Math.atan2(dx, -dz) / (Math.PI / 4)) + 8) % 8];
  return `a unos ${Math.round(Math.hypot(dx, dz) / 10) * 10} metros al ${wind} de ${near.name}`;
}
/** Someone lost in a region today. */
export function lostIn(rank: Rank, day: number): At {
  const rng = new Rng(seedOf('l', rank, day));
  const r = REGIONS[rank];
  for (let t = 0; t < 4000; t++) {
    const [a, d] = [rng.range(0, Math.PI * 2), rng.range(105, 270)];
    const [x, z] = [r.x + Math.cos(a) * d, r.z + Math.sin(a) * d];
    if (regionAt(x, z) !== rank || !wild(x, z, 6) || !bare(x, z)) continue;
    if (taken(x, z, 24)) continue;
    return { x, z };
  }
  return { x: r.x + 90, z: r.z + 90 };
}

/* ---------- camps ---------- */
/** Metres from the fire to the fence. */
export const CAMP = 11;
export interface Camp extends At {
  id: number;
  rank: Rank;
  name: string;
  /** Way out. */
  face: number;
  tents: (At & { face: number })[];
  chest: At;
  fence: (At & { a: number })[];
  blocks: (At & { r: number })[];
}
const CAMP_NAMES = [
  ['Campamento del Zorro', 'Los Tres Fuegos', 'Hondonada del Botín', 'La Era Vieja', 'Paso Hurón'],
  ['Refugio Quebrado', 'Campamento Nevisca', 'La Peletería', 'Boca Blanca', 'El Trineo Roto'],
  ['Empalizada Roja', 'Campo de los Tambores', 'Nido de Buitres', 'Las Estacas', 'Pozo Amargo'],
  ['Los Juncos Negros', 'Campamento Sapo', 'El Embarcadero', 'Lodo Hondo', 'La Balsa Hundida'],
  ['Campo de Brasas', 'Los Fundidores', 'Cresta Tiznada', 'Horno Frío', 'El Yunque Partido'],
  ['Último Estandarte', 'Campo sin Sombra', 'Los Desertores', 'La Tienda del Rey', 'Fuego Violeta'],
];
let bases: Camp[] | undefined;
/** Camps in each region. */
export const CAMPS = 5;
/** On level ground, always in the same place. */
export function camps(): Camp[] {
  if (bases) return bases;
  const out: Camp[] = [];
  REGIONS.forEach((r, n) => {
    const rank = n as Rank;
    const rng = new Rng(seedOf('k', rank));
    let left = CAMPS;
    for (let t = 0; t < 9000 && left; t++) {
      const [a, d] = [rng.range(0, Math.PI * 2), rng.range(110, 345)];
      const [x, z] = [r.x + Math.cos(a) * d, r.z + Math.sin(a) * d];
      if (Math.hypot(x, z) > EDGE - 40 || !wild(x, z, 18) || townAt(x, z, 35) >= 0) continue;
      if ([0, 1, 2, 3].some((k) => regionAt(x + (k - 1.5) * 9, z + (k % 2) * 10) !== rank))
        continue;
      const far = (p: At, k: number) => Math.hypot(p.x - x, p.z - z) > k;
      if (!UNIQUES.every((u) => far(u, 60)) || !sites().every((s) => far(s, 45))) continue;
      if (!out.every((o) => far(o, 100))) continue;
      const h = Array.from({ length: 16 }, (_, k) =>
        heightAt(
          x + Math.cos(k * 0.785) * (k > 7 ? 11 : 6),
          z + Math.sin(k * 0.785) * (k > 7 ? 11 : 6),
        ),
      );
      if (Math.max(...h) - Math.min(...h) > 1.4 + t / 2500 || Math.min(...h) < WATER + 0.6)
        continue;
      const face = rng.range(0, 6.28);
      const on = (b: number, q: number): At => ({
        x: x + Math.sin(face + b) * q,
        z: z + Math.cos(face + b) * q,
      });
      const tents = [1.25, -1.25, 2.3, -2.3].map((b) => ({
        ...on(b, 7.4),
        face: face + b + Math.PI,
      }));
      // Open at the front, and with a gap behind for those who prefer to sneak in.
      const fence = Array.from({ length: 30 }, (_, i) => (i / 30) * Math.PI * 2)
        .filter((b) => apart(b, 0) > 0.42 && apart(b, 2.75) > 0.2)
        .map((b) => ({ ...on(b, CAMP), a: face + b }));
      const chest = on(Math.PI, 6.6);
      out.push({
        id: rank * CAMPS + CAMPS - left,
        rank,
        name: CAMP_NAMES[rank][CAMPS - left],
        x,
        z,
        face,
        tents,
        chest,
        fence,
        blocks: [
          { x, z, r: 0.95 },
          { ...chest, r: 0.85 },
          ...tents.map((q) => ({ x: q.x, z: q.z, r: 1.55 })),
          ...fence.map((q) => ({ x: q.x, z: q.z, r: 0.75 })),
        ],
      });
      left--;
    }
  });
  return (bases = out);
}
/** Where the best of each region trains: open ground, not far from its middle. */
let rings: At[] | null = null;
export function masters(): At[] {
  return (rings ??= REGIONS.map((r, rank) => {
    const rng = new Rng(seedOf('x', rank));
    for (let t = 0; ; t++) {
      const [a, d] = [rng.range(0, Math.PI * 2), rng.range(60, 120 + t / 10)];
      const p = { x: r.x + Math.cos(a) * d, z: r.z + Math.sin(a) * d };
      const far = (o: At, k: number) => Math.hypot(o.x - p.x, o.z - p.z) > k;
      if (regionAt(p.x, p.z) !== rank || !wild(p.x, p.z, 7) || !bare(p.x, p.z)) continue;
      if (townAt(p.x, p.z, 26) >= 0 || onLand(p.x, p.z, 40)) continue;
      if (UNIQUES.every((u) => far(u, 50)) && camps().every((c) => far(c, 50)))
        if (sites().every((s) => far(s, 30))) return p;
    }
  }));
}
/** Too close to something that has its own place. */
const taken = (x: number, z: number, d: number) =>
  masters().some((m) => Math.hypot(m.x - x, m.z - z) < d) ||
  UNIQUES.some((u) => Math.hypot(u.x - x, u.z - z) < d) ||
  sites().some((s) => Math.hypot(s.x - x, s.z - z) < Math.min(d, 16)) ||
  camps().some((c) => Math.hypot(c.x - x, c.z - z) < d + 4);
/** Camps are manned again every three hours. */
export const campEnds = (now: number) => (Math.floor(now / (180 * MINUTE)) + 1) * 180 * MINUTE;
export const campChest = (c: Camp) => `kc:${c.id}`;
const CREW: [MonsterId, MonsterId, MonsterId][] = [
  ['goblin', 'lobo', 'goblin'],
  ['lobo', 'goblin', 'serpiente'],
  ['orco', 'escorpion', 'minotauro'],
  ['lagarto', 'espectro', 'ent'],
  ['orco', 'escorpion', 'demonio'],
  ['caballero', 'demonio', 'caballero'],
];
/** Three camps of the five in each region are not of monsters. */
export const banditsAt = (c: Pick<Camp, 'id'>) => (c.id % 5) % 4 > 0;
/** Two pairs on watch, and the captain before the chest. */
export function guardsOf(c: Camp, until: number): Roamer[] {
  const [a, b, chief] = CREW[c.rank];
  const at = (q: number, d: number): At => ({
    x: c.x + Math.sin(c.face + q) * d,
    z: c.z + Math.cos(c.face + q) * d,
  });
  const base = { until, rank: c.rank, camp: c.id };
  if (banditsAt(c)) {
    // A school that has lost its way: fewer than the monsters, and much better at it.
    const school = schoolOf(new Rng(seedOf('b', c.id)), c.rank);
    return [
      { ...base, ...at(0.1, 8.6), key: `rk:${c.id}:0`, monster: a, school, count: 1 },
      { ...base, ...at(1.9, 3.6), key: `rk:${c.id}:1`, monster: b, school, count: 2 },
      { ...base, ...at(Math.PI, 3.9), key: `rk:${c.id}:2`, monster: chief, school, count: 1, chief: true }, // prettier-ignore
    ];
  }
  return [
    { ...base, ...at(0.1, 8.6), key: `rk:${c.id}:0`, monster: a, count: 2 },
    { ...base, ...at(1.9, 3.6), key: `rk:${c.id}:1`, monster: b, count: 2 },
    { ...base, ...at(Math.PI, 3.9), key: `rk:${c.id}:2`, monster: chief, count: 1, chief: true },
  ];
}

/* ---------- things that grow ---------- */
export type PropKind = 'arbol' | 'alto' | 'roca' | 'mata';
export interface Prop extends At {
  kind: PropKind;
  /** Land it grows in: a region, or one of the landscapes. */
  region: number;
  size: number;
  turn: number;
  /** Zero when it can be walked through. */
  r: number;
  key: string;
}
/** Trees and rocks taken down, until they grow back. */
export const GONE = new Set<string>();
/** What the player has put up: the round things of its walls, its floors, and what grew below. */
export const BUILT = {
  blocks: [] as (At & { r: number })[],
  over: new Set<string>(),
  floor: undefined as ((x: number, z: number) => number | undefined) | undefined,
  gone: (key: string) => GONE.has(key) || BUILT.over.has(key),
};
export const REGROW = 10 * 60_000;
/** In some lands what stands like a tree is stone. */
export const stuffOf = (p: Pick<Prop, 'kind' | 'region'>): 'madera' | 'piedra' =>
  p.kind === 'roca' ||
  p.region === 5 ||
  p.region === GLASS ||
  (p.kind === 'alto' && [2, 4, CRATER].includes(p.region))
    ? 'piedra'
    : 'madera';
export const CELL = 5;
/** Out of a hundred spots, how many have a tree of each kind, a rock or a bush. */
const GROWTH: number[][] = [
  ...REGIONS.map(() => [20, 12, 12, 24]),
  [48, 24, 5, 20],
  [16, 9, 17, 34],
  [44, 28, 7, 10],
  [0, 5, 7, 12],
  [38, 26, 5, 28],
  [9, 14, 24, 14],
  [22, 20, 14, 26],
  [5, 7, 2, 30],
  [42, 10, 6, 30],
  [14, 12, 14, 30],
];
/** Water in the desert: the only place there where trees grow. */
const OASIS = LANDSCAPES[SANDS - 6];
const props = new Map<number, Prop | null>();
const seedOf = (...n: (string | number)[]) => hash(n.join());
export function propIn(i: number, j: number): Prop | null {
  const key = i * 4096 + j;
  const known = props.get(key);
  if (known !== undefined) return known;
  const rng = new Rng(seedOf('p', i, j));
  const x = (i + rng.range(0.15, 0.85)) * CELL;
  const z = (j + rng.range(0.15, 0.85)) * CELL;
  const dice = rng.next();
  const land = landAt(x, z);
  const green = land === SANDS && Math.hypot(x - OASIS.x, z - OASIS.z) < 27;
  let left = dice * 100;
  const n = (green ? [46, 0, 6, 34] : GROWTH[land]).findIndex((k) => (left -= k) < 0);
  const kind = n < 0 ? null : (['arbol', 'alto', 'roca', 'mata'] as const)[n];
  let prop: Prop | null = null;
  if (
    kind &&
    Math.hypot(x, z) < EDGE &&
    townAt(x, z, 4) < 0 &&
    !onLand(x, z, 3) &&
    roadGap(x, z) > (kind === 'mata' ? 2.2 : 3.6) &&
    heightAt(x, z) > WATER + 0.35 &&
    UNIQUES.every((u) => Math.hypot(u.x - x, u.z - z) > 7) &&
    sites().every((s) => Math.hypot(s.x - x, s.z - z) > ROOM[s.kind]) &&
    camps().every((c) => Math.hypot(c.x - x, c.z - z) > CAMP + 2.5)
  ) {
    const size = rng.range(0.8, 1.35);
    const up = peakAt(x, z);
    if (up >= 0) {
      const t = heightAt(x, z) / PEAKS[up].high;
      // Woods at the foot, a few pines among the rocks, and nothing at all near the top.
      const no = trailGap(up, x, z) < 4.6 || t > 0.78 || (kind !== 'roca' && steep(x, z));
      if (no || (t > 0.4 && kind !== 'alto' && kind !== 'roca')) {
        props.set(key, null);
        return null;
      }
    }
    prop = {
      kind,
      x,
      z,
      size,
      key: `pr:${i},${j}`,
      region: land,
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
/** Too much of a slope to stand on for long. */
function steep(x: number, z: number): boolean {
  if (peakAt(x, z) < 0) return false;
  const h = heightAt(x, z);
  return [0, 1, 2, 3].some(
    (k) => Math.abs(heightAt(x + Math.sin(k * 1.571) * 1.8, z + Math.cos(k * 1.571) * 1.8) - h) > 1,
  );
}
const wet = (x: number, z: number) => heightAt(x, z) < WATER - 0.45;
/** Moves a round body, sliding along trees, houses, walls and shores. */
/** Where one walks: how high it is, and what gets in the way. */
export interface Ground {
  height(x: number, z: number): number;
  /** Moves a round body, sliding along whatever it touches. */
  move(at: At, dx: number, dz: number, r: number): At;
  /** Indoors only: whether nothing but air stands between two points. */
  clear?(a: At, b: At): boolean;
  /** Outdoors only: how high the building over that point gets, for who comes flying. */
  roof?(x: number, z: number): number;
}
export function wander(at: At, dx: number, dz: number, r: number): At {
  let { x, z } = at;
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.25));
  for (let i = 0; i < n; i++) {
    const old = { x, z };
    const here = heightAt(x, z);
    /** Not into the water, nor up a wall of rock. */
    const step = Math.max(Math.abs(dx), Math.abs(dz)) / n;
    // The mountains are climbed by their trail, or from the air.
    const most = peakAt(x, z) < 0 ? 0.95 : 0.01 + step * 1.25;
    const shut = (a: number, b: number) => wet(a, b) || heightAt(a, b) - here > most;
    if (!shut(x + dx / n, z)) x += dx / n;
    if (!shut(x, z + dz / n)) z += dz / n;
    const push = (px: number, pz: number, reach: number) => {
      const d = Math.hypot(x - px, z - pz);
      if (d >= reach) return;
      const [ux, uz] = d > 0.001 ? [(x - px) / d, (z - pz) / d] : [0, 1];
      [x, z] = [px + ux * reach, pz + uz * reach];
    };
    for (const p of propsNear({ x, z }, 3)) if (p.r && !BUILT.gone(p.key)) push(p.x, p.z, p.r + r);
    for (const b of BUILT.blocks)
      if (Math.abs(b.x - x) < 3 && Math.abs(b.z - z) < 3) push(b.x, b.z, b.r + r);
    for (const s of sites())
      if (Math.abs(s.x - x) < 9 && Math.abs(s.z - z) < 9)
        for (const b of s.blocks) push(b.x, b.z, b.r + r);
    for (const c of camps())
      if (Math.abs(c.x - x) < CAMP + 2 && Math.abs(c.z - z) < CAMP + 2)
        for (const b of c.blocks) push(b.x, b.z, b.r + r);
    /** The walls of a house. */
    const lean = (h: House) => {
      const [ox, oz] = [x - h.x, z - h.z];
      if (Math.abs(ox) > 12 || Math.abs(oz) > 12) return;
      const [c, s] = [Math.cos(h.face), Math.sin(h.face)];
      const [a, b] = [ox * c - oz * s, ox * s + oz * c];
      const [ga, gb] = [h.w + r - Math.abs(a), h.d + r - Math.abs(b)];
      if (ga <= 0 || gb <= 0) return;
      const [na, nb] =
        ga < gb ? [a + ga * (Math.sign(a) || 1), b] : [a, b + gb * (Math.sign(b) || 1)];
      [x, z] = [h.x + na * c + nb * s, h.z - na * s + nb * c];
    };
    if (onLand(x, z, 3)) {
      for (const b of FARM_BLOCKS)
        if (Math.abs(b.x - x) < 3 && Math.abs(b.z - z) < 3) push(b.x, b.z, b.r + r);
      FARM_HOUSES.forEach(lean);
    }
    const t = TOWNS[townAt(x, z, 3)];
    if (t) {
      push(t.x, t.z, 1.5 + r);
      for (const f of t.folk) push(f.x, f.z, 0.45 + r);
      t.houses.forEach(lean);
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
function roof(x: number, z: number): number {
  const t = TOWNS[townAt(x, z, 4)];
  for (const h of t?.houses ?? (onLand(x, z) ? FARM_HOUSES : [])) {
    const [ox, oz] = [x - h.x, z - h.z];
    if (Math.abs(ox) > 12 || Math.abs(oz) > 12) continue;
    const [c, s] = [Math.cos(h.face), Math.sin(h.face)];
    const [a, b] = [Math.abs(ox * c - oz * s), Math.abs(ox * s + oz * c)];
    if (a < h.w + 0.45 && b < h.d + 0.45) return heightAt(h.x, h.z) + SIZES[h.kind][2];
  }
  return -99;
}
export const LAND: Ground = {
  height: (x, z) => Math.max(heightAt(x, z), BUILT.floor?.(x, z) ?? -99),
  move: wander,
  roof,
};

/* ---------- what the clock brings ---------- */
const MINUTE = 60_000;
/** Dry open ground, away from towns and roads. */
const open = (x: number, z: number, road: number) =>
  Math.hypot(x, z) < EDGE - 8 &&
  townAt(x, z, 9) < 0 &&
  !onLand(x, z, 9) &&
  roadGap(x, z) > road &&
  heightAt(x, z) > WATER + 0.3;
/** The same, and off the mountains: for what never moves. */
const wild = (x: number, z: number, road: number) => peakAt(x, z, 4) < 0 && open(x, z, road);
/** The same, but on a mountain only by its trail. */
function calm(x: number, z: number, road: number): boolean {
  const n = peakAt(x, z);
  return open(x, z, road) && (n < 0 || trailGap(n, x, z) < 3);
}

/** Keeps what has been worked out for each square of land while its time lasts. */
function remember<T>() {
  const kept = new Map<string, T | null>();
  let time = NaN;
  return (slot: number, key: string, make: () => T | null): T | null => {
    if (slot !== time || kept.size > 4000) kept.clear();
    time = slot;
    let one = kept.get(key);
    if (one === undefined) kept.set(key, (one = make()));
    return one;
  };
}
const REMEMBER = {
  roamers: remember<Roamer>(),
  rifts: remember<Rift[]>(),
  caches: remember<Cache>(),
  sources: remember<Source>(),
};

/** No trunk or rock on top of it. */
const bare = (x: number, z: number) => propsNear({ x, z }, 3.4).every((p) => !p.r);

/** The only ones of their kind: a legend and a colossus in each region. Back the next day. */
type Lord = At & {
  name: string;
  monster: MonsterId;
  rank: Rank;
  huge?: boolean;
  /** Hits like those of another land. */
  as?: Rank;
};
export const UNIQUES: Lord[] = spread<Lord>([
  { name: 'Colmillo Blanco', monster: 'lobo', rank: 0, x: -194, z: 158 },
  { name: 'Vidriera, la Tejedora', monster: 'arana', rank: 1, x: -145, z: -519 },
  { name: 'Grom Rompemontes', monster: 'orco', rank: 2, x: 466, z: -308 },
  { name: 'La Dama del Fango', monster: 'espectro', rank: 3, x: -449, z: -273 },
  { name: 'Ignaroth', monster: 'dragon', rank: 4, x: 449, z: 387 },
  { name: 'El Rey sin Corona', monster: 'caballero', rank: 5, x: -449, z: 453 },
  { name: 'Viejo Tronchasendas', monster: 'jabali', rank: 0, x: 150, z: 130, huge: true },
  {
    name: 'Nívea, la Sierpe del Deshielo',
    monster: 'serpiente',
    rank: 1,
    x: 200,
    z: -560,
    huge: true,
  },
  { name: 'Asterión sin Laberinto', monster: 'minotauro', rank: 2, x: 580, z: 60, huge: true },
  { name: 'Raízmadre', monster: 'ent', rank: 3, x: -590, z: 20, huge: true },
  { name: 'Sol Caído', monster: 'fenix', rank: 4, x: 260, z: 560, huge: true },
  { name: 'Azgaroth, Puño del Vacío', monster: 'demonio', rank: 5, x: -250, z: 580, huge: true },
  // Only for whoever gets that far in the tale. It must stay in the place that SELF says.
  { name: 'La Voz con tu Cara', monster: 'caballero', rank: 0, x: 0, z: 230, as: 5 },
]);
export interface Roamer extends At {
  key: string;
  until: number;
  monster: MonsterId;
  count: number;
  rank: Rank;
  /** Index in UNIQUES. */
  unique?: number;
  /** Only out after dark: stronger, and with more to give. */
  night?: boolean;
  /** Watches over a camp: which one, and whether it is its captain. */
  camp?: number;
  chief?: boolean;
  /** One of the Seven. */
  legend?: number;
  /** Not monsters: people who fight like the hunter, of this school. */
  school?: SchoolId;
  /** The best of them in the region: its place in MASTERS. */
  master?: number;
  /** It has come looking for the hunter. */
  dare?: boolean;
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

const BLOCK = 46;
/** Who lives in each region. */
const LOCALS: MonsterId[][] = [
  ['lobo', 'goblin', 'jabali'],
  ['lobo', 'arana', 'golem', 'serpiente'],
  ['goblin', 'orco', 'escorpion', 'minotauro'],
  ['arana', 'espectro', 'ent', 'serpiente'],
  ['golem', 'fenix', 'escorpion', 'dragon'],
  ['demonio', 'caballero', 'espectro', 'dragon'],
  // Landscapes.
  ['oso', 'lobo', 'jabali', 'hongo'],
  ['lagarto', 'goblin', 'oso'],
  ['yeti', 'lobo', 'arana', 'yeti'],
  ['gusano', 'momia', 'escorpion', 'gusano'],
  ['lagarto', 'hongo', 'serpiente', 'lagarto'],
  ['golem', 'fenix', 'gusano', 'dragon'],
  ['hongo', 'espectro', 'golem', 'caballero'],
  ['jabali', 'goblin', 'lobo'],
  ['lobo', 'goblin', 'hongo'],
  ['escorpion', 'orco', 'serpiente', 'golem'],
];
/** Those who take over at night in each region. */
const NOCTURNAL: MonsterId[][] = [
  ['espectro', 'murcielago'],
  ['espectro', 'caballero'],
  ['caballero', 'escorpion'],
  ['caballero', 'demonio'],
  ['demonio', 'espectro'],
  ['demonio', 'caballero'],
];
/** Groups of monsters around a point; new ones every quarter of an hour. */
function roamerIn(i: number, j: number, slot: number, dark: boolean): Roamer | null {
  const rng = new Rng(seedOf('m', i, j, slot));
  const x = (i + rng.range(0.25, 0.75)) * BLOCK;
  const z = (j + rng.range(0.25, 0.75)) * BLOCK;
  if (rng.next() > 0.85 || !calm(x, z, 5)) return null;
  if (taken(x, z, 26) || Math.hypot(x - ARRIVAL.x, z - ARRIVAL.z) < PEACE) return null;
  if (onLand(x, z, 40)) return null;
  const rank = regionAt(x, z);
  const day = rng.pick(LOCALS[landAt(x, z)]);
  // One out of three is somebody training on their own, or with a friend. At night, fewer.
  const who = new Rng(seedOf('f', i, j, slot));
  if (who.next() < (dark ? 0.16 : 0.34))
    return {
      ...{ x, z, rank, key: `rf:${i},${j}`, until: (slot + 1) * 15 * MINUTE, monster: day },
      ...{ school: schoolOf(who, rank), count: who.next() < 0.5 ? 2 : 1 },
    };
  return {
    x,
    z,
    rank,
    ...(dark && { night: true }),
    key: `rm:${i},${j}${dark ? 'n' : ''}`,
    until: (slot + 1) * 15 * MINUTE,
    monster: dark && rng.next() < 0.6 ? rng.pick(NOCTURNAL[rank]) : day,
    count: rng.next() < 0.4 ? 2 : 1,
  };
}
export function roamers(at: At, d: number, now: number): Roamer[] {
  const slot = Math.floor(now / (15 * MINUTE));
  const dark = isNight(now);
  const out: Roamer[] = [];
  for (let i = Math.floor((at.x - d) / BLOCK); i <= (at.x + d) / BLOCK; i++)
    for (let j = Math.floor((at.z - d) / BLOCK); j <= (at.z + d) / BLOCK; j++) {
      const one = REMEMBER.roamers(slot, `${i},${j},${dark}`, () => roamerIn(i, j, slot, dark));
      if (one && Math.hypot(one.x - at.x, one.z - at.z) <= d) out.push(one);
    }
  camps().forEach((c) => {
    if (Math.hypot(c.x - at.x, c.z - at.z) > d + 8) return;
    const until = campEnds(now);
    guardsOf(c, until).forEach((g) => {
      if (Math.hypot(g.x - at.x, g.z - at.z) < d) out.push(g);
    });
  });
  const tomorrow = new Date(now).setHours(24, 0, 0, 0);
  UNIQUES.forEach((u, i) => {
    if (Math.hypot(u.x - at.x, u.z - at.z) < d)
      out.push({
        ...u,
        rank: u.as ?? u.rank,
        key: `ru:${i}`,
        until: tomorrow,
        count: 1,
        unique: i,
      });
  });
  masters().forEach((p, i) => {
    if (Math.hypot(p.x - at.x, p.z - at.z) > d) return;
    const { school } = MASTERS[i];
    out.push({ ...p, rank: i as Rank, key: `rx:${i}`, until: tomorrow, monster: 'goblin', count: 1, school, master: i }); // prettier-ignore
  });
  return out;
}
/** Six rifts open in each region every hour. */
export function rifts(now: number): Rift[] {
  const slot = Math.floor(now / (60 * MINUTE));
  return REMEMBER.rifts(slot, '', () => riftsOf(slot))!;
}
const riftsOf = (slot: number): Rift[] =>
  REGIONS.flatMap((r, rank) => {
    const rng = new Rng(seedOf('b', rank, slot));
    const out: Rift[] = [];
    for (let tries = 0; out.length < 6 && tries < 1400; tries++) {
      const [a, d] = [rng.range(0, Math.PI * 2), rng.range(95, 355)];
      const [x, z] = [r.x + Math.cos(a) * d, r.z + Math.sin(a) * d];
      if (regionAt(x, z) !== rank || !calm(x, z, 6) || !bare(x, z)) continue;
      if (taken(x, z, 22)) continue;
      if (out.some((o) => Math.hypot(o.x - x, o.z - z) < 90)) continue;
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
/** Side of the squares that hold one each, in metres. */
const CHESTS = 62;
/** Chests by the wayside, refilled every day. */
export function caches(at: At, d: number, now: number): Cache[] {
  const midnight = new Date(now).setHours(24, 0, 0, 0);
  const out: Cache[] = [];
  const B = CHESTS;
  for (let i = Math.floor((at.x - d) / B); i <= (at.x + d) / B; i++)
    for (let j = Math.floor((at.z - d) / B); j <= (at.z + d) / B; j++) {
      const one = REMEMBER.caches(midnight, `${i},${j}`, () => cacheIn(i, j, midnight));
      if (one && Math.hypot(one.x - at.x, one.z - at.z) <= d) out.push(one);
    }
  return out;
}
function cacheIn(i: number, j: number, midnight: number): Cache | null {
  const B = CHESTS;
  const seed = seedOf('c', i, j, midnight);
  const rng = new Rng(seed);
  if (rng.next() > 0.6) return null;
  // Tries a few places, as many have a tree, water or a road.
  for (let k = 0; k < 8; k++) {
    const x = (i + rng.range(0.1, 0.9)) * B;
    const z = (j + rng.range(0.1, 0.9)) * B;
    if (
      calm(x, z, 4) &&
      bare(x, z) &&
      !camps().some((c) => Math.hypot(c.x - x, c.z - z) < CAMP + 4)
    )
      return { x, z, seed, rank: regionAt(x, z), key: `rc:${i},${j}`, until: midnight };
  }
  return null;
}

export type NodeKind = 'planta' | 'escudo' | 'veta' | 'diamante' | 'pesca';
export interface Source extends At {
  key: string;
  until: number;
  kind: NodeKind;
  rank: Rank;
  /** The good kind. */
  rare: boolean;
  seed: number;
}
/** Side of the squares that hold one each, in metres. */
const SPRINGS = 30;
/** Plants, ore and fishing spots; they come back every half an hour. */
export function sources(at: At, d: number, now: number): Source[] {
  const slot = Math.floor(now / (30 * MINUTE));
  const out: Source[] = [];
  const B = SPRINGS;
  for (let i = Math.floor((at.x - d) / B); i <= (at.x + d) / B; i++)
    for (let j = Math.floor((at.z - d) / B); j <= (at.z + d) / B; j++) {
      const one = REMEMBER.sources(slot, `${i},${j}`, () => sourceIn(i, j, slot));
      if (one && Math.hypot(one.x - at.x, one.z - at.z) < d) out.push(one);
    }
  return out;
}
function sourceIn(i: number, j: number, slot: number): Source | null {
  const B = SPRINGS;
  const seed = seedOf('g', i, j, slot);
  const rng = new Rng(seed);
  const dice = rng.next();
  const rare = rng.next() < 0.2;
  for (let k = 0; k < 14; k++) {
    const x = (i + rng.range(0.1, 0.9)) * B;
    const z = (j + rng.range(0.1, 0.9)) * B;
    if (Math.hypot(x, z) > EDGE - 8 || townAt(x, z, 5) >= 0 || onLand(x, z, 5)) continue;
    const h = heightAt(x, z);
    let kind: NodeKind | null = null;
    // Fish keep near the shore, where a line can reach them.
    if (h < WATER - 0.5) {
      const shore = [0, 1, 2, 3, 4, 5, 6, 7].some(
        (q) => heightAt(x + Math.cos(q * 0.785) * 4.4, z + Math.sin(q * 0.785) * 4.4) > WATER + 0.1,
      );
      if (shore) kind = 'pesca';
    } else if (dice < 0.74 && calm(x, z, 3.4) && bare(x, z))
      kind = dice < 0.34 ? 'planta' : dice < 0.46 ? 'escudo' : dice < 0.68 ? 'veta' : 'diamante';
    if (!kind || camps().some((c) => Math.hypot(c.x - x, c.z - z) < CAMP + 2)) continue;
    if (sites().some((s) => Math.hypot(s.x - x, s.z - z) < ROOM[s.kind])) continue;
    return {
      x,
      z,
      kind,
      rare,
      seed,
      rank: regionAt(x, z),
      key: `rn:${i},${j}`,
      until: (slot + 1) * 30 * MINUTE,
    };
  }
  return null;
}

export function roamerFight(g: Roamer, playerLevel: number, seed: number) {
  const base = dungeonLevel(g.rank, playerLevel);
  if (g.school) {
    const n = playerLevel >= 4 ? g.count : 1;
    const level = base + (g.master !== undefined ? 2 : n > 1 ? -2 : 0);
    return {
      ...fighterFight({ ...g, school: g.school, count: n }, Math.max(1, level), seed),
      ...{ spotKey: g.key, spotUntil: g.until, world: true },
    };
  }
  const u = g.unique === undefined ? null : UNIQUES[g.unique];
  const count = playerLevel >= 4 ? g.count : 1;
  const late = g.night ? 2 : 0;
  const level = u ? base + (u.huge ? 4 : 2) : count > 1 ? Math.max(1, base - 2) : base;
  const lord = !!u || !!g.chief;
  const foes = Array.from({ length: count }, () => monsterFoe(g.monster, level + late, lord));
  if (lord) {
    // Tuned for one hunter: a captain falls sooner than the lord of a dungeon, a colossus does not.
    const [hp, atk] = !u
      ? [0.42, 0.8]
      : u.huge
        ? [1.15, 1]
        : g.unique === SELF
          ? [1.3, 1]
          : [0.7, 0.92];
    if (u) foes[0].name = u.name;
    foes[0].hp = Math.round(foes[0].hp * hp);
    foes[0].atk = Math.round(foes[0].atk * atk);
  }
  const enc: Encounter = {
    kind: 'monstruo',
    title: u?.name ?? foes[0].name,
    foes,
    allies: [],
    rank: g.rank,
    seed,
    spotKey: g.key,
    spotUntil: g.until,
    world: true,
    unique: g.unique,
    night: g.night,
  };
  return enc;
}
