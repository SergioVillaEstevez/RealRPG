import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  RingGeometry,
  ShaderMaterial,
  Vector2,
  Vector3,
} from 'three';
import { ElementId, ELEMENTS } from '../core/elements';

/**
 * Effects as an animator would draw them: few drawings a second, an uneven line of ink around flat
 * tones, and every drawing a little different from the one before.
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
/** The tones of one colour: ink, shadow, its own, light, and paper. */
export const TONES = `vec3 ink=c*vec3(.05,.03,.08)+vec3(.006,.003,.014), deep=c*vec3(.5,.3,.62), pale=min(c*1.15+vec3(.2,.17,.12)+c.brg*.12,vec3(.92)), paper=min(mix(c,vec3(1.),.84)+vec3(.04,.02,-.02),vec3(.92));`;

function material(uniforms: ShaderMaterial['uniforms'], fragment: string, vertex = FLAT) {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    uniforms: { k: { value: 0 }, seed: { value: Math.random() * 50 }, ...uniforms },
    vertexShader: vertex,
    fragmentShader: NOISE + fragment,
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
/** The stroke of a blade. It comes whole, then breaks into bristles and loose lines. */
export function stroke(color: string, style = styleOf(color)) {
  return material(
    { c: { value: new Color(color) }, e: { value: STYLES.indexOf(style) } },
    `uniform vec3 c; uniform float k,seed; uniform int e; varying vec2 p;
void main(){
  ${TONES}
  float s=hand(k,seed), x=p.x, y=p.y;
  float head=min(1.,.5+k*4.), tail=max(0.,k-.16)/.84;
  // The outline trembles from one drawing to the next.
  float wob=(n2(vec2(x*7.,s))-.5)*.12;
  float inner=.05+n2(vec2(x*5.,s+4.))*.22+wob;
  if(e==1){ float a=fract(x*9.+s*.3); inner=.02+.55*pow(1.-abs(a*2.-1.),1.5)*n2(vec2(floor(x*9.+s*.3),s))+.1*n2(vec2(x*22.,s)); }
  if(e==2){ float a=x*13.+s*.3; inner=.04+.5*h2(vec2(floor(a),s))*abs(fract(a)*2.-1.); }
  if(e==3){ float a=abs(fract(x*8.+s)-.5)*2.; inner=.04+.4*a*h2(vec2(floor(x*8.+s),s)); }
  if(e==4) inner=.1+.36*pow(abs(sin(x*19.+s)),.5)*n2(vec2(x*6.,s));
  inner+=tail*tail*.5;
  float d=min((y-inner)*1.1,(1.-y)*1.4+.02);
  d=min(d,(head-x)*3.);
  // Dry brush: the bristles part along the way, first at the tail.
  float hair=n2(vec2(y*15.+seed,x*2.2+s*.02))*.72+n2(vec2(y*43.-seed,x*3.5))*.28;
  float worn=tail*1.25-.1+(1.-x/head)*(.28+tail*.5)-y*.3;
  d=min(d,(hair-worn*.82)*1.05);
  float a=cover(d); if(a<=0.) discard;
  float line=.055+.075*n2(vec2(x*9.,s+9.));
  float q=(y-inner)/(1.-inner)+hair*.12;
  vec3 o=mix(deep,c,step(.3,q)); o=mix(o,pale,step(.62,q)); o=mix(o,paper,step(.86,q));
  // Lines of speed drawn inside, along the stroke.
  float rail=n2(vec2(y*30.,floor(s)+x*1.3)); o=mix(o,deep,step(.74,rail)*step(q,.7)*step(.12,x));
  o=mix(o,paper,step(.82,n2(vec2(y*24.+5.,x*1.1+s)))*step(.3,q)*step(q,.85));
  if(e==6) o=mix(ink*.6,o,step(.7,q));
  if(e==6) o=mix(o,c,step(.62,q)*step(q,.7));
  if(e==5) o=mix(o,paper,step(.55,q));
  o=mix(ink,o,step(line,d));
  gl_FragColor=vec4(o,a);
}`,
  );
}

/** A straight cut across everything: a thick and thin line with its heart of paper. */
export function cut(color: string) {
  return material(
    { c: { value: new Color(color) } },
    `uniform vec3 c; uniform float k,seed; varying vec2 p;
void main(){
  ${TONES}
  float s=hand(k,seed), x=p.x, y=abs(p.y-.5)*2.;
  float w=pow(sin(pow(x,.72)*3.14159),1.1)*(.82+.3*n2(vec2(x*9.,s)));
  // It breaks in pieces as it goes.
  w-=smoothstep(.35,1.,k)*(.35+n2(vec2(x*11.,s+3.))*.95);
  float d=w-y; float a=cover(d); if(a<=0.) discard;
  vec3 o=y<w*.34?paper:y<w*.58?pale:c;
  o=mix(ink,o,step(.2+.14*n2(vec2(x*14.,s)),d));
  gl_FragColor=vec4(o,a);
}`,
  );
}

/** Star of spikes where a blow lands. Its first drawing is the negative of the others. */
export function star(color: string, rays = 15) {
  return material(
    { c: { value: new Color(color) }, n: { value: rays } },
    `uniform vec3 c; uniform float k,seed,n; varying vec2 p;
void main(){
  ${TONES}
  vec2 u=p*2.-1.; float s=hand(k,seed), r=length(u);
  float a=(atan(u.y,u.x)/6.28318+.5)*n+s;
  float open=min(1.,.62+k*2.2), hole=k<.3?0.:(k-.3)*1.25;
  float i=mod(floor(a),n), h=h2(vec2(i,seed)), b=h2(vec2(i,s));
  // Each spike leans its own way.
  float side=abs(fract(a)-.5-(b-.5)*.3)*2.;
  float far=(.34+.6*h*h+.1*b)*open;
  float w=(1.-r/far)*(1.05-.55*k);
  float d=min((w-side)*r*2.2,(r-hole)*2.);
  // Jagged heart.
  float core=(.27+.09*abs(fract(a*.5)*2.-1.)+.05*b)*open*(1.-k*1.7)-r;
  d=max(d,core); float e=cover(d); if(e<=0.) discard;
  vec3 o=core>.02?paper:side<w*.42?paper:side<w*.72?pale:c;
  o=mix(ink,o,step(.022+.02*b,d));
  if(k<.12) o=core>.03||side<w*.3?ink:paper;
  gl_FragColor=vec4(o,e);
}`,
  );
}

/**
 * Smoke as it is drawn by hand: a scalloped outline, one mass of light and one of shadow, a few
 * loose curls inside, and holes that eat it. `hot` makes it the ball of an explosion.
 */
export function cloud(color: string, hot = 0) {
  return material(
    { c: { value: new Color(color) }, hot: { value: hot } },
    `uniform vec3 c; uniform float k,seed,hot; varying vec2 p;
void main(){
  ${TONES}
  vec2 u=(p*2.-1.)*1.12; float s=hand(k,seed);
  // The hand is never still.
  u+=(vec2(n2(u*4.+s),n2(u*4.-s+7.))-.5)*.07;
  float open=1.-pow(1.-min(1.,k*1.7+.3),3.);
  float best=-9.,next=-9.; vec2 at=vec2(0.); float id=0.;
  for(int i=0;i<10;i++){
    float f=float(i), q=h2(vec2(f,seed)), a=f*2.39996+seed*5.+q*.7;
    // Two great lobes in the middle, and small and middling ones around them.
    float far=i<2?.17:.36+.3*q;
    vec2 m=vec2(cos(a),sin(a)*.86)*far*open;
    float z=(i<2?.44:.15+.23*h2(vec2(f+3.,seed)))*(.5+.5*open);
    float d=z-length(u-m);
    if(d>best){ next=best; best=d; at=(u-m)/z; id=q; } else next=max(next,d);
  }
  float body=best;
  // Few holes, large and round, that leave curls behind.
  float gone=smoothstep(hot>.5?.5:.36,1.,k)*1.12-.1;
  for(int i=0;i<4;i++){
    float f=float(i), a=f*1.9+seed*3.;
    vec2 m=vec2(cos(a),sin(a))*(.12+.42*h2(vec2(f+9.,seed)))-vec2(0.,.12);
    body=min(body,length(u-m)-gone*(.34+.36*h2(vec2(f+5.,seed))));
  }
  float e=cover(body); if(e<=0.) discard;
  float line=.017+.02*n2(u*5.+s);
  // Light over the whole of it, and only a little over each lobe.
  float l=dot(u*.95+at*.42,vec2(-.42,.9));
  vec3 dim=mix(vec3(.36,.33,.46),c,.48), lit=mix(vec3(.86,.83,.8),c,.26);
  vec3 smoke=mix(dim,lit,step(-.2,l)); smoke=mix(smoke,vec3(.92,.91,.89),step(.52,l));
  float heat=1.2-length(u+vec2(0.,.2))*1.12-k*1.15+at.y*.24+id*.1;
  vec3 yolk=mix(c,vec3(1.,.84,.34),.72);
  vec3 fire=mix(deep*.55,c,step(.06,heat)); fire=mix(fire,yolk,step(.4,heat)); fire=mix(fire,vec3(.92,.9,.78),step(.74,heat));
  vec3 o=mix(smoke,fire,step(.5,hot));
  // Short curls of the pen where one lobe goes behind another, on the side of the shadow.
  float crease=best-next;
  if(crease<line*.6&&next>.012&&hot<.5&&dot(at,vec2(.5,-.7))+n2(u*3.+seed)*.9<.42&&length(u)>.3) o=ink;
  o=mix(ink,o,step(line,body));
  gl_FragColor=vec4(o,e);
}`,
    // Never in front of the eyes.
    `varying vec2 p; void main(){ p=uv; vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m;
  if(-(modelViewMatrix*vec4(0.,0.,0.,1.)).z<2.6) gl_Position=vec4(0.,0.,2.,1.); }`,
  );
}

/** Ring on the ground drawn with one turn of the brush. */
export function crown(color: string) {
  return material(
    { c: { value: new Color(color) } },
    `uniform vec3 c; uniform float k,seed; varying vec2 p;
void main(){
  ${TONES}
  vec2 u=p*2.-1.; float s=hand(k,seed), r=length(u), a=atan(u.y,u.x);
  // The noise runs on a circle, or the ring would show its seam.
  vec2 t=vec2(cos(a),sin(a));
  float teeth=n2(t*3.4+s)*.6+n2(t*8.-s)*.4;
  float rim=.97-teeth*.2*(1.-k*.5), wide=(.3*pow(1.-k,1.2)+.03)*(.55+.9*n2(t*1.7+seed));
  float d=min(rim-r,r-(rim-wide));
  d=min(d,(n2(t*5.+seed*2.)-k*k*.95)*.4);
  float e=cover(d); if(e<=0.) discard;
  float y=(r-(rim-wide))/wide;
  vec3 o=mix(deep,c,step(.3,y)); o=mix(o,pale,step(.6,y)); o=mix(o,paper,step(.84,y));
  o=mix(ink,o,step(.012+.014*n2(t*6.+s),d));
  gl_FragColor=vec4(o,e);
}`,
  );
}
/** Circle in the air made with a single line, thick on one side. */
export function hoop(color: string) {
  return material(
    { c: { value: new Color(color) } },
    `uniform vec3 c; uniform float k,seed; varying vec2 p;
void main(){
  ${TONES}
  vec2 u=p*2.-1.; float s=hand(k,seed), r=length(u), a=atan(u.y,u.x);
  vec2 t=vec2(cos(a),sin(a));
  float w=(.012+.05*pow(.5+.5*sin(a+seed),2.))*(1.-k*.75);
  float m=.92+(n2(t*2.+s)-.5)*.045;
  float d=w-abs(r-m); d=min(d,(n2(t*2.5+seed)-k*1.02+.15)*.2);
  float e=cover(d); if(e<=0.) discard;
  gl_FragColor=vec4(mix(ink,mix(c,paper,step(w*.62,d)),step(w*.3,d)),e);
}`,
  );
}

const SIDES = `varying vec2 p; varying float f; void main(){ p=uv; vec4 m=modelViewMatrix*vec4(position,1.);
  f=abs(dot(normalize(normalMatrix*normal),normalize(-m.xyz))); gl_Position=projectionMatrix*m; }`;
/** Energy that climbs around a column in long licks. */
export function column(color: string) {
  return material(
    { c: { value: new Color(color) }, t: { value: Math.random() * 9 } },
    `uniform vec3 c; uniform float k,seed,t; varying vec2 p; varying float f;
void main(){
  ${TONES}
  float a=p.x*6.28318, y=p.y; vec2 ring=vec2(cos(a),sin(a));
  float q=n2(ring*2.6+vec2(y*1.4-t*2.6,y*3.2-t*5.+seed))*.62+n2(ring*5.+vec2(seed,y*7.-t*9.))*.38;
  float v=q*.78+smoothstep(1.,.0,y)*.44-k*.78-.5;
  float e=cover(v); if(e<=0.) discard;
  vec3 o=mix(c,pale,step(.14,v)); o=mix(o,paper,step(.27,v));
  o=mix(ink,o,step(.035+.02*q,v));
  gl_FragColor=vec4(o,e*(gl_FrontFacing?1.:.55));
}`,
    SIDES,
  );
}

/** Tongues of fire with their line, on a plane that faces the camera. */
export function blaze(color: string) {
  return material(
    { c: { value: new Color(color) }, t: { value: Math.random() * 9 } },
    `uniform vec3 c; uniform float k,seed,t; varying vec2 p;
void main(){
  ${TONES}
  float x=(p.x-.5)*2., y=p.y;
  x+=sin(y*5.-t*9.+seed)*.16*y;
  // Tall licks side by side, and bits that come loose at the top.
  float q=n2(vec2(x*2.4+seed,y*1.5-t*3.2))*.68+n2(vec2(x*5.5-seed,y*3.6-t*6.))*.32;
  float body=(1.-abs(x)*(1.02+y*1.05))*(1.12-y*.98);
  float v=body+(q-.5)*1.35*smoothstep(0.,.3,y)-pow(k,1.6)*1.1-.17-smoothstep(.7,1.,y)*.9-smoothstep(.1,0.,y)*(.1+abs(x)*.9);
  float e=cover(v); if(e<=0.) discard;
  vec3 yolk=mix(c,vec3(1.,.86,.36),.7);
  vec3 o=mix(deep,c,step(.12,v)); o=mix(o,yolk,step(.33,v)); o=mix(o,vec3(.92,.9,.78),step(.58,v));
  o=mix(ink,o,step(.045+.03*q,v));
  gl_FragColor=vec4(o,e);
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
  gl_FragColor=vec4(d<w*.34?ink:y<w*.3?paper:c,1.); }`,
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
  vec2 s=vec2(-d.y,d.x)*end.y*.03*size*end.z*(1.-k*.85)*projectionMatrix[1][1]; s.x/=asp;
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
  if(dark>.003){ float m=max(o.r,max(o.g,o.b)); o*=mix(1.,.24+.76*smoothstep(.78,.97,m)*(1.-smoothstep(.75,1.3,r)),dark); o+=tint*.05*dark; }
  if(ink>.02){
    // A panel of a comic: first the negative, then ink on paper with its shadows hatched.
    float l=lum(p), w=.0016; vec2 e=vec2(w/aspect,w);
    float edge=abs(lum(p+vec2(e.x,0.))-lum(p-vec2(e.x,0.)))+abs(lum(p+vec2(0.,e.y))-lum(p-vec2(0.,e.y)));
    float line=step(.14,edge);
    vec3 black=vec3(.02,.01,.05), sheet=mix(tint,vec3(1.),.86);
    float m=l<.2?1.:l<.36?max(pen(q,.75,70.,.62),pen(q,-.8,70.,.35)):l<.55?pen(q,.75,70.,.42):0.;
    vec3 a=mix(sheet,black,max(m,line));
    if(ink>.8) a=mix(black,sheet,max(step(.74,l),line*.9));
    o=mix(o,a,step(.18,ink));
  }
  if(lines>.003){
    // Focus lines, inked by hand: in bunches, and different in every drawing.
    float n=96., a=(atan(q.y,q.x)/6.28318+.5)*n, i=floor(a);
    float h=h2(vec2(i,tick)), g=n2(vec2(i*.17,tick)), s=abs(fract(a)-.5-(h-.5)*.4)*2.;
    float from=mix(.92,.36,h*g*1.5)+(1.-lines)*.4;
    float w=smoothstep(from,from+.7,r)*step(.34,g)*1.5;
    vec3 col=ink>.8?mix(tint,vec3(1.),.86):ink>.18?vec3(.02,.01,.05):mix(tint,vec3(1.),.82);
    if(w>0.) { o=mix(o,vec3(.03,.02,.07),step(s,w+.12)*step(ink,.18)*.75); o=mix(o,col,step(s,w)); }
  }
  gl_FragColor=vec4(o,1.);
}`,
};
