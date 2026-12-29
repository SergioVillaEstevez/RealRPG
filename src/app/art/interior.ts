import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Euler,
  FogExp2,
  IcosahedronGeometry,
  Matrix4,
  Mesh,
  OctahedronGeometry,
  PlaneGeometry,
  Points,
  Quaternion,
  RepeatWrapping,
  ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  Vector3,
} from 'three';
import { RANK_COLORS } from '../core/data';
import { Interior, PieceKind, Room } from '../core/inside';
import { Rank } from '../core/models';
import { Rng } from '../core/rng';
import { blaze } from './fx';
import { facet, loft, Paint, Rig, shade, Skin, TONE, V3 } from './kit';
import { lamp, LAMPS, lampsOut, pavedOf } from './nature';
import { SUN } from './shade';
import { dot, Stage } from './stage';
import { slabs } from './tiles';

const HIGH = 3.5;
/** At home: middle of each frame along the wall, their height, and that of the shelf. */
export const FRAMES = [-2.25, -0.75, 0.75, 2.25];
export const HANG = 2.12;
export const SHELF = 0.72;
interface Look {
  floor: 'tablas' | 'losas';
  /** Colour of the floor, of the walls and of the wood. */
  ground: string;
  wall: string;
  wood: string;
  cloth: string;
  /** Light of the room by day. */
  tone: string;
  /** Walls of stone instead of plaster with beams. */
  stone?: boolean;
}
const LOOKS: Record<Room, Look> = {
  taberna: {
    floor: 'tablas',
    ground: '#a87448',
    wall: '#c9a878',
    wood: '#6b4227',
    cloth: '#a8323a',
    tone: '#a08570',
  },
  herrero: {
    floor: 'losas',
    ground: '#7d746e',
    wall: '#8a7f78',
    wood: '#5a4030',
    cloth: '#8a4a2a',
    tone: '#94807a',
    stone: true,
  },
  alquimista: {
    floor: 'tablas',
    ground: '#8f7354',
    wall: '#a9b096',
    wood: '#5b4a36',
    cloth: '#4b7a58',
    tone: '#97a08c',
  },
  gremio: {
    floor: 'losas',
    ground: '#8d8592',
    wall: '#8f8798',
    wood: '#5a3a2c',
    cloth: '#3a4f9c',
    tone: '#a49aa4',
    stone: true,
  },
  hogar: {
    floor: 'tablas',
    ground: '#b07a4c',
    wall: '#dcc49c',
    wood: '#6e452e',
    cloth: '#4a3a9c',
    tone: '#b09c88',
  },
  casa: {
    floor: 'tablas',
    ground: '#b98556',
    wall: '#e0c9a0',
    wood: '#80543a',
    cloth: '#3f78a0',
    tone: '#ab9886',
  },
  mansion: {
    floor: 'tablas',
    ground: '#8a4f34',
    wall: '#7c4a52',
    wood: '#4c2a20',
    cloth: '#8c1f38',
    tone: '#a9958a',
  },
  templo: {
    floor: 'losas',
    ground: '#b9b4ae',
    wall: '#cbc5bc',
    wood: '#6a4a34',
    cloth: '#c0a050',
    tone: '#aaa6ac',
    stone: true,
  },
  torre: {
    floor: 'losas',
    ground: '#76788c',
    wall: '#7f8198',
    wood: '#54443c',
    cloth: '#4a3a8c',
    tone: '#8e92aa',
    stone: true,
  },
  almacen: {
    floor: 'tablas',
    ground: '#94714e',
    wall: '#a88c68',
    wood: '#6a4c32',
    cloth: '#7c7a44',
    tone: '#9c9082',
  },
  molino: {
    floor: 'tablas',
    ground: '#b0895c',
    wall: '#d2c3a6',
    wood: '#77532f',
    cloth: '#b8904a',
    tone: '#a89c88',
  },
};

/** Boards of the floor, laid in rows that never end at the same place. */
function planks(seed: number): CanvasTexture {
  const S = 1024;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  const rng = new Rng(seed);
  g.fillStyle = '#2c241f';
  g.fillRect(0, 0, S, S);
  const rows = 8;
  for (let r = 0; r < rows; r++) {
    const x = (r * S) / rows;
    const w = S / rows;
    const cut = rng.range(0.2, 0.8) * S;
    for (const [y, h] of [
      [cut, S / 2],
      [cut + S / 2, S / 2],
    ]) {
      const v = rng.int(176, 246);
      const veins = Array.from({ length: 12 }, () => [
        rng.range(6, w - 6),
        rng.range(-5, 5),
        rng.range(0.6, 2.2),
      ]);
      const knot = rng.next() < 0.45 ? [rng.range(24, w - 24), rng.range(60, h - 60)] : null;
      for (const o of [0, -S]) {
        g.save();
        g.translate(x, y + o);
        g.beginPath();
        g.rect(2, 3, w - 4, h - 6);
        g.clip();
        g.fillStyle = `rgb(${v},${v},${v})`;
        g.fillRect(0, 0, w, h);
        for (const [a, b, l] of veins) {
          g.strokeStyle = `rgba(50,34,26,${0.1 + l * 0.09})`;
          g.lineWidth = l;
          g.beginPath();
          g.moveTo(a, 0);
          g.bezierCurveTo(a + b * 2, h * 0.3, a - b * 2, h * 0.7, a + b, h);
          g.stroke();
        }
        if (knot)
          for (let i = 0; i < 4; i++) {
            g.strokeStyle = 'rgba(50,30,20,.4)';
            g.lineWidth = 2;
            g.beginPath();
            g.ellipse(knot[0], knot[1], 3 + i * 4, 6 + i * 9, 0, 0, 7);
            g.stroke();
          }
        g.fillStyle = 'rgba(255,255,255,.35)';
        g.fillRect(2, 3, 3, h);
        g.fillStyle = 'rgba(30,20,16,.75)';
        for (const q of [16, h - 16])
          for (const p of [16, w - 16]) {
            g.beginPath();
            g.arc(p, q, 4, 0, 7);
            g.fill();
          }
        g.restore();
      }
    }
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.wrapS = t.wrapT = RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

type Put = (g: BufferGeometry, p: Paint, at?: V3, r?: V3, s?: number | V3) => void;
const P = (color: string, metal = 0): Paint => ({ color, metal });
const G = (color: string, glow = 1): Paint => ({ color, glow, ink: false });
const box = (w: number, h: number, d: number) => facet(new BoxGeometry(w, h, d));
const rod = (a: number, b: number, h: number, n = 10) => facet(new CylinderGeometry(a, b, h, n));
const ball = (r: number) => new SphereGeometry(r, 12, 9);
const [IRON, STEEL, GOLD, BRICK, PAPER] = ['#3d3b44', '#aab0be', '#d9a93f', '#8c5a4a', '#eadfc2'];
const BOOKS = ['#8c2f3a', '#2f5a8c', '#3f7a4c', '#a8782c', '#5a3a7c', '#7a4a34', '#2c6a70'];
const GLASS = ['#58d0ff', '#ff6a7a', '#8cff8a', '#ffc94a', '#c88aff'];

interface Tools {
  look: Look;
  rng: Rng;
  /** Somewhere that burns, and how large it is. */
  fire(at: V3, size: number): void;
  /** Somewhere that only gives light. */
  light(at: V3, color: string, reach: number, k: number): void;
  night: boolean;
  rank: Rank;
}
/** Books side by side on a shelf, some of them leaning. */
function row(put: Put, rng: Rng, w: number, y: number, z: number) {
  let x = -w;
  while (x < w - 0.06) {
    if (rng.next() < 0.1) x += 0.12;
    const [t, h] = [rng.range(0.045, 0.09), rng.range(0.24, 0.36)];
    put(
      box(t, h, 0.22),
      P(rng.pick(BOOKS)),
      [x + t / 2, y + h / 2, z],
      [0, 0, rng.next() < 0.12 ? -0.16 : 0],
    );
    x += t + 0.006;
  }
}
function flask(put: Put, rng: Rng, x: number, y: number, z: number, k = 1) {
  const c = rng.pick(GLASS);
  const tall = rng.next() < 0.4;
  const r = 0.075 * k;
  put(
    loft(
      [
        [0, r * 0.7, r * 0.7],
        [r * 0.5, r, r],
        [r * (tall ? 2.4 : 1.4), r * 0.9, r * 0.9],
        [r * (tall ? 3 : 2.1), r * 0.35, r * 0.35],
        [r * (tall ? 3.8 : 2.9), r * 0.4, r * 0.4],
      ],
      9,
      2,
    ),
    { color: c, glow: 0.3, metal: 0.4, ink: false },
    [x, y, z],
  );
  put(rod(r * 0.34, r * 0.3, r * 0.6, 7), P('#a87c52'), [x, y + r * (tall ? 4 : 3.1), z]);
}
function mug(put: Put, x: number, y: number, z: number, turn = 0) {
  put(rod(0.055, 0.06, 0.13, 9), P('#a8784a'), [x, y + 0.065, z]);
  put(rod(0.05, 0.05, 0.03, 9), P('#fff2d8'), [x, y + 0.135, z]);
  put(
    new TorusGeometry(0.038, 0.011, 5, 9),
    P(IRON, 0.7),
    [x + Math.cos(turn) * 0.065, y + 0.07, z - Math.sin(turn) * 0.065],
    [0, turn, 0],
  );
}
function candle(put: Put, x: number, y: number, z: number, h = 0.14) {
  put(rod(0.028, 0.032, h, 8), P('#f4ead0'), [x, y + h / 2, z]);
  put(
    new OctahedronGeometry(0.03),
    G('#ffc76a'),
    [x, y + h + 0.045, z],
    [0, 0, 0],
    [0.7, 1.7, 0.7],
  );
}
function barrel(put: Put, wood: string, x: number, y: number, z: number, lying = false) {
  const at: V3 = [x, y, z];
  const r: V3 = lying ? [Math.PI / 2, 0, 0] : [0, 0, 0];
  const lift = (k: number): V3 => (lying ? [x, y, z + k] : [x, y + k, z]);
  put(
    facet(
      loft(
        [
          [0, 0.29, 0.29],
          [0.25, 0.35, 0.35],
          [0.5, 0.37, 0.37],
          [0.75, 0.35, 0.35],
          [1, 0.29, 0.29],
        ],
        14,
        1,
      ),
    ),
    P(wood),
    at,
    r,
  );
  for (const k of [0.1, 0.32, 0.68, 0.9]) {
    const q = 0.3 + 0.075 * Math.sin(k * Math.PI);
    put(
      facet(new CylinderGeometry(q + 0.012, q + 0.012, 0.055, 14, 1, true)),
      P(IRON, 0.8),
      lift(k),
      r,
    );
  }
  put(rod(0.27, 0.27, 0.02, 14), P(shade(wood, 1.15)), lift(0.985), r);
}
function crate(put: Put, wood: string, x: number, y: number, z: number, k: number, turn = 0) {
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  const at = (a: number, b: number, d: number): V3 => [x + a * c + d * s, y + b, z - a * s + d * c];
  put(box(k * 0.94, k * 0.94, k * 0.94), P(wood), at(0, k / 2, 0), [0, turn, 0]);
  const dark = P(shade(wood, 0.72));
  for (const a of [-1, 1])
    for (const b of [0.06, 0.94]) {
      put(box(k * 1.02, k * 0.13, 0.05), dark, at(0, b * k, a * k * 0.48), [0, turn, 0]);
      put(box(0.05, k * 0.13, k * 1.02), dark, at(a * k * 0.48, b * k, 0), [0, turn, 0]);
    }
  for (const a of [-1, 1])
    for (const d of [-1, 1])
      put(box(k * 0.12, k, k * 0.12), dark, at(a * k * 0.46, k / 2, d * k * 0.46), [0, turn, 0]);
  put(box(k * 1.15, k * 0.1, 0.04), dark, at(0, k / 2, k * 0.485), [0, turn, 0.75]);
}
function sack(put: Put, x: number, y: number, z: number, k: number, color = '#b89a68') {
  put(
    loft(
      [
        [0, 0.2 * k, 0.17 * k],
        [0.12 * k, 0.27 * k, 0.22 * k],
        [0.34 * k, 0.24 * k, 0.2 * k],
        [0.5 * k, 0.09 * k, 0.08 * k],
        [0.62 * k, 0.15 * k, 0.12 * k],
      ],
      11,
      3,
    ),
    P(color),
    [x, y, z],
  );
  put(
    new TorusGeometry(0.09 * k, 0.018, 5, 10),
    P('#6a4a2c'),
    [x, y + 0.5 * k, z],
    [Math.PI / 2, 0, 0],
  );
}
/** A blade standing or hanging. */
function blade(put: Put, x: number, y: number, z: number, long: number, roll = 0) {
  const at = (h: number): V3 => [x - Math.sin(roll) * h, y + Math.cos(roll) * h, z];
  put(
    facet(
      loft(
        [
          [0, 0.045, 0.012],
          [long * 0.85, 0.035, 0.01],
          [long, 0.003, 0.003],
        ],
        4,
        1,
      ),
    ),
    P(STEEL, 1),
    at(0),
    [0, 0, roll],
  );
  put(box(0.2, 0.035, 0.05), P(GOLD, 0.8), at(0), [0, 0, roll]);
  put(rod(0.018, 0.018, 0.2, 6), P('#5a3424'), at(-0.11), [0, 0, roll]);
}
function legs(put: Put, wood: string, w: number, d: number, h: number, t = 0.09) {
  for (const a of [-1, 1])
    for (const b of [-1, 1]) put(box(t, h, t), P(shade(wood, 0.8)), [a * w, h / 2, b * d]);
}
function counter(put: Put, look: Look, w: number) {
  put(box(w * 2 - 0.1, 0.98, 0.6), P(look.wood), [0, 0.49, 0]);
  put(box(w * 2 + 0.12, 0.09, 0.82), P(shade(look.wood, 1.45)), [0, 1.03, 0]);
  put(box(w * 2, 0.12, 0.68), P(shade(look.wood, 0.7)), [0, 0.07, 0]);
  const n = Math.round(w * 2.2);
  for (let i = 0; i < n; i++)
    put(box((w * 2 - 0.3) / n - 0.1, 0.6, 0.05), P(shade(look.wood, 1.2)), [
      -w + 0.15 + ((i + 0.5) * (w * 2 - 0.3)) / n,
      0.52,
      0.31,
    ]);
}
function shelves(put: Put, look: Look, h = 2.2) {
  const dark = P(shade(look.wood, 0.85));
  for (const x of [-0.98, 1 - 0.02]) put(box(0.08, h, 0.44), dark, [x, h / 2, 0]);
  put(box(1.96, h, 0.04), P(shade(look.wood, 0.6)), [0, h / 2, -0.2]);
  for (const y of [0.08, 0.6, 1.12, 1.64, h]) put(box(2.02, 0.06, 0.46), P(look.wood), [0, y, 0]);
}

/** How each piece is made, looking to +z and standing on the ground. */
const MAKE: Record<PieceKind, (put: Put, o: Tools) => void> = {
  mesa(put, { look, rng, light }) {
    put(rod(0.62, 0.6, 0.07, 18), P(shade(look.wood, 1.35)), [0, 0.76, 0]);
    put(rod(0.52, 0.5, 0.05, 18), P(look.wood), [0, 0.7, 0]);
    put(
      loft(
        [
          [0, 0.13, 0.13],
          [0.3, 0.075, 0.075],
          [0.7, 0.13, 0.13],
        ],
        9,
        2,
      ),
      P(shade(look.wood, 0.8)),
    );
    for (let i = 0; i < 4; i++)
      put(
        box(0.4, 0.07, 0.09),
        P(shade(look.wood, 0.8)),
        [Math.cos((i * Math.PI) / 2) * 0.2, 0.035, Math.sin((i * Math.PI) / 2) * 0.2],
        [0, (-i * Math.PI) / 2, 0],
      );
    candle(put, 0, 0.8, 0, 0.12);
    mug(put, 0.3, 0.8, 0.12, rng.range(0, 6));
    mug(put, -0.24, 0.8, -0.24, rng.range(0, 6));
    put(rod(0.14, 0.1, 0.03, 12), P('#cfc6b8'), [-0.22, 0.81, 0.25]);
    put(ball(0.07), P('#c98a48'), [-0.22, 0.85, 0.25], [0, 0, 0], [1.2, 0.8, 1]);
    light([0, 1.1, 0], '#ffb060', 2.6, 0.4);
  },
  tablon(put, { look, rng, light }) {
    put(box(3.2, 0.09, 0.95), P(shade(look.wood, 1.35)), [0, 0.78, 0]);
    legs(put, look.wood, 1.4, 0.36, 0.74, 0.12);
    put(box(2.7, 0.08, 0.08), P(shade(look.wood, 0.8)), [0, 0.25, 0]);
    for (const x of [-1.05, -0.2, 0.9]) mug(put, x, 0.82, rng.range(-0.3, 0.3), rng.range(0, 6));
    candle(put, 0.35, 0.82, 0, 0.16);
    candle(put, 0.47, 0.82, 0.06, 0.1);
    put(rod(0.2, 0.15, 0.04, 14), P('#8c6a44'), [-0.65, 0.84, 0]);
    for (let i = 0; i < 4; i++)
      put(ball(0.06), P(i % 2 ? '#b8323a' : '#d9a03c'), [
        -0.65 + Math.cos(i * 1.6) * 0.08,
        0.9,
        Math.sin(i * 1.6) * 0.08,
      ]);
    light([0.4, 1.2, 0], '#ffb060', 3, 0.4);
  },
  taburete(put, { look }) {
    put(rod(0.2, 0.18, 0.06, 12), P(shade(look.wood, 1.2)), [0, 0.45, 0]);
    for (let i = 0; i < 3; i++)
      put(
        rod(0.022, 0.028, 0.46, 6),
        P(shade(look.wood, 0.8)),
        [Math.cos(i * 2.1) * 0.14, 0.22, Math.sin(i * 2.1) * 0.14],
        [Math.sin(i * 2.1) * 0.13, 0, -Math.cos(i * 2.1) * -0.13],
      );
  },
  silla(put, { look }) {
    put(box(0.46, 0.06, 0.44), P(shade(look.wood, 1.2)), [0, 0.46, 0]);
    put(box(0.4, 0.05, 0.38), P(look.cloth), [0, 0.5, 0]);
    legs(put, look.wood, 0.19, 0.18, 0.46, 0.055);
    for (const x of [-0.19, 0.19]) put(box(0.055, 0.62, 0.05), P(look.wood), [x, 0.76, -0.19]);
    for (const y of [0.72, 0.98]) put(box(0.4, 0.12, 0.04), P(look.wood), [0, y, -0.19]);
  },
  barra(put, { look, rng }) {
    counter(put, look, 2.2);
    for (const x of [-1.5, -0.4, 0.2, 1.3])
      mug(put, x, 1.08, rng.range(-0.2, 0.2), rng.range(0, 6));
    for (const x of [-1.05, 1.75]) {
      put(rod(0.06, 0.07, 0.28, 9), P('#3f6a48', 0.6), [x, 1.22, -0.12]);
      put(rod(0.022, 0.05, 0.16, 8), P('#3f6a48', 0.6), [x, 1.42, -0.12]);
    }
    put(new TorusGeometry(0.05, 0.02, 6, 12), P(GOLD, 1), [0.8, 1.35, 0]);
    put(rod(0.03, 0.05, 0.42, 9), P(GOLD, 1), [0.8, 1.28, 0]);
    put(box(0.34, 0.05, 0.06), P(GOLD, 1), [0.8, 1.42, 0.06]);
    put(rod(0.015, 0.015, 4.3, 6), P(GOLD, 1), [0, 0.2, 0.46], [0, 0, Math.PI / 2]);
  },
  mostrador(put, { look, rng }) {
    counter(put, look, 1.5);
    // Scales, papers and a bag of coins.
    put(rod(0.09, 0.13, 0.05, 12), P(GOLD, 0.9), [-0.85, 1.1, 0]);
    put(rod(0.016, 0.02, 0.42, 7), P(GOLD, 0.9), [-0.85, 1.32, 0]);
    put(box(0.5, 0.022, 0.022), P(GOLD, 0.9), [-0.85, 1.5, 0], [0, 0, 0.08]);
    for (const s of [-1, 1])
      put(rod(0.1, 0.05, 0.03, 12), P(GOLD, 0.9), [-0.85 + s * 0.24, 1.28 + s * 0.02, 0]);
    for (let i = 0; i < 3; i++)
      put(
        box(0.26, 0.008, 0.34),
        P(PAPER),
        [0.15 + i * 0.03, 1.085 + i * 0.009, 0.05],
        [0, rng.range(-0.3, 0.3), 0],
      );
    sack(put, 0.85, 1.07, -0.05, 0.4, '#8c5a34');
    for (let i = 0; i < 6; i++)
      put(rod(0.03, 0.03, 0.012, 9), P(GOLD, 1), [
        1.08 + rng.range(-0.06, 0.06),
        1.085 + i * 0.011,
        0.14 + rng.range(-0.05, 0.05),
      ]);
  },
  estante(put, { look, rng }) {
    shelves(put, look);
    for (const y of [0.63, 1.15, 1.67])
      for (let x = -0.8; x < 0.9; x += rng.range(0.2, 0.34)) {
        const k = rng.next();
        if (k < 0.4) {
          put(rod(0.055, 0.06, 0.24, 8), P(rng.pick(['#3f6a48', '#6a3a2c', '#345a78']), 0.5), [
            x,
            y + 0.12,
            0,
          ]);
          put(rod(0.02, 0.045, 0.1, 7), P('#c9b48a'), [x, y + 0.29, 0]);
        } else if (k < 0.75)
          put(
            loft(
              [
                [0, 0.07, 0.07],
                [0.09, 0.1, 0.1],
                [0.2, 0.07, 0.07],
                [0.23, 0.08, 0.08],
              ],
              9,
              2,
            ),
            P(rng.pick(['#b8734a', '#d8c8a8', '#5a7a88'])),
            [x, y, 0],
          );
        else crate(put, look.wood, x, y, 0, 0.18);
      }
    barrel(put, '#8a5c38', -0.45, 0.42, -0.2, true);
    barrel(put, '#8a5c38', 0.45, 0.42, -0.2, true);
  },
  libros(put, { look, rng }) {
    shelves(put, look, 2.3);
    for (const y of [0.12, 0.64, 1.16, 1.68]) row(put, rng, 0.9, y, 0.02);
    put(ball(0.13), P('#5a8aa8'), [0.5, 2.5, 0]);
    put(rod(0.04, 0.09, 0.1, 8), P(GOLD, 0.8), [0.5, 2.36, 0]);
  },
  frascos(put, { look, rng }) {
    shelves(put, look);
    for (const y of [0.12, 0.64, 1.16, 1.68])
      for (let x = -0.82; x < 0.88; x += rng.range(0.17, 0.27))
        flask(put, rng, x, y, rng.range(-0.05, 0.08), rng.range(0.85, 1.25));
  },
  cama(put, { look }) {
    put(box(1.36, 0.26, 2.3), P(look.wood), [0, 0.28, 0]);
    for (const x of [-0.64, 0.64])
      for (const z of [-1.1, 1.1])
        put(rod(0.055, 0.065, z < 0 ? 1.15 : 0.7, 8), P(shade(look.wood, 0.8)), [
          x,
          z < 0 ? 0.57 : 0.35,
          z,
        ]);
    put(box(1.3, 0.62, 0.08), P(shade(look.wood, 1.2)), [0, 0.72, -1.1]);
    put(box(1.3, 0.24, 0.08), P(shade(look.wood, 1.2)), [0, 0.5, 1.1]);
    put(
      loft(
        [
          [0, 0.62, 1.02],
          [0.08, 0.64, 1.04],
          [0.18, 0.6, 1],
        ],
        20,
        2,
        0.8,
      ),
      P('#efe8da'),
      [0, 0.4, 0],
    );
    put(
      loft(
        [
          [0, 0.67, 0.74],
          [0.1, 0.68, 0.75],
          [0.2, 0.61, 0.69],
          [0.23, 0.4, 0.5],
        ],
        20,
        3,
        0.8,
      ),
      P(look.cloth),
      [0, 0.42, 0.34],
    );
    put(box(1.3, 0.05, 0.24), P(shade(look.cloth, 1.7)), [0, 0.62, -0.32]);
    put(
      loft(
        [
          [0, 0.38, 0.17],
          [0.08, 0.42, 0.21],
          [0.16, 0.34, 0.15],
        ],
        16,
        3,
        0.6,
      ),
      P('#fbf7ee'),
      [0, 0.57, -0.76],
      [0.15, 0, 0],
    );
  },
  hogar(put, { look, rng, fire, light }) {
    const stone = [BRICK, shade(BRICK, 1.15), shade(BRICK, 0.85), '#8d8280'];
    for (const s of [-1, 1])
      for (let y = 0; y < 5; y++)
        put(
          box(0.42, 0.27, 0.8),
          P(rng.pick(stone)),
          [s * 0.74, 0.14 + y * 0.28, 0],
          [0, rng.range(-0.03, 0.03), 0],
        );
    for (let i = 0; i < 5; i++)
      put(
        box(0.36, 0.3, 0.84),
        P(rng.pick(stone)),
        [-0.74 + i * 0.37, 1.5, 0],
        [0, rng.range(-0.03, 0.03), 0],
      );
    put(box(2.1, 0.1, 1), P(shade(look.wood, 1.2)), [0, 1.7, 0.04]);
    put(box(1.4, 2.1, 0.6), P('#9a8a80'), [0, 2.75, -0.12]);
    put(box(1.1, 1.3, 0.1), P('#1c1210'), [0, 0.68, -0.34]);
    put(box(1.9, 0.06, 1.1), P('#6d625e'), [0, 0.03, 0.1]);
    for (let i = 0; i < 4; i++)
      put(
        rod(0.07, 0.08, 0.72, 7),
        P(i % 2 ? '#3a2318' : '#5a3520'),
        [0, 0.13 + (i > 1 ? 0.13 : 0), -0.02 + (i % 2) * 0.16],
        [0, i > 1 ? 0.5 : -0.25, Math.PI / 2],
      );
    put(new IcosahedronGeometry(0.17, 0), G('#ff6a24'), [0, 0.12, 0.05], [0, 0, 0], [1.9, 0.5, 1]);
    candle(put, -0.75, 1.75, 0.1, 0.16);
    candle(put, 0.62, 1.75, 0.16, 0.12);
    put(rod(0.13, 0.13, 0.03, 14), P(GOLD, 1), [0.15, 1.9, -0.02], [Math.PI / 2 - 0.2, 0, 0]);
    fire([0, 0.14, 0.12], 0.95);
    light([0, 0.9, 0.9], '#ff8a3c', 7.5, 1.35);
  },
  barril(put) {
    barrel(put, '#8a5c38', 0, 0, 0);
  },
  caja(put, { rng, look }) {
    crate(put, shade(look.wood, 1.5), 0, 0, 0, 0.8, rng.range(-0.15, 0.15));
  },
  cajas(put, { look }) {
    const wood = shade(look.wood, 1.5);
    crate(put, wood, -0.45, 0, 0, 0.82, 0.06);
    crate(put, shade(wood, 0.9), 0.45, 0, 0.02, 0.78, -0.1);
    crate(put, wood, -0.1, 0.8, 0, 0.62, 0.35);
  },
  sacos(put) {
    sack(put, -0.36, 0, -0.08, 1.1);
    sack(put, 0.3, 0, -0.1, 1.2, '#a88a5c');
    sack(put, 0, 0, 0.26, 0.95, '#c8aa78');
  },
  arcon(put, { look }) {
    put(box(1, 0.42, 0.6), P(shade(look.wood, 1.2)), [0, 0.23, 0]);
    const lid = (r: number, l: number, p: Paint, x = 0) =>
      put(rod(r, r, l, 14), p, [x, 0.44, 0], [0, 0, Math.PI / 2], [0.72, 1, 1]);
    lid(0.3, 0.98, P(shade(look.wood, 1.35)));
    for (const x of [-0.38, 0.38]) {
      put(box(0.08, 0.44, 0.64), P(IRON, 0.8), [x, 0.23, 0]);
      lid(0.32, 0.08, P(IRON, 0.8), x);
    }
    put(box(0.16, 0.18, 0.05), P(GOLD, 1), [0, 0.42, 0.31]);
  },
  alfombra(put, { look }) {
    const c = look.cloth;
    put(rod(1.65, 1.65, 0.014, 28), P(shade(c, 0.7)), [0, 0.012, 0]);
    put(rod(1.5, 1.5, 0.016, 28), P('#d8b86a'), [0, 0.014, 0]);
    put(rod(1.38, 1.38, 0.018, 28), P(c), [0, 0.016, 0]);
    put(rod(0.62, 0.62, 0.02, 24), P('#d8b86a'), [0, 0.018, 0]);
    put(rod(0.54, 0.54, 0.022, 24), P(shade(c, 0.75)), [0, 0.02, 0]);
    for (let i = 0; i < 10; i++)
      put(
        box(0.22, 0.022, 0.22),
        P('#d8b86a'),
        [Math.cos(i * 0.628) * 1, 0.018, Math.sin(i * 0.628) * 1],
        [0, -i * 0.628 + 0.785, 0],
      );
  },
  paso(put, { look }) {
    const c = look.cloth === '#c0a050' ? '#8c2438' : look.cloth;
    put(box(2.1, 0.016, 3.7), P('#d8b86a'), [0, 0.012, 0]);
    put(box(1.86, 0.018, 3.72), P(c), [0, 0.014, 0]);
    for (const z of [-1.2, 0, 1.2]) {
      put(box(0.5, 0.02, 0.5), P('#d8b86a'), [0, 0.016, z], [0, 0.785, 0]);
      put(box(0.36, 0.022, 0.36), P(shade(c, 0.7)), [0, 0.018, z], [0, 0.785, 0]);
    }
  },
  yunque(put, { light }) {
    put(rod(0.3, 0.34, 0.5, 9), P('#6a4830'), [0, 0.25, 0]);
    put(
      facet(
        loft(
          [
            [0, 0.24, 0.16],
            [0.08, 0.2, 0.13],
            [0.16, 0.13, 0.09],
            [0.24, 0.24, 0.13],
            [0.34, 0.3, 0.15],
          ],
          4,
          1,
        ),
      ),
      P('#5a5a66', 1),
      [0, 0.5, 0],
      [0, 0.785, 0],
    );
    put(box(0.52, 0.12, 0.24), P('#6c6c7a', 1), [-0.02, 0.86, 0]);
    put(
      facet(new ConeGeometry(0.1, 0.34, 8)),
      P('#6c6c7a', 1),
      [0.4, 0.87, 0],
      [0, 0, -Math.PI / 2],
    );
    // A blade still red.
    put(box(0.62, 0.02, 0.06), G('#ff7a2c', 0.9), [0, 0.935, 0.03], [0, 0.3, 0]);
    put(box(0.12, 0.1, 0.1), P(IRON, 0.9), [-0.14, 0.98, -0.08], [0, 0.6, 0]);
    put(rod(0.018, 0.018, 0.4, 6), P('#7a5030'), [0.02, 0.98, -0.2], [Math.PI / 2, 0, -0.6]);
    light([0, 1.2, 0.1], '#ff7a30', 2.4, 0.5);
  },
  fragua(put, { rng, fire, light }) {
    const stone = ['#6d6664', '#7c7371', '#5e5856'];
    for (let y = 0; y < 3; y++)
      for (let i = 0; i < 6; i++)
        put(
          box(0.4, 0.29, 1.5),
          P(rng.pick(stone)),
          [-1 + i * 0.4, 0.15 + y * 0.3, 0],
          [0, rng.range(-0.02, 0.02), 0],
        );
    put(box(2.5, 0.1, 1.6), P('#4a4444'), [0, 0.93, 0]);
    put(box(1.5, 0.1, 0.95), P('#1c1412'), [0, 0.96, 0.05]);
    for (let i = 0; i < 26; i++)
      put(
        new IcosahedronGeometry(rng.range(0.06, 0.12), 0),
        i % 3 ? G(i % 2 ? '#ff5a1c' : '#ff9a3c') : P('#2a2020'),
        [rng.range(-0.62, 0.62), 1.01, rng.range(-0.32, 0.42)],
      );
    // Hood over the coals.
    put(
      facet(
        loft(
          [
            [0, 1.25, 0.8],
            [0.7, 0.55, 0.45],
            [1.6, 0.42, 0.36],
          ],
          4,
          1,
        ),
      ),
      P('#5c5a62', 0.6),
      [0, 2.05, -0.1],
      [0, 0, 0],
    );
    for (const s of [-1, 1]) put(box(0.12, 1.15, 0.12), P(IRON, 0.7), [s * 1.1, 1.5, -0.6]);
    // Bellows.
    put(
      facet(
        loft(
          [
            [0, 0.06, 0.05],
            [0.25, 0.26, 0.12],
            [0.65, 0.3, 0.16],
            [0.78, 0.2, 0.08],
          ],
          10,
          2,
        ),
      ),
      P('#8c4a2c'),
      [1.3, 0.75, 0.2],
      [0, 0, 0.5],
    );
    fire([-0.1, 1, 0.1], 0.85);
    fire([0.35, 1, 0.02], 0.6);
    light([0, 1.7, 1], '#ff7a2c', 8, 1.6);
  },
  armero(put, { look, rng }) {
    put(box(1.9, 0.12, 0.3), P(look.wood), [0, 0.06, 0]);
    for (const x of [-0.9, 0.9]) put(box(0.1, 1.5, 0.14), P(look.wood), [x, 0.75, -0.08]);
    for (const y of [0.62, 1.3]) put(box(1.9, 0.09, 0.1), P(shade(look.wood, 1.2)), [0, y, -0.06]);
    for (let i = 0; i < 6; i++) {
      const x = -0.7 + i * 0.28;
      const k = rng.next();
      if (k < 0.45) blade(put, x, 1.34, 0.06, -1.1);
      else {
        put(rod(0.024, 0.024, 1.7, 7), P('#7a5434'), [x, 0.95, 0.05]);
        if (k < 0.75)
          put(
            facet(new ConeGeometry(0.07, 0.36, 4)),
            P(STEEL, 1),
            [x, 1.96, 0.05],
            [0, 0, 0],
            [1, 1, 0.4],
          );
        else
          put(
            facet(new CylinderGeometry(0.2, 0.2, 0.05, 12, 1, false, 0, Math.PI)),
            P(STEEL, 1),
            [x, 1.65, 0.05],
            [Math.PI / 2, 0, 0],
          );
      }
    }
  },
  maniqui(put, { look }) {
    put(rod(0.26, 0.3, 0.07, 12), P(look.wood), [0, 0.035, 0]);
    put(rod(0.04, 0.04, 1, 8), P(look.wood), [0, 0.55, 0]);
    put(
      loft(
        [
          [0, 0.2, 0.15],
          [0.18, 0.17, 0.13],
          [0.42, 0.25, 0.17],
          [0.58, 0.22, 0.13],
          [0.64, 0.08, 0.07],
        ],
        14,
        3,
      ),
      P('#8790a4', 1),
      [0, 0.92, 0],
    );
    for (const s of [-1, 1])
      put(ball(0.13), P('#8790a4', 1), [s * 0.29, 1.44, 0], [0, 0, -s * 0.4], [1.1, 0.7, 1]);
    put(box(0.05, 0.4, 0.02), P(GOLD, 1), [0, 1.2, 0.165]);
    put(rod(0.235, 0.26, 0.09, 14), P('#6a3f28'), [0, 0.93, 0], [0, 0, 0], [0.9, 1, 0.7]);
    put(ball(0.14), P('#7a8298', 1), [0, 1.72, 0], [0, 0, 0], [0.9, 1.1, 1]);
    put(box(0.17, 0.03, 0.05), P('#15131c'), [0, 1.72, 0.12]);
  },
  pila(put) {
    put(rod(0.44, 0.38, 0.62, 12), P('#6e5138'), [0, 0.31, 0]);
    for (const y of [0.12, 0.5])
      put(facet(new CylinderGeometry(0.445, 0.42, 0.06, 12, 1, true)), P(IRON, 0.8), [0, y, 0]);
    put(
      rod(0.38, 0.38, 0.02, 14),
      { color: '#3f7a94', metal: 0.8, glow: 0.12, ink: false },
      [0, 0.6, 0],
    );
    put(box(0.05, 0.9, 0.012), P(STEEL, 1), [0.14, 0.72, 0], [0, 0, -0.35]);
  },
  caldero(put, { fire, light }) {
    for (let i = 0; i < 3; i++)
      put(rod(0.035, 0.035, 0.42, 7), P(IRON, 0.7), [
        Math.cos(i * 2.1) * 0.36,
        0.2,
        Math.sin(i * 2.1) * 0.36,
      ]);
    put(
      loft(
        [
          [0, 0.2, 0.2],
          [0.12, 0.44, 0.44],
          [0.34, 0.52, 0.52],
          [0.56, 0.42, 0.42],
          [0.62, 0.48, 0.48],
        ],
        18,
        3,
      ),
      P('#34323c', 0.7),
      [0, 0.3, 0],
    );
    put(rod(0.42, 0.42, 0.02, 18), G('#6cff8e', 0.75), [0, 0.87, 0]);
    for (let i = 0; i < 6; i++)
      put(ball(0.05 + (i % 3) * 0.02), G('#b8ffc4', 0.7), [
        Math.cos(i * 2.4) * 0.26,
        0.89,
        Math.sin(i * 2.4) * 0.24,
      ]);
    put(rod(0.02, 0.02, 0.95, 6), P('#8a6040'), [0.2, 1.15, 0.05], [0, 0, -0.35]);
    for (let i = 0; i < 5; i++)
      put(
        rod(0.04, 0.05, 0.4, 6),
        P('#4a2c1c'),
        [Math.cos(i * 1.26) * 0.18, 0.05, Math.sin(i * 1.26) * 0.18],
        [0, -i * 1.26, Math.PI / 2],
      );
    fire([0, 0.04, 0.3], 0.42);
    light([0, 1.3, 0.2], '#62ff90', 4.5, 0.85);
  },
  planta(put, { rng }) {
    put(
      loft(
        [
          [0, 0.17, 0.17],
          [0.3, 0.24, 0.24],
          [0.36, 0.26, 0.26],
        ],
        12,
        1,
      ),
      P('#a8583a'),
    );
    put(rod(0.22, 0.22, 0.03, 12), P('#3a2a20'), [0, 0.33, 0]);
    for (let i = 0; i < 13; i++) {
      const [a, h, l] = [i * 2.4, rng.range(0.25, 0.8), rng.range(0.35, 0.6)];
      put(
        facet(
          loft(
            [
              [0, 0.02, 0.01],
              [l * 0.45, 0.085, 0.014],
              [l, 0.004, 0.004],
            ],
            5,
            2,
          ),
        ),
        P(rng.pick(['#4c8a48', '#3a7040', '#6aa84e'])),
        [Math.cos(a) * 0.06, 0.34 + h * 0.4, Math.sin(a) * 0.06],
        [Math.sin(a) * (1.25 - h), 0, -Math.cos(a) * (1.25 - h)],
      );
    }
  },
  altar(put, { look, light }) {
    put(box(3.4, 0.16, 1.9), P('#a8a29c'), [0, 0.08, 0.1]);
    put(box(2, 0.86, 0.8), P('#d8d2c8'), [0, 0.59, 0]);
    put(box(2.25, 0.1, 0.98), P('#ece6da'), [0, 1.06, 0]);
    put(box(0.8, 0.9, 1), P('#8c2438'), [0, 0.68, 0]);
    put(box(0.68, 0.7, 1.02), P(look.cloth), [0, 0.66, 0]);
    // The crystal of the towns, held by two wings.
    put(
      facet(
        loft(
          [
            [0, 0.01, 0.01],
            [0.35, 0.17, 0.17],
            [0.9, 0.01, 0.01],
          ],
          6,
          1,
        ),
      ),
      { color: '#8fdcff', glow: 0.75, metal: 0.6 },
      [0, 1.3, 0],
    );
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++)
        put(
          facet(
            loft(
              [
                [0, 0.05, 0.02],
                [0.35, 0.09, 0.025],
                [0.85 - i * 0.12, 0.005, 0.005],
              ],
              5,
              2,
            ),
          ),
          P(GOLD, 1),
          [s * 0.1, 1.14 + i * 0.03, -0.1],
          [0, 0, -s * (0.45 + i * 0.32)],
        );
      for (const x of [0.6, 0.78, 0.95])
        candle(put, s * x, 1.11, 0.12, 0.3 - Math.abs(x - 0.78) * 0.6);
    }
    light([0, 1.9, 0.8], '#9fd8ff', 6, 0.9);
  },
  banco(put, { look }) {
    put(box(2.6, 0.07, 0.42), P(shade(look.wood, 1.25)), [0, 0.45, 0]);
    put(box(2.6, 0.42, 0.06), P(look.wood), [0, 0.78, -0.2], [-0.12, 0, 0]);
    for (const x of [-1.24, 1.24])
      put(box(0.09, 0.9, 0.5), P(shade(look.wood, 0.8)), [x, 0.45, -0.02]);
  },
  columna(put, { look }) {
    const c = shade(look.wall, 1.12);
    put(box(0.74, 0.18, 0.74), P(c), [0, 0.09, 0]);
    put(rod(0.3, 0.34, 0.14, 16), P(c), [0, 0.25, 0]);
    put(rod(0.24, 0.27, 2.75, 12), P(c), [0, 1.7, 0]);
    put(rod(0.36, 0.25, 0.22, 12), P(c), [0, 3.15, 0]);
    put(box(0.78, 0.2, 0.78), P(c), [0, 3.38, 0]);
    put(new TorusGeometry(0.27, 0.025, 6, 16), P(GOLD, 0.9), [0, 2.95, 0], [Math.PI / 2, 0, 0]);
  },
  velas(put, { light }) {
    put(rod(0.16, 0.2, 0.05, 10), P(GOLD, 0.9), [0, 0.025, 0]);
    put(rod(0.024, 0.03, 1.3, 7), P(GOLD, 0.9), [0, 0.68, 0]);
    put(new TorusGeometry(0.22, 0.018, 5, 14), P(GOLD, 0.9), [0, 1.33, 0], [Math.PI / 2, 0, 0]);
    for (let i = 0; i < 5; i++)
      candle(put, Math.cos(i * 1.257) * 0.22, 1.33, Math.sin(i * 1.257) * 0.22, 0.2);
    light([0, 1.9, 0.3], '#ffc070', 4, 0.6);
  },
  telescopio(put) {
    for (let i = 0; i < 3; i++)
      put(
        rod(0.024, 0.03, 1.2, 6),
        P('#6a4a30'),
        [Math.cos(i * 2.1 + 0.5) * 0.25, 0.55, Math.sin(i * 2.1 + 0.5) * 0.25],
        [Math.sin(i * 2.1 + 0.5) * -0.4, 0, Math.cos(i * 2.1 + 0.5) * 0.4],
      );
    put(rod(0.09, 0.11, 0.8, 12), P(GOLD, 1), [0, 1.35, -0.16], [-0.95, 0, 0]);
    put(rod(0.14, 0.14, 0.7, 12), P('#3a5a78', 0.7), [0, 1.72, -0.68], [-0.95, 0, 0]);
    put(rod(0.16, 0.16, 0.06, 12), P(GOLD, 1), [0, 1.92, -0.97], [-0.95, 0, 0]);
    put(rod(0.05, 0.05, 0.2, 9), P('#22202a'), [0, 1.08, 0.23], [-0.95, 0, 0]);
  },
  atril(put, { look }) {
    put(rod(0.2, 0.24, 0.06, 10), P(look.wood), [0, 0.03, 0]);
    put(rod(0.045, 0.06, 1, 8), P(look.wood), [0, 0.52, 0]);
    put(box(0.6, 0.04, 0.44), P(shade(look.wood, 1.3)), [0, 1.08, 0], [0.5, 0, 0]);
    for (const s of [-1, 1])
      put(box(0.25, 0.035, 0.34), P(PAPER), [s * 0.13, 1.115, 0.01], [0.5, 0, s * 0.1]);
    put(box(0.54, 0.02, 0.38), P('#8c2f3a'), [0, 1.095, 0], [0.5, 0, 0]);
  },
  caracol(put, { look }) {
    put(rod(0.11, 0.13, HIGH + 0.6, 10), P(look.wood), [0, HIGH / 2 + 0.3, 0]);
    for (let i = 0; i < 17; i++) {
      const a = i * 0.36 + 1.4;
      const y = 0.18 + i * 0.21;
      put(
        box(1, 0.07, 0.36),
        P(shade(look.wood, i % 2 ? 1.25 : 1.4)),
        [Math.cos(a) * 0.55, y, Math.sin(a) * 0.55],
        [0, -a, 0],
      );
      put(rod(0.018, 0.018, 0.75, 5), P(IRON, 0.7), [Math.cos(a) * 1, y + 0.38, Math.sin(a) * 1]);
      put(
        rod(0.03, 0.03, 0.42, 6),
        P(look.wood),
        [Math.cos(a + 0.18) * 1, y + 0.86, Math.sin(a + 0.18) * 1],
        [0.52, -a - 0.18, 0],
      );
    }
  },
  escritorio(put, { look, rng, light }) {
    put(box(1.9, 0.08, 0.86), P(shade(look.wood, 1.4)), [0, 0.8, 0]);
    for (const s of [-1, 1]) {
      put(box(0.5, 0.76, 0.76), P(look.wood), [s * 0.66, 0.38, 0]);
      for (const y of [0.18, 0.42, 0.64]) {
        put(box(0.42, 0.19, 0.03), P(shade(look.wood, 1.2)), [s * 0.66, y, 0.39]);
        put(ball(0.02), P(GOLD, 1), [s * 0.66, y, 0.42]);
      }
    }
    for (let i = 0; i < 4; i++)
      put(
        box(0.24, 0.008, 0.32),
        P(PAPER),
        [-0.1 + i * 0.09, 0.845 + i * 0.008, rng.range(-0.1, 0.1)],
        [0, rng.range(-0.5, 0.5), 0],
      );
    for (let i = 0; i < 3; i++)
      put(
        box(0.3, 0.07, 0.22),
        P(BOOKS[(i * 3 + 1) % 7]),
        [0.66, 0.88 + i * 0.07, -0.1],
        [0, i * 0.25, 0],
      );
    put(rod(0.03, 0.045, 0.07, 8), P('#22202a'), [-0.42, 0.875, 0.12]);
    put(
      facet(
        loft(
          [
            [0, 0.006, 0.004],
            [0.12, 0.03, 0.006],
            [0.28, 0.002, 0.002],
          ],
          5,
          2,
        ),
      ),
      P('#f0f0f4'),
      [-0.42, 0.9, 0.12],
      [0.2, 0, -0.4],
    );
    candle(put, -0.74, 0.84, -0.12, 0.2);
    light([-0.7, 1.3, 0.1], '#ffb868', 3, 0.5);
  },
  sofa(put, { look }) {
    put(box(2, 0.28, 0.74), P(shade(look.wood, 0.9)), [0, 0.18, 0]);
    for (const x of [-0.45, 0.45])
      put(
        loft(
          [
            [0, 0.42, 0.33],
            [0.1, 0.45, 0.36],
            [0.2, 0.4, 0.31],
          ],
          16,
          3,
          0.75,
        ),
        P(look.cloth),
        [x, 0.3, 0.03],
      );
    put(
      loft(
        [
          [0, 0.95, 0.12],
          [0.35, 0.95, 0.13],
          [0.55, 0.8, 0.09],
        ],
        18,
        3,
        0.7,
      ),
      P(shade(look.cloth, 0.85)),
      [0, 0.42, -0.3],
      [-0.12, 0, 0],
    );
    for (const s of [-1, 1]) {
      put(box(0.16, 0.5, 0.74), P(shade(look.cloth, 0.85)), [s * 0.96, 0.4, 0]);
      put(
        rod(0.1, 0.1, 0.76, 10),
        P(shade(look.cloth, 1.15)),
        [s * 0.96, 0.66, 0],
        [Math.PI / 2, 0, 0],
      );
    }
  },
  piano(put, { look }) {
    put(box(1.8, 1.15, 0.5), P('#2a1a18', 0.4), [0, 0.62, -0.18]);
    put(box(1.86, 0.06, 0.56), P('#3a2420', 0.4), [0, 1.22, -0.18]);
    put(box(1.8, 0.1, 0.42), P('#2a1a18', 0.4), [0, 0.7, 0.24]);
    put(box(1.6, 0.03, 0.26), P('#f6f2e6'), [0, 0.765, 0.28]);
    for (let i = 0; i < 20; i++)
      if (i % 7 !== 2 && i % 7 !== 6)
        put(box(0.04, 0.03, 0.15), P('#16121a'), [-0.74 + i * 0.077, 0.79, 0.22]);
    for (const x of [-0.8, 0.8]) put(box(0.1, 0.68, 0.1), P('#2a1a18'), [x, 0.34, 0.38]);
    put(box(0.5, 0.36, 0.02), P(PAPER), [0, 1.02, 0.09], [-0.15, 0, 0]);
    put(box(0.7, 0.05, 0.34), P(look.cloth), [0, 1.27, -0.18]);
    candle(put, -0.66, 1.25, -0.15, 0.2);
  },
  globo(put, { look }) {
    legs(put, look.wood, 0.2, 0.2, 0.62, 0.05);
    put(new TorusGeometry(0.34, 0.025, 6, 20), P(GOLD, 1), [0, 0.68, 0], [Math.PI / 2, 0, 0]);
    put(new SphereGeometry(0.29, 18, 12), P('#4a86a8', 0.3), [0, 0.72, 0]);
    for (let i = 0; i < 6; i++)
      put(
        ball(0.13),
        P(i % 2 ? '#7a9a52' : '#b8a060'),
        [Math.cos(i * 1.9) * 0.19, 0.72 + Math.sin(i * 2.7) * 0.15, Math.sin(i * 1.9) * 0.19],
        [0, i, 0],
        [1, 0.8, 1],
      );
  },
  estatua(put) {
    const [m, w] = [P('#b8b4bc'), P('#d6d2d8')];
    put(box(0.78, 0.6, 0.78), m, [0, 0.3, 0]);
    put(box(0.86, 0.09, 0.86), w, [0, 0.62, 0]);
    // A hunter leaning on a sword.
    put(
      loft(
        [
          [0, 0.22, 0.17],
          [0.3, 0.15, 0.13],
          [0.62, 0.17, 0.12],
          [0.95, 0.23, 0.14],
          [1.1, 0.19, 0.11],
          [1.16, 0.06, 0.06],
        ],
        14,
        3,
      ),
      w,
      [0, 0.66, 0],
    );
    put(ball(0.12), w, [0, 1.94, 0], [0, 0, 0], [0.9, 1.15, 1]);
    for (const s of [-1, 1]) {
      put(ball(0.1), w, [s * 0.23, 1.68, 0]);
      put(rod(0.05, 0.06, 0.42, 8), w, [s * 0.18, 1.5, 0.12], [-0.75, 0, -s * 0.28]);
    }
    put(box(0.07, 0.75, 0.025), m, [0, 1, 0.27]);
    put(box(0.26, 0.05, 0.05), m, [0, 1.36, 0.27]);
  },
  muela(put, { look }) {
    put(rod(1.2, 1.25, 0.45, 20), P('#8f8880'), [0, 0.22, 0]);
    put(rod(1.02, 1.02, 0.1, 20), P('#e6d8b4'), [0, 0.46, 0]);
    put(rod(0.8, 0.8, 0.3, 18), P('#a8a198'), [0, 0.64, 0]);
    put(rod(0.18, 0.18, 0.06, 10), P('#3a332e'), [0, 0.8, 0]);
    put(rod(0.13, 0.13, HIGH, 10), P(look.wood), [0, HIGH / 2 + 0.7, 0]);
    // The wheel above, with its teeth.
    put(rod(0.95, 0.95, 0.12, 18), P(shade(look.wood, 1.3)), [0, 2.7, 0]);
    for (let i = 0; i < 16; i++)
      put(
        box(0.2, 0.18, 0.13),
        P(shade(look.wood, 0.8)),
        [Math.cos(i * 0.3927) * 1.02, 2.7, Math.sin(i * 0.3927) * 1.02],
        [0, -i * 0.3927, 0],
      );
    put(
      facet(
        loft(
          [
            [0, 0.12, 0.12],
            [0.5, 0.42, 0.42],
          ],
          4,
          1,
        ),
      ),
      P(shade(look.wood, 1.2)),
      [0.42, 1, 0.1],
    );
  },
  tablero(put, { look, rng, rank }) {
    put(box(2.3, 1.5, 0.08), P('#9a7048'), [0, 1.6, 0]);
    for (const s of [-1, 1]) {
      put(box(0.12, 2.5, 0.14), P(look.wood), [s * 1.16, 1.25, 0]);
      put(box(2.5, 0.12, 0.14), P(look.wood), [0, 1.6 + s * 0.78, 0]);
    }
    for (let i = 0; i < 9; i++) {
      const at: V3 = [
        -0.85 + (i % 4) * 0.54 + rng.range(-0.06, 0.06),
        2.02 - Math.floor(i / 4) * 0.42 + rng.range(-0.04, 0.04),
        0.05,
      ];
      put(box(0.36, rng.range(0.32, 0.42), 0.01), P(i % 4 === 2 ? '#d8c08a' : PAPER), at, [
        0,
        0,
        rng.range(-0.12, 0.12),
      ]);
      put(ball(0.022), P(i % 3 ? '#b8323a' : RANK_COLORS[rank]), [at[0], at[1] + 0.13, 0.07]);
    }
  },
  mapa(put, { look, light }) {
    put(box(3, 0.1, 1.7), P(shade(look.wood, 1.3)), [0, 0.82, 0]);
    legs(put, look.wood, 1.3, 0.68, 0.78, 0.16);
    put(box(2.5, 0.012, 1.34), P('#dcc89a'), [0, 0.88, 0]);
    for (const [x, z, r, c] of [
      [-0.6, -0.2, 0.34, '#9ab070'],
      [0.2, 0.2, 0.42, '#c0a868'],
      [0.8, -0.25, 0.28, '#a8c0cc'],
      [-0.8, 0.35, 0.2, '#7a90a8'],
    ] as const)
      put(rod(r, r, 0.012, 9), P(c), [x, 0.885, z], [0, x * 5, 0], [1.2, 1, 0.8]);
    RANK_COLORS.forEach((c, i) => {
      const [x, z] = [-0.95 + i * 0.38, Math.sin(i * 2.3) * 0.42];
      put(rod(0.008, 0.008, 0.18, 5), P(GOLD, 1), [x, 0.97, z]);
      put(
        facet(new ConeGeometry(0.045, 0.12, 4)),
        { color: c, glow: 0.4, ink: false },
        [x + 0.05, 1.03, z],
        [0, 0, -Math.PI / 2],
      );
    });
    candle(put, 1.3, 0.87, 0.6, 0.18);
    candle(put, -1.3, 0.87, -0.6, 0.14);
    light([0, 1.9, 0], '#ffc27a', 5, 0.8);
  },
  ventana(put, { look, night, light }) {
    put(box(1.36, 1.66, 0.1), P(shade(look.wood, 0.9)), [0, 1.9, 0.02]);
    put(
      box(1.12, 1.42, 0.06),
      G(night ? '#3a5690' : '#d8ecff', night ? 0.5 : 0.62),
      [0, 1.9, 0.06],
    );
    for (const x of [-0.56, 0, 0.56]) put(box(0.07, 1.5, 0.08), P(look.wood), [x, 1.9, 0.1]);
    for (const y of [1.2, 1.9, 2.6]) put(box(1.2, 0.07, 0.08), P(look.wood), [0, y, 0.1]);
    put(box(1.6, 0.09, 0.3), P(shade(look.wood, 1.2)), [0, 1.03, 0.12]);
    for (const s of [-1, 1])
      put(
        loft(
          [
            [0, 0.15, 0.05],
            [0.4, 0.09, 0.04],
            [0.5, 0.08, 0.04],
            [1.6, 0.24, 0.06],
          ],
          10,
          3,
        ),
        P(look.cloth),
        [s * 0.8, 1.1, 0.16],
      );
    put(rod(0.025, 0.025, 2.1, 7), P(GOLD, 0.8), [0, 2.76, 0.18], [0, 0, Math.PI / 2]);
    if (!night) light([0, 1.9, 1.2], '#fff0d0', 4.5, 0.55);
  },
  vidriera(put, { night, rng }) {
    put(box(1.7, 2.3, 0.1), P('#8c8680'), [0, 2.05, 0.02]);
    const hues = ['#4a9cff', '#ff5a6a', '#ffc94a', '#5ae0a0', '#a87aff'];
    for (let i = 0; i < 5; i++)
      for (let j = 0; j < 7; j++)
        put(box(0.28, 0.28, 0.04), G(rng.pick(hues), night ? 0.32 : 0.62), [
          -0.6 + i * 0.3,
          1.12 + j * 0.31,
          0.07,
        ]);
    put(
      facet(
        loft(
          [
            [0, 0.01, 0.01],
            [0.5, 0.26, 0.02],
            [1.2, 0.01, 0.01],
          ],
          4,
          1,
        ),
      ),
      G('#dff4ff', night ? 0.5 : 0.8),
      [0, 1.5, 0.1],
    );
  },
  // Four frames for weapons, each with its little lamp.
  marcos(put, { light }) {
    for (const x of FRAMES) {
      put(box(1.38, 1.18, 0.05), P('#2c2348'), [x, HANG, 0.16]);
      for (const s of [-1, 1]) {
        put(box(1.48, 0.08, 0.12), P(GOLD, 0.8), [x, HANG + s * 0.6, 0.2]);
        put(box(0.08, 1.28, 0.12), P(GOLD, 0.8), [x + s * 0.7, HANG, 0.2]);
      }
      put(box(0.36, 0.05, 0.16), P(GOLD, 0.8), [x, HANG + 0.76, 0.3]);
      put(box(0.3, 0.03, 0.1), G('#ffe6b0'), [x, HANG + 0.725, 0.3]);
    }
    for (const x of [-1.6, 1.6]) light([x, HANG + 0.5, 1], '#ffd9a0', 3.2, 0.6);
  },
  // Where the trophies stand.
  repisa(put, { look }) {
    const [w, l] = [P(look.wood), P(shade(look.wood, 1.35))];
    put(box(6.2, 0.08, 0.56), l, [0, SHELF, 0]);
    put(box(6.2, 0.06, 0.5), w, [0, 0.24, 0]);
    for (let i = 0; i < 5; i++) put(box(0.1, SHELF, 0.5), w, [-3.05 + i * 1.525, SHELF / 2, 0]);
    for (let i = 0; i < 26; i++)
      put(box(0.11, 0.26 + (i % 3) * 0.04, 0.3), P(BOOKS[(i * 5) % BOOKS.length]), [
        -2.9 + (i % 13) * 0.12 + (i > 12 ? 3.05 : 0),
        0.41 + (i % 3) * 0.02,
        0,
      ]);
  },
  cuadro(put, { rng }) {
    const [w, h] = rng.next() < 0.5 ? [1.2, 0.86] : [0.84, 1.1];
    put(box(w, h, 0.05), P(GOLD, 0.7), [0, 2.35, 0.04]);
    const sky = rng.pick(['#88a8c8', '#d8a078', '#5a5a90']);
    put(box(w - 0.16, h - 0.16, 0.02), P(sky), [0, 2.35, 0.07]);
    put(box(w - 0.16, h * 0.3, 0.02), P('#5a7a4c'), [0, 2.35 - h * 0.27, 0.075]);
    for (const x of [-0.18, 0.12])
      put(
        facet(new ConeGeometry(0.2, 0.36, 4)),
        P('#6a7088'),
        [x * w, 2.35 - h * 0.02, 0.08],
        [0, 0, 0],
        [1, 1, 0.05],
      );
    put(
      rod(0.06, 0.06, 0.012, 12),
      P('#fff0c0'),
      [w * 0.24, 2.35 + h * 0.22, 0.085],
      [Math.PI / 2, 0, 0],
    );
  },
  bandera(put, { look }) {
    put(rod(0.03, 0.03, 0.95, 7), P(GOLD, 0.9), [0, 3.1, 0.1], [0, 0, Math.PI / 2]);
    put(box(0.8, 1.5, 0.025), P(look.cloth), [0, 2.33, 0.1]);
    put(
      facet(new ConeGeometry(0.4, 0.34, 3)),
      P(look.cloth),
      [0, 1.5, 0.1],
      [Math.PI, 0, 0],
      [1.15, 1, 0.06],
    );
    for (const s of [-1, 1]) put(box(0.05, 1.5, 0.03), P(GOLD, 0.7), [s * 0.36, 2.33, 0.102]);
    blade(put, 0, 2.62, 0.13, -0.72);
    put(
      rod(0.22, 0.22, 0.015, 18),
      P(shade(look.cloth, 1.6)),
      [0, 2.4, 0.116],
      [Math.PI / 2, 0, 0],
    );
  },
  farol(put, { light }) {
    put(box(0.12, 0.3, 0.06), P(IRON, 0.8), [0, 2.4, 0.04]);
    put(rod(0.018, 0.018, 0.3, 6), P(IRON, 0.8), [0, 2.5, 0.18], [Math.PI / 2, 0, 0]);
    put(rod(0.1, 0.08, 0.24, 6), G('#ffc46a', 0.95), [0, 2.26, 0.3]);
    put(facet(new ConeGeometry(0.15, 0.12, 6)), P(IRON, 0.8), [0, 2.44, 0.3]);
    put(rod(0.11, 0.11, 0.03, 6), P(IRON, 0.8), [0, 2.13, 0.3]);
    for (let i = 0; i < 6; i++)
      put(rod(0.009, 0.009, 0.26, 4), P(IRON, 0.8), [
        Math.cos(i * 1.047) * 0.1,
        2.26,
        0.3 + Math.sin(i * 1.047) * 0.1,
      ]);
    light([0, 2.1, 0.7], '#ffb85c', 4.6, 0.7);
  },
};

interface Glow {
  at: Vector3;
  color: string;
  reach: number;
  k: number;
}
/** A room with all its furniture. People belong to the screen. */
export class InteriorWorld {
  private readonly rig: Rig;
  private readonly glows: Glow[] = [];
  private readonly alive: ShaderMaterial[] = [];
  private readonly fires: Mesh[] = [];
  private readonly map: CanvasTexture;
  readonly haze = new Color('#120c0a');
  private time = 0;

  constructor(
    private readonly stage: Stage,
    room: Interior,
    rank: Rank,
    night: boolean,
  ) {
    const look = LOOKS[room.kind];
    const { w, d } = room;
    const rng = new Rng(room.seed);
    SUN.value.set(0.35, 0.8, 0.55).normalize();
    TONE.value.set(look.tone).multiplyScalar(1.75);
    if (night) TONE.value.multiply(new Color('#a4a8cc'));
    stage.scene.background = new Color('#07060a');
    stage.scene.fog = new FogExp2('#07060a', 0.006);
    this.map = look.floor === 'losas' ? slabs(room.seed) : planks(room.seed);
    this.ground(w, d, look);

    const skin = new Skin('#ffb45c', 0.0032);
    skin.outdoors(this.haze, true);
    skin.u.uHaze.value = 0;
    const rig = (this.rig = new Rig(skin));
    rig.bone('all', null, [0, 0, 0]);
    this.shell(room, look, rng);
    for (const p of room.pieces) {
      const flat = p.k === 'alfombra' || p.k === 'paso';
      const spin = new Matrix4().compose(
        new Vector3(p.x, 0, p.z),
        new Quaternion().setFromEuler(new Euler(0, (p.t * Math.PI) / 2, 0)),
        new Vector3(1, 1, 1),
      );
      const at = (v: V3) => new Vector3(...v).applyMatrix4(spin);
      MAKE[p.k](
        (g, paint, q = [0, 0, 0], r = [0, 0, 0], s = 1) => {
          const m = new Matrix4().compose(
            new Vector3(...q),
            new Quaternion().setFromEuler(new Euler(...r)),
            typeof s === 'number' ? new Vector3(s, s, s) : new Vector3(...s),
          );
          rig.add(
            'all',
            g.applyMatrix4(m.premultiply(spin)),
            flat ? { ...paint, ink: false } : paint,
          );
        },
        {
          ...{ look, night, rank, rng: new Rng(p.seed) },
          fire: (v, size) => this.fire(at(v), size),
          light: (v, color, reach, k) => this.glows.push({ at: at(v), color, reach, k }),
        },
      );
    }
    rig.bake();
    stage.scene.add(rig.root);
    this.rays(room, night);
    this.halo();
  }
  private ground(w: number, d: number, look: Look) {
    const g = new PlaneGeometry(w + 0.4, d + 0.4);
    g.rotateX(-Math.PI / 2);
    const [p, uv] = [g.attributes['position'], g.attributes['uv']];
    const c = new Color(look.ground);
    const col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      uv.setXY(i, p.getX(i) / 2.6, p.getZ(i) / 2.6);
      col.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute('color', new BufferAttribute(col, 3));
    const m = pavedOf({ value: this.map }, this.haze, { value: 0 }, TONE);
    if (look.floor === 'losas') m.uniforms['wet'].value = 0.25;
    this.stage.scene.add(new Mesh(g, m));
  }
  /** Walls, beams and the way out. The front one is not there, or nothing would be seen. */
  private shell(room: Interior, look: Look, rng: Rng) {
    const { w, d } = room;
    const add = (g: BufferGeometry, p: Paint, at: V3, r: V3 = [0, 0, 0]) =>
      this.rig.add('all', g, p, { p: at, r });
    const [wood, dark] = [P(look.wood), P(shade(look.wood, 0.75))];
    const wall = P(look.wall);
    // Each wall: where its middle is, how long it is, and the way it runs.
    const walls: [number, number, number, boolean][] = [
      [0, -d / 2 - 0.1, w + 0.4, false],
      [-w / 2 - 0.1, 0, d, true],
      [w / 2 + 0.1, 0, d, true],
    ];
    for (const [x, z, long, side] of walls) {
      add(side ? box(0.2, HIGH, long) : box(long, HIGH, 0.2), wall, [x, HIGH / 2, z]);
      const s = side ? -Math.sign(x) : 1;
      const at = (a: number, y: number, out: number): V3 =>
        side ? [x + s * out, y, z + a] : [x + a, y, z + out];
      const bar = (l: number, h: number, t: number) => (side ? box(t, h, l) : box(l, h, t));
      add(bar(long, 0.24, 0.1), dark, at(0, 0.12, 0.12));
      add(bar(long, 0.2, 0.16), wood, at(0, HIGH - 0.1, 0.14));
      if (look.stone) {
        // Some stones stand out of the plaster of the wall.
        for (let i = 0; i < long * 5; i++)
          add(
            bar(rng.range(0.3, 0.6), rng.range(0.18, 0.26), 0.05),
            P(shade(look.wall, rng.range(0.82, 1.16))),
            at(rng.range(-long / 2 + 0.3, long / 2 - 0.3), 0.36 + rng.int(0, 11) * 0.27, 0.105),
          );
      } else {
        const n = Math.round(long / 2.3);
        for (let i = 0; i <= n; i++)
          add(
            bar(0.2, HIGH, 0.12),
            wood,
            at(-long / 2 + 0.1 + (i * (long - 0.2)) / n, HIGH / 2, 0.12),
          );
        // Boards halfway up the wall.
        add(bar(long, 0.09, 0.12), wood, at(0, 1.02, 0.12));
        for (let i = 0; i < long * 2.6; i++)
          add(
            bar(0.36, 0.78, 0.04),
            P(shade(look.wood, rng.range(1.15, 1.4))),
            at(-long / 2 + (i + 0.5) / 2.6, 0.62, 0.1),
          );
      }
    }
    // Low wall in front, open at the door.
    for (const s of [-1, 1]) {
      const l = w / 2 - 0.75;
      add(box(l, 0.34, 0.2), look.stone ? P(shade(look.wall, 0.9)) : dark, [
        s * (0.75 + l / 2),
        0.17,
        d / 2 + 0.1,
      ]);
      add(box(l, 0.07, 0.3), wood, [s * (0.75 + l / 2), 0.37, d / 2 + 0.1]);
      add(box(0.18, 1.1, 0.26), wood, [s * 0.8, 0.55, d / 2 + 0.1]);
    }
    add(box(1.5, 0.05, 1.2), P('#8d857c'), [0, -0.01, d / 2 + 0.7]);
    add(box(1.2, 0.03, 0.72), P(shade(look.cloth, 0.8)), [0, 0.012, d / 2 - 0.5]);
    add(box(1.04, 0.032, 0.56), P(shade(look.cloth, 1.15)), [0, 0.014, d / 2 - 0.5]);
    this.glows.push({ at: new Vector3(0, 1, d / 2 + 0.6), color: '#bcd8ff', reach: 3.4, k: 0.7 });
  }
  private fire(at: Vector3, size: number) {
    const m = new Mesh(new PlaneGeometry(size * 1.25, size * 1.5), blaze('#ff8a34'));
    m.position.copy(at).setY(at.y + size * 0.66);
    m.rotation.x = -0.3;
    this.fires.push(m);
    this.stage.scene.add(m);
  }
  /** Light that comes in through the windows, and the dust that floats in it. */
  private rays(room: Interior, night: boolean) {
    const beam = new ShaderMaterial({
      ...{ transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending },
      uniforms: {
        t: { value: 0 },
        c: { value: new Color(night ? '#5a7cc8' : '#ffe2b0') },
        k: { value: night ? 0.1 : 0.16 },
      },
      vertexShader: `varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `uniform float t,k; uniform vec3 c; varying vec2 u; void main(){ float s=.7+.3*sin(u.x*19.+t*.3)*sin(u.x*31.-t*.2); gl_FragColor=vec4(c,k*s*smoothstep(0.,.3,u.y)*smoothstep(0.,.12,u.x)*smoothstep(1.,.88,u.x)); }`,
    });
    for (const p of room.pieces) {
      if (p.k !== 'ventana' && p.k !== 'vidriera') continue;
      const a = (p.t * Math.PI) / 2;
      const long = 3.4;
      for (const [x, y] of [
        [0, 1.9],
        [0.18, 1.72],
        [-0.2, 2.1],
      ]) {
        const g = new PlaneGeometry(1.05, long);
        // Its top is at the window, and it falls into the room.
        g.translate(0, -long / 2, 0);
        g.rotateX(-0.92);
        const m = new Mesh(g, beam);
        m.position.set(p.x + Math.cos(a) * x, y + 0.35, p.z - Math.sin(a) * x);
        m.rotation.y = a;
        this.stage.scene.add(m);
      }
    }
    this.alive.push(beam);
    const rng = new Rng(room.seed ^ 77);
    const n = 130;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++)
      pos.set(
        [rng.range(-0.5, 0.5) * room.w, rng.range(0.3, 3), rng.range(-0.5, 0.5) * room.d],
        i * 3,
      );
    this.motes(
      pos,
      `vec3 p=position; float s=p.x*7.3+p.z*3.1; p+=vec3(sin(t*.3+s),sin(t*.23+s*1.7)*.5,cos(t*.27+s))*.4; a=.3+.7*pow(.5+.5*sin(t*.9+s),3.); float z=(fract(s)*20.+16.);`,
      '#ffdca8',
      0.5,
    );
  }
  /** Soft light around every flame. */
  private halo() {
    const warm = this.glows.filter(
      (g) => g.at.y > 1 && g.k > 0.35 && g.color.startsWith('#ff') && g.color !== '#fff0d0',
    );
    this.motes(
      new Float32Array(warm.flatMap((g) => [g.at.x, g.at.y, g.at.z])),
      `vec3 p=position; a=.8+.2*sin(t*9.+p.x*5.)*sin(t*13.+p.z); float z=460.*a;`,
      '#ff9a48',
      0.13,
    );
  }
  private motes(pos: Float32Array, move: string, color: string, k: number) {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(pos, 3));
    const m = new ShaderMaterial({
      ...{ transparent: true, depthWrite: false, blending: AdditiveBlending },
      uniforms: {
        t: { value: 0 },
        c: { value: new Color(color).multiplyScalar(k) },
        map: { value: dot() },
      },
      vertexShader: `uniform float t; varying float a; void main(){ ${move} vec4 m=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=z/-m.z*3.; }`,
      fragmentShader: `uniform vec3 c; uniform sampler2D map; varying float a; void main(){ gl_FragColor=vec4(c,texture2D(map,gl_PointCoord).a*a); }`,
    });
    const p = new Points(g, m);
    p.frustumCulled = false;
    this.stage.scene.add(p);
    this.alive.push(m);
  }
  /** Only the lamps nearest to whom one looks at can be drawn. */
  update(dt: number, at: { x: number; z: number }) {
    this.time += dt;
    this.alive.forEach((m) => (m.uniforms['t'].value = this.time));
    this.fires.forEach((f) => ((f.material as ShaderMaterial).uniforms['t'].value += dt));
    this.rig.skin.u.uTime.value = this.time;
    const weight = (g: Glow) => (g.reach * g.k) / (2.5 + Math.hypot(g.at.x - at.x, g.at.z - at.z));
    const near = [...this.glows].sort((a, b) => weight(b) - weight(a)).slice(0, LAMPS);
    // They light up and go out little by little when one walks around.
    const edge = near.length === LAMPS ? weight(near[LAMPS - 1]) : 0;
    near.forEach((g, i) => {
      const flick =
        0.93 + 0.07 * Math.sin(this.time * 11 + g.at.x * 3) * Math.sin(this.time * 7.3 + g.at.z);
      const seen = i ? Math.min(1, 0.45 + (weight(g) - edge) / Math.max(0.05, edge)) : 1;
      lamp(i, g.at, g.color, g.reach * 1.25, g.k * flick * seen);
    });
  }
  dispose() {
    this.rig.dispose();
    this.map.dispose();
    TONE.value.set(1, 1, 1);
    lampsOut();
  }
}
