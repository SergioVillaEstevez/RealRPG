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
 * Effects made of light that flows: a thin edge that burns white, threads of energy that run behind
 * it and thin out, and a colour that stays in the air for a moment. Everything moves on every frame.
 */

/** What a blow is made of. It is told by its colour, so nobody has to say it. */
export type Style = 'puro' | ElementId;
const STYLES: Style[] = ['puro', 'fuego', 'hielo', 'rayo', 'veneno', 'luz', 'sombra'];
const BY_COLOR = new Map<string, Style>(
  Object.entries(ELEMENTS).map(([id, e]) => [e.color, id as ElementId]),
);
export const styleOf = (color: string): Style => BY_COLOR.get(color) ?? 'puro';

const NOISE = `float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float f2(vec2 p){ return n2(p)*.56+n2(p*2.1+7.)*.29+n2(p*4.3+3.)*.15; }`;
const FLAT = `varying vec2 p; void main(){ p=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
/**
 * The tones of one colour: the depth of its shadow, the colour itself, clean and strong, its pale
 * light and the white of what burns. Dull colours, as those of dust, stay dull.
 */
export const TONES = `float top=max(c.r,max(c.g,c.b)); vec3 neon=c/max(top,.001); neon=max(mix(vec3(dot(neon,vec3(.333))),neon,1.25),0.);
  neon=mix(c,neon,smoothstep(.5,.8,top));
  vec3 deep=neon*neon*.42, pale=mix(neon,vec3(1.),.45), white=mix(neon,vec3(1.),.78)*mix(.8,1.3,smoothstep(.5,.8,top));
  // Yellow and pale green shine so much by themselves that they would burn the picture.
  float calm=mix(1.,.5,smoothstep(.45,.9,dot(neon,vec3(.25,.6,.15))));`;
/** Threads that wave as silk does, and a bell for everything that glows around a line. */
const FLOW = `float ridge(vec2 q){ return max(0.,1.-abs(n2(q)*2.-1.)); }
float silk(vec2 q){ q.x+=(n2(q*vec2(.35,1.3))-.5)*1.7; return pow(ridge(q),3.)*.62+pow(ridge(q*vec2(2.3,1.2)+4.),5.)*.38; }
float bell(float d,float w){ d/=w; return exp(-d*d); }
/** Light over what is behind: \`body\` is how much of it is covered. */
vec4 lit(vec3 o,float a,float body){ a=max(a,0.); return vec4(o*a,min(1.,a)*body); }`;

function material(uniforms: ShaderMaterial['uniforms'], fragment: string, vertex = FLAT) {
  return new ShaderMaterial({
    transparent: true,
    // The colour comes already multiplied, so the same shader can cover and add light.
    premultipliedAlpha: true,
    depthWrite: false,
    side: DoubleSide,
    uniforms: { k: { value: 0 }, seed: { value: Math.random() * 50 }, ...uniforms },
    vertexShader: vertex,
    fragmentShader: NOISE + FLOW + fragment,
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
/** The way of a blade: a razor of white light with threads of colour that stay behind it. */
export function stroke(color: string, style = styleOf(color)) {
  return material(
    { c: { value: new Color(color) }, e: { value: STYLES.indexOf(style) } },
    `uniform vec3 c; uniform float k,seed; uniform int e; varying vec2 p;
void main(){
  ${TONES}
  float x=p.x, y=p.y;
  // The head runs ahead at once; the tail lets go little by little.
  float head=1.04*(1.-pow(1.-min(1.,k*3.4+.22),3.)), tail=1.25*pow(max(0.,k-.16)/.84,1.35)-.3;
  float along=smoothstep(tail,tail+.42,x)*(1.-smoothstep(head-.035,head,x));
  float bend=(f2(vec2(x*3.4-k*2.2,y*2.+seed))-.5);
  if(e==1) bend*=2.1;
  if(e==2) bend=(abs(fract(x*9.+y*1.4+seed)-.5)-.25)*.8;
  if(e==3) bend=(h2(vec2(floor(x*26.+y*4.),floor(k*22.)+seed))-.5)*.9;
  float w=y+bend*.13*(1.-y*.72);
  // Threads along the arc: long, uneven and closer together towards the edge.
  float th=silk(vec2(w*w*13.+seed,x*1.5-k*2.6)), fine=silk(vec2(w*w*34.-seed,x*2.2-k*3.4));
  float veil=pow(max(0.,w),2.1)*(1.-smoothstep(.95,1.,y));
  float thin=smoothstep(.0,.35+k*.5,w-(1.-th)*(.2+k*.7));
  float a=along*(veil*(.1+.95*th*th+.6*fine*fine+.18*th)*thin);
  // The razor, thick in the middle and gone at both ends.
  float mid=pow(max(0.,sin(min(1.,x/max(head,.01))*3.14159)),.55);
  float at=.935+bend*.02, line=bell(y-at,.012+.026*mid*(1.-k*.6))*mid, aura=bell(y-at,.1)*mid;
  float second=bell(w-.7,.013)*mid*step(.35,fract(seed*7.3))*.6;
  float out1=1.-smoothstep(.5,1.,k);
  vec3 o=mix(deep*1.5,neon,smoothstep(.15,.85,w)); o=mix(o,pale,fine*w*.7);
  vec3 sum=o*a*1.05+neon*aura*along*.4+pale*second*along+white*line*along*1.7;
  float body=.5;
  // Shadow is the only one that darkens what it crosses.
  if(e==6){ sum=mix(vec3(.02,.0,.05)*a,sum,.35+.65*smoothstep(.35,.9,max(line+aura,fine))); body=.95; }
  float cover=min(1.,a*1.3+(line+aura*.4)*along);
  if(cover*out1<.004) discard;
  gl_FragColor=vec4(sum*out1,cover*body*out1);
}`,
  );
}

/** A straight cut across everything: a needle of white light with its colour around it. */
export function cut(color: string) {
  return material(
    { c: { value: new Color(color) } },
    `uniform vec3 c; uniform float k,seed; varying vec2 p;
void main(){
  ${TONES}
  float x=p.x, y=(p.y-.5)*2.;
  float open=1.-pow(1.-min(1.,k*5.+.3),3.);
  float w=pow(max(0.,sin(3.14159*clamp((x-.5)/open+.5,0.,1.))),1.7);
  float go=1.-k, core=bell(y,.02+.15*w*go*go), glow=bell(y,.09+.34*w*go);
  // Two threads come apart from it and fade.
  float s1=bell(y-(.16+k*.5)*w*(.6+n2(vec2(x*5.,seed))*.6),.022), s2=bell(y+(.12+k*.62)*w*(.6+n2(vec2(x*6.,seed+4.))*.6),.018);
  float torn=.55+.45*silk(vec2(y*5.+seed,x*4.-k*3.));
  float out1=1.-smoothstep(.45,1.,k);
  vec3 sum=(neon*glow*torn*1.1+white*core*2.3+pale*(s1+s2)*.8*torn)*w*out1;
  float a=min(1.,core+glow*.5)*w*out1; if(a<.003) discard;
  gl_FragColor=vec4(sum,a*.5);
}`,
  );
}

/** Where a blow lands: a flare with a few long needles, thin as hairs, and a ring that opens. */
export function star(color: string, rays = 15) {
  return material(
    { c: { value: new Color(color) }, n: { value: rays } },
    `uniform vec3 c; uniform float k,seed,n; varying vec2 p;
void main(){
  ${TONES}
  vec2 u=p*2.-1.; float r=length(u), a=(atan(u.y,u.x)/6.28318+.5)*n;
  float open=1.-pow(1.-min(1.,k*2.6+.25),3.), go=1.-smoothstep(.25,1.,k), sum=0., hair=0.;
  // Each needle looks at its neighbours too, or they would be cut at the border between two.
  for(int j=-1;j<=1;j++){
    float i=mod(floor(a)+float(j),n), h=h2(vec2(i,seed)), b=h2(vec2(i,seed+9.));
    float side=(fract(a)-.5-float(j)-(b-.5)*.7)*6.28318/n*r;
    float far=(.22+.78*h*h*h)*open;
    float in1=smoothstep(far*(k*1.15),far*(k*1.15)+.12,r)*(1.-smoothstep(far*.35,far,r));
    float w=(.006+.02*h)*(1.-r/far*.8)*(1.-k*.6);
    sum+=bell(side,max(w,.0025))*in1; hair+=bell(side,max(w*4.5,.012))*in1;
  }
  float heart=bell(r,.025+.05*open*go)*go, halo=bell(r,.3*open+.02)*go*.16;
  float ring=bell(r-.62*open,.012+.02*(1.-k))*(1.-k)*(.35+.65*n2(vec2(a*1.3,seed)))*.55;
  float edge=1.-smoothstep(.86,1.,r);
  vec3 o=(white*(sum*1.6*go+heart*1.4)+neon*(hair*.55*go+halo+ring*1.2))*edge;
  float cover=min(1.,(sum+hair*.3)*go+heart+halo*.5+ring*.5)*edge; if(cover<.003) discard;
  gl_FragColor=vec4(o,cover*.45);
}`,
  );
}

/**
 * Energy that curls in the air and thins out as silk in water. `hot` makes it the heart of an
 * explosion. What the ground throws up is only dust.
 */
export function cloud(color: string, hot = 0) {
  if (new Color(color).getHSL({ h: 0, s: 0, l: 0 }, SRGBColorSpace).s < 0.45) hot = -1;
  return material(
    { c: { value: new Color(color) }, hot: { value: hot } },
    `uniform vec3 c; uniform float k,seed,hot; varying vec2 p;
void main(){
  ${TONES}
  vec2 u=(p*2.-1.)*1.05; float r=length(u);
  float open=1.-pow(1.-min(1.,k*1.7+.32),3.);
  float turn=(1.-r)*1.9+k*1.5+seed; vec2 q=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*u;
  vec2 m=q*1.5+vec2(f2(q*1.4+seed+k*.8),f2(q*1.4-seed-k*.8))*1.6;
  float f=f2(m*1.3+seed), thread=silk(m*1.8+seed);
  float round1=1.-smoothstep(open*.35,open*(.72+.28*f),r);
  float gone=smoothstep(k*1.15-.25,k*1.15+.25,f+.12), out1=1.-smoothstep(.5,1.,k);
  float a=round1*gone*out1;
  if(hot<0.){
    // Dust takes the light of the sky from above.
    float d=a*(.35+.5*f); if(d<.004) discard;
    gl_FragColor=lit(c*(.78+.3*clamp(u.y+f-.2,0.,1.)),d*.75,1.); return;
  }
  float heat=hot*max(0.,1.15-r*1.5-k*1.5+(f-.45)*1.2);
  vec3 o=mix(deep,neon,smoothstep(.3,.75,f)); o=mix(o,pale,thread*.55);
  vec3 sum=o*a*(.28+thread*.8+hot*.2)+neon*heat*a*.75+white*pow(heat,3.)*a*.6;
  float cover=a*(.3+.4*thread+heat*.7); if(cover<.004) discard;
  gl_FragColor=vec4(sum*mix(1.,calm,.7),min(1.,cover)*(.4+hot*.2));
}`,
    // Never in front of the eyes.
    `varying vec2 p; void main(){ p=uv; vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m;
  if(-(modelViewMatrix*vec4(0.,0.,0.,1.)).z<2.6) gl_Position=vec4(0.,0.,2.,1.); }`,
  );
}

/** Wave that runs over the ground: a thin front of light and the threads that it drags. */
export function crown(color: string) {
  return material(
    { c: { value: new Color(color) } },
    `uniform vec3 c; uniform float k,seed; varying vec2 p;
void main(){
  ${TONES}
  vec2 u=p*2.-1.; float r=length(u), a=atan(u.y,u.x); float b=a+r*.9; vec2 t=vec2(cos(b),sin(b));
  float at=.9+(n2(t*2.6+seed)-.5)*.03, go=1.-smoothstep(.25,1.,k);
  float front=bell(r-at,.012+.018*go), glow=bell(r-at,.07);
  float behind=smoothstep(.25+k*.4,at,r)*(1.-smoothstep(at-.01,at+.015,r));
  float th=pow(ridge(t*7.+seed+r*.8),4.)*.7+pow(ridge(t*17.-seed),5.)*.5;
  float inner=bell(r-.62-k*.1,.008)*.5*n2(t*3.+seed);
  float part=.45+.55*smoothstep(.3,.6,n2(t*1.8+seed*2.));
  vec3 sum=(white*front*1.35*part+neon*(glow*.45+behind*behind*(.1+th*.9)*part+inner))*go;
  float cover=min(1.,front+glow*.4+behind*behind*th*.7)*go; if(cover<.003) discard;
  gl_FragColor=vec4(sum,cover*.4);
}`,
  );
}
/** Circle in the air: a few hairs of light that turn and close. */
export function hoop(color: string) {
  return material(
    { c: { value: new Color(color) } },
    `uniform vec3 c; uniform float k,seed; varying vec2 p;
void main(){
  ${TONES}
  vec2 u=p*2.-1.; float r=length(u), a=atan(u.y,u.x), go=1.-smoothstep(.3,1.,k); vec3 sum=vec3(0.); float cover=0.;
  for(int i=0;i<3;i++){
    float f=float(i), d=a*(i==1?-1.:1.)+k*(5.-f)+seed+f*2.1;
    float m=.9-f*.075+sin(a*2.+seed+f)*.012*f, arc=pow(max(0.,.5+.5*cos(d)),1.6-f*.3);
    float l=bell(r-m,.007+.009*arc)*arc, g=bell(r-m,.045)*arc;
    sum+=(i==0?white*1.6:pale*1.1)*l+neon*g*.5; cover+=l+g*.25;
  }
  cover=min(1.,cover)*go; if(cover<.003) discard;
  gl_FragColor=vec4(sum*go*mix(1.,calm,.5),cover*.4);
}`,
  );
}

const SIDES = `varying vec2 p; varying float f; void main(){ p=uv; vec4 m=modelViewMatrix*vec4(position,1.);
  f=abs(dot(normalize(normalMatrix*normal),normalize(-m.xyz))); gl_Position=projectionMatrix*m; }`;
/** Light that climbs around a column, in long threads. */
export function column(color: string) {
  return material(
    { c: { value: new Color(color) }, t: { value: Math.random() * 9 } },
    `uniform vec3 c; uniform float k,seed,t; varying vec2 p; varying float f;
void main(){
  ${TONES}
  float a=p.x*6.28318, y=p.y; vec2 ring=vec2(cos(a+y*1.4),sin(a+y*1.4));
  float th=pow(ridge(ring*2.6+vec2(seed,y*.7-t*1.7)),4.), fine=pow(ridge(ring*6.4+vec2(y*.9-t*2.9,seed)),6.);
  float mist=f2(ring*1.8+vec2(seed,y*1.6-t*2.2));
  float up=pow(max(0.,1.-y),1.15), low=bell(y,.09), go=1.-smoothstep(.35,1.,k);
  // Its sides are thicker to the eye, and in front it is almost clear: someone is inside.
  float side=.35+.65*pow(max(0.,1.-f),1.4); if(gl_FrontFacing) side*=.55;
  float v=up*side*go;
  vec3 sum=(mix(deep,neon,mist)*(.18+mist*.5)+pale*th*1.05+white*fine*1.5+neon*low*.8)*v*calm;
  float cover=min(1.,mist*.4+th*.6+fine+low*.4)*v; if(cover<.004) discard;
  gl_FragColor=vec4(sum,cover*mix(.8,.42,calm));
}`,
    SIDES,
  );
}

/** The aura: tall flames of clear light on a plane that faces the camera, brighter at their edge. */
export function blaze(color: string) {
  return material(
    { c: { value: new Color(color) }, t: { value: Math.random() * 9 } },
    `uniform vec3 c; uniform float k,seed,t; varying vec2 p;
void main(){
  ${TONES}
  vec2 q=vec2((p.x-.5)*2.,p.y); float go=1.-pow(k,1.7);
  // The air that rises bends everything, more the higher it gets.
  float sway=(f2(vec2(q.x*1.5+seed,q.y*1.5-t*1.5))-.5)*(.25+q.y*.95); float x=q.x+sway;
  float tall=1.-pow(abs(x)*1.12,1.5);
  float n=f2(vec2(x*2.6+seed,q.y*1.35-t*1.9)), v=tall*go-q.y*(.72+n*.85)+(n-.5)*.42;
  v=min(v,(q.y-.02-.2*q.x*q.x)*3.);
  float in1=smoothstep(0.,.62,v), rim=smoothstep(0.,.16,v)*(1.-smoothstep(.16,.42,v));
  float th=silk(vec2(x*4.6+seed,q.y*1.05-t*1.7)), edge=1.-smoothstep(.55,1.,abs(q.x));
  // Sparks that come off and go up.
  float bits=0.;
  for(int i=0;i<6;i++){ float f=float(i), l=fract(t*(.45+.1*f)+h2(vec2(f,seed)));
    vec2 m=vec2((h2(vec2(f,seed+5.))-.5)*1.25+sin(l*6.+f)*.07,.12+l*.86); bits+=bell(length((q-m)*vec2(1.,.45)),.013*(1.3-l))*(1.-l); }
  vec3 sum=(mix(neon,deep,q.y)*in1*(.16+th*.8)+pale*rim*th*.75*(1.-q.y*.6)+white*bits*1.7)*edge;
  float cover=min(1.,in1*(.16+th*.45)+rim*th*.45+bits)*edge*min(1.,go*2.); if(cover<.004) discard;
  gl_FragColor=vec4(sum*mix(1.,calm,.8)*min(1.,go*2.),cover*.42);
}`,
  );
}

/** A ribbon of light that runs along a path: `p.x` goes from its tail to its head. */
export function ribbon(color: string) {
  return material(
    { c: { value: new Color(color) } },
    `uniform vec3 c; uniform float k,seed; varying vec2 p;
void main(){
  ${TONES}
  float x=p.x, y=p.y*2.-1.;
  float head=min(1.08,k*2.4+.1), back=max(0.,k*1.75-.75);
  float along=smoothstep(back,back+.38,x)*(1.-smoothstep(head-.05,head,x));
  float off=(n2(vec2(x*5.-k*3.,seed))-.5)*.5, core=bell(y-off,.13), glow=bell(y-off*.6,.5);
  float th=silk(vec2(y*2.6+seed,x*3.-k*4.)), go=1.-smoothstep(.6,1.,k);
  vec3 sum=(white*core*1.5+neon*glow*(.35+th*.7))*along*go;
  float cover=min(1.,core+glow*.4)*along*go; if(cover<.004) discard;
  gl_FragColor=vec4(sum,cover*.4);
}`,
  );
}

/** What stays on the ground under a blow: light in its cracks, that cools down. */
export function stain(color: string) {
  return material(
    { c: { value: new Color(color) } },
    `uniform vec3 c; uniform float k,seed; varying vec2 p;
void main(){
  ${TONES}
  vec2 u=p*2.-1.; float r=length(u), a=atan(u.y,u.x);
  float open=1.-pow(1.-min(1.,k*5.),3.), go=1.-smoothstep(.3,1.,k);
  float turn=log(r+.06)*1.7-k*1.6; vec2 t=vec2(cos(a+turn),sin(a+turn));
  float th=pow(ridge(t*3.+seed+r*.6),7.)+pow(ridge(t*7.-seed+r),9.)*.6;
  float disc=(1.-smoothstep(open*.4,open*.98,r))*smoothstep(.02,.16,r), rim=bell(r-open*.9,.012)*(.3+.7*n2(t*2.+seed));
  vec3 sum=(neon*(disc*(.07+th*.95)+rim*.9)+white*disc*pow(th,2.5)*.9*go)*go;
  float cover=min(1.,disc*(.12+th)+rim*.6)*go; if(cover<.004) discard;
  gl_FragColor=vec4(sum,cover*.4);
}`,
  );
}

/** Sparks: hairs of light that fly out, white in front and gone behind. Worked out in the graphics card. */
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
void main(){ ${TONES} float y=abs(p.y), x=p.x, w=pow(max(0.,x),1.4)*(1.-smoothstep(.93,1.,x));
  float core=bell(y,.22)*w, glow=bell(y,.55)*w, go=1.-smoothstep(.55,1.,k);
  gl_FragColor=vec4((white*core*1.9+neon*glow*.9)*go,min(1.,core+glow*.4)*go*.45); }`,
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
  vec2 s=vec2(-d.y,d.x)*end.y*.026*size*end.z*(1.-k*.85)*projectionMatrix[1][1]; s.x/=asp;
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
    flare: { value: 0 },
    dark: { value: 0 },
  },
  vertexShader: `varying vec2 p; void main(){ p=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 c; uniform vec3 tint; uniform float aspect,t,smear,lines,flare,dark; varying vec2 p;
${NOISE}
void main(){
  vec2 d=p-c; vec3 o=texture2D(tDiffuse,p).rgb; vec2 q=vec2(d.x*aspect,d.y); float r=length(q);
  float pull=smear*.05+flare*.035;
  if(pull>.0004){
    // The edges stretch away from the blow, and the colours of the light come apart a little.
    float far=smoothstep(.06,.5,r); vec3 s=vec3(0.);
    for(int i=0;i<5;i++){ float f=float(i)/4.*pull; s+=vec3(texture2D(tDiffuse,p-d*f*1.25).r,texture2D(tDiffuse,p-d*f).g,texture2D(tDiffuse,p-d*f*.75).b); }
    o=mix(o,s/5.,far);
  }
  float peak=max(tint.r,max(tint.g,tint.b)); vec3 neon=tint/max(peak,.001);
  if(dark>.003){
    // Dusk falls around the blow, so that its light is the only one.
    float l=dot(o,vec3(.3,.55,.15)), m=max(o.r,max(o.g,o.b));
    vec3 dusk=mix(vec3(l),o,.55)*mix(vec3(.3,.34,.5),neon*.42,.3)*(1.-smoothstep(.3,1.2,r)*.55);
    o=mix(o,mix(dusk,o,smoothstep(.72,1.,m)),min(1.,dark)*.82);
  }
  if(flare>.02){
    // The world loses its colour for an instant and that of the power goes through it as a wave.
    float f=min(1.,flare), l=dot(o,vec3(.3,.55,.15)); float wave=(r-(1.7-flare)*1.1)/.11, ring=exp(-wave*wave);
    vec3 cold=mix(neon*.05,mix(neon,vec3(1.),.35),smoothstep(.12,.95,l));
    o=mix(o,cold,f*.6); o+=neon*ring*f*.4;
  }
  if(lines>.003){
    // Hairs of light that run outwards at the edges.
    float n=150., a=(atan(q.y,q.x)/6.28318+.5)*n, i=floor(a), h=h2(vec2(i,floor(t*9.+h2(vec2(i,3.)))));
    float s=abs(fract(a)-.5)*2., run=fract(t*2.6+h*7.), at=.42+run*.8;
    float hair=exp(-s*s*11.)*step(.72,h)*smoothstep(at-.3,at,r)*(1.-smoothstep(at,at+.05,r));
    o+=mix(neon,vec3(1.),.45)*hair*min(1.,lines)*.4*smoothstep(.38,.75,r);
  }
  gl_FragColor=vec4(o,1.);
}`,
};
