import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  NormalBlending,
  Points,
  ShaderMaterial,
  Vector3,
} from 'three';
import { Weather } from '../core/sky';
import { TONE } from './kit';
import { Stage } from './stage';

/** Speed, size, colour and shape of what falls. Shapes: 0 streak, 1 ball, 2 ember, 3 shard. */
const LOOKS: Partial<
  Record<Weather, { v: [number, number, number]; size: number; c: string; shape: number }>
> = {
  lluvia: { v: [-1.5, -19, 0], size: 26, c: '#d3e6ff', shape: 0 },
  nieve: { v: [-1.1, -2.1, 0.5], size: 8, c: '#ffffff', shape: 1 },
  arena: { v: [-13, -0.8, 2], size: 12, c: '#ffd9a0', shape: 1 },
  ceniza: { v: [0.9, -1.2, 0.5], size: 8, c: '#ff9a4c', shape: 2 },
  esquirlas: { v: [0.3, 1.5, 0.2], size: 12, c: '#c9a2ff', shape: 3 },
};
const BOX = new Vector3(26, 15, 26);
const N = 620;

/** Rain, snow, sand or ash around the camera. A single draw call, moved by the graphics card. */
export class Fall {
  private readonly points: Points<BufferGeometry, ShaderMaterial>;
  private kind: Weather = 'claro';
  constructor(private readonly stage: Stage) {
    const g = new BufferGeometry();
    const at = new Float32Array(N * 3).map((_, i) => Math.random() * BOX.getComponent(i % 3));
    g.setAttribute('position', new BufferAttribute(at, 3));
    g.setAttribute('d', new BufferAttribute(new Float32Array(N).map(Math.random), 1));
    this.points = new Points(
      g,
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: {
          t: { value: 0 },
          k: { value: 0 },
          size: { value: 1 },
          px: { value: 1 },
          shape: { value: 0 },
          vel: { value: new Vector3() },
          box: { value: BOX },
          c: { value: new Color() },
          tone: TONE,
        },
        vertexShader: `uniform float t,k,size,px,shape; uniform vec3 vel,box; attribute float d; varying float a,q;
void main(){
  vec3 p=position+vel*t*(.75+d*.5);
  if(shape>.5) p.xz+=vec2(sin(t*(.8+d)+d*40.),cos(t*(.6+d)+d*70.))*.5;
  p=mod(p-cameraPosition,box)-box*.5+cameraPosition;
  vec4 v=viewMatrix*vec4(p,1.);
  float z=-v.z;
  a=smoothstep(.8,2.5,z)*smoothstep(14.,9.,z)*step(d,k);
  q=d;
  gl_Position=projectionMatrix*v;
  gl_PointSize=min(46.,size*px*(.6+d*.7)*4./max(z,.5));
}`,
        fragmentShader: `uniform vec3 c,tone; uniform float shape,t; varying float a,q;
void main(){
  vec2 u=gl_PointCoord*2.-1.;
  float m;
  if(shape<.5) m=(1.-smoothstep(.02,.055,abs(u.x)))*(1.-abs(u.y))*.6;
  else if(shape<2.5) m=(1.-smoothstep(.55,.75,length(u)))*.9;
  else m=1.-smoothstep(.6,.7,abs(u.x)*2.2+abs(u.y));
  vec3 k=c*mix(vec3(1.),tone,shape<1.5?.75:0.);
  if(shape>1.5&&shape<2.5) k=mix(vec3(.24,.2,.24),k,step(.6,q)*(.7+.3*sin(t*5.+q*50.)));
  if(m*a<.02) discard;
  gl_FragColor=vec4(k,m*a);
}`,
      }),
    );
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
    this.points.visible = false;
    stage.scene.add(this.points);
  }
  update(dt: number, kind: Weather, k: number) {
    const look = LOOKS[kind];
    this.points.visible = !!look && k > 0.01;
    if (!look || !this.points.visible) return;
    const { uniforms: u } = this.points.material;
    if (kind !== this.kind) {
      this.kind = kind;
      u['vel'].value.set(...look.v);
      u['c'].value.set(look.c);
      u['shape'].value = look.shape;
      this.points.material.blending = look.shape === 3 ? AdditiveBlending : NormalBlending;
    }
    u['t'].value += dt;
    u['k'].value = k;
    u['px'].value = this.stage.renderer.getPixelRatio();
    u['size'].value = look.size;
  }
}
