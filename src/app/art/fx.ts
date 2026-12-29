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
  Vector4,
} from 'three';
import { ElementId, ELEMENTS } from '../core/elements';
import { TONE } from './kit';
import { NATURE_GLSL, sow } from './nature';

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
  // What burns goes from red to orange and to the yellow of a flame, never to pink.
  float fire=smoothstep(.5,.9,neon.r)*smoothstep(.01,.07,neon.g-neon.b)*(1.-smoothstep(.35,.6,neon.g));
  neon=mix(neon,vec3(1.,.27,.035),fire*.7); deep=mix(deep,vec3(.42,.035,.004),fire);
  pale=mix(pale,vec3(1.,.56,.15),fire); white=mix(white,vec3(1.3,.95,.5),fire);
  // Yellow and pale green shine so much by themselves that they would burn the picture.
  float calm=mix(1.,.5,smoothstep(.45,.9,dot(neon,vec3(.25,.6,.15))));`;
/** Colour of something that burns, from what is about to go out to what blinds. */
const BURN = `vec3 heat(float t,vec3 deep,vec3 neon,vec3 pale,vec3 white){
  vec3 o=mix(deep*.6,neon,smoothstep(.0,.38,t)); o=mix(o,pale*1.2,smoothstep(.34,.72,t)); return mix(o,white*1.25,smoothstep(.7,1.1,t)); }
float tx(vec2 q){ return texture2D(nMap,q).r; }
float tg(vec2 q){ return texture2D(nMap,q).g; }`;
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
    uniforms: {
      ...sow(),
      tone: TONE,
      k: { value: 0 },
      seed: { value: Math.random() * 50 },
      ...uniforms,
    },
    vertexShader: vertex,
    fragmentShader: NATURE_GLSL + 'uniform vec3 tone;\n' + NOISE + FLOW + BURN + fragment,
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
  // What stays behind the edge is air that was torn: it breaks into wisps and streaks.
  float wisp=tx(vec2(x*.34-k*.22+seed,w*.3))*.6+tx(vec2(x*.9-k*.5,w*.75+seed))*.4, streak=tg(vec2(x*.05+seed,w*1.3));
  float torn=smoothstep(.4+k*.45,.68+k*.3,wisp+w*.16);
  float a=along*veil*thin*torn*(.22+.75*th*th+.55*fine*fine+.5*streak*streak);
  // The razor, thick in the middle and gone at both ends.
  float mid=pow(max(0.,sin(min(1.,x/max(head,.01))*3.14159)),.55);
  float at=.935+bend*.02, line=bell(y-at,.012+.026*mid*(1.-k*.6))*mid, aura=bell(y-at,.1)*mid;
  float second=bell(w-.7,.013)*mid*step(.35,fract(seed*7.3))*.6;
  float out1=1.-smoothstep(.5,1.,k);
  vec3 o=mix(deep*1.5,neon,smoothstep(.15,.85,w)); o=mix(o,pale,fine*w*.7);
  if(e==1) o=heat(torn*(1.1-k*1.2)*w,deep,neon,pale,white)*1.5;
  vec3 sum=o*a*1.05+neon*aura*along*.34+pale*second*along*.6+white*line*along*1.9;
  float body=.35;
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
  gl_FragColor=vec4(sum,a*.3);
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
  // The flare that a lens draws from side to side.
  float lens=bell(u.y,.011)*exp(-abs(u.x)*3.4)*go*go*1.4+bell(u.y,.05)*exp(-abs(u.x)*4.5)*go*go*.3;
  float edge=1.-smoothstep(.86,1.,r);
  vec3 o=(white*(sum*1.6*go+heart*1.4)+neon*(hair*.5*go+halo*1.5+lens))*edge*mix(.5,1.,calm*2.-1.);
  float cover=min(1.,(sum+hair*.3)*go+heart+halo*.5+lens*.5)*edge; if(cover<.003) discard;
  gl_FragColor=vec4(o,cover*.25);
}`,
  );
}

/**
 * Smoke with body: it has a lit side and a shaded one, and the light of lamps and blows reaches it.
 * `hot` makes it the ball of an explosion, that cools from its edges into smoke.
 */
export function cloud(color: string, hot = 0) {
  if (new Color(color).getHSL({ h: 0, s: 0, l: 0 }, SRGBColorSpace).s < 0.45) hot = -1;
  return material(
    {
      c: { value: new Color(color) },
      hot: { value: hot },
      dark: { value: +(styleOf(color) === 'sombra') },
    },
    `uniform vec3 c; uniform float k,seed,hot,dark; varying vec2 p; varying vec3 vP;
vec2 turnd; vec2 warp; float open;
float den(vec2 u){
  vec2 q=vec2(u.x*turnd.x-u.y*turnd.y,u.x*turnd.y+u.y*turnd.x)*(.27-.09*open)+seed*.137+warp;
  float n=tx(q)*.58+tx(q*2.6-vec2(0.,k*.06))*.29+tg(q*5.3)*.13;
  return (1.-length(u)/(open*.95))*1.15+(n-.52)*1.9; }
void main(){
  ${TONES}
  vec2 u=p*2.-1.; open=1.-pow(1.-min(1.,k*1.9+.38),3.); turnd=vec2(cos(seed+k*.5),sin(seed+k*.5));
  warp=(vec2(tx(u*.13+seed*.31+k*.05),tx(u*.13-seed*.23-k*.05))-.5)*.16;
  float d=den(u), out1=1.-smoothstep(.4,1.,k);
  float a=smoothstep(.0,.62,d-k*.35)*out1*(1.-smoothstep(.85,1.,length(u))); if(a<.006) discard;
  // It thins towards its edges: that is its shape, and shape is what the light needs.
  vec3 n=normalize(vec3(d-den(u+vec2(.08,0.)),d-den(u+vec2(0.,.08)),.17));
  vec3 L=normalize((viewMatrix*vec4(sSun,0.)).xyz), eye=normalize(cameraPosition-vP);
  float day=smoothstep(-.6,.9,dot(n,L)), thin=1.-smoothstep(.0,.8,d);
  vec3 light=tone*(.38+.72*day+.35*thin*max(0.,-L.z))+lamps(vP,eye)*.42*(.5+.5*n.y);
  float grey=step(hot,-.5);
  vec3 body=mix(mix(vec3(.17,.155,.15),mix(vec3(.4),neon,.62)*.75,1.-fire),c*.95,grey); body=mix(body,vec3(.035,.026,.045),dark);
  vec3 o=body*light;
  float t=max(0.,hot)*max(0.,d*.8+.62-k*2.5), glow=smoothstep(.02,.3,t);
  o=mix(o,heat(t,deep,neon,pale,white)*mix(1.25,.35,(1.-calm)*2.),glow);
  // Power without fire still shines by itself, more where it is thin.
  o+=neon*(1.-grey)*(1.-glow)*(.1+.5*thin*(1.-fire*.75))*pow(max(0.,1.-k),1.5)*calm*(1.-dark*.72);
  gl_FragColor=vec4(o*a,a*mix(.62,.9,max(glow,max(fire,dark)))*mix(1.,.85,grey));
}`,
    // Never in front of the eyes.
    `varying vec2 p; varying vec3 vP; void main(){ p=uv; vP=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
  if(-(modelViewMatrix*vec4(0.,0.,0.,1.)).z<2.6) gl_Position=vec4(0.,0.,2.,1.); }`,
  );
}

/** Wave that runs over the ground: a thin front of light that lifts the dust behind it. */
export function crown(color: string) {
  return material(
    { c: { value: new Color(color) } },
    `uniform vec3 c; uniform float k,seed; varying vec2 p;
void main(){
  ${TONES}
  vec2 u=p*2.-1.; float r=length(u); vec2 t=u/max(r,.01);
  float n=tx(u*.42+seed)*.6+tx(u*1.1-seed)*.4, at=.9+(tx(t*.21+seed)-.5)*.07, go=1.-smoothstep(.2,1.,k);
  float front=bell(r-at,.010+.014*go), glow=bell(r-at,.075), part=.25+.75*smoothstep(.35,.65,tx(t*.17+seed*2.));
  float band=smoothstep(at-.5-k*.2,at-.04,r)*(1.-smoothstep(at-.02,at+.05,r));
  float dust=band*smoothstep(.38+k*.3,.78,n+band*.16)*go;
  float slope=clamp(.5+(n-tx(u*.42+seed+sSun.xz*.03)*.6-.2)*3.,0.,1.);
  vec3 earth=mix(vec3(.42,.36,.29),neon*.6,.3)*tone*(.5+.6*slope);
  vec3 sum=earth*dust*.75+(white*front*1.25*part+neon*glow*.4*part+neon*dust*.35*(1.-k))*go;
  float cover=min(1.,dust*.75+(front+glow*.2)*go*.4); if(cover<.004) discard;
  gl_FragColor=vec4(sum,cover);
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
    sum+=((i==0?white*1.1:pale*.6)*l+neon*g*.34); cover+=l+g*.25;
  }
  float air=smoothstep(.3,.75,tx(vec2(a*.32,r*.5-k*.3)+seed)); sum*=.25+.75*air; cover*=air*.7;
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
  float up=pow(max(0.,1.-y),1.15), low=bell(y,.05)*.5, go=1.-smoothstep(.35,1.,k);
  // Its sides are thicker to the eye, and in front it is almost clear: someone is inside.
  float side=.35+.65*pow(max(0.,1.-f),1.4); if(gl_FrontFacing) side*=.55;
  // No edge: light has no walls.
  float v=up*side*go*smoothstep(.0,.9,f)*1.35*(.45+.55*tx(vec2(p.x*2.+seed,y*.5-t*.25)))*1.4;
  vec3 sum=(mix(deep,neon,mist)*(.18+mist*.5)+pale*th*1.05+white*fine*1.5+neon*low*.8)*v*calm;
  float cover=min(1.,mist*.4+th*.6+fine+low*.4)*v; if(cover<.004) discard;
  gl_FragColor=vec4(sum,cover*mix(.8,.42,calm));
}`,
    SIDES,
  );
}

/** Fire on a plane that faces the camera: tongues that climb, break and go out in the air. */
export function blaze(color: string) {
  return material(
    { c: { value: new Color(color) }, t: { value: Math.random() * 9 } },
    `uniform vec3 c; uniform float k,seed,t; varying vec2 p;
void main(){
  ${TONES}
  float x=(p.x-.5)*2., y=p.y;
  float n=tx(vec2(x*.17+seed,y*.2-t*.31))*.62+tx(vec2(x*.42-seed,y*.46-t*.6))*.38;
  // Several tongues, each one with its height, and none of them still.
  float tongue=tx(vec2(x*.26+seed*1.7,t*.05))*.65+tx(vec2(x*.6-seed+(n-.5)*.1,t*.11))*.35;
  float s=x+(n-.5)*.95*y;
  float body=.92-pow(abs(s),2.4)*1.15-y*(1.9-1.05*smoothstep(.3,.74,tongue))+(n-.5)*(.5+y*1.9)-k*1.05-abs(x*x*x)*1.1*max(0.,1.-y*5.);
  float f=smoothstep(.02,.3,body)*smoothstep(.0,.15,y)*(1.-smoothstep(.75,1.,abs(x)))*(1.-smoothstep(.85,1.,y));
  float bits=0.;
  for(int i=0;i<5;i++){ float j=float(i), l=fract(t*(.5+.12*j)+h2(vec2(j,seed)));
    vec2 m=vec2((h2(vec2(j,seed+5.))-.5)*1.1+sin(l*7.+j)*.09,.1+l*.88); bits+=bell(length((vec2(x,y)-m)*vec2(1.,.6)),.011*(1.3-l))*(1.-l); }
  bits*=1.-k;
  vec3 sum=heat(body*1.05,deep,neon,pale,white)*f*mix(1.15,.32,(1.-calm)*2.)+white*bits*1.6;
  float cover=min(1.,f*(.35+.3*fire)+bits); if(cover<.004) discard;
  gl_FragColor=vec4(sum,cover*.8);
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
  float air=smoothstep(.28,.7,tx(vec2(x*.7-k*.6,y*.12+seed))); along*=.15+.85*air;
  vec3 sum=(white*core*core*1.3+neon*glow*(.22+th*.6))*along*go;
  float cover=min(1.,core+glow*.3)*along*go; if(cover<.004) discard;
  gl_FragColor=vec4(sum,cover*.4);
}`,
  );
}

/** What stays on the ground under a blow: burnt earth with embers in its cracks, or frost. */
export function stain(color: string) {
  return material(
    { c: { value: new Color(color) }, ice: { value: +(styleOf(color) === 'hielo') } },
    `uniform vec3 c; uniform float k,seed,ice; varying vec2 p;
void main(){
  ${TONES}
  vec2 u=p*2.-1.; float r=length(u); vec2 q=u*.34+seed;
  float n=tx(q)*.6+tx(q*2.7)*.4, open=1.-pow(1.-min(1.,k*6.+.15),3.), go=1.-smoothstep(.55,1.,k);
  float spot=smoothstep(.0,.42,(1.-r/(open*.98))+(n-.5)*.9)*(1.-smoothstep(.9,1.,r));
  // Where two clouds of the noise meet there is a crack.
  float v=abs(tx(q*1.6+.4)-.5)*2., w=abs(tx(q*3.7-.2)-.5)*2.;
  float crack=(1.-smoothstep(.0,.13,v))+(1.-smoothstep(.0,.1,w))*.5;
  float t=crack*(1.15-k*1.5)-r*.35;
  vec3 ember=heat(t,deep,neon,pale,white)*smoothstep(.02,.35,t);
  float burnt=spot*go*mix(.62,.75,ice);
  vec3 ground=mix(vec3(.03,.026,.024),mix(vec3(.7,.86,.95),vec3(1.),tg(q*4.))*tone*.75,ice);
  vec3 sum=ground*burnt+(ember*spot+neon*spot*.12*(1.-k))*go*(1.-ice*.6);
  if(burnt<.004) discard;
  gl_FragColor=vec4(sum,burnt);
}`,
  );
}

/** Lightning: a hair of white light inside its glow. `p.y` goes across it. */
export function arc(color: string) {
  return material(
    { c: { value: new Color(color) }, o: { value: 1 } },
    `uniform vec3 c; uniform float o; varying vec2 p;
void main(){ ${TONES} float y=p.y*2.-1.;
  float core=bell(y,.055), near=bell(y,.16), far=pow(max(0.,1.-abs(y)),2.5);
  vec3 sum=(white*core*2.6+mix(neon,vec3(1.),.35)*near*.8+neon*far*.3)*p.x*o; float a=min(1.,core+near*.4)*p.x*o; if(a+far*o<.004) discard;
  gl_FragColor=vec4(sum,a*.4); }`,
  );
}

/** Stone or ice that breaks out of the ground, lit as everything around it. */
export function mineral(color: string, ice: boolean, raw = false) {
  return new ShaderMaterial({
    transparent: true,
    side: DoubleSide,
    uniforms: {
      ...sow(),
      tone: TONE,
      c: { value: new Color(color) },
      k: { value: 0 },
      ice: { value: +ice },
      /** Pieces of something with its own colour: wood, leaves, earth. */
      raw: { value: +raw },
    },
    vertexShader: `varying vec3 vP,vN,q; void main(){ q=position; vec4 w=vec4(position,1.); vec3 n=normal;
  #ifdef USE_INSTANCING
    w=instanceMatrix*w; n=mat3(instanceMatrix)*n; q+=float(gl_InstanceID)*.37;
  #endif
  w=modelMatrix*w; vP=w.xyz; vN=normalize(mat3(modelMatrix)*n); gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `${NATURE_GLSL} ${NOISE} ${BURN} uniform vec3 c,tone; uniform float k,ice,raw; varying vec3 vP,vN,q;
void main(){
  ${TONES}
  vec3 e=normalize(cameraPosition-vP), n=normalize(vN); if(dot(n,e)<0.) n=-n;
  vec2 g=vec2(q.x+q.z,q.y)*.9; vec4 t=texture2D(nMap,g), f=texture2D(nMap,g*3.1);
  n=normalize(n+(vec3(f.r,t.g,f.g)-.5)*mix(.55,.22,ice));
  float out1=1.-smoothstep(.72,1.,k); if(f.r*.7+t.r*.3>out1*1.3) discard;
  vec3 light=daylight(n,sSun,0.)*tone+lamps(vP,n);
  float crack=1.-smoothstep(.0,mix(.055,.1,ice),abs(t.r-.5)*2.);
  // Stone: dark, dusty on top, with the power still burning in its cracks.
  vec3 rock=mix(vec3(.19,.17,.165),vec3(.42,.38,.34),f.g*.6+n.y*.3)*light;
  rock=mix(rock,c*(.65+.6*f.g)*light,raw);
  float h=crack*(1.1-k*1.5)*(1.-raw); rock+=heat(h,deep,neon,pale,white)*smoothstep(.05,.4,h)*.9;
  // Ice: the sky in its faces, depth inside and white where it is broken.
  float rim=pow(1.-max(0.,dot(n,e)),2.4), shine=pow(max(0.,dot(reflect(-e,n),sSun)),28.);
  vec3 deepIce=mix(neon*vec3(.10,.28,.42),neon*.75+.12,t.r*.6+clamp(n.y,0.,1.)*.35);
  vec3 cold=deepIce*(light*.75+.12)+vec3(.72,.88,.96)*tone*(rim*.62+crack*.3)+vec3(1.)*shine*.7+vec3(.8,.92,1.)*smoothstep(.62,.8,f.g)*.12;
  gl_FragColor=vec4(min(mix(rock,cold,ice),vec3(1.05)),1.); }`,
  });
}

/** Sparks: they fly out blinding, bounce on the ground and cool down until they go out. */
export function sparks(
  at: Vector3,
  color: string,
  n: number,
  power: number,
  o: { inward?: boolean; size?: number; low?: number } = {},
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
      low: { value: o.low ?? -1e4 },
    },
    `uniform vec3 c; uniform float k; varying vec2 p;
void main(){ ${TONES} float y=abs(p.y), x=p.x, w=pow(max(0.,x),1.4)*(1.-smoothstep(.93,1.,x));
  float core=bell(y,.26)*w, glow=bell(y,.6)*w, go=1.-smoothstep(.6,1.,k);
  vec3 o=heat(1.25-k*1.15,deep,neon,pale,white);
  gl_FragColor=vec4((o*core*2.+neon*glow*.55)*go,min(1.,core)*go*.3); }`,
    `attribute vec3 end; uniform vec3 at; uniform float k,size,inward,low; varying vec2 p;
vec3 way(float t){ vec3 o=at+position*(1.-exp(-t*2.6))/2.6-vec3(0.,t*t*4.4*(1.-inward),0.); if(o.y<low) o.y=low+(low-o.y)*.32; return o; }
void main(){
  p=end.xy;
  float t=k*.85*(.55+end.z*.4)+.03; if(inward>.5) t=(1.-k)*.5;
  float back=t-(.05+.06*(1.-k))*min(end.z,1.2)*(inward>.5?-1.:1.);
  vec4 a=projectionMatrix*viewMatrix*vec4(way(max(0.,back)),1.), b=projectionMatrix*viewMatrix*vec4(way(t),1.);
  float asp=projectionMatrix[1][1]/projectionMatrix[0][0];
  vec2 d=b.xy/b.w-a.xy/a.w; d.x*=asp; d=length(d)>1e-5?normalize(d):vec2(0.,1.);
  vec4 q=end.x>.5?b:a;
  vec2 s=vec2(-d.y,d.x)*end.y*.017*size*end.z*(1.-k*.85)*projectionMatrix[1][1]; s.x/=asp;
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
    /** Wave of pressure: where it is on the screen, how far it has gone, its reach and its strength. */
    wave: { value: new Vector4() },
    push: { value: 0 },
  },
  vertexShader: `varying vec2 p; void main(){ p=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 c; uniform vec3 tint; uniform vec4 wave; uniform float aspect,t,smear,lines,flare,dark,push; varying vec2 p;
${NOISE}
void main(){
  vec2 at=p;
  if(push>.001){
    // The air is squeezed in front of a blast, and what is behind is seen bent.
    vec2 e=p-wave.xy; e.x*=aspect; float l=length(e), g=(l-wave.z)/(.03+wave.z*.16);
    vec2 to=e/max(l,.001); to.x/=aspect; at-=to*exp(-g*g)*push*.03;
  }
  vec2 d=p-c; vec3 o=texture2D(tDiffuse,at).rgb; vec2 q=vec2(d.x*aspect,d.y); float r=length(q);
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
