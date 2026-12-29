import {
  BackSide,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  FogExp2,
  Group,
  IcosahedronGeometry,
  LatheGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  PlaneGeometry,
  Quaternion,
  RingGeometry,
  ShaderMaterial,
  SphereGeometry,
  Vector2,
  Vector3,
} from 'three';
import { Hero, Item, Look, MonsterId, Slot } from '../core/models';
import { pale } from '../core/rules';
import type { Place } from '../core/scenes';
import { Actor } from './actor';
import { aura, splash, swirl } from './aura';
import { buildHunter } from './hunter';
import { TONE } from './kit';
import { buildMonster } from './monsters';
import { Stage } from './stage';

type Gear = Partial<Record<Slot, Item>>;
type P3 = [number, number, number];
/** Where the camera starts and ends: position and what it looks at. */
type View = [P3, P3, P3?, P3?];

/** Small places made of ink and light where the tale is told. */
export class Diorama {
  private root = new Group();
  private place: Place | null = null;
  private views: View[] = [];
  private view: View = [
    [0, 1.4, 6],
    [0, 1, 0],
  ];
  private tick: ((dt: number, t: number) => void) | null = null;
  private act: ((view: number) => void) | null = null;
  private t = 0;
  private time = 0;
  private cast: Actor[] = [];
  /** The player and the double are in many scenes. */
  private readonly kept = new Map<string, Actor>();

  constructor(
    private readonly s: Stage,
    private readonly hero: Hero,
    private readonly equip: Gear,
  ) {
    TONE.value.set(1, 1, 1);
    s.camera.near = 0.05;
    s.camera.far = 160;
  }

  show(place: Place, view = 0) {
    if (place !== this.place) {
      this.clear();
      this.place = place;
      this.s.scene.add(this.root);
      this.views = this[place]();
    }
    this.view = this.views[Math.min(view, this.views.length - 1)];
    this.t = 0;
    this.act?.(view);
    this.frame(0);
  }
  frame(dt: number) {
    this.t += dt;
    this.time += dt;
    for (const a of this.cast) a.update(dt);
    this.tick?.(dt, this.time);
    const [from, look, to = from, at = look] = this.view;
    // Never quite still: it arrives in about nine seconds.
    const k = 1 - (1 - Math.min(1, this.t / 9)) ** 2;
    const { camera } = this.s;
    const tall = camera.aspect < 0.8;
    camera.fov = tall ? 58 : 38;
    camera.updateProjectionMatrix();
    camera.position.set(...from).lerp(new Vector3(...to), k);
    this.s.look.set(...look).lerp(new Vector3(...at), k);
    // On a phone held upright the words cover the lower third.
    this.s.look.y -= camera.position.distanceTo(this.s.look) * (tall ? 0.13 : 0.07);
  }
  dispose() {
    this.clear();
    for (const a of this.kept.values()) a.dispose();
  }
  private clear() {
    this.s.wipe();
    for (const a of this.cast) {
      a.root.removeFromParent();
      if (![...this.kept.values()].includes(a)) a.dispose();
    }
    this.cast = [];
    this.tick = this.act = null;
    this.root.removeFromParent();
    this.root.traverse((o) => {
      const m = o as Mesh;
      m.geometry?.dispose();
      (m.material as MeshBasicMaterial | undefined)?.dispose?.();
    });
    this.root = new Group();
  }

  /* ---------- pieces ---------- */
  private put<T extends Object3D>(o: T, x = 0, y = 0, z = 0): T {
    o.position.set(x, y, z);
    this.root.add(o);
    return o;
  }
  private flat(color: string, glow = 1, fog = true) {
    const m = new MeshBasicMaterial({ color, side: DoubleSide, fog });
    m.color.multiplyScalar(glow);
    return m;
  }
  /** Sky from the top to the horizon, with a disc if there is one, and air of the same colour. */
  private sky(
    top: string,
    low: string,
    o: { disc?: string; at?: P3; size?: number; dark?: boolean; air?: number } = {},
  ) {
    const m = new ShaderMaterial({
      side: BackSide,
      depthWrite: false,
      uniforms: {
        a: { value: new Color(top) },
        b: { value: new Color(low) },
        d: { value: new Color(o.disc ?? low) },
        at: { value: new Vector3(...(o.at ?? [0, -1, 0])).normalize() },
        r: { value: o.size ?? 0.1 },
        dark: { value: o.dark ? 1 : 0 },
      },
      vertexShader: `varying vec3 v; void main(){ v=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `uniform vec3 a,b,d,at; uniform float r,dark; varying vec3 v;
float h(vec3 p){ return fract(sin(dot(floor(p),vec3(12.9,78.2,37.7)))*43758.5); }
void main(){
  vec3 n=normalize(v); float k=clamp(n.y*1.7+.04,0.,1.);
  // In flat bands, as if painted with a wide brush.
  k=floor(k*9.+.35*sin(n.x*7.+n.z*5.))/9.;
  vec3 c=mix(b,a,clamp(k,0.,1.));
  c+=step(.9975,h(n*150.))*step(.18,n.y)*.55*(1.-dot(b,vec3(.33)));
  float q=acos(clamp(dot(n,at),-1.,1.));
  // A plain moon, or an eclipse: black inside and light at the edge.
  float edge=smoothstep(r+.012,r+.004,q);
  vec3 disc=mix(d*1.15,vec3(.01,.008,.02),dark*smoothstep(r-.012,r-.02,q));
  c=mix(c+d*.5*exp(-max(0.,q-r)*7.)*step(.0001,r)*step(-.9,at.y),disc,edge*step(-.9,at.y));
  gl_FragColor=vec4(c,1.);
}`,
    });
    this.put(new Mesh(new SphereGeometry(130, 40, 24), m));
    this.s.scene.background = new Color(low);
    this.s.scene.fog = new FogExp2(new Color(low), o.air ?? 0.02);
  }
  private ground(color: string, y = 0) {
    const g = new Mesh(new CircleGeometry(120, 40), this.flat(color));
    g.rotation.x = -Math.PI / 2;
    this.put(g, 0, y);
  }
  /** Many of the same, each one with its place, its size and its turn. */
  private many(
    geo: BufferGeometry,
    color: string,
    list: { p: P3; s: P3; r?: number; tilt?: number }[],
    glow = 1,
  ) {
    const m = new InstancedMesh(geo, this.flat(color, glow), list.length);
    const [q, up] = [new Quaternion(), new Vector3(0, 1, 0)];
    list.forEach((e, i) => {
      q.setFromAxisAngle(up, e.r ?? 0);
      if (e.tilt) q.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), e.tilt));
      m.setMatrixAt(i, new Matrix4().compose(new Vector3(...e.p), q.clone(), new Vector3(...e.s)));
    });
    m.frustumCulled = false;
    return this.put(m);
  }
  /** Always the same chance for the same place. */
  private dice(seed: number) {
    let n = seed;
    return (a = 0, b = 1) => {
      n = (Math.imul(n ^ (n >>> 15), 0x2c1b3c6d) + 0x9e3779b9) | 0;
      return a + (((n ^ (n >>> 13)) >>> 0) / 4294967296) * (b - a);
    };
  }
  private grass(color: string, lit: string, n = 900, tall = 0.42) {
    const r = this.dice(7);
    const blade = new ConeGeometry(0.035, 1, 3);
    blade.translate(0, 0.5, 0);
    const spots = (count: number, k: number) =>
      Array.from({ length: count }, () => {
        const [a, d] = [r(0, 6.28), 1.1 + r() ** 0.7 * 17];
        return {
          p: [Math.sin(a) * d, 0, Math.cos(a) * d] as P3,
          s: [1.3, tall * r(0.5, 1.35) * k, 1.3] as P3,
          r: r(0, 6),
          tilt: r(-0.35, 0.35),
        };
      });
    this.many(blade, color, spots(n, 1));
    this.many(blade.clone(), lit, spots(n / 3, 0.85));
  }
  private trees(color: string, list: [number, number, number][], pointed = false) {
    this.many(
      new CylinderGeometry(0.1, 0.18, 1, 6),
      '#0c0912',
      list.map(([x, z, s]) => ({ p: [x, s * 0.7, z], s: [s, s * 1.5, s] })),
    );
    const crown = pointed ? new ConeGeometry(0.8, 2.6, 7) : new IcosahedronGeometry(1, 1);
    this.many(
      crown,
      color,
      list.flatMap(([x, z, s]) =>
        pointed
          ? [{ p: [x, s * 2.2, z] as P3, s: [s, s, s] as P3 }]
          : [
              { p: [x, s * 2.1, z] as P3, s: [s, s * 0.85, s] as P3 },
              { p: [x + s * 0.7, s * 1.7, z] as P3, s: [s * 0.65, s * 0.6, s * 0.65] as P3 },
              { p: [x - s * 0.65, s * 1.75, z] as P3, s: [s * 0.7, s * 0.6, s * 0.7] as P3 },
            ],
      ),
    );
  }
  private peaks(color: string, far: number, tall: number, seed = 3, n = 16) {
    const r = this.dice(seed);
    this.many(
      new ConeGeometry(1, 1, 5),
      color,
      Array.from({ length: n }, (_, i) => {
        const a = (i / n) * 6.28 + r(-0.15, 0.15);
        const h = tall * r(0.55, 1.3);
        return {
          p: [Math.sin(a) * far, h / 2 - 0.5, Math.cos(a) * far],
          s: [h * 0.8, h, h * 0.8],
          r: r(0, 3),
        };
      }),
    );
  }
  /** A tear with sharp corners: black outside, light inside. Upright, facing +z. */
  private crack(
    at: P3,
    w: number,
    h: number,
    color: string,
    o: { lie?: number; seed?: number; inside?: string } = {},
  ) {
    const r = this.dice(o.seed ?? 5);
    const N = 11;
    const edge = Array.from({ length: N + 1 }, (_, i) => {
      const t = i / N;
      return {
        x: r(-0.32, 0.32) * w * Math.sin(t * Math.PI),
        y: (t - 0.5) * h,
        w: Math.sin(t * Math.PI) ** 0.7 * w * r(0.35, 0.62),
      };
    });
    const g = new Group();
    const shape = (k: number, z: number, m: MeshBasicMaterial) => {
      const p: number[] = [];
      for (let i = 0; i < N; i++) {
        const [a, b] = [edge[i], edge[i + 1]];
        const [ka, kb] = [
          a.w * k + (k > 1 ? 0.05 * w : 0) * Math.sin((i / N) * Math.PI),
          b.w * k + (k > 1 ? 0.05 * w : 0) * Math.sin(((i + 1) / N) * Math.PI),
        ];
        p.push(a.x - ka, a.y, z, a.x + ka, a.y, z, b.x + kb, b.y, z);
        p.push(a.x - ka, a.y, z, b.x + kb, b.y, z, b.x - kb, b.y, z);
      }
      const q = new BufferGeometry();
      q.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
      g.add(new Mesh(q, m));
    };
    shape(1.75, 0, this.flat('#05030c', 1, false));
    shape(1.32, 0.01 * h, this.flat(color, 1.15, false));
    shape(0.8, 0.02 * h, this.flat(o.inside ?? '#ffffff', o.inside ? 1 : 1.1, false));
    g.rotation.x = o.lie ?? 0;
    return this.put(g, ...at);
  }
  /** Threads across a tear, as in a wound that has been closed. */
  private stitches(g: Group, h: number, w: number, color: string, n = 9) {
    const m = this.flat(color, 1.1, false);
    for (let i = 0; i < n; i++) {
      const s = new Mesh(new BoxGeometry(w * (1.5 + (i % 3) * 0.3), h * 0.012, h * 0.012), m);
      s.position.set(0, ((i + 1) / (n + 1) - 0.5) * h * 0.94, h * 0.03);
      s.rotation.z = (i % 2 ? 1 : -1) * 0.22;
      g.add(s);
    }
  }
  private town(at: P3, size: number, wall: string, light: string) {
    const r = this.dice(11);
    const houses = Array.from({ length: 26 }, (_, i) => {
      const x = (i / 25 - 0.5) * 12 + r(-0.2, 0.2);
      const h = r(0.5, 1.3) + 2.4 * Math.exp(-((x / 2) ** 2)) * r(0.4, 1);
      return { x, h, z: r(-0.8, 0.8), w: r(0.35, 0.7) };
    });
    const place = (x: number, y: number, z: number): P3 => [
      at[0] + x * size,
      at[1] + y * size,
      at[2] + z * size,
    ];
    this.many(
      new BoxGeometry(1, 1, 1),
      wall,
      houses.map((e) => ({ p: place(e.x, e.h / 2, e.z), s: [e.w * size, e.h * size, e.w * size] })),
    );
    this.many(
      new ConeGeometry(0.8, 1, 4),
      wall,
      houses.map((e) => ({
        p: place(e.x, e.h + 0.25, e.z),
        s: [e.w * size, 0.6 * size, e.w * size],
        r: 0.78,
      })),
    );
    this.many(
      new PlaneGeometry(1, 1),
      light,
      houses.flatMap((e) =>
        [0.35, 0.65].map((k) => ({
          p: place(e.x + (k - 0.5) * e.w * 0.6, e.h * k + 0.1, e.z + e.w * 0.52),
          s: [0.08 * size, 0.13 * size, 1] as P3,
        })),
      ),
      1.1,
    );
  }
  /** Lights that float, each with its own sway. */
  private lights(color: string, list: P3[], size = 0.16, rise = 0) {
    const m = this.many(
      new IcosahedronGeometry(1, 0),
      color,
      list.map((p) => ({ p, s: [size, size * 1.35, size] })),
      1.25,
    );
    const cap = this.many(
      new ConeGeometry(1, 0.7, 6),
      '#120c10',
      list.map((p) => ({ p, s: [size * 1.1, size, size * 1.1] })),
    );
    const o = new Object3D();
    return (t: number) => {
      list.forEach(([x, y, z], i) => {
        const up = rise ? (t * rise * (0.6 + (i % 5) * 0.15) + i * 1.7) % 12 : 0;
        o.position.set(
          x + Math.sin(t * 0.7 + i) * 0.12,
          y + up + Math.sin(t * 1.1 + i * 2) * 0.08,
          z,
        );
        o.scale.set(size, size * 1.35, size);
        o.updateMatrix();
        m.setMatrixAt(i, o.matrix);
        o.position.y += size * 1.5;
        o.scale.set(size * 1.1, size, size * 1.1);
        o.updateMatrix();
        cap.setMatrixAt(i, o.matrix);
      });
      m.instanceMatrix.needsUpdate = cap.instanceMatrix.needsUpdate = true;
    };
  }
  private stand(a: Actor, x: number, z: number, face: number, scale = 1, y = 0) {
    a.root.position.set(x, y, z);
    a.root.rotation.set(0, face, 0);
    a.root.scale.setScalar(a.size * scale);
    a.walking = 0;
    a.gait = null;
    a.snap();
    a.root.visible = true;
    a.rig.skin.u.uGhost.value = 0;
    if (a.rig.skin.u.uTinge) a.rig.skin.u.uTinge.value = 0;
    this.s.scene.add(a.root);
    this.cast.push(a);
    return a;
  }
  /** The player, as dressed now. */
  private me(x: number, z: number, face: number, armed = true) {
    return this.stand(this.person(armed ? 'yo' : 'yo0', this.hero.look, armed), x, z, face);
  }
  private other(x: number, z: number, face: number) {
    return this.stand(this.person('voz', pale(this.hero.look), true), x, z, face);
  }
  private person(key: string, look: Look, armed: boolean) {
    const old = this.kept.get(key);
    if (old) return old;
    const equip = { ...this.equip };
    // The face is what matters here.
    delete equip.casco;
    if (!armed) delete equip.arma;
    const a = buildHunter({ ...this.hero, look }, equip);
    this.kept.set(key, a);
    return a;
  }
  private beast(id: MonsterId, x: number, z: number, face: number, tall: number, y = 0) {
    const a = buildMonster(id, true);
    this.stand(a, x, z, face, tall / a.height, y);
    return a;
  }
  /** Nothing but its shape and its eyes. */
  private shade(a: Actor, color: string) {
    a.rig.skin.u.uGhost.value = 1;
    a.rig.skin.u.uHue.value.set(color);
    return a;
  }
  private walk(a: Actor, dt: number, v = 1.5) {
    a.walking = 1;
    a.gait ??= { phase: 0, run: 0 };
    a.gait.phase += v * dt * 4.6;
  }

  /* ---------- places ---------- */
  private street(o: { crack: boolean }) {
    this.sky('#070a22', '#28305f', { disc: '#dfe8ff', at: [0.5, 0.5, -1], size: 0.05, air: 0.03 });
    this.ground('#11142c');
    const r = this.dice(21);
    const rows = [-1, 1].flatMap((side) =>
      Array.from({ length: 9 }, (_, i) => ({ side, z: 7 - i * 4.4, h: r(5, 10), w: 4 })),
    );
    this.many(
      new BoxGeometry(1, 1, 1),
      '#0b0d20',
      rows.map((b) => ({ p: [b.side * 6.6, b.h / 2, b.z], s: [4.4, b.h, b.w] })),
    );
    const panes = rows.flatMap((b) =>
      Array.from({ length: Math.floor(b.h / 1.6) * 2 }, (_, i) => ({
        p: [b.side * 4.37, 1.6 + Math.floor(i / 2) * 1.6, b.z + (i % 2 ? 0.9 : -0.9)] as P3,
        s: [0.75, 0.95, 1] as P3,
        r: (b.side * -Math.PI) / 2,
        lit: r() < 0.3,
      })),
    );
    this.many(
      new PlaneGeometry(1, 1),
      '#1b2147',
      panes.filter((p) => !p.lit),
    );
    this.many(
      new PlaneGeometry(1, 1),
      '#ffcf7a',
      panes.filter((p) => p.lit),
      1.05,
    );
    // Pavements, the line of the road and the lamps.
    this.many(
      new BoxGeometry(1, 1, 1),
      '#1d2246',
      [-1, 1].map((k) => ({ p: [k * 3.8, 0.07, -12], s: [1.4, 0.16, 46] })),
    );
    this.many(
      new BoxGeometry(1, 1, 1),
      '#59619a',
      Array.from({ length: 11 }, (_, i) => ({ p: [0, 0.012, 7 - i * 3.6], s: [0.14, 0.01, 1.7] })),
    );
    const lamps = [-1, 1].flatMap((k) => [3, -5, -13, -21].map((z) => [k * 3.3, z] as const));
    this.many(
      new CylinderGeometry(0.05, 0.07, 1, 6),
      '#05060f',
      lamps.map(([x, z]) => ({ p: [x, 1.9, z], s: [1, 3.8, 1] })),
    );
    this.many(
      new SphereGeometry(0.16, 10, 8),
      '#ffe3a8',
      lamps.map(([x, z]) => ({ p: [x, 3.85, z], s: [1, 1, 1] })),
      1.25,
    );
    if (!o.crack) return null;
    return this.crack([0, 2.2, -13], 1.5, 4.6, '#5b7bff');
  }
  private calle(): View[] {
    const tear = this.street({ crack: true })!;
    this.me(0.2, 3.2, Math.PI, false);
    this.tick = (_, t) =>
      tear.scale.setScalar(1 + Math.sin(t * 3) * 0.03 + Math.sin(t * 7.3) * 0.015);
    return [
      [
        [1.6, 5.2, 12],
        [0, 2.2, -8],
        [0.7, 2.1, 8.6],
        [0, 1.9, -8],
      ],
      [
        [1.5, 1.5, 0.6],
        [0.1, 1.55, 3.2],
        [1.0, 1.6, 1.0],
        [0.1, 1.6, 3.2],
      ],
      [
        [0.6, 1.9, 7.4],
        [0, 1.9, -8],
        [1.6, 6.4, 13],
        [0, 2.4, -8],
      ],
    ];
  }
  private grieta(): View[] {
    const tear = this.street({ crack: true })!;
    tear.position.set(0, 1.9, -2.2);
    const me = this.me(0, 1.1, Math.PI, false);
    const wind = new Vector3(0, 1.8, -2);
    let wait = 0;
    let go = false;
    this.act = (view) => (go = view === 1);
    this.tick = (dt, t) => {
      tear.scale.setScalar(1 + Math.sin(t * 5) * 0.04);
      if (go && me.root.position.z > -1.7) {
        this.walk(me, dt, 1.1);
        me.root.position.z -= dt * 0.62;
      } else me.walking = 0;
      if ((wait -= dt) > 0) return;
      wait = 0.55;
      this.s.gather(wind, '#7f9bff', 14, 1.6);
      swirl(this.s, new Vector3(0, 0.3, -2.2), '#5b7bff', 1.1, { n: 2, life: 1.1, tall: 3 });
    };
    return [
      [
        [1.1, 1.5, 5.4],
        [0, 1.7, -2.2],
        [0.7, 1.5, 4.6],
        [0, 1.8, -2.2],
      ],
      [
        [-1.9, 1.1, 3.6],
        [0, 1.6, -1.6],
        [-0.7, 1.4, 2.4],
        [0, 1.7, -2.2],
      ],
    ];
  }
  private meadow(o: { low?: string; top?: string } = {}) {
    this.sky(o.top ?? '#3b6fd6', o.low ?? '#ffd9b8', { air: 0.013 });
    this.ground('#4f9a45');
    this.grass('#3f8a3c', '#8fd860', 1500);
    this.trees('#2f7a45', [
      [-9, -9, 2],
      [9, -12, 2.4],
      [-14, -18, 3],
      [15, -4, 2.2],
      [-12, 3, 1.9],
    ]);
    this.trees('#f29ac2', [
      [6.5, -7, 1.7],
      [-6, -15, 2],
    ]);
    this.peaks('#9fb0e0', 100, 24, 5);
    this.town([0, 0, -60], 3.4, '#5a63a8', '#ffe9b0');
    const seam = this.crack([-14, 44, -80], 5, 52, '#8f7bff', { seed: 9, inside: '#2a1a66' });
    seam.rotation.z = 1.05;
    this.stitches(seam, 52, 5, '#fff3d6', 12);
  }
  /** Weapons of others, stuck in the grass. */
  private blades(list: [number, number, number][]) {
    this.many(
      new BoxGeometry(0.075, 1, 0.02),
      '#cfd8ee',
      list.map(([x, z, r]) => ({
        p: [x, 0.62, z],
        s: [1, 1.05, 1],
        r,
        tilt: Math.sin(r * 5) * 0.28,
      })),
    );
    this.many(
      new BoxGeometry(0.34, 0.06, 0.07),
      '#8a5a2a',
      list.map(([x, z, r]) => ({
        p: [x - Math.sin(Math.sin(r * 5) * 0.28) * 0.55, 1.14, z],
        s: [1, 1, 1],
        r,
        tilt: Math.sin(r * 5) * 0.28,
      })),
    );
    this.many(
      new CylinderGeometry(0.028, 0.028, 0.26, 6),
      '#3a2234',
      list.map(([x, z, r]) => ({
        p: [x - Math.sin(Math.sin(r * 5) * 0.28) * 0.7, 1.28, z],
        s: [1, 1, 1],
        r,
        tilt: Math.sin(r * 5) * 0.28,
      })),
    );
  }
  private prado(): View[] {
    this.meadow();
    this.blades([
      [-1.5, 0.3, 1],
      [1.4, -0.5, 2],
      [-0.8, -1.8, 3.1],
      [2.3, 0.8, 4.2],
      [-2.6, -1.1, 5.3],
      [0.9, -2.9, 0.4],
      [3.1, -2.2, 2.7],
      [-3.4, 1.2, 1.7],
    ]);
    const me = this.me(0, 0, 0.3);
    this.act = (view) => {
      me.root.rotation.y = view === 1 ? Math.PI - 0.1 : 0.3;
      if (!view) me.play('land');
    };
    return [
      [
        [3.0, 0.9, 5.4],
        [0, 0.95, 0],
        [1.9, 1.3, 4.0],
        [0, 1.25, 0],
      ],
      [
        [1.0, 1.3, 4.6],
        [0, 3.4, -14],
        [1.3, 2.0, 6.2],
        [0, 5.4, -14],
      ],
      [
        [-1.5, 1.4, 2.6],
        [0.1, 1.5, 0],
        [-0.8, 1.5, 2.2],
        [0.1, 1.55, 0],
      ],
    ];
  }
  private nieve(): View[] {
    this.sky('#1a2756', '#a9c4ef', {
      disc: '#ffffff',
      at: [-0.5, 0.42, -1],
      size: 0.07,
      air: 0.03,
    });
    this.ground('#dbe8ff');
    this.peaks('#6d86c4', 70, 34, 8);
    this.peaks('#93abdd', 46, 13, 4);
    this.trees(
      '#38558f',
      [
        [-5, -6, 1.7],
        [6, -8, 2],
        [-9, -12, 2.6],
        [10, -3, 1.6],
        [4.5, -15, 2.4],
        [-3.6, -17, 2.2],
        [-7, 2, 1.4],
      ],
      true,
    );
    this.town([13, 0, -40], 1.5, '#33457e', '#ffd98a');
    const me = this.me(0, 1, Math.PI * 0.92);
    const pup = this.beast('lobo', 1.15, -0.2, Math.PI * 0.92, 1.05);
    this.shade(pup, '#cfe6ff');
    const flakes = this.snow('#ffffff');
    this.tick = (dt, t) => {
      this.walk(me, dt);
      pup.walking = 1;
      pup.pace = 0.8;
      flakes(t);
    };
    return [
      [
        [-1.6, 1.6, 5.8],
        [0.5, 1.2, -1.5],
        [-0.8, 1.3, 5.0],
        [0.5, 1.3, -1.5],
      ],
      [
        [0.9, 3.4, 8.2],
        [1.2, 2.4, -10],
        [0.4, 2.1, 6.6],
        [1.6, 3.2, -14],
      ],
    ];
  }
  private snow(color: string, down = 0.9) {
    const r = this.dice(31);
    const list = Array.from(
      { length: 170 },
      () => [r(-8, 8), r(0, 7), r(-9, 6), r(0.02, 0.045)] as const,
    );
    const m = this.many(
      new IcosahedronGeometry(1, 0),
      color,
      list.map(([x, y, z, s]) => ({ p: [x, y, z], s: [s, s, s] })),
    );
    const o = new Object3D();
    return (t: number) => {
      list.forEach(([x, y, z, s], i) => {
        o.position.set(
          x + Math.sin(t * 0.8 + i) * 0.4,
          (((y - t * down * (0.7 + (i % 4) * 0.2)) % 7) + 7) % 7,
          z,
        );
        o.scale.setScalar(s);
        o.updateMatrix();
        m.setMatrixAt(i, o.matrix);
      });
      m.instanceMatrix.needsUpdate = true;
    };
  }
  private canon(): View[] {
    this.sky('#4a0f1f', '#ff8a4a', { disc: '#ffe08a', at: [0, 0.2, -1], size: 0.2, air: 0.016 });
    this.ground('#8c3a26');
    this.peaks('#5e1f22', 60, 26, 13, 12);
    this.many(
      new CylinderGeometry(0.75, 1, 1, 7),
      '#47171d',
      (
        [
          [-9, -9, 9],
          [10, -11, 12],
          [-13, -20, 16],
          [15, -22, 14],
          [-7, 4, 5],
        ] as P3[]
      ).map(([x, z, h]) => ({ p: [x, h / 2, z], s: [h * 0.32, h, h * 0.32] })),
    );
    const orcs = [
      [-2.1, -2.2, 0.35],
      [0, -3, 0],
      [2.1, -2.2, -0.35],
    ].map(([x, z, f]) => this.beast('orco', x, z, f, 2.3));
    for (const [x, z] of [
      [-1.7, -1.2],
      [0, -1.7],
      [1.7, -1.2],
    ]) {
      this.put(
        new Mesh(new CylinderGeometry(0.52, 0.42, 0.75, 12), this.flat('#5a1d1a')),
        x,
        0.38,
        z,
      );
      this.put(
        new Mesh(new CylinderGeometry(0.54, 0.54, 0.06, 12), this.flat('#ffdba6')),
        x,
        0.77,
        z,
      );
    }
    let beat = 0;
    let n = 0;
    this.tick = (dt) => {
      if ((beat -= dt) > 0) return;
      beat = 0.62;
      const i = n++ % 3;
      orcs[i].play('strike');
      this.s.shockwave(new Vector3([-1.7, 0, 1.7][i], 0.8, [-1.2, -1.7, -1.2][i]), '#ffb45a', 0.35);
    };
    return [
      [
        [-3.6, 1.2, 4.8],
        [0, 1.5, -2.4],
        [-1.4, 1.0, 4.4],
        [0, 1.6, -2.4],
      ],
      [
        [0.5, 0.95, 1.6],
        [0, 1.9, -3],
        [0.2, 1.5, 0.9],
        [0, 2.1, -3],
      ],
    ];
  }
  private faroles(): View[] {
    this.sky('#04131f', '#125047', {
      disc: '#c9ffe6',
      at: [-0.62, 0.5, -1],
      size: 0.06,
      air: 0.035,
    });
    this.ground('#072a2c');
    this.trees('#0a3530', [
      [-8, -9, 2.4],
      [8, -12, 2.8],
      [-12, -3, 2],
      [12, -4, 2.2],
      [-4, -18, 2.6],
    ]);
    this.many(
      new BoxGeometry(1, 1, 1),
      '#3a2618',
      Array.from({ length: 13 }, (_, i) => ({
        p: [0, 0.16, 4.6 - i * 0.62],
        s: [1.5, 0.07, 0.5],
        r: Math.sin(i * 9) * 0.05,
      })),
    );
    const r = this.dice(17);
    const sway = this.lights(
      '#ffc65a',
      Array.from({ length: 34 }, () => {
        const x = r(-9, 9);
        return [x + Math.sign(x) * 1.2, r(0.35, 3.2), r(-15, 2)] as P3;
      }),
      0.13,
    );
    // The big one, on its own post.
    this.put(
      new Mesh(new CylinderGeometry(0.05, 0.08, 3, 6), this.flat('#120b0c')),
      0.75,
      1.5,
      -3.6,
    );
    this.put(new Mesh(new BoxGeometry(0.9, 0.07, 0.07), this.flat('#120b0c')), 0.35, 2.95, -3.6);
    const big = this.put(
      new Mesh(new IcosahedronGeometry(0.34, 1), this.flat('#ffd77a', 1.35)),
      0,
      2.35,
      -3.6,
    );
    const cap = this.put(
      new Mesh(new ConeGeometry(0.42, 0.3, 7), this.flat('#120b0c')),
      0,
      2.78,
      -3.6,
    );
    const me = this.me(0.15, -0.6, Math.PI);
    let out = false;
    this.act = (view) => (out = view === 1);
    this.tick = (_, t) => {
      sway(t);
      big.rotation.y = t;
      cap.rotation.z = Math.sin(t) * 0.04;
      const k = out ? Math.max(0.12, 1 - this.t / 7) : 1;
      big.scale.setScalar(k * (1 + Math.sin(t * 9) * 0.03));
      me.root.rotation.y = Math.PI;
    };
    return [
      [
        [-2.5, 2.4, 5.4],
        [0, 1.8, -5],
        [-1.3, 1.9, 4.6],
        [0, 2.0, -5],
      ],
      [
        [-0.9, 1.7, -1.4],
        [0, 2.3, -3.6],
        [-0.5, 2, -1.9],
        [0, 2.4, -3.6],
      ],
    ];
  }
  private dragon(): View[] {
    this.sky('#1b0508', '#c33a17', {
      disc: '#ffb45a',
      at: [0, 0.32, -1],
      size: 0.17,
      dark: true,
      air: 0.02,
    });
    this.ground('#2a0e10');
    this.peaks('#1d080b', 52, 26, 19, 13);
    const r = this.dice(5);
    // Fire under the ground, seen through its cracks.
    this.many(
      new BoxGeometry(1, 0.02, 1),
      '#ff7a2a',
      Array.from({ length: 34 }, () => ({
        p: [r(-13, 13), 0.02, r(-18, 4)],
        s: [r(0.5, 2.8), 1, r(0.04, 0.11)],
        r: r(0, 3),
      })),
      1.2,
    );
    const beast = this.beast('dragon', 0, -7.5, 0.15, 6.4);
    const me = this.me(-1.6, 2.2, Math.PI * 0.94);
    const ash = this.snow('#ff9a4a', -0.8);
    this.act = (view) => {
      if (view) setTimeout(() => this.place === 'dragon' && beast.play('roar'), 1300);
      me.root.visible = !view;
    };
    this.tick = (_, t) => ash(t);
    return [
      [
        [-3.4, 1.1, 6.6],
        [0.2, 2.8, -6],
        [-2.4, 1.0, 5.6],
        [0.2, 3.2, -6],
      ],
      [
        [2.6, 1.9, 0],
        [0, 3.6, -6.6],
        [1.4, 2.4, -1],
        [0, 4.0, -6.6],
      ],
    ];
  }
  private rey(): View[] {
    this.sky('#0a0618', '#5a2f8f', {
      disc: '#d9b8ff',
      at: [0, 0.34, -1],
      size: 0.16,
      dark: true,
      air: 0.02,
    });
    this.ground('#191230');
    this.peaks('#0d081c', 60, 22, 23, 13);
    const step = (w: number, y: number, d: number) => ({
      p: [0, y, -3.6] as P3,
      s: [w, 0.3, d] as P3,
    });
    this.many(new BoxGeometry(1, 1, 1), '#2b1f4d', [
      step(6, 0.15, 5),
      step(4.6, 0.45, 3.8),
      step(3.2, 0.75, 2.6),
      { p: [0, 1.5, -4.3], s: [1.5, 1.2, 1] },
      { p: [0, 3.2, -4.75], s: [1.5, 3.2, 0.3] },
      { p: [-0.75, 2.2, -4.2], s: [0.22, 0.6, 1] },
      { p: [0.75, 2.2, -4.2], s: [0.22, 0.6, 1] },
    ]);
    this.many(
      new ConeGeometry(0.16, 1.2, 4),
      '#2b1f4d',
      [-0.6, -0.2, 0.2, 0.6].map((x, i) => ({
        p: [x, 5.2 + (i % 3 ? 0.35 : 0), -4.75],
        s: [1, 1, 1],
      })),
    );
    const king = this.beast('caballero', 0, 0, 0, 2.7);
    const men = [
      [-3.6, -6],
      [3.6, -6],
      [-5.6, -8],
      [5.6, -8],
      [-2.4, -9],
      [2.4, -9],
    ].map(([x, z]) => this.shade(this.beast('caballero', x, z, 0, 2.2), '#8f5cff'));
    // The light of the marsh, very far.
    const star = this.put(
      new Mesh(new IcosahedronGeometry(0.35, 1), this.flat('#ffd77a', 1.4, false)),
      -3,
      2.2,
      34,
    );
    this.crown([0, 0.12, 1.5], 0.42, true);
    let wait = 0;
    let end = false;
    let back = false;
    this.act = (view) => {
      end = view >= 2;
      back = view === 1;
      men.forEach((m) => (m.root.visible = !end));
      if (view === 2) king.play('hurt');
      king.root.rotation.y = 0;
    };
    this.tick = (dt, t) => {
      star.scale.setScalar(1 + Math.sin(t * 5) * 0.12);
      if ((wait -= dt) > 0) return;
      wait = 0.9;
      const at = king.root.position.clone();
      if (end) this.s.burst(at.setY(1.6), '#d9b8ff', 16, 1.1);
      else if (!back) aura(this.s, at, '#8f5cff', 1.5, 1.2);
    };
    return [
      [
        [-4.2, 1.2, 7.4],
        [0, 2.4, -3],
        [-1.8, 1.0, 6.4],
        [0, 2.7, -3],
      ],
      [
        [1.3, 2.3, -4.0],
        [-0.7, 2.3, 8],
        [0.9, 2.6, -3.4],
        [-0.8, 2.2, 10],
      ],
      [
        [2.0, 0.5, 4.2],
        [0, 1.2, 0.4],
        [1.3, 0.7, 3.8],
        [0, 1.6, 0.2],
      ],
      [
        [-1.1, 2.0, 2.7],
        [0, 2.3, 0],
        [-0.5, 2.1, 2.3],
        [0, 2.35, 0],
      ],
    ];
  }
  /** A crown in two halves. */
  private crown(at: P3, size: number, broken: boolean) {
    const m = this.flat('#ffcf5a', 1.12);
    const g = new Group();
    for (const side of [0, 1]) {
      const half = new Group();
      const band = new Mesh(
        new CylinderGeometry(1, 0.94, 0.42, 9, 1, true, side * Math.PI + 0.12, Math.PI - 0.24),
        m,
      );
      half.add(band);
      for (let i = 0; i < 4; i++) {
        const a = side * Math.PI + 0.35 + i * 0.8;
        const t = new Mesh(new ConeGeometry(0.17, i % 2 ? 0.6 : 0.9, 4), m);
        t.position.set(Math.sin(a), 0.5, Math.cos(a));
        half.add(t);
      }
      if (broken) {
        half.position.x = side ? -0.35 : 0.35;
        half.rotation.z = side ? 0.35 : -0.25;
      }
      g.add(half);
    }
    g.scale.setScalar(size);
    return this.put(g, ...at);
  }
  private cielo(): View[] {
    this.sky('#0a0d2c', '#6a5ad0', { air: 0.012 });
    this.ground('#1c2350');
    this.grass('#1a2a5c', '#4a63c0', 1100);
    this.trees('#111a44', [
      [-8, -8, 2.2],
      [9, -10, 2.6],
      [-13, -16, 3],
      [14, -5, 2],
    ]);
    this.town([6, 0, -52], 2.6, '#141a44', '#ffd98a');
    const tears = (
      [
        [0, 34, -62, 7, 58, 1.25, 3],
        [-30, 30, -58, 4, 34, 0.5, 8],
        [32, 36, -62, 4.5, 38, 2.3, 12],
      ] as number[][]
    ).map(([x, y, z, w, h, turn, seed]) => {
      const c = this.crack([x, y, z], w, h, '#c3b0ff', { seed, inside: '#1d1248' });
      c.rotation.z = turn;
      this.stitches(c, h, w * 0.9, '#ff5a78', 10);
      return c;
    });
    this.me(0, 0, Math.PI);
    this.tick = (_, t) =>
      tears.forEach((c, i) => c.scale.setScalar(1 + Math.sin(t * 1.6 + i) * 0.035));
    return [
      [
        [0.9, 0.7, 4.6],
        [0, 4.8, -14],
        [0.4, 0.9, 5.6],
        [0, 6.2, -14],
      ],
      [
        [-1.0, 1.3, 2.8],
        [-0.1, 2.1, -3],
        [-0.7, 1.5, 3.4],
        [0, 3.2, -5],
      ],
    ];
  }
  private colosos(): View[] {
    this.sky('#0b1230', '#ff9a6a', { disc: '#ffe6b0', at: [0, 0.12, -1], size: 0.13, air: 0.011 });
    this.ground('#1a1838');
    this.peaks('#2a2450', 78, 16, 6);
    const ring: [MonsterId, number, number, number][] = [
      ['minotauro', -13, -17, 11],
      ['ent', 13, -18, 13],
      ['demonio', 0, -27, 16],
      ['jabali', -21, -8, 7],
      ['fenix', 20, -7, 9],
    ];
    const giants = ring.map(([id, x, z, h]) =>
      this.shade(this.beast(id, x, z, Math.atan2(-x, -z), h), '#6a4bff'),
    );
    // Each one, nailed to the sky by a thread of light.
    giants.forEach((g, i) => {
      const { x, z } = g.root.position;
      const h = ring[i][3];
      this.put(
        new Mesh(new CylinderGeometry(0.09, 0.09, 60, 5), this.flat('#ff5a78', 1.2, false)),
        x,
        h * 0.8 + 30,
        z,
      );
      this.put(
        new Mesh(new ConeGeometry(0.55, 3.4, 5), this.flat('#ff5a78', 1.15)),
        x,
        h * 0.86,
        z,
      ).rotation.x = Math.PI;
    });
    this.me(0, 1.5, Math.PI);
    return [
      [
        [2.2, 1.0, 6.8],
        [0, 6, -14],
        [1.2, 1.4, 8.6],
        [0, 7.4, -14],
      ],
      [
        [-3.4, 0.9, -4.5],
        [-13, 7.5, -17],
        [-4.4, 1.2, -6.4],
        [-13, 8.6, -17],
      ],
    ];
  }
  private mirror() {
    this.sky('#12040b', '#8a1230', { disc: '#ff6a7f', at: [0, 0.24, -1], size: 0.15, air: 0.03 });
    this.ground('#1d0812');
    this.grass('#2a0a18', '#7a1734', 1300);
    this.trees('#19060f', [
      [-7, -8, 2.2],
      [8, -9, 2.5],
      [-11, -2, 2],
      [12, -15, 3],
    ]);
  }
  private doble(): View[] {
    this.mirror();
    const me = this.me(-1.25, 0, Math.PI / 2);
    const it = this.other(1.25, 0, -Math.PI / 2);
    let wait = 0.4;
    this.act = (view) => {
      const x = view ? 1.9 : this.s.camera.aspect < 0.8 ? 0.78 : 1.25;
      me.root.position.x = -x;
      it.root.position.x = x;
    };
    this.tick = (dt) => {
      if ((wait -= dt) > 0) return;
      wait = 1;
      aura(this.s, it.root.position, '#ff2b4a', 1, 1.2);
    };
    return [
      [
        [0, 1.2, 6.4],
        [0, 1.15, 0],
        [0, 1.3, 4.9],
        [0, 1.25, 0],
      ],
      [
        [-3.7, 1.7, 1.5],
        [1.4, 1.25, 0],
        [-3.1, 1.6, 1.0],
        [1.4, 1.35, 0],
      ],
    ];
  }
  private cara(): View[] {
    this.mirror();
    const it = this.other(0, 0, 0);
    let wait = 0;
    this.tick = (dt) => {
      if ((wait -= dt) > 0) return;
      wait = 0.8;
      aura(this.s, it.root.position.clone().setZ(-2.6), '#ff2b4a', 1, 1.1);
    };
    return [
      [
        [0.45, 1.68, 1.75],
        [0, 1.68, 0],
        [0.12, 1.72, 1.05],
        [0, 1.72, 0],
      ],
    ];
  }
  private vieja(): View[] {
    this.meadow({ top: '#2a2a6a', low: '#f0a07a' });
    const it = this.other(0, -0.6, 0.1);
    const { uGhost, uHue } = it.rig.skin.u;
    uHue.value.set('#ffd0b0');
    const me = this.me(-1.5, 1.4, 2.5);
    this.act = (view) => {
      uGhost.value = view ? 1 : 0;
      me.root.visible = !view;
      if (!view) it.play('hurt');
    };
    this.tick = (_, t) => {
      if (!me.root.visible) uGhost.value = 0.82 + Math.sin(t * 2.4) * 0.18;
      else uGhost.value = Math.min(1, this.t / 4);
    };
    splash(this.s, new Vector3(0, 0.03, -0.6), '#ff2b4a', 1.6, 2.4);
    return [
      [
        [1.9, 1.0, 3.4],
        [-0.3, 1.0, -0.4],
        [1.3, 1.2, 2.8],
        [-0.2, 1.25, -0.5],
      ],
      [
        [0.8, 1.6, 1.4],
        [0, 1.6, -0.6],
        [0.4, 1.65, 1.1],
        [0, 1.65, -0.6],
      ],
    ];
  }
  private gate(open: string) {
    const door = this.crack([0, 5.6, -15], 5.4, 12, '#ffd77a', { seed: 14, inside: '#ffdf9e' });
    const halo = this.put(
      new Mesh(new RingGeometry(6.6, 6.75, 60), this.flat(open, 1.2, false)),
      0,
      5.6,
      -15.4,
    );
    return (t: number) => {
      door.scale.setScalar(1 + Math.sin(t * 1.4) * 0.025);
      halo.scale.setScalar(1 + ((t * 0.12) % 0.5));
    };
  }
  private puerta(): View[] {
    this.sky('#151a4a', '#ffbf8a', { air: 0.013 });
    this.ground('#3f6f4a');
    this.grass('#32603f', '#c9d97a', 1400);
    this.peaks('#5a5a9c', 90, 20, 5);
    this.trees('#2c5a4a', [
      [-10, -8, 2.2],
      [11, -10, 2.6],
      [-15, -15, 3],
    ]);
    const beat = this.gate('#ffe9b0');
    // Those who wait on the other side.
    const crowd = this.crowd(9, -12.2, '#5a3a4a');
    const me = this.me(0, 1.4, Math.PI);
    this.act = (view) => (me.root.rotation.y = view ? 0.25 : Math.PI);
    this.tick = (_, t) => {
      beat(t);
      crowd(t, false);
    };
    return [
      [
        [1.0, 1.2, 7.6],
        [0, 3.4, -10],
        [0.5, 1.5, 6.4],
        [0, 4, -10],
      ],
      [
        [1.3, 1.45, 4.6],
        [0.1, 1.65, 0],
        [0.8, 1.5, 4.0],
        [0.1, 1.7, 0],
      ],
    ];
  }
  /** Plain figures against the light, walking or waiting. */
  private crowd(n: number, z: number, color: string) {
    const r = this.dice(41);
    const list = Array.from({ length: n }, (_, i) => ({
      x: (i - (n - 1) / 2) * 0.62 + r(-0.12, 0.12),
      z: z + r(-1.6, 0.6),
      h: r(1.35, 1.85),
    }));
    // Coats, shoulders and a neck: people, seen against the light.
    const body = new LatheGeometry(
      [
        [0.05, 0],
        [0.17, 0.02],
        [0.15, 0.3],
        [0.115, 0.52],
        [0.15, 0.72],
        [0.165, 0.79],
        [0.1, 0.835],
        [0.045, 0.86],
        [0.04, 0.9],
      ].map(([x, y]) => new Vector2(x, y)),
      10,
    );
    const size = (h: number): P3 => [h, h, h * 0.62];
    const b = this.many(
      body,
      color,
      list.map((e) => ({ p: [e.x, 0, e.z], s: size(e.h) })),
    );
    const h = this.many(
      new SphereGeometry(0.062, 10, 8),
      color,
      list.map((e) => ({ p: [e.x, e.h * 0.94, e.z], s: [e.h, e.h * 1.2, e.h] })),
    );
    const o = new Object3D();
    return (t: number, going: boolean) => {
      list.forEach((e, i) => {
        const far = going ? (t * 0.55 + i * 1.3) % 13 : 0;
        const step = going ? Math.abs(Math.sin(t * 4 + i)) * 0.05 : 0;
        const x = e.x * (1 + far * 0.13);
        o.rotation.z = going ? Math.sin(t * 4 + i) * 0.05 : 0;
        o.position.set(x, step, e.z + far);
        o.scale.set(e.h, e.h, e.h * 0.62);
        o.updateMatrix();
        b.setMatrixAt(i, o.matrix);
        o.position.y = e.h * 0.94 + step;
        o.scale.set(e.h, e.h * 1.2, e.h);
        o.updateMatrix();
        h.setMatrixAt(i, o.matrix);
      });
      b.instanceMatrix.needsUpdate = h.instanceMatrix.needsUpdate = true;
    };
  }
  private vuelta(): View[] {
    this.sky('#1a1f5c', '#ffb07a', { air: 0.012 });
    this.ground('#3a6a4a');
    this.grass('#2f5c40', '#d9d07a', 1300);
    this.peaks('#5a5a9c', 90, 20, 5);
    const beat = this.gate('#ffe9b0');
    const crowd = this.crowd(15, -13, '#43304c');
    const r = this.dice(9);
    const lamps = this.lights(
      '#ffc65a',
      Array.from({ length: 46 }, () => [r(-13, 13), r(-1, 1), r(-17, -1)] as P3),
      0.15,
      0.5,
    );
    const me = this.me(-2.5, 1.2, 2.5);
    this.tick = (_, t) => {
      beat(t);
      crowd(t, true);
      lamps(t);
      me.root.rotation.y = 2.5;
    };
    return [
      [
        [-3.8, 1.6, 5.6],
        [0, 2.4, -9],
        [-2.4, 2.3, 6.6],
        [0, 3.2, -9],
      ],
      [
        [4.2, 0.9, 1.4],
        [0, 2.4, -10],
        [3.2, 1.6, 3.2],
        [0, 3.6, -10],
      ],
    ];
  }
  private cosido(): View[] {
    this.sky('#2f62cf', '#ffe2b0', { air: 0.012 });
    this.ground('#4f9a45');
    this.grass('#3f8a3c', '#a5e06a', 1500);
    this.trees('#2f7a45', [
      [-9, -9, 2],
      [10, -11, 2.4],
      [-14, -17, 3],
    ]);
    this.trees('#f29ac2', [[6.5, -6, 1.7]]);
    this.peaks('#9fb0e0', 100, 24, 5);
    this.town([0, 0, -58], 3.4, '#5a63a8', '#ffe9b0');
    const seam = this.crack([0, 40, -78], 1.6, 74, '#fff0c0', { seed: 6, inside: '#ffffff' });
    seam.rotation.z = 1.35;
    this.stitches(seam, 74, 3.4, '#ffcf5a', 17);
    const me = this.me(0, 0.6, Math.PI);
    this.act = (view) => (me.root.rotation.y = view ? 0.35 : Math.PI);
    return [
      [
        [1.0, 0.9, 5.2],
        [0, 4.6, -14],
        [0.5, 1.3, 6.4],
        [0, 6, -14],
      ],
      [
        [1.6, 1.4, 3.8],
        [0, 1.6, 0.6],
        [1.0, 1.5, 3.2],
        [0, 1.65, 0.6],
      ],
    ];
  }
}
