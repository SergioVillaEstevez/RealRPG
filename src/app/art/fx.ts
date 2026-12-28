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

/** What a blow is made of. It is told by its colour, so nobody has to say it. */
export type Style = 'puro' | ElementId;
const STYLES: Style[] = ['puro', 'fuego', 'hielo', 'rayo', 'veneno', 'luz', 'sombra'];
const BY_COLOR = new Map<string, Style>(
  Object.entries(ELEMENTS).map(([id, e]) => [e.color, id as ElementId]),
);
export const styleOf = (color: string): Style => BY_COLOR.get(color) ?? 'puro';

const NOISE = `float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }`;
const FLAT = `varying vec2 p; void main(){ p=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;

/** Painted, not lit: flat tones with hard edges that also stand out against a clear sky. */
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
/** Three tones of one colour: dark for the edge, its own, and nearly white for the heart. */
const TONES = `vec3 deep=c*vec3(.32,.2,.42), pale=mix(c*1.1,vec3(1.),.24);`;

/** Half a moon that opens around +Y: thin at the ends and wide in the middle. */
export function moon(): BufferGeometry {
  const N = 48;
  const all = Math.PI * 1.25;
  const g = new RingGeometry(0.4, 1, N, 1, Math.PI / 2 - all / 2, all);
  const [p, uv] = [g.attributes['position'], g.attributes['uv']];
  for (let i = 0; i <= N; i++) {
    const r = 1 - 0.62 * Math.sin((i / N) * Math.PI) ** 0.8;
    const a = Math.PI / 2 - all / 2 + (i / N) * all;
    p.setXY(i, Math.cos(a) * r, Math.sin(a) * r);
    uv.setXY(i, i / N, 0);
    uv.setXY(i + N + 1, i / N, 1);
  }
  return g;
}
/** The stroke of a blade: it is drawn in an instant and then wears away like dry ink. */
export function stroke(color: string, style = styleOf(color)) {
  return material(
    { c: { value: new Color(color) }, e: { value: STYLES.indexOf(style) } },
    `uniform vec3 c; uniform float k,seed; uniform int e; varying vec2 p;
void main(){
  ${TONES}
  float x=p.x,y=p.y;
  float head=1.-pow(1.-min(1.,k*3.4),3.);
  if(x>head) discard;
  float tail=max(0.,k-.18)/.82;
  // Bristles run along the stroke.
  float hair=n2(vec2(y*17.+seed,x*2.6-k*1.5)), rag=n2(vec2(x*9.+seed,y*2.+k*3.));
  float inner=.24+rag*.36;
  if(e==1) inner=.05+n2(vec2(x*13.,y*3.+k*9.+seed))*.62;
  if(e==2){ vec2 q=floor(vec2(x*26.,y*5.)); inner=.08+h2(q+seed)*.4; hair=h2(q*1.7+seed); }
  if(e==4) inner=.12+.3*pow(abs(sin(x*31.+seed)),.6);
  float edge=y-inner*(.45+tail);
  float worn=mix(.02,1.08,tail*tail*.55+tail*.45+(1.-x/max(head,.01))*tail*.35);
  if(edge<0.||hair*.75+y*.28<worn) discard;
  vec3 o=mix(deep,c*1.12,step(.075,edge));
  o=mix(o,pale,step(.72,y+hair*.16));
  o=mix(o,vec3(1.02),step(.93,y+hair*.05));
  if(e==6){ o=mix(vec3(.02,.0,.05),o,step(.8,y+hair*.1)); o=mix(o,c*1.5,step(edge,.09)); }
  if(e==3){ float z=abs(y-.45-.25*(abs(fract(x*7.+seed)-.5)*2.-.5)-.1*hair); o=mix(o,vec3(1.1),step(z,.045)); }
  if(e==5) o=mix(o,vec3(1.05),step(.9,sin(x*70.+seed))*step(.3,y));
  gl_FragColor=vec4(o,1.);
}`,
  );
}

/** A star of spikes, as drawn where a blow lands. */
export function star(color: string, rays = 15) {
  return material(
    { c: { value: new Color(color) }, n: { value: rays } },
    `uniform vec3 c; uniform float k,seed,n; varying vec2 p;
void main(){
  ${TONES}
  vec2 u=p*2.-1.; float r=length(u), a=(atan(u.y,u.x)/6.28318+.5)*n;
  float open=1.-pow(1.-min(1.,k*4.),3.), hole=pow(k,1.7)*1.05;
  float i=floor(a), h=h2(vec2(i,seed)), s=abs(fract(a)-.5)*2.;
  float far=(.38+.62*h*h)*open;
  float w=(1.-r/max(far,.001))*(.95-.5*k);
  float heart=(.2+.05*sin(a*6.283*.5))*open*(1.-k*1.6);
  bool spike=s<w&&r>hole;
  if(!spike&&r>heart) discard;
  vec3 o=s<w*.5?vec3(1.05):pale;
  if(spike&&s>w*.8) o=c*1.1;
  if(r<heart) o=r<heart*.72?vec3(1.1):pale;
  gl_FragColor=vec4(o,1.);
}`,
  );
}

/** A ring on the ground with teeth of energy on its edge. */
export function crown(color: string) {
  return material(
    { c: { value: new Color(color) } },
    `uniform vec3 c; uniform float k,seed; varying vec2 p;
void main(){
  ${TONES}
  vec2 u=p*2.-1.; float r=length(u), a=atan(u.y,u.x);
  float teeth=n2(vec2(a*5.+seed,k*2.))*.5+n2(vec2(a*13.-seed,k*5.))*.5;
  float out_=.985-teeth*.16*(1.-k*.4), wide=.3*pow(1.-k,1.3)+.012;
  float y=(r-(out_-wide))/wide;
  if(y<0.||r>out_) discard;
  if(n2(vec2(a*9.+seed,y*2.))<k*k*1.05) discard;
  vec3 o=mix(deep,c*1.1,step(.22,y)); o=mix(o,pale,step(.58,y)); o=mix(o,vec3(1.02),step(.88,y));
  gl_FragColor=vec4(o,mix(.55,1.,step(.4,y)));
}`,
  );
}

/** Energy that climbs around a column. */
export function column(color: string) {
  return material(
    { c: { value: new Color(color) }, t: { value: Math.random() * 9 } },
    `uniform vec3 c; uniform float k,seed,t; varying vec2 p; varying float f;
void main(){
  ${TONES}
  float a=p.x*9., y=p.y;
  float q=n2(vec2(a*2.+y*3.,y*5.-t*7.+seed))*.6+n2(vec2(a*5.-y*2.,y*11.-t*13.))*.4;
  float low=smoothstep(1.,.0,y);
  float v=q*.72+low*.42-k*.75;
  if(v<.5) discard;
  vec3 o=mix(c*.85,pale,step(.64,v)); o=mix(o,vec3(1.02),step(.8,v));
  gl_FragColor=vec4(o,(.5+.5*f)*(1.-k*k)*.92);
}`,
    `varying vec2 p; varying float f; void main(){ p=uv; vec4 m=modelViewMatrix*vec4(position,1.);
  f=abs(dot(normalize(normalMatrix*normal),normalize(-m.xyz))); gl_Position=projectionMatrix*m; }`,
  );
}

/** Tongues of fire in three flat tones, on a plane that faces the camera. */
export function blaze(color: string) {
  return material(
    { c: { value: new Color(color) }, t: { value: Math.random() * 9 } },
    `uniform vec3 c; uniform float k,seed,t; varying vec2 p;
void main(){
  float x=(p.x-.5)*2., y=p.y;
  float q=n2(vec2(x*2.6+seed,y*2.2-t*3.6))*.62+n2(vec2(x*6.-seed,y*4.6-t*6.5))*.38;
  float body=(1.-abs(x)*(1.05+y*.9))*(1.15-y*1.05);
  float v=body+(q-.5)*1.15*smoothstep(0.,.35,y)-pow(k,1.6)*1.15;
  if(v<.18) discard;
  vec3 hot=mix(c,vec3(1.,.93,.55),.72)*1.05;
  vec3 o=mix(c*vec3(.62,.24,.3),c*1.15,step(.3,v)); o=mix(o,hot,step(.52,v)); o=mix(o,vec3(1.1,1.06,.9),step(.78,v));
  gl_FragColor=vec4(o,1.);
}`,
  );
}

/** Sparks drawn as lines along the way they fly. Everything is worked out in the graphics card. */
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
    const s = 0.5 + Math.random();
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
void main(){ float y=abs(p.y); float w=p.x*(1.-p.x*.25); if(y>w) discard;
  gl_FragColor=vec4(mix(c*1.15,vec3(1.1),step(y,w*.4)),1.); }`,
    `attribute vec3 end; uniform vec3 at; uniform float k,size,inward; varying vec2 p;
vec3 way(float t){ return at+position*(1.-exp(-t*3.4))/3.4-vec3(0.,t*t*2.2*(1.-inward),0.); }
void main(){
  p=end.xy;
  float t=k*.55*(.6+end.z*.4); if(inward>.5) t=(1.-k)*.5;
  float back=t-(.035+.05*(1.-k))*end.z*(inward>.5?-1.:1.);
  vec4 a=projectionMatrix*viewMatrix*vec4(way(max(0.,back)),1.), b=projectionMatrix*viewMatrix*vec4(way(t),1.);
  float asp=projectionMatrix[1][1]/projectionMatrix[0][0];
  vec2 d=b.xy/b.w-a.xy/a.w; d.x*=asp; d=length(d)>1e-5?normalize(d):vec2(0.,1.);
  vec4 q=end.x>.5?b:a;
  vec2 s=vec2(-d.y,d.x)*end.y*.019*size*end.z*(1.-k*.8)*projectionMatrix[1][1]; s.x/=asp;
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
void main(){
  vec2 d=p-c; vec3 o=texture2D(tDiffuse,p).rgb;
  if(smear>.003){
    // The edges stretch away from the blow, and the colours come apart.
    vec3 s=vec3(0.); for(int i=0;i<6;i++){ float w=float(i)/5.*smear*.09;
      s+=vec3(texture2D(tDiffuse,p-d*(w+smear*.012)).r,texture2D(tDiffuse,p-d*w).g,texture2D(tDiffuse,p-d*max(0.,w-smear*.012)).b); }
    o=mix(o,s/6.,smoothstep(.02,.2,length(d)));
  }
  vec2 q=vec2(d.x*aspect,d.y); float r=length(q);
  if(dark>.003){ float m=max(o.r,max(o.g,o.b)); o*=mix(1.,.2+.8*smoothstep(.72,.97,m)*(1.-smoothstep(.75,1.3,r)),dark); o+=tint*.06*dark; }
  if(ink>.02){ float l=dot(o,vec3(.3,.55,.15)); vec3 a=mix(vec3(.02,.01,.05),mix(tint,vec3(1.),.82),step(.8,l)); o=mix(o,a,min(1.,ink)); }
  if(lines>.003){
    float n=150., a=(atan(q.y,q.x)/6.28318+.5)*n, tick=floor(t*24.);
    float h=h2(vec2(floor(a),tick)), s=abs(fract(a)-.5)*2.;
    float from=mix(.95,.34,h)+(1.-lines)*.25;
    float w=smoothstep(from,from+.75,r)*step(.55,h2(vec2(floor(a)+7.,tick)));
    o=mix(o,mix(tint,vec3(1.),.6),step(s,w*1.6)*min(1.,lines*1.3)*.85);
  }
  gl_FragColor=vec4(o,1.);
}`,
};
