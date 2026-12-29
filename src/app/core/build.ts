import type { MatId } from './models';
import {
  At,
  BUILT,
  CAMP,
  camps,
  EDGE,
  heightAt,
  propsNear,
  roadGap,
  sites,
  townAt,
  WATER,
} from './realm';

/** What can be put up in the virtual world, piece by piece, wherever there is room. */
export type PieceId =
  | 'hoguera'
  | 'tienda'
  | 'suelo'
  | 'muro'
  | 'puerta'
  | 'piedra'
  | 'techo'
  | 'valla'
  | 'taller'
  | 'caldero'
  | 'huerto'
  | 'antorcha'
  | 'estandarte';
/** Floors and roofs fill a cell, walls go on its sides, and the rest stands anywhere. */
type Shape = 'celda' | 'lado' | 'suelto';
export interface PieceDef {
  name: string;
  icon: string;
  text: string;
  needs: Partial<Record<MatId, number>>;
  shape: Shape;
  /** Room it takes, for those that stand alone. */
  r: number;
}
export const PIECES: Record<PieceId, PieceDef> = {
  hoguera: {
    name: 'Hoguera',
    icon: 'flame',
    text: 'Descansa junto a ella y recuperas toda la vida.',
    needs: { madera: 4, piedra: 2 },
    shape: 'suelto',
    r: 0.8,
  },
  tienda: {
    name: 'Tienda',
    icon: 'tent',
    text: 'Si caes cerca, despiertas aquí y no en la ciudad.',
    needs: { madera: 6, hierba: 3 },
    shape: 'suelto',
    r: 1.5,
  },
  suelo: {
    name: 'Suelo',
    icon: 'floor',
    text: 'La base de una casa. Lo demás se engancha a él.',
    needs: { madera: 3 },
    shape: 'celda',
    r: 0,
  },
  muro: {
    name: 'Pared',
    icon: 'wall',
    text: 'Pared de tablas con su ventana.',
    needs: { madera: 4 },
    shape: 'lado',
    r: 0,
  },
  puerta: {
    name: 'Puerta',
    icon: 'door',
    text: 'Una pared con hueco para pasar.',
    needs: { madera: 4 },
    shape: 'lado',
    r: 0,
  },
  piedra: {
    name: 'Muralla',
    icon: 'rock',
    text: 'Pared de piedra con almenas.',
    needs: { piedra: 5 },
    shape: 'lado',
    r: 0,
  },
  techo: {
    name: 'Tejado',
    icon: 'house',
    text: 'Va encima de las paredes.',
    needs: { madera: 4, hierba: 1 },
    shape: 'celda',
    r: 0,
  },
  valla: {
    name: 'Valla',
    icon: 'fence',
    text: 'Los monstruos no la cruzan.',
    needs: { madera: 2 },
    shape: 'lado',
    r: 0,
  },
  taller: {
    name: 'Taller',
    icon: 'hammer',
    text: 'Forjas como en la herrería, sin ir a la ciudad.',
    needs: { madera: 8, piedra: 4, hierro: 2 },
    shape: 'suelto',
    r: 0.95,
  },
  caldero: {
    name: 'Caldero',
    icon: 'flask',
    text: 'Preparas las pociones y elixires de la alquimista.',
    needs: { piedra: 4, hierro: 3 },
    shape: 'suelto',
    r: 0.75,
  },
  huerto: {
    name: 'Huerto',
    icon: 'leaf',
    text: 'Da hierba clara y hojas de escudo cada 4 horas.',
    needs: { madera: 4, hierba: 4 },
    shape: 'suelto',
    r: 1.3,
  },
  antorcha: {
    name: 'Antorcha',
    icon: 'sun',
    text: 'Luz para la noche.',
    needs: { madera: 1, hierba: 1 },
    shape: 'suelto',
    r: 0.2,
  },
  estandarte: {
    name: 'Estandarte',
    icon: 'flag',
    text: 'Tu bandera, con el color de tu aura.',
    needs: { madera: 3, flor: 1 },
    shape: 'suelto',
    r: 0.25,
  },
};
export const PIECE_IDS = Object.keys(PIECES) as PieceId[];
/** Pieces that one can have at once. */
export const MOST = 80;
export const CELL_SIDE = 3;
/** From the floor to the roof. */
export const WALL = 2.7;
export const GROWS = 4 * 3600_000;

export interface Piece extends At {
  k: PieceId;
  /** Way it faces. */
  a: number;
  /** Height of its foot. */
  y: number;
  /** Until when a garden has nothing to give. */
  t?: number;
}
export interface Spot extends Piece {
  /** Why it cannot go there, if it cannot. */
  no?: string;
}

const round = (n: number) => Math.round(n * 100) / 100;
/** From the world to the axes of something that faces `a`, and back. */
const into = (dx: number, dz: number, a: number): [number, number] => {
  const [c, s] = [Math.cos(a), Math.sin(a)];
  return [dx * c - dz * s, dx * s + dz * c];
};
const out = (u: number, v: number, a: number): [number, number] => {
  const [c, s] = [Math.cos(a), Math.sin(a)];
  return [u * c + v * s, -u * s + v * c];
};
const QUARTER = Math.PI / 2;
/** Highest and lowest ground under a piece. */
function under(k: PieceId, x: number, z: number, a: number): [number, number] {
  const { shape, r } = PIECES[k];
  const h = CELL_SIDE / 2;
  const [w, d] = shape === 'celda' ? [h, h] : shape === 'lado' ? [h, 0.15] : [r, r];
  const all = [heightAt(x, z)];
  for (const u of [-w, w])
    for (const v of [-d, d]) {
      const [dx, dz] = out(u, v, a);
      all.push(heightAt(x + dx, z + dz));
    }
  return [Math.max(...all), Math.min(...all)];
}
const joins = (p: Piece) => PIECES[p.k].shape !== 'suelto';
/** Same side of a cell, whichever way it was put. */
const same = (a: Piece, b: Piece) => {
  if (Math.hypot(a.x - b.x, a.z - b.z) > 0.6) return false;
  const [s, t] = [PIECES[a.k].shape, PIECES[b.k].shape];
  if (s !== t) return false;
  return s === 'lado' || (a.k === 'techo') === (b.k === 'techo');
};

/** Where a piece would go if it was put now: it hooks on to what is already there. */
export function aim(
  k: PieceId,
  from: At,
  face: number,
  turn: number,
  all: readonly Piece[],
  further = 0,
): Spot {
  const def = PIECES[k];
  const ahead = (def.shape === 'suelto' ? 1.9 + def.r : 2.7) + further;
  let [x, z] = [from.x + Math.sin(face) * ahead, from.z + Math.cos(face) * ahead];
  // What stands alone looks at whoever puts it.
  let a = face + turn * QUARTER + (def.shape === 'suelto' ? Math.PI : 0);
  let y: number | undefined;
  const base = joins({ k } as Piece)
    ? all
        .filter((p) => joins(p) && Math.hypot(p.x - x, p.z - z) < 5.2)
        .sort((p, q) => Math.hypot(p.x - x, p.z - z) - Math.hypot(q.x - x, q.z - z))[0]
    : undefined;
  const S = CELL_SIDE;
  if (base) {
    // The middle of a cell of that house: walls stand on its side.
    const [ox, oz] = PIECES[base.k].shape === 'lado' ? out(0, S / 2, base.a) : [0, 0];
    const o = { x: base.x + ox, z: base.z + oz };
    const [u, v] = into(x - o.x, z - o.z, base.a);
    const q = ((Math.round((a - base.a) / QUARTER) % 4) + 4) % 4;
    a = base.a + q * QUARTER;
    let [i, j] = [Math.round(u / S) * S, Math.round(v / S) * S];
    // Along one way or the other, on the line between two cells.
    if (def.shape === 'lado') {
      if (q % 2) i = (Math.floor(u / S) + 0.5) * S;
      else j = (Math.floor(v / S) + 0.5) * S;
    }
    const [dx, dz] = out(i, j, base.a);
    [x, z] = [o.x + dx, o.z + dz];
    y = base.y;
  }
  const [high, low] = under(k, x, z, a);
  if (y === undefined) {
    const floor = def.shape === 'suelto' ? floorAt(x, z, all) : undefined;
    y =
      floor ?? (def.shape === 'celda' ? high + 0.06 : def.shape === 'lado' ? high : heightAt(x, z));
  }
  const spot: Spot = { k, x: round(x), z: round(z), a: round(a), y: round(y) };
  const near = (p: At, d: number) => Math.hypot(p.x - x, p.z - z) < d;
  if (all.length >= MOST) spot.no = `Ya tienes ${MOST} piezas`;
  else if (townAt(x, z, 7) >= 0) spot.no = 'Dentro de una ciudad no se puede';
  else if (Math.hypot(x, z) > EDGE - 6 || low < WATER + 0.12) spot.no = 'Aquí hay agua';
  else if (roadGap(x, z) < 2.4) spot.no = 'Deja libre el camino';
  else if (camps().some((c) => near(c, CAMP + 4))) spot.no = 'Muy cerca de un campamento';
  else if (sites().some((s) => near(s, 10))) spot.no = 'Muy cerca de unas ruinas';
  else if (
    high > y + (k === 'suelo' ? 0.2 : 0.5) ||
    low < y - 1.3 ||
    (def.shape === 'suelto' && high - low > 1.1)
  )
    spot.no = 'El suelo está muy inclinado';
  else if (all.some((p) => same(p, spot))) {
    // Over a floor already laid, the next one goes on its far side.
    if (def.shape === 'celda' && !further) return aim(k, from, face, turn, all, CELL_SIDE);
    spot.no = 'Ahí ya hay una';
  } else if (
    k === 'techo' &&
    !all.some(
      (p) =>
        (PIECES[p.k].shape === 'lado' && p.k !== 'valla' && near(p, 1.8)) ||
        (p.k === 'techo' && near(p, S + 0.2)),
    )
  )
    spot.no = 'Necesita una pared debajo';
  else if (
    def.shape === 'suelto' &&
    all.some((p) => PIECES[p.k].shape === 'suelto' && near(p, def.r + PIECES[p.k].r))
  )
    spot.no = 'No cabe';
  else if (def.shape === 'suelto' && blocksOf(all).some((b) => near(b, def.r * 0.8 + b.r)))
    spot.no = 'No cabe';
  else if (k !== 'techo' && trees(spot).some((p) => p.r))
    spot.no = 'Quita antes el árbol o la roca';
  return spot;
}
/** What grows where a piece goes, less what has already been taken. */
const trees = (p: Piece) => {
  const { shape, r } = PIECES[p.k];
  return propsNear(p, shape === 'suelto' ? r + 0.6 : 2).filter((t) => !BUILT.gone(t.key));
};

/** The floor over a point, if there is one. */
function floorAt(x: number, z: number, all: readonly Piece[]): number | undefined {
  for (const p of all) {
    if (p.k !== 'suelo') continue;
    const [u, v] = into(x - p.x, z - p.z, p.a);
    if (Math.max(Math.abs(u), Math.abs(v)) < CELL_SIDE / 2) return p.y;
  }
  return undefined;
}
/** The round things that one bumps into. */
export function blocksOf(all: readonly Piece[]): (At & { r: number })[] {
  return all.flatMap((p) => {
    if (PIECES[p.k].shape === 'suelto')
      return [{ x: p.x, z: p.z, r: p.k === 'huerto' ? 0 : PIECES[p.k].r }];
    if (PIECES[p.k].shape === 'celda') return [];
    const along =
      p.k === 'puerta' ? [-1.35, -1.1, 1.1, 1.35] : [-1.35, -0.9, -0.45, 0, 0.45, 0.9, 1.35];
    return along.map((u) => {
      const [dx, dz] = out(u, 0, p.a);
      return { x: p.x + dx, z: p.z + dz, r: 0.2 };
    });
  });
}
/** Tells the world what stands in it now. */
export function raiseAll(all: readonly Piece[]) {
  BUILT.blocks = blocksOf(all).filter((b) => b.r);
  BUILT.over = new Set(
    all.flatMap((p) =>
      p.k === 'techo'
        ? []
        : propsNear(p, PIECES[p.k].shape === 'suelto' ? PIECES[p.k].r + 0.5 : 2).map((t) => t.key),
    ),
  );
  const floors = all.filter((p) => p.k === 'suelo');
  BUILT.floor = floors.length ? (x, z) => floorAt(x, z, floors) : undefined;
}
/** The one that would be taken down: the closest to where one looks. */
export function pointed(from: At, face: number, all: readonly Piece[]): number {
  const eye = { x: from.x + Math.sin(face) * 1.6, z: from.z + Math.cos(face) * 1.6 };
  let best = -1;
  let least = 2.6;
  all.forEach((p, i) => {
    // Floors last, or they would hide everything that stands on them.
    const d =
      Math.hypot(p.x - eye.x, p.z - eye.z) + (p.k === 'suelo' ? 1 : p.k === 'techo' ? 0.5 : 0);
    if (d < least) [best, least] = [i, d];
  });
  return best;
}
