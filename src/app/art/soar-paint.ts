import { NOISE, TONES } from './fx';

/**
 * Flames around a body, on a square that faces the camera. `way` is where the wind takes them, as the
 * camera sees it: sideways it stretches them into a tail, and towards the eye it leaves a crown.
 */
export const FLAME = `${TONES}${NOISE}
uniform float o,t,fast,burst; uniform vec3 way; varying vec2 p;
// A tongue: it opens little by little and ends at once, in a point. No two are the same.
float tooth(float g,float id){ float c=floor(g); return pow(g-c,1.5)*(.35+.65*h2(vec2(c,id))); }
void main(){
  vec2 u=p*2.-1.; float side=length(way.xy); vec2 w=side>.001?way.xy/side:vec2(0.,1.);
  // Along the wind and across it.
  float y=dot(u,w), x=dot(u,vec2(w.y,-w.x)), big=1.+burst*.45;
  // One flame around the whole body, wide below its middle and sharp where the wind goes.
  float top=mix(.5,.84+.1*fast,smoothstep(.15,.75,side))+.05*sin(t*9.), low=-mix(.5,.6,side), v=clamp((y-low)/(top-low),0.,1.);
  x+=(sin(y*5.-t*7.)*.035+sin(y*11.-t*12.)*.015)*v;
  float wide=.5*pow(v,.42)*pow(1.-v,.72)*big*(1.-.16*fast), ax=abs(x), hand=x<0.?3.:8.;
  float g=(y-1.5*(ax-wide))*3.1-t*(2.5+fast)+hand*.31;
  float grow=smoothstep(.02,.3,v)*(1.-.55*v)*big;
  float f=wide+(.2*tooth(g,hand)+.06*tooth(g*2.7,hand+1.))*grow-ax;
  // From behind the flames open all around, like a crown.
  float a=atan(u.y,u.x), r=length(u), turn=a*3.0239+sin(a*2.+t)*.35, c=mod(floor(turn),19.), e_=abs(fract(turn)-.5)*2.;
  float beat=.25+.75*fract(h2(vec2(c,2.))*9.+t*1.9)*(.4+.6*h2(vec2(c,6.)));
  float ring=(.33+.23*pow(1.-e_,1.25)*beat+.035*n2(vec2(a*6.,t*3.)))*big-r;
  f=mix(ring,f,smoothstep(.06,.24,side)); f=min(f,(.985-max(abs(u.x),abs(u.y)))*2.);
  float A=cutout(f), B=cutout(f-.055), C=cutout(f-.125-.03*sin(t*11.));
  // Strokes of the brush inside, along the flames.
  vec2 s=mix(vec2(a*3.,r*2.-t*2.),vec2(x*9.,y*1.5-t*2.8),smoothstep(.06,.24,side));
  float grain=smoothstep(.56,.72,n2(s)*.7+n2(s*2.3+4.)*.3), line=A*smoothstep(.02,.004,f);
  float cover=max(A*.62,line*.9); cover=mix(cover,.46+grain*.3,B); cover=mix(cover,.22+grain*.26,C);
  // Bits that come loose and go with the wind.
  float bits=0.;
  for(int i=0;i<6;i++){ float j=float(i), q=t*(.8+.13*j)+h2(vec2(j,3.)), l=fract(q);
    vec2 m=vec2((h2(vec2(j,floor(q)))-.5)*.9,mix(-.4,.95,l));
    bits=max(bits,cutout(.017*(1.-l)-abs(x-m.x)-abs(y-m.y)*.32)); }
  cover=max(cover,bits*smoothstep(.4,.8,side)*.9)*o; if(cover<.004) discard;
  vec3 q=mix(cB,cC,B*.4+grain*.35); q=mix(q,cD,max(max(line*.45,bits),B*grain*.45));
  gl_FragColor=vec4(q*cover,cover*.74);
}`;

/** The stroke left behind: threads of light that fray, and end in nothing. */
export const WAKE = `${TONES}${NOISE}
uniform float o,t; varying vec2 p; varying float far;
void main(){
  float x=p.x, y=p.y*2.-1., n=n2(vec2(y*4.6,x*3.-t*1.2)), m=n2(vec2(y*9.+4.,x*7.-t*2.));
  float body=(1.-x)*.95-abs(y)+(n-.5)*.7, thread=n*.6+m*.4-.5-x*.25;
  float A=cutout(body), B=cutout(min(body,thread));
  float fade=smoothstep(.0,.1,x)*(1.-smoothstep(.3,1.,x))*smoothstep(3.,8.,far)*o;
  float cover=max(A*.16,B*.55)*fade; if(cover<.004) discard;
  gl_FragColor=vec4(mix(cB,cC,.4+B*.5)*cover,cover*.8);
}`;
