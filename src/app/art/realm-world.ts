import {
  AdditiveBlending,
  BackSide,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Euler,
  FogExp2,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  OctahedronGeometry,
  PlaneGeometry,
  Quaternion,
  RepeatWrapping,
  ShaderMaterial,
  SphereGeometry,
  Sprite,
  TorusGeometry,
  SpriteMaterial,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RANK_COLORS } from '../core/data';
import { Rank } from '../core/models';
import {
  GONE,
  stuffOf,
  At,
  EDGE,
  heightAt,
  heights,
  House,
  Prop,
  propsNear,
  regionAt,
  Rift,
  roadGap,
  pages,
  SIDE,
  Site,
  siteKey,
  sites,
  Source,
  SPAN,
  stonesOf,
  STEP,
  Town,
  TOWNS,
  townAt,
  WATER,
} from '../core/realm';
import { hash, Rng } from '../core/rng';
import { surface } from './dungeon-world';
import { duskAt, nightAt, Weather, weatherAt } from '../core/sky';
import { Fall } from './weather';
import { AIR, facet, loft, Paint, Rig, Skin, TONE, smoothNormals, spike, V3 } from './kit';
import { dot, paint, sigil, Stage } from './stage';

/* ---------- colours ---------- */
interface Land {
  ground: string;
  shade: string;
  path: string;
  /** Top of the sky, and the horizon everything fades into. */
  sky: string;
  haze: string;
  cloud: string;
  water: string;
  grass: string;
}
export const LANDS: Land[] = [
  {
    ground: '#86cf57',
    shade: '#63b04c',
    path: '#dcb981',
    sky: '#2f86ea',
    haze: '#b5def5',
    cloud: '#ffffff',
    water: '#3fa7e6',
    grass: '#a4e264',
  },
  {
    ground: '#dbe9f6',
    shade: '#b4cdea',
    path: '#a9b6cf',
    sky: '#4f86d6',
    haze: '#c8def2',
    cloud: '#f4faff',
    water: '#7cc6ee',
    grass: '#c2dcf0',
  },
  {
    ground: '#dd8d55',
    shade: '#c26c42',
    path: '#efc08a',
    sky: '#e8703c',
    haze: '#f5cb94',
    cloud: '#fff0d2',
    water: '#4fa6a0',
    grass: '#e6b04c',
  },
  {
    ground: '#4f9270',
    shade: '#36705f',
    path: '#8d8a62',
    sky: '#1f6470',
    haze: '#86cdb4',
    cloud: '#c6f5de',
    water: '#2f8f86',
    grass: '#6cc88c',
  },
  {
    ground: '#75606a',
    shade: '#574652',
    path: '#a88a7c',
    sky: '#48202f',
    haze: '#de7d4c',
    cloud: '#f2a56c',
    water: '#ff6a24',
    grass: '#94685c',
  },
  {
    ground: '#7565b6',
    shade: '#57499a',
    path: '#a89ad8',
    sky: '#170e42',
    haze: '#8a62d0',
    cloud: '#c39cf2',
    water: '#6a3fd8',
    grass: '#a98cf0',
  },
];

/* ---------- sky ---------- */
/** Painted sky that follows the camera and changes with the land below. */
export class Sky {
  private readonly dome: Mesh<SphereGeometry, ShaderMaterial>;
  readonly haze = new Color();
  private readonly fall: Fall;
  private readonly thick: number;
  constructor(
    private readonly stage: Stage,
    rank: Rank,
    density: number,
  ) {
    const l = LANDS[rank];
    this.thick = density;
    this.fall = new Fall(stage);
    this.haze.set(l.haze);
    this.dome = new Mesh(
      new SphereGeometry(300, 32, 20),
      new ShaderMaterial({
        side: BackSide,
        depthWrite: false,
        uniforms: {
          top: { value: new Color(l.sky) },
          low: { value: this.haze },
          puff: { value: new Color(l.cloud) },
          t: { value: 0 },
          night: { value: 0 },
          dusk: { value: 0 },
        },
        vertexShader: `varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
        fragmentShader: `uniform vec3 top,low,puff; uniform float t,night,dusk; varying vec3 d;
float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); }
float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
float f(vec2 p){ return n(p)*.52+n(p*2.1)*.27+n(p*4.3)*.14+n(p*9.)*.07; }
void main(){
  vec3 v=normalize(d);
  vec3 c=mix(low,top,smoothstep(.0,.5,v.y));
  c+=vec3(.5,.16,.02)*dusk*smoothstep(.45,.0,abs(v.y-.02))*smoothstep(-.5,1.,v.x);
  if(night>.02&&v.y>.02){
    // Stars in cells of the sky, and a big moon in the north.
    vec2 g=vec2(atan(v.z,v.x)*26.,v.y*30.),i=floor(g);
    float r=h(i);
    vec2 o=g-i-.5-(vec2(h(i+3.),h(i+7.))-.5)*.6;
    c+=vec3(.8,.86,1.)*step(.72,r)*smoothstep(.12+.1*h(i+1.),.0,length(o))*night*(.65+.35*sin(t*2.+r*60.))*smoothstep(.02,.2,v.y);
    float m=distance(v,normalize(vec3(.35,.42,-.84)));
    c=mix(c,vec3(.93,.95,1.)-.13*n(v.xy*26.),smoothstep(.092,.088,m)*night);
    c+=vec3(.25,.32,.6)*smoothstep(.42,.09,m)*night*.4;
  }
  // Heaped clouds in two flat tones, thinner towards the top.
  if(v.y>.01){
    vec2 p=v.xz/(v.y+.22)*1.5+vec2(t*.006,0.);
    float q=f(p),lit=f(p+vec2(.10,-.12));
    float a=smoothstep(.52,.55,q)*smoothstep(.03,.14,v.y);
    vec3 k=mix(mix(puff,top,.36),puff*.86,step(lit,q+.012));
    c=mix(c,k,a*mix(.92,.6,night));
  }
  gl_FragColor=vec4(min(c,vec3(.8)),1.);
}`,
      }),
    );
    this.dome.renderOrder = -10;
    this.dome.frustumCulled = false;
    stage.scene.add(this.dome);
    stage.scene.background = null;
    stage.scene.fog = new FogExp2(l.haze, density);
    stage.camera.far = 420;
    stage.camera.updateProjectionMatrix();
  }
  /** Colours follow the land, the hour and the weather. The first time, at once. */
  update(dt: number, rank: Rank) {
    const l = LANDS[rank];
    const now = Date.now();
    const [night, dusk] = [nightAt(now), duskAt(now)];
    const { kind, k: heavy } = weatherAt(rank, now);
    const k = this.fresh ? 1 : 1 - Math.exp(-dt * 1.4);
    this.fresh = false;
    const u = this.dome.material.uniforms;
    u['t'].value += dt;
    u['night'].value = night;
    u['dusk'].value = dusk;
    const grey = GLOOM[kind];
    const mist = (hex: string, more: number) => {
      const c = new Color(hex);
      if (grey) c.lerp(new Color(grey), heavy * more);
      return c;
    };
    u['top'].value.lerp(mist(l.sky, 0.55).lerp(new Color('#060a24'), night * 0.9), k);
    u['puff'].value.lerp(mist(l.cloud, 0.5).lerp(new Color('#2c3970'), night * 0.86), k);
    const low = mist(l.haze, 0.7).lerp(new Color('#ff9a64'), dusk * 0.4);
    this.haze.lerp(low.lerp(new Color('#1d2a5c'), night * 0.86), k);
    const tone = new Color(1, 1, 1).lerp(new Color(1, 0.8, 0.68), dusk * 0.75);
    tone.lerp(new Color(0.36, 0.45, 0.78), night);
    if (grey) tone.multiplyScalar(1 - heavy * (1 - night) * 0.16);
    TONE.value.lerp(tone, k);
    const thick = this.thick * (1 + heavy * (THICK[kind] ?? 0));
    AIR.value += (thick - AIR.value) * k;
    const fog = this.stage.scene.fog as FogExp2;
    fog.color.copy(this.haze);
    fog.density = AIR.value;
    this.fall.update(dt, kind, heavy);
    this.dome.position.copy(this.stage.camera.position);
  }
  /** Sets the light at once in the next frame. */
  fresh = true;
  dispose() {
    TONE.value.set(1, 1, 1);
  }
}
/** Colour each weather gives to the air, and how much thicker it makes it. */
const GLOOM: Partial<Record<Weather, string>> = {
  lluvia: '#8296ad',
  nieve: '#d5e0ee',
  arena: '#e3a463',
  niebla: '#a9cdbd',
  ceniza: '#5c434c',
  esquirlas: '#6a49b8',
};
const THICK: Partial<Record<Weather, number>> = {
  lluvia: 0.35,
  nieve: 0.6,
  arena: 1,
  niebla: 1.5,
  ceniza: 0.3,
};

/* ---------- plants and stones ---------- */
interface Part {
  g: BufferGeometry;
  c: string;
  p?: V3;
  r?: V3;
  s?: number | V3;
  /** Gives light instead of receiving it. */
  glow?: boolean;
  /** Rock, though it starts from a ball. */
  hard?: boolean;
}
/** Pieces joined in one. Leaves are shaded as round masses; the rest, face by face. */
function carve(parts: Part[]): { fill: BufferGeometry; ink: BufferGeometry } {
  const all = parts.map(({ g, c, p = [0, 0, 0], r = [0, 0, 0], s = 1, glow, hard }) => {
    let q = g.index ? g.toNonIndexed() : g.clone();
    q.deleteAttribute('uv');
    q.applyMatrix4(
      new Matrix4().compose(
        new Vector3(...p),
        new Quaternion().setFromEuler(new Euler(...r)),
        typeof s === 'number' ? new Vector3(s, s, s) : new Vector3(...s),
      ),
    );
    const soft = !hard && g instanceof IcosahedronGeometry && g.parameters.detail > 0;
    if (!soft) q = facet(q);
    const n = q.attributes['position'].count;
    const base = new Color(c);
    const tint = new Float32Array(n * 3);
    const kind = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      tint.set([base.r, base.g, base.b], i * 3);
      kind.set([glow ? 1 : 0, soft ? 1 : 0], i * 2);
    }
    q.setAttribute('tint', new BufferAttribute(tint, 3));
    q.setAttribute('kind', new BufferAttribute(kind, 2));
    return q;
  });
  const fill = mergeGeometries(all);
  const ink = fill.clone();
  const hull = smoothNormals(ink);
  const pos = ink.attributes['position'];
  for (let i = 0; i < pos.count; i++)
    pos.setXYZ(
      i,
      pos.getX(i) + hull.getX(i) * 0.032,
      pos.getY(i) + hull.getY(i) * 0.032,
      pos.getZ(i) + hull.getZ(i) * 0.032,
    );
  return { fill, ink };
}
/** Flat tones with a leafy edge between light and shadow, and air in the distance. */
function brush(line: boolean, haze: Color): ShaderMaterial {
  return new ShaderMaterial({
    side: line ? BackSide : DoubleSide,
    uniforms: { fog: { value: haze }, k: AIR, tone: TONE, hero: { value: 0 } },
    vertexShader: `attribute vec3 tint; attribute vec2 kind; varying vec3 c,n,w,v; varying vec2 q;
void main(){
  mat4 m=modelMatrix*instanceMatrix;
  vec4 p=m*vec4(position,1.);
  w=p.xyz; c=tint; q=kind; n=normalize(mat3(m)*normal);
  p=viewMatrix*p; v=p.xyz; gl_Position=projectionMatrix*p;
}`,
    fragmentShader: `uniform vec3 fog,tone; uniform float k,hero; varying vec3 c,n,w,v; varying vec2 q;
float h(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5); }
float noise(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
  mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
void main(){
  float d=-v.z;
  // Opens a hole when something stands between the camera and the hunter.
  if(hero>0.&&d<hero-.7&&(length(v.xy)<1.5||d<2.2)&&mod(gl_FragCoord.x+gl_FragCoord.y*2.,5.)>.9) discard;
  vec3 o=c;
  ${
    line
      ? 'o=c*vec3(.13,.13,.2)*tone;'
      : `vec3 m=gl_FrontFacing?normalize(n):-normalize(n);
  float s=dot(m,normalize(vec3(.35,.8,.48)));
  if(q.y>.5) s+=(noise(w*7.)-.5)*.55+(noise(w*2.6)-.5)*.3;
  o=c*mix(vec3(.46,.52,.74),vec3(1.),smoothstep(.1,.15,s));
  o*=1.+.2*smoothstep(.74,.79,s);
  o=min(o,vec3(.86))*tone;
  o=mix(o,c*1.15,q.x);`
  }
  float f=length(v)*k;
  gl_FragColor=vec4(mix(o,fog,1.-exp(-f*f)),1.);
}`,
  });
}
const ball = (d = 1) => new IcosahedronGeometry(1, d);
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
const boulder = (c: string, cap?: string): Part[] => [
  { g: ball(), c, hard: true, p: [0, 0.42, 0], s: [1.05, 0.8, 0.9], r: [0.2, 0.4, 0] },
  { g: ball(0), c, p: [0.75, 0.2, 0.4], s: [0.45, 0.4, 0.42], r: [0.5, 1, 0] },
  ...(cap ? [{ g: ball(), c: cap, p: [-0.05, 0.86, 0] as V3, s: [0.72, 0.42, 0.62] as V3 }] : []),
];
const pine = (h: number, c: string, tip: string): Part[] => [
  { g: stem(h * 0.35, 0.17, 0.13), c: '#6d5044' },
  ...[0, 1, 2].flatMap((i): Part[] => {
    const [y, r] = [h * (0.34 + i * 0.22), 1.25 - i * 0.32];
    return [
      { g: new ConeGeometry(r, h * 0.36, 8), c, p: [0, y, 0], r: [0, i, 0] },
      { g: new ConeGeometry(r * 0.62, h * 0.2, 8), c: tip, p: [0, y + h * 0.09, 0], r: [0, i, 0] },
    ];
  }),
];
const leafy = (h: number, trunk: string, a: string, b: string): Part[] => [
  { g: stem(h * 0.62, 0.2, 0.13), c: trunk },
  { g: ball(), c: a, p: [0, h * 0.78, 0], s: [1.25, 1, 1.15] },
  { g: ball(), c: a, p: [0.85, h * 0.62, 0.25], s: 0.72 },
  { g: ball(), c: a, p: [-0.8, h * 0.66, -0.2], s: 0.78 },
  { g: ball(), c: b, p: [0.12, h * 0.95, 0.25], s: [0.8, 0.6, 0.75] },
  { g: ball(), c: b, p: [-0.4, h * 0.72, 0.72], s: 0.5 },
];
const shroom = (h: number, stalk: string, cap: string, spot: string): Part[] => [
  { g: stem(h, h * 0.09, h * 0.06), c: stalk },
  { g: ball(), c: cap, p: [0, h, 0], s: [h * 0.48, h * 0.24, h * 0.48] },
  ...[0, 1, 2, 3].map((i): Part => ({
    g: ball(0),
    c: spot,
    glow: true,
    p: [Math.cos(i * 1.7) * h * 0.3, h * 1.16, Math.sin(i * 1.7) * h * 0.3],
    s: h * 0.055,
  })),
];
const shards = (n: number, h: number, c: string, glow: string): Part[] =>
  Array.from({ length: n }, (_, i) => {
    const a = i * 2.4;
    const k = i ? 0.55 + (i % 3) * 0.14 : 1;
    return {
      g: spike(h * k, h * 0.13),
      c: i % 3 === 1 ? glow : c,
      glow: i % 3 === 1,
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

/** Two trees, a rock and a bush for each land. */
const FLORA: Record<Prop['kind'], () => Part[]>[] = [
  {
    arbol: () => leafy(3.7, '#8a5a3c', '#4fae49', '#8ddb5c'),
    alto: () => leafy(3.3, '#7a4a44', '#ff8fbf', '#ffc6de'),
    roca: () => boulder('#a9aebd', '#7cc552'),
    mata: () => [...tuft('#5fbf4a', 7, 0.5, '#fff3a0'), ...tuft('#5fbf4a', 4, 0.62, '#ff9fc6')],
  },
  {
    arbol: () => pine(4.2, '#4f8ea4', '#f3faff'),
    alto: () => pine(5.8, '#3f7894', '#f3faff'),
    roca: () => shards(5, 1.7, '#9bd6f5', '#d6f6ff'),
    mata: () =>
      boulder('#c9dcf0', '#ffffff').map((p) => ({
        ...p,
        s: scaled(p.s, 0.45),
        p: scaledAt(p.p, 0.45),
      })),
  },
  {
    arbol: () => [
      { g: stem(2.6, 0.17, 0.1), c: '#7a4a38', r: [0, 0, 0.12] },
      { g: ball(), c: '#d8892f', p: [-0.3, 2.75, 0], s: [1.6, 0.42, 1.3] },
      { g: ball(), c: '#f2b04a', p: [-0.1, 3.05, 0.1], s: [1.05, 0.32, 0.9] },
    ],
    alto: () => [
      { g: facet(new CylinderGeometry(0.62, 0.85, 1.5, 7)), c: '#b5553a', p: [0, 0.75, 0] },
      { g: facet(new CylinderGeometry(0.5, 0.56, 1.1, 7)), c: '#e39060', p: [0.05, 2.05, 0] },
      { g: facet(new CylinderGeometry(0.82, 0.62, 0.8, 7)), c: '#b5553a', p: [0, 3, 0] },
    ],
    roca: () => boulder('#c1603f', '#e59a68'),
    mata: () => tuft('#e8b850', 8, 0.6),
  },
  {
    arbol: () => shroom(3.1, '#cfe6cf', '#2f9c98', '#b8ffe6'),
    alto: () => leafy(4.3, '#4a4a44', '#2f6e58', '#4f9c74'),
    roca: () => boulder('#6f8a86', '#4faa6c'),
    mata: () => [...shroom(0.6, '#cfe6cf', '#5fe0c0', '#e0fff4'), ...tuft('#59b880', 5, 0.5)],
  },
  {
    arbol: () => [
      { g: stem(2.7, 0.2, 0.07), c: '#3a2a30' },
      { g: spike(1.3, 0.08), c: '#3a2a30', p: [0, 1.4, 0], r: [0.2, 0, -0.9] },
      { g: spike(1.1, 0.07), c: '#3a2a30', p: [0, 1.9, 0], r: [-0.3, 0, 0.9] },
      { g: spike(0.9, 0.06), c: '#3a2a30', p: [0, 2.3, 0], r: [0.8, 0, 0.1] },
    ],
    alto: () => shards(5, 3.2, '#4a3a48', '#ff7a30'),
    roca: () => [
      ...boulder('#4f414c'),
      { g: new OctahedronGeometry(0.22), c: '#ff8a34', glow: true, p: [0.35, 0.55, 0.75] },
      { g: new OctahedronGeometry(0.16), c: '#ffb050', glow: true, p: [-0.5, 0.4, 0.68] },
    ],
    mata: () => shards(4, 0.55, '#5c4a52', '#ff8a34'),
  },
  {
    arbol: () => shards(7, 2.7, '#8f78e6', '#d0b4ff'),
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
];
function scaled(s: Part['s'], k: number): Part['s'] {
  return typeof s === 'number' ? s * k : ((s ?? [1, 1, 1]).map((v) => v * k) as V3);
}
function scaledAt(p: V3 | undefined, k: number): V3 {
  return (p ?? [0, 0, 0]).map((v) => v * k) as V3;
}

function partsOf(bed: string): () => Part[] {
  const [rank, kind] = bed.split(':');
  return rank === 'x'
    ? FINDS[kind]
    : kind === 'hierba'
      ? () => tuft(LANDS[+rank].grass, 5, 0.34)
      : FLORA[+rank][kind as Prop['kind']];
}
const bedOf = (s: Source) =>
  s.kind === 'planta' && s.rare ? 'flor' : s.kind === 'veta' && s.rare ? 'mana' : s.kind;
/** Everything that grows near the hunter, drawn in a handful of calls. */
class Garden {
  private readonly beds = new Map<string, InstancedMesh[]>();
  private readonly fill: ShaderMaterial;
  private readonly ink: ShaderMaterial;
  private readonly room = 260;
  constructor(
    private readonly stage: Stage,
    haze: Color,
  ) {
    this.fill = brush(false, haze);
    this.ink = brush(true, haze);
  }
  /** Distance to the hunter, who must always be in sight. */
  clear(hero: number) {
    this.fill.uniforms['hero'].value = this.ink.uniforms['hero'].value = hero;
  }
  private bed(key: string, parts: () => Part[], line: boolean): InstancedMesh[] {
    let b = this.beds.get(key);
    if (b) return b;
    const { fill, ink } = carve(parts());
    b = [new InstancedMesh(fill, this.fill, this.room)];
    if (line) b.push(new InstancedMesh(ink, this.ink, this.room));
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
    for (const m of this.bed(bed, partsOf(bed), true)) {
      const one = new InstancedMesh(m.geometry, m.material, 1);
      one.setMatrixAt(0, new Matrix4());
      one.frustumCulled = false;
      o.add(one);
    }
    return o;
  }
  plant(list: { x: number; y: number; z: number; size: number; turn: number; bed: string }[]) {
    const m = new Matrix4();
    const groups = new Map<string, typeof list>();
    for (const p of list) {
      const g = groups.get(p.bed);
      if (g) g.push(p);
      else groups.set(p.bed, [p]);
    }
    for (const [bed, all] of groups) {
      const kind = bed.split(':')[1];
      const parts = partsOf(bed);
      for (const mesh of this.bed(bed, parts, kind !== 'hierba' && kind !== 'pesca')) {
        mesh.count = Math.min(all.length, this.room);
        for (let i = 0; i < mesh.count; i++) {
          const p = all[i];
          m.makeRotationY(p.turn)
            .scale(new Vector3(p.size, p.size, p.size))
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
    this.beds.forEach((b) => b.forEach((m) => m.dispose()));
  }
}

/** Brush strokes that the colours of the land multiply. */
function strokes(): CanvasTexture {
  const rng = new Rng(9);
  const t = paint(512, (g) => {
    g.fillStyle = '#f0f0f0';
    g.fillRect(0, 0, 512, 512);
    g.lineCap = 'round';
    for (let i = 0; i < 620; i++) {
      const [x, y, l] = [rng.range(0, 512), rng.range(0, 512), rng.range(7, 20)];
      const v = rng.next() < 0.5 ? 255 : 205;
      g.strokeStyle = `rgba(${v},${v},${v},.8)`;
      g.lineWidth = rng.range(2, 4.5);
      for (const a of [-512, 0, 512])
        for (const b of [-512, 0, 512]) {
          if (Math.abs(x + a - 256) > 290 || Math.abs(y + b - 256) > 290) continue;
          g.beginPath();
          g.moveTo(x + a, y + b);
          g.quadraticCurveTo(x + a + 2, y + b - l * 0.6, x + a + l * 0.45, y + b - l);
          g.stroke();
        }
    }
  });
  t.wrapS = t.wrapT = RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/** Place for a fight in the open: the same sky, ground and plants, around the usual spot. */
export class Clearing {
  private readonly sky: Sky;
  private readonly garden: Garden;
  private readonly ground: Mesh<CircleGeometry, MeshBasicMaterial>;
  constructor(
    stage: Stage,
    private readonly rank: Rank,
    seed: number,
  ) {
    this.sky = new Sky(stage, rank, 0.016);
    const map = strokes();
    map.repeat.set(26, 26);
    const ground = (this.ground = new Mesh(
      new CircleGeometry(80, 48),
      new MeshBasicMaterial({ color: LANDS[rank].ground, map }),
    ));
    ground.rotation.x = -Math.PI / 2;
    stage.scene.add(ground);
    this.garden = new Garden(stage, this.sky.haze);
    const rng = new Rng(seed);
    const kinds = ['arbol', 'alto', 'roca', 'mata'] as const;
    this.garden.plant([
      ...Array.from({ length: 70 }, () => {
        const [a, d] = [rng.range(-1.45, 1.45), rng.range(8.5, 42)];
        const kind = rng.pick(kinds);
        return {
          x: Math.sin(a) * d,
          y: 0,
          z: -Math.cos(a) * d - 1,
          size: rng.range(0.8, 1.3),
          turn: rng.range(0, 6),
          bed: `${rank}:${kind}`,
        };
      }),
      ...Array.from({ length: 150 }, () => ({
        x: rng.range(-9, 9),
        y: 0,
        z: rng.range(-13, 3),
        size: rng.range(0.7, 1.3),
        turn: rng.range(0, 6),
        bed: `${rank}:hierba`,
      })),
    ]);
  }
  update(dt: number) {
    this.sky.update(dt, this.rank);
    this.ground.material.color.set(LANDS[this.rank].ground).multiply(TONE.value);
  }
  dispose() {
    this.sky.dispose();
    this.garden.dispose();
  }
}

/* ---------- towns ---------- */
const STYLES = [
  { wall: '#f4ead6', beam: '#8a5a3c', roof: '#3f78d8', stone: '#c3c6d4', lamp: '#ffd98a' },
  { wall: '#dfe8f4', beam: '#5d6f94', roof: '#f7fbff', stone: '#a9bdd8', lamp: '#8fe6ff' },
  { wall: '#f0cfa0', beam: '#7c4230', roof: '#c8402f', stone: '#d39a6c', lamp: '#ffb45c' },
  { wall: '#b9a6b4', beam: '#4a3544', roof: '#5b3f8a', stone: '#8a7a8c', lamp: '#ff9a4c' },
  { wall: '#d8dcb8', beam: '#4c5a44', roof: '#2f8f7a', stone: '#8fa592', lamp: '#b8ffb0' },
  { wall: '#c3b8ea', beam: '#3a2f70', roof: '#2b2358', stone: '#8f82cc', lamp: '#ff8fd0' },
];
const SIGNS: Partial<Record<House['kind'], [string, string]>> = {
  herrero: ['Herrero', '#ff9a4c'],
  alquimista: ['Alquimista', '#6fe0a0'],
  taberna: ['Taberna', '#ffd257'],
  hogar: ['Tu casa', '#ff9ac2'],
};
/** Roof with two slopes and the ridge along x. */
function gable(w: number, h: number, d: number): BufferGeometry {
  const [a, b, c, e]: V3[] = [
    [-w, 0, d],
    [w, 0, d],
    [w, 0, -d],
    [-w, 0, -d],
  ];
  const [l, r]: V3[] = [
    [-w * 0.86, h, 0],
    [w * 0.86, h, 0],
  ];
  const f = [a, b, r, a, r, l, c, e, l, c, l, r, e, a, l, b, c, r, a, e, c, a, c, b];
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(f.flat()), 3));
  g.computeVertexNormals();
  return g;
}
/** The four stones of the ruins. */
export const SYMBOLS = [
  { name: 'Sol', color: '#ffd257' },
  { name: 'Luna', color: '#b69cff' },
  { name: 'Nieve', color: '#8fe6ff' },
  { name: 'Llama', color: '#ff7a3c' },
];
export function label(text: string, color: string, size = 1): Sprite {
  const map = paint(512, (g) => {
    g.font = "400 78px 'Dela Gothic One', sans-serif";
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = 18;
    g.strokeStyle = '#0a0a18';
    g.strokeText(text, 256, 256, 480);
    g.fillStyle = color;
    g.fillText(text, 256, 256, 480);
  });
  const s = new Sprite(
    new SpriteMaterial({ map, transparent: true, depthWrite: false, fog: false }),
  );
  s.scale.setScalar(3.4 * size);
  return s;
}

function buildTown(t: Town, style: (typeof STYLES)[number], haze: Color): Rig {
  const skin = new Skin(style.lamp, 0.004);
  skin.u.uFog.value = haze;
  skin.u.uHaze = AIR;
  skin.u.uKey.value.set(0.4, 0.75, 0.5);
  const rig = new Rig(skin);
  rig.bone('all', null, [0, 0, 0]);
  const P = (color: string, metal = 0): Paint => ({ color, metal });
  const glow: Paint = { color: style.lamp, glow: 1, ink: false };
  const crate = (w: number, h: number, d: number) => facet(new BoxGeometry(w, h, d));

  for (const h of t.houses) {
    const [c, s] = [Math.cos(h.face), Math.sin(h.face)];
    const put = (
      g: BufferGeometry,
      p: Paint,
      [x, y, z]: V3,
      r: V3 = [0, 0, 0],
      k: number | V3 = 1,
    ) => {
      // Turned as a whole with the house.
      const q = new Quaternion()
        .setFromEuler(new Euler(0, h.face, 0))
        .multiply(new Quaternion().setFromEuler(new Euler(...r)));
      const e = new Euler().setFromQuaternion(q);
      rig.add('all', g, p, {
        p: [h.x - t.x + x * c + z * s, y, h.z - t.z - x * s + z * c],
        r: [e.x, e.y, e.z],
        s: k,
      });
    };
    if (h.kind === 'torre') {
      put(
        facet(
          loft(
            [
              [0, 3.3, 3.3],
              [1.2, 3, 3],
              [15, 2.3, 2.3],
              [15.4, 3, 3],
              [17.4, 3, 3],
            ],
            10,
            1,
          ),
        ),
        P(style.stone),
        [0, 0, 0],
      );
      put(facet(new ConeGeometry(3.5, 7.5, 10)), P(style.roof), [0, 21.1, 0]);
      put(new OctahedronGeometry(0.7), glow, [0, 25.6, 0], [0, 0, 0], [0.8, 1.7, 0.8]);
      for (let i = 0; i < 4; i++)
        put(crate(0.6, 1.4, 0.2), glow, [0, 4 + i * 3.2, 2.95 - i * 0.17]);
      put(crate(1.5, 2.3, 0.3), P(style.beam), [0, 1.15, 3.05]);
      continue;
    }
    const tall = h.kind === 'taberna' ? 3.5 : 2.5;
    put(crate(h.w * 2.08, 0.5, h.d * 2.08), P(style.stone), [0, 0.25, 0]);
    put(crate(h.w * 2, tall, h.d * 2), P(style.wall), [0, tall / 2 + 0.2, 0]);
    for (const x of [-1, 1])
      put(crate(0.2, tall, 0.2), P(style.beam), [x * h.w * 0.97, tall / 2 + 0.2, h.d * 0.98]);
    put(crate(h.w * 2.05, 0.2, 0.16), P(style.beam), [0, tall + 0.1, h.d]);
    put(gable(h.w * 1.22, 2, h.d * 1.3), P(style.roof), [0, tall + 0.15, 0]);
    put(crate(0.45, 1.5, 0.45), P(style.stone), [h.w * 0.55, tall + 1.5, -h.d * 0.3]);
    put(crate(1, 1.8, 0.14), P(style.beam), [0, 1.05, h.d]);
    put(crate(0.12, 0.12, 0.1), P('#ffd257', 1), [0.32, 1.05, h.d + 0.1]);
    for (const x of [-1, 1]) {
      put(crate(0.78, 0.86, 0.12), P(style.beam), [x * h.w * 0.62, 1.65, h.d]);
      put(crate(0.6, 0.68, 0.16), glow, [x * h.w * 0.62, 1.65, h.d]);
      if (tall > 3) put(crate(0.6, 0.6, 0.16), glow, [x * h.w * 0.4, 3, h.d]);
    }
    const sign = SIGNS[h.kind];
    if (!sign) continue;
    // Awning and a lamp of its colour, to tell the shops from the houses.
    put(crate(h.w * 1.7, 0.12, 1.15), P(sign[1]), [0, 2.28, h.d + 0.5], [0.3, 0, 0]);
    for (const x of [-1, 1]) {
      put(crate(0.1, 2.1, 0.1), P(style.beam), [x * h.w * 0.8, 1.05, h.d + 0.95]);
      put(
        ball(0),
        { color: sign[1], glow: 1, ink: false },
        [x * h.w * 0.8, 2.3, h.d + 1],
        [0, 0, 0],
        0.14,
      );
    }
    if (h.kind === 'herrero') {
      put(crate(0.5, 0.45, 0.4), P('#5a5a6a', 1), [h.w + 0.55, 0.23, h.d]);
      put(crate(0.95, 0.24, 0.42), P('#7a7a8e', 1), [h.w + 0.55, 0.55, h.d]);
    } else
      for (const x of [0.5, 1])
        put(
          loft(
            [
              [0, 0.26, 0.26],
              [0.35, 0.34, 0.34],
              [0.7, 0.26, 0.26],
            ],
            9,
            2,
          ),
          P(h.kind === 'taberna' ? '#a8713f' : '#4f9c8a'),
          [h.w + 0.3, 0, h.d - x],
        );
  }

  // Wall in short straight pieces, with battlements.
  const n = Math.round((Math.PI * 2 * t.r) / 3);
  const gap = (a: number) =>
    Math.min(...t.gates.map((g) => Math.abs(Math.atan2(Math.sin(a - g), Math.cos(a - g))))) * t.r;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    if (gap(a) < 3.7) continue;
    const at = (r: number, y: number, off = 0): V3 => [
      Math.sin(a) * r + Math.cos(a) * off,
      y,
      Math.cos(a) * r - Math.sin(a) * off,
    ];
    rig.add('all', crate(3.15, 2.7, 0.9), P(style.stone), { p: at(t.r, 1.35), r: [0, a, 0] });
    for (const k of [-0.8, 0.8])
      rig.add('all', crate(0.85, 0.6, 1), P(style.stone), { p: at(t.r, 2.95, k), r: [0, a, 0] });
  }
  for (const g of t.gates)
    for (const s of [-1, 1]) {
      const a = g + (s * 3.35) / t.r;
      const [x, z] = [Math.sin(a) * t.r, Math.cos(a) * t.r];
      rig.add('all', facet(new CylinderGeometry(0.95, 1.15, 4.2, 8)), P(style.stone), {
        p: [x, 2.1, z],
      });
      rig.add('all', facet(new ConeGeometry(1.35, 1.9, 8)), P(style.roof), { p: [x, 5.1, z] });
      rig.add('all', ball(0), glow, {
        p: [Math.sin(a) * (t.r + 1.1), 3.2, Math.cos(a) * (t.r + 1.1)],
        s: 0.22,
      });
    }

  // Travel crystal in the middle of the square.
  rig.add('all', facet(new CylinderGeometry(1.3, 1.5, 0.4, 8)), P(style.stone), { p: [0, 0.2, 0] });
  rig.add('all', facet(new CylinderGeometry(0.9, 1.1, 0.4, 8)), P(style.stone), {
    p: [0, 0.55, 0],
  });
  rig.add(
    'all',
    new OctahedronGeometry(0.8),
    { color: '#3fa8f0', glow: 0.4, metal: 1 },
    {
      p: [0, 2.4, 0],
      s: [0.75, 1.7, 0.75],
    },
  );
  for (let i = 0; i < 4; i++)
    rig.add(
      'all',
      new OctahedronGeometry(0.2),
      { color: '#bdeaff', glow: 1 },
      {
        p: [Math.cos(i * 1.57) * 0.95, 1.6 + (i % 2) * 0.8, Math.sin(i * 1.57) * 0.95],
        s: [0.8, 1.6, 0.8],
      },
    );
  rig.bake();
  return rig;
}

/* ---------- the world ---------- */
/** Land, sky, towns and rifts. Creatures and people belong to the screen. */
export class RealmWorld {
  private readonly sky: Sky;
  private readonly garden: Garden;
  private readonly land: { m: Mesh; x: number; z: number }[] = [];
  private readonly towns: { rig?: Rig; signs: Sprite[]; seal?: Mesh }[] = TOWNS.map(() => ({
    signs: [],
  }));
  private readonly rifts = new Map<string, Group>();
  private readonly swirl: ShaderMaterial[] = [];
  private readonly water: Mesh<PlaneGeometry, MeshBasicMaterial>;
  private planted: At = { x: 1e9, z: 0 };
  private soil!: MeshBasicMaterial;
  private squares: { m: MeshBasicMaterial; c: Color }[] = [];
  private readonly spots = sites().map((s) => ({ s, rig: undefined as Rig | undefined }));
  /** Crystals over the stones of the ruins, by ruin and stone. */
  private readonly gems = new Map<string, Mesh<OctahedronGeometry, MeshBasicMaterial>>();
  private readonly names: { s: Sprite; at: At }[] = [];
  private litter: { x: number; z: number; bed: string; seed: number; key: string }[] = [];
  private readonly pool = new Color(LANDS[0].water);
  private time = 0;

  constructor(
    private readonly stage: Stage,
    at: At,
  ) {
    this.sky = new Sky(stage, regionAt(at.x, at.z), 0.0125);
    this.garden = new Garden(stage, this.sky.haze);
    this.ground();
    const map = paint(256, (g) => {
      g.fillStyle = '#dcdcdc';
      g.fillRect(0, 0, 256, 256);
      g.strokeStyle = '#fff';
      g.lineWidth = 5;
      g.lineCap = 'round';
      const rng = new Rng(4);
      for (let i = 0; i < 16; i++) {
        const [x, y, l] = [rng.range(20, 190), rng.range(16, 240), rng.range(18, 46)];
        g.beginPath();
        g.moveTo(x, y);
        g.quadraticCurveTo(x + l / 2, y - 9, x + l, y);
        g.stroke();
      }
    });
    map.wrapS = map.wrapT = RepeatWrapping;
    map.repeat.set(120, 120);
    this.water = new Mesh(
      new PlaneGeometry(SPAN, SPAN),
      new MeshBasicMaterial({ map, color: LANDS[0].water, transparent: true, opacity: 0.86 }),
    );
    this.water.rotation.x = -Math.PI / 2;
    this.water.position.y = WATER;
    stage.scene.add(this.water);
  }

  private ground() {
    const h = heights();
    const half = SPAN / 2;
    const map = strokes();
    const mat = (this.soil = new MeshBasicMaterial({ vertexColors: true, map }));
    const tones = LANDS.map((l) => [new Color(l.ground), new Color(l.shade), new Color(l.path)]);
    const at = (i: number, j: number) =>
      h[Math.max(0, Math.min(SIDE - 1, j)) * SIDE + Math.max(0, Math.min(SIDE - 1, i))];
    const col = new Float32Array(SIDE * SIDE * 3);
    const zone = new Uint8Array(SIDE * SIDE);
    for (let j = 0; j < SIDE; j++)
      for (let i = 0; i < SIDE; i++)
        zone[j * SIDE + i] = regionAt(i * STEP - half, j * STEP - half);
    const lim = (v: number) => Math.max(0, Math.min(SIDE - 1, v));
    const c = new Color();
    for (let j = 0; j < SIDE; j++)
      for (let i = 0; i < SIDE; i++) {
        const [x, z] = [i * STEP - half, j * STEP - half];
        // Slopes away from the sun, and patches, take the darker tone.
        const slope = (at(i - 1, j) - at(i + 1, j)) * 0.3 + (at(i, j - 1) - at(i, j + 1)) * 0.45;
        const patch = Math.sin(x * 0.19 + Math.sin(z * 0.11) * 2) * Math.sin(z * 0.23 + x * 0.05);
        const dark = slope < -0.28 || patch > 0.62 ? 1 : slope < -0.1 || patch > 0.5 ? 0.5 : 0;
        const road = 1 - Math.min(1, Math.max(0, (roadGap(x, z) - 1.6) / 1.2));
        c.setRGB(0, 0, 0);
        // A few samples around soften the borders between lands.
        for (const [a, b] of [
          [0, 0],
          [2, 1],
          [-2, -1],
          [1, -2],
          [-1, 2],
        ]) {
          const [g, s, p] = tones[zone[lim(j + b) * SIDE + lim(i + a)]];
          const mix = (k: 'r' | 'g' | 'b') =>
            (g[k] + (s[k] - g[k]) * dark) * (1 - road) + p[k] * road;
          c.r += mix('r') / 5;
          c.g += mix('g') / 5;
          c.b += mix('b') / 5;
        }
        const wet = h[j * SIDE + i] < WATER + 0.3 ? 0.72 : 1;
        col.set([c.r * wet, c.g * wet, c.b * wet], (j * SIDE + i) * 3);
      }
    const N = 17;
    for (let a = 0; a < SIDE - 1; a += N)
      for (let b = 0; b < SIDE - 1; b += N) {
        const pos: number[] = [];
        const uv: number[] = [];
        const tint: number[] = [];
        const idx: number[] = [];
        for (let j = 0; j <= N; j++)
          for (let i = 0; i <= N; i++) {
            const k = (b + j) * SIDE + a + i;
            const [x, z] = [(a + i) * STEP - half, (b + j) * STEP - half];
            pos.push(x, h[k], z);
            uv.push(x / 5, -z / 5);
            tint.push(col[k * 3], col[k * 3 + 1], col[k * 3 + 2]);
            if (i === N || j === N) continue;
            const q = j * (N + 1) + i;
            idx.push(q, q + N + 1, q + 1, q + 1, q + N + 1, q + N + 2);
          }
        const g = new BufferGeometry();
        g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
        g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
        g.setAttribute('color', new BufferAttribute(new Float32Array(tint), 3));
        g.setIndex(idx);
        const m = new Mesh(g, mat);
        this.stage.scene.add(m);
        this.land.push({ m, x: (a + N / 2) * STEP - half, z: (b + N / 2) * STEP - half });
      }
  }

  /** Plants, ore, fish and pages in reach, among the rest of what grows. */
  setLitter(list: Source[], sheets: number[]) {
    const next = [
      ...list.map((s) => ({
        x: s.x,
        z: s.z,
        seed: s.seed,
        key: s.key,
        bed: 'x:' + bedOf(s),
      })),
      ...sheets.map((i) => ({
        x: pages()[i].x,
        z: pages()[i].z,
        seed: i,
        bed: 'x:pagina',
        key: 'n' + i,
      })),
    ];
    const id = (l: typeof next) => l.map((x) => x.bed + x.x).join();
    if (id(next) === id(this.litter)) return;
    this.litter = next;
    this.planted = { x: 1e9, z: 0 };
  }
  private held: { o: Group; key: string; shake: number; fall: number; dir: number; up: boolean }[] =
    [];
  /** Takes a tree, a rock or a vein out of the rows, to work on it. */
  lift(p: Prop | Source) {
    const tree = 'size' in p;
    const bed = tree ? `${p.region}:${p.kind}` : 'x:' + bedOf(p);
    const o = this.garden.single(bed);
    o.position.set(p.x, heightAt(p.x, p.z) - (tree ? 0.06 : 0), p.z);
    o.rotation.order = 'YXZ';
    o.scale.setScalar(tree ? p.size : 1);
    // The turn goes inside, so that it leans towards where it is told.
    o.children.forEach((c) => (c.rotation.y = tree ? p.turn : p.seed % 6));
    this.stage.scene.add(o);
    this.held.push({
      o,
      key: p.key,
      shake: 0,
      fall: -1,
      dir: 0,
      up: tree && stuffOf(p) === 'madera',
    });
    this.replant();
  }
  /** A blow on it. */
  knock(key: string, dir: number) {
    const h = this.held.find((x) => x.key === key);
    if (h) [h.shake, h.dir] = [1, dir];
  }
  /** The last one: trunks fall away from the hunter, stones break. */
  fell(key: string, dir: number) {
    const h = this.held.find((x) => x.key === key);
    if (h) [h.fall, h.dir] = [0, dir];
    this.replant();
  }
  replant() {
    this.planted = { x: 1e9, z: 0 };
  }
  private work(dt: number) {
    this.held = this.held.filter((h) => {
      h.shake = Math.max(0, h.shake - dt * 3.2);
      const s = Math.sin(h.shake * 26) * h.shake;
      h.o.rotation.y = h.dir;
      h.o.rotation.x = s * (h.up ? 0.05 : 0.035);
      if (h.fall < 0) return true;
      h.fall += dt;
      if (h.up) {
        h.o.rotation.x = Math.min(1.5, 1.9 * h.fall ** 2.6);
        if (h.fall > 1.25) h.o.position.y -= dt * 1.6;
      } else {
        h.o.scale.multiplyScalar(Math.max(0, 1 - dt * 14));
      }
      if (h.fall < (h.up ? 2.1 : 0.3)) return true;
      h.o.removeFromParent();
      return false;
    });
  }
  /** Lights the crystals of a ruin that have been touched. */
  light(s: Site, on: number[]) {
    for (let i = 0; i < 4; i++) {
      const g = this.gems.get(siteKey(s) + i);
      g?.material.color.set(SYMBOLS[i].color).multiplyScalar(on.includes(i) ? 1.5 : 0.42);
      g?.scale.setScalar(on.includes(i) ? 1.35 : 1);
    }
  }
  private erect(s: Site): Rig {
    const land = LANDS[s.rank];
    const skin = new Skin('#ffe6a8', 0.004);
    skin.u.uFog.value = this.sky.haze;
    skin.u.uHaze = AIR;
    skin.u.uKey.value.set(0.4, 0.75, 0.5);
    const rig = new Rig(skin);
    rig.bone('all', null, [0, 0, 0]);
    const y0 = heightAt(s.x, s.z);
    const P = (color: string, metal = 0): Paint => ({ color, metal });
    const [stone, wood] = ['#aeb2c4', '#7c5a44'];
    const box = (w: number, h: number, d: number) => facet(new BoxGeometry(w, h, d));
    if (s.kind === 'mirador') {
      rig.add(
        'all',
        facet(
          loft(
            [
              [-1, 2, 2],
              [1.4, 1.75, 1.75],
              [11, 1.2, 1.2],
            ],
            9,
            2,
          ),
        ),
        P(stone),
      );
      rig.add('all', facet(new CylinderGeometry(2.3, 1.5, 0.8, 9)), P(wood), { p: [0, 11.2, 0] });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        rig.add('all', box(0.22, 2.4, 0.22), P(wood), {
          p: [Math.sin(a) * 1.9, 12.7, Math.cos(a) * 1.9],
        });
        rig.add(
          'all',
          box(0.5, 0.9, 0.12),
          { color: '#ffe6a8', glow: 1, ink: false },
          { p: [Math.sin(a) * 1.45, 5 + (i % 3) * 1.6, Math.cos(a) * 1.45], r: [0, a, 0] },
        );
      }
      rig.add('all', facet(new ConeGeometry(2.9, 2.6, 9)), P('#e8503f'), { p: [0, 15.2, 0] });
      rig.add(
        'all',
        new OctahedronGeometry(0.75),
        { color: '#ffd257', glow: 1 },
        { p: [0, 12.9, 0], s: [0.8, 1.4, 0.8] },
      );
      rig.add('all', box(1.2, 2.2, 0.5), P(wood), {
        p: [Math.sin(s.face) * 1.75, 1, Math.cos(s.face) * 1.75],
        r: [0, s.face, 0],
      });
    } else if (s.kind === 'ruina') {
      rig.add('all', facet(new CylinderGeometry(6.2, 6.8, 1.4, 14)), P(land.shade), {
        p: [0, -0.62, 0],
      });
      rig.add('all', facet(new CylinderGeometry(3.2, 3.4, 0.2, 14)), P(stone), { p: [0, 0.12, 0] });
      rig.add('all', box(1.1, 1.2, 0.5), P(stone), { p: [0, 0.6, 0], r: [0, s.face, 0] });
      rig.add(
        'all',
        box(0.9, 0.06, 0.6),
        { color: '#8ff0ff', glow: 1 },
        { p: [0, 1.25, 0], r: [0.3, s.face, 0] },
      );
      stonesOf(s).forEach((p, i) => {
        const [x, z] = [p.x - s.x, p.z - s.z];
        rig.add('all', box(1, 3, 0.7), P(stone), {
          p: [x, 1.4, z],
          r: [0.03, s.face + 0.9 + i * 1.5, 0.04 * (i - 1.5)],
        });
        const g = new Mesh(new OctahedronGeometry(0.42), new MeshBasicMaterial({ fog: false }));
        g.position.set(p.x, y0 + 3.6, p.z);
        this.gems.set(siteKey(s) + i, g);
        const l = label(SYMBOLS[i].name, SYMBOLS[i].color, 0.75);
        l.position.set(p.x, y0 + 4.4, p.z);
        this.names.push({ s: l, at: s });
        this.stage.scene.add(g, l);
      });
      // Broken columns, further out.
      for (let i = 0; i < 5; i++) {
        const a = s.face + i * 1.27;
        const h = 0.8 + ((i * 7) % 4) * 0.7;
        rig.add('all', facet(new CylinderGeometry(0.42, 0.5, h, 8)), P(stone), {
          p: [Math.sin(a) * 6, h / 2 - 0.1, Math.cos(a) * 6],
          r: [0.06 * i, 0, 0.05],
        });
      }
    } else {
      const [fx, fz] = [Math.sin(s.face), Math.cos(s.face)];
      s.blocks.forEach((b, i) =>
        rig.add('all', facet(new IcosahedronGeometry(1, 1)), P(i % 2 ? land.shade : stone), {
          p: [b.x - s.x, i === 2 ? 1.5 : 0.7, b.z - s.z],
          s: i === 2 ? [2.7, 2.3, 2.2] : [1.6, 2, 1.6],
          r: [0.3, i * 2, 0.2],
        }),
      );
      rig.add(
        'all',
        new CircleGeometry(1.15, 18),
        { color: '#000000', ink: false },
        { p: [fx * 1.98, 1.15, fz * 1.98], r: [-0.08, s.face, 0], s: [1, 1.35, 1] },
      );
      for (const k of [-1, 1])
        rig.add(
          'all',
          spike(0.9, 0.16),
          { color: '#7fd4ff', glow: 1 },
          { p: [fx * 2.3 + fz * k * 1.5, -0.1, fz * 2.3 - fx * k * 1.5], r: [0.2, 0, 0.3 * k] },
        );
    }
    rig.bake();
    rig.root.position.set(s.x, y0, s.z);
    this.stage.scene.add(rig.root);
    if (s.kind === 'ruina') this.light(s, []);
    return rig;
  }

  /** Rifts still open, each with its column of light. */
  setRifts(list: Rift[]) {
    for (const r of list) {
      if (this.rifts.has(r.key)) continue;
      const g = this.tear(RANK_COLORS[r.rank]);
      g.position.set(r.x, heightAt(r.x, r.z), r.z);
      this.stage.scene.add(g);
      this.rifts.set(r.key, g);
    }
    for (const [k, g] of this.rifts)
      if (!list.some((r) => r.key === k)) {
        const gone = (g.getObjectByName('door') as Mesh).material as ShaderMaterial;
        this.swirl.splice(this.swirl.indexOf(gone), 1);
        gone.dispose();
        g.removeFromParent();
        this.rifts.delete(k);
      }
  }
  private tear(rank: string): Group {
    const g = new Group();
    const mat = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      uniforms: {
        t: { value: 0 },
        o: { value: 1 },
        c: { value: new Color('#2f8bff') },
        e: { value: new Color(rank) },
      },
      vertexShader: `varying vec2 u; void main(){ u=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `uniform float t,o; uniform vec3 c,e; varying vec2 u;
void main(){
  float r=length(u),a=atan(u.y,u.x);
  float edge=.86+.06*sin(a*7.+t*2.)+.04*sin(a*13.-t*3.);
  if(r>edge+.1) discard;
  float s=sin(a*3.+log(r+.04)*7.-t*2.6),k=smoothstep(-.1,.25,s)+smoothstep(.55,.7,s);
  vec3 q=mix(c*.10,c,k*.5)+vec3(.55,.8,1.)*smoothstep(.32,.0,r);
  float rim=smoothstep(edge-.16,edge-.05,r);
  q=mix(q,e*1.15+.15,rim);
  gl_FragColor=vec4(q,smoothstep(edge+.1,edge,r)*o);
}`,
    });
    this.swirl.push(mat);
    const door = new Mesh(new PlaneGeometry(3.4, 5), mat);
    door.position.y = 2.6;
    door.name = 'door';
    const beam = new Mesh(
      new CylinderGeometry(1.1, 1.5, 90, 16, 1, true),
      new MeshBasicMaterial({
        color: rank,
        transparent: true,
        opacity: 0.34,
        blending: AdditiveBlending,
        depthWrite: false,
        side: DoubleSide,
        fog: false,
      }),
    );
    beam.position.y = 45;
    beam.name = 'beam';
    const seal = new Mesh(
      new PlaneGeometry(7, 7),
      new MeshBasicMaterial({
        map: sigil(),
        color: rank,
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    );
    seal.rotation.x = -Math.PI / 2;
    seal.position.y = 0.3;
    seal.name = 'seal';
    g.add(door, beam, seal);
    return g;
  }

  /** `at` is the hunter; `build` allows one heavy thing to be made in this frame. */
  update(dt: number, at: At, build: boolean) {
    this.time += dt;
    this.work(dt);
    const rank = regionAt(at.x, at.z);
    this.sky.update(dt, rank);
    this.water.material.map!.offset.set(this.time * 0.012, this.time * 0.02);
    this.pool.lerp(new Color(LANDS[rank].water), 1 - Math.exp(-dt * 1.5));
    this.water.material.color.copy(this.pool).multiply(TONE.value);
    this.soil.color.copy(TONE.value);
    this.squares.forEach(({ m, c }) => m.color.copy(c).multiply(TONE.value));
    this.swirl.forEach((m) => (m.uniforms['t'].value = this.time));
    const cam = this.stage.camera.position;
    const eye = Math.hypot(cam.x - at.x, cam.y - heightAt(at.x, at.z) - 1, cam.z - at.z);
    this.garden.clear(eye);
    const hero = Math.hypot(cam.x - at.x, cam.z - at.z);
    for (const g of this.rifts.values()) {
      const door = g.getObjectByName('door') as Mesh;
      // One standing between the camera and the hunter turns to glass.
      const far = Math.hypot(cam.x - g.position.x, cam.z - g.position.z);
      const front = far < hero + 0.3 ? 0.16 : 1;
      const o = (door.material as ShaderMaterial).uniforms['o'];
      o.value += (front - o.value) * Math.min(1, dt * 8);
      // The column shows the way from afar, and would only dazzle up close.
      const gap = Math.hypot(at.x - g.position.x, at.z - g.position.z);
      const beam = g.getObjectByName('beam') as Mesh;
      (beam.material as MeshBasicMaterial).opacity =
        0.03 + 0.25 * Math.max(0, Math.min(1, (gap - 8) / 40));
      door.rotation.y = Math.atan2(cam.x - g.position.x, cam.z - g.position.z);
      g.getObjectByName('seal')!.rotation.z = this.time * 0.4;
    }
    for (const l of this.land) l.m.visible = Math.hypot(l.x - at.x, l.z - at.z) < 175;
    if (Math.hypot(at.x - this.planted.x, at.z - this.planted.z) > 3) {
      this.planted = { ...at };
      this.garden.plant([
        ...propsNear(at, 62)
          .filter((p) => GONE.has(p.key) || !this.held.some((h) => h.key === p.key))
          .map((p) => ({
            ...p,
            y: heightAt(p.x, p.z) - 0.06,
            bed: !GONE.has(p.key)
              ? `${p.region}:${p.kind}`
              : stuffOf(p) === 'madera'
                ? 'x:tocon'
                : 'x:cascote',
          })),
        ...this.blades(at),
        ...this.litter
          .filter((l) => !this.held.some((h) => h.key === l.key))
          .map((l) => ({
            ...l,
            y: l.bed === 'x:pesca' ? WATER + 0.05 : heightAt(l.x, l.z),
            size: 1,
            turn: l.seed % 6,
          })),
      ]);
    }
    for (const p of this.spots) {
      const far = Math.hypot(p.s.x - at.x, p.s.z - at.z);
      if (!p.rig && build && far < 110) {
        p.rig = this.erect(p.s);
        build = false;
      }
      if (!p.rig) continue;
      p.rig.root.visible = far < 170;
      p.rig.skin.u.uTime.value = this.time;
      p.rig.skin.u.uHole.value = eye;
    }
    for (const n of this.names) n.s.visible = Math.hypot(n.at.x - at.x, n.at.z - at.z) < 13;
    for (const g of this.gems.values()) g.rotation.y = this.time * 0.8;
    TOWNS.forEach((t, i) => {
      const s = this.towns[i];
      const far = Math.hypot(t.x - at.x, t.z - at.z);
      if (!s.rig && build && far < 120) this.raise(i);
      if (!s.rig) return;
      s.rig.root.visible = far < 160;
      s.rig.skin.u.uTime.value = this.time;
      s.rig.skin.u.uHole.value = eye;
      s.seal!.rotation.z = this.time * 0.25;
      s.signs.forEach((x) => (x.visible = far < 45));
    });
  }
  /** Grass around the feet; it has no substance. */
  private blades(at: At) {
    const out: Parameters<Garden['plant']>[0] = [];
    const [S, R] = [1.7, 14];
    for (let i = Math.floor((at.x - R) / S); i <= (at.x + R) / S; i++)
      for (let j = Math.floor((at.z - R) / S); j <= (at.z + R) / S; j++) {
        const k = hash(i + ':' + j);
        const x = (i + (k % 97) / 97) * S;
        const z = (j + (k % 89) / 89) * S;
        if (k % 5 === 0 || roadGap(x, z) < 2.4 || townAt(x, z, 1) >= 0) continue;
        const y = heightAt(x, z);
        if (y < WATER + 0.2) continue;
        out.push({
          x,
          y: y - 0.03,
          z,
          size: 0.7 + (k % 7) / 10,
          turn: k % 6,
          bed: `${regionAt(x, z)}:hierba`,
        });
      }
    return out;
  }
  private raise(i: number) {
    const t = TOWNS[i];
    const style = STYLES[i];
    const s = this.towns[i];
    s.rig = buildTown(t, style, this.sky.haze);
    s.rig.root.position.set(t.x, 0, t.z);
    this.stage.scene.add(s.rig.root);
    const map = surface(false, 60 + i);
    map.repeat.set(t.r / 2, t.r / 2);
    const square = new Mesh(
      new CircleGeometry(t.r, 48),
      new MeshBasicMaterial({ map, color: style.stone }),
    );
    square.rotation.x = -Math.PI / 2;
    square.position.set(t.x, 0.04, t.z);
    s.seal = new Mesh(
      new PlaneGeometry(7, 7),
      new MeshBasicMaterial({
        map: sigil(),
        color: '#4fc4ff',
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    );
    s.seal.rotation.x = -Math.PI / 2;
    s.seal.position.set(t.x, 0.07, t.z);
    this.squares.push({ m: square.material, c: new Color(style.stone) });
    this.stage.scene.add(square, s.seal);
    for (const h of t.houses) {
      const sign = SIGNS[h.kind];
      if (!sign) continue;
      const l = label(...sign);
      l.position.set(h.x, h.kind === 'taberna' ? 6.6 : 5.6, h.z);
      this.stage.scene.add(l);
      s.signs.push(l);
    }
  }
  /** Back from another screen, which is seen in plain light. */
  wake() {
    this.sky.fresh = true;
  }
  /** Soft light on the ground, for chests and the like. */
  halo(color: string, size: number): Mesh {
    const m = new Mesh(
      new PlaneGeometry(size, size),
      new MeshBasicMaterial({
        map: dot(),
        color,
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    );
    m.rotation.x = -Math.PI / 2;
    return m;
  }
  dispose() {
    this.sky.dispose();
    this.garden.dispose();
    this.spots.forEach((p) => p.rig?.dispose());
    this.towns.forEach((t) => t.rig?.dispose());
  }
}

/** The whole world seen from above, painted once for the map screen. */
export function chartOf(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const img = g.createImageData(size, size);
  const tones = LANDS.map((l) =>
    [l.ground, l.shade, l.path, l.water].map((h) =>
      [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)),
    ),
  );
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const [x, z] = [(i / size - 0.5) * SPAN, (j / size - 0.5) * SPAN];
      const far = Math.hypot(x, z);
      if (far > EDGE + 12) continue;
      const t = tones[regionAt(x, z)];
      const h = heightAt(x, z);
      const lit = heightAt(x - 2, z - 2) < h - 0.05;
      const p =
        far > EDGE + 1
          ? [70, 66, 92]
          : h < WATER
            ? t[3]
            : roadGap(x, z) < 2.6
              ? t[2]
              : t[lit ? 0 : 1];
      img.data.set([...p, 255], (j * size + i) * 4);
    }
  g.putImageData(img, 0, 0);
  return c;
}
