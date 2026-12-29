import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DataTexture,
  DoubleSide,
  FloatType,
  Mesh,
  NearestFilter,
  PlaneGeometry,
  Points,
  RedFormat,
  ShaderMaterial,
  Vector3,
} from 'three';
import { AIR, TONE } from './kit';
import { landOf, sow } from './nature';

export type P3 = [number, number, number];

/* ---------- land ---------- */
export type Height = (x: number, z: number) => number;
/** What covers the ground at a point: its colour, and how much of grass, sand and earth. */
export type Cover = (x: number, z: number, h: number) => [Color, number, number];

/** Land with small cells in the middle, where things happen, and large ones towards the horizon. */
export function terrain(high: Height, cover: Cover, haze: Color, far = 130, n = 150): Mesh {
  const N = n + 1;
  const pos = new Float32Array(N * N * 3);
  const nor = new Float32Array(N * N * 3);
  const tint = new Float32Array(N * N * 3);
  const mix = new Uint8Array(N * N * 4);
  const spread = (i: number) => {
    const u = (i / n) * 2 - 1;
    return (u * 0.22 + Math.sign(u) * Math.abs(u) ** 2.6 * 0.78) * far;
  };
  const up = new Vector3();
  for (let j = 0, q = 0; j < N; j++)
    for (let i = 0; i < N; i++, q++) {
      const [x, z] = [spread(i), spread(j)];
      const y = high(x, z);
      const e = 0.12 + Math.hypot(x, z) * 0.012;
      up.set(high(x - e, z) - high(x + e, z), 2 * e, high(x, z - e) - high(x, z + e)).normalize();
      const [c, grass, sand] = cover(x, z, y);
      pos.set([x, y, z], q * 3);
      nor.set([up.x, up.y, up.z], q * 3);
      tint.set([c.r, c.g, c.b], q * 3);
      mix.set([grass * 255, sand * 255, Math.max(0, 1 - grass - sand) * 255, 0], q * 4);
    }
  const idx: number[] = [];
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const a = j * N + i;
      idx.push(a, a + N, a + 1, a + 1, a + N, a + N + 1);
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('normal', new BufferAttribute(nor, 3));
  g.setAttribute('color', new BufferAttribute(tint, 3));
  g.setAttribute('cover', new BufferAttribute(mix, 4, true));
  g.setIndex(idx);
  const m = new Mesh(g, landOf(haze, AIR, TONE));
  m.frustumCulled = false;
  return m;
}
/** Heights of a square of land, for what is drawn point by point. */
export function chart(high: Height, span: number, side: number): DataTexture {
  const out = new Float32Array(side * side);
  const at = (i: number) => (i / (side - 1) - 0.5) * span;
  for (let j = 0; j < side; j++)
    for (let i = 0; i < side; i++) out[j * side + i] = high(at(i), at(j));
  const t = new DataTexture(out, side, side, RedFormat, FloatType);
  t.minFilter = t.magFilter = NearestFilter;
  t.needsUpdate = true;
  return t;
}

/* ---------- air ---------- */
export type Drift = 'polvo' | 'nieve' | 'brasa' | 'petalo' | 'luz' | 'ceniza';
const SHAPE: Record<Drift, number> = { polvo: 0, luz: 0, brasa: 1, nieve: 2, ceniza: 3, petalo: 4 };
/** Things that float in a box of air: they leave by one side and come back by the other. */
export function drift(
  kind: Drift,
  color: string,
  o: { n: number; box: P3; at?: P3; go?: P3; size?: number; sway?: number; glow?: number },
): Points {
  const seed = new Float32Array(o.n * 4);
  for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(o.n * 3), 3));
  g.setAttribute('seed', new BufferAttribute(seed, 4));
  const bright = kind === 'polvo' || kind === 'luz' || kind === 'brasa';
  const m = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: bright ? AdditiveBlending : 1,
    uniforms: {
      c: { value: new Color(color) },
      box: { value: new Vector3(...o.box) },
      at: { value: new Vector3(...(o.at ?? [0, o.box[1] / 2, 0])) },
      go: { value: new Vector3(...(o.go ?? [0, 0.1, 0])) },
      t: { value: 0 },
      size: { value: o.size ?? 0.05 },
      sway: { value: o.sway ?? 0.3 },
      glow: { value: o.glow ?? 1 },
      tall: { value: 700 },
    },
    vertexShader: `attribute vec4 seed; uniform vec3 box,at,go; uniform float t,size,sway,tall; varying float a,s,r; varying vec2 sc;
void main(){
  vec3 p=seed.xyz*box+go*t*(.6+seed.w*.8);
  p.x+=sin(t*(.5+seed.y)+seed.w*40.)*sway; p.z+=cos(t*(.4+seed.x)+seed.w*27.)*sway; p.y+=sin(t*(.7+seed.z)+seed.x*30.)*sway*.4;
  p=mod(p,box)-box*.5;
  // Nothing appears nor goes all of a sudden.
  vec3 e=smoothstep(vec3(.5),vec3(.4),abs(p/box));
  vec4 v=viewMatrix*vec4(p+at,1.);
  s=seed.w; r=t*(1.+seed.x*2.)+seed.y*6.;
  a=e.x*e.y*e.z*smoothstep(.25,1.1,-v.z);
  gl_Position=projectionMatrix*v;
  gl_PointSize=clamp(size*(.5+seed.w)*tall/max(.1,-v.z),1.5,tall*.09);
}`,
    fragmentShader: `uniform vec3 c; uniform float t,glow; varying float a,s,r;
void main(){
  vec2 p=gl_PointCoord*2.-1.; float k=0., l=length(p); vec3 o=c;
  ${
    [
      'k=exp(-l*l*4.)*(.45+.55*sin(t*(1.+s*2.)+s*50.)); k=max(k,0.);',
      'k=exp(-l*l*7.)+exp(-l*l*40.); k*=.5+.5*sin(t*(4.+s*9.)+s*50.); k=max(k,0.);',
      'k=smoothstep(1.,.15,l)*.85; o=c*(.8+.2*s);',
      'float q=cos(r); vec2 u=vec2(p.x*cos(s*6.+r*.4)-p.y*sin(s*6.+r*.4),(p.x*sin(s*6.+r*.4)+p.y*cos(s*6.+r*.4))/max(.25,abs(q))); k=step(length(u),.75+.2*sin(atan(u.y,u.x)*5.+s*9.)); o=c*(.55+.6*abs(q));',
      'float q=cos(r); vec2 u=vec2(p.x*cos(r*.6)-p.y*sin(r*.6),(p.x*sin(r*.6)+p.y*cos(r*.6))/max(.3,abs(q))); float w=.62*(1.-u.x*u.x)*(1.-.3*u.x); k=smoothstep(w,w-.12,abs(u.y))*step(abs(u.x),1.); o=c*(.7+.45*abs(q)-.25*u.x);',
    ][SHAPE[kind]]
  }
  gl_FragColor=vec4(o*glow,k*a);
}`,
  });
  const p = new Points(g, m);
  p.frustumCulled = false;
  p.renderOrder = 4;
  return p;
}
/** Veil of fog that stands in the air and moves along. */
export function mist(color: Color, wide: number, tall: number, alpha: number, seed = 0): Mesh {
  const m = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    uniforms: {
      ...sow(),
      c: { value: color },
      a: { value: alpha },
      t: { value: seed * 17 },
      size: { value: new Vector3(wide, tall, seed) },
    },
    vertexShader: `varying vec2 u; varying float z; void main(){ u=uv; vec4 v=modelViewMatrix*vec4(position,1.); z=-v.z; gl_Position=projectionMatrix*v; }`,
    fragmentShader: `uniform sampler2D nMap; uniform vec3 c,size; uniform float a,t; varying vec2 u; varying float z;
void main(){
  vec2 p=u*size.xy/19.+size.z*.37;
  float n=texture2D(nMap,p+vec2(t*.008,-t*.002)).r*.65+texture2D(nMap,p*2.3-vec2(t*.013,0.)).r*.35;
  float k=smoothstep(.0,.3,u.x)*smoothstep(1.,.7,u.x)*smoothstep(.0,.16,u.y)*(1.-smoothstep(.2,1.,u.y+(n-.5)*.5))*smoothstep(1.,.75,u.y);
  gl_FragColor=vec4(c,k*smoothstep(.12,.8,n)*a*smoothstep(1.,5.,z));
}`,
  });
  const o = new Mesh(new PlaneGeometry(wide, tall), m);
  o.renderOrder = 3;
  return o;
}
/** Light that falls through dusty air, from a point to a wider circle. */
export function shaft(from: P3, to: P3, top: number, low: number, color: string, k = 0.3): Mesh {
  const [a, b] = [new Vector3(...from), new Vector3(...to)];
  const l = a.distanceTo(b);
  const g = new CylinderGeometry(top, low, l, 28, 1, true).translate(0, -l / 2, 0);
  const m = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    uniforms: { ...sow(), c: { value: new Color(color) }, k: { value: k }, t: { value: 0 } },
    vertexShader: `varying vec2 u; varying vec3 n,e; void main(){ u=uv; vec4 w=modelMatrix*vec4(position,1.); n=normalize(mat3(modelMatrix)*normal); e=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform sampler2D nMap; uniform vec3 c; uniform float k,t; varying vec2 u; varying vec3 n,e;
void main(){ float f=abs(dot(normalize(n),normalize(e))); float d=.6+.6*texture2D(nMap,vec2(u.x*1.5+t*.01,u.y*.4-t*.02)).r;
  gl_FragColor=vec4(c,k*f*f*d*u.y*u.y*smoothstep(0.,.12,1.-u.y+.05)); }`,
  });
  const o = new Mesh(g, m);
  o.position.copy(a);
  o.quaternion.setFromUnitVectors(new Vector3(0, -1, 0), b.sub(a).normalize());
  o.renderOrder = 3;
  return o;
}

/* ---------- rifts, doors and fire ---------- */
/** A tear in the air, one unit tall: torn edges that burn, and another sky inside. */
export function tear(o: {
  color: string;
  /** What is seen through it, from its depths to its lights. */
  deep: string;
  light: string;
  wide?: number;
  seed?: number;
  /** Less movement and no veins, for those that cross the sky. */
  calm?: boolean;
}): Mesh<PlaneGeometry, ShaderMaterial> {
  const m = new ShaderMaterial({
    transparent: true,
    premultipliedAlpha: true,
    depthWrite: false,
    side: DoubleSide,
    uniforms: {
      ...sow(),
      c: { value: new Color(o.color) },
      deep: { value: new Color(o.deep) },
      lit: { value: new Color(o.light) },
      wide: { value: o.wide ?? 0.2 },
      seed: { value: o.seed ?? 1 },
      t: { value: 0 },
      calm: { value: o.calm ? 1 : 0 },
      /** From closed (0) to open (1), and how much of it is seen. */
      open: { value: 1 },
      dim: { value: 1 },
    },
    vertexShader: `varying vec2 p; void main(){ p=position.xy*2.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform sampler2D nMap; uniform vec3 c,deep,lit; uniform float wide,seed,t,calm,open,dim; varying vec2 p;
float n1(float y){ return texture2D(nMap,vec2(y,seed*.173)).r; }
float n2(float y){ return texture2D(nMap,vec2(y,seed*.311)).g; }
void main(){
  float y=p.y/.94, live=1.-calm;
  float bend=(n1(y*.21+seed)-.5)*.5+(n2(y*.16+seed)-.5)*.13;
  float x=p.x-bend*(1.-y*y);
  // Half width: jagged, and never still.
  float w=wide*open*pow(max(0.,1.-y*y),.75)*(.45+1.0*n1(y*.33+seed*2.+sign(x)*.37)+.35*(n2(y*.45+sign(x)*.2+t*.012*live)-.5));
  float d=abs(x)-w;
  if(abs(y)>1.) d=max(d,.02)+(abs(y)-1.)*2.;
  vec3 o=vec3(0.); float a=0.;
  if(d<0.){
    // Another place that turns slowly, deeper than the edge.
    vec2 q=vec2(x,p.y); float r=length(q*vec2(2.2,1.)), g=atan(q.y,q.x*2.2);
    vec2 s=vec2(g*.32+r*.5-t*.02,r*.35-t*.05);
    float cloud=texture2D(nMap,s).r*.6+texture2D(nMap,s*2.3+.4).r*.4;
    float veil=texture2D(nMap,q*.35+vec2(t*.01,t*.03)).b;
    o=mix(deep,c,smoothstep(.4,.95,cloud)*.75)+lit*smoothstep(.62,1.,cloud*.75+veil*.35)*.9;
    o+=lit*exp(-r*r*7.)*.8*live;
    float star=texture2D(nMap,q*1.9+7.).a; o+=vec3(1.)*smoothstep(.985,1.,star)*.8;
    a=1.;
  }
  float e=abs(d);
  float burn=texture2D(nMap,vec2(p.y*.7,x*.8-t*.12*live)).g;
  o+=(vec3(1.)*exp(-e*170.)*1.5+c*exp(-e*34.)*(.7+.9*burn))*dim;
  o+=c*exp(-e*7.)*.3*dim;
  // Veins of light where the air is about to break too.
  if(calm<.5&&d>0.){
    float v=texture2D(nMap,vec2(x*.55+seed,p.y*.3+seed)).b*.6+texture2D(nMap,vec2(x*1.3,p.y*.8+seed)).b*.4;
    float near=exp(-d*7.); o+=mix(c,vec3(1.),.4)*smoothstep(.80,.9,v)*near*(.8+.4*sin(t*6.+p.y*9.));
  }
  float edge=smoothstep(1.,.8,abs(p.x))*smoothstep(1.,.93,abs(p.y));
  gl_FragColor=vec4(o*edge,a*edge*open);
}`,
  });
  const g = new PlaneGeometry(1, 1);
  const mesh = new Mesh(g, m);
  mesh.renderOrder = 2;
  return mesh;
}
/** Fire that never goes out: tongues that climb and break. */
export function blazing(color: string, core: string): Mesh<PlaneGeometry, ShaderMaterial> {
  const m = new ShaderMaterial({
    transparent: true,
    premultipliedAlpha: true,
    depthWrite: false,
    side: DoubleSide,
    uniforms: {
      ...sow(),
      c: { value: new Color(color) },
      core: { value: new Color(core) },
      t: { value: Math.random() * 9 },
      k: { value: 1 },
    },
    // It always faces the camera, upright.
    vertexShader: `varying vec2 p; void main(){ p=uv; vec4 o=modelMatrix*vec4(0.,0.,0.,1.); vec2 e=normalize(cameraPosition.xz-o.xz); float s=length(modelMatrix[0].xyz), h=length(modelMatrix[1].xyz);
  o.xz+=vec2(e.y,-e.x)*position.x*s; o.y+=(position.y+.5)*h; gl_Position=projectionMatrix*viewMatrix*o; }`,
    fragmentShader: `uniform sampler2D nMap; uniform vec3 c,core; uniform float t,k; varying vec2 p;
void main(){
  float x=(p.x-.5)*2., y=p.y;
  float n=texture2D(nMap,vec2(p.x*.42,y*.3-t*.42)).r*.6+texture2D(nMap,vec2(p.x*.95+.3,y*.5-t*.75)).r*.4;
  x+=(n-.5)*.75*y;
  float body=1.-abs(x)*(1.15+y*1.5)-y*.72+(n-.5)*(.5+y*1.25);
  float f=smoothstep(.04,.34,body)*smoothstep(.0,.05,y+.04)*k, hot=smoothstep(.36,.78,body);
  vec3 o=mix(c*vec3(.9,.55,.5),c,smoothstep(.1,.4,body)); o=mix(o*1.25,core*1.6,hot);
  gl_FragColor=vec4(o*f,f*.55);
}`,
  });
  const mesh = new Mesh(new PlaneGeometry(1, 1), m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  return mesh;
}
