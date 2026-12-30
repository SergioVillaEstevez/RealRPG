import { isDevMode } from '@angular/core';
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DoubleSide,
  FogExp2,
  Group,
  InstancedMesh,
  HalfFloatType,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  Points,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  Texture,
  Vector2,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import { DESK, level, QUALITY } from './quality';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import {
  cloud,
  column,
  crown,
  cut,
  hoop,
  moon,
  PUNCH,
  sparks,
  star,
  stroke,
  tonesOf,
  NOISE,
  TONES,
  figures,
} from './fx';
import { facet, loft } from './kit';
import { restMoulds } from './sculpt';
import { FLARES, GRADE, LAMPS, NATURE } from './nature';
import { SUN } from './shade';
import { IcosahedronGeometry } from 'three';

/** Soft round light. */
export const dot = (() => {
  let t: Texture;
  return () =>
    (t ??= paint(64, (g) => {
      const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      r.addColorStop(0, 'rgba(255,255,255,1)');
      r.addColorStop(0.3, 'rgba(255,255,255,.45)');
      r.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = r;
      g.fillRect(0, 0, 64, 64);
    }));
})();
export function paint(size: number, draw: (g: CanvasRenderingContext2D) => void): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d')!);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/** Summoning circle: rings, a hexagram and unreadable script. */
export function sigil(): CanvasTexture {
  return paint(512, (g) => {
    g.translate(256, 256);
    g.strokeStyle = g.fillStyle = '#fff';
    const ring = (r: number, w: number) => {
      g.lineWidth = w;
      g.beginPath();
      g.arc(0, 0, r, 0, 7);
      g.stroke();
    };
    ring(246, 3);
    ring(234, 1.5);
    ring(196, 2.5);
    ring(120, 1.5);
    ring(70, 2);
    for (let i = 0; i < 48; i++) {
      g.save();
      g.rotate((i / 48) * Math.PI * 2);
      g.translate(0, -215);
      g.lineWidth = 2;
      g.beginPath();
      for (let k = 0; k < 4; k++)
        g.lineTo(((i * 7 + k * 13) % 15) - 7, ((i * 11 + k * 5) % 23) - 11);
      g.stroke();
      g.restore();
    }
    g.lineWidth = 2;
    for (const o of [0, Math.PI / 3, Math.PI / 6]) {
      g.beginPath();
      for (let i = 0; i < 3; i++)
        g.lineTo(
          Math.cos(o + (i * 2 * Math.PI) / 3) * 194,
          Math.sin(o + (i * 2 * Math.PI) / 3) * 194,
        );
      g.closePath();
      g.stroke();
    }
  });
}

export interface StageOptions {
  /** Full dungeon backdrop and bloom, or a bare transparent canvas. */
  bare?: boolean;
  /** Bloom but no backdrop: the scene brings its own place. */
  open?: boolean;
  /** Strength of the glow around lights; daylight wants little. */
  bloom?: number;
  aura?: string;
}

interface Fx {
  o: Object3D;
  life: number;
  t: number;
  step: (k: number, dt: number) => void;
  /** Looks at the camera, turned this much. */
  roll?: number;
}
/** One renderer, one scene, one loop. Create in ngAfterViewInit, dispose on destroy. */
export class Stage {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(32, 1, 0.1, 60);
  readonly look = new Vector3(0, 1, 0);
  readonly renderer: WebGLRenderer;
  onFrame: ((dt: number) => void) | null = null;
  /** Last moment before drawing, with the camera already in place. */
  beforeDraw: (() => void) | null = null;
  shake = 0;
  /** What a blow does to the camera: it gives to a side, and comes back. */
  private readonly recoil = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 };
  /** Pushes the view: to its right, up, and forward. */
  nudge(x: number, y: number, z = 0) {
    if (this.calm) return;
    const r = this.recoil;
    r.vx += x;
    r.vy += y;
    r.vz += z;
  }
  /** Height of the ground; indoors, always zero. */
  floor: (x: number, z: number) => number = () => 0;
  readonly open: boolean;
  /** Something covers it all: nothing moves and nothing is drawn. */
  paused = false;
  private composer?: EffectComposer;
  private bloom?: UnrealBloomPass;
  private shine = 0;
  private jolt?: ShaderPass;
  private lens?: ShaderPass;
  /** Strength of the rays of the sun. */
  rays = 0;
  /** How much the edges go out of focus. */
  soft = 0;
  /** Where the last blow that was felt landed. */
  private readonly felt = new Vector3();
  /** Lines of speed at the edges, from none to all. */
  rush = 0;
  private raf = 0;
  private last = 0;
  private time = 0;
  private fx: Fx[] = [];
  private readonly trails = new Set<(dt: number) => void>();
  private circle?: Mesh;
  private motes?: Points;
  private readonly tinted: { color: Color }[] = [];
  private readonly resize: ResizeObserver;
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    opts: StageOptions = {},
  ) {
    this.open = !!opts.open;
    this.renderer = new WebGLRenderer({
      canvas,
      antialias: !!opts.bare,
      alpha: !!opts.bare,
      powerPreference: 'high-performance',
    });
    // Asking whether a shader is right stops everything until the card has built it.
    this.renderer.debug.checkShaderErrors = isDevMode();
    this.most = opts.bare ? 2 : 1.75;
    if (!opts.bare) {
      if (!opts.open) {
        this.scene.background = new Color('#07070f');
        this.scene.fog = new FogExp2('#0b0a1c', 0.075);
        this.dungeon(opts.aura ?? '#7a5cff');
      }
      const rt = new WebGLRenderTarget(4, 4, {
        type: HalfFloatType,
        samples: DESK ? { baja: 0, media: 2, alta: 4, ultra: 4 }[level()] : 4,
      });
      this.composer = new EffectComposer(this.renderer, rt);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.shine = opts.bloom ?? 0.6;
      this.composer.addPass(
        (this.bloom = new UnrealBloomPass(new Vector2(4, 4), this.shine, 0.5, 0.88)),
      );
      // Outdoors the picture is developed like a photograph.
      if (opts.open) this.composer.addPass((this.lens = new ShaderPass(GRADE)));
      else this.composer.addPass(new OutputPass());
      this.composer.addPass((this.jolt = new ShaderPass(PUNCH)));
      this.jolt.enabled = false;
    }
    this.resize = new ResizeObserver(() => this.fit());
    this.resize.observe(canvas.parentElement!);
    this.fit();
    this.raf = requestAnimationFrame(this.turn);
  }

  /** Pixels in each point; on computers everything is drawn larger. */
  private get dots() {
    const p = this.canvas.parentElement;
    const k = p?.clientWidth ? p.getBoundingClientRect().width / p.clientWidth : 1;
    return devicePixelRatio * Math.max(1, k);
  }
  /** Most pixels for each point of the screen. */
  private most = 1.75;
  sharpness(k: number) {
    this.most = k;
    this.fit();
  }
  private fit() {
    const p = this.canvas.parentElement;
    const w = p?.clientWidth || 1,
      h = p?.clientHeight || 1;
    // On a large screen it is the whole that counts, not each point.
    const share = this.most / QUALITY[level()].pixels;
    const total = Math.sqrt((QUALITY[level()].total * Math.min(1, share * share)) / (w * h));
    this.renderer.setPixelRatio(Math.min(this.dots, this.most, total));
    this.renderer.setSize(w, h, false);
    this.composer?.setPixelRatio(this.renderer.getPixelRatio());
    this.composer?.setSize(w, h);
    // Bloom is soft anyway: half resolution keeps mid-range phones cool.
    this.bloom?.setSize(w / 2, h / 2);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  private readonly turn = (now: number) => {
    this.raf = requestAnimationFrame(this.turn);
    if (this.paused) {
      this.last = now;
      return;
    }
    const dt = Math.max(0, Math.min(0.05, (now - this.last) / 1000 || 0.016));
    this.last = now;
    this.time += dt;
    this.onFrame?.(dt);
    this.trails.forEach((f) => f(dt));
    // Some effects start others when they end.
    for (const f of [...this.fx]) {
      f.t += dt;
      const { roll } = f;
      f.step(Math.min(1, f.t / f.life), dt);
      if (roll !== undefined) f.o.quaternion.copy(this.camera.quaternion);
      if (roll) f.o.rotateZ(roll);
    }
    this.fx = this.fx.filter((f) => {
      if (f.t < f.life) return true;
      this.free(f.o);
      return false;
    });
    if (this.circle) this.circle.rotation.z = this.time * 0.12;
    this.driftMotes(dt);
    this.camera.lookAt(this.look);
    this.shake = Math.max(0, this.shake - dt * 2.4);
    if (this.shake > 0 && !this.calm) {
      this.camera.rotation.z += Math.sin(this.time * 70) * 0.012 * this.shake;
      this.camera.rotation.x += Math.cos(this.time * 83) * 0.012 * this.shake;
    }
    const r = this.recoil;
    const h = dt / 4;
    for (let i = 0; i < 4; i++)
      for (const [a, v] of [
        ['x', 'vx'],
        ['y', 'vy'],
        ['z', 'vz'],
      ] as const) {
        r[v] -= (r[a] * 420 + r[v] * 24) * h;
        r[a] += r[v] * h;
      }
    this.camera.rotation.y -= r.x;
    this.camera.rotation.x += r.y;
    const ahead = this.camera.getWorldDirection(new Vector3()).multiplyScalar(r.z);
    this.camera.position.add(ahead);
    this.settle(dt);
    this.kindle(dt);
    this.beforeDraw?.();
    this.develop();
    if (this.composer) this.composer.render(dt);
    else this.renderer.render(this.scene, this.camera);
    this.camera.position.sub(ahead);
  };

  private develop() {
    const u = this.lens?.uniforms;
    if (!u) return;
    u['aspect'].value = this.camera.aspect;
    u['soft'].value = this.soft;
    this.renderer.getDrawingBufferSize(u['px'].value);
    // Sizes in pixels of a screen of 720, whatever the screen has.
    const { x, y } = u['px'].value;
    const k = Math.min(x, y) / 540;
    u['px'].value.set(k / x, k / y);
    const { camera } = this;
    camera.updateMatrixWorld();
    const front = camera.getWorldDirection(this.ray).dot(SUN.value);
    this.ray.copy(camera.position).addScaledVector(SUN.value, 100).project(camera);
    const [a, b] = [(this.ray.x + 1) / 2, (this.ray.y + 1) / 2];
    const out = Math.max(0, Math.abs(a - 0.5) - 0.5, Math.abs(b - 0.5) - 0.5);
    u['sun'].value.set(a, b, front > 0 ? this.rays * Math.max(0, 1 - out * 1.6) : 0);
  }
  private readonly ray = new Vector3();
  /** The picture calms down after a blow. While nothing happens the pass costs nothing. */
  private settle(dt: number) {
    if (!this.jolt) return;
    const u = this.jolt.uniforms;
    const down = (n: string, v: number) => (u[n].value = Math.max(0, u[n].value - dt * v));
    down('smear', 3.4);
    down('flare', 3.2);
    down('dark', 1.7);
    this.lines = Math.max(0, this.lines - dt * 3);
    const lines = (u['lines'].value = Math.max(this.lines, this.rush * 0.55));
    // The great blows already fill the picture: less glow, so that their colour stays.
    this.bloom!.strength = this.shine * (1 - 0.6 * Math.min(1, u['smear'].value));
    const { wave } = this;
    if (wave && (wave.t += dt * 2.6) >= 1) this.wave = undefined;
    const push = (u['push'].value = this.wave ? (1 - wave!.t) ** 1.5 : 0);
    if (this.wave) {
      const { x, y, t, reach } = this.wave;
      u['wave'].value.set(x, y, reach * (1 - (1 - t) ** 2), 0);
    }
    this.jolt.enabled =
      push > 0.001 ||
      u['smear'].value > 0.003 ||
      u['flare'].value > 0.02 ||
      u['dark'].value > 0.003 ||
      lines > 0.003;
    if (!this.jolt.enabled) return;
    u['t'].value = this.time;
    u['aspect'].value = this.camera.aspect;
    // Lines of speed alone open from the middle.
    if (this.lines > 0 || u['dark'].value > 0) {
      const p = this.felt.clone().project(this.camera);
      if (p.z < 1) u['c'].value.set((p.x + 1) / 2, (p.y + 1) / 2);
    } else {
      u['c'].value.set(0.5, 0.52);
      u['tint'].value.set('#ffffff');
    }
  }
  private lines = 0;
  /** A blow that is felt in the whole picture: it stretches, darkens or loses its colour. */
  punch(
    at: Vector3,
    color: string,
    o: { smear?: number; lines?: number; flare?: number; dark?: number },
  ) {
    if (!this.jolt) return;
    this.felt.copy(at);
    const u = this.jolt.uniforms;
    // While a great blow lasts, no other changes its colour.
    if (u['flare'].value <= 0.02) u['tint'].value.set(color);
    // Those who asked for less motion only see it darken.
    const most = (n: string, v = 0) => (u[n].value = Math.max(u[n].value, v));
    most('dark', o.dark);
    if (this.calm) return;
    most('smear', o.smear);
    most('flare', o.flare);
    this.lines = Math.max(this.lines, o.lines ?? 0);
  }

  /* ---------- backdrop ---------- */
  setAura(color: string) {
    this.tinted.forEach((m) => m.color.set(color));
  }
  private dungeon(aura: string) {
    const tint = <T extends { color: Color }>(m: T) => (this.tinted.push(m), m);
    const sky = new Mesh(
      new PlaneGeometry(26, 15),
      tint(
        new MeshBasicMaterial({
          color: aura,
          transparent: true,
          opacity: 0.34,
          depthWrite: false,
          fog: false,
          blending: AdditiveBlending,
          map: paint(256, (g) => {
            const r = g.createRadialGradient(128, 150, 6, 128, 150, 120);
            r.addColorStop(0, '#fff');
            r.addColorStop(0.25, '#8a8a8a');
            r.addColorStop(0.6, '#2c2c2c');
            r.addColorStop(1, '#000');
            g.fillStyle = r;
            g.fillRect(0, 0, 256, 256);
          }),
        }),
      ),
    );
    sky.position.set(0, 2.8, -11);
    this.scene.add(sky);

    const stone = new MeshBasicMaterial({ color: '#0f0e1c' });
    const edge = new MeshBasicMaterial({ color: '#1c1a34' });
    const col = facet(
      loft(
        [
          [0, 0.62, 0.62],
          [0.35, 0.6, 0.6],
          [0.42, 0.42, 0.42],
          [5.4, 0.36, 0.36],
          [5.6, 0.6, 0.6],
          [6.2, 0.68, 0.68],
        ],
        8,
        1,
      ),
    );
    for (let i = 0; i < 5; i++)
      for (const s of [1, -1]) {
        const m = new Mesh(col, i % 2 ? stone : edge);
        m.position.set(s * (2.5 + i * 0.28), -0.02, -1.8 - i * 2.1);
        m.rotation.y = i;
        m.scale.y = i === 3 && s > 0 ? 0.45 : 1;
        this.scene.add(m);
      }
    const rock = facet(new IcosahedronGeometry(1, 0));
    for (let i = 0; i < 16; i++) {
      const m = new Mesh(rock, i % 2 ? stone : edge);
      const s = 0.12 + ((i * 37) % 10) * 0.04;
      m.position.set((i % 2 ? 1 : -1) * (1.7 + ((i * 53) % 17) * 0.12), s * 0.3, 0.6 - i * 0.5);
      m.scale.set(s * 1.3, s, s);
      m.rotation.set(i, i * 2, i * 3);
      this.scene.add(m);
    }
    const floor = new Mesh(
      new PlaneGeometry(40, 40),
      new MeshBasicMaterial({
        map: paint(512, (g) => {
          g.fillStyle = '#0d0c1a';
          g.fillRect(0, 0, 512, 512);
          for (let y = 0; y < 8; y++)
            for (let x = 0; x < 8; x++) {
              const k = 14 + ((x * 31 + y * 57) % 11);
              g.fillStyle = `rgb(${k},${k - 1},${k + 13})`;
              g.fillRect(x * 64 + (y % 2) * 32 + 1.5, y * 64 + 1.5, 61, 61);
            }
          const r = g.createRadialGradient(256, 256, 20, 256, 256, 256);
          r.addColorStop(0, 'rgba(7,7,15,0)');
          r.addColorStop(1, 'rgba(7,7,15,.9)');
          g.fillStyle = r;
          g.fillRect(0, 0, 512, 512);
        }),
      }),
    );
    floor.scale.setScalar(0.32);
    floor.rotation.x = -Math.PI / 2;
    this.scene.add(floor);

    this.circle = new Mesh(
      new PlaneGeometry(2.7, 2.7),
      tint(
        new MeshBasicMaterial({
          map: sigil(),
          color: aura,
          transparent: true,
          opacity: 0.6,
          blending: AdditiveBlending,
          depthWrite: false,
          side: DoubleSide,
        }),
      ),
    );
    this.circle.rotation.x = -Math.PI / 2;
    this.circle.position.y = 0.012;
    this.scene.add(this.circle);

    const n = 90;
    const pos = new Float32Array(n * 3),
      seed = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      pos.set([(Math.random() - 0.5) * 5, Math.random() * 3.4, (Math.random() - 0.7) * 5], i * 3);
      seed[i] = Math.random();
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setAttribute('seed', new BufferAttribute(seed, 1));
    const col3 = tint({ color: new Color(aura) });
    this.motes = new Points(
      g,
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        uniforms: { c: { value: col3.color }, map: { value: dot() } },
        vertexShader: `attribute float seed; varying float a; void main(){ vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=(14.+seed*34.)/-m.z*2.; a=(.35+seed*.65)*smoothstep(0.,.4,position.y)*smoothstep(3.4,2.,position.y)*smoothstep(1.2,3.,-m.z); }`,
        fragmentShader: `uniform vec3 c; uniform sampler2D map; varying float a; void main(){ float t=texture2D(map,gl_PointCoord).a; gl_FragColor=vec4(c*1.7+.15,t*a*.75); }`,
      }),
    );
    this.motes.frustumCulled = false;
    this.scene.add(this.motes);
  }
  private driftMotes(dt: number) {
    if (!this.motes) return;
    const p = this.motes.geometry.attributes['position'] as BufferAttribute;
    const s = this.motes.geometry.attributes['seed'];
    for (let i = 0; i < p.count; i++) {
      let y = p.getY(i) + dt * (0.12 + s.getX(i) * 0.4);
      if (y > 3.4) y = 0;
      p.setY(i, y);
      p.setX(i, p.getX(i) + Math.sin(this.time + s.getX(i) * 20) * dt * 0.06);
    }
    p.needsUpdate = true;
  }

  /* ---------- effects ---------- */
  /** Lights of the blows that are still on. */
  private flares: {
    at: Vector3;
    color: Color;
    reach: number;
    k: number;
    t: number;
    life: number;
  }[] = [];
  /** Light that a blow throws on everything around it, for as long as it lasts. */
  shed(at: Vector3, color: string, k = 1, reach = 6, life = 0.35) {
    if (this.sample) return;
    // What comes from the same place is one light.
    const same = this.flares.find((f) => f.at.distanceTo(at) < 0.8);
    if (same && same.k * (1 - same.t / same.life) > k) return;
    if (same) this.flares.splice(this.flares.indexOf(same), 1);
    this.flares.push({ at: at.clone(), color: new Color(color), reach, k, t: 0, life });
  }
  private kindle(dt: number) {
    this.flares = this.flares.filter((f) => (f.t += dt) < f.life);
    const now = (f: (typeof this.flares)[number]) => f.k * (1 - f.t / f.life) ** 1.6;
    this.flares.sort((a, b) => now(b) - now(a));
    for (let i = 0; i < FLARES; i++) {
      const f = this.flares[i];
      const v = NATURE.nAt.value[LAMPS + i];
      if (!f) {
        v.w = 0;
        continue;
      }
      v.set(f.at.x, f.at.y, f.at.z, f.reach);
      const live = now(f) * (0.88 + Math.random() * 0.24);
      NATURE.nGlow.value[LAMPS + i].copy(f.color).multiplyScalar(live);
    }
  }
  /** Wave of pressure that bends what is seen through it. */
  press(at: Vector3, size: number) {
    if (!this.jolt || this.sample || this.calm) return;
    const p = this.ray.copy(at).project(this.camera);
    const far = this.camera.position.distanceTo(at);
    if (p.z > 1) return;
    const reach = (size / far) * 0.9;
    this.wave = { x: (p.x + 1) / 2, y: (p.y + 1) / 2, t: 0, reach: Math.min(0.75, reach) };
  }
  private wave?: { x: number; y: number; t: number; reach: number };
  spawn(o: Object3D, life: number, step: Fx['step'], roll?: number) {
    if (this.sample) {
      this.sample.add(o);
      return;
    }
    this.scene.add(o);
    if (roll !== undefined) o.quaternion.copy(this.camera.quaternion);
    if (roll) o.rotateZ(roll);
    step(0, 0);
    this.fx.push({ o, life, t: 0, step, roll });
  }
  /** Takes away every effect that is still on. */
  wipe() {
    for (const f of this.fx) f.life = 1e-3;
  }
  /** Where effects go while they are being got ready. */
  private sample?: Group;
  private readonly kept: Object3D[] = [];
  /**
   * Builds the shaders of whatever `make` draws, without showing it. One of each is kept for good:
   * the card throws a shader away with the last thing that used it, and the next blow would stop
   * the game to build it again.
   */
  ready(make: () => void) {
    const all = (this.sample = new Group());
    const { shake } = this;
    try {
      make();
    } finally {
      this.sample = undefined;
      this.shake = shake;
    }
    // One for each shader is enough.
    const seen = new Set<string>();
    const few = new Group();
    all.traverse((o) => {
      const m = (o as Mesh).material as ShaderMaterial | undefined;
      if (!m) return;
      const { isInstancedMesh: many, instanceColor: hues } = o as InstancedMesh;
      const look = [m.vertexColors, m.side, m.transparent, m.blending, !!(m as never)['map']];
      const key = [o.type, !!many, !!hues, m.type, m.fragmentShader, ...look].join();
      if (!seen.has(key)) few.userData[key] = o;
      seen.add(key);
    });
    Object.values(few.userData as Record<string, Object3D>).forEach((o) => few.add(o));
    few.userData = {};
    this.kept.push(few);
    this.prime(few);
    if (!this.jolt) return;
    const pass = new Mesh(new PlaneGeometry(1, 1), this.jolt.material);
    void this.renderer.compileAsync(pass, this.camera);
  }
  /** Gets the shaders of something ready while the game goes on. */
  private prime(o: Object3D) {
    // The same shader is another one when it is drawn on the canvas instead of on the composer.
    const old = this.renderer.getRenderTarget();
    if (this.composer) this.renderer.setRenderTarget(this.composer.readBuffer);
    void this.renderer.compileAsync(o, this.camera, this.scene);
    this.renderer.setRenderTarget(old);
  }
  /** The same with something made only for this, which is kept until the end. */
  rehearse(o: Object3D) {
    this.kept.push(o);
    this.prime(o);
  }
  private free(o: Object3D) {
    o.removeFromParent();
    o.traverse((c) => {
      const m = c as Mesh;
      // What is on loan still has an owner.
      if (!(c instanceof Sprite) && !o.userData['lent']) m.geometry?.dispose();
      (m.material as MeshBasicMaterial | undefined)?.dispose?.();
    });
  }
  glow(color: string, opacity = 1) {
    return new MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      blending: AdditiveBlending,
      depthWrite: false,
      side: DoubleSide,
      fog: false,
    });
  }

  /** The stroke of a blade over what it hits. */
  slash(at: Vector3, color: string, size = 1, angle = Math.random() * Math.PI) {
    const m = stroke(color);
    const o = new Mesh(moon(), m);
    this.shed(at, color, 0.5, 4.5, 0.22);
    o.position.copy(at);
    o.lookAt(this.camera.position);
    o.rotateZ(angle);
    o.rotateX(0.5);
    o.scale.x = Math.random() < 0.5 ? -1 : 1;
    const flip = o.scale.x;
    this.spawn(o, 0.4, (k) => {
      const z = size * (0.9 + (1 - (1 - k) ** 3) * 0.32);
      o.scale.set(z * flip, z, z);
      m.uniforms['k'].value = k;
    });
  }
  /** The way a blade takes around the one who wields it. `roll` is its tilt. */
  sweep(at: Vector3, face: number, color: string, size: number, roll: number, back = false) {
    const m = stroke(color);
    const o = new Mesh(moon(), m);
    o.position.copy(at);
    o.rotation.set(0, face, 0);
    o.rotateZ(roll);
    o.rotateX(Math.PI / 2);
    this.spawn(o, 0.4, (k) => {
      const z = size * (0.9 + (1 - (1 - k) ** 2) * 0.22);
      o.scale.set(back ? -z : z, z, z);
      m.uniforms['k'].value = k;
    });
  }
  /** Long thin cut across everything. */
  gash(at: Vector3, color: string, size: number, angle: number, life = 0.42) {
    const m = cut(color);
    const o = new Mesh(new PlaneGeometry(1, 1), m);
    o.position.copy(at).addScaledVector(this.camera.position.clone().sub(at).normalize(), 0.7);
    o.renderOrder = 1;
    this.spawn(
      o,
      life,
      (k) => {
        const w = Math.min(0.7, size * 0.16);
        o.scale.set(size * (0.9 + k * 0.2), w * (1 - k * 0.6), 1);
        m.uniforms['k'].value = k;
      },
      angle,
    );
  }
  /** Flare where a blow lands. */
  impact(at: Vector3, color: string, size = 1, life = 0.34) {
    this.shed(at, color, 0.6 + size * 0.35, 3.5 + size * 1.6, life);
    if (size > 2.2) this.press(at, size * 1.2);
    const m = star(color, 13 + Math.floor(Math.random() * 9));
    const o = new Mesh(new PlaneGeometry(2, 2), m);
    o.position.copy(at).addScaledVector(this.camera.position.clone().sub(at).normalize(), 0.55);
    o.renderOrder = 2;
    this.spawn(
      o,
      life,
      (k) => {
        o.scale.setScalar(size * 0.95 * (0.9 + k * 0.25));
        m.uniforms['k'].value = k;
      },
      0,
    );
  }
  /** Cloud of energy, or the ball of an explosion when it is `hot`. It may drift a little. */
  puff(at: Vector3, color: string, size = 1, life = 0.6, hot = 0, drift?: Vector3) {
    // Indoors the camera is closer, and it would hide the foe.
    if (!this.open) [size, life] = [size * 0.6, life * 0.8];
    if (hot > 0) this.shed(at, color, 0.8 + size * 0.5, 4 + size * 2.4, life);
    const m = cloud(color, hot);
    drift ??= new Vector3(0, hot > 0 ? 0.9 : 0.35, 0);
    const o = new Mesh(new PlaneGeometry(2, 2), m);
    o.position.copy(at);
    o.renderOrder = hot ? 1 : 0;
    this.spawn(
      o,
      life,
      (k, dt) => {
        o.scale.setScalar(size * (0.72 + k * 0.62));
        o.position.addScaledVector(drift, dt * (1 - k));
        m.uniforms['k'].value = k;
      },
      0,
    );
  }
  /** Dust that rolls away over the ground on all sides. */
  dust(at: Vector3, color: string, size = 1, n = 7) {
    const low = this.floor(at.x, at.z);
    const from = Math.random() * 6;
    for (let i = 0; i < n; i++) {
      const a = from + (i / n) * Math.PI * 2;
      const way = new Vector3(Math.cos(a), 0.12, Math.sin(a));
      const p = new Vector3(at.x, low + 0.22 * size, at.z).addScaledVector(way, 0.7 * size);
      const big = size * (0.22 + Math.random() * 0.3);
      this.puff(p, color, big, 0.5 + Math.random() * 0.25, 0, way.multiplyScalar(size * 4.2));
    }
  }
  /** Circle in the air. `shrink` closes it. */
  loop(at: Vector3, to: Vector3, color: string, size: number, life = 0.4, shrink = false) {
    const m = hoop(color);
    const o = new Mesh(new PlaneGeometry(2, 2), m);
    o.position.copy(at);
    o.lookAt(to);
    this.spawn(o, life, (k) => {
      o.scale.setScalar(size * (shrink ? 1 - k * 0.92 : 0.3 + (1 - (1 - k) ** 2) * 0.85));
      m.uniforms['k'].value = shrink ? 0.5 - k * 0.45 : k;
    });
  }
  /** Light that comes from all around to one point. */
  gather(at: Vector3, color: string, count = 26, size = 1) {
    const { g, m } = sparks(at, color, count, size, { inward: true, size: 0.8 });
    const o = new Mesh(g, m);
    o.frustumCulled = false;
    this.spawn(o, 0.36, (k) => (m.uniforms['k'].value = k));
  }
  /** Ribbon behind a weapon. It draws only while `on` says so. */
  trail(o: Object3D, y0: number, y1: number, color: string, on: () => boolean): () => void {
    const N = 30;
    const pos = new Float32Array(N * 6);
    const age = new Float32Array(N * 4);
    const idx: number[] = [];
    for (let i = 0; i < N; i++) {
      age.set([i / (N - 1), 0, i / (N - 1), 1], i * 4);
      if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setAttribute('uv', new BufferAttribute(age, 2));
    g.setIndex(idx);
    const m = new ShaderMaterial({
      transparent: true,
      premultipliedAlpha: true,
      depthWrite: false,
      side: DoubleSide,
      uniforms: { ...tonesOf(color), o: { value: 0 }, t: { value: 0 } },
      vertexShader: `varying vec2 p; void main(){ p=uv; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
      fragmentShader: `${TONES}${NOISE} uniform float o,t; varying vec2 p;
void main(){
  // It burns behind the edge of the blade: whole next to it, torn into tongues as it gets old.
  float age=max(0.,1.-p.x), n=f2(vec2(p.x*5.+t*2.5,p.y*3.4-t*1.4));
  float s=min(p.y-1.+age*.95,(1.-p.y)*1.6+.12)+(n-.56)*(.12+p.x*.95), a=cutout(s)*min(1.,o*2.);
  if(a<.004) discard;
  vec3 q=ramp(.12+s*1.15+age*.22); a*=mix(.55,.92,smoothstep(.0,.3,s));
  gl_FragColor=vec4(q*a,a*.92);
}`,
    });
    const mesh = new Mesh(g, m);
    mesh.frustumCulled = false;
    mesh.visible = false;
    this.scene.add(mesh);
    const v = new Vector3();
    /** Where the hand is, which way the blade points and how long a metre of it is. */
    type Held = [Vector3, Vector3, number];
    const now: Held = [new Vector3(), new Vector3(0, 1, 0), 1];
    const was: Held = [new Vector3(), new Vector3(0, 1, 0), 1];
    const [turn, part, aim] = [new Quaternion(), new Quaternion(), new Vector3()];
    const hold = (h: Held) => {
      o.localToWorld(h[0].set(0, 0, 0));
      o.localToWorld(h[1].set(0, 1, 0)).sub(h[0]);
      h[2] = h[1].length();
      h[1].divideScalar(h[2] || 1);
    };
    let time = 0;
    let level = 0;
    const way = new Float32Array(N);
    /** Samples since it began: it is never longer than the way that has been made. */
    let laid = 0;
    const tick = (dt: number) => {
      const u = m.uniforms['o'];
      const lit = on();
      if (lit && level < 0.05) {
        for (let i = 0; i < N; i++) put(i);
        hold(was);
        laid = 0;
      }
      level = Math.max(0, Math.min(1, level + dt * (lit ? 14 : -7)));
      mesh.visible = level > 0;
      if (!mesh.visible) return;
      // A hundred and twenty samples in a second, whatever the screen does.
      time += dt;
      m.uniforms['t'].value += dt;
      const steps = Math.min(10, Math.floor(time * 120));
      time -= Math.floor(time * 120) / 120;
      laid += steps;
      u.value = Math.min(level, laid / (N - 1));
      if (steps) pos.copyWithin(steps * 6, 0, (N - steps) * 6);
      put(0);
      // Between two frames the blade turned around the hand: the ribbon does too, without corners.
      hold(now);
      if (steps > 1) {
        turn.setFromUnitVectors(now[1], was[1]);
        for (let i = 1; i < steps; i++) {
          v.lerpVectors(now[0], was[0], i / steps);
          aim.copy(now[1]).applyQuaternion(part.identity().slerp(turn, i / steps));
          const l = now[2] + ((was[2] - now[2]) * i) / steps;
          for (let q = 0; q < 3; q++) {
            pos[i * 6 + q] = v.getComponent(q) + aim.getComponent(q) * y0 * l;
            pos[i * 6 + 3 + q] = v.getComponent(q) + aim.getComponent(q) * y1 * l;
          }
        }
      }
      if (steps) hold(was);
      g.attributes['position'].needsUpdate = true;
      // It thins with the way made, not only with time: a whip of one frame has a point as well.
      let sum = 0;
      for (let i = 0; i < N; i++) {
        const [a, b] = [i * 6 + 3, Math.max(0, i - 1) * 6 + 3];
        sum += Math.hypot(pos[a] - pos[b], pos[a + 1] - pos[b + 1], pos[a + 2] - pos[b + 2]);
        way[i] = sum;
      }
      for (let i = 0; i < N; i++) {
        const old = i / (N - 1) / Math.max(0.01, u.value);
        age[i * 4] = age[i * 4 + 2] = Math.min(1, Math.max(old, sum > 1e-4 ? way[i] / sum : 1));
      }
      g.attributes['uv'].needsUpdate = true;
    };
    const put = (i: number) => {
      o.localToWorld(v.set(0, y0, 0)).toArray(pos, i * 6);
      o.localToWorld(v.set(0, y1, 0)).toArray(pos, i * 6 + 3);
    };
    this.trails.add(tick);
    return () => {
      this.trails.delete(tick);
      this.free(mesh);
    };
  }
  /** Splinters in every direction, and among them a few figures of the element. */
  burst(at: Vector3, color: string, count = 14, power = 1) {
    const low = this.floor(at.x, at.z);
    const { g, m } = sparks(at, color, Math.ceil(count * 0.55), power, { low, size: 0.9 });
    const o = new Mesh(g, m);
    o.frustumCulled = false;
    this.spawn(o, 0.6, (k) => (m.uniforms['k'].value = k));
    this.strew(at, color, Math.min(12, Math.ceil(count * 0.4)), 0.7 + power * 0.3);
  }
  /** Small figures of the element that hang in the air for a while. */
  strew(at: Vector3, color: string, count: number, power = 1, size = 1, life = 1) {
    const { g, m } = figures(at, color, count, power, size);
    const o = new Mesh(g, m);
    o.frustumCulled = false;
    o.renderOrder = 1;
    this.spawn(o, life, (k) => (m.uniforms['k'].value = k));
  }
  flash(at: Vector3, color: string, size = 1) {
    const s = new Sprite(
      new SpriteMaterial({
        map: dot(),
        color,
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
        depthTest: false,
      }),
    );
    s.position.copy(at);
    // Never enough to turn the screen white.
    const most = Math.min(3, size);
    this.spawn(s, 0.22, (k) => {
      s.scale.setScalar(most * (0.6 + k * 1.3));
      s.material.opacity = 0.16 * (1 - k);
    });
  }
  shockwave(at: Vector3, color: string, size = 1) {
    if (size > 1.2) this.press(at, size * 2);
    const m = crown(color);
    const o = new Mesh(new PlaneGeometry(2, 2), m);
    o.rotation.x = -Math.PI / 2;
    o.position.set(at.x, this.floor(at.x, at.z) + (this.open ? 0.25 : 0.05), at.z);
    this.spawn(o, 0.5, (k) => {
      o.scale.setScalar(size * (0.6 + (1 - (1 - k) ** 3) * 2.1));
      m.uniforms['k'].value = k;
    });
  }
  bolt(from: Vector3, to: Vector3, color: string, size = 1, time = 0.16) {
    const o = new Group();
    o.add(
      new Mesh(new SphereGeometry(0.06 * size, 8, 6), this.glow('#ffffff')),
      new Mesh(
        facet(
          loft(
            [
              [-0.6, 0.004, 0.004],
              [0, 0.07, 0.07],
              [0.12, 0.004, 0.004],
            ],
            6,
            2,
          ),
        ),
        this.glow(color),
      ),
    );
    o.children[1].rotation.x = Math.PI / 2;
    o.children[1].scale.setScalar(size);
    o.position.copy(from);
    o.lookAt(to);
    this.spawn(o, time, (k) => o.position.lerpVectors(from, to, k));
  }
  pillar(at: Vector3, color: string, size = 1) {
    const m = column(color);
    const g = new CylinderGeometry(0.42, 0.55, 1, 24, 1, true).translate(0, 0.5, 0);
    const o = new Mesh(g, m);
    o.position.set(at.x, this.floor(at.x, at.z), at.z);
    this.spawn(o, 0.7, (k, dt) => {
      const w = size * (0.6 + 0.6 * Math.min(1, k * 4)) * (1 - k ** 3 * 0.6);
      o.scale.set(w, 5.5 * (1 - (1 - Math.min(1, k * 4)) ** 3) + 0.01, w);
      m.uniforms['k'].value = k * 0.9;
      m.uniforms['t'].value += dt;
    });
  }

  /** Position on screen in CSS pixels, for floating numbers. */
  project(v: Vector3): { x: number; y: number } {
    const p = v.clone().project(this.camera);
    return {
      x: ((p.x + 1) / 2) * this.canvas.clientWidth,
      y: ((1 - p.y) / 2) * this.canvas.clientHeight,
    };
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.resize.disconnect();
    this.scene.traverse((o) => {
      const m = o as Mesh;
      m.geometry?.dispose();
      const mat = m.material as MeshBasicMaterial | undefined;
      mat?.map?.dispose?.();
      mat?.dispose?.();
    });
    this.kept.forEach((o) => this.free(o));
    this.flares = [];
    this.kindle(0);
    this.composer?.dispose();
    this.bloom?.dispose();
    restMoulds();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
