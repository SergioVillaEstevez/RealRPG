import { distance, lngScale } from './geo';
import { LatLng, Rank, Spot, SpotKind } from './models';
import { hash, Rng } from './rng';
import { ZoneId } from './rules';

const MIN = 60_000;
const CELL = 0.0018; // about 200 m
const BIG = 0.0054; // about 600 m
export const REACH = 60;
export const RAID_REACH = 100;

export interface Place {
  kind: 'herrero' | 'alquimista' | 'taberna' | 'hito';
  name: string;
  pos: LatLng;
}

interface Cell {
  id: string;
  lat: number;
  lng: number;
  h: number;
  w: number;
}

/** Grid whose columns keep a similar width in meters at any latitude. */
function cells(at: LatLng, size: number, ring: number): Cell[] {
  const w = size / lngScale(Math.round(at.lat));
  const cy = Math.floor(at.lat / size);
  const cx = Math.floor(at.lng / w);
  const out: Cell[] = [];
  for (let y = cy - ring; y <= cy + ring; y++)
    for (let x = cx - ring; x <= cx + ring; x++)
      out.push({ id: `${size}:${y}:${x}`, lat: y * size, lng: x * w, h: size, w });
  return out;
}
const inside = (c: Cell, r: Rng): LatLng => ({
  lat: c.lat + c.h * r.range(0.12, 0.88),
  lng: c.lng + c.w * r.range(0.12, 0.88),
});

export function zoneAt(at: LatLng): ZoneId {
  const r = new Rng(hash('zona' + cells(at, BIG, 0)[0].id));
  return (['armas', 'tesoro', 'caza', 'calma'] as const)[r.weighted([2, 2, 3, 3])];
}

const window_ = (now: number, minutes: number) => {
  const n = Math.floor(now / (minutes * MIN));
  return { n, until: (n + 1) * minutes * MIN };
};

const RAID_NAMES = [
  'Grieta del mercado',
  'Portal carmesí',
  'Mazmorra del campanario',
  'Cripta sumergida',
  'Nido de cristal',
  'Trono vacío',
  'Foso de los ecos',
  'Puerta invertida',
];

/** Everything around a position at a given moment. Same place and time, same result on any phone. */
export function spotsAround(at: LatLng, now: number, places: Place[]): Spot[] {
  const out: Spot[] = [];
  const add = (
    kind: SpotKind,
    key: string,
    name: string,
    pos: LatLng,
    r: Rng,
    rank: number,
    until: number,
  ) =>
    out.push({
      kind,
      key,
      name,
      pos,
      seed: Math.floor(r.next() * 4294967296),
      rank: rank as Rank,
      until,
    });

  for (const c of cells(at, CELL, 2)) {
    const zone = zoneAt({ lat: c.lat + c.h / 2, lng: c.lng + c.w / 2 });

    const chest = window_(now, 180);
    let key = `cofre:${c.id}:${chest.n}`;
    let r = new Rng(hash(key));
    if (r.next() < (zone === 'tesoro' ? 0.75 : 0.4)) {
      const rank = r.weighted([50, 27, 13, 6, 3, 1]);
      add('cofre', key, 'Cofre abandonado', inside(c, r), r, rank, chest.until);
    }

    const mob = window_(now, 20);
    for (let i = 0; i < 2; i++) {
      key = `monstruo:${c.id}:${mob.n}:${i}`;
      r = new Rng(hash(key));
      if (r.next() < (zone === 'calma' ? 0.25 : zone === 'caza' ? 0.75 : 0.5))
        add('monstruo', key, 'Presencia hostil', inside(c, r), r, 0, mob.until);
    }

    const duel = window_(now, 60);
    key = `rival:${c.id}:${duel.n}`;
    r = new Rng(hash(key));
    if (r.next() < 0.14) add('rival', key, 'Cazador rival', inside(c, r), r, 0, duel.until);
  }

  for (const c of cells(at, BIG, 1)) {
    const t = window_(now, 120);
    const key = `incursion:${c.id}:${t.n}`;
    const r = new Rng(hash(key));
    if (r.next() > 0.65) continue;
    const rank = r.weighted([40, 25, 15, 10, 7, 3]);
    const landmarks = places.filter(
      (p) =>
        p.kind === 'hito' &&
        p.pos.lat >= c.lat &&
        p.pos.lat < c.lat + c.h &&
        p.pos.lng >= c.lng &&
        p.pos.lng < c.lng + c.w,
    );
    const mark = landmarks.length ? r.pick(landmarks) : null;
    add(
      'incursion',
      key,
      mark ? `Grieta de ${mark.name}` : r.pick(RAID_NAMES),
      mark?.pos ?? inside(c, r),
      r,
      rank,
      t.until,
    );
  }
  return out;
}

const STANDIN: Record<'herrero' | 'alquimista' | 'taberna', string> = {
  herrero: 'Herrero ambulante',
  alquimista: 'Alquimista errante',
  taberna: 'Hoguera del viajero',
};
const FAR = 1500;

/** Real shops from the map; where a town has none, a travelling one stands in so nobody is left without a smith. */
export function shopsAround(at: LatLng, places: Place[]): Spot[] {
  const out: Spot[] = [];
  for (const kind of ['herrero', 'alquimista', 'taberna'] as const) {
    const near = places
      .filter((p) => p.kind === kind)
      .map((p) => ({ p, d: distance(at, p.pos) }))
      .filter((x) => x.d < FAR)
      .sort((a, b) => a.d - b.d);
    const kept: Place[] = [];
    // City centres have a bar per door: keep them apart so the map stays readable.
    const gap = kind === 'taberna' ? 160 : 70;
    for (const { p } of near)
      if (kept.length < 12 && kept.every((k) => distance(k.pos, p.pos) > gap)) kept.push(p);
    for (const p of kept)
      out.push({
        key: `${kind}:${p.pos.lat.toFixed(5)}:${p.pos.lng.toFixed(5)}`,
        kind,
        name: p.name,
        pos: p.pos,
        seed: 0,
        rank: 0,
        until: Infinity,
        real: true,
      });
    if (kept.length) continue;
    for (const c of cells(at, BIG, 1)) {
      const key = `${kind}:${c.id}`;
      const r = new Rng(hash(key));
      if (r.next() < 0.6)
        out.push({
          key,
          kind,
          name: STANDIN[kind],
          pos: inside(c, r),
          seed: 0,
          rank: 0,
          until: Infinity,
          real: false,
        });
    }
  }
  return out;
}
