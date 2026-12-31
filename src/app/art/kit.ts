import { CEL_GLSL } from './cel';
import { coats, dress, isSculpted, Mould, redress } from './sculpt';
import { DENT_GLSL, NATURE_GLSL, sow } from './nature';
import {
  BackSide,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  CanvasTexture,
  DataArrayTexture,
  DataTexture,
  DoubleSide,
  Euler,
  Group,
  Material,
  Matrix4,
  Mesh,
  Object3D,
  Quaternion,
  ShaderMaterial,
  SRGBColorSpace,
  Texture,
  Vector2,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const shade = (hex: string, k: number) => {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) =>
    Math.round(Math.min(255, v * k))
      .toString(16)
      .padStart(2, '0');
  return `#${f(n >> 16)}${f((n >> 8) & 255)}${f(n & 255)}`;
};

export type V3 = [number, number, number];
export interface Paint {
  color: string;
  /** 0..1 self illumination, picked up by bloom. */
  glow?: number;
  metal?: number;
  /** Cloth: how much the vertex waves, scaled by its distance to the top. */
  sway?: number;
  /** false for details too small for an ink outline. */
  ink?: boolean;
  /** Softer, warmer shading for skin and hair. */
  kind?: 'skin' | 'hair';
  /** Painting that covers the piece, from `Rig.cloth`. Transparent parts are cut out. */
  map?: Patch;
  /** Painted surface that repeats over the piece: a layer of `tiles()`. */
  tile?: Tile;
  /** Hair only: colour the lock fades to. */
  tip?: string;
}
export interface Tile {
  layer: number;
  /** Metres that the painting covers. */
  size: number;
  /** Runs along the longest side of the piece, like the grain of wood. */
  along?: boolean;
}
/** A place in the texture shared by all the garments of one actor. */
export interface Patch {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface Place {
  p?: V3;
  r?: V3;
  s?: number | V3;
}

/* ---------- geometry ---------- */
/** With a sculpture at hand its old pieces are not needed: nothing is worked out for them. */
let idle = false;
const NOTHING = new BufferGeometry();
NOTHING.setAttribute('position', new BufferAttribute(new Float32Array(9), 3));
NOTHING.setAttribute('normal', new BufferAttribute(new Float32Array(9), 3));
NOTHING.setAttribute('uv', new BufferAttribute(new Float32Array(6), 2));
type Ring = [y: number, rx: number, rz: number, dz?: number, dx?: number];

/** Tube through elliptical cross sections: every limb, torso, helmet and blade is one of these. */
export function loft(rings: Ring[], seg = 12, sub = 3, square = 0): BufferGeometry {
  if (idle) return NOTHING;
  const at = (i: number, k: number) => rings[Math.max(0, Math.min(rings.length - 1, i))][k] ?? 0;
  const rows: number[][] = [];
  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < (i === rings.length - 2 ? sub + 1 : sub); j++) {
      const t = j / sub;
      rows.push(
        [0, 1, 2, 3, 4].map((k) => {
          const [a, b, c, d] = [at(i - 1, k), at(i, k), at(i + 1, k), at(i + 2, k)];
          const v =
            0.5 *
            (2 * b +
              (c - a) * t +
              (2 * a - 5 * b + 4 * c - d) * t * t +
              (3 * b - a - 3 * c + d) * t ** 3);
          return k === 1 || k === 2 ? Math.max(0.0005, v) : v;
        }),
      );
    }
  }
  const pos: number[] = [];
  const idx: number[] = [];
  const sq = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), 1 - square);
  for (const [y, rx, rz, dz, dx] of rows)
    for (let s = 0; s < seg; s++) {
      const a = (s / seg) * Math.PI * 2;
      pos.push(dx + sq(Math.sin(a)) * rx, y, dz + sq(Math.cos(a)) * rz);
    }
  for (let r = 0; r < rows.length - 1; r++)
    for (let s = 0; s < seg; s++) {
      const a = r * seg + s,
        b = r * seg + ((s + 1) % seg),
        c = a + seg,
        d = b + seg;
      idx.push(a, b, d, a, d, c);
    }
  for (const [row, up] of [
    [0, false],
    [rows.length - 1, true],
  ] as const) {
    const c = pos.length / 3;
    pos.push(rows[row][4], rows[row][0], rows[row][3]);
    for (let s = 0; s < seg; s++) {
      const a = row * seg + s,
        b = row * seg + ((s + 1) % seg);
      if (up) idx.push(a, b, c);
      else idx.push(b, a, c);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(rings[0][0] > rings[rings.length - 1][0] ? idx.reverse() : idx);
  g.computeVertexNormals();
  return g;
}

/** Tapered strip along a curve: hair, horns, claws, spikes, cloth trims. */
export function lock(
  points: V3[],
  width: number,
  thick = width * 0.45,
  seg = 8,
  sides = 4,
  tip = 0.02,
  hair = false,
): BufferGeometry {
  if (idle) return NOTHING;
  const curve = new CatmullRomCurve3(points.map((p) => new Vector3(...p)));
  const pos: number[] = [];
  const idx: number[] = [];
  // Across the lock (-1..1) and along it, for the strands drawn on hair.
  const uv: number[] = [];
  const out = new Vector3(points[0][0], 0, points[0][2] + 0.0001).normalize();
  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    const c = curve.getPoint(t);
    const tan = curve.getTangent(t);
    // Carry the frame along the curve, or strands twist wherever they point outwards.
    const nor = out.addScaledVector(tan, -out.dot(tan));
    if (nor.lengthSq() < 1e-5) nor.set(tan.y, -tan.x, 0.01).addScaledVector(tan, -0.01 * tan.z);
    nor.normalize();
    const side = new Vector3().crossVectors(tan, nor).normalize();
    const w = hair
      ? Math.max(
          0.004,
          Math.pow(Math.sin(Math.PI * Math.pow(0.1 + t * 0.9, 0.72)), 0.8) * (1.06 - t * 0.2),
        )
      : Math.max(
          tip,
          Math.pow(1 - t, 0.8) * (0.75 + 0.6 * Math.sin(Math.min(1, t * 2.2) * Math.PI * 0.5)),
        );
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * Math.PI * 2;
      const p = c
        .clone()
        .addScaledVector(side, Math.cos(a) * width * w)
        .addScaledVector(nor, Math.sin(a) * thick * w);
      pos.push(p.x, p.y, p.z);
      uv.push(Math.cos(a), t);
    }
  }
  for (let i = 0; i < seg; i++)
    for (let s = 0; s < sides; s++) {
      const a = i * sides + s,
        b = i * sides + ((s + 1) % sides),
        c = a + sides,
        d = b + sides;
      idx.push(a, b, d, a, d, c);
    }
  for (let s = 1; s < sides - 1; s++) idx.push(0, s + 1, s);
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Cloth: a grid sampled from `f(u, v)`, u across and v down, with a sliver of thickness. */
export function sheet(
  f: (u: number, v: number) => V3,
  cols = 10,
  rows = 9,
  thick = 0.008,
): BufferGeometry {
  if (idle) return NOTHING;
  const pos: number[] = [];
  const idx: number[] = [];
  const n = (cols + 1) * (rows + 1);
  for (const side of [0, 1])
    for (let r = 0; r <= rows; r++)
      for (let c = 0; c <= cols; c++) {
        const [x, y, z] = f(c / cols, r / rows);
        pos.push(x, y, z + side * thick);
      }
  const at = (side: number, r: number, c: number) => side * n + r * (cols + 1) + c;
  const quad = (a: number, b: number, c: number, d: number) => idx.push(a, b, c, a, c, d);
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      quad(at(0, r, c), at(0, r, c + 1), at(0, r + 1, c + 1), at(0, r + 1, c));
      quad(at(1, r, c), at(1, r + 1, c), at(1, r + 1, c + 1), at(1, r, c + 1));
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Smooth rows between the given cross sections. */
function rowsOf(rings: Ring[], sub: number) {
  const at = (i: number, k: number) => rings[Math.max(0, Math.min(rings.length - 1, i))][k] ?? 0;
  const rows: number[][] = [];
  const n = (rings.length - 1) * sub;
  for (let j = 0; j <= n; j++) {
    const i = Math.min(rings.length - 2, Math.floor(j / sub));
    const t = j / sub - i;
    rows.push(
      [0, 1, 2, 3, 4].map((k) => {
        const [a, b, c, d] = [at(i - 1, k), at(i, k), at(i + 1, k), at(i + 2, k)];
        return (
          0.5 *
          (2 * b +
            (c - a) * t +
            (2 * a - 5 * b + 4 * c - d) * t * t +
            (3 * b - a - 3 * c + d) * t ** 3)
        );
      }),
    );
  }
  return rows;
}
/** Grid of points with uv, as one smooth surface. `closed` joins the first and last columns. */
function grid(f: (u: number, v: number) => V3, cols: number, rows: number, closed: boolean) {
  if (idle) return NOTHING;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let r = 0; r <= rows; r++)
    for (let c = 0; c <= cols; c++) {
      pos.push(...f(c / cols, r / rows));
      uv.push(c / cols, r / rows);
    }
  const w = cols + 1;
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const a = r * w + c;
      idx.push(a, a + w, a + 1, a + 1, a + w, a + w + 1);
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  if (closed) {
    const n = g.attributes['normal'];
    for (let r = 0; r <= rows; r++) {
      const [a, b] = [r * w, r * w + cols];
      const v = new Vector3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b));
      v.normalize();
      n.setXYZ(a, v.x, v.y, v.z);
      n.setXYZ(b, v.x, v.y, v.z);
    }
  }
  return g;
}
/**
 * Garment around a limb or the torso, ready to be painted: u goes round from the back
 * (0.5 is the front, 0.25 the character's right) and v from the first ring to the last.
 * Rings go from top to bottom.
 */
export function tube(
  rings: Ring[],
  seg = 24,
  sub = 5,
  shape?: (x: number, y: number, z: number) => V3,
): BufferGeometry {
  if (idle) return NOTHING;
  const rows = rowsOf(rings, sub);
  const top = rows[0][0];
  const span = rows[rows.length - 1][0] - top;
  const g = grid(
    (u, v) => {
      const [y, rx, rz, dz, dx] = rows[Math.round(v * (rows.length - 1))];
      const a = -Math.PI + u * Math.PI * 2;
      const p: V3 = [
        dx + Math.sin(a) * Math.max(0.0005, rx),
        y,
        dz + Math.cos(a) * Math.max(0.0005, rz),
      ];
      return shape ? shape(...p) : p;
    },
    seg,
    rows.length - 1,
    true,
  );
  // The painting follows the real height, however the rings are spaced.
  const uv = g.attributes['uv'];
  if (Math.abs(span) > 0.001)
    for (let r = 0; r < rows.length; r++)
      for (let c = 0; c <= seg; c++) uv.setY(r * (seg + 1) + c, (rows[r][0] - top) / span);
  return g;
}
/** Open cloth or plate, one layer thick; its cut-outs and edges are painted. */
export const panel = (f: (u: number, v: number) => V3, cols = 16, rows = 12) =>
  grid(f, cols, rows, false);

/** Moves every vertex through `f`: sculpts volumes into a plain loft. */
export function sculpt(g: BufferGeometry, f: (x: number, y: number, z: number) => V3) {
  if (idle) return g;
  const p = g.attributes['position'];
  for (let i = 0; i < p.count; i++) p.setXYZ(i, ...f(p.getX(i), p.getY(i), p.getZ(i)));
  g.computeVertexNormals();
  return g;
}
/** Bust of the female torso, shared by the suit and the breastplates over it. */
export const bust =
  (amp: number) =>
  (x: number, y: number, z: number): V3 => {
    if (z <= 0) return [x, y, z];
    const dy = (y - 0.298) / (y < 0.298 ? 0.05 : 0.085);
    const k = Math.exp(-(((Math.abs(x) - 0.066) / 0.047) ** 2) - dy * dy);
    return [x * (1 + 0.1 * k), y, z + amp * k];
  };

/** Hard edges. */
export function facet(g: BufferGeometry): BufferGeometry {
  if (idle) return g;
  const f = g.index ? g.toNonIndexed() : g;
  f.computeVertexNormals();
  return f;
}
export const spike = (len: number, w: number, bend = 0, sides = 4) =>
  facet(
    lock(
      [
        [0, 0, 0],
        [0, len * 0.5, bend * 0.35],
        [0, len, bend],
      ],
      w,
      w * 0.7,
      5,
      sides,
    ),
  );

/* ---------- material ---------- */
/** Even noise over the screen, to let things through dot by dot. */
export const GRAIN = `float grain(vec2 p) { return fract(52.9829189 * fract(dot(floor(p), vec2(.06711056, .00583715)))); }`;
const VERT = /* glsl */ `
attribute vec3 onorm;
attribute vec3 tint;
attribute vec3 fx;
attribute vec3 strand;
attribute vec2 puv;
uniform float uTime, uOutline, uWind;
varying vec3 vN, vW, vC, vP, vS;
varying vec2 vFx, vM;
#include <skinning_pars_vertex>
void main() {
  vP = position;
  vS = strand;
  vM = puv;
  float s = fx.z;
  vec3 p = position;
  p.z -= s * (.5 + .5 * sin(uTime * 2.1 + p.y * 5. + p.x * 3.)) * (.10 + uWind * .5);
  p.x += s * sin(uTime * 1.6 + p.y * 6.) * .05;
  mat4 at = modelMatrix;
  #ifdef USE_SKINNING
    at *= bindMatrixInverse * (skinWeight.x * getBoneMatrix(skinIndex.x) + skinWeight.y * getBoneMatrix(skinIndex.y)
      + skinWeight.z * getBoneMatrix(skinIndex.z) + skinWeight.w * getBoneMatrix(skinIndex.w)) * bindMatrix;
  #endif
  vec4 w = at * vec4(p, 1.);
  if (uOutline > 0.) {
    // Line of constant weight on screen; pieces without a line are thrown away.
    if (dot(onorm, onorm) < 1e-9) { gl_Position = vec4(0., 0., 2., 1.); return; }
    w.xyz += mat3(at) * onorm * uOutline * clamp(length(cameraPosition - w.xyz) * .27, .3, 2.2);
  }
  vW = w.xyz;
  vN = normalize(mat3(at) * normal);
  vC = tint;
  vFx = fx.xy;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const FRAG = /* glsl */ `
${NATURE_GLSL}
${DENT_GLSL}
uniform vec3 uKey, uRimA, uRimB, uFlashColor;
uniform vec3 uFog;
uniform float uTime, uOutline, uFlash, uDissolve, uDim, uHaze, uHole, uGhost, uTinge, uShade, uFade, uReal;
uniform sampler2DArray uTiles;
uniform vec3 uHue, uTone;
uniform sampler2D uMap;
uniform vec2 uMapSize;
varying vec3 vN, vW, vC, vP, vS;
varying vec2 vFx, vM;
${CEL_GLSL}
${GRAIN}
float h1(float x) { return fract(sin(x * 91.3458) * 47453.5453); }
float h(vec3 p) { return fract(sin(dot(floor(p * 34.), vec3(12.99, 78.23, 37.72))) * 43758.5); }
// Things are eaten in grains; a shadow, in long tongues that go up.
float melt(vec3 p) {
  if (uGhost < .5) return h(p);
  vec3 q = p * vec3(7., 3.2, 7.) + sin(p.yzx * 5.) * .7;
  float n = sin(q.x + q.y) * sin(q.z - q.y * 1.3) + sin(q.x * 2.3 - q.z * 1.7 + q.y * 2.) * .5;
  return clamp(.5 + n * .33, .02, .99);
}
void main() {
  // Comes into view little by little, dot by dot.
  if (uFade < 1. && grain(gl_FragCoord.xy) >= uFade) discard;
  // Air in the distance, only outdoors.
  float far = length(cameraPosition - vW) * uHaze;
  float haze = 1. - exp(-far * far);
  // Opens a hole in front of the hunter, who stands uHole metres away.
  if (uHole > 0.) {
    vec3 e = (viewMatrix * vec4(vW, 1.)).xyz;
    if (-e.z < uHole - .7 && (length(e.xy) < 1.5 || -e.z < 1.4) && mod(gl_FragCoord.x + gl_FragCoord.y * 2., 5.) > .9) discard;
  }
  if (uDissolve > 0.) {
    float n = melt(vW);
    if (n < uDissolve) discard;
    if (n < uDissolve + .09) { gl_FragColor = vec4(uGhost > .5 ? uHue * 1.6 : uRimA * 3., 1.); return; }
  }
  vec4 tex = texture2D(uMap, vM / uMapSize);
  vec3 base = vC;
  bool painted = vM.x > 0.;
  if (painted) { if (tex.a < .5) discard; base *= tex.rgb / max(tex.a, .5); }
  if (uOutline > 0.) {
    // Ink takes the colour of what it surrounds.
    vec3 line = vFx.y < -1.5 ? vC * .16 : vFx.y < -.5 ? vC * vec3(.2, .09, .1) : vC * mix(.1, .26, uReal);
    #ifdef CEL
    line = mix(celInk(base), base * base * .55, vFx.x);
    gl_FragColor = vec4(mix(line, uFog, haze), 1.);
    #include <colorspace_fragment>
    return;
    #endif
    gl_FragColor = vec4(mix(mix(line + vec3(.004, .003, .01), vC * 1.2, vFx.x * .6) * mix(vec3(1.), uTone, uReal), uFog, haze), 1.);
    #include <colorspace_fragment>
    return;
  }
  float relief = -1.;
  // Walls, roofs and boards: painted tiles that repeat, in metres of the piece itself.
  if (vS.z > .5 && vFx.y > -.5) {
    vec3 t = texture(uTiles, vec3(vS.xy, vS.z - 1.)).rgb;
    base *= t * t * 1.22;
    relief = dot(t, vec3(.33));
  }
  vec3 v = normalize(cameraPosition - vW);
  vec3 n = normalize(vN);
  bool inside = dot(n, v) < 0.;
  if (inside) n = -n;
  if (uReal > .5) {
    // Things of the world: no flat tones, but the grain, the dirt and the light of real matter.
    float glow = vFx.x, l = dot(base, vec3(.3, .55, .15)), away = length(cameraPosition - vW);
    base = mix(mix(vec3(l), base, .8), base, glow);
    vec2 q = abs(n.y) > .7 ? vW.xz : vec2(abs(n.x) > abs(n.z) ? vW.z : vW.x, vW.y);
    vec4 big = texture2D(nMap, q / 7.3), fine = texture2D(nMap, q / 1.3);
    float wear = big.r * .6 + fine.g * .4;
    base *= mix(1., .74 + .5 * wear, 1. - glow);
    // Rain runs down the walls, moss climbs from the ground.
    if (abs(n.y) < .7) base *= 1. - .3 * smoothstep(.5, .9, texture2D(nMap, vec2(q.x / 1.9, q.y / 23.)).g) * (1. - glow);
    base = mix(base, base * vec3(.74, .84, .6), smoothstep(.5, .78, big.g + .3 * smoothstep(1.4, 0., vP.y)) * .7 * (1. - glow));
    if (nFine > 0.) n = dent(n, vW, (relief < 0. ? fine.g * .5 + fine.b * .3 : relief + fine.g * .25), .045 * (1. - smoothstep(12., 34., away)));
    vec3 light = daylight(n, sSun, uShade > 0. ? shade(vW, uShade) : 0.) * uTone;
    // Corners by the ground hardly see the sky.
    light *= mix(.62, 1., smoothstep(-.1, 1.1, vP.y));
    vec3 o = base * (light + lamps(vW, n)) * uDim;
    float m = max(vFx.y, 0.);
    if (m > 0.) {
      vec3 r = reflect(-v, n);
      float sky = smoothstep(-.2, .7, r.y);
      o = mix(o, base * mix(vec3(.22, .2, .2), vec3(.85, .95, 1.1), sky) * uTone + base * pow(max(0., dot(r, sSun)), 24.) * 1.4 * uTone, m * .6);
    }
    o = mix(min(o, vec3(.86)), base * (1.35 + .35 * sin(uTime * 2.6)) + .04, glow);
    o = mix(o, uFlashColor, uFlash);
    gl_FragColor = vec4(airy(o, vW, uFog, uHaze), 1.);
    #include <colorspace_fragment>
    return;
  }
  #ifdef CEL
  if (uReal < .5) {
    float hot = painted ? smoothstep(.8, .88, max(tex.r, max(tex.g, tex.b)) - min(tex.r, min(tex.g, tex.b))) : max(vFx.x, 0.);
    vec3 c = celOf(base, n, v, normalize(uKey), max(vFx.y, 0.), uRimA);
    c *= mix(vec3(1.), vec3(.56, .6, .76), uShade > 0. ? shade(vW, uShade) : 0.);
    c = (c * uTone + base * lamps(vW, n) * .8) * uDim;
    // Light has two tones as well: the middle of it is nearly white.
    vec3 core = mix(base * 1.2, pow(base, vec3(.5)) * 1.05, smoothstep(.62, .68, dot(n, v)));
    c = mix(c, core * (1.05 + .15 * sin(uTime * 2.6)), hot > .7 ? 1. : hot);
    c = mix(c, uHue * (.18 + dot(c, vec3(.3, .55, .15)) * 1.5), uTinge * (1. - hot));
    c = mix(c, uFlashColor, uFlash);
    gl_FragColor = vec4(mix(c, uFog, haze), 1.);
    #include <colorspace_fragment>
    return;
  }
  #endif
  float etch = 0., scar = 0.;
  #ifdef PLATED
  if (vFx.y > .5 && vM.x <= 0.) {
    // Uneven, with a pattern bitten into it, and the marks of every fight.
    float close = 1. - smoothstep(3., 10., length(cameraPosition - vW));
    vec2 q = abs(vN.y) > .7 ? vP.xz : vec2(abs(vN.x) > abs(vN.z) ? vP.z : vP.x, vP.y);
    vec4 fine = texture2D(nMap, q * 4.3), wide = texture2D(nMap, vec2(abs(q.x), q.y) * 1.15);
    float line = abs(fract(wide.r * 7.) - .5), w = fwidth(wide.r * 7.);
    etch = (1. - smoothstep(.05, .05 + w * 1.5, line)) * smoothstep(.5, .15, w) * step(.42, wide.g) * close;
    vec2 k = vec2(q.x * .8 + q.y * .6, q.y * .8 - q.x * .6);
    scar = smoothstep(.72, .9, texture2D(nMap, k * vec2(1.9, 31.)).b) * step(.55, fine.r) * close;
    // On something white they would look like dirt.
    float pale = 1. - .9 * smoothstep(.3, .6, dot(base, vec3(.3, .55, .15)));
    etch *= pale;
    scar *= pale;
// Soft tones and not relief: light with hard edges would break into squares.
    base *= .84 + .2 * fine.r + .12 * wide.g;
  }
  #endif
  vec3 key = normalize(uKey);
  float d = dot(n, key);
  // Under a tree or a roof; the figure itself does not count, or faces would be all stains.
  float under = uShade > 0. ? shade(vW, uShade) : 0.;
  float nv = max(dot(n, v), 0.);
  float metal = max(vFx.y, 0.);
  bool hair = vFx.y < -1.5, skin = !hair && vFx.y < -.5;
  // Two flat tones with a clean edge; the dark one keeps its colour instead of going grey.
  // The edge is soft on cloth and sharper on skin, as in a painting with volume.
  float lit = skin ? smoothstep(-.06, .1, d + .04) : smoothstep(-.16, .24, d + .02);
  vec3 dark = skin ? vec3(.80, .55, .54) : hair ? vec3(.44, .41, .58) : vec3(.42, .41, .54);
  if (!hair && !skin && !painted) {
    // Weave of the cloth and scratches of the plate, only seen from up close.
    vec2 q = abs(vN.y) > .7 ? vP.xz : vec2(abs(vN.x) > abs(vN.z) ? vP.z : vP.x, vP.y);
    vec4 t = texture2D(nMap, q * 2.6);
    base *= mix(.86 + .28 * t.g, .9 + .2 * t.r + .12 * t.b, metal);
  }
  #ifdef PLATED
  // Metal is greyer than cloth.
  base = mix(vec3(dot(base, vec3(.3, .55, .15))), base, mix(mix(1., .68, metal), 1., vFx.x));
  #endif
  base *= 1. - etch * .55;
  base += scar * (base * .5 + .02);
  float hide = 0.;
  #ifdef PLATED
  if (metal < .05 && vFx.x < .05 && !painted) {
    // Leather: pores, wrinkles and paler where it has been rubbed.
    vec2 q = abs(vN.y) > .7 ? vP.xz : vec2(abs(vN.x) > abs(vN.z) ? vP.z : vP.x, vP.y);
    float close = 1. - smoothstep(3., 9., length(cameraPosition - vW));
    vec4 grit = texture2D(nMap, q * 11.), old = texture2D(nMap, q * 3.7);
    base *= mix(1., .72 + .5 * grit.g, close) * (.78 + .44 * old.r);
    base *= 1. - .45 * smoothstep(.55, .9, old.b) * close;
    base += base * .8 * smoothstep(.6, .9, old.g);
    hide = .6 + .4 * grit.g;
  }
  #endif
  vec3 c = base * mix(dark, vec3(1.), lit);
  // Coloured seam where light turns into shadow.
  float edge = smoothstep(.09, .0, abs(d + .02));
  c += base * edge * (skin ? vec3(.10, -.02, -.03) : vec3(.05, .0, .03));
  // Second, deeper tone underneath everything.
  c *= mix(.80, 1., smoothstep(-.75, -.45, d));
  if (hair) {
    float x = vS.x * 2.2 + vS.z * 40.;
    float id = floor(x), e = abs(fract(x) - .5);
    c *= mix(.72, 1.06, smoothstep(.0, .5, vS.y));
    float w = (.02 + .05 * h1(id)) * smoothstep(.25, 1., vS.y);
    c *= 1. - .4 * smoothstep(.5 - w, .5, e) * step(.001, w);
    // Finer strands of different tone, that melt together from afar.
    float y = x * 3.7 + sin(vS.y * 5. + vS.z * 9.) * .35;
    float near = (1. - smoothstep(.25, .7, fwidth(y))) * step(.001, vS.z);
    float fine = h1(floor(y) + 17.), ridge = abs(fract(y) - .5);
    c *= 1. + near * ((fine - .5) * .34 - .22 * smoothstep(.36, .5, ridge) * step(.45, fine));
    c += near * base * .3 * lit * step(.82, fine) * (1. - smoothstep(.12, .3, ridge)) * smoothstep(.1, .4, vS.y);
    // Shaved: short strokes instead of a flat cap.
    if (vS.z < .001) {
      vec2 q = vec2(atan(vP.x, vP.z + .016) * 42., vP.y * 75.);
      float m = floor(q.x);
      m = h1(m + floor(q.y + h1(m) * 9.) * 7.);
      c *= 1. + (m - .5) * .42 * (1. - smoothstep(.3, .9, max(fwidth(q.x), fwidth(q.y))));
    }
    // Halo: a soft band broken in points, following the view.
    vec3 hv = normalize(v + key);
    float band = dot(normalize(vec3(n.x * .35, n.y, n.z)), hv);
    float jag = (.5 - e) * .10 + h1(id + 3.) * .05;
    float halo = smoothstep(.80, .84, band - jag * .6) * (1. - smoothstep(.90, .93, band + jag * .5));
    c += halo * lit * step(.001, vS.z) * (base * .55 + .07);
  } else if (!skin) {
    // Polished plate: a hard window of light and a thin second one.
    vec3 r = reflect(-v, n);
    float s1 = smoothstep(.80, .83, dot(r, key));
    float s2 = smoothstep(.1, .14, r.y) * (1. - smoothstep(.24, .28, r.y));
    #ifdef PLATED
    c += metal * (s1 * (base * 1.7 + vec3(.03, .03, .045)) + s2 * lit * base * .3);
    #else
    c += metal * (s1 * (base * .95 + .09) + s2 * lit * (base * .28 + .03));
    #endif
    c += metal * (1. - lit) * smoothstep(.2, .9, -r.y) * uRimA * .10;
  }
  #ifdef PLATED
  c += hide * pow(max(dot(n, normalize(v + key)), 0.), 18.) * lit * (base * 1.5 + .03);
  if (metal > .5) {
    // Drawn steel: bright right over the horizon that it reflects, dark under it, lit from below.
    vec3 r = reflect(-v, n);
    float sky = r.y + r.x * .22;
    float band = smoothstep(.02, .07, sky) * (1. - smoothstep(.08, .6, sky));
    c += band * (base * 1.3 + vec3(.024, .025, .036)) * (.45 + .55 * lit);
    c *= mix(.5, 1., smoothstep(-.42, .0, sky));
    c += smoothstep(-.25, -.8, sky) * uRimA * .03;
  }
  #endif
  if (inside && painted) c *= .62;
  // Rim: a crisp strip of light on the sides, wider away from the key.
  float f = 1. - nv;
  float rim = smoothstep(.0, .05, f + .08 * (1. - lit) - (skin || hair ? .66 : .78));
  float side = n.x;
  vec3 rc = mix(uRimA, uRimB, smoothstep(-.3, .3, side));
  vec3 glint = hair ? base * .7 + rc * .16 : skin ? rc * .1 + base * .2 : rc * .5 + base * .35 + .04;
  #ifdef PLATED
  // Cloth in the air would shine all over.
  if (painted) glint *= .22;
  else if (metal < .1) glint *= .2;
  #endif
  c += rim * smoothstep(.1, .45, abs(side)) * glint * (hair ? .55 * smoothstep(-.2, .2, n.y) : .8);
  c *= mix(vec3(1.), vec3(.56, .6, .76), under);
  vec3 glare = lamps(vW, n);
  c = c * uTone + base * glare * .8 + rim * glare * .16;
  c *= uDim * min(1., .87 / max(.001, max(c.r, max(c.g, c.b))));
  // Pure colours in the painting are light.
  float hot = painted ? smoothstep(.8, .88, max(tex.r, max(tex.g, tex.b)) - min(tex.r, min(tex.g, tex.b))) : 0.;
  c = mix(c, base * (1.35 + .35 * sin(uTime * 2.6)) + .04, max(vFx.x, hot));
  float lum = dot(c, vec3(.3, .55, .15));
  // Same shapes in another colour, for mounts.
  c = mix(c, uHue * (.18 + lum * 1.5), uTinge * (1. - vFx.x));
  // A shadow: ink inside, cold light on the edges and in the eyes.
  if (uGhost > 0.) {
    float seam = smoothstep(.45, .95, f) + max(vFx.x, hot) * 1.5;
    float smoke = .5 + .5 * sin(vW.y * 7. - uTime * 3. + vW.x * 4.);
    c = mix(c, uHue * (.035 + lum * .30 + seam * (.65 + .35 * smoke)), uGhost);
  }
  c = mix(c, uFlashColor, uFlash);
  gl_FragColor = vec4(mix(c, uFog, haze), 1.);
  #include <colorspace_fragment>
}`;

const BLANK = new DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
BLANK.needsUpdate = true;
const PLAIN = new DataArrayTexture(new Uint8Array([255, 255, 255, 255]), 1, 1, 1);
PLAIN.needsUpdate = true;

/** Light of the hour outdoors, shared by everything that is drawn. White anywhere else. */
export const TONE = { value: new Color(1, 1, 1) };
/** How thick the air is outdoors. */
export const AIR = { value: 0.0125 };

/** One pair of materials per actor, so each can flash, dissolve and carry its own aura light. */
export class Skin {
  readonly u = {
    uTime: { value: 0 },
    uWind: { value: 0 },
    uFlash: { value: 0 },
    uDissolve: { value: 0 },
    uBlink: { value: 0 },
    uDim: { value: 1 },
    uKey: { value: new Vector3(0.5, 0.62, 0.85) },
    uRimA: { value: new Color('#7a5cff') },
    uRimB: { value: new Color('#3fa8ff') },
    uMap: { value: BLANK as Texture },
    uMapSize: { value: new Vector2(1, 1) },
    uFog: { value: new Color('#ffffff') },
    uHaze: { value: 0 },
    uHole: { value: 0 },
    uGhost: { value: 0 },
    /** From unseen (0) to solid (1). */
    uFade: { value: 1 },
    uTiles: { value: PLAIN as DataArrayTexture },
    uTinge: { value: 0 },
    /** Metres of itself that throw no shadow on it; zero indoors, where there are none. */
    uShade: { value: 0 },
    ...sow(),
    /** One for walls, stones and wood of the world; zero for those who live in it. */
    uReal: { value: 0 },
    uHue: { value: new Color('#8f6bff') },
    uFlashColor: { value: new Color('#ffffff') },
    uTone: TONE,
  };
  readonly fill = new ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    side: DoubleSide,
    uniforms: { ...this.u, uOutline: { value: 0 } },
  });
  readonly ink: ShaderMaterial;
  /** Materials and textures owned by one-off meshes such as the face. */
  readonly extra: { dispose(): void }[] = [];
  constructor(aura = '#7a5cff', outline = 0.0036) {
    this.u.uRimA.value.set(aura);
    this.ink = new ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      side: BackSide,
      // Behind its own surface, or neighbouring locks would be peppered with ink.
      polygonOffset: true,
      polygonOffsetFactor: 2,
      polygonOffsetUnits: 4,
      uniforms: { ...this.u, uOutline: { value: outline } },
    });
  }
  /** Puts it outdoors: the distance fades it into the colour of the haze. */
  outdoors(haze: Color, real = false) {
    if (real) this.u.uReal.value = 1;
    this.u.uFog.value = haze;
    // The materials keep their own list, so the new value has to go to each one.
    this.u.uHaze = this.fill.uniforms['uHaze'] = this.ink.uniforms['uHaze'] = AIR;
    for (const m of this.extra as ShaderMaterial[])
      if (m.uniforms?.['uHaze']) m.uniforms['uHaze'] = AIR;
  }
  dispose() {
    this.fill.dispose();
    this.ink.dispose();
    this.extra.forEach((x) => x.dispose());
  }
}

/* ---------- rig ---------- */
const SHEET = 1024;
/** Bones are plain groups; parts are painted into vertex attributes and merged so a full knight is a few draw calls. */
export class Rig {
  readonly root = new Group();
  readonly bones: Record<string, Group> = {};
  readonly rest: Record<string, V3> = {};
  private readonly parts = new Map<Group, BufferGeometry[]>();

  /** Paintings waiting for `bake`, packed in rows on a sheet 1024 px wide. */
  private readonly cloths: { at: Patch; draw: (g: CanvasRenderingContext2D) => void }[] = [];
  private row = { x: 0, y: 0, h: 0 };

  /** Moves the hair out of the way of what covers it. */
  tuck?: (x: number, y: number, z: number) => V3;

  /** While it is on, new rigs only take note of their pieces, to be made little by little. */
  static patient = false;
  /** What is still to be done. */
  private readonly todo?: (() => void)[] = Rig.patient ? [] : undefined;
  private readonly fresh: [Group, Mesh][] = [];

  /** The sculpture that takes the place of the pieces, until the first `bake`. */
  private cast?: Mould;
  private static next?: Mould;
  /** Builds something whose first rig wears a sculpture instead of its pieces. */
  static wearing<T>(m: Mould | undefined, build: () => T): T {
    if (!m) return build();
    Rig.next = m;
    idle = true;
    try {
      return build();
    } finally {
      Rig.next = undefined;
      idle = false;
    }
  }

  constructor(readonly skin: Skin) {
    this.cast = Rig.next;
    Rig.next = undefined;
  }

  /** Does what was left, one piece at a time. Nothing shows until the last one is in place. */
  *toil(): Generator<void> {
    while (this.todo?.length) {
      this.todo.shift()!();
      yield;
    }
    for (const [bone, m] of this.fresh.splice(0)) bone.add(m);
  }

  /** Reserves a piece of cloth of w x h px and remembers how to paint it. */
  cloth(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void) {
    if (this.cast) return { x: 0, y: 0, w, h };
    if (this.row.x + w + 8 > SHEET) this.row = { x: 0, y: this.row.y + this.row.h, h: 0 };
    const at: Patch = { x: this.row.x + 4, y: this.row.y + 4, w, h };
    this.row.x += w + 8;
    this.row.h = Math.max(this.row.h, h + 8);
    this.cloths.push({ at, draw: (g) => draw(g, w, h) });
    return at;
  }
  private paint() {
    if (!this.cloths.length) return;
    const canvas = document.createElement('canvas');
    canvas.width = SHEET;
    canvas.height = this.row.y + this.row.h;
    const g = canvas.getContext('2d')!;
    for (const { at, draw } of this.cloths) {
      g.save();
      g.translate(at.x, at.y);
      g.beginPath();
      g.rect(-3, -3, at.w + 6, at.h + 6);
      g.clip();
      g.lineCap = 'round';
      draw(g);
      g.restore();
    }
    const t = new CanvasTexture(canvas);
    t.colorSpace = SRGBColorSpace;
    t.flipY = false;
    t.anisotropy = 4;
    this.skin.u.uMap.value = t;
    this.skin.u.uMapSize.value.set(canvas.width, canvas.height);
    this.skin.extra.push(t);
    this.cloths.length = 0;
  }

  bone(name: string, parent: string | null, p: V3, r: V3 = [0, 0, 0]): Group {
    const g = new Group();
    g.position.set(...p);
    g.rotation.set(...r);
    (parent ? this.bones[parent] : this.root).add(g);
    this.rest[name] = r;
    return (this.bones[name] = g);
  }

  add(bone: string, geo: BufferGeometry, paint: Paint, at: Place = {}, mirror = false) {
    if (this.cast) return;
    const { tuck } = this;
    if (this.todo) this.todo.push(() => this.put(bone, geo, paint, at, mirror, tuck));
    else this.put(bone, geo, paint, at, mirror, tuck);
  }
  private put(
    bone: string,
    geo: BufferGeometry,
    paint: Paint,
    at: Place,
    mirror: boolean,
    tuck: Rig['tuck'],
  ) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (!g.attributes['normal']) g.computeVertexNormals();
    // Hair uses its own strand coordinates; everything else is textured by position.
    const uv = paint.kind === 'hair' ? g.attributes['uv'] : undefined;
    const m2 = g.attributes['uv'];
    const n0 = g.attributes['position'].count;
    const puv = new Float32Array(n0 * 2);
    const at2 = paint.map;
    if (at2 && m2)
      for (let i = 0; i < n0; i++)
        puv.set([at2.x + m2.getX(i) * at2.w, at2.y + m2.getY(i) * at2.h], i * 2);
    g.setAttribute('puv', new BufferAttribute(puv, 2));
    g.deleteAttribute('uv');
    const seed = Math.random();
    const strand = new Float32Array(g.attributes['position'].count * 3);
    if (uv) for (let i = 0; i < uv.count; i++) strand.set([uv.getX(i), uv.getY(i), seed], i * 3);
    const s = at.s ?? 1;
    const scale = typeof s === 'number' ? new Vector3(s, s, s) : new Vector3(...s);
    if (paint.tile) lay(g, paint.tile, scale, strand);
    g.setAttribute('strand', new BufferAttribute(strand, 3));
    const m = new Matrix4().compose(
      new Vector3(...(at.p ?? [0, 0, 0])),
      new Quaternion().setFromEuler(new Euler(...(at.r ?? [0, 0, 0]))),
      scale,
    );
    if (mirror) m.premultiply(new Matrix4().makeScale(-1, 1, 1));
    g.applyMatrix4(m);
    if (m.determinant() < 0) g = flip(g);
    if (tuck && paint.kind === 'hair') {
      const q = g.attributes['position'];
      for (let i = 0; i < q.count; i++) q.setXYZ(i, ...tuck(q.getX(i), q.getY(i), q.getZ(i)));
    }
    const n = g.attributes['position'].count;
    const c = new Color(paint.color);
    const tip = new Color(paint.tip ?? paint.color);
    const tint = new Float32Array(n * 3);
    const fx = new Float32Array(n * 3);
    const surface = paint.kind === 'skin' ? -1 : paint.kind === 'hair' ? -2 : (paint.metal ?? 0);
    g.computeBoundingBox();
    const top = g.boundingBox!.max.y;
    const h = Math.max(0.001, top - g.boundingBox!.min.y);
    const y = g.attributes['position'];
    for (let i = 0; i < n; i++) {
      const k = uv ? Math.max(0, Math.min(1, (uv.getY(i) - 0.45) * 2.4)) : 0;
      tint.set([c.r + (tip.r - c.r) * k, c.g + (tip.g - c.g) * k, c.b + (tip.b - c.b) * k], i * 3);
      const low = (top - y.getY(i)) / h;
      fx.set([paint.glow ?? 0, surface, (paint.sway ?? 0) * low * low], i * 3);
    }
    g.setAttribute('tint', new BufferAttribute(tint, 3));
    g.setAttribute('fx', new BufferAttribute(fx, 3));
    g.setAttribute(
      'onorm',
      paint.ink === false ? new BufferAttribute(new Float32Array(n * 3), 3) : smoothNormals(g),
    );
    if (paint.kind === 'hair') {
      // Lit as one volume: normals lean towards a ball around the head.
      const q = g.attributes['position'];
      const m = g.attributes['normal'];
      const v = new Vector3();
      const w = new Vector3();
      for (let i = 0; i < n; i++) {
        v.set(q.getX(i), Math.max(-0.35, (q.getY(i) - 0.12) * 0.8), q.getZ(i) + 0.016).normalize();
        w.set(m.getX(i), m.getY(i), m.getZ(i));
        if (w.dot(v) < 0) w.negate();
        v.multiplyScalar(0.7).addScaledVector(w, 0.3).normalize();
        m.setXYZ(i, v.x, v.y, v.z);
      }
      // Fine line that fades out at the tip, or every lock ends in a black dot.
      const o = g.attributes['onorm'];
      for (let i = 0; i < n; i++) {
        const t = uv ? uv.getY(i) : 0;
        const k = 0.7 * (1.02 - t * t);
        o.setXYZ(i, o.getX(i) * k, o.getY(i) * k, o.getZ(i) * k);
      }
    }
    const list = this.parts.get(this.bones[bone]) ?? [];
    list.push(g);
    this.parts.set(this.bones[bone], list);
  }
  /** Something with a material of its own that goes with a bone, and dies with the figure. */
  wrap(bone: string, g: BufferGeometry, m: ShaderMaterial) {
    if (this.cast) return m.dispose();
    const o = new Mesh(g, m);
    o.frustumCulled = false;
    o.renderOrder = 1;
    this.skin.extra.push(m);
    if (this.todo) this.todo.push(() => this.fresh.push([this.bones[bone], o]));
    else this.bones[bone].add(o);
  }
  /** Same part on both sides of a central bone. */
  pair(bone: string, geo: BufferGeometry, paint: Paint, at: Place = {}) {
    this.add(bone, geo, paint, at);
    this.add(bone, geo, paint, at, true);
  }

  /** `apart` when it is big enough for some pieces to be out of sight. */
  bake(apart = false): this {
    const { cast } = this;
    if (cast) {
      this.cast = undefined;
      idle = false;
      this.root.updateMatrixWorld(true);
      const coat = coats(this.skin.u, cast);
      this.skin.extra.push(...coat);
      for (const m of dress(cast, this.bones, coat)) {
        m.userData['names'] = cast.info.bones;
        this.root.add(m);
      }
      return this;
    }
    if (!this.todo) {
      this.paint();
      for (const bone of [...this.parts.keys()]) this.join(bone, apart);
      return this;
    }
    this.todo.push(
      () => this.paint(),
      () =>
        this.todo!.unshift(...[...this.parts.keys()].map((bone) => () => this.join(bone, apart))),
    );
    return this;
  }
  private join(bone: Group, apart: boolean) {
    const list = this.parts.get(bone)!;
    this.parts.delete(bone);
    const g = mergeGeometries(list);
    for (const mat of [this.skin.ink, this.skin.fill]) {
      const mesh = new Mesh(g, mat);
      mesh.frustumCulled = apart;
      if (this.todo) this.fresh.push([bone, mesh]);
      else bone.add(mesh);
    }
    list.forEach((x) => x.dispose());
  }
  /** Someone else's geometry. */
  private lent = false;
  /** The same figure with a pose and a look of its own, over the same geometry. */
  twin(): Rig {
    const skin = new Skin();
    const r = new Rig(skin);
    r.lent = true;
    const own = ['uTime', 'uWind', 'uFlash', 'uDissolve', 'uBlink', 'uGhost', 'uHue', 'uRimA'];
    const mine = skin.u as Record<string, { value: unknown }>;
    const inks = new Map<Material, Material>();
    const copy = this.root.clone(true);
    copy.traverse((o) => {
      const m = (o as Mesh).material as ShaderMaterial | undefined;
      if (!m?.isShaderMaterial) return;
      let n = inks.get(m);
      if (!n) {
        const { vertexShader, fragmentShader, side, polygonOffset, transparent, depthWrite } = m;
        const { premultipliedAlpha } = m;
        n = new ShaderMaterial({
          vertexShader,
          fragmentShader,
          side,
          polygonOffset,
          transparent,
          premultipliedAlpha,
          depthWrite,
          polygonOffsetFactor: m.polygonOffsetFactor,
          polygonOffsetUnits: m.polygonOffsetUnits,
          uniforms: {
            ...m.uniforms,
            ...Object.fromEntries(own.filter((k) => k in m.uniforms).map((k) => [k, mine[k]])),
          },
        });
        inks.set(m, n);
        skin.extra.push(n);
      }
      (o as Mesh).material = n;
    });
    const pair = (a: Object3D, b: Object3D) => {
      const name = Object.keys(this.bones).find((k) => this.bones[k] === a);
      if (name) r.bones[name] = b as Group;
      a.children.forEach((c, i) => pair(c, b.children[i]));
    };
    pair(this.root, copy);
    copy.traverse((o) => {
      if (isSculpted(o)) redress(o, r.bones, o.userData['names']);
    });
    Object.assign(r.rest, this.rest);
    (r as { root: Group }).root = copy;
    return r;
  }
  dispose() {
    this.root.removeFromParent();
    this.root.traverse((o) => {
      if (isSculpted(o)) o.skeleton.dispose();
      else if (!this.lent) (o as Mesh).geometry?.dispose();
    });
    this.skin.dispose();
  }
}

/** Coordinates of a tile over each face, upright and in metres, before the piece is placed. */
function lay(g: BufferGeometry, t: Tile, scale: Vector3, out: Float32Array) {
  const p = g.attributes['position'];
  const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
  const [n, u, v] = [new Vector3(), new Vector3(), new Vector3()];
  g.computeBoundingBox();
  const box = g.boundingBox!.getSize(new Vector3()).multiply(scale);
  const lying = !!t.along && Math.max(box.x, box.z) > box.y;
  // No two pieces show the same part of the painting.
  const [ox, oy] = [Math.random(), t.along ? Math.random() : 0];
  for (let i = 0; i < p.count; i += 3) {
    const all = [a, b, c].map((q, k) => q.fromBufferAttribute(p, i + k).multiply(scale));
    n.subVectors(b, a).cross(v.subVectors(c, a)).normalize();
    if (Math.abs(n.y) > 0.95) u.set(1, 0, 0);
    else u.set(n.z, 0, -n.x).normalize();
    v.crossVectors(n, u);
    // On top of a board that lies along z the grain follows it.
    const side = lying && !(Math.abs(n.y) > 0.95 && box.z > box.x);
    all.forEach((q, k) => {
      const [x, y] = [q.dot(u) / t.size, q.dot(v) / t.size];
      out.set([(side ? y : x) + ox, (side ? x : y) + oy, t.layer + 1], (i + k) * 3);
    });
  }
}

function flip(g: BufferGeometry) {
  for (const name of Object.keys(g.attributes)) {
    const a = g.attributes[name] as BufferAttribute;
    for (let i = 0; i < a.count; i += 3)
      for (let k = 0; k < a.itemSize; k++) {
        const t = a.getComponent(i + 1, k);
        a.setComponent(i + 1, k, a.getComponent(i + 2, k));
        a.setComponent(i + 2, k, t);
      }
  }
  return g;
}

/** Averaged per position, so the ink hull stays closed around hard edges. */
export function smoothNormals(g: BufferGeometry): BufferAttribute {
  const p = g.attributes['position'];
  const n = g.attributes['normal'];
  const count = p.count;
  // A table of places, in tenths of a millimetre: with text as the key it took four times as long.
  let size = 16;
  while (size < count * 2) size *= 2;
  const slots = new Int32Array(size).fill(-1);
  const at = new Int32Array(count * 3);
  const first = new Int32Array(count);
  const sum = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const x = (at[i * 3] = Math.round(p.getX(i) * 1e4));
    const y = (at[i * 3 + 1] = Math.round(p.getY(i) * 1e4));
    const z = (at[i * 3 + 2] = Math.round(p.getZ(i) * 1e4));
    let h = Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791);
    h = (h ^ (h >>> 15)) & (size - 1);
    let j = slots[h];
    while (j >= 0 && (at[j * 3] !== x || at[j * 3 + 1] !== y || at[j * 3 + 2] !== z)) {
      h = (h + 1) & (size - 1);
      j = slots[h];
    }
    if (j < 0) j = slots[h] = i;
    first[i] = j;
    sum[j * 3] += n.getX(i);
    sum[j * 3 + 1] += n.getY(i);
    sum[j * 3 + 2] += n.getZ(i);
  }
  const out = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const j = first[i] * 3;
    const l = Math.hypot(sum[j], sum[j + 1], sum[j + 2]) || 1;
    out[i * 3] = sum[j] / l;
    out[i * 3 + 1] = sum[j + 1] / l;
    out[i * 3 + 2] = sum[j + 2] / l;
  }
  return new BufferAttribute(out, 3);
}
