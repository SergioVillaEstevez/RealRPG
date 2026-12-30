import {
  BackSide,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Euler,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  OctahedronGeometry,
  Quaternion,
  ShaderMaterial,
  TorusGeometry,
  Vector2,
  Vector3,
  Vector4,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Prop, Source } from '../core/realm';
import { hash, Rng } from '../core/rng';
import { AIR, facet, GRAIN, loft, smoothNormals, spike, TONE, V3 } from './kit';
import { LANDS } from './lands';
import { DENT_GLSL, NATURE_GLSL, sow } from './nature';
import { casts } from './shade';
import { Stage } from './stage';

/* ---------- pieces ---------- */
interface Part {
  g: BufferGeometry;
  c: string;
  p?: V3;
  r?: V3;
  s?: number | V3;
  /** Gives light instead of receiving it. */
  glow?: boolean | number;
  /** Rock, though it starts from a ball. */
  hard?: boolean;
  /** Trunks and branches, with streaks along them. */
  bark?: boolean;
  /** Leaves with their own colours and normals. They have no outline. */
  leaf?: boolean;
  /** How much the wind moves it. */
  sway?: number;
  /** Without outline. */
  bare?: boolean;
}
/** Width of the ink around them, in metres. */
const LINE = 0.011;
/** Pieces joined in one. Leaves are shaded as round masses; the rest, face by face. */
function carve(parts: Part[]): { fill: BufferGeometry; ink: BufferGeometry } {
  const all = parts.map(({ g, c, p = [0, 0, 0], r = [0, 0, 0], s = 1, ...o }) => {
    let q = g.index ? g.toNonIndexed() : g.clone();
    q.deleteAttribute('uv');
    q.applyMatrix4(
      new Matrix4().compose(
        new Vector3(...p),
        new Quaternion().setFromEuler(new Euler(...r)),
        typeof s === 'number' ? new Vector3(s, s, s) : new Vector3(...s),
      ),
    );
    const soft = o.leaf || (!o.hard && g instanceof IcosahedronGeometry && g.parameters.detail > 0);
    if (!soft && !o.bark) q = facet(q);
    const n = q.attributes['position'].count;
    const base = new Color(c);
    const tint = new Float32Array(n * 3);
    const kind = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      tint.set([base.r, base.g, base.b], i * 3);
      kind.set(
        [Number(o.glow ?? 0), o.leaf ? 1 : soft ? 0.8 : o.bark ? 0.3 : 0, o.sway ?? (soft ? 1 : 0)],
        i * 3,
      );
    }
    if (!o.leaf) q.setAttribute('tint', new BufferAttribute(tint, 3));
    q.setAttribute('kind', new BufferAttribute(kind, 3));
    return { q, lined: !o.leaf && !o.bare };
  });
  const fill = mergeGeometries(all.map((x) => x.q));
  const lined = all.filter((x) => x.lined).map((x) => x.q);
  const ink = lined.length ? mergeGeometries(lined) : fill.clone();
  const hull = smoothNormals(ink);
  const pos = ink.attributes['position'];
  for (let i = 0; i < pos.count; i++)
    pos.setXYZ(
      i,
      pos.getX(i) + hull.getX(i) * LINE,
      pos.getY(i) + hull.getY(i) * LINE,
      pos.getZ(i) + hull.getZ(i) * LINE,
    );
  return { fill, ink };
}
/** Time and strength of the wind, shared by all that grows. */
export const WIND = { value: new Vector3(0, 1, 0) };
/** Flat tones with a leafy edge between light and shadow, and air in the distance. */
function brush(line: boolean, haze: Color, band: Vector4, me: Vector2): ShaderMaterial {
  return new ShaderMaterial({
    side: line ? BackSide : DoubleSide,
    uniforms: {
      ...sow(),
      fog: { value: haze },
      k: AIR,
      tone: TONE,
      hero: { value: 0 },
      wind: WIND,
      band: { value: band },
      me: { value: me },
    },
    vertexShader: `attribute vec3 tint, kind; uniform vec3 wind; uniform vec4 band; uniform vec2 me; varying vec2 gone; varying vec3 c,n,w,v; varying vec2 q; varying float up;
void main(){
  mat4 m=modelMatrix*instanceMatrix;
  // Shows from the first distance to the second, and leaves from the third to the fourth.
  float far=distance(m[3].xz,me);
  gone=vec2(1.-smoothstep(band.x,band.y,far),1.-smoothstep(band.z,band.w,far));
  if(gone.x>=1.||gone.y<=0.){ gl_Position=vec4(0.,0.,2.,1.); return; }
  vec4 p=m*vec4(position,1.);
  up=position.y;
  // Crowns rock as a whole and each leaf shivers on its own.
  float g=kind.z*wind.y;
  p.x+=g*(sin(wind.x*1.3+m[3].x*.3+m[3].z*.2)*.035*position.y+sin(wind.x*3.7+p.x*2.3+p.y*3.1)*.03);
  p.z+=g*(cos(wind.x*1.1+m[3].z*.3)*.02*position.y+sin(wind.x*4.3+p.z*2.7)*.025);
  w=p.xyz; c=tint; q=kind.xy; n=normalize(mat3(m)*normal);
  p=viewMatrix*p; v=p.xyz; gl_Position=projectionMatrix*p;
}`,
    fragmentShader: `uniform vec3 fog,tone; uniform float k,hero; varying vec3 c,n,w,v; varying vec2 q,gone; varying float up;
${NATURE_GLSL}
${DENT_GLSL}
${GRAIN}
void main(){
  float d=-v.z;
  if(gone.x>0.||gone.y<1.){ float g=grain(gl_FragCoord.xy); if(g<gone.x||g>=gone.y) discard; }
  // Leaves on top of the camera are out of the way.
  if(hero>0.&&q.y>.5&&d<min(hero-.6,3.4)) discard;
  // Opens a hole when something stands between the camera and the hunter.
  if(hero>0.&&d<hero-.7&&(length(v.xy)<1.5||d<2.2)&&mod(gl_FragCoord.x+gl_FragCoord.y*2.,5.)>.9) discard;
  vec3 o=c;
  ${
    line
      ? 'o=c*vec3(.2,.19,.2)*tone;'
      : `bool leaf=q.y>.5, bark=q.y>.2&&!leaf;
  vec3 m=gl_FrontFacing||leaf?normalize(n):-normalize(n);
  // Less paint and more plant: colours lose a little of their purity.
  o=mix(vec3(dot(o,vec3(.3,.55,.15))),o,leaf?.86:.72);
  vec2 g=abs(m.y)>.7?w.xz:vec2(abs(m.x)>abs(m.z)?w.z:w.x,w.y);
  vec4 big=texture2D(nMap,g/3.1);
  float sh=shade(w+m*.08,leaf?.5:.12);
  if(q.y<.9&&leaf&&k>0.){
    // Round masses from afar: their edge is broken as leaves would break it.
    vec4 t=texture2D(nMap,g*.55); float edge=1.-abs(dot(normalize(n),normalize(cameraPosition-w)));
    if(t.g+t.a*.5>2.02-edge*1.25) discard;
    o*=.62+.75*t.g; m=normalize(m+vec3(t.g-.5,t.a-.5,t.r-.5)*1.1);
  }
  if(leaf){
    vec3 e=normalize(w-cameraPosition);
    vec4 t=texture2D(nMap,w.xz*.21+w.y*.13);
    o*=.7+.62*t.g; o*=mix(vec3(.9,.98,.86),vec3(1.1,1.03,.88),t.r);
    // The sun goes through the leaves on the far side.
    float thru=pow(max(0.,dot(e,sSun)),3.)*(1.-sh*.8);
    m=normalize(m+vec3(t.g-.5,0.,t.r-.5)*.9);
    vec3 light=daylight(m,sSun,sh*.85)*mix(.72,1.,smoothstep(-.7,.4,m.y));
    o=o*(light*tone+lamps(w,m))+c*vec3(1.05,1.,.5)*thru*.55*tone;
  } else {
    float rough;
    if(bark){
      // Deep streaks along the trunk, and moss on one side.
      vec4 t=texture2D(nMap,vec2(g.x*1.5,g.y*.24)), f=texture2D(nMap,g*1.3);
      rough=t.g*.7+f.g*.3; o*=.42+1.05*rough;
      o=mix(o,vec3(.10,.15,.05),smoothstep(.55,.85,big.r+.25*smoothstep(.9,0.,up))*.55);
    } else {
      // Rock in layers, with cracks and lichen.
      vec4 f=texture2D(nMap,g*.9), s=texture2D(nMap,vec2(g.x*.12,g.y*.85));
      float crack=smoothstep(.72,.95,big.b)*.5;
      rough=s.r*.45+f.g*.4+big.r*.15-crack*.5; o*=.5+.95*(s.r*.4+f.g*.35+big.r*.25)-crack*.55;
      o=mix(o,o*vec3(.86,.96,.68),smoothstep(.6,.8,big.g)*.7);
    }
    if(nFine>0.) m=dent(m,w,rough,.075*(1.-smoothstep(10.,30.,d)));
    vec3 light=daylight(m,sSun,sh);
    // Darker where it meets the ground.
    light*=mix(.5,1.,smoothstep(0.,.55,up));
    o*=light*tone+lamps(w,m);
  }
  o=min(o,vec3(.86));
  o=mix(o,c*1.15,q.x);`
  }
  gl_FragColor=vec4(airy(o,w,fog,k),1.);
}`,
  });
}
export const ball = (d = 1) => new IcosahedronGeometry(1, d);
const stem = (h: number, a: number, b: number) =>
  loft(
    [
      [0, a * 1.35, a * 1.35],
      [h * 0.3, a, a],
      [h, b, b],
    ],
    7,
    1,
  );
/** Stone worn unevenly: a ball pushed in and out, with flat cuts. */
function rock(seed: number, d = 2): BufferGeometry {
  const rng = new Rng(seed);
  const cuts = Array.from({ length: 9 }, () => ({
    n: new Vector3(rng.range(-1, 1), rng.range(-0.5, 1), rng.range(-1, 1)).normalize(),
    k: rng.range(0.68, 0.92),
  }));
  const g = ball(d);
  const p = g.attributes['position'];
  const v = new Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    for (const c of cuts) {
      const over = v.dot(c.n) - c.k;
      if (over > 0) v.addScaledVector(c.n, -over);
    }
    p.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}
const boulder = (c: string, cap?: string, seed = 1): Part[] => [
  { g: rock(seed), c, hard: true, p: [0, 0.4, 0], s: [1.12, 0.92, 0.95], r: [0.1, seed, 0] },
  { g: rock(seed + 4, 1), c, hard: true, p: [0.82, 0.16, 0.42], s: [0.46, 0.4, 0.42] },
  { g: rock(seed + 9, 1), c, hard: true, p: [-0.7, 0.1, 0.62], s: [0.3, 0.24, 0.32] },
  ...(cap
    ? [
        {
          g: rock(seed + 2),
          c: cap,
          p: [-0.12, 0.84, 0] as V3,
          s: [0.92, 0.42, 0.76] as V3,
          r: [0.1, seed, 0.06] as V3,
          hard: true,
        },
        {
          g: rock(seed + 3, 1),
          c: cap,
          p: [0.8, 0.4, 0.42] as V3,
          s: [0.36, 0.17, 0.33] as V3,
          hard: true,
        },
      ]
    : []),
];
/** Tapered piece of wood between two points. */
function limb(a: V3, b: V3, ra: number, rb: number, c: string, sides = 6): Part {
  const [p, q] = [new Vector3(...a), new Vector3(...b)];
  const d = q.clone().sub(p);
  const g = new CylinderGeometry(rb, ra, d.length(), sides, 1, true);
  g.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), d.normalize()));
  g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  return { g, c, bark: true };
}
/** A trunk that bends through the points, over roots that grip the ground. */
function trunk(line: V3[], ra: number, rb: number, c: string, roots = 5): Part[] {
  const out: Part[] = [];
  const at = (k: number) => ra + (rb - ra) * k;
  for (let i = 1; i < line.length; i++) {
    const [u, v] = [(i - 1) / (line.length - 1), i / (line.length - 1)];
    out.push(limb(line[i - 1], line[i], at(u), at(v) * 0.98, c, 8));
    if (i < line.length - 1)
      out.push({ g: ball(0), c, p: line[i], s: at(v) * 1.0, bark: true, bare: true });
  }
  for (let i = 0; i < roots; i++) {
    const a = (i / roots) * 6.28 + 0.4;
    const far = ra * (2.3 + (i % 2) * 0.8);
    out.push(
      limb(
        [Math.cos(a) * ra * 0.5, ra * 1.7, Math.sin(a) * ra * 0.5],
        [Math.cos(a) * far, -0.06, Math.sin(a) * far],
        ra * 0.42,
        ra * 0.12,
        c,
        5,
      ),
    );
  }
  return out;
}
/** How many there are: with fewer of them, each one is larger and the crown is as full. */
let lush = 1;
/** Loose leaves over a round mass, each with its shade: light on top, deep below. */
function leaves(
  at: V3,
  r: V3,
  n: number,
  size: number,
  deep: string,
  light: string,
  rng: Rng,
  hang = 0,
): Part {
  n = Math.round(n * lush);
  size /= Math.sqrt(lush);
  const pos: number[] = [];
  const nor: number[] = [];
  const tint: number[] = [];
  const [a, b, c] = [new Color(deep), new Color(light), new Color()];
  const [o, t, s, m] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  for (let i = 0; i < n; i++) {
    // Even spread over the ball.
    const y = 1 - (2 * (i + 0.5)) / n;
    const w = i * 2.39996 + rng.range(-0.2, 0.2);
    const q = Math.sqrt(1 - y * y);
    o.set(Math.cos(w) * q, y, Math.sin(w) * q);
    m.set(rng.range(-1, 1), rng.range(-1.3, 0.5) - hang * 2, rng.range(-1, 1));
    t.copy(m)
      .addScaledVector(o, 0.42 - m.dot(o))
      .normalize();
    s.crossVectors(o, t).normalize();
    const l = size * rng.range(0.75, 1.3);
    const k = rng.range(0.93, 1.05);
    const p = new Vector3(at[0] + o.x * r[0] * k, at[1] + o.y * r[1] * k, at[2] + o.z * r[2] * k);
    const e = (u: number, v: number) => [
      p.x + t.x * u * l + s.x * v * l,
      p.y + t.y * u * l + s.y * v * l,
      p.z + t.z * u * l + s.z * v * l,
    ];
    const [top, left, end, right] = [e(-0.5, 0), e(0, -0.3), e(0.62, 0), e(0, 0.3)];
    pos.push(...top, ...left, ...end, ...top, ...end, ...right);
    const lit = Math.max(0, Math.min(1, 0.42 + y * 0.5 + rng.range(-0.22, 0.22)));
    c.copy(a).lerp(b, lit);
    for (let j = 0; j < 6; j++) {
      nor.push(o.x, o.y, o.z);
      tint.push(c.r, c.g, c.b);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
  g.setAttribute('tint', new BufferAttribute(new Float32Array(tint), 3));
  return { g, c: deep, leaf: true };
}
type Mass = [x: number, y: number, z: number, rx: number, ry?: number, rz?: number];
/** Crown made of round masses; from close by, they are covered in leaves. */
function crown(masses: Mass[], deep: string, light: string, fine: boolean, seed: number, k = 1) {
  const rng = new Rng(seed);
  const mid = '#' + new Color(deep).lerp(new Color(light), 0.4).getHexString();
  return masses.flatMap(([x, y, z, rx, ry = rx * 0.82, rz = rx], i): Part[] => {
    const r: V3 = [rx, ry, rz];
    if (!fine) return [{ g: ball(), c: i % 3 === 2 ? light : mid, p: [x, y, z], s: r }];
    return [
      { g: ball(), c: deep, p: [x, y, z], s: [rx * 0.93, ry * 0.93, rz * 0.93], bare: true },
      leaves([x, y, z], r, Math.round(400 * rx * k + 80), 0.215, deep, light, rng),
    ];
  });
}
const shards = (n: number, h: number, c: string, glow: string): Part[] =>
  Array.from({ length: n }, (_, i) => {
    const a = i * 2.4;
    const k = i ? 0.55 + (i % 3) * 0.14 : 1;
    return {
      g: spike(h * k, h * 0.13),
      c: i % 3 === 1 ? glow : c,
      glow: i % 3 === 1 ? 0.5 : 0,
      p: [i ? Math.cos(a) * h * 0.16 : 0, 0, i ? Math.sin(a) * h * 0.16 : 0],
      r: i ? [Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45] : [0, 0, 0],
    };
  });
const tuft = (c: string, n: number, h: number, flower?: string): Part[] =>
  Array.from({ length: n }, (_, i): Part[] => {
    const a = i * 2.2;
    const at: V3 = [Math.cos(a) * 0.12, 0, Math.sin(a) * 0.12];
    const lean: V3 = [Math.sin(a) * 0.4, a, -Math.cos(a) * 0.4];
    const top: V3 = [Math.cos(a) * (0.12 + h * 0.38), h * 0.95, Math.sin(a) * (0.12 + h * 0.38)];
    return [
      { g: new ConeGeometry(0.05, h, 3).translate(0, h / 2, 0), c, p: at, r: lean },
      ...(flower && i % 2 ? [{ g: ball(0), c: flower, p: top, s: 0.085 }] : []),
    ];
  }).flat();

/** What can be gathered, whatever the land, and what is left of a tree and a rock. */
const FINDS: Record<string, () => Part[]> = {
  tocon: () => [
    { g: stem(0.34, 0.24, 0.23), c: '#7a4f38' },
    {
      g: facet(new CylinderGeometry(0.22, 0.22, 0.03, 9)),
      c: '#e8bd84',
      p: [0, 0.35, 0],
    },
    { g: facet(new CylinderGeometry(0.11, 0.11, 0.02, 8)), c: '#c98f58', p: [0, 0.37, 0] },
  ],
  cascote: () =>
    [0, 1, 2, 3, 4].map((i): Part => ({
      g: ball(0),
      c: i % 2 ? '#8d93a8' : '#a9aebd',
      p: [Math.cos(i * 1.3) * 0.45, 0.06, Math.sin(i * 1.3) * 0.4],
      s: [0.2, 0.13, 0.17],
      r: [i, i, 0],
    })),
  escudo: () => [
    ...[0, 1, 2, 3, 4, 5].map((i): Part => ({
      g: ball(),
      c: i % 2 ? '#2f9fd0' : '#46c4ee',
      p: [Math.cos(i * 1.05) * 0.26, 0.3 + (i % 2) * 0.12, Math.sin(i * 1.05) * 0.26],
      s: [0.17, 0.3, 0.05],
      r: [0.5, 1.57 - i * 1.05, 0],
    })),
    { g: spike(0.75, 0.05), c: '#2f8a6a' },
    { g: new OctahedronGeometry(0.11), c: '#d9f6ff', glow: true, p: [0, 0.82, 0], s: [1, 1.4, 1] },
  ],
  diamante: () => [
    ...boulder('#8f98b8'),
    ...[0, 1, 2, 3, 4, 5].map((i): Part => ({
      g: new OctahedronGeometry(0.2 + (i % 3) * 0.07),
      c: i % 2 ? '#ffffff' : '#bfeeff',
      glow: true,
      p: [Math.cos(i * 1.05) * 0.68, 0.45 + (i % 3) * 0.28, Math.sin(i * 1.05) * 0.62],
      r: [0.4, i, 0.3],
      s: [0.8, 1.25, 0.8],
    })),
    {
      g: new OctahedronGeometry(0.34),
      c: '#ffffff',
      glow: true,
      p: [0, 1.22, 0],
      s: [0.8, 1.3, 0.8],
    },
  ],
  planta: () => [
    ...tuft('#3f9a52', 6, 0.55),
    ...[0, 1, 2].map((i): Part => ({
      g: ball(0),
      c: '#c9ff8a',
      glow: true,
      p: [Math.cos(i * 2.1) * 0.24, 0.62 + i * 0.08, Math.sin(i * 2.1) * 0.24],
      s: 0.1,
    })),
  ],
  flor: () => [
    ...tuft('#4a7fb0', 5, 0.5),
    ...[0, 1, 2, 3, 4].map((i): Part => ({
      g: ball(0),
      c: '#d9b8ff',
      glow: true,
      p: [Math.cos(i * 1.257) * 0.2, 0.78, Math.sin(i * 1.257) * 0.2],
      s: [0.17, 0.06, 0.17],
    })),
    { g: ball(0), c: '#fff2a8', glow: true, p: [0, 0.82, 0], s: 0.1 },
  ],
  veta: () => [
    ...boulder('#6d7183'),
    ...[0, 1, 2, 3, 4].map((i): Part => ({
      g: new OctahedronGeometry(0.2),
      c: '#ffb070',
      glow: i % 2 === 0,
      p: [Math.cos(i * 1.4) * 0.72, 0.5 + (i % 3) * 0.25, Math.sin(i * 1.4) * 0.66],
      r: [i, i, 0],
    })),
  ],
  mana: () => [
    ...boulder('#5b6080'),
    ...shards(5, 1.35, '#6fd8ff', '#c8f4ff').map((p) => ({
      ...p,
      p: [p.p![0], 0.5, p.p![2]] as V3,
    })),
  ],
  pesca: () => [
    ...[0.95, 0.6].map((r): Part => ({
      g: facet(new TorusGeometry(r, 0.035, 4, 22).rotateX(Math.PI / 2)),
      c: '#f4fdff',
      glow: true,
    })),
    {
      g: ball(0),
      c: '#bfe6ff',
      glow: true,
      p: [0.1, 0.1, 0],
      s: [0.3, 0.1, 0.1],
      r: [0, 0.4, 0.5],
    },
    { g: spike(0.24, 0.08), c: '#bfe6ff', glow: true, p: [-0.2, 0.02, 0.08], r: [0, 0, 0.6] },
  ],
  pagina: () => [
    {
      g: new BoxGeometry(0.42, 0.03, 0.56),
      c: '#fff4d0',
      glow: true,
      p: [0, 0.6, 0],
      r: [0.9, 0.3, 0.1],
    },
    { g: new BoxGeometry(0.3, 0.035, 0.03), c: '#8a5a3c', p: [0, 0.66, 0.06], r: [0.9, 0.3, 0.1] },
    { g: new BoxGeometry(0.3, 0.035, 0.03), c: '#8a5a3c', p: [0, 0.58, 0.12], r: [0.9, 0.3, 0.1] },
    {
      g: new CylinderGeometry(0.42, 0.5, 0.12, 9),
      c: '#ffd257',
      glow: true,
      p: [0, 0.03, 0],
      s: [1, 0.3, 1],
    },
  ],
};

/* ---------- species ---------- */
/** Shapes of each tree; from far away they are drawn with fewer pieces. */
type Grow = (v: number, fine: boolean) => Part[];
export const SHAPES = 3;

const oak =
  (bark: string, deep: string, light: string, tall = 1): Grow =>
  (v, fine) => {
    const rng = new Rng(100 + v * 7);
    const h = (2.5 + v * 0.35) * tall;
    const tilt = (v - 1) * 0.28;
    const top: V3 = [tilt, h, 0.1];
    const masses: Mass[] = [
      [tilt, h + 0.95, 0, 1.25, 1],
      ...[0, 1, 2, 3, 4].map((i): Mass => {
        const a = i * 1.256 + v;
        const d = 1.05 + (i % 2) * 0.3;
        return [
          tilt + Math.cos(a) * d,
          h + 0.2 + (i % 3) * 0.32,
          Math.sin(a) * d,
          0.82 + rng.range(-0.1, 0.18),
        ];
      }),
      [tilt + 0.2, h + 1.6, 0.15, 0.78, 0.62],
    ];
    return [
      ...trunk([[0, 0, 0], [tilt * 0.2, h * 0.5, 0.05], top], 0.24, 0.13, bark, fine ? 5 : 3),
      ...(fine
        ? masses
            .slice(1, 6)
            .map((m) => limb([tilt * 0.5, h * 0.66, 0.05], [m[0], m[1], m[2]], 0.09, 0.05, bark, 5))
        : []),
      ...crown(masses, deep, light, fine, 9 + v),
    ];
  };
/** Pale trunk and a tall thin crown. */
const birch =
  (bark: string, deep: string, light: string): Grow =>
  (v, fine) => {
    const lean = 0.2 - v * 0.15;
    return [
      ...trunk(
        [
          [0, 0, 0],
          [lean, 2, 0],
          [lean * 0.4, 4.4, 0],
        ],
        0.15,
        0.06,
        bark,
        4,
      ),
      ...(fine
        ? [0, 1, 2, 3].map((i): Part => ({
            g: new BoxGeometry(0.2, 0.045, 0.1),
            c: '#4a4452',
            p: [lean * (0.3 + i * 0.2), 0.6 + i * 0.5, 0.1],
            r: [0, i, 0],
            bare: true,
          }))
        : []),
      ...crown(
        [
          [lean, 2.6, 0, 0.82, 0.75],
          [lean + 0.35, 3.3, 0.2, 0.8, 0.8],
          [lean - 0.35, 3.6, -0.15, 0.76, 0.8],
          [lean * 0.4, 4.5, 0, 0.68, 0.85],
        ],
        deep,
        light,
        fine,
        31 + v,
      ),
    ];
  };
/** Wide crown on a trunk that opens in two, and petals on the grass. */
const cherry =
  (bark: string, deep: string, light: string): Grow =>
  (v, fine) => {
    const s = v % 2 ? -1 : 1;
    const [a, b]: V3[] = [
      [0.95 * s, 2.3, 0.3],
      [-0.8 * s, 2.6, -0.3],
    ];
    const fork: V3 = [0.12 * s, 1.15, 0];
    return [
      ...trunk([[0, 0, 0], fork], 0.27, 0.2, bark, 5),
      limb(fork, a, 0.16, 0.08, bark, 6),
      limb(fork, b, 0.17, 0.08, bark, 6),
      ...crown(
        [
          [a[0], a[1] + 0.45, a[2], 1.12, 0.72],
          [b[0], b[1] + 0.5, b[2], 1.2, 0.8],
          [0, 3.35, 0.35, 0.95, 0.66],
          [1.75 * s, 2.35, -0.25, 0.68, 0.5],
          [-1.75 * s, 2.6, 0.35, 0.72, 0.52],
          [0.1, 2.75, -1, 0.8, 0.56],
        ],
        deep,
        light,
        fine,
        50 + v,
        1.15,
      ),
      ...(fine
        ? Array.from({ length: 16 }, (_, i): Part => {
            const [w, d] = [i * 2.4, 0.5 + (i % 7) * 0.3];
            return {
              g: new CylinderGeometry(0.07, 0.07, 0.012, 4),
              c: i % 2 ? light : deep,
              p: [Math.cos(w) * d, 0.09, Math.sin(w) * d],
              r: [0, i, 0],
              bare: true,
            };
          })
        : []),
    ];
  };
/** Layers of drooping boughs with snow on top. */
const fir =
  (h: number, c: string, tip: string): Grow =>
  (v, fine) => {
    const rng = new Rng(70 + v);
    const layers = fine ? 6 : 4;
    const out: Part[] = [
      ...trunk(
        [
          [0, 0, 0],
          [0, h * 0.4, 0],
        ],
        0.2,
        0.13,
        '#6d5044',
        4,
      ),
    ];
    for (let i = 0; i < layers; i++) {
      const k = i / (layers - 1);
      const y = h * (0.2 + k * 0.62);
      const r = (1.5 + v * 0.12) * (1 - k * 0.78);
      const n = fine ? 9 : 7;
      // A star instead of a round skirt: each point is a bough.
      const skirt = (size: number, lift: number, drop: number, color: string): Part => {
        const pos: number[] = [];
        const turn = i * 0.7 + v;
        const top = [0, y + h * 0.17 + lift, 0];
        for (let j = 0; j < n * 2; j++) {
          const e = (q: number) => {
            const a = (q / (n * 2)) * 6.283 + turn;
            const d = size * (q % 2 ? 0.66 : 1);
            return [Math.cos(a) * d, y + lift - (q % 2 ? 0 : drop), Math.sin(a) * d];
          };
          pos.push(...top, ...e((j + 1) % (n * 2)), ...e(j));
        }
        const g = new BufferGeometry();
        g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
        g.computeVertexNormals();
        return { g, c: color, sway: 0.4 };
      };
      out.push(skirt(r * rng.range(0.94, 1.06), 0, r * 0.2, c));
      out.push({ ...skirt(r * 0.7, 0.05, r * 0.12, tip), bare: true });
    }
    return out;
  };
/** Flat crowns on a twisted trunk. */
const acacia: Grow = (v, fine) => {
  const s = v % 2 ? -1 : 1;
  const bark = '#7a4a38';
  const [a, b]: V3[] = [
    [1.05 * s, 2.7, 0.2],
    [-0.85 * s, 3.1, -0.2],
  ];
  const fork: V3 = [0.3 * s, 1.5, 0];
  return [
    ...trunk([[0, 0, 0], [-0.08 * s, 0.8, 0.05], fork], 0.21, 0.14, bark, 4),
    limb(fork, a, 0.12, 0.06, bark, 5),
    limb(fork, b, 0.12, 0.06, bark, 5),
    ...crown(
      [
        [a[0], a[1] + 0.15, a[2], 1.15, 0.36],
        [b[0], b[1] + 0.15, b[2], 1.35, 0.42],
        [0.2 * s, 3.45, 0.1, 0.9, 0.3],
      ],
      '#b8742a',
      '#f6c25a',
      fine,
      80 + v,
      1.2,
    ),
  ];
};
/** Rock towers in layers, or a palm by their side. */
const mesa: Grow = (v, fine) => {
  if (v !== 1)
    return [0, 1, 2, 3, 4].map((i): Part => {
      const r = [0.95, 0.72, 0.62, 0.86, 0.6][i] * (1 + v * 0.06);
      return {
        g: facet(new CylinderGeometry(r * 0.9, r, 0.78, fine ? 9 : 6)),
        c: i % 2 ? '#e39a68' : '#b5553a',
        p: [Math.sin(i * 1.7 + v) * 0.09, 0.36 + i * 0.74, Math.cos(i * 2.1) * 0.08],
        r: [0, i * 0.8, 0],
      };
    });
  const bark = '#9a6a44';
  const top: V3 = [0.75, 3.7, 0];
  return [
    ...trunk([[0, 0, 0], [0.12, 1.3, 0], [0.38, 2.6, 0], top], 0.2, 0.12, bark, 4),
    ...Array.from({ length: fine ? 9 : 6 }, (_, i): Part[] => {
      const a = (i / (fine ? 9 : 6)) * 6.28;
      const [x, z] = [Math.cos(a), Math.sin(a)];
      const mid: V3 = [top[0] + x * 0.8, top[1] + 0.3, z * 0.8];
      const pos: number[] = [];
      const wide = 0.2;
      const p = (q: V3, k: number): V3 => [q[0] - z * wide * k, q[1], q[2] + x * wide * k];
      const end: V3 = [top[0] + x * 1.65, top[1] - 0.45, z * 1.65];
      pos.push(...top, ...p(mid, 1), ...p(mid, -1), ...p(mid, -1), ...p(mid, 1), ...end);
      const g = new BufferGeometry();
      g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
      g.computeVertexNormals();
      return [{ g, c: i % 2 ? '#7fae4a' : '#a4c85a', sway: 0.8 }];
    }).flat(),
    { g: ball(0), c: '#8a4a2c', p: [0.85, 3.55, 0.12], s: 0.13 },
    { g: ball(0), c: '#8a4a2c', p: [0.65, 3.52, -0.1], s: 0.13 },
  ];
};
const shroom = (h: number, stalk: string, cap: string, spot: string, v = 0): Part[] => {
  const x = (v - 1) * 0.3;
  return [
    ...trunk(
      [
        [0, 0, 0],
        [x * 0.2, h * 0.5, 0],
        [x, h, 0],
      ],
      h * 0.1,
      h * 0.065,
      stalk,
      3,
    ),
    { g: ball(2), c: cap, p: [x, h, 0], s: [h * 0.5, h * 0.25, h * 0.5], sway: 0 },
    // Pale underside, with its gills.
    {
      g: new CylinderGeometry(h * 0.44, h * 0.1, h * 0.09, 18, 1, true),
      c: stalk,
      p: [x, h * 0.965, 0],
      bare: true,
    },
    ...[0, 1, 2, 3, 4, 5].map((i): Part => ({
      g: ball(0),
      c: spot,
      glow: true,
      p: [
        x + Math.cos(i * 1.7) * h * (0.16 + (i % 3) * 0.11),
        h * (1.23 - (i % 3) * 0.045),
        Math.sin(i * 1.7) * h * (0.16 + (i % 3) * 0.11),
      ],
      s: [h * 0.055, h * 0.03, h * 0.055],
    })),
  ];
};
/** Long curtains of leaves that almost touch the ground. */
const willow: Grow = (v, fine) => {
  const bark = '#4a4a44';
  const [deep, light] = ['#1f5a4c', '#5fb884'];
  const rng = new Rng(120 + v);
  const h = 3.1 + v * 0.25;
  const curtain = Array.from({ length: fine ? 11 : 0 }, (_, i) => {
    const a = i * 0.571 + v;
    const d = 1.45 + (i % 2) * 0.2;
    const l = rng.range(0.9, 1.5);
    return leaves(
      [Math.cos(a) * d, h + 0.35 - l * 0.7, Math.sin(a) * d],
      [0.2, l, 0.2],
      44,
      0.3,
      deep,
      light,
      rng,
      1,
    );
  });
  return [
    ...trunk(
      [
        [0, 0, 0],
        [0.18, h * 0.5, 0],
        [0, h, 0],
      ],
      0.3,
      0.17,
      bark,
      6,
    ),
    ...curtain,
    ...crown(
      [
        [0, h + 0.75, 0, 1.3, 0.8],
        [0.85, h + 0.35, 0.5, 0.95, 0.66],
        [-0.85, h + 0.4, 0.3, 0.95, 0.66],
        [0.1, h + 0.35, -0.95, 0.95, 0.66],
      ],
      deep,
      light,
      fine,
      130 + v,
    ),
  ];
};
/** Burnt wood with embers that still glow in its cracks. */
const burnt: Grow = (v, fine) => {
  const c = '#3a2a30';
  const s = v % 2 ? -1 : 1;
  const arm = (a: V3, b: V3, e: V3, r: number): Part[] => [
    limb(a, b, r, r * 0.6, c, 5),
    limb(b, e, r * 0.6, 0.012, c, 5),
  ];
  return [
    ...trunk(
      [
        [0, 0, 0],
        [0.16 * s, 1.1, 0],
        [-0.05 * s, 2.2, 0.1],
      ],
      0.26,
      0.13,
      c,
      5,
    ),
    ...arm([-0.05 * s, 2.1, 0.1], [0.4 * s, 2.9, 0.2], [0.2 * s, 3.8, 0.1], 0.13),
    ...arm([0.1 * s, 1.5, 0], [1 * s, 2.2, -0.3], [1.35 * s, 3.1, -0.2], 0.11),
    ...arm([0, 1.8, 0], [-0.9 * s, 2.5, 0.35], [-1.1 * s, 3.3, 0.7], 0.1),
    ...(fine
      ? [
          ...arm([0.4 * s, 2.9, 0.2], [0.9 * s, 3.2, 0.5], [1 * s, 3.8, 0.7], 0.06),
          ...arm([-0.9 * s, 2.5, 0.35], [-1.5 * s, 2.7, 0.1], [-1.9 * s, 3.2, 0.1], 0.05),
        ]
      : []),
    ...[0, 1, 2, 3, 4].map((i): Part => ({
      g: new OctahedronGeometry(0.075 + (i % 2) * 0.03),
      c: i % 2 ? '#ffb050' : '#ff7a30',
      glow: true,
      bare: true,
      p: [0.16 * s * Math.sin(i) + 0.06, 0.4 + i * 0.4, 0.17],
      s: [0.7, 2, 0.6],
    })),
  ];
};
/** Pale branches with a crown of crystal. */
const prism: Grow = (v, fine) => {
  const s = v % 2 ? -1 : 1;
  const c = '#cfc4f2';
  const tips: V3[] = [
    [0.1, 3.3, 0],
    [1.05 * s, 2.7, 0.3],
    [-0.95 * s, 2.9, -0.2],
    [0.2, 2.7, -0.95],
    [-0.1, 2.6, 0.95],
  ];
  const fork: V3 = [0.1 * s, 1.35, 0];
  const n = fine ? 7 : 3;
  return [
    ...trunk([[0, 0, 0], fork], 0.23, 0.15, c, 5),
    ...tips.map((t) => limb(fork, t, 0.1, 0.04, c, 5)),
    ...tips.flatMap((t, i) =>
      Array.from({ length: n }, (_, j): Part => {
        const [a, d] = [j * 2.4 + i, 0.12 + (j % 3) * 0.17];
        return {
          g: new OctahedronGeometry(0.24 + (j % 3) * 0.08),
          c: ['#8f78e6', '#b89cff', '#ecdcff'][(i + j) % 3],
          glow: (i + j) % 3 === 2,
          p: [t[0] + Math.cos(a) * d * 1.7, t[1] + (j % 4) * 0.17, t[2] + Math.sin(a) * d * 1.7],
          r: [Math.sin(a) * 0.6, a, -Math.cos(a) * 0.6],
          s: [0.62, 1.55, 0.62],
        };
      }),
    ),
  ];
};
const bush = (deep: string, light: string, dots: string[], v: number, fine: boolean): Part[] => [
  ...crown(
    [
      [0, 0.32, 0, 0.5, 0.4],
      [0.42, 0.24, 0.14, 0.36, 0.3],
      [-0.36, 0.22, -0.16, 0.34, 0.28],
    ],
    deep,
    light,
    fine,
    160 + v,
    0.7,
  ),
  ...dots.flatMap((c, k) =>
    [0, 1, 2, 3].map((i): Part => {
      const a = i * 1.57 + k * 0.8 + v;
      return {
        g: ball(0),
        c,
        bare: true,
        p: [Math.cos(a) * 0.46, 0.42 + (i % 2) * 0.16, Math.sin(a) * 0.4],
        s: 0.07,
      };
    }),
  ),
];
/** Leaves that arch out from a point: ferns, palms and the like. */
function fronds(at: V3, n: number, long: number, wide: number, drop: number, c: string[]): Part[] {
  return Array.from({ length: n }, (_, i): Part => {
    const a = (i / n) * 6.28 + (i % 2) * 0.25 + at[1];
    const [x, z] = [Math.cos(a), Math.sin(a)];
    const l = long * (0.82 + ((i * 7) % 5) * 0.08);
    const pos: number[] = [];
    // Three stretches: it rises, bends and hangs.
    const line = [0, 0.3, 0.68, 1].map((t) => ({
      p: [at[0] + x * l * t, at[1] + l * (0.62 * t - drop * t * t), at[2] + z * l * t] as V3,
      w: wide * [0.25, 1, 0.8, 0.02][Math.round(t * 3.2)],
    }));
    for (let k = 0; k < 3; k++) {
      const [p, q] = [line[k], line[k + 1]];
      const e = ({ p: o, w }: typeof p, s: number): V3 => [
        o[0] - z * w * s,
        o[1] - Math.abs(s) * w * 0.35,
        o[2] + x * w * s,
      ];
      for (const s of [-1, 1]) pos.push(...p.p, ...e(q, s), ...q.p, ...p.p, ...e(p, s), ...e(q, s));
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    g.computeVertexNormals();
    return { g, c: c[i % c.length], sway: 0.8, bare: true };
  });
}
const palm: Grow = (v, fine) => {
  const bark = '#9a7650';
  const s = v % 2 ? -1 : 1;
  const h = 3.5 + v * 0.35;
  const top: V3 = [(0.7 - v * 0.2) * s, h, 0.1];
  return [
    ...trunk(
      [[0, 0, 0], [0.05 * s, h * 0.35, 0], [top[0] * 0.5, h * 0.7, 0.05], top],
      0.19,
      0.11,
      bark,
      4,
    ),
    ...fronds(top, fine ? 11 : 7, 1.75, 0.24, 0.95, ['#5f9a3c', '#86b84a', '#4c8236']),
    ...fronds([top[0], h + 0.05, 0.1], fine ? 6 : 3, 1.15, 0.2, 0.45, ['#9cc858', '#7fb044']),
    ...[0, 1, 2].map((i): Part => ({
      g: ball(0),
      c: i ? '#b5652f' : '#7d4526',
      p: [top[0] + Math.cos(i * 2.1) * 0.16, h - 0.14, 0.1 + Math.sin(i * 2.1) * 0.16],
      s: 0.13,
    })),
  ];
};
/** Columns with arms, or a round one full of flowers. */
const cactus: Grow = (v, fine) => {
  const c = '#5f8a4a';
  const side = fine ? 9 : 6;
  if (v === 1)
    return [
      { g: ball(fine ? 2 : 1), c, p: [0, 0.42, 0], s: [0.55, 0.52, 0.55], bark: true },
      { g: ball(fine ? 2 : 1), c: '#6f9a54', p: [0.6, 0.24, 0.3], s: 0.32, bark: true },
      ...[0, 1, 2, 3, 4].map((i): Part => ({
        g: ball(0),
        c: '#ff6f91',
        bare: true,
        p: [Math.cos(i * 1.3) * 0.22, 0.88, Math.sin(i * 1.3) * 0.22],
        s: 0.09,
      })),
    ];
  const h = 2.1 + v * 0.35;
  const arm = (s: number, y: number, up: number): Part[] => [
    limb([0, y, 0], [0.52 * s, y + 0.08, 0.05], 0.14, 0.15, c, side),
    { g: ball(1), c, p: [0.52 * s, y + 0.08, 0.05], s: 0.155, bark: true, bare: true },
    limb([0.52 * s, y + 0.05, 0.05], [0.56 * s, y + up, 0.05], 0.15, 0.13, c, side),
    { g: ball(1), c, p: [0.56 * s, y + up, 0.05], s: 0.13, bark: true, bare: true },
  ];
  return [
    limb([0, -0.05, 0], [0, h, 0], 0.23, 0.19, c, side),
    { g: ball(1), c, p: [0, h, 0], s: [0.19, 0.17, 0.19], bark: true, bare: true },
    ...arm(1, h * 0.42, 0.85),
    ...arm(-1, h * 0.58, 0.6),
  ];
};
/** A giant of the jungle: it stands on walls of root and drops lianas. */
const kapok: Grow = (v, fine) => {
  const bark = '#7a6a52';
  const [deep, light] = ['#1f5f2c', '#79b83c'];
  const rng = new Rng(210 + v);
  const h = 4.3 + v * 0.3;
  return [
    ...trunk(
      [
        [0, 0, 0],
        [0.1, h * 0.5, 0],
        [0, h, 0.05],
      ],
      0.4,
      0.2,
      bark,
      7,
    ),
    ...Array.from({ length: fine ? 5 : 0 }, (_, i) => {
      const a = i * 1.35 + v;
      const l = rng.range(1, 1.7);
      return leaves(
        [Math.cos(a) * 1.35, h - l * 0.45, Math.sin(a) * 1.35],
        [0.09, l, 0.09],
        26,
        0.24,
        deep,
        light,
        rng,
        1,
      );
    }),
    ...crown(
      [
        [0, h + 0.7, 0, 1.45, 0.62],
        [1.25, h + 0.3, 0.4, 1.1, 0.5],
        [-1.2, h + 0.45, 0.35, 1.15, 0.5],
        [0.2, h + 0.35, -1.25, 1.1, 0.5],
        [-0.3, h + 0.2, 1.25, 0.95, 0.46],
      ],
      deep,
      light,
      fine,
      220 + v,
      1.1,
    ),
  ];
};
/** Pillars of cooled lava, one against the other. */
const basalt = (n: number, h: number, c: string): Part[] =>
  Array.from({ length: n }, (_, i): Part => {
    const a = i * 2.4;
    const d = i ? 0.36 + (i % 2) * 0.3 : 0;
    const tall = h * (i ? 0.45 + ((i * 5) % 7) * 0.07 : 1);
    return {
      g: facet(new CylinderGeometry(0.32, 0.34, tall, 6)),
      c: i % 3 === 1 ? shadeOf(c) : c,
      p: [Math.cos(a) * d, tall / 2 - 0.05, Math.sin(a) * d],
      r: [0, 0.3, 0],
    };
  });
const shadeOf = (c: string) => '#' + new Color(c).multiplyScalar(0.72).getHexString();
/** Two kinds of tree, a rock and a bush for each land. */
const FLORA: Record<Prop['kind'], Grow>[] = [
  {
    arbol: (v, f) =>
      v === 2
        ? birch('#eee9e2', '#5fae3c', '#d3f06a')(v, f)
        : oak('#7d5139', '#2f8f45', '#98dc58')(v, f),
    alto: cherry('#6b4244', '#f06fae', '#ffd3e6'),
    roca: (v) => boulder('#a9aebd', '#7cc552', 1 + v * 3),
    mata: (v, f) => bush('#3c9a48', '#a2e060', v === 1 ? ['#ff8fc0'] : ['#fff3a0'], v, f),
  },
  {
    arbol: fir(4.2, '#4f8ea4', '#f3faff'),
    alto: (v, f) =>
      v === 1 ? birch('#e9edf6', '#a9c8e6', '#ffffff')(v, f) : fir(6, '#3f7894', '#f3faff')(v, f),
    roca: (v) =>
      v === 1 ? boulder('#a3b4cf', '#ffffff', 5) : shards(5, 1.7, '#9bd6f5', '#d6f6ff'),
    mata: (v) =>
      boulder('#c9dcf0', '#ffffff', 2 + v).map((p) => ({
        ...p,
        s: scaled(p.s, 0.45),
        p: scaledAt(p.p, 0.45),
      })),
  },
  {
    arbol: acacia,
    alto: mesa,
    roca: (v) => boulder('#c1603f', '#e59a68', 3 + v * 3),
    mata: (v) => tuft('#e8b850', 8, 0.6, v === 1 ? '#ff7a45' : undefined),
  },
  {
    arbol: (v) =>
      shroom(3.1 + v * 0.3, '#cfe6cf', ['#2f9c98', '#3a86b0', '#2f9c98'][v], '#b8ffe6', v),
    alto: willow,
    roca: (v) => boulder('#6f8a86', '#4faa6c', 2 + v * 4),
    mata: (v, f) =>
      v === 1
        ? bush('#2f7a60', '#6cd09a', ['#c6ff9a'], v, f)
        : [...shroom(0.6, '#cfe6cf', '#5fe0c0', '#e0fff4', v), ...tuft('#59b880', 5, 0.5)],
  },
  {
    arbol: burnt,
    alto: () => shards(5, 3.2, '#4a3a48', '#ff7a30'),
    roca: (v) => [
      ...boulder('#4f414c', undefined, 4 + v * 2),
      { g: new OctahedronGeometry(0.22), c: '#ff8a34', glow: true, p: [0.35, 0.55, 0.85] },
      { g: new OctahedronGeometry(0.16), c: '#ffb050', glow: true, p: [-0.5, 0.4, 0.78] },
    ],
    mata: () => shards(4, 0.55, '#5c4a52', '#ff8a34'),
  },
  {
    arbol: prism,
    alto: () =>
      [0, 1, 2, 3].map((i): Part => ({
        g: new OctahedronGeometry(0.42 - i * 0.06),
        c: i % 2 ? '#d0b4ff' : '#6c58c0',
        glow: i % 2 === 1,
        p: [Math.sin(i * 2) * 0.3, 0.7 + i * 0.95, Math.cos(i * 2) * 0.3],
        r: [0.3, i, 0.2],
        s: [0.8, 1.5, 0.8],
      })),
    roca: () => [
      {
        g: facet(new CylinderGeometry(0.62, 0.7, 1.3, 8)),
        c: '#a79bdc',
        p: [0, 0.62, 0],
        r: [0.12, 0, 0.1],
      },
      { g: new BoxGeometry(1.6, 0.32, 1.6), c: '#8a7cc8', p: [0, 0.12, 0] },
    ],
    mata: () => shards(5, 0.6, '#9a84ee', '#e2ccff'),
  },
  // The deep forest.
  {
    arbol: oak('#54402f', '#1f5a2c', '#6fa03c', 1.25),
    alto: (v, f) =>
      v === 1 ? birch('#d9d4c8', '#3f7f34', '#a3bf4c')(v, f) : fir(5.4, '#2c5a3a', '#4f8a4c')(v, f),
    roca: (v) => boulder('#80877c', '#5f8f3c', 2 + v * 3),
    mata: (v, f) =>
      v === 2
        ? [...shroom(0.42, '#eadfca', '#c8432f', '#fff0dc', v), ...tuft('#5f8a3c', 4, 0.4)]
        : fronds([0, 0.02, 0], f ? 10 : 6, 0.95, 0.13, 0.62, ['#4f8a3a', '#6fa648', '#3c7030']),
  },
  // The valley.
  {
    arbol: (v, f) =>
      v === 1
        ? oak('#7a5a40', '#4c8f34', '#b8cc4c', 0.95)(v, f)
        : birch('#ece6da', '#6fa838', '#e0dc62')(v, f),
    alto: fir(5.2, '#3c7048', '#6fa05a'),
    roca: (v) => boulder('#a39c90', v === 1 ? undefined : '#7fae4c', 1 + v * 4),
    mata: (v, f) =>
      v === 1
        ? tuft('#a8c05a', 7, 0.6, '#ffd94f')
        : bush('#4c8a3c', '#a8cc58', v ? ['#ffffff'] : ['#ff7f8a'], v, f),
  },
  // Old firs under the snow.
  {
    arbol: fir(6.4, '#34606c', '#eaf4fb'),
    alto: fir(5, '#2c5058', '#cfe2ec'),
    roca: (v) => boulder('#8b97a8', '#f4faff', 3 + v * 2),
    mata: (v, f) =>
      v === 1
        ? bush('#3c6660', '#dcecf4', ['#ff5a5a'], v, f)
        : boulder('#a9bac8', '#ffffff', 4 + v).map((p) => ({
            ...p,
            s: scaled(p.s, 0.4),
            p: scaledAt(p.p, 0.4),
          })),
  },
  // Sand.
  {
    arbol: palm,
    alto: cactus,
    roca: (v) => boulder('#d09a62', '#e8bd84', 5 + v * 2),
    mata: (v) =>
      v === 1
        ? [
            // Ribs of something that crossed no further.
            ...[0, 1, 2, 3].flatMap((i) =>
              [-1, 1].flatMap((s) => [
                limb(
                  [0.02 * s, 0.12, i * 0.3],
                  [0.36 * s, 0.42, i * 0.3],
                  0.04,
                  0.035,
                  '#efe4cc',
                  5,
                ),
                limb(
                  [0.36 * s, 0.42, i * 0.3],
                  [0.26 * s, 0.78, i * 0.3],
                  0.035,
                  0.01,
                  '#efe4cc',
                  5,
                ),
              ]),
            ),
          ]
        : tuft(v ? '#b89a4c' : '#d0b060', 7, 0.5),
  },
  // The jungle.
  {
    arbol: kapok,
    alto: (v, f) =>
      v === 1
        ? [
            ...trunk(
              [
                [0, 0, 0],
                [0.1, 0.9, 0],
                [0.05, 1.7, 0],
              ],
              0.17,
              0.12,
              '#8a8a4c',
              3,
            ),
            ...fronds([0.05, 1.65, 0], f ? 9 : 6, 1.7, 0.36, 0.72, [
              '#4fa03c',
              '#7cc24c',
              '#3c8434',
            ]),
          ]
        : palm(v, f),
    roca: (v) => boulder('#6f8068', '#4c9a3c', 4 + v * 3),
    mata: (v, f) =>
      v === 1
        ? bush('#2c7a34', '#8fd04c', ['#ff4f7a', '#ffc93f'], v, f)
        : fronds([0, 0.04, 0], f ? 9 : 6, 1.25, 0.24, 0.66, ['#3c9a3c', '#74c24c', '#2f7c34']),
  },
  // The volcano.
  {
    arbol: burnt,
    alto: (v) => [
      ...basalt(9, 2.3 + v * 0.4, '#463e44'),
      { g: new OctahedronGeometry(0.16), c: '#ff7a30', glow: true, p: [0.5, 0.5, 0.62] },
    ],
    roca: (v) => boulder('#3d363b', undefined, 6 + v * 2),
    mata: (v) => (v === 1 ? shards(4, 0.6, '#4a4046', '#ff8a34') : basalt(5, 0.6, '#51474c')),
  },
  // Crystal.
  {
    arbol: prism,
    alto: () => shards(7, 3.4, '#7fa4ee', '#d4f0ff'),
    roca: (v) => [...boulder('#7480b4', undefined, 3 + v), ...shards(4, 1.3, '#8fb4ff', '#e0f4ff')],
    mata: (v) =>
      v === 1
        ? [
            ...shroom(0.55, '#d6dcff', '#6fd0ff', '#ffffff', v),
            ...shards(3, 0.4, '#a9c0ff', '#eaf6ff'),
          ]
        : shards(5, 0.7, '#9ab4f4', '#e2f2ff'),
  },
  // Wheat fields: poplars to break the wind, and sheaves left to dry.
  {
    arbol: (v, f) =>
      v === 1
        ? oak('#7d5139', '#5f8f3c', '#d8cc58', 0.9)(v, f)
        : poplar('#5a8a3c', '#b8c858')(v, f),
    alto: poplar('#4f7f38', '#a8c04c'),
    roca: (v) => boulder('#b0a690', '#a8a04c', 2 + v * 3),
    mata: (v) =>
      v === 1
        ? sheaf()
        : tuft(v ? '#f0cc5a' : '#d9ac42', 13, 0.95, v === 2 ? '#ff5a4a' : undefined),
  },
  // Cherry trees in bloom.
  {
    arbol: (v, f) =>
      cherry(
        '#5a3a3e',
        ['#f79ac2', '#f06fae', '#ffc4da'][v],
        ['#ffe6f0', '#ffd3e6', '#ffffff'][v],
      )(v, f),
    alto: (v, f) => (v === 1 ? bamboo(f) : cherry('#4f3438', '#e8609c', '#ffc9df')(v, f)),
    roca: (v) => boulder('#8f9698', '#7fae5c', 3 + v * 2),
    mata: (v, f) =>
      v === 1
        ? bush('#4c8a4c', '#ffb4d2', ['#ffffff', '#ff8fc0'], v, f)
        : tuft('#9cc45c', 7, 0.5, '#ffb4d2'),
  },
  // At the foot of the needles.
  {
    arbol: (v, f) => (v === 1 ? acacia(v, f) : oak('#6b4a38', '#5f8a3c', '#c8cc5c', 0.85)(v, f)),
    alto: (v, f) => (v === 1 ? fir(5, '#3f6a3c', '#8aa84c')(v, f) : acacia(v, f)),
    roca: (v) => boulder('#b98a68', '#93a04c', 4 + v * 3),
    mata: (v, f) =>
      v === 1 ? bush('#6a8a3c', '#d8c858', ['#ff9a4c'], v, f) : tuft('#c0b050', 8, 0.6),
  },
];
/** A poplar: a flame of leaves on a thin trunk. */
function poplar(deep: string, light: string): Grow {
  return (v, f) => [
    ...trunk(
      [
        [0, 0, 0],
        [0.05, 1.4, 0],
        [0, 3, 0],
      ],
      0.16,
      0.09,
      '#8a7a62',
      3,
    ),
    ...crown(
      [1.7, 2.7, 3.8, 4.9, 5.9].map((y, i): Mass => {
        const r = [0.62, 0.82, 0.8, 0.62, 0.36][i];
        return [Math.sin(i * 2.4 + v) * 0.12, y, Math.cos(i * 2.4 + v) * 0.12, r, r * 1.05];
      }),
      deep,
      light,
      f,
      v + 3,
    ),
  ];
}
/** Sheaves of wheat leaning on each other. */
function sheaf(): Part[] {
  return [0, 1, 2, 3, 4].flatMap((i): Part[] => {
    const a = i * 1.257;
    const [x, z] = [Math.sin(a) * 0.3, Math.cos(a) * 0.3];
    return [
      limb([x, 0, z], [x * 0.25, 0.95, z * 0.25], 0.13, 0.07, '#d9ac4a', 6),
      limb([x * 0.25, 0.9, z * 0.25], [x * 1.1, 1.3, z * 1.1], 0.08, 0.17, '#f0cf72', 6),
    ];
  });
}
/** Canes, straight and close together. */
function bamboo(f: boolean): Part[] {
  return [0, 1, 2, 3, 4, 5].flatMap((i): Part[] => {
    const a = i * 2.4;
    const [x, z, h] = [
      Math.sin(a) * 0.16 * (i + 1) ** 0.6,
      Math.cos(a) * 0.16 * (i + 1) ** 0.6,
      4 + (i % 3),
    ];
    return [
      limb([x, 0, z], [x * 1.6, h, z * 1.6], 0.07, 0.04, i % 2 ? '#7fa04c' : '#93b45a', 6),
      ...fronds([x * 1.5, h - 0.6, z * 1.5], f ? 6 : 4, 0.9, 0.12, 0.5, ['#6fa03c', '#9cc458']),
    ];
  });
}
function scaled(s: Part['s'], k: number): Part['s'] {
  return typeof s === 'number' ? s * k : ((s ?? [1, 1, 1]).map((v) => v * k) as V3);
}
function scaledAt(p: V3 | undefined, k: number): V3 {
  return (p ?? [0, 0, 0]).map((v) => v * k) as V3;
}

/** `region:kind:shape`, with a `~` when seen from afar; `x:` for what can be gathered. */
function partsOf(bed: string): () => Part[] {
  const [rank, kind, shape = '0'] = bed.split(':');
  if (rank === 'x') return FINDS[kind];
  if (kind === 'hierba') return () => tuft(LANDS[+rank].grass, 5, 0.34);
  return () => FLORA[+rank][kind as Prop['kind']](parseInt(shape), !shape.endsWith('~'));
}
/** Row in which a tree or a rock is drawn. */
export const rowOf = (p: Prop, far = false) =>
  `${p.region}:${p.kind}:${hash(p.key) % SHAPES}${far ? '~' : ''}`;
export const bedOf = (s: Source) =>
  s.kind === 'planta' && s.rare ? 'flor' : s.kind === 'veta' && s.rare ? 'mana' : s.kind;
/** How wide and how tall each thing grows: trees rise well over whoever walks under them. */
export function girth(bed: string): [number, number] {
  const kind = bed.split(':')[1];
  return kind === 'arbol' || kind === 'alto' ? [1.16, 1.5] : [1, 1];
}
interface Look {
  band: Vector4;
  fill: ShaderMaterial;
  ink: ShaderMaterial;
}
interface Planted {
  x: number;
  y: number;
  z: number;
  size: number;
  turn: number;
  bed: string;
}
/** Everything that grows near the hunter, drawn in a handful of calls. */
export class Garden {
  private readonly beds = new Map<string, InstancedMesh[]>();
  /** Seen from up close, from afar, what can be gathered, and those on their own. */
  private readonly looks: Record<'near' | 'far' | 'find' | 'one', Look>;
  private readonly me = new Vector2();
  private readonly room = 420;
  /** Metres up to which there is an ink line. */
  private inked = 60;
  constructor(
    private readonly stage: Stage,
    haze: Color,
  ) {
    const look = (...b: [number, number, number, number]): Look => {
      const band = new Vector4(...b);
      return {
        band,
        fill: brush(false, haze, band, this.me),
        ink: brush(true, haze, band, this.me),
      };
    };
    this.looks = {
      near: look(-2, -1, 28, 32),
      far: look(28, 32, 90, 100),
      find: look(-2, -1, 50, 56),
      one: look(-2, -1, 1e5, 2e5),
    };
  }
  /** How far one sees, and where a tree changes from one shape to the other. */
  range(detail: number, sight: number, inked: number, leaves = 1) {
    const { near, far } = this.looks;
    if (leaves !== lush) {
      lush = leaves;
      // Those already made have the leaves of before.
      for (const [bed, meshes] of this.beds) {
        meshes.forEach((m) => {
          m.removeFromParent();
          m.geometry.dispose();
          m.dispose();
        });
        this.beds.delete(bed);
      }
    }
    near.band.set(-2, -1, detail - 5, detail);
    if (detail) far.band.set(detail - 5, detail, sight * 0.84, sight);
    else far.band.set(-2, -1, sight * 0.84, sight);
    this.inked = inked;
  }
  /** Where the hunter is. */
  stand(x: number, z: number) {
    this.me.set(x, z);
  }
  /** Distance to the hunter, who must always be in sight. */
  clear(hero: number) {
    for (const l of Object.values(this.looks))
      l.fill.uniforms['hero'].value = l.ink.uniforms['hero'].value = hero;
  }
  private bed(key: string, parts: () => Part[], line: boolean): InstancedMesh[] {
    let b = this.beds.get(key);
    if (b) return b;
    const { fill, ink } = carve(parts());
    const look = this.looks[key.startsWith('x:') ? 'find' : key.endsWith('~') ? 'far' : 'near'];
    b = [new InstancedMesh(fill, look.fill, this.room)];
    if (!key.includes('hierba') && !key.includes('pesca')) casts(b[0]);
    if (line) b.push(new InstancedMesh(ink, look.ink, this.room));
    else ink.dispose();
    for (const m of b) {
      m.frustumCulled = false;
      m.count = 0;
      this.stage.scene.add(m);
    }
    this.beds.set(key, b);
    return b;
  }
  /** One of them on its own, to be shaken or thrown down. */
  single(bed: string): Group {
    const o = new Group();
    for (const [i, m] of this.bed(bed, partsOf(bed), true).entries()) {
      const one = new InstancedMesh(m.geometry, i ? this.looks.one.ink : this.looks.one.fill, 1);
      one.setMatrixAt(0, new Matrix4());
      one.frustumCulled = false;
      if (!i) casts(one);
      o.add(one);
    }
    return o;
  }
  plant(list: Planted[]) {
    const work = this.planting(list);
    while (!work.next().done);
  }
  /** The same, one shape at a time: each new one takes a while to make. */
  *planting(list: Planted[]): Generator<void> {
    for (const bed of new Set(list.map((p) => p.bed)))
      if (!this.beds.has(bed)) {
        this.bed(bed, partsOf(bed), !/hierba|pesca/.test(bed.split(':')[1]));
        yield;
      }
    const m = new Matrix4();
    const big = new Vector3();
    const groups = new Map<string, typeof list>();
    // Those at hand go first: only they carry a line.
    const far = (p: (typeof list)[number]) => Math.hypot(p.x - this.me.x, p.z - this.me.y);
    const gap = new Map(list.map((p) => [p, far(p)]));
    list.sort((a, b) => gap.get(a)! - gap.get(b)!);
    for (const p of list) {
      const g = groups.get(p.bed);
      if (g) g.push(p);
      else groups.set(p.bed, [p]);
    }
    for (const [bed, all] of groups) {
      const kind = bed.split(':')[1];
      const parts = partsOf(bed);
      const [wide, tall] = girth(bed);
      const lined = all.findIndex((p) => far(p) > this.inked);
      for (const [j, mesh] of this.bed(
        bed,
        parts,
        kind !== 'hierba' && kind !== 'pesca',
      ).entries()) {
        mesh.count = Math.min(j && lined >= 0 ? lined : all.length, this.room);
        for (let i = 0; i < mesh.count; i++) {
          const p = all[i];
          m.makeRotationY(p.turn)
            .scale(big.set(p.size * wide, p.size * tall, p.size * wide))
            .setPosition(p.x, p.y, p.z);
          mesh.setMatrixAt(i, m);
        }
        mesh.instanceMatrix.needsUpdate = true;
      }
    }
    for (const [bed, meshes] of this.beds)
      if (!groups.has(bed)) meshes.forEach((x) => (x.count = 0));
  }
  dispose() {
    this.beds.forEach((b) =>
      b.forEach((m) => {
        m.removeFromParent();
        m.geometry.dispose();
        m.dispose();
      }),
    );
  }
}
