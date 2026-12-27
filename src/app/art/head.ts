import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Mesh,
  ShaderMaterial,
  SRGBColorSpace,
  Vector3,
} from 'three';
import { Hero, Look } from '../core/models';
import { buildHair, CUTS, FRINGE_CUTS } from './hair';
import { loft, lock, Paint, Rig, shade, V3 } from './kit';

interface EyeShape {
  name: string;
  /** Half width, top and bottom edges, height of the outer corner (px on the face canvas). */
  w: number;
  top: number;
  low: number;
  slant: number;
  /** Iris radius; how much of it the lid hides comes from `lid`. */
  iris: number;
  lid: number;
}
export const EYE_SHAPES: EyeShape[] = [
  { name: 'Afilados', w: 72, top: -30, low: 19, slant: -17, iris: 26, lid: 15 },
  { name: 'Felinos', w: 76, top: -34, low: 17, slant: -34, iris: 25, lid: 12 },
  { name: 'Grandes', w: 72, top: -52, low: 34, slant: -20, iris: 41, lid: 19 },
  { name: 'Serenos', w: 74, top: -21, low: 20, slant: -6, iris: 26, lid: 13 },
  { name: 'Redondos', w: 62, top: -48, low: 32, slant: -8, iris: 33, lid: 14 },
  { name: 'Caídos', w: 72, top: -36, low: 25, slant: 6, iris: 31, lid: 16 },
];
interface NoseShape {
  name: string;
  /** Multipliers of length, projection and width, and a hump on the bridge. */
  len: number;
  out: number;
  wide: number;
  hump: number;
}
export const NOSE_SHAPES: NoseShape[] = [
  { name: 'Recta', len: 1, out: 1, wide: 1, hump: 0 },
  { name: 'Fina', len: 1.04, out: 0.95, wide: 0.68, hump: 0 },
  { name: 'Pequeña', len: 0.78, out: 0.68, wide: 0.8, hump: -0.0015 },
  { name: 'Aguileña', len: 1.1, out: 1.2, wide: 0.95, hump: 0.005 },
  { name: 'Ancha', len: 1, out: 0.95, wide: 1.6, hump: 0 },
];
export const MOUTH_SHAPES = ['Seria', 'Sonrisa', 'Media sonrisa', 'Pequeña', 'Carnosa', 'Colmillo'];
const pick = <T>(list: T[], i = 0): T => list[i] ?? list[0];

type Ring = [number, number, number, number];
/** Long face, flat cheeks and a jaw with a real corner; girls get a finer one. */
const skull = (girl: boolean): Ring[] => {
  if (girl)
    // Heart-shaped: full cheeks, small pointed chin, no corner in the jaw.
    return [
      [-0.05, 0.009, 0.01, 0.07],
      [-0.043, 0.022, 0.024, 0.064],
      [-0.02, 0.05, 0.058, 0.04],
      [0.004, 0.071, 0.08, 0.022],
      [0.04, 0.0855, 0.095, 0.009],
      [0.08, 0.092, 0.103, 0.002],
      [0.13, 0.098, 0.111, -0.005],
      [0.19, 0.09, 0.105, -0.01],
      [0.235, 0.056, 0.068, -0.012],
      [0.256, 0.008, 0.012, -0.012],
    ];
  return [
    [-0.06, 0.017, 0.015, 0.068],
    [-0.052, 0.033, 0.031, 0.06],
    [-0.026, 0.064, 0.067, 0.034],
    [0.0, 0.077, 0.085, 0.018],
    [0.04, 0.086, 0.097, 0.008],
    [0.08, 0.094, 0.104, 0.002],
    [0.13, 0.1, 0.112, -0.005],
    [0.19, 0.091, 0.105, -0.01],
    [0.235, 0.056, 0.068, -0.012],
    [0.256, 0.008, 0.012, -0.012],
  ];
};
/** Radii of the skull at a height. */
function ringAt(rings: Ring[], y: number): Ring {
  const i = Math.max(
    0,
    Math.min(
      rings.length - 2,
      rings.findIndex((r, n) => n < rings.length - 1 && rings[n + 1][0] >= y),
    ),
  );
  const [a, b] = [rings[i], rings[i + 1]];
  const t = Math.max(0, Math.min(1, (y - a[0]) / (b[0] - a[0])));
  return a.map((v, k) => v + (b[k] - v) * t) as Ring;
}
const frontZ = (rings: Ring[], x: number, y: number) => {
  const [, rx, rz, dz] = ringAt(rings, y);
  return dz + rz * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2));
};

const bump = (v: number, at: number, w: number) => Math.exp(-(((v - at) / w) ** 2));
/** How far the features stand out from the plain skull, seen from the front. */
function relief(x: number, y: number, look: Look): number {
  const girl = look.body === 'b';
  const shape = pick(NOSE_SHAPES, look.nose);
  const ax = Math.abs(x);
  const k = girl ? 0.58 : 1;
  // Nose: rises along the bridge and ends abruptly under the tip.
  const t = (0.064 - y) / (0.05 * shape.len);
  const nose =
    t > 0 && t < 1.22
      ? t < 1
        ? 0.002 + 0.0165 * Math.pow(t, 1.35)
        : 0.0185 * (1 - (t - 1) / 0.22)
      : 0;
  return (
    (nose * shape.out + shape.hump * bump(t, 0.45, 0.25)) *
      k *
      bump(x, 0, (0.0055 + 0.004 * Math.max(0, Math.min(1, t))) * shape.wide) +
    0.0035 * k * bump(y, 0.088, 0.012) * bump(ax, 0.034, 0.034) -
    0.0055 * bump(y, 0.062, 0.015) * bump(ax, 0.04, 0.02) +
    0.003 * bump(y, 0.03, 0.014) * bump(ax, 0.056, 0.016) +
    0.0036 * bump(y, -0.017, 0.0042) * bump(x, 0, 0.012) +
    0.0036 * bump(y, -0.0265, 0.0042) * bump(x, 0, 0.011) -
    0.003 * bump(y, -0.036, 0.005) * bump(x, 0, 0.016) +
    0.006 * k * bump(y, -0.05, 0.011) * bump(x, 0, 0.014)
  );
}
/** Point of the head at a height and an angle; 0 looks forward. */
function headAt(rings: Ring[], a: number, y: number, look: Look): V3 {
  const [, rx, rz, dz] = ringAt(rings, y);
  const x = Math.sin(a) * rx;
  const c = Math.cos(a);
  // The back of the skull is rounder and longer than the face.
  const back = c < 0 ? 1 + 0.1 * bump(y, 0.14, 0.07) : 1;
  return [x, y, dz + c * rz * back + (c > 0 ? relief(x, y, look) * Math.min(1, c * 2) : 0)];
}
function headGeo(rings: Ring[], look: Look): BufferGeometry {
  const cols = 64;
  const rows = 60;
  const pos: number[] = [];
  const idx: number[] = [];
  const y0 = rings[0][0];
  const y1 = rings[rings.length - 1][0];
  for (let r = 0; r <= rows; r++)
    for (let c = 0; c <= cols; c++)
      pos.push(
        ...headAt(rings, (c / cols) * Math.PI * 2 - Math.PI, y0 + ((y1 - y0) * r) / rows, look),
      );
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const a = r * (cols + 1) + c;
      const b = a + cols + 1;
      idx.push(a, a + 1, b + 1, a, b + 1, b);
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // Anime light ignores small features: lean the normals towards a plain ball.
  const p = g.attributes['position'];
  const n = g.attributes['normal'];
  const v = new Vector3();
  for (let i = 0; i < p.count; i++) {
    v.set(p.getX(i) / 0.1, (p.getY(i) - 0.09) / 0.22, p.getZ(i) / 0.11).normalize();
    v.multiplyScalar(0.72).add(new Vector3(n.getX(i), n.getY(i), n.getZ(i)).multiplyScalar(0.28));
    v.normalize();
    n.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}

/* ---------- face: painted like a cel, open and closed eyes side by side ---------- */
const W = 512;
const H = 640;
const UNIT = W / 0.176;
const PX = (x: number) => (x + 0.088) * UNIT;
const PY = (y: number) => (0.16 - y) * UNIT;

function paintFace(look: Look): CanvasTexture {
  const canvas = document.createElement('canvas');
  const Q = 1.6;
  canvas.width = W * 2 * Q;
  canvas.height = H * Q;
  const g = canvas.getContext('2d')!;
  g.scale(Q, Q);
  for (const closed of [false, true]) {
    g.save();
    g.translate(closed ? W : 0, 0);
    g.beginPath();
    g.rect(0, 0, W, H);
    g.clip();
    drawFace(g, look, closed);
    g.restore();
  }
  const t = new CanvasTexture(canvas);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

type Pt = [number, number];
/** Straight-edged shape: the shadows are cut hard, like ink on a page. */
function cut(g: CanvasRenderingContext2D, color: string, pts: Pt[]) {
  g.fillStyle = color;
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(PX(x), PY(y)) : g.moveTo(PX(x), PY(y))));
  g.fill();
}

function drawFace(g: CanvasRenderingContext2D, look: Look, closed: boolean) {
  const girl = look.body === 'b';
  const line = shade(look.skin, 0.3);
  const dark = withAlpha(coldShade(look.skin), 0.72);
  const iris = look.eyes ?? look.aura;
  const ink = '#0d0a14';
  const brow = luminance(look.hairColor) > 0.6 ? shade(look.hairColor, 0.5) : '#15101c';

  // Jagged shadow of the fringe; none where the forehead is bare.
  const cutOf = CUTS[look.hair] ?? CUTS[0];
  const bare = cutOf.flow === 'back';
  const split = (FRINGE_CUTS[look.fringe ?? cutOf.fringe] ?? FRINGE_CUTS[0]).split;
  const teeth: Pt[] = [
    [-0.09, 0.165],
    [-0.09, 0.088],
  ];
  for (let i = 0; i <= 12; i++) {
    const x = -0.084 + i * 0.014;
    const open = split === undefined ? 0 : Math.max(0, 1 - Math.abs(x - split * 0.09) / 0.034);
    teeth.push([x, (i % 2 ? 0.112 + (i % 3) * 0.004 : 0.086 + (i % 4) * 0.004) + open * 0.08]);
  }
  teeth.push([0.09, 0.088], [0.09, 0.165]);
  if (!bare) cut(g, dark, teeth);
  // Hollow under the cheekbone and along the jaw, on the side away from the light.
  if (girl)
    cut(g, withAlpha(coldShade(look.skin), 0.42), [
      [-0.09, 0.03],
      [-0.074, 0.016],
      [-0.05, -0.022],
      [-0.03, -0.05],
      [-0.09, -0.062],
    ]);
  else
    cut(g, dark, [
      [-0.09, 0.05],
      [-0.071, 0.034],
      [-0.05, 0.004],
      [-0.034, -0.03],
      [-0.02, -0.062],
      [-0.09, -0.062],
    ]);

  if (girl)
    for (const k of [-1, 1]) {
      const x = PX(k * 0.05),
        y = PY(0.017);
      const b = g.createRadialGradient(x, y, 2, x, y, 40);
      b.addColorStop(0, 'rgba(236,84,104,.34)');
      b.addColorStop(1, 'rgba(232,80,96,0)');
      g.fillStyle = b;
      g.fillRect(x - 45, y - 40, 90, 80);
    }

  for (const k of [-1, 1]) {
    // Eye socket: a wedge of shadow between brow and nose.
    if (!girl)
      cut(g, dark, [
        [k * 0.012, 0.082],
        [k * 0.03, 0.079],
        [k * 0.02, 0.066],
        [k * 0.011, 0.05],
      ]);
    g.save();
    g.translate(PX(k * (girl ? 0.0425 : 0.043)), PY(girl ? 0.056 : 0.062));
    g.scale(k, 1);
    eye(g, girl, pick(EYE_SHAPES, look.eyeShape), iris, ink, line, closed);
    // Low, straight and pointed brows.
    g.fillStyle = brow;
    g.beginPath();
    if (girl) {
      // Thin and arched.
      g.moveTo(-58, -76);
      g.quadraticCurveTo(12, -112, 84, -88);
      g.quadraticCurveTo(12, -102, -58, -68);
    } else {
      g.moveTo(-82, -26);
      g.lineTo(-74, -48);
      g.quadraticCurveTo(0, -72, 62, -82);
      g.lineTo(100, -68);
      g.quadraticCurveTo(10, -60, -82, -26);
    }
    g.fill();
    g.restore();
  }

  drawNose(g, pick(NOSE_SHAPES, look.nose), girl, dark, line);
  drawMouth(g, look.mouth ?? 0, girl, look.skin, dark, line);
}

/** One plane of shadow and two strokes, following the sculpted shape. */
function drawNose(
  g: CanvasRenderingContext2D,
  n: NoseShape,
  girl: boolean,
  dark: string,
  line: string,
) {
  const Y = (y: number) => 0.064 - (0.064 - y) * n.len;
  const w = n.wide * (girl ? 0.72 : 1);
  if (!girl)
    cut(g, dark, [
      [-0.0035 * w, 0.052],
      [-0.0015 * w - n.hump * 0.4, Y(0.036)],
      [0.001, Y(0.013)],
      [-0.009 * w, Y(0.0095)],
      [-0.0105 * w, Y(0.014)],
      [-0.006 * w - n.hump * 0.5, Y(0.028)],
    ]);
  g.strokeStyle = line;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const stroke = (width: number, pts: Pt[]) => {
    g.lineWidth = width;
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(PX(x), PY(y)) : g.moveTo(PX(x), PY(y))));
    g.stroke();
  };
  stroke(3, [
    [-0.0095 * w, Y(0.011)],
    [-0.003 * w, Y(0.0082)],
    [0.0015, Y(0.0095)],
  ]);
  stroke(2.5, [
    [0.007 * w, Y(0.0125)],
    [0.0085 * w, Y(0.0155)],
  ]);
}

function drawMouth(
  g: CanvasRenderingContext2D,
  kind: number,
  girl: boolean,
  skin: string,
  dark: string,
  line: string,
) {
  const my = PY(-0.02);
  const [serious, smile, smirk, small, full, fang] = [0, 1, 2, 3, 4, 5].map((i) => i === kind);
  let m = (girl ? 0.0125 : 0.0185) * (small ? 0.6 : smile ? 1.12 : full ? 1.05 : 1);
  if (fang) m *= 1.05;
  // How much each corner rises, in px.
  const l = smile ? 9 : smirk ? -2 : fang ? 3 : -2;
  const r = smile ? 10 : smirk ? 14 : fang ? 9 : girl || small || full ? 2 : 4;
  const dip = smile ? 5 : smirk ? 3 : 0;
  if (girl || full) {
    const k = full ? 1.8 : girl ? 1.25 : 1;
    g.fillStyle = girl ? withAlpha('#c8405a', 0.85) : withAlpha(shade(skin, 0.6), 0.7);
    g.beginPath();
    g.moveTo(PX(-m), my - l);
    g.quadraticCurveTo(PX(-m * 0.5), my - 5 * k, PX(-0.003), my - 7 * k + dip);
    g.lineTo(PX(0), my - 5 * k + dip);
    g.lineTo(PX(0.003), my - 7 * k + dip);
    g.quadraticCurveTo(PX(m * 0.5), my - 5 * k, PX(m), my - r);
    g.quadraticCurveTo(PX(0), my + 14 * k + dip, PX(-m), my - l);
    g.fill();
    if (full) {
      g.fillStyle = 'rgba(255,255,255,.28)';
      g.beginPath();
      g.ellipse(PX(0.003), my + 9, 9, 2.6, 0, 0, 7);
      g.fill();
    }
  }
  g.lineWidth = girl ? 3 : 4;
  g.strokeStyle = girl ? '#4a1420' : line;
  g.beginPath();
  g.moveTo(PX(-m), my - l);
  g.bezierCurveTo(PX(-m * 0.45), my + dip, PX(m * 0.35), my + dip, PX(m), my - r);
  g.stroke();
  if (smile || smirk) {
    // Little crease that closes the smile.
    g.lineWidth = 2.5;
    for (const side of smile ? [-1, 1] : [1]) {
      g.beginPath();
      g.moveTo(PX(side * m) + side * 1, my - (side > 0 ? r : l) - 5);
      g.quadraticCurveTo(
        PX(side * m) + side * 6,
        my - (side > 0 ? r : l),
        PX(side * m) + side * 1,
        my - (side > 0 ? r : l) + 5,
      );
      g.stroke();
    }
  }
  if (fang) {
    g.fillStyle = '#f4f4fa';
    g.beginPath();
    g.moveTo(PX(m * 0.3), my - 1);
    g.lineTo(PX(m * 0.62), my - 4);
    g.lineTo(PX(m * 0.47), my + 10);
    g.closePath();
    g.fill();
    g.lineWidth = 1.6;
    g.stroke();
  }
  const u = (small ? 0.6 : 1) * (girl ? 0.65 : 1);
  const y = full ? -0.0305 : -0.0275;
  if (serious || !smile)
    cut(g, dark, [
      [-0.0095 * u, y],
      [0.009 * u, y],
      [0.003 * u, y - 0.0045],
      [-0.004 * u, y - 0.0045],
    ]);
}

/** Narrow and slanted. Drawn for the character's left eye: +x points to the ear. */
function eye(
  g: CanvasRenderingContext2D,
  girl: boolean,
  shape: EyeShape,
  iris: string,
  ink: string,
  line: string,
  closed: boolean,
) {
  // Girls get a little more height and longer lashes on every shape.
  const k = girl ? 1.55 : 1;
  const w = shape.w * (girl ? 1.04 : 1);
  const slant = shape.slant - (girl ? 5 : 0);
  const top = shape.top * k;
  const low = shape.low * (girl ? 1.35 : 1);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  if (closed) {
    g.strokeStyle = ink;
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(-w, 14);
    g.quadraticCurveTo(0, 24, w + 12, slant + 14);
    g.stroke();
    return;
  }
  g.save();
  g.beginPath();
  g.moveTo(-w, 17);
  g.lineTo(-w + 34, top + 14);
  g.quadraticCurveTo(-4, top - 3, 34, top + 1);
  g.lineTo(w + 6, slant);
  g.quadraticCurveTo(w - 16, low - 7, 22, low);
  g.quadraticCurveTo(-28, low + 2, -w, 17);
  g.fillStyle = '#dfe0ea';
  g.fill();
  g.clip();
  // A small iris cut by the lid gives the cold stare. It is lit from inside.
  const cy = (top + low) / 2 - 2;
  const r = shape.iris * (girl ? 1.38 : 1);
  const grad = g.createRadialGradient(0, cy + 6, 2, 0, cy, r);
  grad.addColorStop(0, mixWhite(iris, 0.75));
  grad.addColorStop(0.45, mixWhite(iris, 0.12));
  grad.addColorStop(0.82, shade(iris, 0.8));
  grad.addColorStop(1, shade(iris, 0.2));
  g.fillStyle = grad;
  g.beginPath();
  g.ellipse(0, cy, r * 0.94, r * 1.08, 0, 0, 7);
  g.fill();
  g.fillStyle = '#08060d';
  g.beginPath();
  g.ellipse(0, cy, r * 0.24, r * 0.42, 0, 0, 7);
  g.fill();
  // Hard lid shadow.
  g.fillStyle = 'rgba(16,10,34,.6)';
  g.fillRect(-90, top - 6, 190, shape.lid * k);
  g.fillStyle = '#f4f4ff';
  g.beginPath();
  g.ellipse(-r * 0.4, cy - r * 0.32, r * 0.2, r * 0.17, 0, 0, 7);
  g.fill();
  g.restore();

  // Thick upper line ending in a blade.
  g.fillStyle = ink;
  g.beginPath();
  g.moveTo(-w - 10, 25);
  g.lineTo(-w + 30, top + 6);
  g.quadraticCurveTo(-4, top - 14, 36, top - 11);
  g.lineTo(w + 8, slant - 11);
  g.lineTo(w + (girl ? 34 : 24), slant - (girl ? 22 : 12));
  g.lineTo(w + 10, slant + 6);
  g.lineTo(34, top + 3);
  g.quadraticCurveTo(-4, top, -w + 36, top + 17);
  g.fill();
  if (girl) {
    g.beginPath();
    g.moveTo(w - 16, slant - 14);
    g.lineTo(w + 16, slant - 40);
    g.lineTo(w + 6, slant - 8);
    g.fill();
  }
  // Lower lid, only from the middle outwards.
  g.strokeStyle = girl ? ink : line;
  g.lineWidth = 3.5;
  g.beginPath();
  g.moveTo(w + 6, slant + 2);
  g.quadraticCurveTo(w - 14, low - 5, 14, low + 2);
  g.stroke();
  g.strokeStyle = withAlpha(line, 0.8);
  g.lineWidth = 2.5;
  g.beginPath();
  g.moveTo(-28, top - 8);
  g.lineTo(40, top - 21);
  g.lineTo(w, slant - 24);
  g.stroke();
}

/** Skin in shadow: darker and pulled towards blue. */
const coldShade = (skin: string) => {
  const [r, g, b] = rgb(skin);
  return (
    '#' +
    [r * 0.52, g * 0.45, b * 0.62].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')
  );
};
const rgb = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
};
const luminance = (hex: string) =>
  rgb(hex).reduce((a, v, i) => a + (v / 255) * [0.3, 0.59, 0.11][i], 0);
const withAlpha = (hex: string, a: number) => `rgba(${rgb(hex).join()},${a})`;
const mixWhite = (hex: string, k: number) =>
  '#' +
  rgb(hex)
    .map((v) =>
      Math.round(v + (255 - v) * k)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('');

/** A patch hugging the front of the skull, with the drawing projected flat onto it. */
function faceMesh(rig: Rig, look: Look, rings: Ring[]): Mesh {
  const cols = 56,
    rows = 60;
  const pos: number[] = [],
    uv: number[] = [],
    nor: number[] = [],
    idx: number[] = [];
  for (let r = 0; r <= rows; r++) {
    const y = -0.056 + (r / rows) * 0.21;
    for (let c = 0; c <= cols; c++) {
      const a = ((c / cols) * 2 - 1) * 1.25;
      const [x, , z] = headAt(rings, a, y, look);
      pos.push(x + Math.sin(a) * 0.0014, y, z + Math.cos(a) * 0.0018);
      nor.push(Math.sin(a), 0, Math.cos(a));
      uv.push((x + 0.088) / 0.176, 1 - (0.16 - y) / 0.22);
    }
  }
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const a = r * (cols + 1) + c,
        b = a + cols + 1;
      idx.push(a, a + 1, b + 1, a, b + 1, b);
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(idx);
  const u = rig.skin.u;
  const map = paintFace(look);
  const mat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { ...u, map: { value: map } },
    vertexShader: `varying vec2 vUv; varying vec3 vN; void main(){ vUv=uv; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform sampler2D map; uniform vec3 uKey,uFlashColor; uniform float uBlink,uFlash,uDissolve,uDim; varying vec2 vUv; varying vec3 vN;
      void main(){ if(uDissolve>.12||vUv.x<0.||vUv.x>1.||vUv.y<0.||vUv.y>1.) discard;
        vec4 t=texture2D(map,vec2(vUv.x*.496+.002+uBlink*.5,vUv.y)); if(t.a<.01) discard;
        // Saturated ink is the iris: push it over the bloom threshold.
        float sat=max(t.r,max(t.g,t.b))-min(t.r,min(t.g,t.b)); t.rgb*=1.+1.5*smoothstep(.42,.7,sat);
        float l=smoothstep(-.15,.15,dot(vN,normalize(uKey)));
        gl_FragColor=vec4(mix(t.rgb*mix(vec3(.78,.7,.82),vec3(1.),l)*uDim,uFlashColor,uFlash),t.a);
        #include <colorspace_fragment>
      }`,
  });
  const m = new Mesh(g, mat);
  m.renderOrder = 2;
  rig.skin.extra.push(mat, map);
  return m;
}

export function buildHead(rig: Rig, hero: Hero, helmet: boolean) {
  const look = hero.look;
  const girl = look.body === 'b';
  const rings = skull(girl);
  rig.add('head', headGeo(rings, look), { color: look.skin, kind: 'skin' });
  // Ear: a rolled rim around a darker shell, with a lobe.
  const ear = { p: [0.093, 0.045, -0.006] as V3, r: [-0.16, 0.42, -0.1] as V3 };
  const skin: Paint = { color: look.skin, kind: 'skin' };
  rig.pair(
    'head',
    loft(
      [
        [-0.024, 0.004, 0.008],
        [0.0, 0.007, 0.016],
        [0.028, 0.008, 0.022],
        [0.044, 0.004, 0.012],
      ],
      10,
      3,
    ),
    { color: shade(look.skin, 0.72), kind: 'skin', ink: false },
    ear,
  );
  rig.pair(
    'head',
    lock(
      [
        [0.002, -0.022, 0.004],
        [0.007, -0.02, -0.008],
        [0.013, 0.012, -0.023],
        [0.015, 0.04, -0.017],
        [0.012, 0.05, 0.003],
        [0.006, 0.036, 0.017],
        [0.003, 0.016, 0.014],
      ],
      0.0062,
      0.0055,
      18,
      6,
      0.55,
    ),
    skin,
    ear,
  );
  rig.bones['head'].add(faceMesh(rig, look, rings));
  buildHair(rig, hero, helmet, (x, y) => frontZ(rings, x, y));
}
