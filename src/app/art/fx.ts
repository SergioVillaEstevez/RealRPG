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
 * Effects drawn as an animator would: clear shapes with a sharp edge, few tones of one colour and a
 * figure of its own for each element. They cover instead of adding light, so many together never
 * burn the picture.
 */

/** What a blow is made of. It is told by its colour, so nobody has to say it. */
export type Style = 'puro' | ElementId;
export const STYLES: Style[] = ['puro', 'fuego', 'hielo', 'rayo', 'veneno', 'luz', 'sombra'];
const BY_COLOR = new Map<string, Style>(
  Object.entries(ELEMENTS).map(([id, e]) => [e.color, id as ElementId]),
);
export const styleOf = (color: string): Style => BY_COLOR.get(color) ?? 'puro';
/** The colour of the element that is closest to a strong one, so that a power looks like what it is. */
export function kin(color: string): string {
  if (BY_COLOR.has(color)) return color;
  const { h, s } = new Color(color).getHSL({ h: 0, s: 0, l: 0 }, SRGBColorSpace);
  const a = h * 360;
  const id: ElementId | null =
    s < 0.45
      ? null
      : a > 8 && a < 33
        ? 'fuego'
        : a >= 33 && a < 62
          ? 'luz'
          : a >= 80 && a < 150
            ? 'veneno'
            : a > 178 && a < 214
              ? 'hielo'
              : a > 240 && a < 300
                ? 'sombra'
                : null;
  return id ? ELEMENTS[id].color : color;
}

export const NOISE = `float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float f2(vec2 p){ return n2(p)*.56+n2(p*2.1+7.)*.29+n2(p*4.3+3.)*.15; }`;
const FLAT = `varying vec2 p; void main(){ p=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
/** Depth, body, light and heart of each element, as in a painter's box. */
const HUES: Record<Style, [string, string, string, string] | null> = {
  puro: null,
  fuego: ['#b0240c', '#ff641c', '#ffb23e', '#fff0bd'],
  hielo: ['#2c78c8', '#72d2fb', '#c0f0ff', '#f6fdff'],
  rayo: ['#c47400', '#ffbf1f', '#ffe682', '#fffbe2'],
  veneno: ['#176b3c', '#5fd63f', '#c0fa70', '#f4ffd2'],
  luz: ['#cf8a34', '#ffd07a', '#ffecb8', '#fffaf0'],
  sombra: ['#29105e', '#8140e6', '#c795ff', '#f3e4ff'],
};
/** The tones of any colour, for the shaders that use `TONES`. */
export function tonesOf(color: string, style = styleOf(color)): ShaderMaterial['uniforms'] {
  const own = HUES[style];
  const c = new Color(color);
  const white = new Color('#ffffff');
  const four = own
    ? own.map((h) => new Color(h))
    : [
        c.clone().offsetHSL(-0.03, 0.05, -0.2),
        c.clone(),
        c.clone().lerp(white, 0.5),
        c.clone().lerp(white, 0.88),
      ];
  return {
    c: { value: c },
    cA: { value: four[0] },
    cB: { value: four[1] },
    cC: { value: four[2] },
    cD: { value: four[3] },
    e: { value: STYLES.indexOf(style) },
  };
}
/** Goes before the shader of whoever takes `tonesOf`. */
export const TONES = `uniform vec3 c,cA,cB,cC,cD; uniform int e;
// Flat tones with a short step between them, as cel paint.
vec3 ramp(float t){ vec3 o=mix(cA,cB,smoothstep(.2,.29,t)); o=mix(o,cC,smoothstep(.5,.6,t)); return mix(o,cD,smoothstep(.8,.9,t)); }
// A sharp edge where \`x\` crosses zero, one pixel wide at any distance.
float cutout(float x){ return clamp(x/clamp(fwidth(x),1e-4,.03)+.5,0.,1.); }
`;
const NOISES = `float tx(vec2 q){ return texture2D(nMap,q).r; }
float tg(vec2 q){ return texture2D(nMap,q).g; }`;
const FLOW = `float ridge(vec2 q){ return max(0.,1.-abs(n2(q)*2.-1.)); }
float bell(float d,float w){ d/=w; return exp(-d*d); }
vec2 spin(vec2 u,float a){ float s=sin(a),q=cos(a); return vec2(u.x*q-u.y*s,u.x*s+u.y*q); }
/**
 * The figure of an element, more than zero inside: tongue of fire, crystal of snow, bolt, bubble,
 * star or crescent moon. It fills a square from -1 to 1.
 */
float figure(vec2 u,int e){
  if(e==1){ u.x+=sin(u.y*2.6)*.16; float y=u.y*.5+.5; return min(.62*sqrt(max(0.,y))*pow(max(0.,1.-y),.75)*1.25-abs(u.x),1.-abs(u.y)); }
  if(e==2){ float r=length(u), a=mod(atan(u.y,u.x),1.0472)-.5236; vec2 f=r*vec2(cos(a),abs(sin(a)));
    float d=.075*(1.3-r)-f.y; d=min(d,.95-f.x);
    for(int i=0;i<2;i++){ float x=.34+.3*float(i), l=(f.x-x)*.5+f.y*.866; d=max(d,min(.055-abs((f.x-x)*.866-f.y*.5),min(l,.3-.1*float(i)-l))); }
    return max(d,.17-f.x); }
  if(e==3){ float y=u.y, m=y>.0?u.x-y*.5+.16:u.x-y*.5-.16; return min(.24*(1.-abs(y))+.03-abs(m),.95-abs(y)); }
  if(e==4){ float r=length(u); return max(min(.82-r,r-.62),.17-length(u-vec2(-.26,.3))); }
  if(e==6) return min(.8-length(u),length(u-vec2(.36,.2))-.64);
  return .16-pow(abs(u.x),.62)*pow(abs(u.y),.62)-pow(length(u),3.)*.16;
}`;

/** Noise and figures, for those who bring their own `nMap`. */
export const SURE = NOISE + NOISES + FLOW;

function material(
  color: string,
  uniforms: ShaderMaterial['uniforms'],
  fragment: string,
  vertex = FLAT,
  style?: Style,
) {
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
      ...tonesOf(color, style),
      ...uniforms,
    },
    vertexShader: vertex,
    fragmentShader: NATURE_GLSL + 'uniform vec3 tone;\n' + TONES + NOISE + NOISES + FLOW + fragment,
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
/** The way of a blade: a solid crescent whose back is torn in the manner of its element. */
export function stroke(color: string, style = styleOf(color)) {
  return material(
    color,
    {},
    `uniform float k,seed; varying vec2 p;
void main(){
  float x=p.x, y=p.y;
  // The head runs ahead at once; the tail lets go little by little.
  float head=1.06*(1.-pow(1.-min(1.,k*3.4+.22),3.)), tail=1.3*pow(max(0.,k-.14)/.86,1.25)-.35;
  float full=smoothstep(tail,tail+.55,x)*(1.-smoothstep(head-.14,head,x));
  // What tears it from behind: strokes of a dry brush, tongues, crystals, zigzags, drops, feathers or ink.
  float n;
  if(e==1) n=tx(vec2(x*.62+y*.3-k*.5+seed,y*.2))*1.15+tx(vec2(x*1.7+y*.5-k,y*.4+seed))*.5-.32;
  else if(e==2){ float q=x*15.+y*4.+seed, h=h2(vec2(floor(q),3.)); n=.12+(1.-abs(fract(q)-.5)*2.)*(.35+.75*h); }
  else if(e==3){ float q=x*9.+seed+y*1.2, z=abs(fract(q)-.5)*2.; n=.1+step(.5,fract(q+y*1.6))*.55*h2(vec2(floor(q),1.))+z*.4; }
  else if(e==4) n=.5+.3*sin(x*21.+seed+sin(x*9.+seed)*2.)+.16*sin(x*39.-k*5.);
  else if(e==5) n=.12+.85*fract(x*16.+y*3.+seed);
  else if(e==6) n=tx(vec2(x*.4-k*.35+seed,y*.55))*.9+tg(vec2(x*.12+seed,y*1.2))*.35-.1;
  else n=tg(vec2(x*.045+seed,y*1.15))*.75+tx(vec2(x*.3-k*.3+seed,y*.4))*.3;
  float d=y-.34-k*.52+(n-.5)*.85*(1.12-y)-(1.-full)*.95;
  float a=cutout(d); if(a<.004) discard;
  // Thin and clear at the back, solid at the edge that cuts.
  float t=.1+d*1.05-k*.22; t=max(t,step(.93,y)*full*(1.05-k*.6));
  vec3 o=ramp(t);
  if(e==6) o=mix(vec3(.018,.004,.05),o,smoothstep(.24,.36,t+step(d,.035)*.4));
  a*=mix(e==6?.7:.3,.95,smoothstep(.0,.5,d))*(1.-smoothstep(.72,1.,k));
  gl_FragColor=vec4(o*a,a*.93);
}`,
    FLAT,
    style,
  );
}

/** A straight cut across everything: a needle with its two sides of colour. */
export function cut(color: string) {
  return material(
    color,
    {},
    `uniform float k,seed; varying vec2 p;
void main(){
  float x=p.x, y=(p.y-.5)*2., open=1.-pow(1.-min(1.,k*5.+.3),3.), go=1.-k;
  float w=pow(max(0.,sin(3.14159*clamp((x-.5)/open+.5,0.,1.))),1.6);
  float n=tx(vec2(x*.5+seed,.3))-.5;
  float in1=.17*w*go*go-abs(y), out1=(.4+n*.5)*w*go-abs(y+n*.1);
  float a=cutout(out1)*.8, b=cutout(in1); if(a+b<.004) discard;
  vec3 o=mix(cB,cD,b); a=max(a*(.35+.65*go),b);
  gl_FragColor=vec4(o*a,a*.9);
}`,
  );
}

/**
 * Where a blow lands: a star of four points and, around it, the seal of its element, that opens,
 * is emptied from within and is gone.
 */
export function star(color: string, rays = 9) {
  return material(
    color,
    { n: { value: Math.max(6, Math.round(rays / 2)) } },
    `uniform float k,seed,n; varying vec2 p;
void main(){
  vec2 u=p*2.-1.; float r=length(u), a=atan(u.y,u.x)+seed;
  float open=1.-pow(1.-min(1.,k*3.2+.28),3.), go=1.-smoothstep(.1,1.,k), out1=(.45+.5*open), in1=.95*pow(k,1.25);
  float cells=e==5?8.:e==4?9.:e==3?6.:e==6?5.:n;
  float tilt=e==6?r*2.1-k*1.2:0., q=(a+tilt)/6.28318*cells, i=mod(floor(q),cells), h=h2(vec2(i,floor(seed*9.)));
  float side=(fract(q)-.5)*6.28318/cells*r, s=-1.;
  if(e==1){ vec2 t=u/max(r,.01); t=spin(t,r*.9);
    float tongue=tx(t*.23+seed)*.8+tx(t*.55+vec2(seed,-k*.3))*.45; s=min(out1*(.02+1.02*tongue)-r,r-(.12+in1*1.25)*(.25+.95*tongue)); }
  else if(e==2){ float b=mod(a,1.0472)-.5236; vec2 f=r*vec2(cos(b),abs(sin(b))); float w=.035*go+.002;
    s=min(w*(1.25-r)*1.5-f.y,out1-f.x);
    for(int j=0;j<3;j++){ float x=(.3+.2*float(j))*open*1.1, l=(f.x-x)*.5+f.y*.866; s=max(s,min(w*.8-abs((f.x-x)*.866-f.y*.5),min(l,(.27-.06*float(j))*open-l))); }
    s=min(s,r-in1*.8); }
  else if(e==3){ float far=out1*(.55+.45*h), z=(abs(fract(r*3.6+h*7.)*2.-1.)-.5)*.17;
    s=min(.05*go*(1.15-r/far)-abs(side-z),min(far-r,r-in1*.8)); }
  else if(e==4){ float d=out1*(.45+.5*h), sz=(.05+.07*h)*go; s=sz-length(vec2(r-d,side));
    s=max(s,min(out1*(.36+.12*sin(a*5.+seed)+.07*sin(a*9.))-r,r-in1*.75)); }
  else if(e==5){ float l=out1*(mod(i,2.)<.5?.98:.55); s=min(.045*go*(1.-abs(r/l*2.-1.)),1.)-abs(side); s=max(s,.011*go-abs(r-out1*.66)); }
  else if(e==6){ float l=out1*(.7+.3*h); s=.12*go*sin(3.14159*clamp((r-in1*.6)/max(l-in1*.6,.01),0.,1.))-abs(side); }
  else { float l=out1*(.35+.65*h*h); s=.032*go*(1.-r/l)*smoothstep(in1*.8,in1*.8+.1,r)-abs(side); }
  s=min(s,.97-r);
  // The heart: it pops at once and leaves before the rest.
  vec2 v=spin(u,.5+seed); float m=pow(abs(v.x),.55)+pow(abs(v.y),.55), pop=max(0.,1.-k*2.3);
  float heart=.72*open*pop-m;
  float A=cutout(s), B=cutout(heart)*step(.01,pop); float halo=bell(r,.42)*go*go*.16*(1.-smoothstep(.8,1.,r));
  float t=.3+s*(e==1||e==4?1.9:9.)+(1.-r)*.32-k*.25;
  vec3 o=ramp(t); if(e==6) o=mix(cA*.22,cC,smoothstep(.55,.62,t));
  o=mix(o,ramp(.72+heart*1.2),B); float cover=max(A*(1.-smoothstep(e==2?.35:.6,.95,k)),B); if(cover+halo<.004) discard;
  gl_FragColor=vec4(o*cover+cB*halo*(1.-cover),cover*.95);
}`,
  );
}

/**
 * Smoke. Dust is soft and lit by the sun; that of a power is painted in two tones with a sharp
 * edge and breaks into holes. `hot` makes it the ball of an explosion.
 */
export function cloud(color: string, hot = 0) {
  if (new Color(color).getHSL({ h: 0, s: 0, l: 0 }, SRGBColorSpace).s < 0.45) hot = -1;
  return material(
    color,
    { hot: { value: hot } },
    `uniform float k,seed,hot; varying vec2 p; varying vec3 vP;
vec2 turnd; vec2 warp; float open;
float den(vec2 u){
  vec2 q=vec2(u.x*turnd.x-u.y*turnd.y,u.x*turnd.y+u.y*turnd.x)*(.27-.09*open)+seed*.137+warp;
  float n=hot<-.5?tx(q)*.58+tx(q*2.6-vec2(0.,k*.06))*.29+tg(q*5.3)*.13:tx(q*.8)*.72+tx(q*1.9-vec2(0.,k*.1))*.28;
  return (1.-length(u)/(open*.95))*1.15+(n-.52)*1.9; }
void main(){
  vec2 u=p*2.-1.; open=1.-pow(1.-min(1.,k*1.9+.38),3.); turnd=vec2(cos(seed+k*.5),sin(seed+k*.5));
  warp=(vec2(tx(u*.13+seed*.31+k*.05),tx(u*.13-seed*.23-k*.05))-.5)*.16;
  float d=den(u), rim=1.-smoothstep(.85,1.,length(u));
  vec3 L=normalize((viewMatrix*vec4(sSun,0.)).xyz);
  if(hot<-.5){
    float a=smoothstep(.0,.62,d-k*.35)*(1.-smoothstep(.4,1.,k))*rim; if(a<.006) discard;
    vec3 n=normalize(vec3(d-den(u+vec2(.08,0.)),d-den(u+vec2(0.,.08)),.17)), eye=normalize(cameraPosition-vP);
    float day=smoothstep(-.6,.9,dot(n,L)), thin=1.-smoothstep(.0,.8,d);
    vec3 light=tone*(.38+.72*day+.35*thin*max(0.,-L.z))+lamps(vP,eye)*.42*(.5+.5*n.y);
    gl_FragColor=vec4(c*.95*light*a,a*.53); return;
  }
  // It is eaten from its edges and from its thin places at once.
  float s=min(d-k*1.15,rim-.2), a=cutout(s); if(a<.004) discard;
  // The same shape a little towards the light tells the lit side from the shaded one.
  float lit=d-den(u+normalize(L.xy+.001)*.2);
  float t=.12+s*.42+clamp(lit*.8,-.15,.3)+max(0.,hot)*(.42-k*.6);
  vec3 o=ramp(min(t,hot>.0?1.:.78));
  if(e==6) o=mix(vec3(.02,.006,.05),mix(cA,cB,.5),smoothstep(.36,.44,t)+(1.-smoothstep(.0,.05,s)));
  a*=(hot>.0?.92:e==6?.8:.62)*(1.-smoothstep(.7,1.,k));
  gl_FragColor=vec4(o*a,a*.96);
}`,
    // Never in front of the eyes.
    `varying vec2 p; varying vec3 vP; void main(){ p=uv; vP=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
  if(-(modelViewMatrix*vec4(0.,0.,0.,1.)).z<2.6) gl_Position=vec4(0.,0.,2.,1.); }`,
  );
}

/**
 * Living shadow, painted with a dry brush: ink inside, torn into tongues that go up, and a thin line
 * of cold light along some of its edges. `lie` lays it along the ground, as what is left on the way.
 */
export function gloom(color: string, lie = false) {
  return material(
    color,
    { lie: { value: lie ? 1 : 0 } },
    `uniform float k,seed,lie; varying vec2 p;
void main(){
  vec2 u=p*2.-1.;
  // Everything flows one way: up, or back along the way that was made.
  vec2 q=lie>.5?vec2(u.x*2.4+k*1.6,u.y*1.3):vec2(u.x*2.3,u.y*1.05-k*2.6); q+=seed;
  vec2 w=vec2(f2(q),f2(q+5.2))-.5;
  float n=f2(q*1.7+w*3.)*.72+f2(q*vec2(5.5,2.6)+w*6.)*.28, s;
  if(lie>.5){ u.y+=w.y*.7; s=(.8-abs(u.y)/(.7-.45*u.x*u.x))*(1.-pow(abs(u.x),4.)); }
  else {
    // The higher, the more it curls, and it ends in a point.
    float up=u.y*.5+.5; u.x+=w.x*1.5*up+sin(u.y*3.2+seed)*.13*up;
    float wide=.62*sqrt(max(.02,1.-up*.92))*smoothstep(-.12,.22,up);
    s=1.-length(vec2(u.x/max(.05,wide),max(0.,abs(u.y+.1)-.35)/.62));
  }
  s=s*.95+(n-.5)*(lie>.5?1.3:2.1)-k*1.05-.02;
  vec2 b=1.-abs(p*2.-1.); s-=smoothstep(.2,.0,min(b.x,b.y))*1.5+(lie>.5?0.:max(0.,u.y-.1)*.75);
  float A=cutout(s); if(A<.004) discard;
  // Threads of violet turn inside the ink, with the grain of a brush.
  float thread=ridge(q*1.6+w*3.6), grain=tx(p*.9+seed)-.5;
  vec3 o=mix(vec3(.014,.007,.034),cA*.5,smoothstep(.42,.75,n+grain*.35));
  o=mix(o,mix(cA,cB,.45),smoothstep(.88,.98,thread+grain*.2)*.6);
  float lit=smoothstep(.42,.6,f2(q*.9+9.));
  o=mix(o,cB,smoothstep(.1,.02,s)*lit*.85); o=mix(o,cC,smoothstep(.035,.0,s)*lit*.9);
  float a=A*(lie>.5?.82:.95)*(1.-smoothstep(.8,1.,k));
  gl_FragColor=vec4(o*a,a);
}`,
  );
}

/** Wave that runs over the ground: a sharp ring that thins, with its element at its heels. */
export function crown(color: string) {
  return material(
    color,
    {},
    `uniform float k,seed; varying vec2 p;
void main(){
  vec2 u=p*2.-1.; float r=length(u), a=atan(u.y,u.x)+seed, go=1.-smoothstep(.1,1.,k); vec2 t=u/max(r,.01);
  float n;
  if(e==2){ float q=a*5.7296*.5, h=h2(vec2(mod(floor(q),18.),1.)); n=(1.-abs(fract(q)-.5)*2.)*(.3+.7*h); }
  else if(e==3) n=abs(fract(a*2.2282)-.5)*2.*(.3+.7*h2(vec2(mod(floor(a*2.2282),14.),2.)));
  else if(e==4) n=.5+.5*sin(a*11.+seed);
  else if(e==5) n=fract(a*3.8197);
  else n=smoothstep(.25,.75,tx(spin(t,r*.7)*.3+seed));
  float ring=.017*go+.002-abs(r-.94), wake=min(r-(.9-(.06+.34*n)*go),.9-r), thin=.006*go-abs(r-.66-.1*k);
  float A=cutout(ring), B=cutout(wake)*smoothstep(.45,.92,r), C=cutout(thin)*step(.42,tx(t*.2+seed*2.));
  float cover=max(A,max(B*.5,C*.7))*(1.-smoothstep(.6,1.,k)); if(cover<.004) discard;
  vec3 o=mix(mix(cA,cB,smoothstep(.6,.9,r)),mix(cB,cC,go),max(A,C)); if(e==6) o=mix(cA*.35,cC,max(A,C));
  gl_FragColor=vec4(o*cover,cover*.92);
}`,
  );
}
/** Circle in the air: thin arcs that turn and close. */
export function hoop(color: string) {
  return material(
    color,
    {},
    `uniform float k,seed; varying vec2 p;
void main(){
  vec2 u=p*2.-1.; float r=length(u), a=atan(u.y,u.x), go=1.-smoothstep(.2,1.,k), A=0., B=0.;
  for(int i=0;i<2;i++){
    float f=float(i), d=a*(i==1?-1.:1.)+k*(5.-f*2.)+seed+f*2.1, arc=smoothstep(-.35,.9,cos(d));
    float s=(.03-f*.014)*arc*go-abs(r-.92+f*.13); if(i==0) A=cutout(s); else B=cutout(s);
  }
  float cover=max(A,B*.75); if(cover<.004) discard;
  gl_FragColor=vec4(mix(cC,cD,A)*cover,cover*.9);
}`,
  );
}

const SIDES = `varying vec2 p; varying float f; void main(){ p=uv; vec4 m=modelViewMatrix*vec4(position,1.);
  f=abs(dot(normalize(normalMatrix*normal),normalize(-m.xyz))); gl_Position=projectionMatrix*m; }`;
/** Light that climbs around a column, in long flat threads. */
export function column(color: string) {
  return material(
    color,
    { t: { value: Math.random() * 9 } },
    `uniform float k,seed,t; varying vec2 p; varying float f;
void main(){
  float a=p.x*6.28318, y=p.y; vec2 ring=vec2(cos(a+y*1.6),sin(a+y*1.6));
  float n=tx(ring*.16+vec2(seed,y*.16-t*.34))*.62+tx(ring*.33+vec2(y*.3-t*.6,seed))*.38;
  // It is eaten from above; in front it is almost clear: someone is inside.
  float s=n-.37-y*.42-k*.55; float A=cutout(s); float back=gl_FrontFacing?.4:.85;
  float side=smoothstep(.02,.3,f), v=side*back*(1.-smoothstep(.6,1.,k));
  float veil=pow(max(0.,1.-y),2.)*smoothstep(.0,.3,y)*smoothstep(.1,.75,f)*.13*v; float cover=A*v; if(cover+veil<.004) discard;
  vec3 o=ramp(.2+s*2.2+(1.-y)*.18); if(e==6) o=mix(cA*.3,cB,smoothstep(.1,.2,s));
  gl_FragColor=vec4(o*cover+cB*veil*(1.-A),cover*.9);
}`,
    SIDES,
  );
}

/** Fire on a plane that faces the camera: flat tongues, one inside another, that break as they climb. */
export function blaze(color: string) {
  return material(
    color,
    { t: { value: Math.random() * 9 } },
    `uniform float k,seed,t; varying vec2 p;
void main(){
  float x=(p.x-.5)*2., y=p.y;
  float n=tx(vec2(x*.27+seed,y*.24-t*.4))*.66+tx(vec2(x*.6-seed,y*.55-t*.8))*.34;
  // Several tongues, each one with its height, and none of them still.
  float tongue=smoothstep(.3,.72,tx(vec2(x*.52+seed*1.7,t*.07)));
  float s=x+(n-.5)*1.1*y;
  float body=.8-pow(abs(s),2.2)*1.2-y*(1.75-1.05*tongue)+(n-.5)*(.55+y*2.1)-k*1.05;
  body=min(body,(.97-abs(x))*2.)-smoothstep(.62,1.,y)*1.1; float A=cutout(body);
  float bits=0.;
  for(int i=0;i<4;i++){ float j=float(i), l=fract(t*(.5+.12*j)+h2(vec2(j,seed)));
    vec2 m=vec2((h2(vec2(j,seed+5.))-.5)*1.2+sin(l*7.+j)*.09,.15+l*.82);
    bits=max(bits,cutout(.026*(1.-l)-abs(x-m.x)-abs(y-m.y)*.55)); }
  bits*=step(k,.8); float low=smoothstep(.0,.08,y); float cover=max(A*low,bits); if(cover<.004) discard;
  vec3 o=ramp(.12+body*.95); if(e==6) o=mix(cA*.25,cB,smoothstep(.0,.05,.06-abs(body-.05))+smoothstep(.55,.62,body)*.5);
  o=mix(o,cC,bits*(1.-A)); cover*=.92*(1.-smoothstep(.85,1.,k));
  gl_FragColor=vec4(o*cover,cover*.95);
}`,
  );
}

/** A flat ribbon that runs along a path: `p.x` goes from its tail to its head. */
export function ribbon(color: string) {
  return material(
    color,
    {},
    `uniform float k,seed; varying vec2 p;
void main(){
  float x=p.x, y=p.y*2.-1., head=min(1.08,k*2.4+.1), back=max(0.,k*1.75-.75);
  float full=smoothstep(back,back+.5,x)*(1.-smoothstep(head-.12,head,x));
  float n=tx(vec2(x*.8-k*.6,seed))-.5, s=full*(.8+n*.9)-abs(y-n*.6);
  float a=cutout(s)*(1.-smoothstep(.8,1.,k)); if(a<.004) discard;
  vec3 o=ramp(.25+s*.85); a*=mix(.55,.95,smoothstep(.0,.35,s));
  gl_FragColor=vec4(o*a,a*.92);
}`,
  );
}

/** What stays on the ground under a blow: scorched earth with embers, frost, or a stain of colour. */
export function stain(color: string) {
  return material(
    color,
    {},
    `uniform float k,seed; varying vec2 p;
void main(){
  vec2 u=p*2.-1.; float r=length(u); vec2 q=u*.34+seed;
  float n=tx(q)*.65+tx(q*2.7)*.35, open=1.-pow(1.-min(1.,k*6.+.15),3.), go=1.-smoothstep(.45,1.,k);
  float s=(1.-r/(open*.98))+(n-.5)*.95, spot=smoothstep(.0,.3,s)*(1.-smoothstep(.9,1.,r));
  float v=abs(tx(q*1.6+.4)-.5)*2., crack=.07*(1.-k*1.1)-v*.55;
  vec3 ground=vec3(.03,.024,.022); float a=spot*go*.55;
  if(e==2){ // Needles of frost that grow from the middle.
    float w=abs(tg(q*2.3)-.5)*2.; ground=mix(cB*.8,cD,smoothstep(.16,.1,w))*tone; a=spot*go*(.4+.45*smoothstep(.16,.1,w)); crack=-1.; }
  else if(e==4){ ground=mix(cA*.7,cB,cutout(.05-abs(s-.12))); a=cutout(min(s-.07,.95-r))*go*.6; crack=.09-length(fract(q*7.)-.5)+(h2(floor(q*7.))-.6)*.3; }
  else if(e==5) { ground=cB; a=spot*go*.18; crack=.03*go-abs(r-.72*open); }
  else if(e==0) a*=.6;
  float A=cutout(crack)*spot*go; float cover=max(a,A*.9); if(cover<.004) discard;
  vec3 o=mix(ground,e==6?cB:mix(cB,cC,smoothstep(.02,.06,crack)),A);
  gl_FragColor=vec4(o*cover,cover*.96);
}`,
  );
}

/** Lightning: a white line inside a band of its colour. `p.y` goes across it. */
export function arc(color: string) {
  return material(
    color,
    { o: { value: 1 } },
    `uniform float o; varying vec2 p;
void main(){ float y=abs(p.y*2.-1.), w=p.x*min(1.,o);
  float A=cutout(.13*w-y), B=cutout(.34*w-y), far=pow(max(0.,1.-y),3.)*.16*w; float cover=max(A,B*.9); if(cover+far<.004) discard;
  vec3 q=mix(mix(cB,cC,smoothstep(.34,.12,y)),cD,A);
  gl_FragColor=vec4(q*cover+cB*far*(1.-cover),cover*.95); }`,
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
      ...tonesOf(color, ice ? 'hielo' : undefined),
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
    fragmentShader: `${NATURE_GLSL} ${TONES} uniform vec3 tone; uniform float k,ice,raw; varying vec3 vP,vN,q;
void main(){
  vec3 eye=normalize(cameraPosition-vP), n=normalize(vN); if(dot(n,eye)<0.) n=-n;
  vec2 g=vec2(q.x+q.z,q.y)*.9; vec4 t=texture2D(nMap,g), f=texture2D(nMap,g*3.1);
  n=normalize(n+(vec3(f.r,t.g,f.g)-.5)*mix(.55,.22,ice));
  float out1=1.-smoothstep(.72,1.,k); if(f.r*.7+t.r*.3>out1*1.3) discard;
  vec3 light=daylight(n,sSun,0.)*tone+lamps(vP,n);
  float crack=1.-smoothstep(.0,mix(.055,.1,ice),abs(t.r-.5)*2.);
  // Stone: dark, dusty on top, with the power still burning in its cracks.
  vec3 rock=mix(vec3(.19,.17,.165),vec3(.42,.38,.34),f.g*.6+n.y*.3)*light;
  rock=mix(rock,c*(.65+.6*f.g)*light,raw);
  float h=crack*(1.1-k*1.5)*(1.-raw); rock=mix(rock,ramp(h),smoothstep(.25,.4,h)*.9);
  // Ice: each face has one flat tone, with light at its edges and a white cut across it.
  float face=dot(normalize(vN),sSun)*.32+.42+clamp(vN.y,0.,1.)*.12, rim=pow(1.-max(0.,dot(normalize(vN),eye)),2.2);
  float vein=smoothstep(.05,.03,abs(fract(q.y*.9+q.x*1.7+q.z)-.5)*.6);
  vec3 cold=mix(ramp(min(.79,face+rim*.35)),cD,vein*.6)*(light*.45+.5);
  gl_FragColor=vec4(min(mix(rock,cold,ice),vec3(1.)),1.); }`,
  });
}

/** Sparks: thin splinters that fly out, bounce on the ground and shrink until they go out. */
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
    color,
    {
      at: { value: at.clone() },
      size: { value: o.size ?? 1 },
      inward: { value: o.inward ? 1 : 0 },
      low: { value: o.low ?? -1e4 },
    },
    `uniform float k; varying vec2 p;
void main(){ float x=p.x, w=min(x*1.15,(1.-x)*5.), s=w-abs(p.y); float a=cutout(s); if(a<.004) discard;
  vec3 o=ramp(.95-k*.75+s*.25); gl_FragColor=vec4(o*a,a*.9); }`,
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

/**
 * Small figures of the element that fly out, slow down in the air, turn and shrink: snow, embers,
 * bolts, bubbles, stars or moons. They are one drawing, moved by the card.
 */
export function figures(
  at: Vector3,
  color: string,
  n: number,
  power: number,
  size = 1,
): { g: BufferGeometry; m: ShaderMaterial } {
  const vel = new Float32Array(n * 12);
  const own = new Float32Array(n * 16);
  const idx: number[] = [];
  const v = new Vector3();
  for (let i = 0; i < n; i++) {
    v.set(Math.random() - 0.5, Math.random() * 0.8 - 0.25, Math.random() - 0.5)
      .normalize()
      .multiplyScalar(power * (1.2 + Math.random() * 3));
    const mine = [Math.random(), Math.random()];
    for (let j = 0; j < 4; j++) {
      vel.set([v.x, v.y, v.z], (i * 4 + j) * 3);
      own.set([(j >> 1) * 2 - 1, (j & 1) * 2 - 1, ...mine], (i * 4 + j) * 4);
    }
    const b = i * 4;
    idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(vel, 3));
  g.setAttribute('own', new BufferAttribute(own, 4));
  g.setIndex(idx);
  const m = material(
    color,
    { at: { value: at.clone() }, size: { value: size } },
    `uniform float k; varying vec2 p; varying float h;
void main(){ float s=figure(p,e), a=cutout(s); if(a<.004) discard;
  vec3 o=ramp(.5+s*2.2+h*.25-k*.3); if(e==6) o=mix(cB,cC,h); a*=.95; gl_FragColor=vec4(o*a,a*.95); }`,
    `attribute vec4 own; uniform vec3 at; uniform float k,size; uniform int e; varying vec2 p; varying float h;
void main(){
  p=own.xy; h=own.z; float late=own.w*.18, t=clamp((k-late)/(.82-own.w*.1),0.,1.);
  // Fire, light and bubbles climb; ice falls.
  float lift=e==1?1.5:e==5||e==4?.9:e==2?-.7:.1;
  vec3 o=at+position*(1.-exp(-t*3.4))/3.4+vec3(sin(t*5.+h*20.)*.09,lift*t*t,0.);
  float s=size*(.06+.075*own.w)*(e==0?.75:1.15)*min(1.,t*9.)*(1.-t*t), a=e==1?sin(t*9.+h*9.)*.3:e==3?h*6.28:(h-.5)*5.+t*(h>.5?2.4:-2.4);
  vec2 q=vec2(own.x*cos(a)-own.y*sin(a),own.x*sin(a)+own.y*cos(a));
  vec4 w=viewMatrix*vec4(o,1.); w.xy+=q*s; gl_Position=projectionMatrix*w;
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
