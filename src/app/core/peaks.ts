/**
 * The great mountains of the open world: where each one stands, how the rock rises, and the trail
 * that winds round it up to the top. They keep clear of roads, towns and everything that was
 * already there to be found.
 */
export interface Peak {
  name: string;
  text: string;
  x: number;
  z: number;
  /** From the middle to the foot. */
  r: number;
  high: number;
  rank: 0 | 1 | 2 | 3 | 4 | 5;
  /** Times that the trail goes round, and where it starts. */
  turns: number;
  from: number;
  /** How far up the trail each cave opens, from 0 to 1. */
  caves: number[];
}
const peak = (
  [name, text]: [string, string],
  [x, z, r]: [number, number, number],
  rank: Peak['rank'],
  high: number,
  from: number,
  caves: number[],
): Peak => ({ name, text, x, z, r, rank, high, from, caves, turns: r > 125 ? 2.1 : 1.5 });
export const PEAKS: Peak[] = [
  peak(['Pico del Alba', 'El sol lo toca antes que a nadie'], [-60, -300, 86], 0, 58, 0.2, [0.42]),
  peak(
    ['Diente de Nieve', 'Quien sube vuelve distinto'],
    [-324, -432, 130],
    ...[1 as const, 104, 1.2, [0.34, 0.7]],
  ),
  peak(['Aguja del Viento', 'El aire corta'], [132, -396, 92], 1, 76, 3.4, [0.46]),
  peak(['Trono de Escarcha', 'Alguien se sentó aquí'], [-132, -876, 100], 1, 82, 0, [0.44]),
  peak(
    ['Monte Titán', 'Dicen que solo duerme'],
    [588, -600, 142],
    ...[2 as const, 114, 5.2, [0.32, 0.68]],
  ),
  peak(['Mesa del Sol', 'Piedra roja hasta el cielo'], [444, 204, 107], 2, 74, 4, [0.48]),
  peak(['Cuernos Rojos', 'Los orcos no suben'], [876, -144, 102], 2, 84, 4.4, [0.44]),
  peak(
    ['Monte Jade', 'La selva trepó hasta arriba'],
    [-600, -588, 148],
    ...[3 as const, 110, 0.7, [0.3, 0.66]],
  ),
  peak(
    ['Lomo del Dragón', 'No es una sierra: es una espalda'],
    [-816, 204, 146],
    ...[3 as const, 106, 1.6, [0.34, 0.7]],
  ),
  peak(['Peña Bruma', 'Nunca se le ve la punta'], [-444, -180, 94], 3, 70, 1, [0.44]),
  peak(
    ['Corona de Brasas', 'Arriba la nieve es ceniza'],
    [192, 360, 136],
    ...[4 as const, 108, 2.6, [0.32, 0.68]],
  ),
  peak(['La Forja', 'Se oyen martillos dentro'], [0, 896, 90], 4, 74, 3.1, [0.46]),
  peak(
    ['Fin del Cielo', 'Más arriba ya no hay nada'],
    [-72, 552, 148],
    ...[5 as const, 122, 3.6, [0.3, 0.66]],
  ),
  peak(['Colmena de Cuarzo', 'Zumba cuando hay luna'], [-420, 228, 107], 5, 84, 5, [0.46]),
  peak(['Espina del Vacío', 'Pincha las nubes'], [-312, 720, 98], 5, 82, 2, [0.44]),
];
const TAU = Math.PI * 2;
/** Half the width of the trail, and of the flat place at the top. */
const LANE = 3.6;
export const CROWN = 9;
const ease = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** No mountain is round: how far it reaches each way, out of all it could. */
function spanAt(p: Peak, a: number): number {
  const s = p.from * 5 + p.r;
  return (
    0.83 +
    0.1 * Math.sin(2 * a + s) +
    0.045 * Math.sin(3 * a + s * 1.7) +
    0.02 * Math.sin(7 * a + s * 2.3)
  );
}
/** How far from the middle the trail is on a round mountain, once it has gone so much of its way. */
const ringAt = (p: Peak, t: number) => p.r * 0.93 + (CROWN - 2 - p.r * 0.93) * t;
/** How high it is there: easy at the foot, then steeper, and level by the time it gets there. */
const riseAt = (p: Peak, at: number) => {
  const t = Math.min(1, at / 0.94);
  return 0.6 + (p.high - 0.6) * (0.55 * t + 0.45 * t ** 1.5);
};
/** A point of the trail. */
export function trailAt(p: Peak, t: number): { x: number; z: number; y: number; a: number } {
  const a = p.from + t * p.turns * TAU;
  const d = ringAt(p, t) * spanAt(p, a);
  return { x: p.x + Math.sin(a) * d, z: p.z + Math.cos(a) * d, y: riseAt(p, t), a };
}
/** The doors of its caves, on a ledge on the inner side of the trail, looking out. */
export const mouthsOf = (p: Peak) =>
  p.caves.map((t) => {
    const { a, y } = trailAt(p, t);
    const d = ringAt(p, t) * spanAt(p, a) - 8.5;
    return { x: p.x + Math.sin(a) * d, z: p.z + Math.cos(a) * d, y, face: a };
  });
const MOUTHS = PEAKS.map(mouthsOf);
/** The mountain that a point is on, or -1. */
export function peakAt(x: number, z: number, margin = 0): number {
  for (let n = 0; n < PEAKS.length; n++) {
    const p = PEAKS[n];
    const [dx, dz, r] = [x - p.x, z - p.z, p.r + margin];
    if (Math.abs(dx) < r && Math.abs(dz) < r && dx * dx + dz * dz < r * r) return n;
  }
  return -1;
}
/** Metres to the middle of the trail, or to a flat place, on the mountain that a point is on. */
export function trailGap(n: number, x: number, z: number): number {
  const p = PEAKS[n];
  const d = Math.hypot(x - p.x, z - p.z);
  const span = spanAt(p, Math.atan2(x - p.x, z - p.z));
  let best = Math.max(0, d - CROWN + LANE);
  best = Math.min(best, Math.abs(d - ringAt(p, nearest(p, x, z, d / span)) * span));
  for (const m of MOUTHS[n]) best = Math.min(best, Math.hypot(x - m.x, z - m.z) - 3);
  return Math.max(0, best);
}
/** The part of the trail that passes closest, among those that go by on that side. */
function nearest(p: Peak, x: number, z: number, d: number): number {
  const a = (((Math.atan2(x - p.x, z - p.z) - p.from) % TAU) + TAU) % TAU;
  let [t, gap] = [0, 1e9];
  for (let k = 0; k <= p.turns; k++) {
    const s = Math.min(1, (a / TAU + k) / p.turns);
    const g = Math.abs(d - ringAt(p, s));
    if (g < gap) [t, gap] = [s, g];
  }
  return t;
}
type Noise = (x: number, z: number) => number;
/** Height of the ground, given the one that it would have without the mountains. */
export function lift(x: number, z: number, h: number, smooth: Noise): number {
  const n = peakAt(x, z);
  if (n < 0) return h;
  const p = PEAKS[n];
  const far = Math.hypot(x - p.x, z - p.z);
  const a = Math.atan2(x - p.x, z - p.z);
  const span = spanAt(p, a);
  const d = far / span;
  const foot = 1 - ease(p.r * 0.86, p.r, d);
  // Ridges that come down from the top, wider as they fall, and ledges cut across them.
  const t = Math.min(1, Math.max(0, (p.r * 0.93 - d) / (p.r * 0.93 - CROWN + 2)));
  const [u, v] = [Math.sin(a) * 2.1 + n * 7, Math.cos(a) * 2.1 + n * 3];
  const spur = Math.abs(smooth(u + d / 60, v + d / 90) - 0.5) * 2;
  const crag = 1 - Math.abs(smooth(x / 15 + n, z / 15) - 0.5) * 2;
  const chip = smooth(x / 6 + 9, z / 6) - 0.5;
  const rough = ease(0.04, 0.3, t) * (1 - ease(0.94, 1, t));
  let to = riseAt(p, t);
  to += rough * (p.high * (0.13 - spur * 0.36) + (crag - 0.55) * 9 + chip * 3.4);
  // Rock breaks in steps: a wall, a shelf and another wall.
  const band = p.rank === 2 ? 11 : 15;
  const f = to / band - Math.floor(to / band);
  const shelf = (Math.floor(to / band) + ease(0.3, 0.86, f)) * band;
  to += (shelf - to) * rough * (p.rank === 2 ? 0.9 : 0.5);
  // Nothing stands higher than the top, or there would be no view.
  to = Math.max(0.6, Math.min(to, p.high - 9 * (1 - t) - 2.5));
  // The trail, cut into it.
  const s = nearest(p, x, z, d);
  const gap = Math.abs(d - ringAt(p, s)) * span;
  let way = 1 - ease(LANE, LANE + 5.5, gap);
  let y = riseAt(p, s);
  for (const m of MOUTHS[n]) {
    const [ox, oz] = [x - m.x, z - m.z];
    const near = Math.hypot(ox, oz);
    if (near > 17) continue;
    /** How far behind the door: there the wall goes on, and swells over it. */
    const back = -(ox * Math.sin(m.face) + oz * Math.cos(m.face));
    const inner = ease(0.5, 3.5, back);
    const side = Math.abs(ox * Math.cos(m.face) - oz * Math.sin(m.face));
    const brow = m.y + 11 - Math.max(0, side - 4) * 0.9 + chip * 3;
    to += (Math.max(to, brow) - to) * inner * (1 - ease(9, 16, near));
    const k = (1 - ease(7.2, 10.5, near)) * (1 - inner);
    if (k <= 0) {
      way *= 1 - inner * (1 - ease(9, 13, near));
      continue;
    }
    // Close to the door the trail lies level with it.
    y += (m.y - y) * k;
    way = Math.max(way * (1 - inner), k);
  }
  to += (y - to) * way;
  to += (p.high - to) * (1 - ease(CROWN - 2.5, CROWN + 3, far));
  // It never sinks into the water that was there.
  const dry = Math.max(h, 0.2);
  const low = h + (dry - h) * (1 - ease(p.r * 0.94, p.r, d));
  return low + (Math.max(to, dry * (1 - t)) - low) * foot;
}
