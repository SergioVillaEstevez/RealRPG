import { BufferAttribute, BufferGeometry, DoubleSide, ShaderMaterial } from 'three';
import { STYLES, Style, SURE, tonesOf, TONES } from './fx';
import { Rig } from './kit';
import { sow } from './nature';

/** Along the weapon: where, half its width there, and how far it bends to a side and forward. */
export type Edge = [y: number, half: number, x?: number, z?: number][];

/**
 * The power that wraps a weapon: a flat aura that always faces the eye, turned around the weapon.
 * Each element moves in its own way, and it runs from the guard to the point and past it.
 */
export function infuse(
  rig: Rig,
  bone: string,
  edge: Edge,
  color: string,
  style: Style,
  reach: number,
  force = 1,
) {
  const N = edge.length;
  const pos = new Float32Array(N * 6);
  const own = new Float32Array(N * 8);
  const idx: number[] = [];
  const [from, to] = [edge[0][0], edge[N - 1][0]];
  edge.forEach(([y, half, x = 0, z = 0], i) => {
    for (const e of [0, 1]) {
      pos.set([(e * 2 - 1) * (half + reach), y, x], (i * 2 + e) * 3);
      own.set([(e * 2 - 1) * (half + reach), half, (y - from) / (to - from), z], (i * 2 + e) * 4);
    }
    if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('own', new BufferAttribute(own, 4));
  g.setIndex(idx);
  const { uTime, uFade, uDissolve } = rig.skin.u;
  const m = new ShaderMaterial({
    transparent: true,
    premultipliedAlpha: true,
    depthWrite: false,
    side: DoubleSide,
    uniforms: {
      ...tonesOf(color, style),
      nMap: sow().nMap,
      uTime,
      uFade,
      uDissolve,
      e: { value: STYLES.indexOf(style) },
      reach: { value: reach },
      span: { value: to - from },
      seed: { value: Math.random() * 9 },
      force: { value: force },
    },
    vertexShader: `attribute vec4 own; varying vec3 p;
void main(){
  p=own.xyz; vec3 o=(modelMatrix*vec4(position.z,position.y,own.w,1.)).xyz, axis=normalize(mat3(modelMatrix)*vec3(0.,1.,0.));
  vec3 side=cross(axis,cameraPosition-o); side/=max(length(side),1e-4);
  float size=length(modelMatrix[1].xyz);
  gl_Position=projectionMatrix*viewMatrix*vec4(o+side*position.x*size,1.);
}`,
    fragmentShader: `uniform sampler2D nMap; ${TONES} ${SURE}
uniform float uTime,uFade,uDissolve,reach,span,seed,force; varying vec3 p;
void main(){
  float t=uTime+seed, x=p.x, y=p.z*span, far=(abs(x)-p.y)/reach, hand=x>0.?1.:-1.;
  // It starts at the guard, and it is longest near the point.
  float grow=smoothstep(0.,.12,p.z), end=1.-smoothstep(.86,1.,p.z);
  float n=tx(vec2(x*1.1+seed*hand,y*.62-t*.62))*.68+tx(vec2(x*2.3-seed,y*1.5-t*1.15))*.32;
  float s=-1., bits=-1., t0=.3;
  if(e==1){ s=(n-.3)*2.3*(.6+.5*p.z)-far*1.05; }
  else if(e==6){ s=(tx(vec2(x*1.3+seed*hand,y*.5-t*.34))-.32)*2.-far; }
  else if(e==4){ float w=sin(y*21.-t*3.+hand)*.5+.5; s=.16+w*.26+(n-.5)*.5-far; }
  else s=.13+(n-.5)*(e==2?.55:.35)-far;
  // Never as far as the border of its drawing, or it would be seen cut.
  s=min(s,min((end-.02)*1.5,(.97-far)*1.2))*grow;
  s=min(s,(1.-p.z)*3.4-abs(x)/reach*.85+(n-.5)*.9);
  if(e==3){
    // Bolts that jump along it, each one alive for an instant.
    for(int i=0;i<2;i++){
      float j=float(i), beat=floor(t*(9.+j*3.)+j*.5), h=h2(vec2(beat,j+seed)), at=h*.75, len=.3+.25*h2(vec2(beat,j+4.));
      float q=(p.z-at)/len, c=y*16., a=h2(vec2(floor(c),beat+j))-.5, b=h2(vec2(floor(c)+1.,beat+j))-.5;
      float line=mix(a,b,fract(c))*(p.y+reach*.75)*2.;
      bits=max(bits,min(.006*sin(3.14159*clamp(q,0.,1.))-abs(x-line)*.6,min(q,1.-q)));
    }
  } else {
    // Small figures of the element that climb beside it.
    for(int i=0;i<4;i++){
      float j=float(i), l=fract(t*(e==1?.75:.38)+j*.27+seed), side=mod(j,2.)<.5?-1.:1., h=h2(vec2(j,seed));
      vec2 c=vec2(side*(p.y+reach*(.25+.5*h)+sin(l*6.+j)*.006),mix(.08,.92,fract(j*.31+l*.5))*span);
      float z=(e==0?.012:.021)*(.7+.6*h)*sin(l*3.14159)*sqrt(force)+1e-4;
      bits=max(bits,figure((vec2(x,y)-c)/z,e)*z*.6);
    }
  }
  float A=cutout(s*reach), B=cutout(bits), a=max(A*(s>.12?.8:.95)*min(1.,.55+force*.4),B)*uFade*(1.-uDissolve);
  // Over the metal it is only a veil.
  a*=mix(.3,1.,smoothstep(-.35,.02,max(far,B*2.-1.)));
  if(a<.004) discard;
  vec3 o=ramp(e==1?.14+s*1.15:.3+s*1.1); if(e==6) o=mix(cB,vec3(.022,.006,.05),smoothstep(.06,.09,s));
  o=mix(o,e==0?cD:cC,B); if(e!=1&&e!=6) a*=mix(.72,1.,B);
  gl_FragColor=vec4(o*a,a*.94);
}`,
  });
  rig.wrap(bone, g, m);
}
