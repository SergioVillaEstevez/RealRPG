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
  /** Hair only: colour the lock fades to. */
  tip?: string;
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
  hair = false,
): BufferGeometry {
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

/** Moves every vertex through `f`: sculpts volumes into a plain loft. */
export function sculpt(g: BufferGeometry, f: (x: number, y: number, z: number) => V3) {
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
attribute vec3 strand;
uniform float uTime, uOutline, uWind;
varying vec3 vN, vW, vC, vP, vS;
varying vec2 vFx;
void main() {
  vP = position;
  vS = strand;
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
varying vec3 vN, vW, vC, vP, vS;
varying vec2 vFx;
float h1(float x) { return fract(sin(x * 91.3458) * 47453.5453); }
float h3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(
    mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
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
  vec3 dark = vFx.y < -1.5 ? vec3(.5, .46, .66) : vFx.y < -.5 ? vec3(.6, .5, .66) : uShade;
  if (vFx.y < -.5) lit = smoothstep(-.03, .03, d) * .85 + smoothstep(.45, .5, d) * .15;
  float metal = max(vFx.y, 0.);
  vec3 c = vC * mix(dark, vec3(vFx.y < -.5 && vFx.y > -1.5 ? .98 : 1.08), lit);
  float lum = dot(vC, vec3(.3, .59, .11));
  if (vFx.y < -1.5) {
    // Flat locks: a few inked strands that open towards the tip, and short painted glints.
    float x = vS.x * 2.6 + vS.z * 40.;
    float id = floor(x), e = abs(fract(x) - .5);
    float rnd = h1(id);
    float len = smoothstep(.62 - rnd * .5, .1, vS.y) + smoothstep(.45 + rnd * .4, 1., vS.y);
    float inkw = (.02 + .07 * rnd) * clamp(len, 0., 1.);
    c *= 1. - .5 * smoothstep(.5 - inkw, .5, e) * step(.001, inkw);
    c *= .97 + .06 * h1(id + 7.);
    c *= mix(.84, 1.04, smoothstep(0., .4, vS.y));
    float jag = (h1(id + 3.) - .5) * .014 + (.5 - e) * .016 + (vS.z - .5) * .022;
    float ring = 1. - smoothstep(.005, .0085, abs(vP.y + jag - .186 + abs(vP.x) * .3));
    // Broken into patches, and never on the bare cap under the locks.
    ring *= smoothstep(.56, .6, noise(vec3(vP.x * 22., vS.z * 9., vP.z * 22.))) * step(.001, vS.z);
    float low = 1. - smoothstep(.004, .006, abs(vP.y + jag * 1.6 + .13));
    c += (ring * (.25 + .5 * lit) + low * .25 * lit * step(.001, vS.z)) * mix(vec3(.2, .22, .34), vC * .55 + .22, smoothstep(.0, .25, lum));
  } else if (vFx.y < -.5) {
    // Warm line where light turns into shadow, and a light grain.
    c = mix(c, vC * vec3(.98, .6, .56), .55 * smoothstep(.075, .0, abs(d - .02)));
    c *= .975 + .05 * noise(vP * 260.);
  } else {
    // Worn metal: brushed grain, stains and nicks. Cloth and leather: weave.
    float stain = noise(vP * 21.) * .65 + noise(vP * 58.) * .35;
    float grain = noise(vP * vec3(210., 14., 210.));
    c *= mix(.86 + .28 * noise(vP * vec3(230., 230., 230.)), .74 + .34 * stain + .18 * grain, step(.3, vFx.y));
    float nick = smoothstep(.84, .9, noise(vP * vec3(150., 22., 150.) + 9.)) * step(.3, vFx.y);
    c += nick * lit * (vC * .28 + .04);
  }
  vec3 r = reflect(-v, n);
  float sky = smoothstep(-.1, .9, r.y) * .5 + smoothstep(.05, .1, abs(fract(r.y * 1.4 + r.x * .5) - .5) - .38) * .0;
  float spec = smoothstep(.72, .8, dot(r, normalize(uKey)));
  c += metal * (sky * .35 * (vC + .12) + spec * (vC * .9 + .38));
  float f = pow(1. - max(dot(n, v), 0.), 2.4) * (vFx.y < -.5 ? .55 : 1.);
  c += f * smoothstep(-.1, .7, dot(n, normalize(vec3(-1., .35, -.55)))) * uRimA * 1.5;
  c += f * smoothstep(-.1, .7, dot(n, normalize(vec3(1., .2, -.55)))) * uRimB * 1.25;
  c = min(c, vec3(vFx.y < -1.5 ? .8 : vFx.y < -.5 ? .87 : .86)) * uDim;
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
    uBlink: { value: 0 },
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
  /** Materials and textures owned by one-off meshes such as the face. */
  readonly extra: { dispose(): void }[] = [];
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
    this.extra.forEach((x) => x.dispose());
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
    // Hair uses its own strand coordinates; everything else is textured by position.
    const uv = paint.kind === 'hair' ? g.attributes['uv'] : undefined;
    g.deleteAttribute('uv');
    const seed = Math.random();
    const strand = new Float32Array(g.attributes['position'].count * 3);
    if (uv) for (let i = 0; i < uv.count; i++) strand.set([uv.getX(i), uv.getY(i), seed], i * 3);
    g.setAttribute('strand', new BufferAttribute(strand, 3));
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
      // Fine line that fades out at the tip, or every lock ends in a black dot.
      const o = g.attributes['onorm'];
      for (let i = 0; i < n; i++) {
        const t = uv ? uv.getY(i) : 0;
        const k = 0.7 * (1 - t * t);
        o.setXYZ(i, o.getX(i) * k, o.getY(i) * k, o.getZ(i) * k);
      }
    }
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
