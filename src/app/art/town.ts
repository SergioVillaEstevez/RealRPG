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
  SphereGeometry,
  TorusGeometry,
} from 'three';
import { House, OPEN, Town } from '../core/realm';
import { Rng } from '../core/rng';
import { ball } from './flora';
import { facet, loft, Paint, Rig, Skin, spike, Tile, V3 } from './kit';
import { patiently } from './toil';
import { cobbles, PLASTER, SLATE, slabs, STONE, tiles, WOOD } from './tiles';

/** Colours of each town. `trim` is that of shutters, doors and banners. */
interface Style {
  wall: string;
  beam: string;
  roof: string;
  stone: string;
  lamp: string;
  trim: string[];
  /** How roofs are made there, and the colour of the leaves. */
  form: 'tejado' | 'nieve' | 'terraza' | 'aguja' | 'seta';
  leaf: string;
}
export const STYLES: Style[] = [
  {
    ...{ wall: '#f6ebd4', beam: '#8a5638', roof: '#3f78e0', stone: '#c6cadb', lamp: '#ffd98a' },
    trim: ['#2f6fc4', '#c4503f', '#3f9a72'],
    ...{ form: 'tejado', leaf: '#5fb04e' },
  },
  {
    ...{ wall: '#e4edf8', beam: '#5d6f98', roof: '#7fa9dc', stone: '#a9bdd8', lamp: '#8fe6ff' },
    trim: ['#3f6fb0', '#7a5cc0', '#c9566c'],
    ...{ form: 'nieve', leaf: '#5f9aa0' },
  },
  {
    ...{ wall: '#f4d2a2', beam: '#7c4230', roof: '#d4482f', stone: '#d8a274', lamp: '#ffb45c' },
    trim: ['#2f8f8a', '#b8402f', '#e09a34'],
    ...{ form: 'terraza', leaf: '#8aa04a' },
  },
  {
    ...{ wall: '#c3b0bf', beam: '#4f3848', roof: '#6b4a9c', stone: '#958598', lamp: '#ff9a4c' },
    trim: ['#c8492f', '#6a4a8c', '#a87a3c'],
    ...{ form: 'aguja', leaf: '#a8562f' },
  },
  {
    ...{ wall: '#dfe2bc', beam: '#56583c', roof: '#34a088', stone: '#95ab98', lamp: '#b8ffb0' },
    trim: ['#c98a34', '#2f7f8c', '#8a4f90'],
    ...{ form: 'seta', leaf: '#3f9a6a' },
  },
  {
    ...{ wall: '#cdc2f0', beam: '#43357c', roof: '#40328a', stone: '#9b8ed8', lamp: '#ff8fd0' },
    trim: ['#d0458c', '#4a6fe0', '#8a4ae0'],
    ...{ form: 'aguja', leaf: '#b46ae0' },
  },
  {
    ...{ wall: '#fff3d6', beam: '#9a6238', roof: '#e0603f', stone: '#d6cdb8', lamp: '#ffd98a' },
    trim: ['#d99a2f', '#3f8a5a', '#b8503f'],
    ...{ form: 'tejado', leaf: '#7dba4a' },
  },
  {
    ...{ wall: '#f2f0ea', beam: '#7a5a4a', roof: '#c9566c', stone: '#b4c4d8', lamp: '#ffc98a' },
    trim: ['#c9566c', '#3f7fa0', '#d99a4f'],
    ...{ form: 'nieve', leaf: '#6aa594' },
  },
  {
    ...{ wall: '#f8e2bc', beam: '#8a4a2c', roof: '#2f9a94', stone: '#e0b080', lamp: '#ffb45c' },
    trim: ['#2f8f8a', '#d4602f', '#7a4a9c'],
    ...{ form: 'terraza', leaf: '#9aa84a' },
  },
  {
    ...{ wall: '#d6cfa4', beam: '#4a5a3a', roof: '#c9743f', stone: '#8aa08a', lamp: '#d8ff9a' },
    trim: ['#7a9a3a', '#b8602f', '#3f7f7a'],
    ...{ form: 'seta', leaf: '#58a85a' },
  },
  {
    ...{ wall: '#8f7f86', beam: '#3c2c30', roof: '#b8452c', stone: '#6f6470', lamp: '#ff8a3c' },
    trim: ['#e0702f', '#8a3a3a', '#c09a4a'],
    ...{ form: 'aguja', leaf: '#c0602f' },
  },
  {
    ...{ wall: '#e6def8', beam: '#5a4a94', roof: '#7a5ae0', stone: '#b4a8e8', lamp: '#a8c8ff' },
    trim: ['#4a8ae0', '#c05ac0', '#e0a8ff'],
    ...{ form: 'aguja', leaf: '#8a9af0' },
  },
  {
    ...{ wall: '#fbeccb', beam: '#8a5a34', roof: '#d99a2f', stone: '#d8ccb0', lamp: '#ffd98a' },
    trim: ['#c4503f', '#3f7f9a', '#7a9a3a'],
    ...{ form: 'tejado', leaf: '#8fb04a' },
  },
  {
    ...{ wall: '#fbf4ee', beam: '#5a3a3a', roof: '#4a5a80', stone: '#c4bfc4', lamp: '#ffc2d8' },
    trim: ['#d8486a', '#c98a9c', '#4a5a80'],
    ...{ form: 'tejado', leaf: '#f79ac2' },
  },
  {
    ...{ wall: '#e8eef4', beam: '#4a5f7c', roof: '#2f6f9c', stone: '#9fb4c8', lamp: '#a8e6ff' },
    trim: ['#c9503f', '#2f6f9c', '#e0b04c'],
    ...{ form: 'nieve', leaf: '#5f9aa0' },
  },
  {
    ...{ wall: '#fae8c8', beam: '#8a5234', roof: '#2f6fb8', stone: '#e4c08c', lamp: '#ffd07a' },
    trim: ['#2f6fb8', '#e0a03c', '#c4506a'],
    ...{ form: 'terraza', leaf: '#6fa04a' },
  },
  {
    ...{ wall: '#e8e4cc', beam: '#4a5a44', roof: '#c96a9a', stone: '#9ab0a0', lamp: '#d0ffe0' },
    trim: ['#3f9a88', '#c96a9a', '#e0b04c'],
    ...{ form: 'seta', leaf: '#4fa86a' },
  },
  {
    ...{ wall: '#a48a7c', beam: '#3a2824', roof: '#d8842c', stone: '#7a6a68', lamp: '#ffb04c' },
    trim: ['#e0a03c', '#8a3a2c', '#5a4a6a'],
    ...{ form: 'aguja', leaf: '#d07a2c' },
  },
  {
    ...{ wall: '#bfb8d8', beam: '#3a3258', roof: '#5a4f9c', stone: '#8c86b4', lamp: '#c8b4ff' },
    trim: ['#8a6ae0', '#4a8ac0', '#c05a9a'],
    ...{ form: 'aguja', leaf: '#7a80d8' },
  },
];
export const SIGNS: Partial<Record<House['kind'], [string, string]>> = {
  herrero: ['Herrero', '#ff9a4c'],
  alquimista: ['Alquimista', '#6fe0a0'],
  taberna: ['Taberna', '#ffd257'],
  hogar: ['Tu casa', '#ff9ac2'],
  gremio: ['Gremio', '#8fb8ff'],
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

/** What goes on top of the walls: each land builds its own. */
function cover(y: Yard, h: House, n: number, top: number, rw: number, rd: number, rh: number) {
  const { put, wood, roof, stone, trim, glow } = y;
  const { form } = y.style;
  const cap = made(mixed(roof.color, '#ffffff', 0.18), undefined, 0.2);
  if (form === 'terraza') {
    // Flat, with a parapet; some have a dome, and others a shade of cloth.
    const [w, d] = [h.w * 1.06, h.d * 1.06];
    put(box(w * 2.06, 0.16, d * 2.06), wood, [0, top - 0.05, 0]);
    put(box(w * 2, 0.2, d * 2), stone, [0, top + 0.08, 0]);
    for (const z of [1, -1]) put(box(w * 2, 0.62, 0.22), y.wall, [0, top + 0.44, z * d]);
    for (const x of [1, -1]) put(box(0.22, 0.62, d * 2), y.wall, [x * w, top + 0.44, 0]);
    for (const x of [1, -1])
      for (const z of [1, -1]) {
        put(box(0.46, 1, 0.46), y.wall, [x * w, top + 0.6, z * d]);
        put(facet(new ConeGeometry(0.36, 0.42, 4)), roof, [x * w, top + 1.3, z * d], [0, 0.785, 0]);
      }
    if (n % 3 === 0 || h.kind === 'mansion') {
      const r = h.d * 0.72;
      put(facet(new CylinderGeometry(r, r, 0.7, 12)), y.wall, [0, top + 0.5, 0]);
      put(
        facet(new SphereGeometry(r * 1.06, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2)),
        roof,
        [0, top + 0.84, 0],
        [0, 0, 0],
        [1, 1.12, 1],
      );
      put(spike(0.8, 0.09), cap, [0, top + 0.84 + r * 1.15, 0]);
      put(ball(0), glow, [0, top + 1 + r * 1.15, 0], [0, 0, 0], 0.15);
    } else {
      for (const x of [1, -1])
        for (const z of [1, -1])
          put(box(0.09, 1.7, 0.09), wood, [x * w * 0.7, top + 1, z * d * 0.66]);
      const cloth = { ...trim, tile: undefined };
      put(box(w * 1.55, 0.06, d * 1.5), cloth, [0, top + 1.86, 0], [0.09, 0, 0]);
      for (let i = 0; i < 6; i++)
        put(
          box((w * 1.55) / 12, 0.075, d * 1.51),
          made('#fff6e4'),
          [((i + 0.25) / 6 - 0.5) * w * 1.55, top + 1.86, 0],
          [0.09, 0, 0],
        );
    }
    return;
  }
  if (form === 'seta') {
    // A cap like that of a mushroom, with its pale gills and spots that shine.
    const hat = facet(
      loft(
        [
          [0, rw * 1.04, rd * 1.14],
          [0.34, rw * 1.1, rd * 1.2],
          [1.1, rw * 0.92, rd * 0.98],
          [2, rw * 0.5, rd * 0.52],
          [2.7, rw * 0.16, rd * 0.16],
          [3.3, 0.03, 0.03],
        ],
        14,
        1,
      ),
    );
    put(
      facet(new CylinderGeometry(1, 0.8, 0.35, 14)),
      made(y.style.wall),
      [0, top - 0.12, 0],
      [0, 0, 0],
      [rw * 1.02, 1, rd * 1.1],
    );
    put(hat, roof, [0, top - 0.02, 0]);
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4 + n;
      const k = 0.5 + (i % 3) * 0.2;
      put(
        ball(0),
        i % 2 ? glow : cap,
        [Math.sin(a) * rw * k, top + 2.35 - k * 1.85, Math.cos(a) * rd * k * 1.08],
        [0, 0, 0],
        [0.3, 0.16, 0.3],
      );
    }
    return;
  }
  if (form === 'aguja') {
    // Steep on four sides, with spires of crystal.
    const high = h.kind === 'casa' ? 3 : 3.6;
    put(gable(rw * 0.985, high, rd * 0.98, 0.3), wood, [0, top - 0.17, 0]);
    put(gable(rw, high, rd, 0.3), roof, [0, top, 0]);
    for (const z of [1, -1]) put(box(rw * 2.02, 0.17, 0.15), cap, [0, top - 0.03, z * rd]);
    for (const x of [1, -1]) {
      put(box(0.15, 0.17, rd * 2.02), cap, [x * rw, top - 0.03, 0]);
      put(spike(1.7, 0.16), cap, [x * rw * 0.3, top + high - 0.12, 0]);
      put(
        new OctahedronGeometry(0.17),
        glow,
        [x * rw * 0.3, top + high + 1.55, 0],
        [0, 0, 0],
        [0.8, 1.7, 0.8],
      );
      for (const z of [1, -1]) put(spike(0.8, 0.12), cap, [x * rw * 0.97, top, z * rd * 0.97]);
    }
    put(box(rw * 0.62, 0.16, 0.2), cap, [0, top + high, 0]);
    return;
  }
  put(gable(rw * 0.985, rh, rd * 0.98), wood, [0, top - 0.17, 0]);
  put(gable(rw, rh, rd), roof, [0, top, 0]);
  for (const z of [1, -1]) put(box(rw * 2.02, 0.15, 0.13), wood, [0, top - 0.03, z * rd]);
  for (const x of [1, -1]) put(box(0.13, 0.15, rd * 2.02), wood, [x * rw, top - 0.03, 0]);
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
  if (form !== 'nieve') return;
  // Snow on the upper half, and icicles from the eaves.
  const snow = made('#f7fbff');
  put(gable(rw * 0.97, rh * 0.52, rd * 0.57), snow, [0, top + rh * 0.55, 0]);
  for (let i = 0; i < 11; i++) {
    const [x, l] = [(i / 10 - 0.5) * rw * 1.9, 0.2 + ((i * 7 + n) % 5) * 0.09];
    put(
      spike(l, 0.06),
      made('#d6f2ff', undefined, 0.4),
      [x, top - 0.08, rd * 0.99],
      [Math.PI, 0, 0],
    );
    put(ball(0), snow, [x, top + 0.09, rd * 0.93], [i, 0, 0], [0.32, 0.15, 0.24]);
  }
}
/** Metres of wall under the roof. */
const TALL: Partial<Record<House['kind'], number>> = {
  taberna: 3.5,
  gremio: 4.4,
  mansion: 4.6,
  almacen: 2.8,
  casona: 5.6,
};
function house(y: Yard, h: House, n: number) {
  const { put, wall, wood, roof, stone, trim, iron, glow } = y;
  const [w, d] = [h.w, h.d];
  const tall = TALL[h.kind] ?? 2.5;
  const { form } = y.style;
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

  const [rw, rd, rh] = [w * 1.22, d * 1.3, form === 'nieve' ? 3 : 2];
  cover(y, h, n, top, rw, rd, rh);
  // Beam ends under the eaves.
  for (let i = 0; i < 6; i++)
    put(box(0.11, 0.13, 0.5), wood, [(i / 5 - 0.5) * w * 1.9, tall + 0.06, d + 0.2]);

  // Chimney, with embers inside.
  const cx = w * (n % 2 ? 0.55 : -0.55);
  const smoke = form === 'terraza' ? 0.7 : form === 'nieve' ? 2.4 : 1.35;
  put(box(0.56, 1.7, 0.56), stone, [cx, top + smoke, -d * 0.35]);
  put(box(0.72, 0.16, 0.72), stone, [cx, top + smoke + 0.85, -d * 0.35]);
  put(box(0.34, 0.1, 0.34), glow, [cx, top + smoke + 0.92, -d * 0.35]);

  // Dormer, looking to the square.
  if (form === 'tejado' && (n % 2 || tall > 3)) {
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
    if (tall > 4) pane(y, s * w * 0.8, 3.02, d + 0.02, 0.5, 0.56, false);
  }
  if (tall > 3) put(box(w * 2.02, 0.16, 0.16), wood, [0, 2.45, d]);
  if (h.kind === 'casona') {
    // A third floor that stands out over the street, on brackets.
    put(box(w * 2, 1.5, 0.7), wall, [0, 4.95, d + 0.24]);
    put(box(w * 2.06, 0.18, 0.84), wood, [0, 4.14, d + 0.24]);
    for (const s of [-1, -0.34, 0.34, 1]) {
      put(box(0.14, 1.5, 0.12), wood, [s * w * 0.96, 4.95, d + 0.6]);
      put(box(0.12, 0.62, 0.12), wood, [s * w * 0.9, 3.86, d + 0.24], [0.78, 0, 0]);
    }
    for (const s of [-0.66, 0, 0.66]) pane(y, s * w, 4.95, d + 0.6, 0.6, 0.72, s === 0);
  }
  if (h.kind === 'mansion') {
    // A balcony over the door, on two columns.
    put(box(2.5, 0.16, 1.1), stone, [0, 2.5, d + 0.55]);
    for (const s of [-1, 1]) {
      put(facet(new CylinderGeometry(0.13, 0.16, 2.4, 8)), stone, [s * 1.1, 1.2, d + 0.95]);
      put(box(0.1, 0.62, 0.1), wood, [s * 1.2, 2.88, d + 1.05]);
      put(box(0.07, 0.08, 1), wood, [s * 1.2, 3.16, d + 0.55]);
    }
    put(box(2.5, 0.09, 0.09), wood, [0, 3.18, d + 1.05]);
    for (let i = 0; i < 9; i++)
      put(box(0.05, 0.56, 0.05), wood, [(i / 8 - 0.5) * 2.2, 2.86, d + 1.05]);
    put(box(0.86, 1.4, 0.12), glow, [0, 3.36, d + 0.01]);
    for (const s of [-1, 1]) put(box(0.12, 1.5, 0.2), wood, [s * 0.46, 3.36, d + 0.03]);
  }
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
  } else if (h.kind === 'gremio') {
    // Crossed swords, long banners, and a board full of notices.
    for (const k of [-1, 1]) {
      put(box(0.06, 0.52, 0.05), lit, [sx, 2.28, z], [0, 0, k * 0.7]);
      put(box(0.2, 0.05, 0.06), lit, [sx - k * 0.12, 2.13, z], [0, 0, k * 0.7]);
      put(box(0.9, 2.3, 0.05), { ...trim, tile: undefined, sway: 0.25 }, [
        k * w * 0.72,
        3.2,
        d + 0.24,
      ]);
      put(
        new OctahedronGeometry(0.24),
        lit,
        [k * w * 0.72, 3.5, d + 0.3],
        [0, 0, 0],
        [1, 1.5, 0.2],
      );
    }
    put(box(1.7, 1.15, 0.1), wood, [-w * 0.62, 1.05, d + 0.72], [-0.1, 0, 0]);
    for (let i = 0; i < 6; i++)
      put(
        box(0.36, 0.3 + (i % 3) * 0.06, 0.03),
        made(['#fff6e4', '#ffe9b0', '#e9f4ff'][i % 3]),
        [-w * 0.62 + ((i % 3) - 1) * 0.5, 1.28 - (i > 2 ? 0.46 : 0), d + 0.79],
        [-0.1, 0, (i % 2) * 0.12 - 0.06],
      );
  } else {
    put(ball(1), lit, [sx - 0.08, 2.33, z], [0, 0, 0], [0.11, 0.11, 0.05]);
    put(ball(1), lit, [sx + 0.08, 2.33, z], [0, 0, 0], [0.11, 0.11, 0.05]);
    put(box(0.2, 0.2, 0.05), lit, [sx, 2.24, z], [0, 0, 0.785]);
  }
}

/** A house of prayer: steps, columns, a round window, and its bell on top. */
function temple(y: Yard) {
  const { put, wall, stone, roof, glow, trim, wood } = y;
  const gold = made('#ffd257', undefined, 1);
  put(box(6, 0.34, 6), stone, [0, 0.17, 0]);
  put(box(4.8, 5, 4.6), wall, [0, 2.8, -0.4]);
  for (const x of [-1, 1]) {
    for (const z of [-1.9, -0.6, 0.7]) {
      put(box(0.4, 4.4, 0.5), stone, [x * 2.45, 2.4, z]);
      put(box(0.1, 1.9, 0.62), glow, [x * 2.42, 2.9, z + 0.65]);
    }
    for (const q of [0.95, 2.2]) {
      put(facet(new CylinderGeometry(0.2, 0.25, 4.2, 9)), stone, [x * q, 2.4, 2.45]);
      put(box(0.62, 0.22, 0.62), stone, [x * q, 4.56, 2.45]);
      put(box(0.62, 0.22, 0.62), stone, [x * q, 0.42, 2.45]);
    }
  }
  put(box(5.4, 0.4, 5.9), stone, [0, 4.9, 0]);
  put(gable(3.05, 2.5, 2.85, 1), roof, [0, 5.1, 0], [0, Math.PI / 2, 0]);
  put(
    facet(new CylinderGeometry(0.98, 0.98, 0.16, 16)),
    stone,
    [0, 3.72, 1.96],
    [Math.PI / 2, 0, 0],
  );
  put(facet(new CylinderGeometry(0.8, 0.8, 0.2, 16)), glow, [0, 3.72, 1.97], [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 4; i++) put(box(1.6, 0.07, 0.24), stone, [0, 3.72, 1.97], [0, 0, i * 0.785]);
  put(box(1.7, 2.5, 0.2), stone, [0, 1.5, 1.95]);
  put(box(1.3, 2.2, 0.26), trim, [0, 1.36, 1.98]);
  for (const x of [-1, 1]) put(new TorusGeometry(0.11, 0.026, 5, 10), gold, [x * 0.2, 1.4, 2.14]);
  // The bell.
  for (const x of [-1, 1])
    for (const z of [-1, 1]) put(box(0.26, 2.2, 0.26), stone, [x * 0.8, 8, z * 0.8 - 1]);
  put(box(2, 1.4, 2), wall, [0, 6.8, -1]);
  put(box(2.2, 0.2, 2.2), stone, [0, 9.1, -1]);
  put(facet(new ConeGeometry(1.75, 3.4, 4)), roof, [0, 10.9, -1], [0, 0.785, 0]);
  put(
    facet(
      loft(
        [
          [0, 0.5, 0.5],
          [0.3, 0.36, 0.36],
          [0.8, 0.28, 0.28],
          [0.95, 0.05, 0.05],
        ],
        10,
        1,
      ),
    ),
    gold,
    [0, 7.8, -1],
  );
  put(box(1.7, 0.1, 0.1), wood, [0, 8.8, -1]);
  put(new OctahedronGeometry(0.34), glow, [0, 13, -1], [0, 0, 0], [0.7, 1.6, 0.7]);
}
/** Its sails turn: they hang from a bone of their own. */
function mill(y: Yard, sails: Put) {
  const { put, wall, stone, roof, wood, trim, glow } = y;
  put(facet(new CylinderGeometry(2.5, 2.65, 1.1, 12)), stone, [0, 0.55, 0]);
  put(facet(new CylinderGeometry(1.7, 2.35, 6.2, 12)), wall, [0, 4.1, 0]);
  for (const [up, k] of [
    [2.9, 2.2],
    [5.2, 1.94],
    [7.2, 1.72],
  ])
    put(facet(new CylinderGeometry(k, k + 0.04, 0.2, 12)), wood, [0, up, 0]);
  put(facet(new ConeGeometry(2.25, 2.6, 12)), roof, [0, 8.4, 0]);
  put(ball(0), made('#ffd257', undefined, 1), [0, 9.75, 0], [0, 0, 0], 0.2);
  put(box(1.15, 2, 0.3), wood, [0, 1.1, 2.4]);
  put(box(0.9, 1.75, 0.3), trim, [0, 1.02, 2.46]);
  pane(y, 0, 4, 2.08, 0.6, 0.8, false);
  put(box(0.3, 0.42, 0.2), glow, [0.95, 1.9, 2.32]);
  put(facet(new CylinderGeometry(0.17, 0.2, 1.3, 8)), wood, [0, 6.6, 2.1], [Math.PI / 2, 0, 0]);
  sails(facet(new CylinderGeometry(0.34, 0.34, 0.34, 10)), wood, [0, 0, 0], [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 4; i++) {
    const a = i * 1.5708;
    const at = (x: number, u: number, z = 0): V3 => [
      x * Math.cos(a) - u * Math.sin(a),
      x * Math.sin(a) + u * Math.cos(a),
      z,
    ];
    sails(box(0.14, 4.3, 0.12), wood, at(0, 2.15), [0, 0, a]);
    sails(box(0.92, 3, 0.04), made(i % 2 ? '#fff6e4' : trim.color), at(0.5, 2.7, 0.03), [0, 0, a]);
    for (let k = 0; k < 4; k++)
      sails(box(1, 0.07, 0.1), wood, at(0.48, 1.3 + k * 0.95, 0.04), [0, 0, a]);
    sails(box(0.07, 3.1, 0.1), wood, at(0.96, 2.7, 0.04), [0, 0, a]);
  }
}
/** Barn: a great door with its cross, and hay by the side. */
function barn(y: Yard, h: House) {
  const { put, wood, roof, stone, trim, glow } = y;
  const [w, d] = [h.w, h.d];
  const plank = made(mixed(trim.color, y.style.beam, 0.45), WOOD);
  const cream = made('#fff1da');
  put(box(w * 2.06, 0.4, d * 2.06), stone, [0, 0.2, 0]);
  put(box(w * 2, 2.8, d * 2), plank, [0, 1.6, 0]);
  for (const x of [1, -1])
    for (const z of [1, -1]) put(box(0.22, 2.8, 0.22), cream, [x * w, 1.7, z * d]);
  // Roof in two slopes on each side, open to the front.
  put(gable(d * 1.2, 2.5, w * 1.12, 1), plank, [0, 2.95, 0], [0, Math.PI / 2, 0]);
  for (const s of [1, -1]) {
    put(box(1.75, 0.16, d * 2.5), roof, [s * w * 0.88, 3.65, 0], [0, 0, s * -0.98]);
    put(box(2.3, 0.16, d * 2.5), roof, [s * w * 0.38, 4.86, 0], [0, 0, s * -0.42]);
  }
  put(box(0.3, 0.2, d * 2.54), cream, [0, 5.34, 0]);
  put(box(2.5, 2.3, 0.14), wood, [0, 1.35, d + 0.03]);
  for (const s of [1, -1]) {
    put(box(0.13, 2.4, 0.2), cream, [s * 1.25, 1.4, d + 0.06]);
    put(box(0.12, 3.1, 0.16), cream, [0, 1.38, d + 0.08], [0, 0, s * 0.82]);
  }
  put(box(2.6, 0.14, 0.2), cream, [0, 2.56, d + 0.06]);
  put(box(0.9, 0.8, 0.12), glow, [0, 3.7, d * 1.2 + 0.02]);
  for (const s of [1, -1]) put(box(0.1, 0.9, 0.2), cream, [s * 0.48, 3.7, d * 1.2 + 0.04]);
  const hay = made('#efc862');
  for (const [x, up, z] of [
    [w + 0.65, 0.42, d - 0.6],
    [w + 0.65, 0.42, d - 1.7],
    [w + 0.65, 1.2, d - 1.15],
  ]) {
    put(facet(new CylinderGeometry(0.44, 0.44, 0.95, 10)), hay, [x, up, z], [Math.PI / 2, 0, 0]);
    put(new CylinderGeometry(0.455, 0.455, 0.07, 10), wood, [x, up, z], [Math.PI / 2, 0, 0]);
  }
  barrel(y, [-w - 0.45, 0, d - 0.5]);
}
/** A stall with a striped top and boxes of what they sell. */
function stall(y: Yard, n: number) {
  const { put, wood, trim, glow } = y;
  const cream = made('#fff6e4');
  for (const x of [1, -1])
    for (const z of [1, -1])
      put(box(0.09, z > 0 ? 2 : 2.35, 0.09), wood, [x * 1.1, z > 0 ? 1 : 1.17, z * 0.62]);
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * 0.42;
    const p = i % 2 ? cream : { ...trim, tile: undefined };
    put(box(0.425, 0.06, 1.65), p, [x, 2.2, 0], [0.22, 0, 0]);
    put(box(0.425, 0.24, 0.05), { ...p, sway: 0.2 }, [x, 1.92, 0.8]);
  }
  put(box(2.2, 0.75, 0.7), wood, [0, 0.38, 0.18]);
  const goods = [
    ['#ff6f5c', '#ffd257', '#7ac25a'],
    ['#8fc8ff', '#d8a4ff', '#ffb0c8'],
    ['#ffa04c', '#c9e06a', '#e05a7a'],
  ][n % 3];
  goods.forEach((c, i) => {
    const x = (i - 1) * 0.7;
    put(box(0.6, 0.16, 0.56), made('#c98f56', WOOD), [x, 0.84, 0.2], [0.22, 0, 0]);
    for (let k = 0; k < 8; k++)
      put(
        ball(0),
        made(c),
        [x - 0.2 + (k % 4) * 0.135, 0.97, 0.06 + (k >> 2) * 0.24],
        [k, k, 0],
        0.1,
      );
  });
  put(box(0.17, 0.24, 0.17), glow, [0.85, 1.85, 0.4]);
}
function well(y: Yard) {
  const { put, stone, wood, roof, iron } = y;
  put(facet(new CylinderGeometry(0.8, 0.88, 0.8, 11)), stone, [0, 0.4, 0]);
  put(facet(new CylinderGeometry(0.9, 0.9, 0.14, 11)), stone, [0, 0.82, 0]);
  put(
    new CylinderGeometry(0.62, 0.62, 0.04, 12),
    { color: '#4fb0e8', glow: 0.35, ink: false },
    [0, 0.89, 0],
  );
  for (const x of [1, -1]) put(box(0.13, 1.9, 0.13), wood, [x * 0.74, 1.6, 0]);
  put(facet(new CylinderGeometry(0.09, 0.09, 1.5, 7)), wood, [0, 1.95, 0], [0, 0, Math.PI / 2]);
  put(box(0.02, 0.6, 0.02), iron, [0, 1.62, 0]);
  put(facet(new CylinderGeometry(0.18, 0.14, 0.28, 8)), wood, [0, 1.25, 0]);
  put(gable(1.1, 0.62, 0.75, 0.95), roof, [0, 2.42, 0]);
}
/** Water that falls from bowl to bowl. */
function fountain(y: Yard) {
  const { put, stone, trim } = y;
  const water: Paint = { color: '#7fd0f4', glow: 0.35, ink: false };
  put(facet(new CylinderGeometry(1.5, 1.6, 0.5, 12)), stone, [0, 0.25, 0]);
  put(new CylinderGeometry(1.28, 1.28, 0.04, 14), water, [0, 0.5, 0]);
  put(facet(new CylinderGeometry(0.2, 0.34, 1.5, 9)), stone, [0, 1, 0]);
  put(facet(new CylinderGeometry(0.86, 0.3, 0.34, 12)), stone, [0, 1.6, 0]);
  put(new CylinderGeometry(0.74, 0.74, 0.04, 12), water, [0, 1.78, 0]);
  put(facet(new CylinderGeometry(0.11, 0.17, 0.8, 8)), stone, [0, 2.1, 0]);
  put(facet(new CylinderGeometry(0.44, 0.16, 0.2, 10)), stone, [0, 2.5, 0]);
  put(
    new OctahedronGeometry(0.2),
    { ...trim, tile: undefined },
    [0, 2.9, 0],
    [0, 0, 0],
    [1, 1.7, 1],
  );
  for (let i = 0; i < 8; i++) {
    const a = i * 0.785;
    put(
      facet(new CylinderGeometry(0.035, 0.07, 1.1, 5)),
      water,
      [Math.sin(a) * 0.98, 1.1, Math.cos(a) * 0.98],
      [Math.cos(a) * 0.22, 0, -Math.sin(a) * 0.22],
    );
  }
}
/** Beds of flowers under an arch, with a bench. */
function flowers(y: Yard, n: number) {
  const { put, wood, stone, rng, style } = y;
  for (const s of [-1, 1]) {
    put(box(0.9, 0.34, 2.4), stone, [s * 1.2, 0.17, 0]);
    put(box(0.74, 0.12, 2.24), made('#6a4a34'), [s * 1.2, 0.34, 0]);
    for (let i = 0; i < 12; i++) {
      const at: V3 = [s * 1.2 + rng.range(-0.28, 0.28), 0.5, (i / 11 - 0.5) * 2.1];
      put(ball(0), made(style.leaf), [at[0], 0.46, at[2]], [i, i, 0], [0.17, 0.15, 0.17]);
      put(
        ball(0),
        { color: BLOOMS[(i + n) % 5], ink: false },
        [at[0], 0.62 + (i % 3) * 0.08, at[2]],
        [0, 0, 0],
        0.1,
      );
    }
    put(box(0.12, 2.1, 0.12), wood, [s * 0.68, 1.05, -0.7]);
  }
  for (let i = 0; i < 7; i++) {
    const a = (i / 6) * Math.PI;
    put(
      ball(0),
      made(style.leaf),
      [Math.cos(a) * 0.72, 2 + Math.sin(a) * 0.5, -0.7],
      [i, 0, 0],
      0.24,
    );
    put(
      ball(0),
      { color: BLOOMS[(i * 2 + n) % 5], ink: false },
      [Math.cos(a) * 0.74, 2.08 + Math.sin(a) * 0.52, -0.5],
      [0, 0, 0],
      0.09,
    );
  }
  put(box(1.1, 0.09, 0.42), wood, [0, 0.46, -0.72]);
  for (const s of [-1, 1]) put(box(0.1, 0.44, 0.36), wood, [s * 0.44, 0.22, -0.72]);
}
/** The seat of whoever rules the town: a keep among towers, on a terrace with steps. */
function palace(y: Yard) {
  const { put, wall, stone, roof, trim, glow, wood } = y;
  const { form } = y.style;
  const gold = made('#ffd257', undefined, 1);
  const pale = made(mixed(y.style.stone, '#ffffff', 0.35), STONE);
  const round = form === 'terraza' || form === 'seta';
  /** What closes a tower: a dome in the lands of flat roofs, a tall cone elsewhere. */
  const cap = (x: number, up: number, z: number, r: number) => {
    if (round) {
      put(
        facet(new SphereGeometry(r * 1.1, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2)),
        roof,
        [x, up, z],
        [0, 0, 0],
        [1, 1.25, 1],
      );
      put(spike(r * 1.2, 0.12), gold, [x, up + r * 1.3, z]);
    } else {
      put(facet(new ConeGeometry(r * 1.25, r * 3.1, 12)), roof, [x, up + r * 1.55, z]);
      put(spike(r * 0.8, 0.1), gold, [x, up + r * 3, z]);
    }
    if (form === 'nieve')
      put(facet(new ConeGeometry(r * 0.72, r * 1.8, 12)), made('#f7fbff'), [x, up + r * 2.3, z]);
  };
  const turret = (x: number, z: number, r: number, h: number) => {
    put(facet(new CylinderGeometry(r, r * 1.14, h, 12)), stone, [x, h / 2, z]);
    put(facet(new CylinderGeometry(r * 1.18, r, 0.7, 12)), pale, [x, h + 0.1, z]);
    for (const k of [0.35, 0.66])
      put(facet(new CylinderGeometry(r * 1.1, r * 1.1, 0.25, 12)), pale, [x, h * k, z]);
    for (let i = 0; i < 3; i++)
      put(box(0.5, 1.2, 0.2), glow, [x, h * (0.24 + i * 0.26), z + r * 1.04]);
    cap(x, h + 0.4, z, r);
  };
  put(box(17, 1, 12.6), stone, [0, 0.5, 0]);
  put(box(16.4, 0.16, 12), pale, [0, 1.06, 0]);
  for (let i = 0; i < 4; i++) put(box(4.6, 0.26, 0.5), pale, [0, 0.9 - i * 0.24, 6.1 + i * 0.1]);
  // The body, in three heights.
  put(box(12.4, 7.4, 8.6), wall, [0, 4.8, -0.9]);
  put(box(12.9, 0.5, 9.1), pale, [0, 8.6, -0.9]);
  put(box(8.2, 5, 6.2), wall, [0, 11, -1.3]);
  put(box(8.7, 0.5, 6.7), pale, [0, 13.6, -1.3]);
  for (let i = 0; i < 9; i++)
    for (const z of [-5.3, 3.5]) put(box(0.8, 0.7, 0.35), pale, [(i - 4) * 1.5, 9.2, z]);
  for (let i = 0; i < 5; i++)
    for (const x of [-6.35, 6.35]) put(box(0.35, 0.7, 0.8), pale, [x, 9.2, (i - 2) * 1.7 - 0.9]);
  if (!round) {
    put(gable(4.7, 3.3, 3.7, 0.75), roof, [0, 13.8, -1.3]);
    put(box(6.8, 0.2, 0.2), gold, [0, 17.1, -1.3]);
  }
  // The keep behind, seen from everywhere.
  turret(0, -3.3, 2.1, 20.5);
  for (const x of [-1, 1]) {
    turret(x * 7, 4.4, 1.5, 11);
    turret(x * 7, -4.7, 1.5, 13.5);
    // Columns, windows and hangings of the front.
    for (const q of [1.9, 5.2]) {
      put(facet(new CylinderGeometry(0.3, 0.38, 6.4, 9)), pale, [x * q, 4.3, 3.7]);
      put(box(0.9, 0.3, 0.9), pale, [x * q, 7.6, 3.7]);
    }
    put(box(1.2, 2.6, 0.2), glow, [x * 3.6, 5.4, 3.45]);
    put(
      facet(new CylinderGeometry(0.6, 0.6, 0.2, 12)),
      glow,
      [x * 3.6, 6.7, 3.45],
      [Math.PI / 2, 0, 0],
    );
    for (const u of [4.4, 5.5, 6.5]) put(box(1.3, 0.1, 0.28), wood, [x * 3.6, u, 3.46]);
    put(box(0.1, 3.2, 0.28), wood, [x * 3.6, 5.6, 3.46]);
    put(
      box(1.3, 4.6, 0.06),
      { ...trim, tile: undefined, sway: 0.3 },
      [x * 1.9, 11, 1.95],
      [0.03, 0, 0],
    );
    put(new OctahedronGeometry(0.4), gold, [x * 1.9, 11.6, 2.02], [0, 0, 0], [1, 1.5, 0.2]);
    for (const s of [-2.6, 0.6]) {
      put(box(0.2, 2.2, 1), glow, [x * 6.25, 5.4, s]);
      put(box(0.3, 2.4, 0.12), wood, [x * 6.26, 5.4, s]);
    }
    lamppost(y, x * 3, 5.9);
  }
  // The great door, and a rose of glass above.
  put(box(3.2, 4.4, 0.5), pale, [0, 3.2, 3.5]);
  put(facet(new CylinderGeometry(1.6, 1.6, 0.5, 16)), pale, [0, 5.4, 3.5], [Math.PI / 2, 0, 0]);
  put(box(2.4, 3.9, 0.4), trim, [0, 3, 3.66]);
  put(facet(new CylinderGeometry(1.2, 1.2, 0.4, 16)), trim, [0, 4.95, 3.66], [Math.PI / 2, 0, 0]);
  for (const u of [1.8, 3, 4.2]) put(box(2.3, 0.14, 0.1), gold, [0, u, 3.9]);
  put(box(0.08, 4.4, 0.1), wood, [0, 3.2, 3.9]);
  put(facet(new CylinderGeometry(1.15, 1.15, 0.2, 18)), pale, [0, 11.2, 1.85], [Math.PI / 2, 0, 0]);
  put(
    facet(new CylinderGeometry(0.94, 0.94, 0.26, 18)),
    glow,
    [0, 11.2, 1.86],
    [Math.PI / 2, 0, 0],
  );
  for (let i = 0; i < 4; i++) put(box(1.9, 0.09, 0.34), pale, [0, 11.2, 1.86], [0, 0, i * 0.785]);
}
/** A tree in its ring of stone. */
function plant(y: Yard, n: number) {
  const { put, stone, rng, style } = y;
  put(facet(new CylinderGeometry(0.78, 0.84, 0.36, 9)), stone, [0, 0.18, 0]);
  put(facet(new CylinderGeometry(0.1, 0.2, 2.2, 7)), made(style.beam, WOOD), [0, 1.3, 0]);
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4 + n;
    const k = i ? 0.62 : 0;
    put(
      ball(1),
      made(mixed(style.leaf, i % 2 ? '#ffffff' : '#1c3a4a', i % 3 ? 0.1 : 0.2)),
      [Math.sin(a) * k, 2.75 + (i % 3) * 0.42 - (i ? 0.2 : -0.35), Math.cos(a) * k],
      [i, i, 0],
      i ? 0.62 + rng.next() * 0.16 : 0.95,
    );
  }
  for (let i = 0; i < 8; i++)
    put(
      ball(0),
      { color: BLOOMS[(i + n) % 5], ink: false },
      [Math.sin(i * 0.785) * 0.6, 0.42, Math.cos(i * 0.785) * 0.6],
      [0, 0, 0],
      0.085,
    );
}

/** Its rig, and the work of raising it, to be done little by little. */
export function buildTown(
  t: Town,
  style: Style,
  haze: Color,
): { rig: Rig; work: () => Generator<void> } {
  const skin = new Skin(style.lamp, 0.004);
  skin.outdoors(haze, true);
  skin.u.uKey.value.set(0.4, 0.75, 0.5);
  skin.u.uTiles.value = tiles();
  const rig = patiently(() => new Rig(skin));
  rig.bone('all', null, [0, 0, 0]);
  return { rig, work: () => raise(rig, t, style) };
}
/** Raises each building of a list, measured from a point. */
export function* buildHouses(
  rig: Rig,
  list: House[],
  t: { x: number; z: number },
  style: Style,
  seed: number,
): Generator<void> {
  const base = stuff(style, new Rng(seed));
  /** One of each kind and colour is made; the rest are the same stones in another place. */
  const made0 = new Map<string, number>();
  for (const [n, h] of list.entries()) {
    const bone = 'h' + n;
    rig.bone(bone, 'all', [h.x - t.x, 0, h.z - t.z], [0, h.face, 0]);
    if (h.kind === 'molino') rig.bone('sail' + n, bone, [0, 6.6, 2.85], [0, 0, n]);
    const key = h.kind + (n % 6);
    const twin = made0.get(key);
    if (twin !== undefined) {
      for (const part of ['h', 'sail'])
        for (const o of [...(rig.bones[part + twin]?.children ?? [])])
          if (o instanceof Mesh) rig.bones[part + n].add(o.clone());
      yield;
      continue;
    }
    made0.set(key, n);
    const trim = style.trim[n % style.trim.length];
    const y: Yard = {
      ...base,
      put: (g, p, at, r, k) => rig.add(bone, g, p, { p: at, r, s: k }),
      // No two walls nor roofs are quite the same.
      wall: made(mixed(style.wall, ['#ffffff', trim, '#ffcf9a'][n % 3], 0.13), PLASTER),
      roof: made(mixed(style.roof, ['#ffffff', '#1c1450', trim][n % 3], 0.12), SLATE),
      trim: made(trim, WOOD),
    };
    if (h.kind === 'torre') tower(y);
    else if (h.kind === 'templo') temple(y);
    else if (h.kind === 'almacen') barn(y, h);
    else if (h.kind === 'puesto') stall(y, n);
    else if (h.kind === 'pozo') well(y);
    else if (h.kind === 'arbol') plant(y, n);
    else if (h.kind === 'fuente') fountain(y);
    else if (h.kind === 'jardin') flowers(y, n);
    else if (h.kind === 'palacio') palace(y);
    else if (h.kind === 'molino') {
      mill(y, (g, p, q, w = [0, 0, 0], k = 1) => rig.add('sail' + n, g, p, { p: q, r: w, s: k }));
    } else {
      house(y, h, n);
      if (!SIGNS[h.kind]) lamppost(y, -h.w - 0.5, h.d + 0.7);
    }
    rig.bake(true);
    yield* rig.toil();
  }
}
const stuff = (style: Style, rng: Rng) => ({
  rng,
  style,
  wood: made(style.beam, WOOD),
  stone: made(style.stone, STONE),
  iron: made('#4a4a60', undefined, 1),
  glow: { color: style.lamp, glow: 1, ink: false } as Paint,
});
function* raise(rig: Rig, t: Town, style: Style): Generator<void> {
  const base = stuff(style, new Rng(5));
  yield* buildHouses(rig, t.houses, t, style, t.rank * 71 + 5);

  // Little flags from house to house.
  const ends = t.houses
    .filter((h) => (h.kind === 'casa' || OPEN.includes(h.kind)) && h.kind !== 'gremio')
    .map((h) => {
      const up = h.kind === 'taberna' ? 3.75 : 2.85;
      const f = h.d * 1.3;
      return { x: h.x - t.x + Math.sin(h.face) * f, z: h.z - t.z + Math.cos(h.face) * f, up };
    });
  const colors = [...style.trim, '#ffd257', '#ffffff'];
  for (const [i, a] of ends.entries()) {
    const b = ends[(i + 1) % ends.length];
    const l = Math.hypot(b.x - a.x, b.z - a.z);
    if (l > 13) continue;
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
  }
  rig.bake(true);
  yield* rig.toil();

  // Wall in short straight pieces, with battlements and buttresses.
  const n = Math.round((Math.PI * 2 * t.r) / 3);
  const gap = (a: number) =>
    Math.min(...t.gates.map((g) => Math.abs(Math.atan2(Math.sin(a - g), Math.cos(a - g))))) * t.r;
  const cap = made(mixed(style.stone, '#ffffff', 0.25), STONE);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    if (gap(a) < 3.7) continue;
    if (i % 8 === 7) {
      rig.bake(true);
      yield* rig.toil();
    }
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

  rig.bake(true);
  yield* rig.toil();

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
  rig.bake(true);
  yield* rig.toil();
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
let stones: { round: ReturnType<typeof cobbles>; flat: ReturnType<typeof slabs> } | undefined;
/** Paintings that every town shares, each with its own tint. Slow to make: better while loading. */
export const grindStones = () => {
  tiles();
  return (stones ??= { round: cobbles(60), flat: slabs(80) });
};
/** The floor of a town: cobbles, ways of slabs from the gates, and a ring around the crystal. */
export function* pavement(t: Town, style: Style, soil: Soil, out: Group): Generator<void> {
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
  const { round: a, flat: b } = grindStones();
  const [round, flat] = [soil(a), soil(b)];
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
  const n = Math.round(t.r * 2.4);
  const floor = uv(new PlaneGeometry(t.r * 2, t.r * 2, n, n), 5.2);
  // The corners of the square are pulled in to the circle of the wall.
  const p = floor.attributes['position'];
  for (let i = 0; i < p.count; i++) {
    const [x, y] = [p.getX(i), p.getY(i)];
    const l = Math.hypot(x, y);
    if (l > t.r) p.setXY(i, (x / l) * t.r, (y / l) * t.r);
  }
  uv(floor, 5.2);
  const tint = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const [x, y] = [p.getX(i), p.getY(i)];
    const worn = Math.sin(x * 0.31 + Math.sin(y * 0.23) * 2) * Math.sin(y * 0.27 + x * 0.1);
    c.copy(stone).lerp(pale, Math.max(0, worn) * 0.6);
    c.lerp(dark, Math.max(0, 1 - Math.max(0, shelter(x, -y)) / 1.5) * 0.85).toArray(tint, i * 3);
    if (i % 250 === 0) yield;
  }
  floor.setAttribute('color', new BufferAttribute(tint, 3));
  lay(floor, round, 0.04);
  yield;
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
}
