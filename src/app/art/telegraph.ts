import { BufferAttribute, BufferGeometry, Color, DoubleSide, Mesh, ShaderMaterial } from 'three';
import { aimed, BLOWS, Rival } from '../core/skirmish';
import { Stage } from './stage';

const [U, V] = [28, 7];

/** The warning on the ground: what a blow is going to cover, and how long until it lands. */
export class Telegraph {
  private readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  constructor(private readonly stage: Stage) {
    const g = new BufferGeometry();
    const uv: number[] = [];
    const index: number[] = [];
    for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) uv.push((i / U) * 2 - 1, j / V);
    for (let j = 0; j < V; j++)
      for (let i = 0; i < U; i++) {
        const a = j * (U + 1) + i;
        index.push(a, a + 1, a + U + 1, a + 1, a + U + 2, a + U + 1);
      }
    g.setAttribute('position', new BufferAttribute(new Float32Array((U + 1) * (V + 1) * 3), 3));
    g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
    g.setIndex(index);
    this.mesh = new Mesh(
      g,
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
        uniforms: {
          c: { value: new Color() },
          k: { value: 0 },
          o: { value: 0 },
          round: { value: 0 },
        },
        vertexShader: `varying vec2 p; void main(){ p=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
        fragmentShader: `uniform vec3 c; uniform float k,o,round; varying vec2 p;
void main(){ float side=round>.5?0.:smoothstep(.93,.97,abs(p.x)); float rim=max(side,smoothstep(.94,.965,p.y));
  float full=step(p.y,k); float front=smoothstep(.07,0.,abs(p.y-k))*step(k,.99);
  float a=.24+full*.3+rim*.6+front*.5;
  gl_FragColor=vec4(mix(c,vec3(1.,.93,.8),min(1.,rim*.45+front*.7)),a*o); }`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    stage.scene.add(this.mesh);
  }
  /** Follows a monster while it prepares its blow, and fades once it has struck. */
  update(r: Rival, dt: number): boolean {
    const u = this.mesh.material.uniforms;
    const on = r.state === 'carga' && r.stun <= 0;
    u['o'].value += ((on ? 1 : 0) - u['o'].value) * Math.min(1, dt * (on ? 14 : 9));
    this.mesh.visible = u['o'].value > 0.03;
    if (!on) return this.mesh.visible;
    const b = BLOWS[r.blow];
    u['k'].value = 1 - Math.max(0, r.t) / r.total;
    u['round'].value = b.half > 3 ? 1 : 0;
    u['c'].value.set(r.blow === 'onda' ? '#ffd21f' : b.power > 1.5 ? '#ff2745' : '#ff7a1f');
    const p = this.mesh.geometry.attributes['position'] as BufferAttribute;
    const at = aimed(r.blow) ? r.spot : r;
    const lane = r.blow === 'embestida';
    const long = b.reach + (aimed(r.blow) ? 0 : r.r);
    const [s, c] = [Math.sin(r.face), Math.cos(r.face)];
    for (let j = 0, n = 0; j <= V; j++)
      for (let i = 0; i <= U; i++, n++) {
        const [u1, v1] = [(i / U) * 2 - 1, j / V];
        let [x, z] = [at.x, at.z];
        if (lane) {
          const w = u1 * (r.r + b.half);
          [x, z] = [x + s * v1 * long + c * w, z + c * v1 * long - s * w];
        } else {
          const a = r.face + u1 * b.half;
          [x, z] = [x + Math.sin(a) * v1 * long, z + Math.cos(a) * v1 * long];
        }
        p.setXYZ(n, x, this.stage.floor(x, z) + 0.2, z);
      }
    p.needsUpdate = true;
    return true;
  }
  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
