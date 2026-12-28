import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  FogExp2,
  Group,
  HalfFloatType,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  RingGeometry,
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
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { facet, loft } from './kit';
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
  /** Height of the ground; indoors, always zero. */
  floor: (x: number, z: number) => number = () => 0;
  readonly open: boolean;
  /** Something covers it all: nothing moves and nothing is drawn. */
  paused = false;
  private composer?: EffectComposer;
  private bloom?: UnrealBloomPass;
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
    this.renderer.setPixelRatio(Math.min(this.dots, opts.bare ? 2 : 1.75));
    if (!opts.bare) {
      if (!opts.open) {
        this.scene.background = new Color('#07070f');
        this.scene.fog = new FogExp2('#0b0a1c', 0.075);
        this.dungeon(opts.aura ?? '#7a5cff');
      }
      const rt = new WebGLRenderTarget(4, 4, { type: HalfFloatType, samples: 4 });
      this.composer = new EffectComposer(this.renderer, rt);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.composer.addPass(
        (this.bloom = new UnrealBloomPass(new Vector2(4, 4), opts.bloom ?? 0.6, 0.5, 0.88)),
      );
      this.composer.addPass(new OutputPass());
    }
    this.resize = new ResizeObserver(() => this.fit());
    this.resize.observe(canvas.parentElement!);
    this.fit();
    this.raf = requestAnimationFrame(this.loop);
  }

  /** Pixels in each point; on computers everything is drawn larger. */
  private get dots() {
    const p = this.canvas.parentElement;
    const k = p?.clientWidth ? p.getBoundingClientRect().width / p.clientWidth : 1;
    return devicePixelRatio * Math.max(1, k);
  }
  /** Most pixels for each point of the screen. */
  sharpness(k: number) {
    this.renderer.setPixelRatio(Math.min(this.dots, k));
    this.fit();
  }
  private fit() {
    const p = this.canvas.parentElement;
    const w = p?.clientWidth || 1,
      h = p?.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    this.composer?.setPixelRatio(this.renderer.getPixelRatio());
    this.composer?.setSize(w, h);
    // Bloom is soft anyway: half resolution keeps mid-range phones cool.
    this.bloom?.setSize(w / 2, h / 2);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  private loop = (now: number) => {
    this.raf = requestAnimationFrame(this.loop);
    if (this.paused) {
      this.last = now;
      return;
    }
    const dt = Math.max(0, Math.min(0.05, (now - this.last) / 1000 || 0.016));
    this.last = now;
    this.time += dt;
    this.onFrame?.(dt);
    this.trails.forEach((f) => f(dt));
    for (const f of this.fx) {
      f.t += dt;
      f.step(Math.min(1, f.t / f.life), dt);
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
    this.beforeDraw?.();
    if (this.composer) this.composer.render(dt);
    else this.renderer.render(this.scene, this.camera);
  };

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
  spawn(o: Object3D, life: number, step: Fx['step']) {
    this.scene.add(o);
    step(0, 0);
    this.fx.push({ o, life, t: 0, step });
  }
  private free(o: Object3D) {
    o.removeFromParent();
    o.traverse((c) => {
      const m = c as Mesh;
      if (!(c instanceof Sprite)) m.geometry?.dispose();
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

  /** A crescent that runs along its own edge: hot rim, torn tail. */
  slash(at: Vector3, color: string, size = 1, angle = Math.random() * Math.PI) {
    const g = new RingGeometry(0.42, 1, 44, 1, 0, Math.PI * 1.2);
    const p = g.attributes['position'];
    const uv = g.attributes['uv'];
    for (let i = 0; i <= 44; i++) {
      const k = Math.sin((i / 44) * Math.PI);
      // Pinched at both ends.
      const r = 1 - 0.5 * k;
      p.setXY(i, p.getX(i + 45) * r, p.getY(i + 45) * r);
      uv.setXY(i, i / 44, 0);
      uv.setXY(i + 45, i / 44, 1);
    }
    const m = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      blending: AdditiveBlending,
      uniforms: { c: { value: new Color(color) }, k: { value: 0 } },
      vertexShader: `varying vec2 p; void main(){ p=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `uniform vec3 c; uniform float k; varying vec2 p;
void main(){ float x=p.x-k*1.5; float a=smoothstep(.02,-.04,x-.1)*smoothstep(-1.,-.1,x);
  float s=.65+.35*sin(p.y*46.+p.x*5.); float e=pow(p.y,1.7);
  gl_FragColor=vec4(mix(c*1.15,vec3(1.05),smoothstep(.8,.98,p.y)),a*e*mix(s,1.,p.y)*(1.-k*k)*.72); }`,
    });
    const o = new Mesh(g, m);
    o.position.copy(at);
    o.lookAt(this.camera.position);
    o.rotateZ(angle);
    o.rotateX(0.5);
    this.spawn(o, 0.3, (k) => {
      o.scale.setScalar(size * (0.85 + k * 0.35));
      m.uniforms['k'].value = k;
    });
  }
  /** Ribbon behind a weapon. It draws only while `on` says so. */
  trail(o: Object3D, y0: number, y1: number, color: string, on: () => boolean): () => void {
    const N = 16;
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
      depthWrite: false,
      side: DoubleSide,
      blending: AdditiveBlending,
      uniforms: { c: { value: new Color(color) }, o: { value: 0 } },
      vertexShader: `varying vec2 p; void main(){ p=uv; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
      fragmentShader: `uniform vec3 c; uniform float o; varying vec2 p;
void main(){ float a=(1.-p.x)*(1.-p.x)*p.y*o; gl_FragColor=vec4(mix(c,vec3(1.),smoothstep(.8,1.,p.y)*.8),a*.8); }`,
    });
    const mesh = new Mesh(g, m);
    mesh.frustumCulled = false;
    mesh.visible = false;
    this.scene.add(mesh);
    const v = new Vector3();
    let time = 0;
    const tick = (dt: number) => {
      const u = m.uniforms['o'];
      const lit = on();
      if (lit && u.value < 0.05) for (let i = 0; i < N; i++) put(i);
      u.value = Math.max(0, Math.min(1, u.value + dt * (lit ? 14 : -7)));
      mesh.visible = u.value > 0;
      if (!mesh.visible) return;
      // One sample every sixtieth of a second, whatever the screen does.
      time += dt;
      const steps = Math.min(4, Math.floor(time * 60));
      time -= steps / 60;
      if (steps) pos.copyWithin(steps * 6, 0, (N - steps) * 6);
      put(0);
      // Fills what fell between two frames.
      for (let i = 1; i < steps; i++)
        for (let q = 0; q < 6; q++)
          pos[i * 6 + q] = pos[q] + ((pos[steps * 6 + q] - pos[q]) * i) / steps;
      g.attributes['position'].needsUpdate = true;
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
  burst(at: Vector3, color: string, count = 14, power = 1) {
    const n = count;
    const pos = new Float32Array(n * 3);
    const vel = Array.from({ length: n }, () =>
      new Vector3(Math.random() - 0.5, Math.random() * 0.8 - 0.15, Math.random() - 0.5)
        .normalize()
        .multiplyScalar(power * (1.2 + Math.random() * 3)),
    );
    for (let i = 0; i < n; i++) pos.set([at.x, at.y, at.z], i * 3);
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(pos, 3));
    const m = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: { c: { value: new Color(color) }, k: { value: 0 }, map: { value: dot() } },
      vertexShader: `uniform float k; void main(){ vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=(1.-k)*150./-m.z; }`,
      fragmentShader: `uniform vec3 c; uniform float k; uniform sampler2D map; void main(){ gl_FragColor=vec4(c*1.8+.2,texture2D(map,gl_PointCoord).a*(1.-k)); }`,
    });
    const o = new Points(g, m);
    o.frustumCulled = false;
    this.spawn(o, 0.55, (k, dt) => {
      const p = g.attributes['position'] as BufferAttribute;
      vel.forEach((v, i) => {
        v.multiplyScalar(1 - dt * 3);
        v.y -= dt * 2.5;
        p.setXYZ(i, p.getX(i) + v.x * dt, p.getY(i) + v.y * dt, p.getZ(i) + v.z * dt);
      });
      p.needsUpdate = true;
      m.uniforms['k'].value = k;
    });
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
      s.material.opacity = 0.62 * (1 - k);
    });
  }
  shockwave(at: Vector3, color: string, size = 1) {
    const o = new Mesh(new RingGeometry(0.82, 1, 48), this.glow(color));
    o.rotation.x = -Math.PI / 2;
    o.position.set(at.x, this.floor(at.x, at.z) + (this.open ? 0.25 : 0.05), at.z);
    this.spawn(o, 0.55, (k) => {
      o.scale.setScalar(size * (0.2 + (1 - (1 - k) ** 3) * 2.4));
      (o.material as MeshBasicMaterial).opacity = (1 - k) * 0.9;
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
    const g = loft(
      [
        [0, 0.5, 0.5],
        [0.3, 0.42, 0.42],
        [6, 0.36, 0.36],
      ],
      20,
      1,
    );
    const o = new Group();
    o.add(new Mesh(g, this.glow(color, 0.35)), new Mesh(g, this.glow('#ffffff', 0.2)));
    o.children[1].scale.set(0.45, 1, 0.45);
    o.position.set(at.x, this.floor(at.x, at.z), at.z);
    this.spawn(o, 0.6, (k) => {
      const w = size * Math.sin(Math.min(1, k * 1.15) * Math.PI);
      o.scale.set(Math.max(0.01, w), 1, Math.max(0.01, w));
      o.children.forEach(
        (c, i) =>
          (((c as Mesh).material as MeshBasicMaterial).opacity = (1 - k) * (i ? 0.2 : 0.35)),
      );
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
    this.composer?.dispose();
    this.bloom?.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
