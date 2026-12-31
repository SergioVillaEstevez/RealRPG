import {
  Color,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  RGBAFormat,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
  Material,
} from 'three';
import { Rng } from '../core/rng';
import { SHADE, SHADE_GLSL } from './shade';

/* ---------- noise ---------- */
/** Smooth noise over a square that joins with itself. */
function field(size: number, seed: number) {
  const rng = new Rng(seed);
  const grid = Float32Array.from({ length: 64 * 64 }, () => rng.next());
  const at = (x: number, y: number, p: number) => grid[(y % p) * 64 + (x % p)];
  /** `p` cells on each side; they have to divide the square evenly. */
  return (i: number, j: number, p: number) => {
    const [x, y] = [(i / size) * p, (j / size) * p];
    const [a, b] = [Math.floor(x), Math.floor(y)];
    let [u, v] = [x - a, y - b];
    u = u * u * (3 - 2 * u);
    v = v * v * (3 - 2 * v);
    const top = at(a, b, p) * (1 - u) + at(a + 1, b, p) * u;
    const low = at(a, b + 1, p) * (1 - u) + at(a + 1, b + 1, p) * u;
    return top * (1 - v) + low * v;
  };
}
const hills = field(1, 5);
/** Bumps of the ground, from none to one, of about so many metres. It repeats very far away. */
export function bumps(x: number, z: number, wide: number): number {
  const at = (v: number) => (((v / wide) % 64) + 64) % 64;
  return hills(at(x) / 64, at(z) / 64, 64);
}
/** Clouds, grain, veins and grit, one in each channel. All that is not smooth starts here. */
function grit(): DataTexture {
  const S = 256;
  const [a, b, c, d] = [1, 2, 3, 4].map((s) => field(S, s * 77));
  const out = new Uint8Array(S * S * 4);
  const vein = (v: number) => 1 - Math.abs(v * 2 - 1);
  for (let j = 0, k = 0; j < S; j++)
    for (let i = 0; i < S; i++, k += 4) {
      const cloud = a(i, j, 4) * 0.5 + a(i, j, 8) * 0.26 + a(i, j, 16) * 0.14 + a(i, j, 32) * 0.1;
      const grain = b(i, j, 16) * 0.4 + b(i, j, 32) * 0.35 + b(i, j, 64) * 0.25;
      const veins = vein(c(i, j, 6)) * 0.55 + vein(c(i, j, 12)) * 0.3 + vein(c(i, j, 24)) * 0.15;
      const dots = d(i, j, 64) * 0.6 + d(i, j, 32) * 0.4;
      // Stretched, so that every channel goes from black to white.
      out[k] = Math.max(0, Math.min(1, (cloud - 0.5) * 1.75 + 0.5)) * 255;
      out[k + 1] = Math.max(0, Math.min(1, (grain - 0.5) * 1.7 + 0.5)) * 255;
      out[k + 2] = Math.max(0, Math.min(1, veins)) ** 2 * 255;
      out[k + 3] = Math.max(0, Math.min(1, (dots - 0.5) * 1.8 + 0.5)) * 255;
    }
  return repeating(out, S);
}
function repeating(data: Uint8Array, size: number): DataTexture {
  const t = new DataTexture(data, size, size, RGBAFormat);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

/* ---------- light ---------- */
/** Lamps, fires and rifts that light what is around them. */
export const LAMPS = 4;
export const NATURE = {
  ...SHADE,
  nMap: { value: null as DataTexture | null },
  /** Where each lamp is, and how far it reaches; none when it is zero. */
  nAt: { value: Array.from({ length: LAMPS + 2 }, () => new Vector4()) },
  nGlow: { value: Array.from({ length: LAMPS + 2 }, () => new Color(0, 0, 0)) },
  /** Relief of the materials, for those who can draw it. */
  nFine: { value: 1 },
};
/** The noise is made the first time that someone needs it. */
export function sow() {
  NATURE.nMap.value ??= grit();
  return NATURE;
}
/** Two more, for blows: they are born and die with them. The rest know nothing of these. */
export const FLARES = 2;
const ALL = LAMPS + FLARES;
export function lamp(i: number, at: Vector3, color: string | Color, reach: number, k = 1) {
  NATURE.nAt.value[i].set(at.x, at.y, at.z, reach);
  NATURE.nGlow.value[i].set(color).multiplyScalar(k);
}
export function lampsOut() {
  NATURE.nAt.value.slice(0, LAMPS).forEach((v) => v.set(0, 0, 0, 0));
}
/** What all that stands outdoors shares: sun, sky, lamps, relief and air. */
export const NATURE_GLSL = /* glsl */ `
${SHADE_GLSL}
uniform sampler2D nMap; uniform vec4 nAt[${ALL}]; uniform vec3 nGlow[${ALL}]; uniform float nFine;
// The sun, warm, and the light of the whole sky, cold, that fills the shadows.
vec3 daylight(vec3 n, vec3 sun, float sh){
  float lit=smoothstep(-.1,.62,dot(n,sun))*(1.-sh);
  vec3 sky=mix(vec3(.34,.33,.31),vec3(.46,.53,.63),n.y*.5+.5);
  return sky+vec3(.72,.62,.48)*lit;
}
vec3 lamps(vec3 w, vec3 n){
  vec3 o=vec3(0.);
  for(int i=0;i<${ALL};i++){
    if(nAt[i].w<=0.) continue;
    vec3 d=nAt[i].xyz-w; float l=length(d), a=max(0.,1.-l/nAt[i].w);
    o+=nGlow[i]*a*a*(.3+.7*max(0.,dot(n,d/max(l,.01))));
  }
  return o;
}
// Air: thicker far away, and lit from behind on the side of the sun.
vec3 airy(vec3 o, vec3 w, vec3 fog, float k){
  vec3 e=w-cameraPosition; float l=length(e);
  // It lies low: over it the tops are clear, and from the tops, what is below.
  float f=min(l,150.+(l-150.)*.25)*k*(1.-.64*smoothstep(8.,70.,max(w.y,cameraPosition.y*.7)));
  float near=max(0.,dot(e/max(l,.01),sSun)); near*=near; near*=near;
  return mix(o,fog*mix(vec3(1.),vec3(1.16,1.04,.9),near),1.-exp(-f*f));
}`;
/** Makes a plain material take the light of the lamps too. */
export function lampLit<T extends Material>(m: T): T {
  m.onBeforeCompile = (o) => {
    Object.assign(o.uniforms, sow());
    o.vertexShader = o.vertexShader
      .replace('void main() {', 'varying vec3 vLit;\nvoid main() {')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
  vec4 lw = vec4(transformed, 1.);
  #ifdef USE_INSTANCING
    lw = instanceMatrix * lw;
  #endif
  vLit = (modelMatrix * lw).xyz;`,
      );
    o.fragmentShader = (NATURE_GLSL + 'varying vec3 vLit;\n' + o.fragmentShader).replace(
      '#include <opaque_fragment>',
      `vec3 ln = normalize(cross(dFdx(vLit), dFdy(vLit)));
  if(dot(ln, cameraPosition - vLit) < 0.) ln = -ln;
  outgoingLight += (diffuseColor.rgb * .8 + .05) * lamps(vLit, ln);
  #include <opaque_fragment>`,
    );
  };
  return m;
}
/** Relief from a height that is only known point by point. Only for fragment shaders. */
export const DENT_GLSL = /* glsl */ `
vec3 dent(vec3 n, vec3 w, float h, float k){
  vec3 x=dFdx(w), y=dFdy(w), a=cross(y,n), b=cross(n,x);
  float t=dot(x,a); vec3 g=sign(t)*(dFdx(h)*a+dFdy(h)*b);
  vec3 o=abs(t)*n-k*g; float l=length(o);
  return l>0.?o/l:n;
}`;

/* ---------- ground ---------- */
type G = CanvasRenderingContext2D;
const S = 512;
/** Draws it again across the joins. */
function around(g: G, x: number, y: number, r: number, f: () => void) {
  for (const a of [-S, 0, S])
    for (const b of [-S, 0, S]) {
      if (x + a < -r || x + a > S + r || y + b < -r || y + b > S + r) continue;
      g.save();
      g.translate(x + a, y + b);
      f();
      g.restore();
    }
}
const ink = (v: number, a = 1) => `rgba(${v},${v},${v},${a})`;
/** Short grass seen from above, in tufts that lie each to its side. */
function turf(g: G) {
  const rng = new Rng(41);
  g.fillStyle = ink(84);
  g.fillRect(0, 0, S, S);
  g.lineCap = 'round';
  for (let i = 0; i < 5200; i++) {
    const [x, y] = [rng.range(0, S), rng.range(0, S)];
    // From dark to light, as they grow one over another.
    const v = 78 + (i / 5200) * 120 + rng.range(-26, 26);
    const a = Math.sin(x * 0.0245) * 1.3 + Math.cos(y * 0.0245) * 1.3 + rng.range(-0.8, 0.8);
    const l = rng.range(8, 22);
    around(g, x, y, 24, () => {
      g.strokeStyle = ink(v, 0.85);
      g.lineWidth = rng.range(1, 2.1);
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(
        Math.cos(a) * l * 0.6,
        Math.sin(a) * l * 0.6 - 2,
        Math.cos(a + 0.3) * l,
        Math.sin(a + 0.3) * l,
      );
      g.stroke();
    });
  }
}
/** Trodden earth with pebbles and little cracks. */
function earth(g: G) {
  const rng = new Rng(42);
  g.fillStyle = ink(146);
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 900; i++) {
    const [x, y, r] = [rng.range(0, S), rng.range(0, S), rng.range(3, 15)];
    const v = rng.next() < 0.5 ? 120 : 172;
    around(g, x, y, r * 2, () => {
      g.fillStyle = ink(v, 0.2);
      g.beginPath();
      g.ellipse(0, 0, r * 1.5, r, i, 0, 7);
      g.fill();
    });
  }
  for (let i = 0; i < 330; i++) {
    const [x, y] = [rng.range(0, S), rng.range(0, S)];
    const r = rng.next() ** 3 * 9 + 2;
    const [k, a, v] = [rng.range(0.6, 0.95), rng.range(0, 3), rng.range(150, 226)];
    around(g, x, y, 20, () => {
      const pebble = (dx: number, dy: number, s: number, c: string) => {
        g.fillStyle = c;
        g.beginPath();
        g.ellipse(dx, dy, r * s, r * k * s, a, 0, 7);
        g.fill();
      };
      pebble(1.5, 2.2, 1.12, ink(52, 0.6));
      pebble(0, 0, 1, ink(v * 0.8));
      pebble(-r * 0.12, -r * 0.16, 0.76, ink(v));
    });
  }
}
/** Sand or snow combed by the wind. */
function dune(g: G) {
  const image = g.createImageData(S, S);
  const n = field(S, 91);
  for (let j = 0, k = 0; j < S; j++)
    for (let i = 0; i < S; i++, k += 4) {
      const bend = n(i, j, 4) * 2.6 + n(i, j, 8) * 1.1;
      const wave = Math.sin((j / S) * 6.2832 * 7 + bend * 5) * 0.5 + 0.5;
      const v = 176 + wave ** 1.6 * 38 + (n(i, j, 32) - 0.5) * 22 + (n(i, j, 64) - 0.5) * 30;
      image.data.set([v, v, v, 255], k);
    }
  g.putImageData(image, 0, 0);
}
/** Layers of rock, broken across. */
function cliff(g: G) {
  const image = g.createImageData(S, S);
  const [n, m] = [field(S, 92), field(S, 93)];
  for (let j = 0, k = 0; j < S; j++)
    for (let i = 0; i < S; i++, k += 4) {
      const warp = (n(i, j, 4) - 0.5) * 70 + (n(i, j, 8) - 0.5) * 26;
      const bed = (j + warp + S * 2) % S;
      const line = m(0, bed, 16) * 0.55 + m(9, bed, 32) * 0.45;
      const crack = 1 - Math.abs(m(i, j, 8) * 0.7 + m(i, j, 16) * 0.3 - 0.5) * 2;
      const v =
        92 +
        line * 112 -
        Math.max(0, crack - 0.93) * 900 +
        (n(i, j, 32) - 0.5) * 46 +
        (n(i, j, 64) - 0.5) * 30;
      image.data.set([v, v, v, 255], k);
    }
  g.putImageData(image, 0, 0);
}
let soils: DataTexture | undefined;
/** Grass, sand, earth and rock, one in each channel. */
export function soilMap(): DataTexture {
  if (soils) return soils;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  const out = new Uint8Array(S * S * 4);
  [turf, dune, earth, cliff].forEach((draw, n) => {
    draw(g);
    const { data } = g.getImageData(0, 0, S, S);
    for (let i = 0; i < S * S; i++) out[i * 4 + n] = data[i * 4];
  });
  return (soils = repeating(out, S));
}
const UP = /* glsl */ `varying vec3 c,w,m; varying vec4 mixes; varying vec2 u;
#ifdef PAVED
attribute vec3 color;
#else
attribute vec3 color; attribute vec4 cover;
#endif
void main(){
  c=color; w=(modelMatrix*vec4(position,1.)).xyz; m=normalize(mat3(modelMatrix)*normal);
#ifdef PAVED
  u=uv; mixes=vec4(0.);
#else
  u=w.xz; mixes=cover;
#endif
  gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
}`;
/** Land: each point is grass, sand, earth or rock, and shows its grain, its relief and its wear. */
export function landOf(haze: Color, k: { value: number }, tone: { value: Color }): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { ...sow(), map: { value: soilMap() }, fog: { value: haze }, k, tone },
    vertexShader: UP,
    fragmentShader: `uniform sampler2D map; uniform vec3 fog,tone; uniform float k; varying vec3 c,w,m; varying vec4 mixes; varying vec2 u;
${NATURE_GLSL}
${DENT_GLSL}
void main(){
  float far=distance(cameraPosition,w);
  vec3 n=normalize(m);
  vec4 big=texture2D(nMap,u/83.), mid=texture2D(nMap,u/13.);
  // The same painting at two sizes, so that it is never seen to repeat.
  vec4 a=texture2D(map,u/3.4), b=texture2D(map,vec2(u.y*.8-u.x*.6,u.x*.8+u.y*.6)/11.3);
  vec4 t=mix(a,b,.3+.35*smoothstep(8.,45.,far));
  // Steep ground is bare rock; its layers lie flat.
  vec2 side=vec2(abs(n.x)>abs(n.z)?u.y:u.x,w.y);
  float bare=smoothstep(.13,.3,1.-n.y+(mid.r-.5)*.1);
  if(bare>0.){
    t.a=mix(t.a,texture2D(map,side/4.6).a,.75);
    // On a great wall the beds are seen from afar, some darker and some paler, and where water runs.
    float tall=smoothstep(6.,16.,w.y), wide=texture2D(map,side/vec2(58.,39.)).a;
    float run=texture2D(nMap,vec2(side.x/23.,side.y/170.)).g;
    t.a=mix(t.a,clamp((t.a*.55+wide*.6-.06)*(.72+.56*run),0.,1.),tall*.85);
  }
  // Loose sand holds no rock: it is marked as sand and rock at the same time.
  float loose=clamp(mixes.g+mixes.a-1.,0.,1.);
  vec4 g=mixes; g.a=max(g.a,bare)*(1.-loose); g.rgb*=1.-g.a;
  // Bald patches in the grass.
  float bald=smoothstep(.62,.8,mid.r*.55+big.g*.45)*g.r*.55; g.r-=bald; g.b+=bald;
  // What stands higher shows over the rest, instead of melting together.
  g*=t+.2; g*=g*g; g/=max(.0001,g.r+g.g+g.b+g.a);
  float h=dot(g,t); t.r=clamp((t.r-.42)*1.9+.42,0.,1.);
  float dry=big.r*.7+mid.g*.3;
  vec3 grass=c*mix(vec3(.72,.86,.66),vec3(1.26,1.12,.82),dry)*(.34+1.12*t.r);
  vec3 sand=c*mix(vec3(.94,.95,.99),vec3(1.05,1.02,.98),dry)*(.2+1.0*t.g);
  // Under the grass the earth is brown, whatever the colour of what grows on it.
  vec3 brown=mix(c,dot(c,vec3(.3,.55,.15))*vec3(1.42,1.02,.66),mixes.r*.8);
  vec3 soil=brown*mix(vec3(.9,.84,.78),vec3(1.05,1.,.94),mid.r)*(.3+1.05*t.b);
  float grey=dot(c,vec3(.3,.55,.15));
  vec3 rock=mix(vec3(grey),c,.42)*mix(vec3(.72,.73,.78),vec3(1.05,1.,.93),mid.r)*(.22+1.22*t.a);
  vec3 o=grass*g.r+sand*g.g+soil*g.b+rock*g.a;
  if(nFine>0.) n=dent(n,w,h,.11*(1.-smoothstep(14.,40.,far)));
  float sh=shade(w,.05);
  o*=daylight(n,sSun,sh)*tone+lamps(w,n);
  gl_FragColor=vec4(airy(min(o,vec3(.86)),w,fog,k),1.);
}`,
  });
}
/** Paving: a painting that lies on the ground, with the relief of its joints. */
export function pavedOf(
  map: { value: unknown },
  haze: Color,
  k: { value: number },
  tone: { value: Color },
): ShaderMaterial {
  return new ShaderMaterial({
    defines: { PAVED: 1 },
    uniforms: { ...sow(), map, fog: { value: haze }, k, tone, wet: { value: 0 } },
    vertexShader: UP,
    fragmentShader: `uniform sampler2D map; uniform vec3 fog,tone; uniform float k,wet; varying vec3 c,w,m; varying vec2 u;
${NATURE_GLSL}
${DENT_GLSL}
void main(){
  float far=distance(cameraPosition,w);
  vec3 n=normalize(m), t=texture2D(map,u).rgb;
  vec4 big=texture2D(nMap,w.xz/19.), fine=texture2D(nMap,w.xz/1.7);
  float h=dot(t,vec3(.33));
  // Moss and dirt gather where the stones are low.
  vec3 o=c*t*(.8+.34*fine.g)*mix(vec3(.8,.79,.78),vec3(1.06,1.04,1.),big.r);
  o=mix(o,o*vec3(.72,.86,.56),smoothstep(.55,.8,big.g)*smoothstep(.5,.2,h));
  if(nFine>0.) n=dent(n,w,h+fine.g*.12,.05*(1.-smoothstep(9.,28.,far)));
  float sh=shade(w,.05);
  vec3 light=daylight(n,sSun,sh)*tone+lamps(w,n);
  o*=light;
  // Where it has rained, the ground gives back the light.
  if(wet>0.){
    float pool=smoothstep(.42,.62,big.r)*wet; vec3 v=normalize(cameraPosition-w), r=reflect(-v,normalize(mix(n,vec3(0.,1.,0.),pool*.85)));
    float f=.05+.95*pow(1.-max(0.,dot(v,vec3(0.,1.,0.))),4.);
    vec3 shine=fog*.8;
    for(int i=0;i<${ALL};i++){ if(nAt[i].w<=0.) continue; vec3 d=normalize(nAt[i].xyz-w); float s=max(0.,dot(normalize(vec3(d.x,d.y*.55,d.z)),normalize(vec3(r.x,r.y*.55,r.z)))); shine+=nGlow[i]*pow(s,34.)*1.6; }
    o=mix(o*mix(1.,.6,wet),shine,f*mix(.25,.85,pool)*wet);
  }
  gl_FragColor=vec4(airy(min(o,vec3(.86)),w,fog,k),1.);
}`,
  });
}

/* ---------- sky ---------- */
export interface Heaven {
  top: { value: Color };
  low: { value: Color };
  puff: { value: Color };
  t: { value: number };
  night: { value: number };
  dusk: { value: number };
  /** How much of the sky is covered. */
  heavy: { value: number };
}
/** Sky with soft clouds that the sun lights from one side. */
export function heaven(top: Color, low: Color, puff: Color, extra = '', more = {}): ShaderMaterial {
  return new ShaderMaterial({
    depthWrite: false,
    uniforms: {
      ...sow(),
      top: { value: top },
      low: { value: low },
      puff: { value: puff },
      t: { value: 0 },
      night: { value: 0 },
      dusk: { value: 0 },
      heavy: { value: 0 },
      moon: { value: new Vector3(0.35, 0.42, -0.84).normalize() },
      disc: { value: 1 },
      ...more,
    },
    vertexShader: `varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform vec3 top,low,puff,moon; uniform float t,night,dusk,heavy,disc; uniform sampler2D nMap; uniform vec3 sSun; varying vec3 d;
float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); }
float thick(vec2 p){ return texture2D(nMap,p*.071).r*.6+texture2D(nMap,p*.21+.3).r*.25+texture2D(nMap,p*.6).r*.1+texture2D(nMap,p*1.1).g*.05; }
void main(){
  vec3 v=normalize(d);
  float up=max(0.,v.y), near=max(0.,dot(v,sSun));
  // Pale at the horizon and deep above, as air is.
  vec3 c=mix(low,top,1.-exp(-up*4.6));
  float glow=near*near; glow*=glow;
  c+=(1.-night)*(vec3(.30,.22,.12)*glow*exp(-up*2.2)*.7+vec3(.5,.42,.3)*pow(near,60.)*.5);
  c+=vec3(.55,.2,.03)*dusk*exp(-abs(v.y-.03)*5.)*(.35+.65*near);
  if(night>.02&&v.y>.0){
    vec2 g=vec2(atan(v.z,v.x)*38.,v.y*44.),i=floor(g);
    float r=h(i);
    vec2 o=g-i-.5-(vec2(h(i+3.),h(i+7.))-.5)*.6;
    c+=mix(vec3(.75,.84,1.),vec3(1.,.9,.76),h(i+9.))*step(.6,r)*smoothstep(.05+.09*h(i+1.),.0,length(o))*night*(.5+.5*sin(t*2.+r*60.))*smoothstep(.02,.25,v.y);
    // The river of stars.
    float way=dot(v,normalize(vec3(.6,.35,.5))); c+=vec3(.12,.13,.24)*exp(-way*way*16.)*texture2D(nMap,v.xz*.7).r*night;
    float m=distance(v,moon);
    c=mix(c,vec3(.98,.96,.9)*(.72+.3*texture2D(nMap,(v.xy-moon.xy)*2.1).r),smoothstep(.074,.071,m)*night);
    c+=vec3(.22,.28,.46)*exp(-max(0.,m-.07)*7.)*night*.5;
  }
  // The sun itself.
  c+=(1.-night)*disc*vec3(1.7,1.45,1.05)*smoothstep(.99935,.9996,dot(v,sSun));
  ${extra}
  if(v.y>.0){
    vec2 p=v.xz/(v.y+.2)*1.9+vec2(t*.007,t*.003);
    float q=thick(p), open=mix(.5,.34,heavy);
    float a=smoothstep(open,open+.2,q)*smoothstep(.0,.11,v.y);
    if(a>0.){
      // Less light the more cloud there is between it and the sun.
      vec2 s=(night>.5?moon.xz:sSun.xz)*1.1;
      float block=max(0.,thick(p+s*.45)-open)+max(0.,thick(p+s*1.1)-open)*.8;
      float lit=exp(-block*4.6), core=smoothstep(open,open+.42,q);
      vec3 dark=mix(mix(low,top,.42),puff,.34)*mix(.92,.62,heavy);
      vec3 k=mix(dark,puff,lit*mix(1.,.7,core));
      // Edges against the light catch fire.
      k+=vec3(1.,.8,.5)*(1.-night)*pow(near,7.)*(1.-core)*.5;
      k=mix(k,k*vec3(1.18,.82,.7),dusk*.7);
      c=mix(c,k,a*mix(.96,.78,night)*(.45+.55*smoothstep(.0,.3,v.y)));
    }
  }
  gl_FragColor=vec4(min(c,vec3(2.)),1.);
}`,
  });
}

/* ---------- water ---------- */
/** Water one can see through by the shore, that gives back the sky and breaks into foam. */
export function sea(o: {
  haze: Color;
  sky: { value: Color };
  k: { value: number };
  tone: { value: Color };
  high: DataTexture;
  span: number;
  side: number;
  level: number;
}): ShaderMaterial {
  return new ShaderMaterial({
    transparent: true,
    uniforms: {
      ...sow(),
      fog: { value: o.haze },
      sky: o.sky,
      k: o.k,
      tone: o.tone,
      high: { value: o.high },
      deep: { value: new Color('#2f7f9c') },
      t: { value: 0 },
      fire: { value: 0 },
    },
    vertexShader: `varying vec3 w; void main(){ w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
    fragmentShader: `uniform sampler2D high; uniform vec3 fog,sky,deep,tone; uniform float k,t,fire; varying vec3 w;
${NATURE_GLSL}
float floorAt(vec2 p){
  vec2 q=clamp((p+${(o.span / 2).toFixed(2)})/${(o.span / (o.side - 1)).toFixed(4)},0.,${(o.side - 1.001).toFixed(3)});
  ivec2 i=ivec2(floor(q)); vec2 f=fract(q);
  return mix(mix(texelFetch(high,i,0).r,texelFetch(high,i+ivec2(1,0),0).r,f.x),mix(texelFetch(high,i+ivec2(0,1),0).r,texelFetch(high,i+ivec2(1,1),0).r,f.x),f.y);
}
void main(){
  vec3 e=cameraPosition-w; float far=length(e); vec3 v=e/far;
  float depth=max(0.,${o.level.toFixed(3)}-floorAt(w.xz));
  vec2 p=w.xz;
  vec4 a=texture2D(nMap,p/9.+vec2(t*.011,t*.017)), b=texture2D(nMap,p/4.3-vec2(t*.021,t*.009));
  if(fire>.5){
    // Molten rock under a crust that drifts.
    float crust=smoothstep(.3,.62,a.r*.6+b.b*.55), vein=pow(max(0.,1.-abs(a.r-b.r)*2.2),6.);
    vec3 o=mix(deep*1.5+vec3(.25,.1,0.),vec3(.07,.045,.045),crust*(1.-vein*.75));
    gl_FragColor=vec4(airy(o,w,fog,k),1.); return;
  }
  float calm=1.-smoothstep(20.,110.,far)*.7;
  vec3 n=normalize(vec3((a.g+b.r-1.)*.15*calm,1.,(a.r+b.g-1.)*.15*calm));
  float f=.03+.97*pow(1.-max(0.,dot(n,v)),5.);
  vec3 r=reflect(-v,n);
  vec3 mirror=mix(fog,sky,1.-exp(-max(0.,r.y)*3.6));
  float sh=shade(w,.05);
  vec3 body=mix(deep*vec3(1.25,1.55,1.3)+.03,deep*vec3(.38,.5,.62),1.-exp(-depth*1.1));
  vec3 o=mix(body*(daylight(vec3(0.,1.,0.),sSun,sh)*tone+lamps(w,n)),mirror,min(1.,f*1.1));
  float s=max(0.,dot(r,sSun));
  o+=vec3(1.,.9,.7)*tone*(pow(s,380.)*2.6+pow(s,40.)*.16)*(1.-sh);
  for(int i=0;i<${ALL};i++){
    if(nAt[i].w<=0.) continue;
    // Lights draw a long trail on the water.
    vec3 g=nAt[i].xyz-w; float l=length(g); g/=max(l,.01);
    float s2=max(0.,dot(normalize(vec3(g.x,g.y*.5,g.z)),normalize(vec3(r.x,r.y*.5,r.z))));
    o+=nGlow[i]*pow(s2,60.)*1.5*max(0.,1.-l/(nAt[i].w*2.6));
  }
  // Foam that comes and goes on the shore.
  float edge=depth+(a.g-.5)*.3+(b.g-.5)*.16+sin(t*.9+a.r*9.)*.05;
  float foam=smoothstep(.2,.02,edge)*(.35+.65*smoothstep(.35,.65,b.r))*smoothstep(.0,.05,depth)+smoothstep(.05,.0,abs(edge-.3-.05*sin(t*.7)))*.45*smoothstep(.45,.6,b.g);
  o=mix(o,vec3(.84,.88,.9)*tone,min(1.,foam)*.6);
  float solid=max(max(1.-exp(-depth*2.3),f),foam*.6)*smoothstep(.0,.07,depth);
  gl_FragColor=vec4(airy(o,w,fog,k),min(solid,.97));
}`,
  });
}

/* ---------- the picture ---------- */
/** Last touch outdoors: rays of the sun, contrast, warm lights over cold shadows, darker corners. */
export const GRADE = {
  uniforms: {
    tDiffuse: { value: null },
    /** Place of the sun on the screen, and strength of its rays. */
    sun: { value: new Vector3(0.5, 0.5, 0) },
    aspect: { value: 1 },
    corner: { value: 0.22 },
    /** Blur far from what is looked at, from none to one; and the size of a pixel. */
    soft: { value: 0 },
    px: { value: new Vector2(1 / 512, 1 / 512) },
  },
  vertexShader: `varying vec2 p; void main(){ p=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec3 sun; uniform float aspect,corner,soft; uniform vec2 px; varying vec2 p;
void main(){
  vec3 o=texture2D(tDiffuse,p).rgb; vec2 q=p-.5; q.x*=min(1.4,aspect); float r=dot(q,q);
  if(soft>.0){
    // As through a lens: sharp in the middle band, soft above and at the sides.
    float b=soft*smoothstep(.05,.34,r);
    if(b>.01){ vec3 s=o; float n=1.; for(int i=0;i<10;i++){ float a=float(i)*2.4, d=sqrt(float(i)+.6)*2.1*b; vec3 z=texture2D(tDiffuse,p+vec2(cos(a),sin(a))*d*px).rgb; float k=1.+dot(z,vec3(.8)); s+=z*k; n+=k; } o=s/n; }
  }
  if(sun.z>.01){
    vec2 d=(sun.xy-p)*.066; vec2 a=p+d*fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))); float s=0.;
    for(int i=0;i<12;i++){ vec3 z=texture2D(tDiffuse,a).rgb; s+=smoothstep(.55,1.3,dot(z,vec3(.36,.4,.24)))*(1.-float(i)/12.)*.75; a+=d; }
    float l=length((sun.xy-p)*vec2(aspect,1.));
    o+=vec3(1.,.86,.62)*s*.2*sun.z*exp(-l*1.5);
  }
  // The brightest melts away instead of being cut.
  o=mix(o,1.-exp(-o*1.35),smoothstep(.6,1.4,max(o.r,max(o.g,o.b))));
  o=clamp(o,0.,1.); o=mix(o*12.92,1.055*pow(o,vec3(1./2.4))-.055,step(.0031308,o));
  float l=dot(o,vec3(.3,.59,.11));
  o=mix(o,o*o*(3.-2.*o),.24);
  o*=mix(vec3(.96,.99,1.05),vec3(1.025,1.005,.965),smoothstep(.15,.75,l));
  o*=1.-corner*smoothstep(.16,.75,r);
  gl_FragColor=vec4(o,1.);
}`,
};
