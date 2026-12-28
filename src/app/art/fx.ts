import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  RingGeometry,
  ShaderMaterial,
  SRGBColorSpace,
  Vector2,
  Vector3,
} from 'three';
import { ElementId, ELEMENTS } from '../core/elements';

/**
 * Effects as in the great moments of a sports anime: masses of black ink that burn with neon at
 * their edges, strands of a dry brush, needles, and few drawings a second, each one its own.
 */

/** What a blow is made of. It is told by its colour, so nobody has to say it. */
export type Style = 'puro' | ElementId;
const STYLES: Style[] = ['puro', 'fuego', 'hielo', 'rayo', 'veneno', 'luz', 'sombra'];
const BY_COLOR = new Map<string, Style>(
  Object.entries(ELEMENTS).map(([id, e]) => [e.color, id as ElementId]),
);
export const styleOf = (color: string): Style => BY_COLOR.get(color) ?? 'puro';

/** Seconds that each drawing stays on the screen. */
export const DRAWING = 1 / 15;

const NOISE = `float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
/** Another hand for every drawing. */
float hand(float k,float seed){ return seed+floor(k*61.)*3.17; }
/** Edge of a shape, one pixel soft. */
float cover(float d){ return clamp(d/max(fwidth(d),1e-5)+.5,0.,1.); }`;
const FLAT = `varying vec2 p; void main(){ p=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
/**
 * The tones of one colour: black ink that keeps a little of it, its shadow, the neon of its edges,
 * and the light of what burns. Dull colours, as those of dust, stay dull.
 */
export const TONES = `float top=max(c.r,max(c.g,c.b)); vec3 neon=c/max(top,.001); neon=max(mix(vec3(dot(neon,vec3(.333))),neon,1.35),0.);
  neon=mix(c,neon*1.12,smoothstep(.5,.8,top));
  vec3 ink=neon*.014+vec3(.003,.002,.008), deep=neon*.26, pale=mix(neon,vec3(1.),.3), paper=mix(neon,vec3(1.),.8)*mix(.7,1.2,smoothstep(.5,.8,top));`;
/** Sharp tongues that climb: ridges of noise stretched along y. */
const LICK = `float ridge(vec2 q){ return 1.-abs(n2(q)*2.-1.); }
float lick(vec2 q,float t){ q.x+=(n2(vec2(q.x*1.3,q.y*1.1-t*1.4))-.5)*1.1; return ridge(vec2(q.x*1.6,q.y*.8-t*2.))*.62+ridge(vec2(q.x*3.7+5.,q.y*1.9-t*3.6))*.38; }
/** Line of the pen along one level of a field. */
float level(float v,float at,float w){ return 1.-smoothstep(w,w+fwidth(v)*1.2,abs(v-at)); }`;

function material(uniforms: ShaderMaterial['uniforms'], fragment: string, vertex = FLAT) {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    uniforms: { k: { value: 0 }, seed: { value: Math.random() * 50 }, ...uniforms },
    vertexShader: vertex,
    fragmentShader: NOISE + LICK + fragment,
  });
}

/** Half a moon that opens around +Y: thin at the ends and wide in the middle. */
export function moon(): BufferGeometry {
  const N = 48;
  const all = Math.PI * 1.25;
  const g = new RingGeometry(0.4, 1, N, 1, Math.PI / 2 - all / 2, all);
  const [p, uv] = [g.attributes['position'], g.attributes['uv']];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    // Heavier towards the head, as the brush presses.
    const r = 1 - 0.66 * Math.sin(t ** 1.35 * Math.PI) ** 0.85;
    const a = Math.PI / 2 - all / 2 + t * all;
    p.setXY(i, Math.cos(a) * r, Math.sin(a) * r);
    uv.setXY(i, t, 0);
    uv.setXY(i + N + 1, t, 1);
  }
  return g;
}
/** The stroke of a blade: black ink with a razor of light outside and burning tails inside. */
export function stroke(color: string, style = styleOf(color)) {
  return material(
    { c: { value: new Color(color) }, e: { value: STYLES.indexOf(style) } },
    `uniform vec3 c; uniform float k,seed; uniform int e; varying vec2 p;
void main(){
  ${TONES}
  float s=hand(k,seed), x=p.x, y=p.y;
  float head=min(1.,.55+k*4.), tail=max(0.,k-.2)/.8;
  // The inner side goes back in long tongues, against the way of the blade.
  float lean=x*7.+y*2.6;
  float inner=.02+.62*pow(ridge(vec2(lean,s)),2.2)*(.35+.65*n2(vec2(x*3.,seed)))+.2*n2(vec2(x*19.+y*5.,s));
  if(e==2){ float a=x*11.+y*2.+s*.3; inner=.04+.6*h2(vec2(floor(a),s))*abs(fract(a)*2.-1.); }
  if(e==3){ float a=abs(fract(x*7.+y+s)-.5)*2.; inner=.04+.55*a*h2(vec2(floor(x*7.+y+s),s)); }
  inner+=tail*tail*.7;
  float d=min((y-inner)*1.1,(1.-y)*1.4+.02);
  d=min(d,(head-x)*3.);
  // Strands: the brush opens at the tail until only a few hairs are left.
  float w=y+(n2(vec2(x*4.,seed))-.5)*.16;
  float hair=n2(vec2(w*11.+seed,x*1.5+s*.03))*.78+n2(vec2(w*31.-seed,x*2.2))*.22;
  float worn=tail*1.2-.12+(1.-x/head)*(.34+tail*.5)-y*.26;
  d=min(d,(hair-worn*.84)*1.05);
  float a=cover(d); if(a<=0.) discard;
  float strand=ridge(vec2(w*6.+seed,x*1.1+s*.05));
  vec3 o=ink;
  o=mix(o,deep,step(.7,hair)*step(.45,y));
  // Two or three hairs that shine, no more.
  o=mix(o,neon,step(.965-.03*y,strand)*step(.12,x)*step(.25,y));
  // The razor.
  float edge=1.-y+(hair-.5)*.05;
  o=mix(o,neon,step(edge,.15*(.4+sin(min(1.,x)*3.14159))));
  o=mix(o,paper,step(edge,.055*(.3+sin(min(1.,x)*3.14159))));
  // What burns at the tips.
  o=mix(o,neon,step(d,.028+.035*n2(vec2(x*9.,s)))*step(y,.86));
  if(e==5) o=mix(o,paper,step(.8,strand)*step(.35,y));
  gl_FragColor=vec4(o,a);
}`,
  );
}

/** A straight cut across everything: a needle of light inside a tear of ink. */
export function cut(color: string) {
  return material(
    { c: { value: new Color(color) } },
    `uniform vec3 c; uniform float k,seed; varying vec2 p;
void main(){
  ${TONES}
  float s=hand(k,seed), x=p.x, y=(p.y-.5)*2.;
  float w=pow(sin(pow(x,.72)*3.14159),1.5);
  // Ink flies off on both sides, always backwards.
  float side=y>0.?0.:9., far=abs(y);
  float torn=w*(.2+.8*pow(ridge(vec2(x*15.+far*3.5+side,s)),2.5));
  torn-=smoothstep(.3,1.,k)*(.2+n2(vec2(x*12.+side,s+3.))*.9);
  float d=torn-far; float a=cover(d); if(a<=0.) discard;
  vec3 o=ink;
  o=mix(o,neon,step(d,.09));
  float core=w*(1.-k*.8)*(.75+.5*n2(vec2(x*8.,s)));
  o=mix(o,neon,step(far,core*.34)); o=mix(o,paper,step(far,core*.17));
  gl_FragColor=vec4(o,a);
}`,
  );
}

/** Needles where a blow lands: long and uneven, as glass that breaks. It opens in negative. */
export function star(color: string, rays = 15) {
  return material(
    { c: { value: new Color(color) }, n: { value: rays } },
    `uniform vec3 c; uniform float k,seed,n; varying vec2 p;
void main(){
  ${TONES}
  vec2 u=p*2.-1.; float s=hand(k,seed), r=length(u);
  float a=(atan(u.y,u.x)/6.28318+.5)*n;
  float open=min(1.,.7+k*2.4), hole=k<.25?0.:(k-.25)*1.25;
  float i=mod(floor(a),n), h=h2(vec2(i,seed)), b=h2(vec2(i,s));
  float side=abs(fract(a)-.5-(b-.5)*.36)*2.;
  // A few go very far and the rest stay close. All of them prefer one direction.
  float way=.62+.38*abs(cos((i/n)*6.28318+seed));
  float far=(.24+.8*h*h*h+.14*b)*open*way*1.15;
  float w=(1.-r/far)*(.8-.5*k)*(.5+.5*h);
  float d=min((w-side)*r*2.,(r-hole)*2.);
  // Torn blot of ink in the middle.
  float ang=atan(u.y,u.x);
  float blot=(.17+.2*pow(ridge(vec2(cos(ang),sin(ang))*3.2+s),2.))*open*(1.-k*1.5)-r;
  float all=max(d,blot); float e=cover(all); if(e<=0.) discard;
  bool white=h2(vec2(i,seed+4.))>.6;
  vec3 o=white?paper:ink;
  if(d>blot) o=mix(o,white?paper:neon,step(d,.012+.03*r));
  if(blot>=d) o=blot<.03?neon:ink;
  if(blot>.1) o=paper;
  if(k<.12) o=blot>.02?paper:white?ink:paper;
  gl_FragColor=vec4(o,e);
}`,
  );
}

/**
 * Smoke of black ink that curls on itself, with its edges lit. `hot` makes it the heart of an
 * explosion: the same ink, torn open by what burns inside.
 */
export function cloud(color: string, hot = 0) {
  // What the ground throws up is only dust.
  if (new Color(color).getHSL({ h: 0, s: 0, l: 0 }, SRGBColorSpace).s < 0.45) hot = -1;
  return material(
    { c: { value: new Color(color) }, hot: { value: hot } },
    `uniform vec3 c; uniform float k,seed,hot; varying vec2 p;
void main(){
  ${TONES}
  vec2 u=(p*2.-1.)*1.08; float s=hand(k,seed), r=length(u);
  float open=1.-pow(1.-min(1.,k*1.8+.35),3.);
  // Everything turns around the middle, more the closer it is.
  float turn=(1.-r)*2.4+k*1.6+seed; vec2 q=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*u;
  vec2 m=q*1.5+vec2(n2(q*1.7+s*.21),n2(q*1.7-s*.21+7.))*1.5+seed;
  float f=ridge(m*.8)*.76+ridge(m*1.9+3.)*.24;
  // Tongues rise from the top.
  float up=max(0.,u.y)*.28*lick(vec2(u.x*2.4+seed,u.y),k*1.4);
  float v=(open*.82-r+up)+(f-.62)*(.75+r*.5)-smoothstep(.3,1.,k)*(.35+f*.85);
  float e=cover(v); if(e<=0.) discard;
  vec3 o=ink;
  o=mix(o,deep,step(.88,f)*step(.12,v));
  o=mix(o,neon,level(f,.95,.01)*step(.1,v)*.8);
  float heat=hot*(1.05-r*1.5-k*1.5+(f-.6)*1.1);
  o=mix(o,neon,step(.12,heat)); o=mix(o,pale,step(.36,heat)); o=mix(o,paper,step(.55,heat));
  // Black veins over the light.
  o=mix(o,ink,step(.93,f)*step(.12,heat));
  o=mix(o,neon,step(v,.022+.03*n2(u*4.+s)));
  o=mix(o,paper,step(v,.02)*step(.15,dot(u,vec2(-.5,.8)))*step(.5,n2(u*3.+s)));
  if(hot<0.){ o=mix(c*.62,c,step(.05,dot(u,vec2(-.4,.8))+(f-.6)*.8)); o=mix(o,c*.4,step(v,.02)); }
  gl_FragColor=vec4(o,e*(hot<0.?.8:1.));
}`,
    // Never in front of the eyes.
    `varying vec2 p; void main(){ p=uv; vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m;
  if(-(modelViewMatrix*vec4(0.,0.,0.,1.)).z<2.6) gl_Position=vec4(0.,0.,2.,1.); }`,
  );
}

/** Ring that runs over the ground with its tongues outwards. */
export function crown(color: string) {
  return material(
    { c: { value: new Color(color) } },
    `uniform vec3 c; uniform float k,seed; varying vec2 p;
void main(){
  ${TONES}
  vec2 u=p*2.-1.; float s=hand(k,seed), r=length(u), a=atan(u.y,u.x);
  // The noise runs on a circle, or the ring would show its seam. It bends as it goes out.
  float b=a+r*1.6; vec2 t=vec2(cos(b),sin(b));
  float fang=pow(ridge(t*4.2+s),3.)*.7+pow(ridge(t*10.-s),3.)*.3;
  float from=.6-.05*n2(t*2.+seed), far=from+(.05+.36*fang)*(1.-k*.55);
  float d=min(far-r,r-from);
  d=min(d,(n2(t*4.+seed*2.)-k*k*.95)*.4);
  float e=cover(d); if(e<=0.) discard;
  float strand=ridge(vec2(r*26.+seed,a*1.5));
  vec3 o=mix(ink,neon,step(.9,strand)*step(d,.08));
  o=mix(o,neon,step(d,.013)); o=mix(o,neon,step(r-from,.03)); o=mix(o,paper,step(r-from,.014*(1.-k)));
  gl_FragColor=vec4(o,e);
}`,
  );
}
/** Circle in the air made with a few strands of the same brush. */
export function hoop(color: string) {
  return material(
    { c: { value: new Color(color) } },
    `uniform vec3 c; uniform float k,seed; varying vec2 p;
void main(){
  ${TONES}
  vec2 u=p*2.-1.; float s=hand(k,seed), r=length(u), a=atan(u.y,u.x);
  float best=-1.; float who=0.;
  for(int i=0;i<4;i++){
    float f=float(i); vec2 t=vec2(cos(a+f*1.7),sin(a+f*1.7));
    float m=.93-f*.055+(n2(t*1.6+s*.4+f)-.5)*.12;
    float w=(.006+.034*pow(.5+.5*sin(a+seed+f*2.1),3.))*(1.-k*.6);
    float d=min(w-abs(r-m),(n2(t*2.2+seed+f)-k*1.02+.12)*.2);
    if(d>best){ best=d; who=f; }
  }
  float e=cover(best); if(e<=0.) discard;
  vec3 o=who<.5?paper:who<1.5?ink:neon; if(who>.5&&who<1.5&&best<.008) o=neon;
  gl_FragColor=vec4(o,e);
}`,
  );
}

const SIDES = `varying vec2 p; varying float f; void main(){ p=uv; vec4 m=modelViewMatrix*vec4(position,1.);
  f=abs(dot(normalize(normalMatrix*normal),normalize(-m.xyz))); gl_Position=projectionMatrix*m; }`;
/** Aura that climbs around a column in black tongues with lit edges. */
export function column(color: string) {
  return material(
    { c: { value: new Color(color) }, t: { value: Math.random() * 9 } },
    `uniform vec3 c; uniform float k,seed,t; varying vec2 p; varying float f;
void main(){
  ${TONES}
  float a=p.x*6.28318, y=p.y; vec2 ring=vec2(cos(a),sin(a));
  float w=y*2.2-t*3.4;
  float q=ridge(ring*2.1+vec2(w*.6,w))*.6+ridge(ring*4.6+vec2(seed+w,w*1.7))*.4;
  float v=q*.95+smoothstep(1.,.0,y)*.42-k*.85-.62;
  // In front only a few threads, or it would hide who is inside.
  if(gl_FrontFacing) v=min(v,q-.9);
  float e=cover(v); if(e<=0.) discard;
  vec3 o=mix(ink,deep,step(.88,q));
  o=mix(o,neon,level(q,.8,.012)); o=mix(o,neon,step(v,.05)); o=mix(o,paper,step(v,.02)*step(y,.55));
  o=mix(o,paper,step(.95,q)*step(y,.3));
  gl_FragColor=vec4(o,e);
}`,
    SIDES,
  );
}

/** The aura: tall black flames with neon edges, on a plane that faces the camera. */
export function blaze(color: string) {
  return material(
    { c: { value: new Color(color) }, t: { value: Math.random() * 9 } },
    `uniform vec3 c; uniform float k,seed,t; varying vec2 p;
/** One tongue: wide below, a point above, and it whips more the higher it gets. */
float tongue(vec2 q,float at,float tall,float wide,float id){
  float h=q.y/tall; if(h>1.) return -1.;
  float sway=sin(h*5.2-t*7.+id*2.3)*.13*h*h+(h*h)*at*.34+sin(h*11.-t*11.+id)*.03*h;
  float w=wide*pow(1.-h,1.25)*(1.+.35*sin(h*8.-t*9.+id*4.)*(1.-h))*smoothstep(-.12,.1,h);
  return (w-abs(q.x-at-sway))*(1.-h*.3);
}
void main(){
  ${TONES}
  vec2 q=vec2((p.x-.5)*2.,p.y);
  float v=-1., inside=-1., fade=1.-pow(k,1.7);
  for(int i=0;i<9;i++){
    float f=float(i), z=h2(vec2(f,seed)), at=(f-4.)*.125;
    // It beats: every tongue grows and shrinks at its own pace.
    float tall=(1.-abs(at)*1.05)*(.62+.36*z)*(.86+.14*sin(t*8.+f*2.1))*fade+.001;
    float d=tongue(q,at,tall,.135+.05*z,f+seed); v=max(v,d);
    if(i%2==1) inside=max(inside,tongue(q,at*.8+.02,tall*.66,.045,f+seed+3.));
  }
  // Scraps that come off.
  for(int i=0;i<4;i++){
    float f=float(i), l=fract(t*.9+h2(vec2(f,seed+2.))); vec2 m=vec2((h2(vec2(f,seed+5.))-.5)*1.1+sin(l*7.+f)*.05,.45+l*.5);
    vec2 g=(q-m)*vec2(1.,.38); v=max(v,(.03*(1.-l)*fade-length(g)));
  }
  // Round below, so that no straight edge shows on the ground.
  v=min(v,q.y-.03-.22*q.x*q.x);
  float e=cover(v); if(e<=0.) discard;
  vec3 o=ink;
  o=mix(o,neon,step(0.,inside)); o=mix(o,ink,step(.012,inside));
  o=mix(o,neon,step(v,.02)); o=mix(o,paper,step(v,.008));
  gl_FragColor=vec4(o,e);
}`,
  );
}

/** A band of the brush that runs along a path: `p.x` goes from its tail to its head. */
export function ribbon(color: string) {
  return material(
    { c: { value: new Color(color) } },
    `uniform vec3 c; uniform float k,seed; varying vec2 p;
void main(){
  ${TONES}
  float s=hand(k,seed), x=p.x, y=p.y;
  float head=min(1.,k*2.6), back=max(0.,k*1.9-.75);
  float in1=(head-x)*3., out1=(x-back)*1.4;
  float w=y+(n2(vec2(x*6.,seed))-.5)*.25;
  float hair=n2(vec2(w*6.+seed,x*2.4))*.75+n2(vec2(w*17.-seed,x*4.))*.25;
  float d=min(min(y,1.-y)*1.6-.06*n2(vec2(x*20.,s)),min(in1,(hair*.9-.28+out1*1.6)));
  if(out1<0.) d=-1.;
  float e=cover(d); if(e<=0.) discard;
  float strand=ridge(vec2(w*7.+seed,x*2.));
  vec3 o=mix(ink,neon,step(.965,strand));
  o=mix(o,neon,step(y,.2)); o=mix(o,paper,step(y,.1)); o=mix(o,neon,step(d,.05));
  gl_FragColor=vec4(o,e);
}`,
  );
}

/** Splash of ink on the ground, with drops around and its edge lit. */
export function stain(color: string) {
  return material(
    { c: { value: new Color(color) } },
    `uniform vec3 c; uniform float k,seed; varying vec2 p;
void main(){
  ${TONES}
  vec2 u=p*2.-1.; float r=length(u), a=atan(u.y,u.x); vec2 t=vec2(cos(a),sin(a));
  float open=1.-pow(1.-min(1.,k*7.),3.);
  float arm=pow(ridge(t*3.1+seed),4.)*.5+pow(ridge(t*7.3+seed),5.)*.22;
  float v=(.38+arm)*open-r;
  // Drops that flew further.
  vec2 g=u*7.+seed, cell=floor(g); float z=h2(cell+seed);
  vec2 m=cell+.5+(vec2(h2(cell+3.),h2(cell+9.))-.5)*.6;
  if(z>.62&&r>.35&&r<open*.95) v=max(v,((z-.62)*.9-length(g-m))*.16);
  float swirl=a*1.5+log(r+.05)*4.-k*7.;
  float f=ridge(vec2(sin(swirl),cos(swirl))*1.5+r*3.+seed);
  v-=smoothstep(.45,1.,k)*(.2+f*.6);
  float e=cover(v); if(e<=0.) discard;
  vec3 o=mix(ink,neon,level(f,.86,.02)*step(.05,v)*(1.-k));
  o=mix(o,neon,step(v,.022)); 
  gl_FragColor=vec4(o,e*.9);
}`,
  );
}

/** Lines that fly out, thick in front and gone behind. Worked out in the graphics card. */
export function sparks(
  at: Vector3,
  color: string,
  n: number,
  power: number,
  o: { inward?: boolean; size?: number } = {},
): { g: BufferGeometry; m: ShaderMaterial } {
  const vel = new Float32Array(n * 12);
  const end = new Float32Array(n * 12);
  const idx: number[] = [];
  const v = new Vector3();
  for (let i = 0; i < n; i++) {
    v.set(Math.random() - 0.5, Math.random() * 0.9 - 0.22, Math.random() - 0.5)
      .normalize()
      .multiplyScalar(power * (1.6 + Math.random() ** 2 * 7));
    const s = 0.4 + Math.random() ** 2 * 1.5;
    for (let j = 0; j < 4; j++) {
      vel.set([v.x, v.y, v.z], (i * 4 + j) * 3);
      end.set([j >> 1, (j & 1) * 2 - 1, s], (i * 4 + j) * 3);
    }
    const b = i * 4;
    idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(vel, 3));
  g.setAttribute('end', new BufferAttribute(end, 3));
  g.setIndex(idx);
  const m = material(
    {
      c: { value: new Color(color) },
      at: { value: at.clone() },
      size: { value: o.size ?? 1 },
      inward: { value: o.inward ? 1 : 0 },
    },
    `uniform vec3 c; uniform float k; varying vec2 p;
void main(){ ${TONES} float y=abs(p.y), w=p.x*(1.15-p.x*.35); float d=w-y; if(d<0.) discard;
  gl_FragColor=vec4(d<w*.3?neon:y<w*.45?paper:pale,1.); }`,
    `attribute vec3 end; uniform vec3 at; uniform float k,size,inward; varying vec2 p;
vec3 way(float t){ return at+position*(1.-exp(-t*3.4))/3.4-vec3(0.,t*t*2.2*(1.-inward),0.); }
void main(){
  p=end.xy;
  float t=k*.55*(.6+end.z*.4)+.03; if(inward>.5) t=(1.-k)*.5;
  float back=t-(.05+.06*(1.-k))*min(end.z,1.2)*(inward>.5?-1.:1.);
  vec4 a=projectionMatrix*viewMatrix*vec4(way(max(0.,back)),1.), b=projectionMatrix*viewMatrix*vec4(way(t),1.);
  float asp=projectionMatrix[1][1]/projectionMatrix[0][0];
  vec2 d=b.xy/b.w-a.xy/a.w; d.x*=asp; d=length(d)>1e-5?normalize(d):vec2(0.,1.);
  vec4 q=end.x>.5?b:a;
  vec2 s=vec2(-d.y,d.x)*end.y*.022*size*end.z*(1.-k*.85)*projectionMatrix[1][1]; s.x/=asp;
  q.xy+=s; gl_Position=q;
}`,
  );
  return { g, m };
}

/** What happens to the whole picture for an instant when a blow is felt. */
export const PUNCH = {
  uniforms: {
    tDiffuse: { value: null },
    c: { value: new Vector2(0.5, 0.5) },
    tint: { value: new Color('#ffffff') },
    aspect: { value: 1 },
    t: { value: 0 },
    smear: { value: 0 },
    lines: { value: 0 },
    ink: { value: 0 },
    dark: { value: 0 },
  },
  vertexShader: `varying vec2 p; void main(){ p=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 c; uniform vec3 tint; uniform float aspect,t,smear,lines,ink,dark; varying vec2 p;
${NOISE}
float lum(vec2 q){ return dot(texture2D(tDiffuse,q).rgb,vec3(.3,.55,.15)); }
/** Strokes of the pen in one direction, never quite straight. */
float pen(vec2 q,float a,float gap,float full){ vec2 d=vec2(cos(a),sin(a)); float y=dot(q,vec2(-d.y,d.x))*gap+n2(q*9.)*.5;
  return step(abs(fract(y)-.5),full*.5*(.6+.6*n2(vec2(floor(y)*7.,dot(q,d)*6.)))); }
void main(){
  vec2 d=p-c; vec3 o=texture2D(tDiffuse,p).rgb;
  float tick=floor(t*15.);
  if(smear>.003){
    // The edges stretch away from the blow.
    vec3 s=vec3(0.); for(int i=0;i<4;i++) s+=texture2D(tDiffuse,p-d*(float(i)/3.*smear*.07)).rgb;
    o=mix(o,s/4.,smoothstep(.08,.35,length(d)));
  }
  vec2 q=vec2(d.x*aspect,d.y); float r=length(q);
  float peak=max(tint.r,max(tint.g,tint.b)); vec3 neon=tint/max(peak,.001);
  neon=max(mix(vec3(dot(neon,vec3(.333))),neon,1.4),0.);
  if(dark>.003){
    // The world falls to black and to one colour; only what burns keeps its own.
    float m=max(o.r,max(o.g,o.b)), l=dot(o,vec3(.3,.55,.15));
    vec3 deepest=mix(vec3(.012,.02,.075),neon*.03,.35), moon=mix(vec3(.09,.17,.5),neon*.3,.5);
    vec3 night=mix(deepest*.35,moon,smoothstep(.1,.9,l))*(1.-smoothstep(.45,1.25,r)*.75);
    o=mix(o,mix(night,o,smoothstep(.86,1.02,m)),min(1.,dark));
  }
  if(ink>.02){
    // The picture breaks as glass, and what is left is black with its outline in neon.
    float n=13., a=(atan(q.y,q.x)/6.28318+.5)*n, rr=r*4.5, j=floor(rr), b0=floor(a+.5), ray=mod(b0,n);
    // Each crack goes straight and changes its mind now and then.
    float off=(mix(h2(vec2(ray,j)),h2(vec2(ray,j+1.)),fract(rr))-.5)*.62, gap=a-b0-off;
    float i=mod(gap<0.?b0-1.:b0,n), out0=r*(2.6+h2(vec2(i,2.))*1.6)*(1.+.12*sin(a*6.28318)), ring=floor(out0);
    vec2 cell=vec2(i,ring); float broken=min(1.,ink)*smoothstep(.08,.3,r);
    vec2 z=p+(vec2(h2(cell),h2(cell+7.))-.5)*.07*broken;
    float crack=step(abs(gap)*r,.004+.005*h2(vec2(ray,j+4.)));
    crack=max(crack,step(.484,abs(fract(out0)-.5))*step(.45,h2(cell+3.)))*broken;
    float l=lum(z); vec2 e=vec2(.0018/aspect,.0018);
    float edge=abs(lum(z+vec2(e.x,0.))-lum(z-vec2(e.x,0.)))+abs(lum(z+vec2(0.,e.y))-lum(z-vec2(0.,e.y)));
    float line=step(.13,edge), out1=1.-smoothstep(.5,1.3,r);
    vec3 black=neon*.02+vec3(.003,.002,.01), white=mix(neon,vec3(1.),.85);
    vec3 b=mix(black,neon,line);
    // First only outlines, then the lights come back in two flat tones.
    if(ink<.8){ b=mix(b,neon*.5,step(.4,l)*pen(q,.75,64.,.5)*out1); }
    b=mix(b,white,step(.8,l)*out1);
    b=mix(b,white,crack);
    o=mix(o,b,step(.18,ink));
  }
  if(lines>.003){
    // Focus lines: needles of ink with a thread of light, in bunches and new in every drawing.
    float n=110., a=(atan(q.y,q.x)/6.28318+.5)*n, i=floor(a);
    float h=h2(vec2(i,tick)), g=n2(vec2(i*.17,tick)), s=abs(fract(a)-.5-(h-.5)*.4)*2.;
    float from=mix(.95,.34,h*g*1.6)+(1.-lines)*.4;
    float w=smoothstep(from,from+.7,r)*step(.32,g)*1.6;
    float lit=step(.6,h2(vec2(i,tick+5.)));
    if(w>0.){ o=mix(o,neon*.012+vec3(.003,.002,.01),step(s,w)); o=mix(o,mix(neon,vec3(1.),.35),step(s,w*.3)*lit); }
  }
  gl_FragColor=vec4(o,1.);
}`,
};
