import {
  Color,
  DataTexture,
  DataUtils,
  HalfFloatType,
  LinearFilter,
  LinearSRGBColorSpace,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  RedFormat,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  Vector2,
  WebGLRenderer,
} from 'three';
import {
  At,
  CAMP,
  camps,
  CELL,
  CRATER,
  EDGE,
  GLASS,
  heights,
  House,
  JUNGLE,
  landAt,
  PINES,
  Prop,
  propIn,
  rankOf,
  regionAt,
  roadGap,
  ROADS,
  SANDS,
  SIDE,
  Site,
  siteKey,
  sites,
  SPAN,
  STEP,
  stonesOf,
  TOWNS,
  WATER,
} from '../core/realm';
import { LANDS } from './lands';
import { sow } from './nature';
import { SIGNS, STYLES } from './town';

/** Middle of the view, in metres of the world, and points of the screen in each metre. */
export interface View {
  x: number;
  z: number;
  k: number;
}
/** Metres between two points of the painting of the ground. */
const GRID = 5;
const WIDE = Math.ceil(SPAN / GRID) + 1;
/** Closer than this every tree is drawn; farther, all of them at once. */
const CLOSE = 2.3;
const LEAFY = 2048;

let relief: DataTexture | undefined;
let ground: DataTexture | undefined;
let water: DataTexture | undefined;
/** All the trees of the world, painted a few rows at a time and kept for the next time. */
let woods: HTMLCanvasElement | undefined;
/** Rows still without trees, and the regions that were known when they were painted. */
let bare: number[] = [];
let known = '';
/** Region of each point, to know which ones are still in the clouds. */
let region: Uint8Array | undefined;
function survey() {
  if (relief) return;
  const h = heights();
  const half = new Uint16Array(h.length);
  for (let i = 0; i < h.length; i++) half[i] = DataUtils.toHalfFloat(h[i]);
  relief = new DataTexture(half, SIDE, SIDE, RedFormat, HalfFloatType);
  const [a, b] = [new Uint8Array(WIDE * WIDE * 4), new Uint8Array(WIDE * WIDE * 4)];
  region = new Uint8Array(WIDE * WIDE);
  const rgb = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const tones = LANDS.map((l) => ({ up: rgb(l.ground), low: rgb(l.shade), wet: rgb(l.water) }));
  for (let j = 0, k = 0; j < WIDE; j++)
    for (let i = 0; i < WIDE; i++, k++) {
      const [x, z] = [i * GRID - SPAN / 2, j * GRID - SPAN / 2];
      const t = tones[landAt(x, z)];
      region[k] = regionAt(x, z);
      const road = Math.max(0, 1 - roadGap(x, z) / 16);
      for (let n = 0; n < 3; n++) {
        a[k * 4 + n] = t.up[n];
        b[k * 4 + n] = t.wet[n];
      }
      b[k * 4 + 3] = road * 255;
    }
  ground = new DataTexture(a, WIDE, WIDE, RGBAFormat);
  water = new DataTexture(b, WIDE, WIDE, RGBAFormat);
  for (const t of [relief, ground, water]) {
    t.minFilter = t.magFilter = LinearFilter;
    t.needsUpdate = true;
  }
}

const PAPER = /* glsl */ `
precision highp float;
uniform vec2 at, span, dots; uniform float t; uniform sampler2D nMap, hMap, gMap, wMap; varying vec2 u;
const float HALF=${(SPAN / 2).toFixed(1)}, EDGE=${EDGE.toFixed(1)}, SEA=${WATER.toFixed(2)};
float cubic(vec2 p){
  // Smooth between the points where the height is known: no triangles to be seen.
  vec2 q=(p+HALF)/${STEP.toFixed(1)}, i=floor(q), f=q-i;
  vec2 a=(1.-f)*(1.-f)*(1.-f)/6., d=f*f*f/6., b=(4.-6.*f*f+3.*f*f*f)/6., c=1.-a-b-d;
  vec2 g0=a+b, g1=c+d, o0=i-1.+b/g0+.5, o1=i+1.+d/g1+.5; const float S=${SIDE.toFixed(1)};
  return mix(mix(texture2D(hMap,vec2(o1.x,o1.y)/S).r,texture2D(hMap,vec2(o0.x,o1.y)/S).r,g0.x),
             mix(texture2D(hMap,vec2(o1.x,o0.y)/S).r,texture2D(hMap,vec2(o0.x,o0.y)/S).r,g0.x),g0.y);
}
// Beyond the last mountain that can be climbed the range goes on, so that the sheet is full.
float peaks(vec2 p){
  vec2 q=mat2(.8,.6,-.6,.8)*p;
  float r=texture2D(nMap,q/1500.).b*.62+texture2D(nMap,p.yx/690.+.3).b*.3+texture2D(nMap,q/260.).r*.13;
  // Low hills first, and the highest far away.
  return 10.+(26.+170.*smoothstep(EDGE-10.,EDGE+260.,length(p)))*r;
}
float high(vec2 p){
  float r=length(p), k=smoothstep(EDGE-46.,EDGE-2.,r);
  float h=k<1.?cubic(clamp(p,-HALF+4.,HALF-4.)):0.;
  return k>0.?mix(min(h,40.-34.*k),peaks(p),k):h;
}
void main(){
  vec2 w=at+(u-.5)*vec2(span.x,-span.y);
  float px=span.x/dots.x, r=length(w);
  // No border to be seen: each land goes on into the hills until they turn to rock.
  float ragged=texture2D(nMap,w/520.).r*.6+texture2D(nMap,w/120.).g*.4;
  float out_=smoothstep(EDGE-6.,EDGE+90.,r-(ragged-.36)*190.*smoothstep(EDGE-60.,EDGE+20.,r));
  float past=smoothstep(EDGE-4.,EDGE+6.,r);
  float e=max(1.3,px*1.1), h=high(w);
  vec2 slope=vec2(high(w+vec2(e,0.))-h, high(w+vec2(0.,e))-h)/e;
  float boost=mix(1.5,2.6,smoothstep(.2,1.5,px))*mix(1.,.5,out_);
  vec3 n=normalize(vec3(-slope.x*boost,1.,-slope.y*boost));
  float lit=dot(n,normalize(vec3(-.62,.62,-.5)));
  // Borders of the lands, a little ragged.
  vec4 big=texture2D(nMap,w/310.), mid=texture2D(nMap,w/74.), fine=texture2D(nMap,w/15.), dust=texture2D(nMap,w/3.6);
  vec2 rag=w+(mid.rg-.5)*13.+(fine.rg-.5)*4., uv=(rag*min(1.,(EDGE-6.)/r)+HALF)/${GRID.toFixed(1)};
  uv=(uv+.5)/${WIDE.toFixed(1)};
  vec4 g=texture2D(gMap,uv), wet=texture2D(wMap,uv);
  float near=smoothstep(1.2,.12,px), seen=g.a;
  vec3 c=g.rgb;
  float white=smoothstep(.72,.86,min(c.r,min(c.g,c.b)));
  c*=.8+.24*big.r+.2*mid.g;
  c*=1.+(fine.g-.5)*.3*near+(dust.g-.5)*.34*smoothstep(.4,.06,px);
  c=mix(c,c*vec3(1.1,1.03,.84),smoothstep(.45,.8,mid.r)*.6*(1.-white));
  // Bare rock where it is steep, and higher ground is paler.
  float steep=smoothstep(.55,1.25,length(slope));
  c=mix(c,mix(vec3(.52,.48,.46),c,.35)*(.75+.5*fine.b),steep*(1.-white*.5));
  c*=1.+clamp(h,0.,20.)*.011;
  c=mix(c,c*vec3(1.07,1.02,.93)+.02,wet.a*wet.a*.5);
  // Woods on the slopes nobody walks.
  c=mix(c,c*mix(.5,1.,smoothstep(.42,.6,mix(fine.b*.55+dust.r*.45,mid.b*.6+big.g*.4,smoothstep(.5,1.3,px)))),smoothstep(EDGE-14.,EDGE+90.,r)*(1.-steep)*(1.-white)*.75);
  // The range all around.
  float snow=smoothstep(66.,92.,h+(mid.g-.5)*30.-steep*9.);
  vec3 rock=mix(vec3(.25,.31,.25),vec3(.43,.41,.46),smoothstep(26.,54.,h+(mid.r-.5)*22.))*(.8+.4*fine.g);
  rock=mix(rock,vec3(.9,.94,1.),snow);
  c=mix(c,rock,max(out_,smoothstep(20.,38.,h)*.85));
  c*=mix(vec3(.4,.43,.6),vec3(1.24,1.19,1.08),smoothstep(-.05,.98,lit));
  // Lines of the same height, like those of a good map.
  float gap=px<.32?2.:px<.8?5.:12.; float l=h/gap, wd=fwidth(l);
  float line=(1.-smoothstep(0.,1.25,abs(fract(l-.5)-.5)/max(wd,1e-4)))*smoothstep(.7,.25,wd);
  c*=1.-line*.17*(1.-out_)*step(SEA+.4,h);
  // Water: pale by the shore, with rings that come and go.
  float deep=SEA-h;
  if(deep>-.35 && past<.5){
    float wave=texture2D(nMap,w/26.+t*.006).g*.5+texture2D(nMap,w/17.-t*.008).b*.5;
    vec3 fire=vec3(smoothstep(.75,1.,wet.r));
    vec3 a=mix(wet.rgb*1.28+.06,wet.rgb*.66,smoothstep(0.,2.2,deep));
    a*=.88+.3*wave; a+=.2*smoothstep(.62,.8,wave)*near;
    a=mix(a,mix(vec3(.45,.06,.02),vec3(1.,.62,.18),smoothstep(.25,.75,wave)),fire);
    float ring=smoothstep(.75,1.,sin(deep*6.-t*1.1+mid.g*5.))*smoothstep(1.3,.0,deep);
    a+=ring*.2*(1.-fire);
    float shore=smoothstep(-.08,.1,deep);
    c=mix(c*mix(1.,.72,smoothstep(-.35,-.08,deep)),a,shore);
    c+=.4*smoothstep(.16,.0,abs(deep-.08))*(1.-fire)*mix(.35,1.,smoothstep(1.6,.5,px));
  }
  // Shadows of clouds that go by.
  float sky=texture2D(nMap,(w+vec2(t*5.,t*2.2))/760.).r*.6+texture2D(nMap,(w+vec2(t*6.,t*3.))/330.).r*.4;
  c*=1.-.2*smoothstep(.54,.72,sky)*smoothstep(.1,.6,px);
  // Lands nobody has looked at from a tower yet are under the clouds.
  vec2 d=w+vec2(t*3.,-t*1.6);
  float puff=texture2D(nMap,d/420.).r*.55+texture2D(nMap,d.yx/170.-t*.002).r*.3+texture2D(nMap,d/64.).g*.15;
  float hide=(1.-seen)*(1.-out_*.6);
  float grey=dot(c,vec3(.3,.5,.2));
  c=mix(c,mix(vec3(grey),c,.3)*vec3(.38,.43,.62),hide);
  c=mix(c,vec3(.34,.38,.55)+.42*(puff-.4),hide*smoothstep(.36,.66,puff)*.72);
  // And a sea of them where the world ends.
  float far=smoothstep(EDGE+120.,EDGE+520.,r+(puff-.5)*360.);
  c=mix(c,mix(vec3(.36,.42,.62),vec3(.86,.9,1.),smoothstep(.28,.74,puff)),far*.94);
  c=mix(vec3(dot(c,vec3(.3,.55,.15))),c,1.1);
  vec2 v=u-.5; c*=1.-dot(v,v)*.62;
  gl_FragColor=vec4(c,1.);
}`;

/** The world from the sky: relief and water below, and above it all that has been built. */
export class Chart {
  private readonly gl: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly eye = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly sheet: ShaderMaterial;
  private readonly plane: Mesh<PlaneGeometry, ShaderMaterial>;
  private readonly g: CanvasRenderingContext2D;
  private readonly stamps = new Map<string, HTMLCanvasElement>();
  private seen: boolean[] = [];
  private finds = new Set<string>();
  private wide = 1;
  private tall = 1;
  private dots = 1;
  private dirty = true;
  private rest = false;
  private last: View = { x: 0, z: 0, k: 0 };

  constructor(
    base: HTMLCanvasElement,
    private readonly top: HTMLCanvasElement,
  ) {
    survey();
    this.gl = new WebGLRenderer({ canvas: base, powerPreference: 'high-performance' });
    // The colours come out just as they are written.
    this.gl.outputColorSpace = LinearSRGBColorSpace;
    this.g = top.getContext('2d')!;
    if (!woods) {
      woods = document.createElement('canvas');
      woods.width = woods.height = LEAFY;
    }
    this.sheet = new ShaderMaterial({
      uniforms: {
        nMap: sow().nMap,
        hMap: { value: relief },
        gMap: { value: ground },
        wMap: { value: water },
        at: { value: new Vector2() },
        span: { value: new Vector2(1, 1) },
        dots: { value: new Vector2(1, 1) },
        t: { value: 0 },
      },
      vertexShader: `varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }`,
      fragmentShader: PAPER,
      depthTest: false,
    });
    this.plane = new Mesh(new PlaneGeometry(2, 2), this.sheet);
    this.plane.frustumCulled = false;
    this.scene.add(this.plane);
  }
  size(w: number, h: number) {
    [this.wide, this.tall] = [w, h];
    // On computers everything is drawn larger than it says.
    const box = this.top.getBoundingClientRect();
    const real = Math.max(1, Math.max(box.width, box.height) / Math.max(w, h));
    this.dots = Math.min(2, devicePixelRatio * real);
    this.gl.setPixelRatio(Math.min(1.5, this.dots));
    this.gl.setSize(w, h, false);
    this.top.width = Math.round(w * this.dots);
    this.top.height = Math.round(h * this.dots);
    this.dirty = true;
  }
  /** What is known: regions seen from their tower, and things already found. */
  reveal(seen: boolean[], finds: Set<string>) {
    this.finds = finds;
    if (seen.join() !== this.seen.join()) {
      this.seen = seen;
      const a = ground!.image.data as Uint8Array;
      for (let i = 0; i < region!.length; i++) a[i * 4 + 3] = seen[region![i]] ? 255 : 0;
      ground!.needsUpdate = true;
      if (seen.join() !== known) {
        known = seen.join();
        const rows = Math.floor(EDGE / CELL);
        bare = Array.from({ length: rows * 2 + 1 }, (_, i) => i - rows);
        woods!.getContext('2d')!.clearRect(0, 0, LEAFY, LEAFY);
      }
    }
    this.dirty = true;
  }
  draw(v: View, t: number) {
    const l = this.last;
    const still = !this.dirty && l.x === v.x && l.z === v.z && l.k === v.k;
    // With only water and clouds moving, every other frame is enough.
    this.rest = still && !this.rest;
    if (this.rest) return;
    const u = this.sheet.uniforms;
    u['at'].value.set(v.x, v.z);
    u['span'].value.set(this.wide / v.k, this.tall / v.k);
    this.gl.getDrawingBufferSize(u['dots'].value);
    u['t'].value = t;
    this.gl.render(this.scene, this.eye);
    if (bare.length) this.plant(v.z / CELL);
    if (still && !this.dirty) return;
    this.dirty = false;
    this.last = { ...v };
    this.over(v);
  }
  dispose() {
    this.plane.geometry.dispose();
    this.sheet.dispose();
    this.gl.dispose();
    this.gl.forceContextLoss();
    this.top.width = 1;
  }

  /* ---------- trees ---------- */
  private plant(from: number) {
    const g = woods!.getContext('2d')!;
    const s = LEAFY / SPAN;
    const until = performance.now() + 7;
    // Those one is looking at go first.
    bare.sort((a, b) => Math.abs(b - from) - Math.abs(a - from));
    while (bare.length && performance.now() < until) {
      const j = bare.pop()!;
      const half = Math.sqrt(Math.max(0, EDGE * EDGE - j * j * CELL * CELL));
      for (let i = Math.floor(-half / CELL); i <= half / CELL; i++) {
        const p = propIn(i, j);
        // Bushes would only be dust from so high.
        if (p && p.kind !== 'mata' && this.seen[rankOf(p.region)])
          this.stamp(g, p, (p.x + SPAN / 2) * s, (p.z + SPAN / 2) * s, s * 1.25);
      }
    }
    this.dirty = true;
  }
  private stamp(g: CanvasRenderingContext2D, p: Prop, x: number, y: number, k: number) {
    const reach = { arbol: 2.7, alto: 2.1, roca: 1.35, mata: 0.85 }[p.kind];
    const s = p.size * reach * k * (p.region === JUNGLE ? 1.25 : 1);
    // One in ten is in bloom.
    const n = p.region === 0 && p.turn > 5.65 ? 3 : Math.floor(p.turn * 0.477) % 3;
    g.drawImage(this.shape(p, n), x - s * 1.28, y - s * 1.28, s * 2.56, s * 2.56);
  }
  /** Tree, rock or crystal from above, with its shadow. Each one is painted only once. */
  private shape(p: Prop, n: number): HTMLCanvasElement {
    const { kind, region: land } = p;
    const key = kind + land + n;
    const old = this.stamps.get(key);
    if (old) return old;
    const c = document.createElement('canvas');
    c.width = c.height = 96;
    this.stamps.set(key, c);
    const g = c.getContext('2d')!;
    g.translate(48, 48);
    const base = new Color(LANDS[land].shade);
    const tone = (k: number, to = '#000000', by = 0) =>
      '#' + base.clone().multiplyScalar(k).lerp(new Color(to), by).getHexString();
    const blob = (r: number, bumps: number, color: string, dx = 0, dy = 0, cut = 0.12) => {
      g.beginPath();
      for (let i = 0; i <= 40; i++) {
        const a = (i / 40) * Math.PI * 2;
        const q = r * (1 - cut + cut * Math.abs(Math.sin((a * bumps) / 2 + n)));
        g.lineTo(dx + Math.cos(a) * q, dy + Math.sin(a) * q);
      }
      g.fillStyle = color;
      g.fill();
    };
    const star = (r: number, arms: number, color: string, dx: number, dy: number, deep: number) => {
      g.beginPath();
      for (let i = 0; i < arms * 2; i++) {
        const a = (i / arms) * Math.PI + n;
        const q = i % 2 ? r * deep : r;
        g.lineTo(dx + Math.cos(a) * q, dy + Math.sin(a) * q);
      }
      g.closePath();
      g.fillStyle = color;
      g.fill();
    };
    const crystal = land === 5 || land === GLASS;
    const burnt = land === 4 || land === CRATER;
    const shadow = 'rgba(12,16,34,.42)';
    if (kind === 'roca' || (kind === 'alto' && burnt)) {
      star(31, 6, shadow, 7, 8, 0.86);
      const k = burnt ? 0.62 : 1;
      const grey = new Color('#8d8a8c').lerp(base, 0.35).multiplyScalar(k);
      star(30, 6, '#' + grey.clone().multiplyScalar(0.62).getHexString(), 0, 0, 0.86);
      star(24, 6, '#' + grey.getHexString(), -3, -4, 0.84);
      star(12, 5, '#' + grey.clone().lerp(new Color('#ffffff'), 0.35).getHexString(), -8, -9, 0.8);
    } else if (crystal) {
      star(34, 5, shadow, 6, 8, 0.4);
      star(34, 5, '#5a4fa8', 0, 0, 0.42);
      star(27, 5, '#9d8ff0', -2, -2, 0.36);
      star(13, 4, '#efeaff', -4, -5, 0.35);
    } else if (land === SANDS && kind !== 'mata') {
      star(37, 7, shadow, 7, 9, 0.24);
      star(37, 7, '#3f7a3c', 0, 0, 0.26);
      star(28, 7, '#79b04e', -2, -2, 0.2);
      blob(5, 5, '#7a5430');
    } else if (kind === 'alto' && [0, 1, 6, PINES].includes(land)) {
      const cold = land === 1 || land === PINES;
      star(35, 9, shadow, 7, 9, 0.72);
      const tones = cold ? ['#2f5560', '#4a7a80', '#dfeaf2'] : ['#28512f', '#3d7440', '#6b9c50'];
      star(34, 9, tones[0], 0, 0, 0.74);
      star(24, 8, tones[1], -2, -3, 0.72);
      star(12, 7, tones[2], -4, -5, 0.68);
    } else {
      blob(36, 9, shadow, 7, 9);
      const rust = land === 2 ? '#b8862e' : burnt ? '#c2521e' : land === 1 ? '#9fc4c8' : '';
      const pink = n === 3;
      const mix = (k: number, by: number) =>
        tone(k, pink ? '#e889b0' : rust || '#000', pink ? 0.8 : rust ? 0.7 : by);
      const dim = (c: string, k: number) => '#' + new Color(c).multiplyScalar(k).getHexString();
      blob(36, 9, dim(mix(0.66, 0), pink || rust ? 0.72 : 1));
      blob(28, 8, mix(1, 0), -3, -4);
      blob(17, 7, tone(1.28, pink ? '#ffd0e2' : rust || '#d8f08a', pink ? 0.85 : 0.35), -7, -9);
      blob(6, 6, tone(1.4, '#ffffff', 0.4), -12, -14);
    }
    return c;
  }

  /* ---------- what people made ---------- */
  private over(v: View) {
    const { g, wide, tall } = this;
    const { k } = v;
    g.setTransform(this.dots, 0, 0, this.dots, 0, 0);
    g.clearRect(0, 0, wide, tall);
    g.lineCap = g.lineJoin = 'round';
    const X = (x: number) => (x - v.x) * k + wide / 2;
    const Y = (z: number) => (z - v.z) * k + tall / 2;
    const inView = (p: At, r: number) =>
      Math.abs(p.x - v.x) < wide / 2 / k + r && Math.abs(p.z - v.z) < tall / 2 / k + r;
    this.roads(X, Y, k);
    TOWNS.forEach((t, n) => {
      if (inView(t, t.r + 6)) this.town(n, X, Y, k);
    });
    if (k > 0.9)
      for (const c of camps())
        if (this.seen[c.rank] && inView(c, CAMP * 2)) {
          for (const f of c.fence) this.dot(X(f.x), Y(f.z), Math.max(1.2, 0.55 * k), '#5a3a22');
          for (const t of c.tents) this.tent(X(t.x), Y(t.z), 2 * k, t.face);
          this.dot(X(c.x), Y(c.z), 0.9 * k, '#ff9a3c');
        }
    if (k < CLOSE) {
      const s = SPAN * k;
      g.imageSmoothingQuality = 'high';
      // From very far they are only a shade on the ground.
      g.globalAlpha = Math.max(0.35, Math.min(1, k * 0.9));
      g.drawImage(woods!, X(-SPAN / 2), Y(-SPAN / 2), s, s);
      g.globalAlpha = 1;
    } else
      for (
        let j = Math.floor((v.z - tall / 2 / k) / CELL) - 1;
        j <= (v.z + tall / 2 / k) / CELL + 1;
        j++
      )
        for (
          let i = Math.floor((v.x - wide / 2 / k) / CELL) - 1;
          i <= (v.x + wide / 2 / k) / CELL + 1;
          i++
        ) {
          const p = propIn(i, j);
          if (p && this.seen[rankOf(p.region)]) this.stamp(g, p, X(p.x), Y(p.z), k);
        }
    if (k > 0.9) for (const s of sites()) if (inView(s, 12) && this.knows(s)) this.site(s, X, Y, k);
  }
  private knows(s: Site) {
    return s.kind === 'cueva' ? this.finds.has(siteKey(s)) : this.seen[s.rank];
  }
  private dot(x: number, y: number, r: number, c: string) {
    this.g.beginPath();
    this.g.arc(x, y, r, 0, 7);
    this.g.fillStyle = c;
    this.g.fill();
  }
  private roads(X: (x: number) => number, Y: (z: number) => number, k: number) {
    const { g } = this;
    const lines = [0, 1].map(() => new Path2D());
    for (const road of ROADS)
      for (let i = 1; i < road.length; i++) {
        const [a, b] = [road[i - 1], road[i]];
        const p = lines[this.seen[regionAt(a.x, a.z)] ? 1 : 0];
        p.moveTo(X(a.x), Y(a.z));
        p.lineTo(X(b.x), Y(b.z));
      }
    const w = Math.max(2.4, 4.4 * k);
    g.strokeStyle = 'rgba(214,220,244,.42)';
    g.lineWidth = Math.max(1.6, w * 0.5);
    g.setLineDash([w * 1.4, w * 1.8]);
    g.stroke(lines[0]);
    g.setLineDash([]);
    for (const [c, l] of [
      ['rgba(60,38,24,.62)', w + Math.max(1.6, k)],
      ['#d9b98a', w],
      ['rgba(255,236,196,.5)', w * 0.42],
    ] as const) {
      g.strokeStyle = c;
      g.lineWidth = l;
      g.stroke(lines[1]);
    }
  }
  private tent(x: number, y: number, r: number, face: number) {
    const { g } = this;
    g.save();
    g.translate(x, y);
    g.rotate(-face);
    g.fillStyle = '#7c3a28';
    g.fillRect(-r, -r, r * 2, r * 2);
    g.fillStyle = '#d9a55a';
    g.fillRect(-r, -r, r, r * 2);
    g.restore();
  }
  private town(n: number, X: (x: number) => number, Y: (z: number) => number, k: number) {
    const { g } = this;
    const t = TOWNS[n];
    const s = STYLES[n];
    const [x, y] = [X(t.x), Y(t.z)];
    const paved = new Color(s.stone).multiplyScalar(0.78);
    this.dot(x + k * 1.4, y + k * 1.8, (t.r + 1) * k, 'rgba(12,16,34,.35)');
    this.dot(x, y, t.r * k, '#' + paved.getHexString());
    if (k > 2.2) {
      g.lineWidth = 0.14 * k;
      g.strokeStyle = 'rgba(24,20,48,.2)';
      // Cobbles, in rings around the crystal.
      for (let q = 3; q < t.r - 1; q += 1.7) {
        g.setLineDash([1.5 * k, 0.35 * k]);
        g.lineDashOffset = q * 7;
        g.beginPath();
        g.arc(x, y, q * k, 0, 7);
        g.stroke();
      }
      g.setLineDash([]);
    }
    // Streets in circles, paler than the rest.
    g.strokeStyle = 'rgba(255,248,226,.24)';
    for (const r of [t.rings[0] * 0.5, t.rings[0] + 6]) {
      if (r > t.r) continue;
      g.lineWidth = 3.4 * k;
      g.beginPath();
      g.arc(x, y, r * k, 0, 7);
      g.stroke();
    }
    for (const a of t.gates) {
      g.lineWidth = 4 * k;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.sin(a) * t.r * k, y + Math.cos(a) * t.r * k);
      g.stroke();
    }
    // Wall, with a tower on each side of the way in.
    const gates = t.gates
      .map((a) => (Math.PI / 2 - a + Math.PI * 4) % (Math.PI * 2))
      .sort((a, b) => a - b);
    const gap = 3.2 / t.r;
    for (const [c, w] of [
      ['#2c2a3c', Math.max(2.6, 2.4 * k)],
      [s.stone, Math.max(1.3, 1.5 * k)],
    ] as const) {
      g.strokeStyle = c;
      g.lineWidth = w;
      gates.forEach((a, i) => {
        const b = gates[i + 1] ?? gates[0] + Math.PI * 2;
        g.beginPath();
        g.arc(x, y, t.r * k, a + gap, b - gap);
        g.stroke();
      });
    }
    for (const a of gates)
      for (const q of [a - gap, a + gap]) {
        const [tx, ty] = [x + Math.cos(q) * t.r * k, y + Math.sin(q) * t.r * k];
        this.dot(tx, ty, Math.max(2.4, 2 * k), '#2c2a3c');
        this.dot(tx, ty, Math.max(1.5, 1.5 * k), s.roof);
      }
    for (const h of t.houses) this.house(h, s.roof, s.wall, s.leaf, X(h.x), Y(h.z), k);
    // The crystal of the square.
    this.dot(x, y, 2.4 * k, '#eef6ff');
    this.dot(x, y, 1.7 * k, '#48b8f0');
    if (k < 5) return;
    g.font = `700 ${Math.min(17, 9 + k * 0.55)}px 'Chakra Petch', sans-serif`;
    g.textAlign = 'center';
    g.lineWidth = 4;
    g.strokeStyle = 'rgba(5,6,15,.85)';
    for (const h of t.houses) {
      const sign = SIGNS[h.kind];
      if (!sign) continue;
      const [a, b] = [X(h.x), Y(h.z) - 3.5 * k];
      g.strokeText(sign[0], a, b);
      g.fillStyle = sign[1];
      g.fillText(sign[0], a, b);
    }
  }
  /** A roof from above: the side of the sun is brighter. */
  private house(
    h: House,
    roof: string,
    wall: string,
    leaf: string,
    x: number,
    y: number,
    k: number,
  ) {
    const { g } = this;
    const tint = (c: string, q: number) => '#' + new Color(c).multiplyScalar(q).getHexString();
    if (h.kind === 'arbol') {
      if (k < 1.4) return;
      this.dot(x + 0.5 * k, y + 0.7 * k, 1.7 * k, 'rgba(12,16,34,.35)');
      this.dot(x, y, 1.7 * k, tint(leaf, 0.75));
      return this.dot(x - 0.4 * k, y - 0.5 * k, 1.1 * k, leaf);
    }
    if (h.kind === 'pozo') {
      if (k < 1.4) return;
      this.dot(x, y, 1 * k, '#6d6a78');
      return this.dot(x, y, 0.62 * k, '#2f6f98');
    }
    if (h.kind === 'torre' || h.kind === 'molino') {
      const r = h.w * 1.15 * k;
      this.dot(x + r * 0.5, y + r * 0.62, r, 'rgba(12,16,34,.4)');
      this.dot(x, y, r, tint(roof, 0.62));
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        g.beginPath();
        g.moveTo(x, y);
        g.arc(x, y, r * 0.92, a, a + Math.PI / 4 + 0.02);
        g.fillStyle = tint(roof, 0.95 + 0.4 * Math.cos(a - 3.6));
        g.fill();
      }
      if (h.kind === 'molino') {
        g.strokeStyle = '#f4ecd8';
        g.lineWidth = 0.55 * k;
        for (const a of [0.5, 2.07]) {
          g.beginPath();
          g.moveTo(x - Math.cos(a) * r * 1.6, y - Math.sin(a) * r * 1.6);
          g.lineTo(x + Math.cos(a) * r * 1.6, y + Math.sin(a) * r * 1.6);
          g.stroke();
        }
      }
      return;
    }
    const [w, d] = [h.w * 1.16 * k, h.d * 1.2 * k];
    // The shadow falls the same way whichever way the house looks.
    const cast = (dx: number, dy: number, c: string, draw: () => void) => {
      g.save();
      g.translate(x + dx, y + dy);
      g.rotate(-h.face);
      g.fillStyle = c;
      draw();
      g.restore();
    };
    cast(k * 0.9, k * 1.1, 'rgba(12,16,34,.4)', () => g.fillRect(-w, -d, w * 2, d * 2));
    const sun = (a: number) => 1 + 0.26 * Math.cos(a - 3.8);
    if (h.kind === 'puesto') {
      if (k < 1.4) return;
      return cast(0, 0, wall, () => {
        for (let i = 0; i < 5; i++) {
          g.fillStyle = i % 2 ? wall : roof;
          g.fillRect(-w + (i * w * 2) / 5, -d * 1.4, (w * 2) / 5 + 0.4, d * 2.8);
        }
      });
    }
    const color = h.kind === 'templo' ? '#e8d9a8' : h.kind === 'almacen' ? tint(roof, 0.8) : roof;
    cast(0, 0, tint(color, 0.5), () => {
      g.fillRect(-w - 0.25 * k, -d - 0.25 * k, w * 2 + 0.5 * k, d * 2 + 0.5 * k);
      g.fillStyle = tint(color, sun(Math.PI / 2 - h.face));
      g.fillRect(-w, 0, w * 2, d);
      g.fillStyle = tint(color, sun(-Math.PI / 2 - h.face));
      g.fillRect(-w, -d, w * 2, d);
      if (k < 2.2) return;
      g.strokeStyle = 'rgba(20,16,34,.25)';
      g.lineWidth = Math.max(0.5, 0.09 * k);
      for (let i = 1; i < 4; i++)
        for (const s of [-1, 1]) {
          g.beginPath();
          g.moveTo(-w, (s * i * d) / 4);
          g.lineTo(w, (s * i * d) / 4);
          g.stroke();
        }
      g.fillStyle = 'rgba(255,255,255,.5)';
      g.fillRect(-w, -0.14 * k, w * 2, 0.28 * k);
      g.fillStyle = '#6a5a5c';
      g.fillRect(w * 0.45, -d * 0.62, 0.8 * k, 0.8 * k);
      // Step in front of the door.
      g.fillStyle = '#cdbb98';
      g.fillRect(-0.7 * k, d + 0.2 * k, 1.4 * k, 0.8 * k);
    });
  }
  private site(s: Site, X: (x: number) => number, Y: (z: number) => number, k: number) {
    const [x, y] = [X(s.x), Y(s.z)];
    if (s.kind === 'mirador') {
      this.dot(x + 2 * k, y + 2.6 * k, 2.3 * k, 'rgba(12,16,34,.4)');
      this.dot(x, y, 2.4 * k, '#5a5668');
      this.dot(x, y, 1.9 * k, '#a8a4b4');
      return this.dot(x - 0.3 * k, y - 0.4 * k, 1.1 * k, '#ff8f6b');
    }
    if (s.kind === 'cueva') {
      this.dot(x, y, 4.4 * k, '#4c4a50');
      this.dot(x - 0.6 * k, y - 0.8 * k, 3.2 * k, '#7a767a');
      return this.dot(
        x + Math.sin(s.face) * 2.6 * k,
        y + Math.cos(s.face) * 2.6 * k,
        1.5 * k,
        '#0b0a14',
      );
    }
    if (s.kind === 'cumbre') {
      this.dot(x + 0.8 * k, y + 1.2 * k, 3 * k, 'rgba(12,16,34,.35)');
      this.dot(x, y, 2.8 * k, '#e9e4d8');
      return this.dot(x, y, 1.3 * k, '#ffc44c');
    }
    this.dot(x, y, 6 * k, 'rgba(150,140,128,.5)');
    this.dot(x, y, 1.4 * k, '#cfc4b0');
    for (const p of stonesOf(s)) this.dot(X(p.x), Y(p.z), 0.95 * k, '#e2dac8');
  }
}
