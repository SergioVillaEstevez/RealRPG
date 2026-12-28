import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Euler,
  Group,
  Mesh,
  OctahedronGeometry,
  PlaneGeometry,
  Quaternion,
  RingGeometry,
  ShaderMaterial,
  TorusGeometry,
} from 'three';
import { House, Town } from '../core/realm';
import { Rng } from '../core/rng';
import { ball } from './flora';
import { AIR, facet, loft, Paint, Rig, Skin, spike, Tile, V3 } from './kit';
import { cobbles, PLASTER, SLATE, slabs, STONE, tiles, WOOD } from './tiles';

/** Colours of each town. `trim` is that of shutters, doors and banners. */
export const STYLES = [
  {
    ...{ wall: '#f6ebd4', beam: '#8a5638', roof: '#3f78e0', stone: '#c6cadb', lamp: '#ffd98a' },
    trim: ['#2f6fc4', '#c4503f', '#3f9a72'],
  },
  {
    ...{ wall: '#e4edf8', beam: '#5d6f98', roof: '#7fa9dc', stone: '#a9bdd8', lamp: '#8fe6ff' },
    trim: ['#3f6fb0', '#7a5cc0', '#c9566c'],
  },
  {
    ...{ wall: '#f4d2a2', beam: '#7c4230', roof: '#d4482f', stone: '#d8a274', lamp: '#ffb45c' },
    trim: ['#2f8f8a', '#b8402f', '#e09a34'],
  },
  {
    ...{ wall: '#c3b0bf', beam: '#4f3848', roof: '#6b4a9c', stone: '#958598', lamp: '#ff9a4c' },
    trim: ['#c8492f', '#6a4a8c', '#a87a3c'],
  },
  {
    ...{ wall: '#dfe2bc', beam: '#56583c', roof: '#34a088', stone: '#95ab98', lamp: '#b8ffb0' },
    trim: ['#c98a34', '#2f7f8c', '#8a4f90'],
  },
  {
    ...{ wall: '#cdc2f0', beam: '#43357c', roof: '#40328a', stone: '#9b8ed8', lamp: '#ff8fd0' },
    trim: ['#d0458c', '#4a6fe0', '#8a4ae0'],
  },
];
type Style = (typeof STYLES)[number];
export const SIGNS: Partial<Record<House['kind'], [string, string]>> = {
  herrero: ['Herrero', '#ff9a4c'],
  alquimista: ['Alquimista', '#6fe0a0'],
  taberna: ['Taberna', '#ffd257'],
  hogar: ['Tu casa', '#ff9ac2'],
};
const BLOOMS = ['#ff6f91', '#ffd257', '#ffffff', '#c58bff', '#ff9a4c'];

/** Roof with two slopes and the ridge along x. */
function gable(w: number, h: number, d: number, ends = 0.86): BufferGeometry {
  const [a, b, c, e]: V3[] = [
    [-w, 0, d],
    [w, 0, d],
    [w, 0, -d],
    [-w, 0, -d],
  ];
  const [l, r]: V3[] = [
    [-w * ends, h, 0],
    [w * ends, h, 0],
  ];
  const f = [a, b, r, a, r, l, c, e, l, c, l, r, e, a, l, b, c, r, a, e, c, a, c, b];
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(f.flat()), 3));
  g.computeVertexNormals();
  return g;
}
const box = (w: number, h: number, d: number) => facet(new BoxGeometry(w, h, d));
/** Small flag that hangs by its longest side. */
function pennant(w: number, h: number): BufferGeometry {
  const f = [-w, 0, 0, 0, -h, 0, w, 0, 0, w, 0, -0.01, 0, -h, -0.01, -w, 0, -0.01];
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(f), 3));
  g.computeVertexNormals();
  return g;
}
const mixed = (a: string, b: string, k: number) =>
  '#' + new Color(a).lerp(new Color(b), k).getHexString();

/** A tilt followed by a turn, as the angles that a piece takes. */
function angles(tilt: number, way: number): V3 {
  const e = new Euler().setFromQuaternion(
    new Quaternion().setFromEuler(new Euler(tilt, way, 0, 'YXZ')),
  );
  return [e.x, e.y, e.z];
}

type Put = (g: BufferGeometry, p: Paint, at: V3, r?: V3, s?: number | V3) => void;
interface Yard {
  put: Put;
  rng: Rng;
  style: Style;
  wall: Paint;
  wood: Paint;
  roof: Paint;
  stone: Paint;
  trim: Paint;
  iron: Paint;
  glow: Paint;
}
const made = (color: string, tile?: Tile, metal = 0): Paint => ({ color, metal, tile });

/** Panes that shine behind a cross of wood, with shutters and a box of flowers. */
function pane(y: Yard, x: number, up: number, z: number, w: number, h: number, more: boolean) {
  const { put, wood, trim, glow, rng } = y;
  put(box(w, h, 0.1), glow, [x, up, z]);
  for (const s of [-1, 1]) {
    put(box(0.09, h + 0.18, 0.2), wood, [x + (s * w) / 2, up, z + 0.02]);
    put(box(w + 0.2, 0.09, 0.2), wood, [x, up + (s * h) / 2, z + 0.02]);
  }
  put(box(0.045, h, 0.14), wood, [x, up, z + 0.01]);
  put(box(w, 0.045, 0.14), wood, [x, up + h * 0.1, z + 0.01]);
  if (!more) return;
  for (const s of [-1, 1]) {
    const at = x + s * (w / 2 + 0.24);
    put(box(0.34, h + 0.12, 0.07), trim, [at, up, z + 0.05], [0, s * -0.16, 0]);
    for (const k of [-0.3, 0.3])
      put(box(0.3, 0.05, 0.1), wood, [at, up + h * k, z + 0.07], [0, s * -0.16, 0]);
  }
  put(box(w + 0.24, 0.2, 0.28), wood, [x, up - h / 2 - 0.16, z + 0.16]);
  for (let i = 0; i < 6; i++) {
    const a = x + (i / 5 - 0.5) * (w + 0.06);
    const low = up - h / 2 - 0.02;
    put(
      ball(0),
      made('#4f9a55'),
      [a, low, z + 0.18 + (i % 2) * 0.08],
      [i, i, 0],
      [0.12, 0.1, 0.12],
    );
    put(
      ball(0),
      { color: rng.pick(BLOOMS), ink: false },
      [a + 0.03, low + 0.1, z + 0.22 + (i % 2) * 0.07],
      [0, 0, 0],
      0.055,
    );
  }
}
/** Leaves that climb up a corner. */
function ivy(y: Yard, x: number, z: number, tall: number) {
  for (let i = 0; i < 26; i++) {
    const up = (i / 26) ** 1.3 * tall;
    const wide = 0.5 * (1 - up / (tall * 1.15)) + 0.1;
    y.put(
      ball(0),
      made(['#3f8a4c', '#57a85a', '#2f7446'][i % 3]),
      [x + y.rng.range(-wide, wide), up + 0.1, z + y.rng.range(0.02, 0.12)],
      [i, i * 2, 0],
      [0.2, 0.17, 0.09],
    );
  }
}
function barrel(y: Yard, at: V3, k = 1) {
  const g = loft(
    [
      [0, 0.25, 0.25],
      [0.36, 0.33, 0.33],
      [0.72, 0.25, 0.25],
    ],
    10,
    2,
  );
  y.put(g, made('#b07a46', WOOD), at, [0, at[0] * 3, 0], k);
  for (const u of [0.14, 0.56])
    y.put(
      new CylinderGeometry(0.315, 0.315, 0.06, 10),
      y.iron,
      [at[0], at[1] + u * k, at[2]],
      [0, 0, 0],
      k,
    );
}
/** Lantern on a post, with its light. */
function lamppost(y: Yard, x: number, z: number) {
  const { put, iron, stone, glow } = y;
  put(facet(new CylinderGeometry(0.17, 0.24, 0.3, 8)), stone, [x, 0.15, z]);
  put(facet(new CylinderGeometry(0.05, 0.07, 2.7, 6)), iron, [x, 1.5, z]);
  put(box(0.5, 0.06, 0.06), iron, [x + 0.16, 2.8, z]);
  put(box(0.24, 0.34, 0.24), glow, [x + 0.34, 2.52, z]);
  put(facet(new ConeGeometry(0.25, 0.2, 4)), iron, [x + 0.34, 2.78, z], [0, 0.785, 0]);
  for (const [a, b] of [
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ])
    put(box(0.035, 0.36, 0.035), iron, [x + 0.34 + a * 0.12, 2.52, z + b * 0.12]);
}

function tower(y: Yard) {
  const { put, stone, roof, wood, glow, trim } = y;
  put(
    facet(
      loft(
        [
          [0, 3.4, 3.4],
          [1.2, 3, 3],
          [15, 2.3, 2.3],
          [15.4, 3, 3],
          [17.4, 3, 3],
        ],
        12,
        1,
      ),
    ),
    stone,
    [0, 0, 0],
  );
  for (const [h, r] of [
    [5.2, 2.86],
    [10.2, 2.63],
  ])
    put(facet(new CylinderGeometry(r, r + 0.05, 0.36, 12)), made(y.style.beam, WOOD), [0, h, 0]);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 6.283;
    put(box(0.9, 0.7, 0.4), stone, [Math.sin(a) * 2.9, 17.6, Math.cos(a) * 2.9], [0, a, 0]);
  }
  put(facet(new ConeGeometry(3.5, 7.5, 12)), roof, [0, 21.5, 0]);
  put(new OctahedronGeometry(0.7), glow, [0, 26, 0], [0, 0, 0], [0.8, 1.7, 0.8]);
  for (let i = 0; i < 4; i++) pane(y, 0, 4 + i * 3.2, 2.95 - i * 0.17, 0.66, 1.4, false);
  for (const s of [-1, 1]) {
    put(box(0.09, 0.09, 0.9), wood, [s * 1.5, 14.2, 2.4], [0, s * 0.5, 0]);
    put(
      box(0.95, 4.2, 0.05),
      { ...trim, tile: undefined, sway: 0.4 },
      [s * 1.5, 12, 2.72],
      [0.03, s * 0.5, 0],
    );
  }
  put(box(1.9, 2.7, 0.3), stone, [0, 1.3, 3]);
  put(box(1.4, 2.3, 0.3), trim, [0, 1.15, 3.12]);
  put(box(0.14, 0.14, 0.1), made('#ffd257', undefined, 1), [0.45, 1.1, 3.3]);
}

function house(y: Yard, h: House, n: number) {
  const { put, wall, wood, roof, stone, trim, iron, glow } = y;
  const [w, d] = [h.w, h.d];
  const tall = h.kind === 'taberna' ? 3.5 : 2.5;
  const top = tall + 0.2;
  put(box(w * 2.1, 0.62, d * 2.1), stone, [0, 0.31, 0]);
  put(box(w * 2, tall, d * 2), wall, [0, tall / 2 + 0.2, 0]);
  // Timber frame, on the four sides.
  for (const [x, z] of [
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ])
    put(box(0.24, tall, 0.24), wood, [x * w * 0.98, tall / 2 + 0.3, z * d * 0.98]);
  for (const z of [1, -1]) {
    put(box(w * 2.06, 0.2, 0.18), wood, [0, tall + 0.08, z * d]);
    put(box(w * 2.02, 0.16, 0.14), wood, [0, 0.66, z * d]);
  }
  for (const x of [1, -1]) {
    put(box(0.18, 0.2, d * 2.06), wood, [x * w, tall + 0.08, 0]);
    put(box(0.14, 0.16, d * 2.02), wood, [x * w, 0.66, 0]);
    put(box(0.13, 0.16, d * 2), wood, [x * w, tall * 0.62, 0]);
    // Braces on the sides, and a window between them.
    for (const s of [1, -1])
      put(box(0.12, 1.25, 0.15), wood, [x * w, 1.15, s * d * 0.7], [s * 0.62, 0, 0]);
    const q = new Rng(n * 7 + x);
    if (q.next() < 0.75) {
      put(box(0.12, 0.72, 0.62), glow, [x * w, 1.35, 0]);
      for (const s of [-1, 1]) {
        put(box(0.2, 0.86, 0.09), wood, [x * w, 1.35, s * 0.33]);
        put(box(0.2, 0.09, 0.8), wood, [x * w, 1.35 + s * 0.38, 0]);
      }
      put(box(0.16, 0.72, 0.04), wood, [x * w, 1.35, 0]);
    }
  }
  for (const s of [-1, 1])
    put(box(0.14, 1.15, 0.12), wood, [s * w * 0.8, tall * 0.8 - 0.05, -d], [0, 0, s * 0.7]);

  // The roof: tiles over boards that stick out, with its ridge.
  const [rw, rd, rh] = [w * 1.22, d * 1.3, 2];
  put(gable(rw * 0.985, rh, rd * 0.98), wood, [0, top - 0.17, 0]);
  put(gable(rw, rh, rd), roof, [0, top, 0]);
  for (const z of [1, -1]) put(box(rw * 2.02, 0.15, 0.13), wood, [0, top - 0.03, z * rd]);
  for (const x of [1, -1]) put(box(0.13, 0.15, rd * 2.02), wood, [x * rw, top - 0.03, 0]);
  const cap = made(mixed(roof.color, '#ffffff', 0.18), undefined, 0.2);
  for (let i = 0; i < 9; i++)
    put(
      facet(new CylinderGeometry(0.13, 0.13, (rw * 1.72) / 9 - 0.03, 6)),
      cap,
      [(i / 8 - 0.5) * rw * 1.54, top + rh, 0],
      [0, 0, Math.PI / 2],
    );
  for (const x of [1, -1]) {
    put(ball(0), cap, [x * rw * 0.87, top + rh + 0.12, 0], [0, 0, 0], 0.19);
    put(spike(0.4, 0.07), cap, [x * rw * 0.87, top + rh + 0.2, 0]);
  }
  // Beam ends under the eaves.
  for (let i = 0; i < 6; i++)
    put(box(0.11, 0.13, 0.5), wood, [(i / 5 - 0.5) * w * 1.9, tall + 0.06, d + 0.2]);

  // Chimney, with embers inside.
  const cx = w * (n % 2 ? 0.55 : -0.55);
  put(box(0.56, 1.7, 0.56), stone, [cx, top + 1.35, -d * 0.35]);
  put(box(0.72, 0.16, 0.72), stone, [cx, top + 2.2, -d * 0.35]);
  put(box(0.34, 0.1, 0.34), glow, [cx, top + 2.27, -d * 0.35]);

  // Dormer, looking to the square.
  if (n % 2 || tall > 3) {
    const at = [cx > 0 ? -w * 0.34 : w * 0.34, top + 0.72, rd * 0.56] as const;
    put(box(0.98, 0.86, 1), wall, [at[0], at[1], at[2] - 0.3]);
    put(
      gable(0.72, 0.62, 0.74, 0.95),
      roof,
      [at[0], at[1] + 0.4, at[2] - 0.24],
      [0, Math.PI / 2, 0],
    );
    pane(y, at[0], at[1], at[2] + 0.21, 0.5, 0.5, false);
  }

  // Door: boards under a small roof, a step, and its lantern.
  put(box(1.55, 0.2, 0.7), stone, [0, 0.1, d + 0.36]);
  put(box(1.08, 1.86, 0.14), trim, [0, 1.12, d + 0.02]);
  for (const s of [-1, 1]) put(box(0.15, 2, 0.24), wood, [s * 0.6, 1.16, d + 0.03]);
  put(box(1.42, 0.18, 0.28), wood, [0, 2.12, d + 0.03]);
  for (const u of [0.66, 1.62]) put(box(0.74, 0.08, 0.06), iron, [-0.12, u, d + 0.11]);
  put(new TorusGeometry(0.08, 0.022, 5, 10), made('#ffd257', undefined, 1), [0.36, 1.12, d + 0.14]);
  const sign = SIGNS[h.kind];
  if (!sign) {
    put(gable(0.95, 0.42, 0.55, 0.95), roof, [0, 2.24, d + 0.3]);
    put(box(0.1, 0.16, 0.1), iron, [0.92, 1.98, d + 0.1]);
    put(box(0.15, 0.24, 0.15), glow, [0.92, 1.78, d + 0.13]);
  }
  for (const s of [-1, 1]) {
    pane(y, s * w * 0.64, 1.55, d + 0.02, 0.62, 0.72, !sign || h.kind === 'hogar');
    if (tall > 3) pane(y, s * w * 0.42, 3.02, d + 0.02, 0.6, 0.56, true);
  }
  if (tall > 3) put(box(w * 2.02, 0.16, 0.16), wood, [0, 2.45, d]);
  if (n % 3 === 0) ivy(y, (cx > 0 ? -1 : 1) * w * 0.88, d + 0.06, tall);
  if (!sign) {
    if (n % 2) barrel(y, [w + 0.36, 0, d - 0.4]);
    else {
      // Firewood against the wall.
      for (let i = 0; i < 9; i++) {
        const row = i < 4 ? 0 : i < 7 ? 1 : 2;
        const k = i - [0, 4, 7][row];
        put(
          facet(new CylinderGeometry(0.13, 0.13, 0.8, 7)),
          made(i % 2 ? '#a8713f' : '#8a5a38'),
          [w + 0.45, 0.14 + row * 0.23, d - 0.95 + k * 0.27 + row * 0.13],
          [0, 0, Math.PI / 2],
        );
      }
    }
    return;
  }

  // Awning of stripes with a scalloped edge.
  const [color, cream] = [made(sign[1]), made('#fff6e4')];
  const N = 10;
  const wide = (w * 1.8) / N;
  for (let i = 0; i < N; i++) {
    const x = (i - (N - 1) / 2) * wide;
    const p = i % 2 ? cream : color;
    put(box(wide * 1.01, 0.07, 1.2), p, [x, 2.42, d + 0.56], [0.36, 0, 0]);
    put(box(wide * 1.01, 0.2, 0.05), p, [x, 2.1, d + 1.12]);
    put(
      new CylinderGeometry(wide / 2, wide / 2, 0.05, 10),
      p,
      [x, 2, d + 1.12],
      [Math.PI / 2, 0, 0],
    );
  }
  const lit: Paint = { color: sign[1], glow: 1, ink: false };
  for (const s of [-1, 1]) {
    put(box(0.12, 2.1, 0.12), wood, [s * w * 0.86, 1.05, d + 1.05]);
    put(box(0.2, 0.3, 0.2), lit, [s * w * 0.86, 1.78, d + 1.2]);
    put(box(0.26, 0.06, 0.26), iron, [s * w * 0.86, 1.96, d + 1.2]);
  }
  // Sign that hangs from an iron arm.
  const sx = w + 0.62;
  put(box(1.1, 0.07, 0.07), iron, [w + 0.45, 2.75, d - 0.1]);
  put(box(0.86, 0.72, 0.09), wood, [sx, 2.28, d - 0.1]);
  put(box(0.7, 0.56, 0.12), made('#2c2438'), [sx, 2.28, d - 0.1]);
  for (const s of [-1, 1]) put(box(0.03, 0.16, 0.03), iron, [sx + s * 0.3, 2.68, d - 0.1]);
  const z = d - 0.02;
  if (h.kind === 'herrero') {
    put(box(0.36, 0.17, 0.05), lit, [sx, 2.4, z]);
    put(box(0.08, 0.36, 0.05), lit, [sx, 2.24, z]);
    // The forge: anvil, fire and what is for sale.
    put(box(0.5, 0.42, 0.4), made('#8a5638', WOOD), [w + 0.55, 0.21, d + 0.3]);
    put(box(0.95, 0.22, 0.4), made('#8b8ea6', undefined, 1), [w + 0.55, 0.56, d + 0.3]);
    put(spike(0.34, 0.12), made('#8b8ea6', undefined, 1), [w + 1, 0.58, d + 0.3], [0, 0, -1.57]);
    put(facet(new CylinderGeometry(0.42, 0.34, 0.5, 8)), stone, [-w - 0.55, 0.25, d + 0.1]);
    for (let i = 0; i < 5; i++)
      put(
        spike(0.32 + (i % 2) * 0.16, 0.1),
        { color: i % 2 ? '#ffd257' : '#ff6a2b', glow: 1, ink: false },
        [-w - 0.55 + Math.cos(i * 1.26) * 0.18, 0.42, d + 0.1 + Math.sin(i * 1.26) * 0.18],
      );
    for (let i = 0; i < 3; i++) {
      const x = -w * 0.78 + i * 0.3;
      put(box(0.07, 0.95, 0.03), made('#c9d3ea', undefined, 1), [x, 0.95, d + 0.2], [-0.16, 0, 0]);
      put(box(0.24, 0.05, 0.07), made('#ffd257', undefined, 1), [x, 0.5, d + 0.27], [-0.16, 0, 0]);
    }
    put(box(1.05, 0.12, 0.3), wood, [-w * 0.65, 0.3, d + 0.3]);
  } else if (h.kind === 'alquimista') {
    put(ball(1), lit, [sx, 2.2, z], [0, 0, 0], [0.17, 0.17, 0.06]);
    put(box(0.09, 0.22, 0.05), lit, [sx, 2.42, z]);
    // Counter with flasks that shine.
    put(box(1.3, 0.72, 0.42), wood, [-w * 0.66, 0.36, d + 0.62]);
    ['#ff6f91', '#6fe0a0', '#6fc8ff', '#ffd257', '#c58bff'].forEach((c, i) => {
      const x = -w * 0.66 + (i - 2) * 0.25;
      put(ball(1), { color: c, glow: 0.75 }, [x, 0.84, d + 0.62], [0, 0, 0], 0.095);
      put(box(0.05, 0.13, 0.05), made('#e9f4ff'), [x, 0.97, d + 0.62]);
    });
    for (let i = 0; i < 3; i++) {
      const x = w + 0.4;
      put(facet(new CylinderGeometry(0.2, 0.14, 0.3, 8)), made('#c9704a'), [x, 0.15, d - i * 0.55]);
      put(ball(0), made('#4fa866'), [x, 0.44, d - i * 0.55], [i, i, 0], [0.24, 0.26, 0.24]);
      put(ball(0), lit, [x + 0.08, 0.62, d + 0.08 - i * 0.55], [0, 0, 0], 0.08);
    }
  } else if (h.kind === 'taberna') {
    put(box(0.28, 0.32, 0.06), lit, [sx - 0.04, 2.26, z]);
    put(new TorusGeometry(0.1, 0.03, 5, 10), lit, [sx + 0.15, 2.26, z]);
    for (const [k, b] of [
      [0, 0],
      [0.68, 0],
      [0.34, 0.72],
    ])
      barrel(y, [w + 0.4, b, d - 0.3 - k]);
    // Table for two.
    put(facet(new CylinderGeometry(0.46, 0.46, 0.08, 12)), wood, [-w * 0.78, 0.78, d + 1.6]);
    put(facet(new CylinderGeometry(0.07, 0.2, 0.76, 7)), wood, [-w * 0.78, 0.38, d + 1.6]);
    for (const s of [-1, 1]) {
      put(facet(new CylinderGeometry(0.2, 0.2, 0.44, 8)), wood, [
        -w * 0.78 + s * 0.72,
        0.22,
        d + 1.6,
      ]);
      put(facet(new CylinderGeometry(0.07, 0.06, 0.17, 7)), made('#e8b04c', undefined, 0.6), [
        -w * 0.78 + s * 0.2,
        0.9,
        d + 1.6,
      ]);
    }
  } else {
    put(ball(1), lit, [sx - 0.08, 2.33, z], [0, 0, 0], [0.11, 0.11, 0.05]);
    put(ball(1), lit, [sx + 0.08, 2.33, z], [0, 0, 0], [0.11, 0.11, 0.05]);
    put(box(0.2, 0.2, 0.05), lit, [sx, 2.24, z], [0, 0, 0.785]);
  }
}

export function buildTown(t: Town, style: Style, haze: Color): Rig {
  const skin = new Skin(style.lamp, 0.004);
  skin.u.uFog.value = haze;
  skin.u.uHaze = AIR;
  skin.u.uKey.value.set(0.4, 0.75, 0.5);
  skin.u.uTiles.value = tiles();
  const rig = new Rig(skin);
  rig.bone('all', null, [0, 0, 0]);
  const rng = new Rng(t.rank * 71 + 5);
  const base = {
    rng,
    style,
    wood: made(style.beam, WOOD),
    stone: made(style.stone, STONE),
    iron: made('#4a4a60', undefined, 1),
    glow: { color: style.lamp, glow: 1, ink: false } as Paint,
  };
  /** Everything placed around a point and turned as a whole with it. */
  const around = (x: number, z: number, face: number): Put => {
    const [c, s] = [Math.cos(face), Math.sin(face)];
    const whole = new Quaternion().setFromEuler(new Euler(0, face, 0));
    return (g, p, [a, up, b], r = [0, 0, 0], k = 1) => {
      const q = whole.clone().multiply(new Quaternion().setFromEuler(new Euler(...r)));
      const e = new Euler().setFromQuaternion(q);
      rig.add('all', g, p, {
        p: [x + a * c + b * s, up, z - a * s + b * c],
        r: [e.x, e.y, e.z],
        s: k,
      });
    };
  };

  t.houses.forEach((h, n) => {
    const trim = style.trim[n % style.trim.length];
    const y: Yard = {
      ...base,
      put: around(h.x - t.x, h.z - t.z, h.face),
      // No two walls nor roofs are quite the same.
      wall: made(mixed(style.wall, ['#ffffff', trim, '#ffcf9a'][n % 3], 0.13), PLASTER),
      roof: made(mixed(style.roof, ['#ffffff', '#1c1450', trim][n % 3], 0.12), SLATE),
      trim: made(trim, WOOD),
    };
    if (h.kind === 'torre') tower(y);
    else {
      house(y, h, n);
      if (!SIGNS[h.kind]) lamppost(y, -h.w - 0.5, h.d + 0.7);
    }
  });

  // Little flags from house to house.
  const ends = t.houses
    .filter((h) => h.kind !== 'torre')
    .map((h) => {
      const up = h.kind === 'taberna' ? 3.75 : 2.85;
      const f = h.d * 1.3;
      return { x: h.x - t.x + Math.sin(h.face) * f, z: h.z - t.z + Math.cos(h.face) * f, up };
    });
  const colors = [...style.trim, '#ffd257', '#ffffff'];
  ends.forEach((a, i) => {
    const b = ends[(i + 1) % ends.length];
    const l = Math.hypot(b.x - a.x, b.z - a.z);
    if (l > 13) return;
    const n = Math.round(l / 0.62);
    const way = Math.atan2(b.x - a.x, b.z - a.z);
    const at = (k: number): V3 => [
      a.x + (b.x - a.x) * k,
      a.up + (b.up - a.up) * k - Math.sin(k * Math.PI) * l * 0.055,
      a.z + (b.z - a.z) * k,
    ];
    for (let j = 0; j < n; j++) {
      const [p, q] = [at(j / n), at((j + 1) / n)];
      const mid: V3 = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2];
      const tilt = Math.atan2(p[1] - q[1], l / n);
      rig.add('all', box(0.025, 0.025, l / n), base.iron, {
        p: mid,
        r: angles(tilt, way),
      });
      rig.add(
        'all',
        pennant(0.2, 0.42),
        { color: colors[j % colors.length], sway: 0.5, ink: false },
        { p: mid, r: [0, way + Math.PI / 2, 0] },
      );
    }
  });

  // Wall in short straight pieces, with battlements and buttresses.
  const n = Math.round((Math.PI * 2 * t.r) / 3);
  const gap = (a: number) =>
    Math.min(...t.gates.map((g) => Math.abs(Math.atan2(Math.sin(a - g), Math.cos(a - g))))) * t.r;
  const cap = made(mixed(style.stone, '#ffffff', 0.25), STONE);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    if (gap(a) < 3.7) continue;
    const at = (r: number, y: number, off = 0): V3 => [
      Math.sin(a) * r + Math.cos(a) * off,
      y,
      Math.cos(a) * r - Math.sin(a) * off,
    ];
    const r: V3 = [0, a, 0];
    rig.add('all', box(3.2, 2.7, 0.9), base.stone, { p: at(t.r, 1.35), r });
    rig.add('all', box(3.25, 0.5, 1.16), base.stone, { p: at(t.r, 0.25), r });
    rig.add('all', box(3.22, 0.2, 1.14), cap, { p: at(t.r, 2.68), r });
    for (const k of [-0.8, 0.8]) {
      rig.add('all', box(0.85, 0.6, 0.94), base.stone, { p: at(t.r, 3.05, k), r });
      rig.add('all', box(0.97, 0.13, 1.06), cap, { p: at(t.r, 3.4, k), r });
    }
    if (i % 3 === 0)
      rig.add('all', box(0.7, 2.5, 0.5), base.stone, { p: at(t.r - 0.6, 1.25, 1.5), r });
    // Banners on the inner side.
    if (i % 3 === 1) {
      const c = style.trim[i % style.trim.length];
      rig.add('all', box(1, 0.08, 0.08), base.wood, { p: at(t.r - 0.55, 2.5), r });
      rig.add('all', box(0.8, 1.55, 0.03), { color: c, sway: 0.22 }, { p: at(t.r - 0.56, 1.7), r });
      rig.add(
        'all',
        new OctahedronGeometry(0.2),
        { color: '#ffe6a0', ink: false },
        { p: at(t.r - 0.6, 1.85), r, s: [1, 1.5, 0.2] },
      );
    }
  }
  for (const g of t.gates)
    for (const s of [-1, 1]) {
      const a = g + (s * 3.35) / t.r;
      const [x, z] = [Math.sin(a) * t.r, Math.cos(a) * t.r];
      const roof = made(style.roof, SLATE);
      rig.add('all', facet(new CylinderGeometry(0.95, 1.2, 4.2, 10)), base.stone, {
        p: [x, 2.1, z],
      });
      rig.add('all', facet(new CylinderGeometry(1.14, 1.02, 0.4, 10)), cap, { p: [x, 4.1, z] });
      rig.add('all', facet(new ConeGeometry(1.42, 2.1, 10)), roof, { p: [x, 5.3, z] });
      rig.add('all', ball(0), made('#ffd257', undefined, 1), { p: [x, 6.4, z], s: 0.17 });
      rig.add(
        'all',
        box(0.62, 1.9, 0.04),
        { color: style.trim[0], sway: 0.15 },
        { p: [Math.sin(a) * (t.r + 1.13), 2.3, Math.cos(a) * (t.r + 1.13)], r: [0.06, g, 0] },
      );
      for (const side of [1.25, -1.25])
        rig.add('all', box(0.26, 0.4, 0.26), base.glow, {
          p: [Math.sin(a) * (t.r + side), 3.5, Math.cos(a) * (t.r + side)],
          r: [0, g, 0],
        });
    }

  // Travel crystal in the middle of the square, over three steps.
  for (const [r, h, up] of [
    [1.62, 0.24, 0.12],
    [1.28, 0.26, 0.36],
    [0.95, 0.3, 0.62],
  ])
    rig.add(
      'all',
      facet(new CylinderGeometry(r - 0.06, r, h, 12)),
      up > 0.3 && up < 0.5 ? cap : base.stone,
      {
        p: [0, up, 0],
      },
    );
  rig.add(
    'all',
    new TorusGeometry(1.1, 0.035, 5, 32).rotateX(Math.PI / 2),
    { color: '#7fe0ff', glow: 1, ink: false },
    { p: [0, 0.51, 0] },
  );
  for (let i = 0; i < 4; i++) {
    const a = i * 1.571 + 0.785;
    rig.add('all', spike(0.95, 0.12, -0.18), made('#ffd257', undefined, 1), {
      p: [Math.sin(a) * 0.72, 0.7, Math.cos(a) * 0.72],
      r: [0, a, 0],
    });
  }
  rig.add(
    'all',
    new OctahedronGeometry(0.8),
    { color: '#3fa8f0', glow: 0.4, metal: 1 },
    { p: [0, 2.5, 0], s: [0.75, 1.7, 0.75] },
  );
  for (let i = 0; i < 4; i++)
    rig.add(
      'all',
      new OctahedronGeometry(0.2),
      { color: '#bdeaff', glow: 1 },
      {
        p: [Math.cos(i * 1.57) * 0.95, 1.7 + (i % 2) * 0.8, Math.sin(i * 1.57) * 0.95],
        s: [0.8, 1.6, 0.8],
      },
    );
  rig.bake();
  return rig;
}

type Soil = (map: ReturnType<typeof cobbles>) => ShaderMaterial;
/** Paints a flat piece point by point, so that it darkens by the walls. */
function toned(g: BufferGeometry, f: (x: number, y: number) => Color): BufferGeometry {
  const p = g.attributes['position'];
  const tint = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) f(p.getX(i), p.getY(i)).toArray(tint, i * 3);
  g.setAttribute('color', new BufferAttribute(tint, 3));
  return g;
}
/** The floor of a town: cobbles, ways of slabs from the gates, and a ring around the crystal. */
export function pavement(t: Town, style: Style, soil: Soil): Group {
  const out = new Group();
  const stone = new Color(style.stone);
  const [dark, pale] = [
    stone.clone().multiply(new Color('#7d78a8')),
    stone.clone().lerp(new Color('#ffffff'), 0.25),
  ];
  const lay = (g: BufferGeometry, m: ShaderMaterial, up: number) => {
    const o = new Mesh(g, m);
    o.rotation.x = -Math.PI / 2;
    o.position.y = up;
    out.add(o);
  };
  const round = soil(cobbles(60 + t.rank));
  const flat = soil(slabs(80 + t.rank));
  /** Metres to the nearest house or wall. */
  const shelter = (x: number, z: number) => {
    let best = t.r - 0.5 - Math.hypot(x, z);
    for (const h of t.houses) {
      const [c, s] = [Math.cos(h.face), Math.sin(h.face)];
      const [ox, oz] = [x + t.x - h.x, z + t.z - h.z];
      const k = h.kind === 'torre' ? 1 : 1.05;
      const [a, b] = [
        Math.max(0, Math.abs(ox * c - oz * s) - h.w * k),
        Math.max(0, Math.abs(ox * s + oz * c) - h.d * k),
      ];
      best = Math.min(best, Math.hypot(a, b));
    }
    return best;
  };
  const c = new Color();
  const uv = (g: BufferGeometry, k: number) => {
    const [p, q] = [g.attributes['position'], g.attributes['uv']];
    for (let i = 0; i < p.count; i++) q.setXY(i, p.getX(i) / k, p.getY(i) / k);
    return g;
  };
  const floor = uv(new PlaneGeometry(t.r * 2, t.r * 2, 72, 72), 5.2);
  // The corners of the square are pulled in to the circle of the wall.
  const p = floor.attributes['position'];
  for (let i = 0; i < p.count; i++) {
    const [x, y] = [p.getX(i), p.getY(i)];
    const l = Math.hypot(x, y);
    if (l > t.r) p.setXY(i, (x / l) * t.r, (y / l) * t.r);
  }
  uv(floor, 5.2);
  lay(
    toned(floor, (x, y) => {
      const worn = Math.sin(x * 0.31 + Math.sin(y * 0.23) * 2) * Math.sin(y * 0.27 + x * 0.1);
      c.copy(stone).lerp(pale, Math.max(0, worn) * 0.6);
      return c.lerp(dark, Math.max(0, 1 - Math.max(0, shelter(x, -y)) / 1.5) * 0.85);
    }),
    round,
    0.04,
  );
  for (const a of t.gates) {
    const l = t.r - 3.4;
    const way = new PlaneGeometry(2.9, l, 1, 14);
    const q = way.attributes['uv'];
    for (let i = 0; i < q.count; i++) q.setXY(i, q.getX(i) * 0.96, (q.getY(i) * l) / 3);
    way.translate(0, -(3.4 + l / 2), 0).rotateZ(a);
    lay(
      toned(way, () => c.copy(pale)),
      flat,
      0.055,
    );
  }
  for (const [r0, r1, k] of [
    [3.4, 4.7, 11],
    [1.5, 3.4, 7],
  ]) {
    const ring = new RingGeometry(r0, r1, 64, 1);
    const q = ring.attributes['uv'];
    for (let i = 0; i < q.count; i++)
      q.setXY(i, ((i % 65) / 64) * k, i < 65 ? 0.01 : (r1 - r0) / 2.6);
    lay(
      toned(ring, () => c.copy(r0 > 3 ? pale : stone)),
      flat,
      0.06,
    );
  }
  out.position.set(t.x, 0, t.z);
  return out;
}
