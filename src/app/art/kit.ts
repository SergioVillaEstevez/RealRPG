import {
  BackSide,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  DoubleSide,
  Euler,
  Group,
  Matrix4,
  Mesh,
  Quaternion,
  ShaderMaterial,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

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
}
export interface Place {
  p?: V3;
  r?: V3;
  s?: number | V3;
}

/* ---------- geometry ---------- */
type Ring = [y: number, rx: number, rz: number, dz?: number, dx?: number];

/** Tube through elliptical cross sections: every limb, torso, helmet and blade is one of these. */
export function loft(rings: Ring[], seg = 12, sub = 3, square = 0): BufferGeometry {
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
): BufferGeometry {
  const curve = new CatmullRomCurve3(points.map((p) => new Vector3(...p)));
  const pos: number[] = [];
  const idx: number[] = [];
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
    const w = Math.max(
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

/** Hard edges. */
export function facet(g: BufferGeometry): BufferGeometry {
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
const VERT = /* glsl */ `
attribute vec3 onorm;
attribute vec3 tint;
attribute vec3 fx;
uniform float uTime, uOutline, uWind;
varying vec3 vN, vW, vC;
varying vec2 vFx;
void main() {
  vec3 p = position + onorm * uOutline;
  float s = fx.z;
  p.z -= s * (.5 + .5 * sin(uTime * 2.1 + p.y * 5. + p.x * 3.)) * (.10 + uWind * .5);
  p.x += s * sin(uTime * 1.6 + p.y * 6.) * .05;
  vec4 w = modelMatrix * vec4(p, 1.);
  vW = w.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  vC = tint;
  vFx = fx.xy;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const FRAG = /* glsl */ `
uniform vec3 uKey, uRimA, uRimB, uShade, uInk, uFlashColor;
uniform float uTime, uOutline, uFlash, uDissolve, uDim;
varying vec3 vN, vW, vC;
varying vec2 vFx;
float h(vec3 p) { return fract(sin(dot(floor(p * 34.), vec3(12.99, 78.23, 37.72))) * 43758.5); }
void main() {
  if (uDissolve > 0.) {
    float n = h(vW);
    if (n < uDissolve) discard;
    if (n < uDissolve + .09) { gl_FragColor = vec4(uRimA * 3., 1.); return; }
  }
  if (uOutline > 0.) {
    gl_FragColor = vec4(mix(uInk, vC * 1.4, vFx.x * .6), 1.);
    #include <colorspace_fragment>
    return;
  }
  vec3 v = normalize(cameraPosition - vW);
  vec3 n = normalize(vN);
  if (dot(n, v) < 0. && !gl_FrontFacing) n = -n;
  float d = dot(n, normalize(uKey));
  float lit = smoothstep(-.08, .1, d) * .55 + smoothstep(.45, .62, d) * .3;
  vec3 c = vC * mix(uShade, vec3(1.08), lit);
  vec3 r = reflect(-v, n);
  float sky = smoothstep(-.1, .9, r.y) * .5 + smoothstep(.05, .1, abs(fract(r.y * 1.4 + r.x * .5) - .5) - .38) * .0;
  float spec = smoothstep(.72, .8, dot(r, normalize(uKey)));
  c += vFx.y * (sky * .35 * (vC + .12) + spec * (vC * .9 + .38));
  float f = pow(1. - max(dot(n, v), 0.), 2.4);
  c += f * smoothstep(-.1, .7, dot(n, normalize(vec3(-1., .35, -.55)))) * uRimA * 1.5;
  c += f * smoothstep(-.1, .7, dot(n, normalize(vec3(1., .2, -.55)))) * uRimB * 1.25;
  c = min(c, vec3(.86)) * uDim;
  c = mix(c, vC * (1.35 + .35 * sin(uTime * 2.6)) + .04, vFx.x);
  c = mix(c, uFlashColor, uFlash);
  gl_FragColor = vec4(c, 1.);
  #include <colorspace_fragment>
}`;

/** One pair of materials per actor, so each can flash, dissolve and carry its own aura light. */
export class Skin {
  readonly u = {
    uTime: { value: 0 },
    uWind: { value: 0 },
    uFlash: { value: 0 },
    uDissolve: { value: 0 },
    uDim: { value: 1 },
    uKey: { value: new Vector3(0.35, 0.75, 0.85) },
    uRimA: { value: new Color('#7a5cff') },
    uRimB: { value: new Color('#3fa8ff') },
    uShade: { value: new Color('#3a3566') },
    uInk: { value: new Color('#05040c') },
    uFlashColor: { value: new Color('#ffffff') },
  };
  readonly fill = new ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    side: DoubleSide,
    uniforms: { ...this.u, uOutline: { value: 0 } },
  });
  readonly ink: ShaderMaterial;
  constructor(aura = '#7a5cff', outline = 0.0055) {
    this.u.uRimA.value.set(aura);
    this.ink = new ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      side: BackSide,
      uniforms: { ...this.u, uOutline: { value: outline } },
    });
  }
  dispose() {
    this.fill.dispose();
    this.ink.dispose();
  }
}

/* ---------- rig ---------- */
/** Bones are plain groups; parts are painted into vertex attributes and merged so a full knight is a few draw calls. */
export class Rig {
  readonly root = new Group();
  readonly bones: Record<string, Group> = {};
  readonly rest: Record<string, V3> = {};
  private readonly parts = new Map<Group, BufferGeometry[]>();

  constructor(readonly skin: Skin) {}

  bone(name: string, parent: string | null, p: V3, r: V3 = [0, 0, 0]): Group {
    const g = new Group();
    g.position.set(...p);
    g.rotation.set(...r);
    (parent ? this.bones[parent] : this.root).add(g);
    this.rest[name] = r;
    return (this.bones[name] = g);
  }

  add(bone: string, geo: BufferGeometry, paint: Paint, at: Place = {}, mirror = false) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (!g.attributes['normal']) g.computeVertexNormals();
    g.deleteAttribute('uv');
    const s = at.s ?? 1;
    const scale = typeof s === 'number' ? new Vector3(s, s, s) : new Vector3(...s);
    const m = new Matrix4().compose(
      new Vector3(...(at.p ?? [0, 0, 0])),
      new Quaternion().setFromEuler(new Euler(...(at.r ?? [0, 0, 0]))),
      scale,
    );
    if (mirror) m.premultiply(new Matrix4().makeScale(-1, 1, 1));
    g.applyMatrix4(m);
    if (m.determinant() < 0) g = flip(g);
    const n = g.attributes['position'].count;
    const c = new Color(paint.color);
    const tint = new Float32Array(n * 3);
    const fx = new Float32Array(n * 3);
    g.computeBoundingBox();
    const top = g.boundingBox!.max.y;
    const h = Math.max(0.001, top - g.boundingBox!.min.y);
    const y = g.attributes['position'];
    for (let i = 0; i < n; i++) {
      tint.set([c.r, c.g, c.b], i * 3);
      const k = (top - y.getY(i)) / h;
      fx.set([paint.glow ?? 0, paint.metal ?? 0, (paint.sway ?? 0) * k * k], i * 3);
    }
    g.setAttribute('tint', new BufferAttribute(tint, 3));
    g.setAttribute('fx', new BufferAttribute(fx, 3));
    g.setAttribute(
      'onorm',
      paint.ink === false ? new BufferAttribute(new Float32Array(n * 3), 3) : smoothNormals(g),
    );
    const list = this.parts.get(this.bones[bone]) ?? [];
    list.push(g);
    this.parts.set(this.bones[bone], list);
  }
  /** Same part on both sides of a central bone. */
  pair(bone: string, geo: BufferGeometry, paint: Paint, at: Place = {}) {
    this.add(bone, geo, paint, at);
    this.add(bone, geo, paint, at, true);
  }

  bake(): this {
    for (const [bone, list] of this.parts) {
      const g = mergeGeometries(list);
      for (const mat of [this.skin.ink, this.skin.fill]) {
        const mesh = new Mesh(g, mat);
        mesh.frustumCulled = false;
        bone.add(mesh);
      }
      list.forEach((x) => x.dispose());
    }
    this.parts.clear();
    return this;
  }
  dispose() {
    this.root.removeFromParent();
    this.root.traverse((o) => (o as Mesh).geometry?.dispose());
    this.skin.dispose();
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
function smoothNormals(g: BufferGeometry): BufferAttribute {
  const p = g.attributes['position'];
  const n = g.attributes['normal'];
  const sum = new Map<string, Vector3>();
  const keys: string[] = [];
  for (let i = 0; i < p.count; i++) {
    const k = `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`;
    keys.push(k);
    const v = sum.get(k) ?? new Vector3();
    v.add(new Vector3(n.getX(i), n.getY(i), n.getZ(i)));
    sum.set(k, v);
  }
  const out = new Float32Array(p.count * 3);
  keys.forEach((k, i) => {
    const v = sum.get(k)!;
    const l = v.length() || 1;
    out.set([v.x / l, v.y / l, v.z / l], i * 3);
  });
  return new BufferAttribute(out, 3);
}
