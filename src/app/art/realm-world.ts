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
  Mesh,
  MeshBasicMaterial,
  OctahedronGeometry,
  PlaneGeometry,
  Quaternion,
  RepeatWrapping,
  ShaderMaterial,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  Vector3,
} from 'three';
import { RANK_COLORS } from '../core/data';
import { Rank } from '../core/models';
import {
  GONE,
  stuffOf,
  At,
  Camp,
  CAMP,
  camps,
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
import { Rng } from '../core/rng';
import { surface } from './dungeon-world';
import { duskAt, hourAt, nightAt, Weather, weatherAt } from '../core/sky';
import { buildCamp } from './camp';
import { Fall } from './weather';
import { ball, bedOf, Garden, rowOf, WIND } from './flora';
import { AIR, facet, loft, Paint, Rig, Skin, TONE, spike, V3 } from './kit';
import { LANDS } from './lands';
import { Meadow } from './meadow';
import { level, QUALITY } from './quality';
import { casts, SHADE, SHADE_GLSL, Shade, SUN } from './shade';
import { paint, sigil, Stage } from './stage';

export { LANDS } from './lands';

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
/** How much grass grows in each region. */
const LUSH = [1, 0.3, 0.55, 1, 0.34, 0.72];
/** Extra wind of each weather, and how much sun it takes away. */
const GALE: Partial<Record<Weather, number>> = { lluvia: 0.6, nieve: 0.4, arena: 1.4, ceniza: 0.3 };
const GREY: Partial<Record<Weather, number>> = {
  lluvia: 0.7,
  nieve: 0.6,
  arena: 0.6,
  niebla: 0.8,
  ceniza: 0.4,
  esquirlas: 0.2,
};
/** The ground: colours of the land, strokes, and the shadows that fall on it. */
const soilOf = (map: CanvasTexture, haze: Color, times = 1) =>
  new ShaderMaterial({
    uniforms: { ...SHADE, map: { value: map }, fog: { value: haze }, k: AIR, tone: TONE },
    vertexShader: `attribute vec3 color; varying vec3 c,w; varying vec2 u; varying float d;
void main(){ c=color; u=uv*${times.toFixed(2)}; w=(modelMatrix*vec4(position,1.)).xyz; vec4 v=viewMatrix*vec4(w,1.); d=length(v.xyz); gl_Position=projectionMatrix*v; }`,
    fragmentShader: `uniform sampler2D map; uniform vec3 fog,tone; uniform float k; varying vec3 c,w; varying vec2 u; varying float d;
${SHADE_GLSL}
void main(){
  vec3 o=c*texture2D(map,u).rgb;
  o*=mix(vec3(1.),vec3(.5,.56,.8),shade(w,.05))*tone;
  float f=d*k; gl_FragColor=vec4(mix(o,fog,1.-exp(-f*f)),1.);
}`,
  });

/** Cells on each side of a piece of land, and metres at which it is still drawn. */
const TILE = 17;
const SEEN = 185;
/** The triangles of a piece, the same for all. */
function weave(): BufferAttribute {
  const idx: number[] = [];
  for (let j = 0; j < TILE; j++)
    for (let i = 0; i < TILE; i++) {
      const q = j * (TILE + 1) + i;
      idx.push(q, q + TILE + 1, q + 1, q + 1, q + TILE + 1, q + TILE + 2);
    }
  return new BufferAttribute(new Uint16Array(idx), 1);
}

/** Land, sky, towns and rifts. Creatures and people belong to the screen. */
export class RealmWorld {
  private readonly sky: Sky;
  private readonly garden: Garden;
  private readonly land = new Map<number, { m: Mesh; x: number; z: number }>();
  private readonly towns: { rig?: Rig; signs: Sprite[]; seal?: Mesh }[] = TOWNS.map(() => ({
    signs: [],
  }));
  private readonly rifts = new Map<string, Group>();
  private readonly swirl: ShaderMaterial[] = [];
  private readonly water: Mesh<PlaneGeometry, MeshBasicMaterial>;
  private planted: At = { x: 1e9, z: 0 };
  /** Where the camera looked when the last ones were planted. */
  private way = 0;
  private readonly sight = new Vector3();
  private soil!: ShaderMaterial;
  /** Colour of the ground and how much grows, point by point. */
  private readonly turf = new Uint8Array(SIDE * SIDE * 4);
  private meadow?: Meadow;
  private shade?: Shade;
  private readonly tents = camps().map((c) => ({ c, rig: undefined as Rig | undefined }));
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
    this.lay(at, 999);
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
    map.repeat.set(255, 255);
    this.water = new Mesh(
      new PlaneGeometry(SPAN, SPAN),
      new MeshBasicMaterial({ map, color: LANDS[0].water, transparent: true, opacity: 0.86 }),
    );
    this.water.rotation.x = -Math.PI / 2;
    this.water.position.y = WATER;
    stage.scene.add(this.water);
    this.tune();
  }
  /** Shadows and grass for what the phone can take. */
  tune() {
    const q = QUALITY[level()];
    this.shade?.dispose();
    this.shade = q.shadow ? new Shade(q.shadow, q.every, 30) : undefined;
    this.meadow?.dispose();
    this.meadow = new Meadow(this.stage, this.sky.haze, this.turf, q.grass, q.reach);
    this.stage.sharpness(q.pixels);
    this.replant();
  }
  /** Everything is in its place: light it. `feet` tread on the grass. */
  shine(dt: number, feet: [number, number, number, number][], at: At) {
    const now = Date.now();
    const night = nightAt(now);
    const { kind, k } = weatherAt(regionAt(at.x, at.z), now);
    const gale = 1 + (GALE[kind] ?? 0) * k;
    WIND.value.x += dt * (0.8 + gale * 0.4);
    WIND.value.y = gale;
    // The sun crosses the sky; low enough to draw long shadows at both ends.
    const day = ((hourAt(now) - 12) / 7) * 1;
    const side = Math.max(-1, Math.min(1, night > 0.5 ? 0.35 : day));
    this.aim.set(0.35 - side * 0.75, 0.85 - Math.abs(side) * 0.35, 0.5).normalize();
    SUN.value.lerp(this.aim, this.sunny ? 1 - Math.exp(-dt * 0.6) : 1).normalize();
    this.sunny = true;
    const cam = this.stage.camera.position;
    const y = heightAt(at.x, at.z);
    // What is behind the camera does not need grass nor shadows.
    const ahead = new Vector3(at.x - cam.x, 0, at.z - cam.z).normalize();
    const reach = QUALITY[level()].reach;
    this.meadow!.update(
      dt,
      new Vector3(at.x, y, at.z).addScaledVector(ahead, reach * 0.5),
      feet,
      gale,
    );
    const dim = GREY[kind] ? 1 - k * GREY[kind]! : 1;
    this.shade?.draw(
      this.stage.renderer,
      this.stage.scene,
      new Vector3(at.x, y, at.z).addScaledVector(ahead, 14),
      (1 - night * 0.35) * dim,
    );
  }
  private readonly aim = new Vector3();
  private sunny = false;

  /** Colours of the whole land. The land itself is built in pieces, as one gets near. */
  private ground() {
    const h = heights();
    const half = SPAN / 2;
    this.soil = soilOf(strokes(), this.sky.haze);
    const tones = LANDS.map((l) => [new Color(l.ground), new Color(l.shade), new Color(l.path)]);
    const lim = (v: number) => Math.max(0, Math.min(SIDE - 1, v));
    const at = (i: number, j: number) => h[lim(j) * SIDE + lim(i)];
    const zone = new Uint8Array(SIDE * SIDE);
    for (let j = 0; j < SIDE; j++)
      for (let i = 0; i < SIDE; i++)
        zone[j * SIDE + i] = regionAt(i * STEP - half, j * STEP - half);
    // Bare earth: around the places, and in the camps.
    const worn = new Map<number, number>();
    const tread = (p: At, r: number, k: number) => {
      const [a, b] = [Math.round((p.x + half) / STEP), Math.round((p.z + half) / STEP)];
      const n = Math.ceil(r / STEP);
      for (let j = b - n; j <= b + n; j++)
        for (let i = a - n; i <= a + n; i++) {
          const d = Math.hypot(i * STEP - half - p.x, j * STEP - half - p.z);
          if (d < r) worn.set(j * SIDE + i, k * Math.min(1, (r - d) / 3));
        }
    };
    sites().forEach((s) => tread(s, 6.5, 0.01));
    camps().forEach((c) => tread(c, CAMP + 3, 1));
    const spread = [0, 0, 2, 1, -2, -1, 1, -2, -1, 2];
    for (let j = 0; j < SIDE; j++)
      for (let i = 0; i < SIDE; i++) {
        const k = j * SIDE + i;
        const [x, z] = [i * STEP - half, j * STEP - half];
        // Slopes away from the sun, and patches, take the darker tone.
        const slope = (at(i - 1, j) - at(i + 1, j)) * 0.24 + (at(i, j - 1) - at(i, j + 1)) * 0.36;
        const patch = Math.sin(x * 0.19 + Math.sin(z * 0.11) * 2) * Math.sin(z * 0.23 + x * 0.05);
        const dark = slope < -0.28 || patch > 0.62 ? 1 : slope < -0.1 || patch > 0.5 ? 0.5 : 0;
        const trod = worn.get(k) ?? 0;
        const road = Math.max(trod, 1 - Math.min(1, Math.max(0, (roadGap(x, z) - 1.6) / 1.2)));
        let [r, g, b] = [0, 0, 0];
        // A few samples around soften the borders between lands.
        for (let n = 0; n < 10; n += 2) {
          const [m, s, p] = tones[zone[lim(j + spread[n + 1]) * SIDE + lim(i + spread[n])]];
          r += (m.r + (s.r - m.r) * dark) * (1 - road) + p.r * road;
          g += (m.g + (s.g - m.g) * dark) * (1 - road) + p.g * road;
          b += (m.b + (s.b - m.b) * dark) * (1 - road) + p.b * road;
        }
        const low = h[k];
        const wet = (low < WATER + 0.3 ? 0.72 : 1) * 51;
        const rank = zone[k];
        const bare = trod > 0 || road > 0.35 || low < WATER + 0.35 || townAt(x, z, 2.5) >= 0;
        const full = bare ? 0 : LUSH[rank] * (1 - road);
        const o = k * 4;
        this.turf[o] = r * wet;
        this.turf[o + 1] = g * wet;
        this.turf[o + 2] = b * wet;
        this.turf[o + 3] = rank * 32 + full * 28.8 + 0.5;
      }
  }
  /** Puts the nearest pieces of land that are missing, and takes away those left behind. */
  private lay(at: At, most: number) {
    const size = TILE * STEP;
    const half = SPAN / 2;
    for (const [k, l] of this.land) {
      const far = Math.hypot(l.x - at.x, l.z - at.z);
      l.m.visible = far < SEEN;
      if (far < SEEN + 70) continue;
      l.m.removeFromParent();
      l.m.geometry.dispose();
      this.land.delete(k);
    }
    const last = (SIDE - 1) / TILE - 1;
    const near = (v: number, d: number) =>
      Math.max(0, Math.min(last, Math.floor((v + half + d) / size)));
    const need: { a: number; b: number; far: number }[] = [];
    for (let a = near(at.x, -SEEN); a <= near(at.x, SEEN); a++)
      for (let b = near(at.z, -SEEN); b <= near(at.z, SEEN); b++) {
        if (this.land.has(a * 100 + b)) continue;
        const far = Math.hypot((a + 0.5) * size - half - at.x, (b + 0.5) * size - half - at.z);
        if (far < SEEN) need.push({ a, b, far });
      }
    need.sort((p, q) => p.far - q.far);
    for (const { a, b } of need.slice(0, most)) {
      const m = this.tile(a * TILE, b * TILE);
      const [x, z] = [(a + 0.5) * size - half, (b + 0.5) * size - half];
      this.stage.scene.add(m);
      this.land.set(a * 100 + b, { m, x, z });
    }
  }
  private tile(a: number, b: number): Mesh {
    const h = heights();
    const half = SPAN / 2;
    const n = TILE + 1;
    const pos = new Float32Array(n * n * 3);
    const uv = new Float32Array(n * n * 2);
    const tint = new Uint8Array(n * n * 3);
    for (let j = 0, q = 0; j < n; j++)
      for (let i = 0; i < n; i++, q++) {
        const k = (b + j) * SIDE + a + i;
        const [x, z] = [(a + i) * STEP - half, (b + j) * STEP - half];
        pos.set([x, h[k], z], q * 3);
        uv.set([x / 5, -z / 5], q * 2);
        tint.set(this.turf.subarray(k * 4, k * 4 + 3), q * 3);
      }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setAttribute('uv', new BufferAttribute(uv, 2));
    g.setAttribute('color', new BufferAttribute(tint, 3, true));
    g.setIndex((this.weave ??= weave()));
    return new Mesh(g, this.soil);
  }
  private weave?: BufferAttribute;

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
    const bed = tree ? rowOf(p) : 'x:' + bedOf(p);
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
    this.lay(at, this.land.size ? 2 : 999);
    // Only what is in view is planted, with room to spare on both sides, and what is at hand.
    const lens = this.stage.camera;
    const dir = lens.getWorldDirection(this.sight);
    const way = Math.atan2(dir.x, dir.z);
    const apart = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
    const wide = Math.atan(Math.tan((lens.fov * Math.PI) / 360) * lens.aspect) + 0.62;
    const seen = (p: At) =>
      Math.hypot(p.x - at.x, p.z - at.z) < 13 ||
      Math.hypot(p.x - cam.x, p.z - cam.z) < 9 ||
      apart(Math.atan2(p.x - cam.x, p.z - cam.z), way) < wide;
    if (
      Math.hypot(at.x - this.planted.x, at.z - this.planted.z) > 3 ||
      apart(way, this.way) > 0.3
    ) {
      this.planted = { ...at };
      this.way = way;
      this.garden.plant([
        ...propsNear(at, 62)
          .filter((p) => seen(p) && (GONE.has(p.key) || !this.held.some((h) => h.key === p.key)))
          .map((p) => ({
            ...p,
            y: heightAt(p.x, p.z) - 0.06,
            bed: !GONE.has(p.key)
              ? rowOf(p, Math.hypot(p.x - at.x, p.z - at.z) > QUALITY[level()].detail)
              : stuffOf(p) === 'madera'
                ? 'x:tocon'
                : 'x:cascote',
          })),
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
        casts(p.rig.root, p.rig.skin.ink);
        p.rig.skin.u.uShade.value = 0.5;
        build = false;
      }
      if (!p.rig) continue;
      p.rig.root.visible = far < 170;
      p.rig.skin.u.uTime.value = this.time;
      p.rig.skin.u.uHole.value = eye;
    }
    for (const p of this.tents) {
      const far = Math.hypot(p.c.x - at.x, p.c.z - at.z);
      if (!p.rig && build && far < 95) {
        p.rig = buildCamp(p.c, this.sky.haze);
        casts(p.rig.root, p.rig.skin.ink);
        p.rig.skin.u.uShade.value = 0.6;
        this.stage.scene.add(p.rig.root);
        build = false;
      } else if (p.rig && far > 220) {
        p.rig.dispose();
        p.rig = undefined;
      }
      if (!p.rig) continue;
      p.rig.root.visible = far < 170;
      p.rig.skin.u.uTime.value = this.time;
      p.rig.skin.u.uHole.value = eye;
      const f = p.rig.bones['fire'];
      f.scale.set(1, 1 + Math.sin(this.time * 9) * 0.12 + Math.sin(this.time * 15) * 0.08, 1);
      f.rotation.y = this.time * 1.4;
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
  private raise(i: number) {
    const t = TOWNS[i];
    const style = STYLES[i];
    const s = this.towns[i];
    s.rig = buildTown(t, style, this.sky.haze);
    casts(s.rig.root, s.rig.skin.ink);
    s.rig.skin.u.uShade.value = 0.5;
    s.rig.root.position.set(t.x, 0, t.z);
    this.stage.scene.add(s.rig.root);
    const map = surface(false, 60 + i);
    const disc = new CircleGeometry(t.r, 48);
    const c = new Color(style.stone);
    const n = disc.attributes['position'].count;
    disc.setAttribute(
      'color',
      new BufferAttribute(
        new Float32Array(n * 3).map((_, k) => [c.r, c.g, c.b][k % 3]),
        3,
      ),
    );
    const square = new Mesh(disc, soilOf(map, this.sky.haze, t.r / 2));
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
  dispose() {
    this.shade?.dispose();
    this.meadow?.dispose();
    this.sky.dispose();
    this.garden.dispose();
    this.land.forEach((l) => l.m.geometry.dispose());
    this.tents.forEach((p) => p.rig?.dispose());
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
  // Borders are looked up every few points; the rest, in each.
  const Q = 3;
  const wide = Math.ceil(size / Q);
  const zone = Array.from({ length: wide * wide }, (_, k) =>
    regionAt(
      (((k % wide) * Q) / size - 0.5) * SPAN,
      ((Math.floor(k / wide) * Q) / size - 0.5) * SPAN,
    ),
  );
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const [x, z] = [(i / size - 0.5) * SPAN, (j / size - 0.5) * SPAN];
      const far = Math.hypot(x, z);
      if (far > EDGE + 12) continue;
      const t = tones[zone[Math.floor(j / Q) * wide + Math.floor(i / Q)]];
      const h = heightAt(x, z);
      const lit = heightAt(x - 2, z - 2) < h - 0.05;
      const p =
        far > EDGE + 1
          ? [70, 66, 92]
          : h < WATER
            ? t[3]
            : roadGap(x, z) < 3.4
              ? t[2]
              : t[lit ? 0 : 1];
      img.data.set([...p, 255], (j * size + i) * 4);
    }
  g.putImageData(img, 0, 0);
  return c;
}
