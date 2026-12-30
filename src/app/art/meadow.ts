import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DataTexture,
  DoubleSide,
  FloatType,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  NearestFilter,
  RedFormat,
  RGBAFormat,
  ShaderMaterial,
  Vector3,
  Vector4,
} from 'three';
import { heights, SIDE, SPAN } from '../core/realm';
import { Rng } from '../core/rng';
import { AIR, TONE } from './kit';
import { NATURE_GLSL, sow } from './nature';
import { Stage } from './stage';

/** Three colours of flower for each land. */
const PETALS = [
  ['#ffffff', '#ffd94f', '#ff8fc4'],
  ['#ffffff', '#a9d8ff', '#cdb8ff'],
  ['#ff7a45', '#ffd257', '#fff0c8'],
  ['#8ffff0', '#c6ff9a', '#f0b8ff'],
  ['#ff6a3c', '#ffb04c', '#ff4f5e'],
  ['#ff9cf0', '#9ad8ff', '#fff2a8'],
  ['#ffffff', '#c9a8ff', '#8fd0ff'],
  ['#ffffff', '#ffcf3f', '#ff6f7a'],
  ['#ffffff', '#bfe0ff', '#a9b8ff'],
  ['#ff8fb0', '#fff0c8', '#ffb04c'],
  ['#ff5a7a', '#ffc93f', '#ff8fe0'],
  ['#ff6a3c', '#ffb04c', '#ff4f5e'],
  ['#9affff', '#c9b0ff', '#ffffff'],
  ['#ff5a4a', '#7fa8ff', '#fff3b0'],
  ['#ffc2da', '#ffffff', '#ff9cc4'],
  ['#ffb04c', '#ffffff', '#ff7a6a'],
];
/** Lands that fit in the last byte of the soil: 16, and how much grows, in steps. */
export const soilByte = (land: number, full: number) => land * 16 + full * 14.4 + 0.5;
export const soilOf = (byte: number) => ({ land: byte >> 4, full: (byte % 16) / 14.4 });
/** Those who bend the grass as they go. */
export const FEET = 4;

/** The land that the grass grows on: a square of so many metres, with so many points on each side. */
export interface Plot {
  span: number;
  side: number;
}
const vertex = ({ span, side }: Plot) => /* glsl */ `
uniform sampler2D high, soil; uniform vec3 at; uniform float reach, t, gale, bloom; uniform vec4 feet[${FEET}];
uniform vec3 petals[${PETALS.length * 3}], tone;
attribute vec4 spot; attribute vec2 part;
varying vec3 c, l, wp; varying float tip;
${NATURE_GLSL}
float ground(vec2 p){
  vec2 q=clamp((p+${(span / 2).toFixed(3)})/${(span / (side - 1)).toFixed(4)},0.,${(side - 1.001).toFixed(3)});
  ivec2 i=ivec2(floor(q)); vec2 f=fract(q);
  float b=texelFetch(high,i+ivec2(1,0),0).r, d=texelFetch(high,i+ivec2(0,1),0).r;
  // The same two triangles that are drawn.
  if(f.x+f.y<1.){ float a=texelFetch(high,i,0).r; return a+(b-a)*f.x+(d-a)*f.y; }
  float e=texelFetch(high,i+ivec2(1,1),0).r;
  return e+(d-e)*(1.-f.x)+(b-e)*(1.-f.y);
}
float hh(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); }
float nn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y); }
float own2(vec4 s){ return hh(s.wz*57.); }
void main(){
  // The same tufts go round and round: those left behind come up ahead.
  vec2 p=mod(spot.xy-at.xz+reach,2.*reach)-reach+at.xz;
  vec4 s=texture2D(soil,(p/${(span / (side - 1)).toFixed(4)}+${((side - 1) / 2).toFixed(1)}+.5)/${side.toFixed(1)});
  float cell=s.a*15.9375+.004, land=floor(cell), full=fract(cell)/.9;
  float gap=distance(p,at.xz)/reach;
  float field=nn(p*.11+3.), k;
  if(bloom>.5) k=step(.56,field)*step(.3,full)*step(spot.w,.25+field);
  else k=step(spot.w,full*1.15)*(.62+.75*nn(p*.35)+.35*spot.z);
  k*=1.-smoothstep(.72,1.,gap+spot.z*.12);
  float y=ground(p);
  float eye=distance(cameraPosition,vec3(p.x,y+.3,p.y));
  k*=smoothstep(.9+bloom*1.8,2.2+bloom*2.4,eye);
  if(k<.05){ gl_Position=vec4(0.,0.,2.,1.); return; }
  float a=spot.z*43.; mat2 r=mat2(cos(a),-sin(a),sin(a),cos(a));
  vec3 q=position*k; q.xz=r*q.xz;
  float up=part.x;
  // Gusts cross the field in long waves.
  float gust=sin(p.x*.22+p.y*.13-t*1.7)*.5+.5;
  vec2 bend=vec2(.9,.45)*(.05+gust*gust*.24*gale+sin(t*3.1+p.x*1.7+p.y)*.035);
  float low=0.;
  for(int i=0;i<${FEET};i++){
    vec2 d=p-feet[i].xy; float l=length(d);
    float push=smoothstep(feet[i].z,0.,l)*feet[i].w;
    bend+=d/max(l,.05)*push*.42; low=max(low,push);
  }
  q.xz+=bend*up*up*k; q.y*=1.-low*.45*up;
  vec3 w=vec3(p.x,y-.03,p.y)+q;
  if(part.y>.5) c=petals[int(land)*3+int(mod(floor(spot.z*97.),3.))];
  else {
    // Each tuft with its own green, some of them dry.
    vec4 m=texture2D(nMap,p/83.); float own=hh(spot.zw*91.);
    c=s.rgb*mix(vec3(.72,.86,.66),vec3(1.26,1.12,.82),m.r*.7+.15+own*.3);
    c=mix(c,c*vec3(1.55,1.2,.7),step(.86,own)*.8);
    // The small ones have no dark heart: from afar they would be black dots.
    c*=mix(mix(.95,.45,smoothstep(.15,.6,k)),1.24,up)*(.9+.2*own);
  }
  tip=up; wp=w;
  float sh=shade(vec3(p.x,y+.12,p.y),.06);
  // Lit as the ground is, and through the blade when it stands against the sun.
  vec3 e=normalize(w-cameraPosition);
  float thru=max(0.,dot(e,sSun)); thru*=thru*thru;
  vec3 n=normalize(vec3(bend.x*.8+(own2(spot)-.5)*.5,1.,bend.y*.8));
  l=daylight(n,sSun,sh)*tone+vec3(1.,.95,.45)*tone*(thru*1.3+gust*gale*.10)*up*(1.-sh)+lamps(w,n);
  vec4 v=viewMatrix*vec4(w,1.);
  gl_Position=projectionMatrix*v;
}`;
const FRAGMENT = /* glsl */ `
uniform vec3 fog; uniform float k; varying vec3 c, l, wp; varying float tip;
${NATURE_GLSL}
void main(){
  gl_FragColor=vec4(airy(min(c*l,vec3(.86)),wp,fog,k),1.);
}`;

/** Curved blades around a point. `part` holds how high each corner is, and whether it is petal. */
function clump(flower: boolean): BufferGeometry {
  const rng = new Rng(flower ? 5 : 3);
  const pos: number[] = [];
  const part: number[] = [];
  const idx: number[] = [];
  const n = flower ? 3 : 6;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.28 + rng.range(-0.4, 0.4);
    const [ca, sa] = [Math.cos(a), Math.sin(a)];
    const d = rng.range(0.03, 0.2);
    const h = flower ? rng.range(0.34, 0.52) : rng.range(0.22, 0.52);
    const wide = flower ? 0.012 : rng.range(0.015, 0.027);
    const lean = rng.range(0.06, 0.2);
    const b = pos.length / 3;
    const put = (u: number, side: number) => {
      const out = d + lean * u * u;
      const w = wide * (1 - u * 0.75) * side;
      pos.push(ca * out - sa * w, h * u, sa * out + ca * w);
      part.push(u, 0);
    };
    put(0, -1);
    put(0, 1);
    put(0.55, -1);
    put(0.55, 1);
    put(1, 0);
    idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3, b + 2, b + 3, b + 4);
    if (!flower) continue;
    // Five petals in a flat star, tilted a little.
    const [cx, cz] = [ca * (d + lean), sa * (d + lean)];
    const m = pos.length / 3;
    pos.push(cx, h + 0.012, cz);
    part.push(1, 1);
    for (let j = 0; j < 10; j++) {
      const e = (j / 10) * 6.28;
      const r = j % 2 ? 0.026 : 0.062;
      pos.push(cx + Math.cos(e) * r, h + 0.02 + Math.sin(e + a) * 0.02, cz + Math.sin(e) * r);
      part.push(1, 1);
      idx.push(m, m + 1 + j, m + 1 + ((j + 1) % 10));
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('part', new BufferAttribute(new Float32Array(part), 2));
  g.setIndex(idx);
  return g;
}

/** Heights of the land, for the graphics card. */
export function relief(): DataTexture {
  const t = new DataTexture(Float32Array.from(heights()), SIDE, SIDE, RedFormat, FloatType);
  t.minFilter = t.magFilter = NearestFilter;
  t.needsUpdate = true;
  return t;
}

/** Grass and flowers all around the hunter. They live in the graphics card: nothing to plant. */
export class Meadow {
  private readonly soil: DataTexture;
  private readonly meshes: Mesh<InstancedBufferGeometry, ShaderMaterial>[];
  private readonly feet = Array.from({ length: FEET }, () => new Vector4(0, 0, 1, 0));
  /** `soil` holds the colour of the ground and, in the alpha, the land and how much grows. */
  constructor(
    stage: Stage,
    haze: Color,
    soil: Uint8Array,
    high: DataTexture,
    count: number,
    private readonly reach: number,
    plot: Plot = { span: SPAN, side: SIDE },
  ) {
    this.soil = new DataTexture(soil, plot.side, plot.side, RGBAFormat);
    this.soil.minFilter = this.soil.magFilter = NearestFilter;
    this.soil.needsUpdate = true;
    const petals = PETALS.flat().map((h) => new Color(h));
    this.meshes = [false, true].map((flower) => {
      const base = clump(flower);
      const g = new InstancedBufferGeometry();
      g.index = base.index;
      g.setAttribute('position', base.attributes['position']);
      g.setAttribute('part', base.attributes['part']);
      const n = flower ? Math.round(count / 9) : count;
      const rng = new Rng(flower ? 21 : 20);
      const spot = new Float32Array(n * 4);
      for (let i = 0; i < n; i++)
        spot.set([rng.range(0, reach * 2), rng.range(0, reach * 2), rng.next(), rng.next()], i * 4);
      g.setAttribute('spot', new InstancedBufferAttribute(spot, 4));
      g.instanceCount = n;
      const m = new Mesh(
        g,
        new ShaderMaterial({
          side: DoubleSide,
          uniforms: {
            ...sow(),
            high: { value: high },
            soil: { value: this.soil },
            at: { value: new Vector3() },
            reach: { value: reach },
            t: { value: 0 },
            gale: { value: 1 },
            bloom: { value: flower ? 1 : 0 },
            feet: { value: this.feet },
            petals: { value: petals },
            fog: { value: haze },
            tone: TONE,
            k: AIR,
          },
          vertexShader: vertex(plot),
          fragmentShader: FRAGMENT,
        }),
      );
      m.frustumCulled = false;
      stage.scene.add(m);
      return m;
    });
  }
  /** `middle` is where the patch is; `feet` those who tread on it: x, z, reach and weight. */
  update(dt: number, middle: Vector3, feet: [number, number, number, number][], gale: number) {
    this.feet.forEach((f, i) => (feet[i] ? f.set(...feet[i]) : f.setW(0)));
    for (const {
      material: { uniforms: u },
    } of this.meshes) {
      u['t'].value += dt;
      u['at'].value.copy(middle);
      u['gale'].value += (gale - u['gale'].value) * Math.min(1, dt);
    }
  }
  /** How far it reaches, to keep it in front of the camera. */
  get span() {
    return this.reach;
  }
  /** The ground has changed. */
  refresh() {
    this.soil.needsUpdate = true;
  }
  dispose() {
    this.meshes.forEach((m) => {
      m.removeFromParent();
      m.geometry.dispose();
      m.material.dispose();
    });
    this.soil.dispose();
  }
}
