import {
  BackSide,
  BoxGeometry,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  ConeGeometry,
  CylinderGeometry,
  FogExp2,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  OctahedronGeometry,
  PlaneGeometry,
  ShaderMaterial,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector3,
} from 'three';
import { Hero, Item, Look, MonsterId, Slot } from '../core/models';
import { pale } from '../core/rules';
import type { Place } from '../core/scenes';
import { ACTS } from './acting';
import { Actor } from './actor';
import { aura, splash, swirl } from './aura';
import { Garden, WIND } from './flora';
import { buildHunter } from './hunter';
import { AIR, facet, loft, Paint, Place as Spot, Rig, Skin, spike, TONE, V3 } from './kit';
import { Meadow, soilByte } from './meadow';
import { buildMonster } from './monsters';
import { bumps, heaven, lamp, LAMPS, lampsOut, NATURE, pavedOf, sea } from './nature';
import { level, QUALITY } from './quality';
import { blazing, chart, drift, Height, mist, P3, shaft, tear, terrain } from './sets';
import { casts, SHADE, Shade, SUN } from './shade';
import { Stage } from './stage';
import { flames, lightning } from './strike';
import { asphalt, PLASTER, SLATE, slabs, STONE, tiles, WOOD } from './tiles';

type Gear = Partial<Record<Slot, Item>>;
/** One take: where the camera starts and ends, position and what it looks at. */
interface Cut {
  from: P3;
  look: P3;
  to: P3;
  at: P3;
  /** Seconds until the next one of the same view; the last one stays. */
  s: number;
  /** Seconds that the camera takes to arrive. */
  slow: number;
  /** Angle of the lens, how much of the edges is out of focus, and tilt. */
  lens: number;
  soft: number;
  roll: number;
}
type View = Cut[];
const cut = (
  from: P3,
  look: P3,
  to: P3 = from,
  at: P3 = look,
  o: Partial<Pick<Cut, 's' | 'slow' | 'lens' | 'soft' | 'roll'>> = {},
): Cut => ({ from, look, to, at, s: 99, slow: 11, lens: 38, soft: 0.35, roll: 0, ...o });

interface Light {
  sun: P3;
  /** Colour of the light on everything, and of the air. */
  tone: string;
  haze: string;
  top: string;
  puff: string;
  air: number;
  night?: number;
  dusk?: number;
  /** Share of the sky that the clouds cover. */
  heavy?: number;
  rays?: number;
  /** Great disc in the sky: its place, colour and size; dark inside when it is an eclipse. */
  disc?: { at: P3; color: string; size: number; dark?: boolean };
  moon?: P3;
}
const lim = (v: number) => Math.max(0, Math.min(1, v));
const step = (a: number, b: number, v: number) => {
  const k = lim((v - a) / (b - a));
  return k * k * (3 - 2 * k);
};
const box = (w: number, h: number, d: number) => facet(new BoxGeometry(w, h, d));
const tube = (r: number, l: number, n = 8, top = r) => facet(new CylinderGeometry(top, r, l, n));
/** Always the same chance for the same place. */
function dice(seed: number) {
  let n = seed;
  return (a = 0, b = 1) => {
    n = (Math.imul(n ^ (n >>> 15), 0x2c1b3c6d) + 0x9e3779b9) | 0;
    return a + (((n ^ (n >>> 13)) >>> 0) / 4294967296) * (b - a);
  };
}

/** The monsters of each place, always the greatest of their kind. */
const BEASTS: Partial<Record<Place, MonsterId[]>> = {
  nieve: ['lobo'],
  canon: ['orco'],
  dragon: ['dragon'],
  rey: ['caballero'],
  colosos: ['minotauro', 'ent', 'demonio', 'jabali', 'fenix'],
};
/** People of the town, plain clothes and each one with its hair. */
const FOLK: (Look & { cls: Hero['cls'] })[] = [
  {
    ...{ body: 'b', hair: 2, hairColor: '#5a3524', skin: '#f2c9a4', cls: 'sanador' },
    ...{ aura: '#7a5cff', eyes: '#6b4a2f', kit: { face: 3, suit: 4, hair: 5 }, extra: true },
  },
  {
    ...{ body: 'a', hair: 1, hairColor: '#2a2422', skin: '#d9a67c', cls: 'arquero' },
    ...{ aura: '#7a5cff', eyes: '#4a3524', kit: { face: 1, suit: 2, hair: 4 }, extra: true },
  },
  {
    ...{ body: 'b', hair: 5, hairColor: '#b98a4a', skin: '#ffe0cc', cls: 'mago' },
    ...{ aura: '#7a5cff', eyes: '#3f6f8a', kit: { face: 0, suit: 0, hair: 8 }, extra: true },
  },
];
/** Those who have to be sent for before a scene is seen. */
export const folkOf = (p: Place): Look[] => (p === 'puerta' || p === 'vuelta' ? FOLK : []);
export const beastsOf = (p: Place) => (BEASTS[p] ?? []).map((id) => [id, true] as const);

/** Places where the tale is told: built with the same matter as the world, and lit for each scene. */
export class Diorama {
  private root = new Group();
  private place: Place | null = null;
  private views: View[] = [];
  private view: View = [cut([0, 1.4, 6], [0, 1, 0])];
  private tick: ((dt: number, t: number) => void) | null = null;
  private act: ((view: number) => void) | null = null;
  private t = 0;
  private time = 0;
  private cast: Actor[] = [];
  /** Those who walk, and how fast. */
  private readonly going = new Map<Actor, number>();
  /** The player and the double are in many scenes. */
  private readonly kept = new Map<string, Actor>();
  /** Clocks of all that moves by itself. */
  private clocks: { value: number }[] = [];
  private high: Height = () => 0;
  private haze = new Color('#ffffff');
  private key = new Vector3(0.5, 0.62, 0.85);
  private rig?: Rig;
  private garden?: Garden;
  private grass?: Meadow;
  private readonly shade?: Shade;
  /** What the world had, to be given back. */
  private readonly was = {
    tone: TONE.value.clone(),
    sun: SUN.value.clone(),
    air: AIR.value,
  };

  constructor(
    private readonly s: Stage,
    private readonly hero: Hero,
    private readonly equip: Gear,
  ) {
    s.camera.near = 0.05;
    s.camera.far = 420;
    const q = QUALITY[level()];
    s.sharpness(q.pixels);
    NATURE.nFine.value = SHADE.sSoft.value = q.fine ? 1 : 0;
    if (q.shadow) this.shade = new Shade(Math.min(2048, q.shadow), 1, 13);
    s.beforeDraw = () => {
      if (this.place) this.shade?.draw(s.renderer, s.scene, this.middle, 1);
    };
  }
  /** Middle of what throws shadows. */
  private readonly middle = new Vector3();

  show(place: Place, view = 0) {
    if (place !== this.place) {
      this.clear();
      this.place = place;
      this.s.scene.add(this.root);
      this.views = this[place]();
      this.finish();
    }
    this.view = this.views[Math.min(view, this.views.length - 1)];
    this.t = 0;
    this.act?.(view);
    this.frame(0);
  }
  frame(dt: number) {
    this.t += dt;
    this.time += dt;
    WIND.value.x += dt * 1.3;
    WIND.value.y = 1.2;
    for (const [a, v] of this.going) {
      if (!v) {
        a.walking = Math.max(0, a.walking - dt * 5);
        continue;
      }
      a.tread(v, dt);
      const p = a.root.position;
      p.x += Math.sin(a.root.rotation.y) * v * dt;
      p.z += Math.cos(a.root.rotation.y) * v * dt;
      p.y = this.high(p.x, p.z);
    }
    for (const a of this.cast) if (a.root.visible) a.update(dt);
    for (const c of this.clocks) c.value += dt;
    this.tick?.(dt, this.time);
    this.grass?.update(
      dt,
      new Vector3(),
      this.cast
        .filter((a) => a.root.visible)
        .slice(0, 4)
        .map((a) => [a.root.position.x, a.root.position.z, 0.8, 0.8]),
      1.3,
    );
    // The view may have several takes, one after another.
    let t = this.t;
    let i = 0;
    while (i < this.view.length - 1 && t > this.view[i].s) t -= this.view[i++].s;
    const c = this.view[i];
    const u = Math.min(1, t / c.slow);
    const k = 1 - (1 - u) ** 2.2;
    const { camera } = this.s;
    const tall = camera.aspect < 0.8;
    camera.fov = c.lens + (tall ? 20 : 0);
    camera.updateProjectionMatrix();
    camera.position.set(...c.from).lerp(new Vector3(...c.to), k);
    this.s.look.set(...c.look).lerp(new Vector3(...c.at), k);
    const far = camera.position.distanceTo(this.s.look);
    // Held by someone who breathes.
    const w = this.time;
    this.s.look.x += (Math.sin(w * 0.71) + Math.sin(w * 1.63) * 0.5) * 0.0035 * far;
    this.s.look.y += (Math.sin(w * 0.93 + 2) + Math.sin(w * 1.37) * 0.5) * 0.003 * far;
    // On a phone held upright the words cover the lower third.
    this.s.look.y -= far * (tall ? 0.13 : 0.06);
    camera.up.set(Math.sin(c.roll), Math.cos(c.roll), 0);
    this.s.soft = c.soft;
    // Never under the ground.
    const low = this.high(camera.position.x, camera.position.z) + 0.18;
    if (camera.position.y < low) camera.position.y = low;
  }
  dispose() {
    this.clear();
    this.place = null;
    for (const a of this.kept.values()) a.dispose();
    this.shade?.dispose();
    this.s.beforeDraw = null;
    TONE.value.copy(this.was.tone);
    SUN.value.copy(this.was.sun);
    AIR.value = this.was.air;
  }
  private clear() {
    this.s.wipe();
    lampsOut();
    this.s.soft = this.s.rays = 0;
    for (const a of this.cast) {
      a.root.removeFromParent();
      a.gaze = null;
      a.free();
      if (![...this.kept.values()].includes(a)) a.dispose();
    }
    this.cast = [];
    this.going.clear();
    this.clocks = [];
    this.tick = this.act = null;
    this.garden?.dispose();
    this.grass?.dispose();
    this.rig?.dispose();
    this.garden = this.grass = this.rig = undefined;
    this.high = () => 0;
    this.s.floor = () => 0;
    this.middle.set(0, 0, 0);
    this.root.removeFromParent();
    this.root.traverse((o) => {
      const m = o as Mesh;
      m.geometry?.dispose();
      const mat = m.material as MeshBasicMaterial | undefined;
      mat?.map?.dispose();
      mat?.dispose?.();
    });
    this.root = new Group();
  }
  /** Puts together what was laid out piece by piece. */
  private finish() {
    if (!this.rig) return;
    this.rig.bake(true);
    casts(this.rig.root, this.rig.skin.ink);
  }

  /* ---------- light and land ---------- */
  private light(o: Light) {
    SUN.value.set(...o.sun).normalize();
    TONE.value.set(o.tone);
    this.haze = new Color(o.haze);
    AIR.value = o.air;
    this.s.rays = o.rays ?? 0;
    this.key.set(o.sun[0], Math.max(0.35, o.sun[1]), o.sun[2]).normalize();
    const { disc } = o;
    const m = heaven(
      new Color(o.top),
      this.haze,
      new Color(o.puff),
      disc
        ? `{ float q=acos(clamp(dot(v,orb),-1.,1.)), r=orbR;
    float edge=smoothstep(r+.006,r-.002,q), burn=texture2D(nMap,vec2(atan(v.y-orb.y,v.x-orb.x)*.5,t*.01)).r;
    c+=orbC*(.55*exp(-max(0.,q-r)*9.)+.35*exp(-max(0.,q-r)*(28.-16.*burn)));
    vec3 face=mix(orbC*(1.05+.2*texture2D(nMap,v.xy*1.7).r),vec3(.012,.01,.018),orbK*smoothstep(r-.006,r-.02,q));
    c=mix(c,face,edge); }`
        : '',
      disc && {
        orb: { value: new Vector3(...disc.at).normalize() },
        orbC: { value: new Color(disc.color) },
        orbR: { value: disc.size },
        orbK: { value: disc.dark ? 1 : 0 },
      },
    );
    if (disc)
      m.fragmentShader = 'uniform vec3 orb,orbC; uniform float orbR,orbK;\n' + m.fragmentShader;
    m.side = BackSide;
    const u = m.uniforms;
    u['night'].value = o.night ?? 0;
    u['dusk'].value = o.dusk ?? 0;
    u['heavy'].value = o.heavy ?? 0;
    u['disc'].value = disc ? 0 : 1;
    if (o.moon) u['moon'].value.set(...o.moon).normalize();
    this.clocks.push(u['t']);
    const dome = this.put(new Mesh(new SphereGeometry(300, 40, 28), m));
    dome.renderOrder = -10;
    dome.frustumCulled = false;
    this.s.scene.background = null;
    this.s.scene.fog = new FogExp2(this.haze, o.air);
  }
  /**
   * Hills that are flat where the actors stand, with mountains around. `base` is the colour of the
   * ground, `dirt` that of the bare earth, and `kind` how much of grass and of sand there is.
   */
  private land(o: {
    base: string;
    other: string;
    dirt: string;
    kind: [number, number];
    high?: Height;
    /** Height of the mountains, and where they begin. */
    peaks?: number;
    from?: number;
    snow?: number;
    rough?: number;
    grass?: { n: number; reach: number; land: number; full?: number };
    bare?: (x: number, z: number) => number;
  }) {
    const [a, b, d, white] = [o.base, o.other, o.dirt, '#e8eef6'].map((c) => new Color(c));
    const { peaks = 0, from = 48, rough = 1 } = o;
    this.high = (x, z) => {
      const r = Math.hypot(x, z);
      const flat = step(3, 16, r) * rough;
      let y = (bumps(x, z, 9) - 0.5) * 0.9 * flat + (bumps(x + 40, z, 27) - 0.5) * 2.4 * flat;
      if (peaks) {
        const ridge = 1 - Math.abs(bumps(x, z + 90, 31) * 2 - 1);
        const fine = 1 - Math.abs(bumps(x + 7, z, 12) * 2 - 1);
        y += step(from, from + 58, r) * peaks * (0.25 + ridge * 0.62 + fine * 0.22);
      }
      return y + (o.high?.(x, z) ?? 0);
    };
    this.s.floor = this.high;
    const c = new Color();
    const [grass, sand] = o.kind;
    const worn = (x: number, z: number) =>
      Math.max(o.bare?.(x, z) ?? 0, step(0.62, 0.8, bumps(x + 13, z, 5)) * 0.4);
    this.put(
      terrain(
        this.high,
        (x, z, y) => {
          const w = worn(x, z);
          c.copy(a)
            .lerp(b, bumps(x, z + 7, 11))
            .lerp(d, w);
          const cold = o.snow === undefined ? 0 : step(o.snow, o.snow + 7, y);
          c.lerp(white, cold);
          return [c, grass * (1 - w) * (1 - cold), Math.max(sand * (1 - w * 0.6), cold)];
        },
        this.haze,
      ),
    );
    if (!o.grass) return;
    const { n, reach, land, full = 1 } = o.grass;
    const plot = { span: reach * 2 + 8, side: 97 };
    const soil = new Uint8Array(plot.side * plot.side * 4);
    for (let j = 0; j < plot.side; j++)
      for (let i = 0; i < plot.side; i++) {
        const at = (v: number) => (v / (plot.side - 1) - 0.5) * plot.span;
        const w = worn(at(i), at(j));
        c.copy(a).lerp(b, bumps(at(i), at(j) + 7, 11));
        const g8 = Math.max(0, full * (1 - w * 1.5));
        soil.set([c.r * 255, c.g * 255, c.b * 255, soilByte(land, g8)], (j * plot.side + i) * 4);
      }
    const most = { baja: 0.3, media: 0.55, alta: 1, ultra: 1.6 }[level()];
    const chartOf = chart(this.high, plot.span, plot.side);
    this.grass = new Meadow(this.s, this.haze, soil, chartOf, Math.round(n * most), reach, plot);
  }
  /** Trees, rocks and bushes of a region: kind and shape, where, and how big. */
  private grow(list: [bed: string, x: number, z: number, size: number][]) {
    const g = (this.garden = new Garden(this.s, this.haze));
    const near = QUALITY[level()].detail > 25 ? 40 : 24;
    g.range(near, 190, 60, QUALITY[level()].leaves);
    g.stand(0, 0);
    g.clear(0);
    g.plant(
      list.flatMap(([bed, x, z, size], i) => {
        const d = Math.hypot(x, z);
        const one = { x, z, y: this.high(x, z) - 0.06, size, turn: i * 2.4 + x };
        // Those in between are drawn in both ways, one dissolving into the other.
        return [
          ...(d < near + 1 ? [{ ...one, bed }] : []),
          ...(d > near - 6 ? [{ ...one, bed: bed + '~' }] : []),
        ];
      }),
    );
  }
  /** Woods in a ring, thicker the further. */
  private woods(
    beds: string[],
    n: number,
    from: number,
    to: number,
    seed: number,
    clear: (x: number, z: number) => boolean = () => false,
  ): [string, number, number, number][] {
    const r = dice(seed);
    const out: [string, number, number, number][] = [];
    for (let i = 0; i < n; i++) {
      const [a, d] = [r(0, 6.283), from + r() ** 0.8 * (to - from)];
      const [x, z] = [Math.sin(a) * d, Math.cos(a) * d];
      const size = r(0.85, 1.35);
      const bed = beds[Math.floor(r() * beds.length)];
      if (!clear(x, z)) out.push([bed, x, z, size]);
    }
    return out;
  }
  private water(color: string, level: number, o: { fire?: boolean; span?: number } = {}) {
    const span = o.span ?? 160;
    const side = 161;
    const m = sea({
      ...{ haze: this.haze, sky: { value: new Color(color) }, k: AIR, tone: TONE },
      ...{ high: chart(this.high, span, side), span, side, level },
    });
    m.uniforms['deep'].value.set(color);
    m.uniforms['fire'].value = o.fire ? 1 : 0;
    this.clocks.push(m.uniforms['t']);
    const w = this.put(new Mesh(new PlaneGeometry(span, span), m), 0, level);
    w.rotation.x = -Math.PI / 2;
    w.renderOrder = 1;
    return m;
  }

  /* ---------- pieces ---------- */
  private put<T extends Object3D>(o: T, x = 0, y = 0, z = 0): T {
    o.position.set(x, y, z);
    this.root.add(o);
    return o;
  }
  /** A solid piece of the set. */
  private add(g: BufferGeometry, p: Paint, at: Spot) {
    if (!this.rig) {
      const skin = new Skin('#ffd98a', 0.003);
      skin.outdoors(this.haze, true);
      skin.u.uShade.value = 0.3;
      skin.u.uTiles.value = tiles();
      this.rig = new Rig(skin);
      this.rig.bone('all', null, [0, 0, 0]);
      this.root.add(this.rig.root);
    }
    this.rig.add('all', g, p, at);
  }
  private air(...a: Parameters<typeof drift>) {
    const p = drift(...a);
    const m = p.material as ShaderMaterial;
    this.clocks.push(m.uniforms['t']);
    m.uniforms['tall'].value = this.s.renderer.domElement.height;
    this.root.add(p);
    return m;
  }
  /** Banks of fog, one behind another. */
  private fog(color: string, list: [x: number, z: number, wide: number, tall: number][], a = 0.4) {
    const c = new Color(color);
    list.forEach(([x, z, wide, tall], i) => {
      const m = this.put(mist(c, wide, tall, a, i + 1), x, this.high(x, z) + tall * 0.42 - 0.3, z);
      this.clocks.push((m.material as ShaderMaterial).uniforms['t']);
    });
  }
  private beam(...a: Parameters<typeof shaft>) {
    const m = shaft(...a);
    this.clocks.push((m.material as ShaderMaterial).uniforms['t']);
    this.root.add(m);
    return m;
  }
  private rift(at: P3, tall: number, o: Parameters<typeof tear>[0]) {
    const m = tear(o);
    this.clocks.push(m.material.uniforms['t']);
    m.scale.setScalar(tall);
    return this.put(m, ...at);
  }
  /** Fire over something, with its sparks. */
  private fire(at: P3, size: number, color = '#ff7a2a', core = '#ffd98a') {
    for (const [k, x] of [
      [1, 0],
      [0.72, 0.16],
      [0.66, -0.18],
    ]) {
      const f = blazing(color, core);
      this.clocks.push(f.material.uniforms['t']);
      f.scale.set(size * k, size * 1.7 * k, 1);
      this.put(f, at[0] + x * size, at[1], at[2] + x * size * 0.5);
    }
    this.air('brasa', color, {
      ...{ n: 26, box: [size * 2, size * 5, size * 2] as P3 },
      ...{ at: [at[0], at[1] + size * 2.6, at[2]] as P3, go: [0.1, 1.1, 0] as P3 },
      ...{ size: 0.035, sway: 0.25, glow: 2 },
    });
  }
  /** A long wound across the sky, closed with thread. */
  private seam(
    at: P3,
    tall: number,
    turn: number,
    o: { color: string; deep: string; thread: string; n: number; wide?: number; seed?: number },
  ) {
    const g = this.put(new Group(), ...at);
    const wide = o.wide ?? 0.05;
    const t = tear({ ...o, light: '#ffffff', wide, calm: true });
    this.clocks.push(t.material.uniforms['t']);
    t.scale.setScalar(tall);
    g.add(t);
    const [main, edge] = [o.thread, '#ffffff'].map(
      (c) => new MeshBasicMaterial({ color: new Color(c), fog: false }),
    );
    main.color.multiplyScalar(0.85);
    for (let i = 0; i < o.n; i++) {
      const y = ((i + 0.7) / (o.n + 0.4) - 0.5) * tall * 0.86;
      const w = wide * tall * (1.1 + ((i * 7) % 4) * 0.16);
      const lean = (i % 2 ? 1 : -1) * tall * 0.008;
      const pull = [-1, -0.7, 0, 0.7, 1].map(
        (k, j) =>
          new Vector3(k * w, y + lean * k + Math.sin(i * 5 + j) * tall * 0.002, (1 - k * k) * 1.4),
      );
      const curve = new CatmullRomCurve3(pull);
      g.add(new Mesh(new TubeGeometry(curve, 14, tall * 0.0032, 6), main));
      const up = new Mesh(new TubeGeometry(curve, 14, tall * 0.0011, 4), edge);
      up.position.set(0, tall * 0.0018, tall * 0.003);
      g.add(up);
      for (const k of [0, 4]) {
        const knot = new Mesh(new IcosahedronGeometry(tall * 0.0058, 1), main);
        knot.position.copy(pull[k]);
        g.add(knot);
      }
    }
    g.rotation.z = turn;
    return g;
  }
  /** A walled city on its hill: gabled houses, towers, and a cathedral in the middle. */
  private city(at: P3, k: number, o: { wall: string; roof: string; lit: string; seed?: number }) {
    const r = dice(o.seed ?? 11);
    const [wall, roof, stone]: Paint[] = [
      { color: o.wall, tile: PLASTER, ink: false },
      { color: o.roof, tile: SLATE, ink: false },
      { color: '#b9b4ac', tile: STONE, ink: false },
    ];
    const lit: Paint = { color: o.lit, glow: 1, ink: false };
    const put = (g: BufferGeometry, p: Paint, x: number, y: number, z: number, turn = 0) =>
      this.add(g, p, { p: [at[0] + x * k, at[1] + y * k, at[2] + z * k], r: [0, turn, 0], s: k });
    const rise = (x: number) => 2.6 * Math.exp(-((x / 6.5) ** 2));
    const spire = (x: number, z: number, h: number, w: number) => {
      put(tube(w, h, 8, w * 0.86), stone, x, h / 2, z);
      put(tube(w * 1.18, 0.24, 8), stone, x, h, z);
      put(new ConeGeometry(w * 1.25, h * 0.42 + 0.7, 8), roof, x, h + (h * 0.42 + 0.7) / 2, z);
      for (let i = 1; i < h - 0.6; i += 1.1)
        put(box(0.13, 0.3, 0.06), lit, x + (i % 2 ? 0.1 : -0.1), i + 0.4, z + w * 0.98);
    };
    for (let row = 0; row < 4; row++)
      for (let i = 0; i < 13; i++) {
        const x = (i - 6) * 1.5 + r(-0.45, 0.45) + (row % 2) * 0.7;
        const z = 2.4 - row * 1.5 + r(-0.3, 0.3);
        const y = rise(x) * (row / 3.2);
        const [w, h, d] = [r(0.8, 1.3), r(0.8, 1.7), r(0.8, 1.2)];
        const turn = r(-0.25, 0.25) + (r() < 0.35 ? 1.571 : 0);
        put(box(w, h + 2, d), wall, x, y + h / 2 - 1, z, turn);
        // Two slopes: a prism of three sides lying down.
        const top = new CylinderGeometry(0.66, 0.66, w * 1.14, 3).rotateZ(Math.PI / 2);
        top.rotateX(-Math.PI / 2).scale(1, 0.8, d * 0.95);
        put(facet(top), roof, x, y + h + 0.24, z, turn);
        for (const [a, b] of [
          [-0.24, 0.32],
          [0.22, 0.32],
          [0.02, 0.72],
        ])
          if (r() < 0.62)
            put(
              box(0.15, 0.2, 0.05),
              lit,
              x + a * w + Math.sin(turn) * d * 0.5,
              y + h * b,
              z + Math.cos(turn) * d * 0.5 + 0.02,
              turn,
            );
      }
    // The cathedral.
    const y = rise(0) - 0.4;
    put(box(2.2, 4.4, 3.4), stone, 0, y + 2.2, -2.4);
    const nave = new CylinderGeometry(1.5, 1.5, 3.6, 3).rotateZ(Math.PI / 2);
    nave.rotateX(-Math.PI / 2).rotateY(Math.PI / 2);
    put(facet(nave), roof, 0, y + 5, -2.4);
    put(tube(0.52, 0.08, 14), lit, 0, -9, 0);
    for (const [x, h] of [
      [-1.35, 8.6],
      [1.35, 7.6],
      [0, 10.8],
      [-4.6, 5.4],
      [5.2, 6],
      [-7.6, 4.4],
      [8.2, 4.8],
    ])
      spire(x, Math.abs(x) < 2 ? -1.4 - (x ? 0 : 2.2) : -2, h + rise(x) * 0.5, x ? 0.52 : 0.7);
    for (let i = 0; i < 4; i++)
      put(box(0.2, 1.4, 0.06), lit, (i - 1.5) * 0.45, y + 2.4 + (i % 3 ? 0.4 : 0), -0.68);
    // The wall, its battlements and an open gate.
    for (let i = 0; i < 22; i++) {
      const a = ((i - 10.5) / 22) * 2.9;
      const [x, z] = [Math.sin(a) * 11.5, Math.cos(a) * 5.4 - 0.6];
      if (i === 10 || i === 11) continue;
      put(box(1.75, 3.6, 0.6), stone, x, 0, z, a * 0.5);
      for (const e of [-0.5, 0, 0.5]) put(box(0.3, 0.3, 0.62), stone, x + e, 1.95, z, a * 0.5);
      if (i % 5 === 1) spire(x, z, 3.2, 0.55);
    }
    for (const x of [-1.5, 1.5]) spire(x, 5, 3.7, 0.6);
    put(box(2.6, 0.9, 0.7), stone, 0, 2.5, 4.9);
    put(box(1.7, 2, 0.1), lit, 0, 0.9, 4.5);
  }
  /** A weapon that someone left stuck in the ground, with its years on it. */
  private sword(x: number, z: number, turn: number, k = 1, kind = 0) {
    const y = this.high(x, z);
    const tilt = Math.sin(turn * 5) * 0.3;
    const at = (h: number): Spot => ({
      p: [x - Math.sin(tilt) * h * k, y + Math.cos(tilt) * h * k, z],
      r: [Math.sin(turn * 3) * 0.12, turn, tilt],
      s: k,
    });
    const steel: Paint = { color: '#aeb4bd', metal: 1 };
    const old: Paint = { color: '#7b5a35', metal: 1 };
    const w = [0.04, 0.062, 0.026][kind % 3];
    this.add(
      facet(
        loft(
          [
            [0, w * 0.86, 0.007],
            [0.5, w, 0.011],
            [0.92, w * 1.12, 0.013],
          ],
          4,
          1,
        ),
      ),
      steel,
      at(0),
    );
    this.add(box(0.012, 0.6, 0.026), { color: '#6f747d', metal: 1 }, at(0.55));
    this.add(box(kind % 3 === 2 ? 0.2 : 0.34, 0.045, 0.05), old, at(0.94));
    for (const s of [-1, 1])
      this.add(new IcosahedronGeometry(0.032, 1), old, {
        ...at(0.945),
        p: [at(0.945).p![0] + Math.cos(turn) * 0.17 * s * k, at(0.945).p![1], z] as V3,
      });
    this.add(tube(0.021, 0.25, 8), { color: '#3f2a20' }, at(1.08));
    for (let i = 0; i < 5; i++)
      this.add(new TorusGeometry(0.022, 0.005, 4, 8).rotateX(1.57), old, at(0.99 + i * 0.045));
    this.add(new IcosahedronGeometry(0.036, 1), old, at(1.225));
    // A strip of cloth that the wind still moves.
    if (kind % 2)
      this.add(
        facet(new PlaneGeometry(0.09, 0.42, 1, 5).translate(0, -0.2, 0)),
        { color: ['#8c3a3a', '#3c5a86', '#7a6a3a'][kind % 3], sway: 0.5, ink: false },
        at(0.92),
      );
  }
  private pillar(x: number, z: number, h: number, w: number, color: string, broken = false) {
    const y = this.high(x, z);
    const p: Paint = { color, tile: STONE };
    this.add(box(w * 2.7, 0.3, w * 2.7), p, { p: [x, y + 0.1, z] });
    this.add(box(w * 2.3, 0.22, w * 2.3), p, { p: [x, y + 0.34, z] });
    this.add(tube(w, h, 12, w * 0.86), p, { p: [x, y + h / 2 + 0.4, z] });
    // Fluting along the shaft.
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 6.283;
      this.add(box(w * 0.18, h * 0.94, w * 0.18), p, {
        p: [x + Math.sin(a) * w * 0.94, y + h / 2 + 0.4, z + Math.cos(a) * w * 0.94],
        r: [0, a, 0],
      });
    }
    if (broken) {
      this.add(new IcosahedronGeometry(w * 0.86, 1), p, {
        ...{ p: [x, y + h + 0.36, z] as V3, r: [0.4, x, 0.2] as V3, s: [1, 0.55, 1] as V3 },
      });
      this.add(tube(w * 0.86, h * 0.4, 12), p, {
        ...{ p: [x + w * 2.4, y + w * 0.6, z + w] as V3, r: [1.5, x, 0.3] as V3 },
      });
      return;
    }
    this.add(tube(w * 0.9, 0.3, 12, w * 1.35), p, { p: [x, y + h + 0.52, z] });
    this.add(box(w * 2.9, 0.26, w * 2.9), p, { p: [x, y + h + 0.78, z] });
  }

  /* ---------- cast ---------- */
  private stand(a: Actor, x: number, z: number, face: number, scale = 1, y = this.high(x, z)) {
    a.root.position.set(x, y, z);
    a.root.rotation.set(0, face, 0);
    a.root.scale.setScalar(a.size * scale);
    a.walking = 0;
    a.gait = null;
    a.free();
    a.snap();
    a.root.visible = true;
    const { skin } = a.rig;
    const { u } = skin;
    u.uGhost.value = 0;
    if (u.uTinge) u.uTinge.value = 0;
    skin.outdoors(this.haze);
    u.uShade.value = Math.max(2.3, a.height * scale * 1.35);
    u.uKey.value.copy(this.key);
    casts(a.root, skin.ink);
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
  private beast(id: MonsterId, x: number, z: number, face: number, tall: number) {
    const a = buildMonster(id, true);
    return this.stand(a, x, z, face, tall / a.height);
  }
  /** Nothing but its shape and its eyes. */
  private ghost(a: Actor, color: string, k = 1) {
    a.rig.skin.u.uGhost.value = k;
    a.rig.skin.u.uHue.value.set(color);
    return a;
  }
  private folk(n: number): Actor[] {
    const base = FOLK.map(({ cls, ...look }, i) => {
      const key = 'gente' + i;
      const old = this.kept.get(key);
      if (old) return old;
      const a = buildHunter({ ...this.hero, cls, look }, {});
      this.kept.set(key, a);
      return a;
    });
    base.forEach((a) => a.rig.skin.outdoors(this.haze));
    return Array.from({ length: n }, (_, i) => (i < 3 ? base[i] : base[i % 3].double()));
  }

  /* ---------- places ---------- */
  private street(): (t: number, at: Vector3, k: number) => void {
    this.light({
      ...{ sun: [-0.45, 0.7, -0.5], tone: '#7f8db4', haze: '#1b2340', top: '#070b1c' },
      ...{ puff: '#39466b', air: 0.017, night: 1, heavy: 0.35, moon: [-0.42, 0.42, -1] },
    });
    const road = pavedOf({ value: asphalt(5) }, this.haze, AIR, TONE);
    road.uniforms['wet'].value = 1;
    const paving = pavedOf({ value: slabs(80) }, this.haze, AIR, TONE);
    paving.uniforms['wet'].value = 0.5;
    const flat = (w: number, l: number, x: number, y: number, z: number, m: ShaderMaterial) => {
      const g = new PlaneGeometry(w, l, 1, 1);
      const [p, uv] = [g.attributes['position'], g.attributes['uv']];
      for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 4, p.getY(i) / 4);
      g.setAttribute('color', p.clone());
      const c = g.attributes['color'];
      const v = m === road ? 0.14 : 0.36;
      for (let i = 0; i < c.count; i++) c.setXYZ(i, v, v, v * 1.06);
      const o = this.put(new Mesh(g, m), x, y, z);
      o.rotation.x = -Math.PI / 2;
    };
    flat(7, 90, 0, 0, -20, road);
    for (const s of [-1, 1]) flat(2.6, 90, s * 4.6, 0.15, -20, paving);
    const r = dice(21);
    const P = (color: string, tile?: Paint['tile'], metal = 0): Paint => ({ color, tile, metal });
    const [iron, dark, trim] = [P('#3a3d45', undefined, 1), P('#2a2d36'), P('#a9a397', STONE)];
    for (let i = 0; i < 28; i++) {
      const z = 14 - i * 2.6;
      this.add(box(0.14, 0.02, 1.4), P('#b9b7ae'), { p: [0, 0.006, z] });
      for (const s of [-1, 1])
        this.add(box(0.26, 0.17, 2.58), trim, { p: [s * 3.4, 0.08, z], r: [0, 0, 0] });
    }
    // Houses of four floors, each with its own wall, its balconies and its shop.
    const walls = ['#a8785c', '#b9a68a', '#8f9a94', '#a2645a', '#b5b0a4', '#7f8794'];
    for (const s of [-1, 1])
      for (let i = 0; i < 9; i++) {
        const z = 10 - i * 5.6;
        const floors = 3 + Math.floor(r() * 3);
        const h = 3.4 + floors * 2.7;
        const wall = P(walls[Math.floor(r() * 6)], r() < 0.4 ? STONE : PLASTER);
        const X = (out: number) => s * (6 - out);
        const face: V3 = [0, (-s * Math.PI) / 2, 0];
        this.add(box(3, h, 5.5), wall, { p: [s * 7.5, h / 2, z] });
        this.add(box(0.5, 0.35, 5.6), trim, { p: [X(0.1), h, z] });
        this.add(box(0.34, 0.2, 5.6), trim, { p: [X(0.08), 3.3, z] });
        this.add(tube(0.05, h, 6), iron, { p: [X(0.08), h / 2, z + 2.68] });
        for (let f = 0; f < floors; f++)
          for (const o of [-1.75, 0, 1.75]) {
            const y = 4.9 + f * 2.7;
            const on = r() < 0.3;
            const warm = ['#ffc777', '#ffdca0', '#b8d4ff', '#ffb060'][Math.floor(r() * 4)];
            this.add(
              box(0.06, 1.5, 0.9),
              on ? { color: warm, glow: 0.8, ink: false } : P('#27304a', undefined, 1),
              { p: [X(0.02), y, z + o] },
            );
            for (const e of [-0.5, 0.5])
              this.add(box(0.14, 1.66, 0.1), trim, { p: [X(0.06), y, z + o + e] });
            this.add(box(0.14, 0.1, 1.1), trim, { p: [X(0.06), y + 0.8, z + o] });
            this.add(box(0.07, 1.5, 0.05), dark, { p: [X(0.06), y, z + o] });
            this.add(box(0.07, 0.05, 0.9), dark, { p: [X(0.06), y + 0.25, z + o] });
            if ((f + i) % 2 && !o) {
              // A balcony, with its bars and a plant.
              this.add(box(0.8, 0.12, 1.9), trim, { p: [X(0.4), y - 0.85, z] });
              this.add(box(0.05, 0.05, 1.9), iron, { p: [X(0.78), y + 0.1, z] });
              for (let b = 0; b < 10; b++)
                this.add(box(0.025, 0.9, 0.025), iron, {
                  p: [X(0.78), y - 0.35, z - 0.9 + b * 0.2],
                });
              this.add(new IcosahedronGeometry(0.2, 1), P('#3f5a3c'), {
                p: [X(0.6), y - 0.55, z + 0.6],
              });
            } else {
              this.add(box(0.24, 0.09, 1.16), trim, { p: [X(0.12), y - 0.84, z + o] });
              if (r() < 0.16)
                this.add(box(0.4, 0.5, 0.8), P('#9a9ca0'), { p: [X(0.2), y - 1.2, z + o] });
            }
          }
        // Down below, a shutter or a shop window with its awning.
        if (r() < 0.45) {
          for (let b = 0; b < 9; b++)
            this.add(box(0.1, 0.27, 3.2), P(b % 2 ? '#5f6570' : '#6b717c', undefined, 1), {
              p: [X(0.03), 0.3 + b * 0.28, z],
            });
        } else {
          this.add(
            box(0.06, 1.9, 2.9),
            { color: '#ffd9a0', glow: 0.5, ink: false },
            {
              p: [X(0.03), 1.55, z - 0.3],
            },
          );
          for (const e of [-1.5, -0.5, 0.5, 1.5])
            this.add(box(0.14, 2.1, 0.09), dark, { p: [X(0.07), 1.55, z - 0.3 + e * 0.98] });
          const cloth = ['#8a3a3a', '#2f5a5a', '#8a6a2f'][i % 3];
          this.add(box(1.1, 0.05, 3.3), P(cloth), {
            p: [X(0.5), 2.72, z - 0.3],
            r: [0, 0, s * 0.35],
          });
        }
        this.add(box(0.3, 0.5, 2.6), P(['#33507a', '#7a3f3a', '#3f6a4a'][(i + 1) % 3]), {
          ...{ p: [X(0.1), 3.0, z - 0.3] as V3, r: [face[0], 0, 0] as V3 },
        });
      }
    // Wires from side to side.
    for (let i = 0; i < 6; i++) {
      const z = 6 - i * 6.5;
      const pts = Array.from(
        { length: 9 },
        (_, k) =>
          new Vector3((k / 8 - 0.5) * 12, 7.6 - Math.sin((k / 8) * Math.PI) * 0.9, z + k / 6),
      );
      const g = new TubeGeometry(new CatmullRomCurve3(pts), 16, 0.018, 4);
      this.add(g, { ...dark, ink: false }, {});
    }
    // Parked cars.
    for (const [x, z, c] of [
      [-2.55, 1.5, '#7a2f35'],
      [2.55, -4.5, '#8b9096'],
      [-2.55, -9.5, '#2f4668'],
      [2.55, -17, '#b8b2a4'],
    ] as [number, number, string][])
      this.car(x, z, c);
    // Bins and boxes.
    for (const [x, z] of [
      [4.9, 3.2],
      [-4.9, -4.6],
    ]) {
      this.add(box(0.9, 1.05, 1.5), P('#2f5a44', undefined, 0.4), { p: [x, 0.68, z] });
      this.add(box(1, 0.12, 1.56), P('#24483a'), { p: [x, 1.24, z], r: [0, 0, 0.05] });
      this.add(box(0.5, 0.4, 0.5), P('#a98a62'), { p: [x, 0.35, z + 1.2], r: [0, 0.4, 0] });
    }
    // Street lamps, with their cone of light in the damp air.
    const posts: [number, number][] = [];
    for (const z of [4.6, -4, -13, -22]) for (const s of [-1, 1]) posts.push([s * 3.75, z]);
    for (const [x, z] of posts) {
      const s = Math.sign(x);
      this.add(tube(0.13, 0.5, 8), iron, { p: [x, 0.4, z] });
      this.add(tube(0.06, 4.6, 8, 0.045), iron, { p: [x, 2.5, z] });
      this.add(box(1, 0.06, 0.06), iron, { p: [x - s * 0.45, 4.8, z] });
      this.add(box(0.5, 0.1, 0.24), iron, { p: [x - s * 0.9, 4.78, z] });
      this.add(
        box(0.4, 0.05, 0.18),
        { color: '#ffd9a0', glow: 1, ink: false },
        {
          p: [x - s * 0.9, 4.71, z],
        },
      );
      this.beam([x - s * 0.9, 4.7, z], [x - s * 1, 0, z], 0.12, 1.9, '#ffcf94', 0.13);
    }
    this.fog(
      '#54639a',
      [
        [0, -24, 26, 9],
        [1, -14, 20, 4],
        [-1, -6, 16, 2.2],
        [0, 2, 14, 1.4],
      ],
      0.32,
    );
    this.air('polvo', '#aebcff', {
      ...{ n: 90, box: [10, 6, 24] as P3, at: [0, 3, -6] as P3, go: [0, 0.12, -0.2] as P3 },
      ...{ size: 0.03, glow: 0.8 },
    });
    return (t, at, k) => {
      const beat = 0.82 + Math.sin(t * 5) * 0.1 + Math.sin(t * 13.7) * 0.08;
      lamp(0, at, '#7f9bff', 20, 2.6 * k * beat);
      lamp(1, new Vector3(2.85, 4.4, 4.6), '#ffc98a', 7.5, 1.3);
      lamp(2, new Vector3(-2.85, 4.4, 4.6), '#ffc98a', 7.5, 1.3);
      lamp(3, new Vector3(-2.85, 4.4, -4), '#ffc98a', 7.5, 1.2);
    };
  }
  private car(x: number, z: number, color: string) {
    const body: Paint = { color, metal: 0.8 };
    const [glass, black, chrome]: Paint[] = [
      { color: '#1a2230', metal: 1 },
      { color: '#17181c' },
      { color: '#8f959e', metal: 1 },
    ];
    const shell = (list: [number, number, number][], p: Paint, y: number, wide: number, dz = 0) => {
      // Sections along the car: where, how high and how wide.
      const g = loft(
        list.map(([a, h, w]) => [a, w * wide, h] as [number, number, number]),
        14,
        3.4,
      );
      this.add(g.rotateX(Math.PI / 2), p, { p: [x, y, z + dz] });
    };
    shell(
      [
        [-2.05, 0.2, 0.84],
        [-1.9, 0.3, 0.95],
        [-1, 0.35, 1],
        [0.9, 0.35, 1],
        [1.85, 0.27, 0.95],
        [2.08, 0.17, 0.82],
      ],
      body,
      0.62,
      0.86,
    );
    shell(
      [
        [-1.45, 0.04, 0.8],
        [-0.85, 0.3, 0.84],
        [0.25, 0.32, 0.84],
        [1.1, 0.04, 0.8],
      ],
      glass,
      1.02,
      0.84,
    );
    this.add(box(1.24, 0.05, 1.1), body, { p: [x, 1.335, z - 0.3] });
    for (const s of [-1, 1]) {
      for (const d of [-1.3, 1.3]) {
        this.add(tube(0.33, 0.24, 18), black, { p: [x + s * 0.76, 0.33, z + d], r: [0, 0, 1.571] });
        this.add(tube(0.19, 0.26, 10), chrome, {
          p: [x + s * 0.77, 0.33, z + d],
          r: [0, 0, 1.571],
        });
      }
      this.add(
        box(0.3, 0.12, 0.08),
        { color: '#c9d4e4', metal: 1 },
        { p: [x + s * 0.55, 0.68, z + 2.04] },
      );
      this.add(box(0.28, 0.12, 0.08), { color: '#7a1f1f' }, { p: [x + s * 0.55, 0.7, z - 2.04] });
      this.add(box(0.1, 0.1, 0.16), body, { p: [x + s * 0.93, 1.02, z + 0.75] });
    }
  }
  private calle(): View[] {
    const lit = this.street();
    const at = new Vector3(0, 2.5, -13);
    const m = this.rift([0, 2.5, -13], 5.4, {
      ...{ color: '#5b7bff', deep: '#0a0c38', light: '#a9c4ff', seed: 3, wide: 0.17 },
    });
    const me = this.me(0.2, 3.2, Math.PI, false);
    this.middle.set(0, 0, 1);
    this.act = (view) => {
      me.root.rotation.y = Math.PI;
      if (view === 1) me.act(ACTS.back);
      else me.free();
      me.gaze = view === 1 ? null : [-0.05, 0];
    };
    let wait = 1;
    this.tick = (dt, t) => {
      lit(t, at, 1);
      m.scale.set(5.4 * (1 + Math.sin(t * 7.3) * 0.02), 5.4 * (1 + Math.sin(t * 3) * 0.02), 1);
      if ((wait -= dt) > 0) return;
      wait = 1.1 + Math.random();
      const a = Math.random() * 6;
      lightning(
        this.s,
        at.clone(),
        new Vector3(Math.cos(a) * 2.4, 2.5 + Math.sin(a) * 2.2, -12.6),
        '#8fa8ff',
        0.35,
        0.28,
      );
    };
    return [
      [
        cut([-2.6, 6.4, 9], [0.4, 3.4, -10], [-1.6, 5, 8], [0.2, 2.8, -10], { s: 4.6, slow: 5 }),
        cut([0.9, 0.5, 8.4], [0, 1.9, -8], [0.8, 1.0, 7.2], [0, 2.1, -8], { soft: 0.6 }),
      ],
      [
        cut([1.6, 1.62, 1.4], [0.15, 1.6, 3.2], [1.05, 1.66, 1.75], [0.18, 1.64, 3.2], {
          ...{ lens: 30, soft: 0.9 },
        }),
      ],
      [cut([0.7, 1.9, 7.2], [0, 1.9, -8], [2.2, 6.8, 12], [0, 2.6, -8], { slow: 14 })],
    ];
  }
  private grieta(): View[] {
    const lit = this.street();
    const at = new Vector3(0, 2.2, -2.2);
    const m = this.rift([0, 2.25, -2.2], 5, {
      ...{ color: '#5b7bff', deep: '#0b0d3c', light: '#b4ccff', seed: 3, wide: 0.24 },
    });
    // Pieces of the air, like glass, that turn around it.
    const glass = new Skin('#a9c4ff', 0.002);
    const bits = Array.from({ length: 22 }, (_, i) => {
      const o = this.put(
        new Mesh(
          new OctahedronGeometry(0.05 + (i % 4) * 0.03),
          new MeshBasicMaterial({ color: i % 3 ? '#6f8cff' : '#e6eeff', fog: false }),
        ),
      );
      o.scale.set(0.5, 1.6, 0.18);
      return o;
    });
    glass.dispose();
    const me = this.me(0, 1.3, Math.PI, false);
    this.middle.set(0, 0, 0);
    const wind = new Vector3(0, 2, -2);
    let [wait, arc, go] = [0, 0.4, false];
    this.act = (view) => {
      go = view === 1;
      me.root.position.set(0, 0, 1.3);
      me.act(go ? ACTS.dazzled : ACTS.reach);
    };
    this.tick = (dt, t) => {
      lit(t, at, 1.15);
      m.scale.setScalar(
        5 * (1 + Math.sin(t * 5) * 0.02 + (go ? Math.min(0.35, this.t * 0.04) : 0)),
      );
      bits.forEach((b, i) => {
        const a = t * (0.35 + (i % 5) * 0.08) + i * 1.7;
        const d = 1.1 + (i % 6) * 0.24;
        b.position.set(
          Math.cos(a) * d,
          2.2 + Math.sin(a * 0.8 + i) * 1.7,
          -2.1 + Math.sin(a) * 0.6,
        );
        b.rotation.set(t + i, t * 1.3 + i, i);
      });
      if (go && this.t > 2.6 && me.root.position.z > -1.5) {
        if (me.gaze === null) me.free();
        me.gaze = [-0.08, 0];
        this.going.set(me, 0.75);
      } else {
        this.going.set(me, 0);
        if (!go) me.gaze = null;
      }
      if ((arc -= dt) < 0) {
        arc = 0.35 + Math.random() * 0.8;
        const a = Math.random() * 6;
        const to = new Vector3(Math.cos(a) * 2, 2.2 + Math.sin(a) * 2, -1.9 + Math.random());
        lightning(this.s, at.clone(), to, '#8fa8ff', 0.3, 0.3);
      }
      if ((wait -= dt) > 0) return;
      wait = 0.6;
      this.s.gather(wind, '#9fb6ff', 18, 1.9);
      swirl(this.s, new Vector3(0, 0.3, -2.1), '#5b7bff', 1.2, { n: 2, life: 1.2, tall: 3 });
    };
    return [
      [
        cut([1.7, 1.2, 4.9], [0, 1.9, -2.2], [1.1, 1.5, 4.0], [0, 1.9, -2.2], {
          ...{ s: 4.4, slow: 6 },
        }),
        cut([-1.35, 1.75, -0.6], [0.05, 1.6, 1.3], [-1.1, 1.72, -0.2], [0, 1.62, 1.3], {
          ...{ lens: 30, soft: 0.9 },
        }),
      ],
      [
        cut([-1.5, 1.6, -0.5], [0, 1.6, 1.3], [-1.35, 1.64, -0.3], [0, 1.62, 1.3], {
          ...{ s: 2.5, slow: 3, lens: 30, soft: 0.9 },
        }),
        cut([-1.7, 0.7, 3.9], [0, 1.9, -1.8], [-0.6, 1.2, 2.6], [0, 2.0, -2.2], {
          ...{ slow: 6, roll: 0.05, lens: 44 },
        }),
      ],
    ];
  }

  private meadow(o: { dusk?: boolean; bare?: (x: number, z: number) => number } = {}) {
    if (o.dusk)
      this.light({
        ...{ sun: [0.75, 0.24, -0.6], tone: '#e8a482', haze: '#d99a83', top: '#34416f' },
        ...{ puff: '#f0b49a', air: 0.0085, dusk: 1, heavy: 0.25, rays: 1.1 },
      });
    else
      this.light({
        ...{ sun: [-0.5, 0.46, -0.72], tone: '#fff0dc', haze: '#c5d4e2', top: '#2f69b8' },
        ...{ puff: '#ffffff', air: 0.0068, rays: 0.9, dusk: 0.12 },
      });
    this.land({
      ...{ base: '#7f9a4c', other: '#5f7f40', dirt: '#a08a66', kind: [1, 0], peaks: 34, snow: 21 },
      ...{ grass: { n: 21000, reach: 19, land: 0 }, bare: o.bare },
      high: (x, z) => -1.5 * step(5, 26, -z) * step(24, 8, Math.abs(x)),
    });
    const lane = (x: number, z: number) => z < 6 && Math.abs(x) < 6 + Math.max(0, -z) * 0.24;
    this.grow([
      ['0:arbol:0', -8.5, -7, 1.25],
      ['0:alto:0', 8.4, -6, 1.2],
      ['0:alto:1', -11, -15, 1.2],
      ['0:arbol:1', 11.5, -13, 1.3],
      ['0:arbol:2', -7.4, 4.2, 1.1],
      ['0:roca:1', 4.4, -3.6, 0.7],
      ['0:roca:0', -4.8, -5.2, 0.9],
      ['0:mata:1', 5.6, -1.6, 1],
      ['0:mata:0', -5.4, 0.4, 1.1],
      ...this.woods(['0:arbol:0', '0:arbol:1', '0:alto:2', '0:arbol:2'], 90, 17, 72, 5, lane),
    ]);
    this.city([0, this.high(0, -62) - 0.5, -62], 1.75, {
      ...{ wall: '#e6dcc8', roof: '#4a6a9c', lit: '#ffdc9a' },
    });
    this.fog(
      o.dusk ? '#e8b49a' : '#dfe8ee',
      [
        [0, -48, 90, 9],
        [-14, -30, 44, 4],
        [16, -24, 40, 3.4],
      ],
      0.42,
    );
    this.air('petalo', '#eeb2c6', {
      ...{ n: 70, box: [16, 6, 16] as P3, at: [0, 2.8, 0] as P3, go: [0.7, -0.24, 0.3] as P3 },
      ...{ size: 0.055, sway: 0.4 },
    });
    this.air('polvo', '#fff0c8', {
      ...{ n: 70, box: [12, 4, 12] as P3, at: [0, 1.8, 0] as P3, go: [0.1, 0.05, 0.05] as P3 },
      ...{ size: 0.025, glow: 0.7 },
    });
  }
  private prado(): View[] {
    this.meadow();
    this.seam([-10, 47, -96], 74, 1.15, {
      ...{ color: '#8f8adf', deep: '#1b1846', thread: '#f0e2c4', n: 15, seed: 9, wide: 0.045 },
    });
    const list: [number, number, number, number][] = [
      [-1.5, 0.3, 1, 1],
      [1.4, -0.5, 2, 1.1],
      [-0.8, -1.8, 3.1, 0.9],
      [2.3, 0.8, 4.2, 1],
      [-2.6, -1.1, 5.3, 1.15],
      [0.9, -2.9, 0.4, 1],
      [3.1, -2.2, 2.7, 1.05],
      [-3.4, 1.2, 1.7, 0.95],
      [-1.9, -4.2, 2.2, 1.1],
      [2.1, -5.1, 3.7, 1],
      [4.4, 0.2, 0.9, 1],
      [-4.6, -2.8, 4.9, 1.1],
    ];
    list.forEach(([x, z, r, k], i) => this.sword(x, z, r, k, i));
    const me = this.me(0, 0, 0.3);
    this.act = (view) => {
      me.root.rotation.y = view === 1 ? Math.PI - 0.1 : 0.3;
      me.gaze = null;
      if (!view) {
        me.act(ACTS.wake);
        // It was already down there when the scene opens.
        for (let i = 0; i < 12; i++) me.update(0.04);
      }
      if (view === 1) me.act(ACTS.above);
      if (view === 2) me.act(ACTS.palm);
    };
    return [
      [
        cut([2.7, 0.5, 1.5], [0.1, 0.95, 0.1], [2.4, 0.8, 1.9], [0.05, 1.3, 0.05], {
          ...{ s: 4.2, slow: 5, soft: 0.8, lens: 34 },
        }),
        cut([3.4, 0.75, 5.0], [0, 1.0, 0], [2.4, 1.35, 4.4], [-0.1, 1.35, 0], { slow: 9 }),
      ],
      [cut([1.1, 1.5, 3.6], [-0.4, 3.2, -14], [1.6, 2.4, 5.8], [-0.6, 5.6, -14], { slow: 12 })],
      [
        cut([-1.35, 1.35, 2.4], [0.1, 1.56, 0], [-0.8, 1.5, 1.95], [0.08, 1.66, 0], {
          ...{ lens: 32, soft: 0.8 },
        }),
      ],
    ];
  }
  private nieve(): View[] {
    this.light({
      ...{ sun: [0.55, 0.3, -0.75], tone: '#a9b8dc', haze: '#8fa6cc', top: '#26396c' },
      ...{ puff: '#c9d4ea', air: 0.013, dusk: 0.35, night: 0.25, heavy: 0.3, rays: 0.5 },
    });
    this.land({
      ...{ base: '#dfe7f0', other: '#c3d0e2', dirt: '#b4bfd0', kind: [0, 1], peaks: 46, from: 34 },
      ...{ snow: -50, grass: { n: 4200, reach: 17, land: 1, full: 0.3 } },
      bare: (x) => step(1.5, 0.5, Math.abs(x - 0.5)) * 0.6,
      high: (x, z) => -0.14 * step(1.4, 0.3, Math.abs(x - 0.5)) + 2.4 * step(-14, -40, z),
    });
    const lane = (x: number, z: number) => Math.abs(x - 0.5) < 3.4 + Math.max(0, -z) * 0.13;
    this.grow([
      ['1:arbol:0', -4.6, -5, 1.1],
      ['1:alto:0', 6.2, -7, 1.1],
      ['1:arbol:1', -5.4, 2.2, 0.9],
      ['1:roca:0', 3.7, -2.4, 0.9],
      ['1:roca:2', -3.4, -1.7, 0.8],
      ['1:mata:0', 3.2, 1.8, 1],
      ...this.woods(['1:arbol:0', '1:arbol:2', '1:alto:0', '1:alto:2'], 130, 9, 70, 8, lane),
    ]);
    this.city([4, this.high(4, -50) - 0.4, -50], 1.25, {
      ...{ wall: '#a9b2c4', roof: '#d9e3f0', lit: '#ffc26a', seed: 4 },
    });
    this.fog(
      '#c9d6ea',
      [
        [0, -36, 70, 8],
        [-6, -20, 40, 4.5],
        [5, -11, 30, 2.6],
        [0, -3, 24, 1.4],
      ],
      0.5,
    );
    this.air('nieve', '#ffffff', {
      ...{ n: 420, box: [18, 9, 18] as P3, at: [0, 4, 0] as P3, go: [0.8, -1.1, 0.25] as P3 },
      ...{ size: 0.045, sway: 0.35 },
    });
    const face = Math.PI * 0.985;
    const me = this.me(0.2, 3, face);
    const pup = this.beast('lobo', 1.35, 1.9, face, 1.05);
    this.ghost(pup, '#cfe6ff', 0.25);
    this.act = (view) => {
      me.root.position.set(0.2, 0, view ? 0.6 : 3);
      pup.root.position.set(1.35, 0, view ? -0.5 : 1.9);
      this.going.set(me, 0.85);
      this.going.set(pup, 0.85);
      me.gaze = view ? [-0.12, 0] : null;
    };
    let wait = 1.4;
    this.tick = (dt) => {
      const p = me.root.position;
      lamp(0, new Vector3(p.x + 1.1, 0.9, p.z - 1), '#a9d4ff', 3.4, 0.8);
      if (this.t > 3.2 && !me.gaze) me.gaze = [0.28, -0.5];
      if (this.t > 6) me.gaze = [0, 0];
      if ((wait -= dt) > 0) return;
      wait = 2.4;
      // Breath in the cold.
      const way = new Vector3(Math.sin(face), 0.12, Math.cos(face));
      const mouth = new Vector3(p.x, p.y + 1.62, p.z).addScaledVector(way, 0.2);
      this.s.puff(mouth, '#dfe9f6', 0.12, 1.5, 0, way.multiplyScalar(0.4));
    };
    return [
      [
        cut([-0.9, 0.35, -2.4], [0.7, 0.8, 1.6], [-1.5, 0.7, -3.4], [0.6, 1.0, 0.4], {
          ...{ s: 4.6, slow: 5.5, soft: 0.8 },
        }),
        cut([-1.7, 1.7, 4.3], [0.8, 1.0, -2.6], [-0.7, 1.5, 2.6], [0.8, 1.2, -4]),
      ],
      [cut([1.3, 1.7, 5.6], [1.2, 2.3, -10], [0.9, 2.3, 4.4], [2.2, 3.2, -14], { slow: 13 })],
    ];
  }
  private canon(): View[] {
    this.light({
      ...{ sun: [0.42, 0.27, -0.86], tone: '#c98a68', haze: '#c47a50', top: '#3d3558' },
      ...{ puff: '#f0a878', air: 0.012, dusk: 1, heavy: 0.2, rays: 1.1 },
    });
    this.land({
      ...{ base: '#b9764c', other: '#9c5a3a', dirt: '#8a5238', kind: [0, 0.75] },
      // Two walls with ledges, and an open mouth at the end.
      high: (x, z) => {
        const side = Math.abs(x + Math.sin(z * 0.09) * 2) - 7.5 - bumps(x, z, 7) * 4;
        const w = Math.max(0, side);
        const ledge = Math.floor(w * 0.42 + bumps(z, x, 5)) * 2.6 + step(0, 3, w) * 3.4;
        return Math.min(26, ledge) + Math.max(0, z - 11) * 0.8;
      },
    });
    this.grow([
      ['2:arbol:0', -6, 1.6, 0.8],
      ['2:roca:0', 5.6, -1.6, 1],
      ['2:roca:1', -5.2, -5.6, 1.3],
      ['2:mata:0', 3.6, 1.4, 1],
      ['2:mata:1', -3.9, 0.4, 1],
      ['2:mata:0', 5, 2.6, 1.1],
      ['2:alto:0', 3.5, -34, 1.6],
      ['2:alto:2', -5, -46, 1.8],
      ['2:arbol:1', -12, -28, 1],
    ]);
    const [hide, wood, bone]: Paint[] = [
      { color: '#d8bd94' },
      { color: '#6b4128', tile: WOOD },
      { color: '#e6dcc4' },
    ];
    const rope: Paint = { color: '#b09468' };
    const drums: P3[] = [
      [-2.1, 0, -1.15],
      [0, 0, -1.65],
      [2.1, 0, -1.15],
    ];
    drums.forEach(([x, , z], n) => {
      this.add(
        loft(
          [
            [0, 0.42, 0.42],
            [0.35, 0.56, 0.56],
            [0.8, 0.58, 0.58],
          ],
          16,
          2,
        ),
        wood,
        { p: [x, 0.02, z] },
      );
      this.add(tube(0.6, 0.07, 18), hide, { p: [x, 0.85, z] });
      for (const [y, r] of [
        [0.78, 0.605],
        [0.16, 0.49],
      ])
        this.add(new TorusGeometry(r, 0.03, 6, 20).rotateX(1.571), rope, { p: [x, y, z] });
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * 6.283;
        this.add(box(0.022, 0.62, 0.022), rope, {
          p: [x + Math.sin(a) * 0.575, 0.47, z + Math.cos(a) * 0.575],
          r: [0.12 * Math.cos(a), 0, (i % 2 ? 0.2 : -0.2) - 0.12 * Math.sin(a)],
        });
      }
      for (let i = 0; i < 5; i++)
        this.add(spike(0.22, 0.045), bone, {
          p: [x + Math.sin(i * 1.257 + n) * 0.6, 0.66, z + Math.cos(i * 1.257 + n) * 0.6],
          r: [Math.cos(i * 1.257 + n) * 1.1, 0, -Math.sin(i * 1.257 + n) * 1.1],
        });
    });
    // Totems with skulls and rags.
    for (const [x, z] of [
      [-4.3, -3.6],
      [4.3, -3.6],
    ]) {
      this.add(tube(0.13, 4.2, 7, 0.09), wood, { p: [x, 2, z], r: [0.04, 0, x * 0.01] });
      this.add(tube(0.07, 1.8, 6), wood, { p: [x, 3.3, z], r: [0, 0, 1.571] });
      this.add(new IcosahedronGeometry(0.27, 1), bone, { p: [x, 4.05, z + 0.1], s: [0.85, 1, 1] });
      this.add(box(0.24, 0.16, 0.2), bone, { p: [x, 3.8, z + 0.24] });
      for (const s of [-1, 1]) {
        this.add(spike(0.75, 0.08), bone, { p: [x + s * 0.2, 4.1, z], r: [0, 0, -s * 1.1] });
        this.add(
          new IcosahedronGeometry(0.06, 0),
          { color: '#1c1210' },
          {
            p: [x + s * 0.1, 4.07, z + 0.34],
          },
        );
        this.add(
          facet(new PlaneGeometry(0.5, 1.5, 2, 7).translate(0, -0.75, 0)),
          { color: '#7e2f26', sway: 0.35, ink: false },
          { p: [x + s * 0.6, 3.28, z] },
        );
      }
    }
    // Braziers.
    const fires: P3[] = [
      [-3.5, 0, -0.4],
      [3.5, 0, -0.4],
      [0, 0, -5],
    ];
    for (const [x, , z] of fires) {
      for (let i = 0; i < 3; i++)
        this.add(
          tube(0.045, 1.15, 6),
          { color: '#3a3032', metal: 1 },
          {
            p: [x + Math.sin(i * 2.094) * 0.22, 0.52, z + Math.cos(i * 2.094) * 0.22],
            r: [-Math.cos(i * 2.094) * 0.3, 0, Math.sin(i * 2.094) * 0.3],
          },
        );
      this.add(tube(0.26, 0.26, 12, 0.46), { color: '#3a3032', metal: 1 }, { p: [x, 1.05, z] });
      this.add(
        new IcosahedronGeometry(0.36, 1),
        { color: '#ff7a2a', glow: 0.8 },
        {
          ...{ p: [x, 1.1, z] as V3, s: [1, 0.35, 1] as V3 },
        },
      );
      this.fire([x, 1.08, z], 0.85);
    }
    const orcs = [
      [-2.1, -2.2, 0.2],
      [0, -2.8, 0],
      [2.1, -2.2, -0.2],
    ].map(([x, z, f]) => this.beast('orco', x, z, f, 2.35));
    this.fog(
      '#d99a6e',
      [
        [0, -32, 40, 9],
        [2, -14, 26, 4],
        [0, 0.6, 18, 0.9],
      ],
      0.34,
    );
    this.air('polvo', '#ffcf9a', {
      ...{ n: 90, box: [12, 5, 12] as P3, go: [0.25, 0.08, 0.05] as P3, size: 0.028, glow: 0.7 },
    });
    this.middle.set(0, 0, -2);
    let [beat, n] = [0.3, 0];
    const jolt = [0, 0, 0];
    this.tick = (dt, t) => {
      fires.forEach(([x, , z], i) => {
        const k = 1 + Math.sin(t * 9 + i * 2) * 0.12 + Math.sin(t * 23 + i) * 0.08;
        lamp(i, new Vector3(x, 1.9, z), '#ff8a3c', 7, 1.7 * k + jolt[i] * 0.5);
        jolt[i] = Math.max(0, jolt[i] - dt * 3);
      });
      orcs.forEach((o, i) => (o.gaze = [0.18 + Math.sin(t * 2.4 + i) * 0.06, 0]));
      if ((beat -= dt) > 0) return;
      // Two slow ones and a quick one, as in a lullaby.
      beat = n % 3 === 2 ? 0.95 : 0.6;
      const i = [0, 2, 1][n++ % 3];
      orcs[i].play('strike');
      const at = new Vector3(drums[i][0], 0.95, drums[i][2]);
      setTimeout(() => {
        if (this.place !== 'canon') return;
        jolt[i] = 1;
        this.s.loop(at, at.clone().setY(9), '#ffb45a', 0.8, 0.5);
        this.s.burst(at, '#ffb45a', 9, 0.5);
        this.s.dust(at, '#c98a5c', 0.35, 5);
      }, 170);
    };
    return [
      [
        cut([-5.2, 3.6, 7.4], [0, 1.6, -3], [-3, 2.2, 6], [0, 1.5, -2.6], { s: 5, slow: 6 }),
        cut([-2.7, 0.55, 1.0], [-1.0, 1.3, -2.2], [-1.6, 0.7, 1.1], [-0.4, 1.4, -2.3], {
          ...{ soft: 0.7 },
        }),
      ],
      [
        cut([0.5, 1.05, 0.1], [0, 1.5, -2.8], [0.25, 1.35, -0.4], [0, 1.85, -2.8], {
          ...{ s: 5.5, slow: 6, soft: 0.8 },
        }),
        cut([3.4, 0.6, 3.4], [-0.4, 2.2, -5], [2.4, 1.3, 4.4], [-0.6, 3, -8]),
      ],
    ];
  }
  /** Paper lantern with its ribs, hanging from a point. */
  private lantern(size: number) {
    const g = new Group();
    const paper = new MeshBasicMaterial({ color: '#ffb84e' });
    paper.color.multiplyScalar(1.5);
    const wood = new MeshBasicMaterial({ color: '#2a1a12' });
    const shape = loft(
      [
        [-0.8, 0.5, 0.5],
        [-0.45, 0.92, 0.92],
        [0.1, 1, 1],
        [0.55, 0.86, 0.86],
        [0.85, 0.5, 0.5],
      ],
      14,
      2,
    );
    g.add(new Mesh(shape, paper));
    for (const [y, r] of [
      [-0.55, 0.86],
      [-0.2, 0.99],
      [0.15, 1.01],
      [0.5, 0.9],
    ]) {
      const rib = new Mesh(new TorusGeometry(r, 0.022, 4, 18).rotateX(1.571), wood);
      rib.position.y = y;
      g.add(rib);
    }
    for (const y of [-0.86, 0.92]) {
      const cap = new Mesh(new CylinderGeometry(0.54, 0.54, 0.14, 14), wood);
      cap.position.y = y;
      g.add(cap);
    }
    const tail = new Mesh(new CylinderGeometry(0.05, 0.1, 0.7, 5), wood);
    tail.position.y = -1.28;
    g.add(tail);
    g.scale.setScalar(size);
    g.userData['paper'] = paper;
    return g;
  }
  private faroles(): View[] {
    this.light({
      ...{ sun: [-0.5, 0.55, -0.8], tone: '#6f9c94', haze: '#1f4a48', top: '#081c26' },
      ...{ puff: '#4a7a74', air: 0.024, night: 0.85, heavy: 0.2, moon: [-0.5, 0.36, -1] },
    });
    this.land({
      ...{ base: '#4c6a48', other: '#33533f', dirt: '#4a4636', kind: [0.9, 0] },
      ...{ rough: 0.5, grass: { n: 11000, reach: 17, land: 3 } },
      // Islands of mud in shallow water.
      high: (x, z) => {
        const bank = step(3.2, 6.5, Math.abs(x) + Math.sin(z * 0.5) * 0.8);
        return -0.5 + bank * 0.66 + (bumps(x, z, 5) - 0.5) * 0.7;
      },
      bare: (x) => step(4.4, 3.2, Math.abs(x)),
    });
    this.water('#24584f', -0.12);
    const plank: Paint = { color: '#7a5c42', tile: WOOD };
    const post: Paint = { color: '#4a382c', tile: WOOD };
    const deck = 0.2;
    for (let i = 0; i < 30; i++) {
      const z = 5.6 - i * 0.33;
      this.add(box(1.7 + Math.sin(i * 7) * 0.1, 0.07, 0.29), plank, {
        p: [Math.sin(i * 3) * 0.04, deck - 0.03 + Math.sin(i * 5) * 0.012, z],
        r: [0, Math.sin(i * 9) * 0.035, 0],
      });
      if (i % 5 === 0)
        for (const s of [-1, 1]) {
          this.add(tube(0.08, 1.7, 7), post, {
            p: [s * 0.86, 0.05, z],
            r: [0.03 * s, 0, 0.04 * s],
          });
          this.add(
            new TorusGeometry(0.09, 0.018, 4, 8).rotateX(1.571),
            { color: '#b09a70' },
            {
              p: [s * 0.86, 0.74, z],
            },
          );
        }
    }
    for (const s of [-1, 1]) {
      const pts = Array.from({ length: 13 }, (_, i) => {
        const k = i % 2 ? 0.5 : 0.75;
        return new Vector3(s * 0.88, k, 5.6 - i * 0.82);
      });
      this.add(
        new TubeGeometry(new CatmullRomCurve3(pts), 48, 0.018, 5),
        { color: '#b09a70', ink: false },
        {},
      );
    }
    this.high = ((h) => (x: number, z: number) =>
      Math.abs(x) < 0.95 && z < 5.8 && z > -4.4 ? deck : h(x, z))(this.high);
    this.s.floor = this.high;
    // The great one, on its own post.
    this.add(tube(0.11, 3.9, 8, 0.07), post, { p: [1.15, 1.7, -3.6] });
    this.add(tube(0.05, 1.5, 6), post, { p: [0.5, 3.52, -3.6], r: [0, 0, 1.571] });
    this.add(tube(0.03, 0.85, 5), post, { p: [0.9, 3.2, -3.6], r: [0, 0, -0.75] });
    this.add(box(0.02, 0.4, 0.02), { color: '#2a2420' }, { p: [0, 3.3, -3.6] });
    const lane = (x: number, z: number) => Math.abs(x) < 3.6 && z > -26;
    this.grow([
      ['3:alto:0', -6.4, -6.4, 1.1],
      ['3:alto:1', 7.2, -8.4, 1.2],
      ['3:arbol:0', -7.6, 1.8, 0.8],
      ['3:arbol:1', 6.4, -1.4, 0.7],
      ['3:mata:0', -4.4, -2.6, 1],
      ['3:mata:2', 4.6, -4.6, 1],
      ['3:mata:1', 5, 1.6, 1],
      ['3:roca:0', -4.6, 2.8, 0.9],
      ...this.woods(['3:alto:0', '3:arbol:2', '3:alto:2', '3:arbol:0'], 60, 12, 52, 17, lane),
    ]);
    // Reeds by the bank.
    const r = dice(17);
    for (let i = 0; i < 80; i++) {
      const [x, z] = [(r() < 0.5 ? -1 : 1) * r(2.4, 4.6), r(-13, 4)];
      const h = r(0.7, 1.5);
      const lean = r(-0.14, 0.14);
      this.add(
        tube(0.016, h, 4, 0.006),
        { color: '#6f8a4a', ink: false, sway: 0.1 },
        {
          p: [x, h / 2 - 0.3, z],
          r: [lean, 0, lean],
        },
      );
      if (i % 3 === 0)
        this.add(
          tube(0.034, 0.2, 6),
          { color: '#6a4228', ink: false },
          {
            p: [x - lean * h * 0.5, h - 0.36, z + lean * h * 0.5],
            r: [lean, 0, lean],
          },
        );
    }
    const lights = Array.from({ length: 24 }, (_, i) => {
      const s = i % 2 ? 1 : -1;
      const l = this.lantern(r(0.1, 0.17));
      const at = new Vector3(s * r(1.5, 9), r(0.5, 3.2), r(-16, 1.5));
      this.put(l, at.x, at.y, at.z);
      return { l, at, k: r(0, 9) };
    });
    const big = this.put(this.lantern(0.38), 0, 2.75, -3.6);
    const paper = big.userData['paper'] as MeshBasicMaterial;
    const full = paper.color.clone();
    this.air('luz', '#d9ff9a', {
      ...{ n: 90, box: [16, 3, 18] as P3, at: [0, 1.4, -4] as P3, go: [0.05, 0.03, 0] as P3 },
      ...{ size: 0.045, sway: 0.8, glow: 1.6 },
    });
    this.fog(
      '#6fa89a',
      [
        [0, -22, 50, 7],
        [3, -12, 30, 3.4],
        [-3, -6, 24, 1.8],
        [0, 0, 18, 0.9],
      ],
      0.42,
    );
    const me = this.me(0.12, 1.2, Math.PI);
    let [out, smoke] = [false, 0];
    this.act = (view) => {
      out = view === 1;
      me.root.position.set(0.12, deck, out ? -2.2 : 1.2);
      me.free();
      this.going.set(me, out ? 0 : 0.55);
      me.gaze = [-0.25, 0];
    };
    this.tick = (dt, t) => {
      if (!out && this.t > 5.6) this.going.set(me, 0);
      for (const { l, at, k } of lights) {
        l.position.set(
          at.x + Math.sin(t * 0.6 + k) * 0.1,
          at.y + Math.sin(t * 0.9 + k * 2) * 0.09,
          at.z,
        );
        l.rotation.set(Math.sin(t * 0.8 + k) * 0.08, t * 0.1 + k, Math.cos(t * 0.7 + k) * 0.08);
      }
      big.rotation.set(Math.sin(t * 0.9) * 0.05, Math.sin(t * 0.3) * 0.4, Math.sin(t * 0.7) * 0.06);
      // It wavers, and dies little by little.
      const k = out ? Math.max(0.03, 1 - step(3, 8, this.t)) : 1;
      const live = k * (1 + Math.sin(t * 9) * 0.05 + Math.sin(t * 21) * 0.04 * (out ? 2.5 : 1));
      paper.color.copy(full).multiplyScalar(0.12 + 0.88 * live);
      lamp(0, big.position, '#ffb04c', 9, 2 * live);
      lights.slice(0, LAMPS - 1).forEach((x, i) => lamp(i + 1, x.l.position, '#ffb04c', 5, 1.4));
      if (!out || this.t < 7 || (smoke -= dt) > 0) return;
      smoke = 0.35;
      const up = new Vector3(0, 3.1, -3.6);
      this.s.puff(up, '#8aa39c', 0.16, 1.6, 0, new Vector3(0.05, 0.5, 0));
    };
    return [
      [
        cut([-3.3, 0.35, 4.4], [0.4, 1.7, -4], [-2.2, 0.7, 4.0], [0.2, 1.8, -4], {
          ...{ s: 5, slow: 6, soft: 0.6 },
        }),
        cut([0.7, 2.1, 4.6], [0, 1.9, -5], [0.4, 1.9, 2.6], [0, 2.2, -5]),
      ],
      [
        cut([-0.75, 1.85, -1.0], [0.05, 2.35, -3.6], [-0.4, 2.1, -1.9], [0, 2.55, -3.6], {
          ...{ soft: 0.8 },
        }),
      ],
    ];
  }
  private dragon(): View[] {
    this.light({
      ...{ sun: [0.1, 0.5, -0.9], tone: '#c98068', haze: '#74301f', top: '#170a10' },
      ...{ puff: '#8a3a28', air: 0.012, dusk: 0.8, heavy: 0.55, rays: 0.6 },
      disc: { at: [0.1, 0.42, -1], color: '#ffa04a', size: 0.15, dark: true },
    });
    this.land({
      ...{
        base: '#4c4044',
        other: '#38302f',
        dirt: '#5c4a42',
        kind: [0, 0.1],
        peaks: 40,
        from: 26,
      },
      // Rivers of fire between plates of rock.
      high: (x, z) => {
        const v = Math.abs(bumps(x, z, 8) - 0.5) * 2;
        const r = Math.hypot(x, z + 3);
        return -0.95 * step(0.24, 0.06, v) * step(2.4, 5.5, r) - 0.25 * step(6, 9, r);
      },
    });
    this.water('#ff5a14', -0.62, { fire: true, span: 120 });
    this.grow([
      ['4:arbol:0', -5.4, -3.2, 1],
      ['4:arbol:1', 6.4, -4.4, 1.2],
      ['4:roca:0', 3.7, 0.8, 1],
      ['4:roca:1', -4.3, 1.4, 0.9],
      ['4:alto:0', 9, -13, 1.6],
      ['4:alto:0', -10, -14, 1.8],
      ...this.woods(
        ['4:arbol:0', '4:arbol:2', '4:roca:0', '4:alto:0'],
        44,
        11,
        46,
        19,
        (x, z) => Math.abs(x) < 7 && z < 0,
      ),
    ]);
    // Bones of others, and a door that he keeps.
    const bone: Paint = { color: '#cbbfa8' };
    for (let i = 0; i < 6; i++) {
      const g = new TorusGeometry(1.05 - i * 0.09, 0.055, 6, 14, 2.7).rotateZ(0.2);
      this.add(g, bone, { p: [4.2 - i * 0.12, -0.1, -2 - i * 0.55], r: [0.1, 0.25, 0] });
    }
    this.add(tube(0.07, 3.4, 6), bone, { p: [3.9, 1, -3.4], r: [1.5, 0.2, 0] });
    const beast = this.beast('dragon', 0, -7.5, 0.15, 6.6);
    const me = this.me(-1.6, 2.2, Math.PI * 0.94);
    this.air('ceniza', '#8a7a76', {
      ...{ n: 150, box: [18, 9, 18] as P3, at: [0, 4, -2] as P3, go: [0.5, -0.5, 0.2] as P3 },
      ...{ size: 0.035, sway: 0.5 },
    });
    this.air('brasa', '#ff8a34', {
      ...{ n: 150, box: [18, 8, 18] as P3, at: [0, 3.6, -3] as P3, go: [0.3, 0.9, 0.1] as P3 },
      ...{ size: 0.035, sway: 0.5, glow: 2 },
    });
    this.fog(
      '#a8452a',
      [
        [0, -30, 70, 12],
        [4, -16, 40, 5],
        [-2, -11, 30, 2.6],
      ],
      0.4,
    );
    this.middle.set(0, 0, -4);
    let [roar, breath, wait] = [false, 0, 0];
    this.act = (view) => {
      roar = view === 1;
      breath = 0;
      me.root.visible = !view;
      me.act(ACTS.ready);
      beast.gaze = roar ? [0, 0] : [0.15, -0.1];
    };
    this.tick = (dt, t) => {
      const glow = 1 + Math.sin(t * 1.3) * 0.15;
      lamp(0, new Vector3(-3.6, 0.2, -4), '#ff6a20', 9, 1.6 * glow);
      lamp(1, new Vector3(3.8, 0.2, -5), '#ff6a20', 9, 1.6 * glow);
      lamp(2, new Vector3(0, 0.4, 5), '#ff7a30', 7, 0.9);
      if (roar && breath === 0 && this.t > 1.4) {
        breath = 1;
        beast.play('roar');
        this.s.shake = 1;
      }
      const hot = roar && this.t > 1.8 && this.t < 3.6;
      lamp(3, new Vector3(0.4, 4.6, -4.6), '#ffb45a', 14, hot ? 3.2 : 0);
      if (!hot || (wait -= dt) > 0) return;
      wait = 0.07;
      const mouth = new Vector3(0.35, 5.1, -5.2);
      const way = new Vector3(0.5 + Math.random() * 1.6 - 0.8, 1 + Math.random(), 2.4);
      this.s.puff(mouth, '#ff7a2a', 0.55, 0.8, 1, way.multiplyScalar(2.2));
      this.s.shake = 0.6;
    };
    return [
      [
        cut([4.6, 0.6, 5.4], [-0.6, 2.4, -5], [3.2, 0.8, 5.2], [-0.4, 2.8, -6], { s: 5, slow: 6 }),
        cut([-3.0, 1.5, 5.4], [0.3, 2.6, -6], [-2.5, 1.7, 4.4], [0.3, 3.2, -6]),
      ],
      [
        cut([2.6, 1.0, -1.6], [0.2, 4.2, -6.8], [2.2, 0.9, -0.8], [0.1, 4.5, -6.8], {
          ...{ s: 4.2, slow: 4, roll: -0.05, lens: 46 },
        }),
        cut([-3.6, 2.6, 1.4], [0.4, 3.4, -7], [-4.4, 3, 2.6], [0.4, 3.6, -7]),
      ],
    ];
  }
  private rey(): View[] {
    this.light({
      ...{ sun: [-0.2, 0.42, -0.9], tone: '#8c80b4', haze: '#3f3363', top: '#0b0818' },
      ...{ puff: '#6a5a9a', air: 0.015, night: 0.7, heavy: 0.4, rays: 0.5, moon: [0, -1, 0] },
      disc: { at: [0, 0.4, -1], color: '#c4b0ee', size: 0.15, dark: true },
    });
    this.land({
      ...{ base: '#5c5674', other: '#474160', dirt: '#6a6480', kind: [0.4, 0.1], peaks: 34 },
      ...{ from: 36, grass: { n: 5200, reach: 18, land: 5, full: 0.4 } },
      bare: (x, z) => step(9, 5.5, Math.hypot(x, z + 1)),
    });
    const stone: Paint = { color: '#8f88a4', tile: STONE };
    const dark: Paint = { color: '#58506e', tile: STONE };
    const gold: Paint = { color: '#c79a4a', metal: 1 };
    // Paving, broken here and there.
    const r = dice(5);
    for (let i = -4; i <= 4; i++)
      for (let j = -4; j <= 3; j++) {
        if (r() < 0.14 || Math.hypot(i, j) > 4.7) continue;
        this.add(box(1.14, 0.16, 1.14), r() < 0.3 ? dark : stone, {
          p: [i * 1.2, -0.045 + r(-0.015, 0.02), j * 1.2],
          r: [r(-0.02, 0.02), r(-0.02, 0.02), 0],
        });
      }
    for (const [w, y, d] of [
      [6.2, 0.15, 4.6],
      [4.9, 0.42, 3.6],
      [3.6, 0.69, 2.6],
    ])
      this.add(box(w, 0.28, d), stone, { p: [0, y, -4.6] });
    // The throne: points like those of a cathedral.
    this.add(box(1.5, 0.6, 1.1), dark, { p: [0, 1.1, -5] });
    this.add(box(1.2, 0.1, 0.95), { color: '#5a2340' }, { p: [0, 1.44, -4.95] });
    this.add(box(1.5, 3.2, 0.26), dark, { p: [0, 2.6, -5.5] });
    this.add(box(1.04, 2.3, 0.1), { color: '#5a2340' }, { p: [0, 2.7, -5.34] });
    for (const s of [-1, 1]) {
      this.add(box(0.24, 0.72, 1.1), dark, { p: [s * 0.78, 1.7, -4.95] });
      this.add(new IcosahedronGeometry(0.17, 1), gold, { p: [s * 0.78, 2.14, -4.42] });
      this.add(box(0.2, 3.9, 0.34), stone, { p: [s * 0.84, 2.8, -5.5] });
      this.add(new ConeGeometry(0.17, 1.3, 4), gold, { p: [s * 0.84, 5.35, -5.5] });
      this.add(new ConeGeometry(0.13, 0.9, 4), dark, { p: [s * 0.44, 4.6, -5.5] });
    }
    this.add(new ConeGeometry(0.22, 1.9, 4), gold, { p: [0, 5.05, -5.5] });
    this.add(new TorusGeometry(0.34, 0.05, 6, 20), gold, { p: [0, 3.9, -5.32] });
    this.add(new OctahedronGeometry(0.2), { color: '#a98cff', glow: 0.9 }, { p: [0, 3.9, -5.3] });
    for (const [x, z, h] of [
      [-4.6, 1.6, 5.4],
      [4.6, 1.6, 2.2],
      [-4.6, -2.4, 3],
      [4.6, -2.4, 5.4],
      [-4.8, -6.6, 5.6],
      [4.8, -6.6, 5.6],
    ])
      this.pillar(x, z, h, 0.42, '#8f88a4', h < 5);
    for (const [x, z] of [
      [4.6, -2.4],
      [-4.8, -6.6],
      [4.8, -6.6],
      [-4.6, 1.6],
    ])
      this.add(
        facet(new PlaneGeometry(0.75, 2.9, 3, 10).translate(0, -1.45, 0)),
        { color: '#4c2a6c', sway: 0.22, ink: false },
        { p: [x, 5.1, z + 0.46] },
      );
    // Ghostly fire in two bowls.
    for (const s of [-1, 1]) {
      this.add(tube(0.14, 1.3, 8, 0.1), dark, { p: [s * 2.5, 0.65, -1.9] });
      this.add(tube(0.18, 0.24, 10, 0.4), gold, { p: [s * 2.5, 1.36, -1.9] });
      this.fire([s * 2.5, 1.4, -1.9], 0.65, '#8f6bff', '#e2d4ff');
    }
    this.grow([
      ['5:arbol:0', -8.4, -4, 1.2],
      ['5:arbol:1', 9, -7, 1.3],
      ['5:roca:0', 7.4, 2.4, 1],
      ['5:mata:0', -6.6, 3, 1],
      ...this.woods(['5:arbol:0', '5:arbol:2', '5:alto:0'], 50, 14, 58, 23, (x, z) => z > 8),
    ]);
    const king = this.beast('caballero', 0, 0.2, 0, 2.7);
    const men = [
      [-3, -6.6],
      [3, -6.6],
      [-5.8, -8.4],
      [5.8, -8.4],
      [-2.2, -9.6],
      [2.2, -9.6],
      [-7.4, -11],
      [7.4, -11],
      [0, -11.6],
    ];
    const first = this.beast('caballero', men[0][0], men[0][1], 0, 2.15);
    const host = [
      first,
      ...men.slice(1, QUALITY[level()].fine ? 9 : 5).map(([x, z]) => {
        const a = first.double();
        return this.stand(a, x, z, (x > 0 ? -1 : 1) * 0.1, 2.15 / a.height);
      }),
    ];
    host.forEach((a) => this.ghost(a, '#8f5cff'));
    // The light of the marsh, very far.
    const star = this.put(this.lantern(0.5), -3, 2.6, 36);
    const [half, other] = this.crown([0.55, 0.1, 1.55], 0.3);
    this.air('polvo', '#b9a0ff', {
      ...{ n: 130, box: [14, 6, 16] as P3, at: [0, 2.6, -2] as P3, go: [0.05, 0.22, 0] as P3 },
      ...{ size: 0.03, glow: 1 },
    });
    this.fog(
      '#7f6bb4',
      [
        [0, -20, 44, 7],
        [0, -9, 24, 2.6],
        [1, -3, 18, 1.1],
        [0, 3, 16, 0.7],
      ],
      0.4,
    );
    let [wait, end, back] = [0, false, false];
    this.act = (view) => {
      end = view >= 2;
      back = view === 1;
      host.forEach((m) => (m.root.visible = !end));
      half.visible = other.visible = end;
      king.free();
      king.gaze = back ? [-0.08, 0.1] : null;
      if (view === 2) king.act(ACTS.yield);
      if (view === 3) king.act(ACTS.confess);
      king.root.rotation.y = 0;
    };
    this.tick = (dt, t) => {
      star.scale.setScalar(0.5 * (1 + Math.sin(t * 5) * 0.1));
      const k = 1 + Math.sin(t * 8) * 0.1 + Math.sin(t * 19) * 0.07;
      lamp(0, new Vector3(-2.5, 2.1, -1.9), '#9a78ff', 6.5, 1.8 * k);
      lamp(1, new Vector3(2.5, 2.1, -1.9), '#9a78ff', 6.5, 1.8 * k);
      // On his face, when he speaks.
      lamp(2, new Vector3(0.9, 1.9, 2.8), '#ffd9a8', 4.5, end ? 1.1 : 0.4);
      if ((wait -= dt) > 0) return;
      wait = end ? 0.5 : 1.4;
      const at = king.root.position.clone();
      if (end) this.s.burst(at.setY(1.3), '#cbb4ff', 8, 0.7);
      else if (!back) aura(this.s, at, '#8f5cff', 1.3, 1.2);
    };
    return [
      [
        cut([-4.4, 0.5, 7.4], [0, 2.6, -4], [-3, 0.8, 6.6], [0, 2.8, -4], { s: 5, slow: 6 }),
        cut([1.9, 1.2, 4.2], [-0.1, 2.0, -1], [1.3, 1.5, 3.6], [-0.1, 2.2, -1], { soft: 0.6 }),
      ],
      [cut([1.4, 2.9, -3.2], [-0.7, 2.2, 8], [0.9, 2.8, -2.4], [-0.9, 2.3, 10], { soft: 0.5 })],
      [
        cut([2.5, 0.8, 4.9], [0, 1.95, 0.2], [2.1, 0.8, 4.5], [0.05, 1.5, 0.2], {
          ...{ s: 4.5, slow: 5 },
        }),
        cut([0.95, 0.32, 2.7], [0.5, 0.3, 1.4], [0.75, 0.4, 2.6], [0.4, 0.5, 1.2], { soft: 0.9 }),
      ],
      [
        cut([-1.5, 1.6, 3.5], [0, 2.0, 0.3], [-0.9, 1.7, 2.9], [0, 2.1, 0.3], {
          ...{ lens: 32, soft: 0.8 },
        }),
      ],
    ];
  }
  /** A crown broken in two, with its jewels. */
  private crown(at: P3, size: number): Group[] {
    const skin = new Skin('#ffd98a', 0.002);
    skin.outdoors(this.haze);
    skin.u.uKey.value.copy(this.key);
    const rig = new Rig(skin);
    const gold: Paint = { color: '#d9a640', metal: 1 };
    const halves = [0, 1].map((side) => {
      const name = 'mitad' + side;
      const b = rig.bone(
        name,
        null,
        [side ? -0.42 * size : 0.42 * size, 0, 0],
        [side ? 0.1 : -1.2, side * 0.4, side ? 0.4 : -0.35],
      );
      const arc = side * Math.PI + 0.12;
      const band = new CylinderGeometry(1, 0.95, 0.4, 18, 1, true, arc, Math.PI - 0.24);
      rig.add(name, band, gold, { s: size });
      for (const y of [-0.2, 0.2])
        rig.add(
          name,
          new TorusGeometry(y > 0 ? 1 : 0.95, 0.045, 5, 18, Math.PI - 0.24)
            .rotateX(Math.PI / 2)
            .rotateY(arc - Math.PI / 2 + Math.PI - 0.24),
          gold,
          { p: [0, y * size, 0], s: size },
        );
      for (let i = 0; i < 4; i++) {
        const a = side * Math.PI + 0.38 + i * 0.79;
        const [x, z] = [Math.sin(a), Math.cos(a)];
        rig.add(name, spike(i % 2 ? 0.75 : 1.1, 0.14), gold, {
          ...{ p: [x * size, 0.18 * size, z * size] as V3, r: [0, a, 0] as V3, s: size },
        });
        rig.add(
          name,
          new OctahedronGeometry(0.11),
          { color: i % 2 ? '#b0304a' : '#6a5ae0', metal: 1 },
          {
            ...{ p: [x * 1.02 * size, 0, z * 1.02 * size] as V3, s: size },
          },
        );
      }
      return b;
    });
    rig.bake();
    rig.root.position.set(...at);
    this.root.add(rig.root);
    casts(rig.root, skin.ink);
    return halves;
  }
  private cielo(): View[] {
    this.light({
      ...{ sun: [0.5, 0.6, -0.5], tone: '#8290bd', haze: '#37406f', top: '#080a1e' },
      ...{ puff: '#5a68a0', air: 0.008, night: 0.9, heavy: 0.25, moon: [0.9, 0.35, -0.6] },
    });
    this.land({
      ...{ base: '#6b8a52', other: '#4e7048', dirt: '#8a7a62', kind: [1, 0], peaks: 34, snow: 20 },
      ...{ grass: { n: 21000, reach: 19, land: 0 } },
    });
    this.grow([
      ['0:arbol:0', -7, -6, 1.2],
      ['0:arbol:1', 8.4, -9, 1.3],
      ['0:alto:0', -9.6, -13, 1.2],
      ['0:mata:0', 4, -2, 1],
      ['0:roca:0', -3.6, -3.2, 0.9],
      ...this.woods(
        ['0:arbol:0', '0:arbol:1', '0:arbol:2'],
        80,
        16,
        66,
        9,
        (x, z) => z < 0 && Math.abs(x - z * -0.08) < 7 - z * 0.2,
      ),
    ]);
    this.city([5, this.high(5, -58) - 0.5, -58], 1.6, {
      ...{ wall: '#8c90a8', roof: '#39466e', lit: '#ffc46a' },
    });
    const all = (
      [
        [0, 36, -84, 78, 1.25, 3, 12],
        [-46, 38, -76, 48, 0.5, 8, 8],
        [44, 46, -80, 54, 2.3, 12, 9],
      ] as number[][]
    ).map(([x, y, z, tall, turn, seed, n]) =>
      this.seam([x, y, z], tall, turn, {
        ...{ color: '#a99aff', deep: '#150e3a', thread: '#c4485e', n, seed, wide: 0.085 },
      }),
    );
    // A rift by the bed where one slept.
    const near = this.rift([-2.7, 1.4, -2.2], 2.9, {
      ...{ color: '#8f7bff', deep: '#120c36', light: '#d9ccff', seed: 6, wide: 0.2 },
    });
    near.rotation.y = 0.5;
    const cloth: Paint = { color: '#c9c4b8' };
    this.add(
      box(1, 0.34, 2),
      { color: '#6b4a34', tile: WOOD },
      { p: [-1.5, 0.2, -1.1], r: [0, 0.5, 0] },
    );
    this.add(box(0.94, 0.16, 1.9), cloth, { p: [-1.5, 0.44, -1.1], r: [0, 0.5, 0] });
    this.add(
      box(0.7, 0.14, 0.4),
      { color: '#e6e2d8' },
      { p: [-1.88, 0.57, -1.78], r: [0.1, 0.5, 0] },
    );
    this.add(
      box(1.04, 0.1, 1),
      { color: '#7a4a4a' },
      { p: [-1.28, 0.54, -0.74], r: [0.04, 0.62, 0.05] },
    );
    this.air('luz', '#c9d8ff', {
      ...{ n: 80, box: [14, 3, 14] as P3, at: [0, 1.4, 0] as P3, go: [0.05, 0.08, 0] as P3 },
      ...{ size: 0.035, sway: 0.7, glow: 1.3 },
    });
    this.fog(
      '#7f8fc4',
      [
        [0, -46, 90, 9],
        [-6, -20, 44, 3.4],
        [4, -9, 30, 1.6],
      ],
      0.36,
    );
    const me = this.me(0, 0, Math.PI);
    this.act = (view) => {
      me.root.rotation.y = view ? Math.PI + 0.7 : Math.PI;
      me.act(view ? ACTS.ache : ACTS.above);
    };
    let wait = 2;
    this.tick = (dt, t) => {
      all.forEach((c, i) => c.scale.setScalar(1 + Math.sin(t * 1.1 + i) * 0.012));
      lamp(0, near.position, '#9a86ff', 8, 2 * (0.9 + Math.sin(t * 5) * 0.1));
      if ((wait -= dt) > 0) return;
      wait = 1.6 + Math.random() * 2;
      const x = (Math.random() - 0.5) * 60;
      const from = new Vector3(x, 46, -72);
      const to = new Vector3(x * 0.8 + 6, 12, -66);
      lightning(this.s, from, to, '#b9aaff', 6, 0.35);
    };
    return [
      [cut([1.1, 0.5, 3.8], [0, 3.2, -14], [0.6, 0.9, 5.2], [0, 7, -14], { slow: 12, lens: 46 })],
      [
        cut([1.5, 1.2, 1.9], [-1.5, 1.0, -1.4], [1.9, 1.5, 2.8], [-1.2, 1.2, -1.6], {
          ...{ s: 5.5, slow: 6, soft: 0.6 },
        }),
        cut([-2.4, 0.8, -0.1], [-1.4, 0.7, -1.4], [-2.0, 0.9, 0.3], [-1.4, 0.7, -1.4], {
          soft: 0.9,
        }),
      ],
    ];
  }
  private colosos(): View[] {
    this.light({
      ...{ sun: [0.15, 0.2, -0.95], tone: '#c08a86', haze: '#9a6474', top: '#1b2348' },
      ...{ puff: '#e0957e', air: 0.0095, dusk: 1, heavy: 0.4, rays: 1.2 },
    });
    this.land({
      ...{
        base: '#6f6648',
        other: '#575640',
        dirt: '#7a6450',
        kind: [0.8, 0],
        peaks: 30,
        from: 58,
      },
      ...{ grass: { n: 15000, reach: 18, land: 2, full: 0.8 } },
    });
    const ring: [MonsterId, number, number, number][] = [
      ['minotauro', -13, -17, 11],
      ['ent', 13, -18, 13],
      ['demonio', 0, -29, 17],
      ['jabali', -23, -8, 7],
      ['fenix', 21, -7, 9],
    ];
    const giants = ring.map(([id, x, z, h]) =>
      this.ghost(this.beast(id, x, z, Math.atan2(-x, -z), h), '#c9785a', 0.72),
    );
    // Each one, nailed to the sky by a thread of light, and chained to the ground.
    const thread = new MeshBasicMaterial({ color: '#ff8a7a', fog: false });
    thread.color.multiplyScalar(1.4);
    const iron: Paint = { color: '#4a4240', metal: 1 };
    giants.forEach((g, i) => {
      const { x, z } = g.root.position;
      const h = ring[i][3];
      this.put(new Mesh(new CylinderGeometry(0.05, 0.05, 90, 5), thread), x, h * 0.8 + 45, z);
      this.beam([x, h * 0.8 + 40, z], [x, h * 0.3, z], 0.4, h * 0.34, '#ff9a80', 0.22);
      this.add(
        spike(4.2, 0.42),
        { color: '#d98a70', metal: 1 },
        {
          ...{ p: [x, h * 0.8 + 3.8, z] as V3, r: [Math.PI, 0, 0] as V3 },
        },
      );
      for (const s of [-1, 1]) {
        const a = Math.atan2(-x, -z) + s * 0.9;
        const n = Math.round(h * 1.5);
        for (let k = 0; k < n; k++) {
          const u = k / n;
          const d = 0.8 + u * h * 0.75;
          const y = this.high(x + Math.sin(a) * d, z + Math.cos(a) * d);
          this.add(
            new TorusGeometry(0.24, 0.07, 5, 9),
            { ...iron, ink: false },
            {
              p: [x + Math.sin(a) * d, y + h * 0.42 * (1 - u) ** 1.7 + 0.1, z + Math.cos(a) * d],
              r: [k % 2 ? 1.571 : 0.5, a, 0.6],
              s: [0.8, 1.35, 0.8],
            },
          );
        }
      }
    });
    for (const [x, z, h] of [
      [-4.4, -4, 3.4],
      [4.8, -6, 1.6],
      [-6.4, -9, 4.2],
      [6.8, -1.4, 3],
    ])
      this.pillar(x, z, h, 0.4, '#a08a80', h < 4);
    this.grow([
      ['2:roca:0', 3.4, -2, 0.9],
      ['2:mata:0', -2.8, -1.4, 1],
      ['2:arbol:0', -8, -1.4, 1],
      ...this.woods(['2:arbol:0', '2:roca:1', '2:arbol:2'], 40, 13, 60, 6),
    ]);
    this.fog(
      '#d08a80',
      [
        [0, -34, 70, 10],
        [-12, -14, 30, 4.6],
        [12, -15, 30, 4.6],
        [0, -9, 40, 2],
      ],
      0.5,
    );
    this.air('polvo', '#ffc9a8', {
      ...{ n: 110, box: [16, 6, 16] as P3, go: [0.2, 0.05, 0] as P3, size: 0.03, glow: 0.8 },
    });
    const me = this.me(0, 1.5, Math.PI);
    this.act = (view) => {
      me.act(ACTS.above);
      if (view) giants[0].gaze = [0.35, 0];
    };
    return [
      [cut([2.4, 0.6, 5.2], [0, 4.4, -14], [1.4, 1.2, 7.4], [0, 7.6, -14], { slow: 13, lens: 46 })],
      [cut([-6, 0.9, -5.5], [-12.6, 5.4, -17], [-7, 1.4, -6.6], [-13, 9.4, -17], { slow: 10 })],
    ];
  }
  /** A red marsh, so still that it is a mirror. */
  private mirror() {
    this.light({
      ...{ sun: [0.1, 0.3, -1], tone: '#c07a80', haze: '#6a1f2c', top: '#160509' },
      ...{ puff: '#a83a48', air: 0.015, dusk: 0.6, heavy: 0.55, rays: 0.7 },
      disc: { at: [0, 0.27, -1], color: '#ff7f7a', size: 0.15 },
    });
    this.land({
      ...{ base: '#5a3a3c', other: '#40282c', dirt: '#4a3434', kind: [0.7, 0], rough: 0.4 },
      ...{ peaks: 26, from: 40, grass: { n: 9000, reach: 19, land: 4, full: 0.9 } },
      high: (x, z) => -0.26 + step(6, 12, Math.hypot(x, z)) * 0.7 + (bumps(x, z, 4) - 0.5) * 0.16,
      bare: (x, z) => step(9, 6, Math.hypot(x, z)),
    });
    const w = this.water('#6a1c26', 0);
    w.uniforms['deep'].value.set('#3a1218');
    this.high = () => 0;
    this.s.floor = () => 0;
    this.grow(
      this.woods(['4:arbol:0', '4:arbol:1', '4:arbol:2'], 46, 9.5, 46, 12, (x, z) => z > 8).map(
        ([b, x, z, s]) => [b, x, z, s * 1.05],
      ),
    );
    this.air('petalo', '#c4283c', {
      ...{ n: 90, box: [14, 6, 12] as P3, at: [0, 2.6, 0] as P3, go: [0.45, -0.3, 0.12] as P3 },
      ...{ size: 0.06, sway: 0.5 },
    });
    this.air('polvo', '#ff9a94', {
      ...{ n: 80, box: [12, 5, 12] as P3, go: [0.05, 0.12, 0] as P3, size: 0.028, glow: 0.9 },
    });
    this.fog(
      '#b04450',
      [
        [0, -26, 60, 9],
        [0, -12, 34, 3.4],
        [0, -5, 24, 1.2],
      ],
      0.45,
    );
  }
  private doble(): View[] {
    this.mirror();
    const me = this.me(-1.25, 0, Math.PI / 2);
    const it = this.other(1.25, 0, -Math.PI / 2);
    let [wait, gap] = [0.4, 1.25];
    this.act = (view) => {
      gap = view ? 2.4 : this.s.camera.aspect < 0.8 ? 0.85 : 1.5;
      me.root.position.set(-gap, 0, 0);
      it.root.position.set(gap, 0, 0);
      me.free();
      it.free();
      this.going.set(me, view ? 0 : 0.35);
      this.going.set(it, view ? 0 : 0.35);
      if (!view) return;
      me.act(ACTS.ready);
      it.act(ACTS.ready);
    };
    this.tick = (dt) => {
      const stop = this.s.camera.aspect < 0.8 ? 0.6 : 0.95;
      if (me.root.position.x > -stop) for (const a of [me, it]) this.going.set(a, 0);
      lamp(0, it.root.position.clone().setY(1.2), '#ff3a4c', 4, 0.9);
      if ((wait -= dt) > 0) return;
      wait = 0.9;
      // Each step breaks the mirror.
      for (const a of [me, it]) {
        const p = a.root.position.clone().setY(0.03);
        this.s.loop(p, p.clone().setY(9), '#ffb0a8', 0.7, 1.3);
      }
      aura(this.s, it.root.position, '#ff2b4a', 0.9, 1.2);
    };
    return [
      [cut([0.2, 0.4, 6.4], [0, 1.0, 0], [0, 0.75, 4.6], [0, 1.15, 0], { slow: 8 })],
      [cut([-4.2, 1.7, 1.5], [1.6, 1.15, 0], [-3.7, 1.6, 1.05], [1.6, 1.25, 0], { soft: 0.6 })],
    ];
  }
  private cara(): View[] {
    this.mirror();
    const it = this.other(0, 0, 0);
    let wait = 0;
    this.act = () => (it.gaze = [0.3, 0.35]);
    this.tick = (dt) => {
      if (this.t > 1.6) it.gaze = [0.02, 0.02];
      lamp(0, new Vector3(0.9, 1.9, 1.4), '#ffa89c', 3.6, 1.5);
      if ((wait -= dt) > 0) return;
      wait = 0.8;
      aura(this.s, it.root.position.clone().setZ(-2.6), '#ff2b4a', 1, 1.1);
    };
    return [
      [
        cut([0.55, 1.62, 1.75], [0, 1.68, 0], [0.12, 1.7, 0.98], [0, 1.71, 0], {
          ...{ slow: 7, lens: 32, soft: 1 },
        }),
      ],
    ];
  }
  private vieja(): View[] {
    this.meadow({ dusk: true });
    const it = this.other(0, -0.6, 0.1);
    const { uGhost, uHue } = it.rig.skin.u;
    uHue.value.set('#ffd0b0');
    const me = this.me(-1.5, 1.4, 2.5);
    // Threads that go from it to the sky.
    const line = new MeshBasicMaterial({ color: '#ffe0b8', fog: false });
    const r = dice(3);
    for (let i = 0; i < 16; i++) {
      const top = new Vector3(r(-26, 26), 40, r(-50, -8));
      const at = new Vector3(r(-0.25, 0.25), r(0.5, 1.6), -0.6);
      const mid = at.clone().lerp(top, 0.4);
      mid.y -= 1.4;
      const g = new TubeGeometry(new CatmullRomCurve3([at, mid, top]), 26, 0.006 + r() * 0.006, 4);
      this.put(new Mesh(g, line));
    }
    this.act = (view) => {
      me.root.visible = !view;
      me.act(ACTS.ready);
      it.act(view ? ACTS.confess : ACTS.yield);
      uGhost.value = view ? 1 : 0;
    };
    let wait = 0;
    this.tick = (dt, t) => {
      const old = me.root.visible ? step(1.5, 5, this.t) * 0.85 : 0.72 + Math.sin(t * 2.4) * 0.1;
      uGhost.value = old;
      lamp(0, new Vector3(0, 1.5, 0.3), '#ffcf9a', 4, 0.5 + old * 0.8);
      if ((wait -= dt) > 0) return;
      wait = 0.7;
      this.s.burst(new Vector3(0, 1.1, -0.6), '#ffd9b0', 7, 0.6);
    };
    splash(this.s, new Vector3(0, 0.03, -0.6), '#ff8a6a', 1.6, 2.4);
    return [
      [cut([2.1, 0.8, 3.4], [-0.3, 1.0, -0.4], [1.4, 1.0, 2.6], [-0.2, 0.95, -0.5], { slow: 8 })],
      [
        cut([0.95, 1.15, 1.4], [0, 1.3, -0.5], [0.5, 1.2, 1.1], [0, 1.36, -0.5], {
          ...{ lens: 34, soft: 0.8 },
        }),
      ],
    ];
  }
  /** The great door: an arch as tall as a tower with the light of the other side. */
  private gate() {
    this.light({
      ...{ sun: [0.06, 0.24, -1], tone: '#e6b48e', haze: '#d6a07c', top: '#2c3a72' },
      ...{ puff: '#ffd0a4', air: 0.0088, dusk: 1, heavy: 0.3, rays: 0.7 },
    });
    this.land({
      ...{ base: '#7f8a4c', other: '#5f7444', dirt: '#a08664', kind: [1, 0], peaks: 34, snow: 22 },
      ...{ from: 52, grass: { n: 18000, reach: 19, land: 0 } },
      bare: (x) => step(2.6, 1.1, Math.abs(x + Math.sin(x) * 0.2)),
    });
    const lane = (x: number, z: number) => Math.abs(x) < 9 && z < 4;
    this.grow([
      ['0:arbol:0', -10.5, -7, 1.3],
      ['0:arbol:1', 11, -9, 1.3],
      ['0:alto:0', -12, -17, 1.2],
      ['0:mata:0', 4.4, -1.6, 1],
      ['0:mata:1', -4.6, 0, 1],
      ['0:roca:0', 5, -5.4, 1],
      ...this.woods(['0:arbol:0', '0:arbol:1', '0:alto:1'], 70, 17, 70, 31, lane),
    ]);
    const stone: Paint = { color: '#b0a08c', tile: STONE };
    const gold: Paint = { color: '#d9a64a', metal: 1 };
    const z = -15;
    for (const [w, y, d] of [
      [15, 0.2, 7],
      [13, 0.55, 5.4],
      [11.4, 0.9, 4],
    ])
      this.add(box(w, 0.36, d), stone, { p: [0, y - 0.1, z] });
    for (const s of [-1, 1]) {
      this.add(box(1.7, 7, 2), stone, { p: [s * 4.4, 4.5, z] });
      this.add(box(2.2, 0.7, 2.5), stone, { p: [s * 4.4, 1.4, z] });
      this.add(box(2.1, 0.5, 2.4), stone, { p: [s * 4.4, 8.1, z] });
      this.add(box(0.5, 9.6, 1.4), stone, { p: [s * 5.6, 5.8, z - 0.2] });
      this.add(new ConeGeometry(0.62, 2.6, 4), gold, { p: [s * 5.6, 11.8, z - 0.2] });
      for (let i = 0; i < 4; i++)
        this.add(box(0.9, 0.9, 0.1), gold, {
          ...{ p: [s * 4.4, 2.8 + i * 1.4, z + 1.02] as V3, r: [0, 0, 0.785] as V3, s: 0.62 },
        });
    }
    // Voussoirs of the arch.
    for (let i = 0; i <= 14; i++) {
      const a = (i / 14) * Math.PI;
      this.add(box(1.75, 1.05, 2), i === 7 ? gold : stone, {
        p: [Math.cos(a) * 4.4, 8.3 + Math.sin(a) * 4.4, z],
        r: [0, 0, a],
      });
      this.add(box(0.3, 0.92, 2.3), stone, {
        p: [Math.cos(a) * 5.35, 8.3 + Math.sin(a) * 5.35, z],
        r: [0, 0, a],
      });
    }
    this.add(new OctahedronGeometry(0.7), { color: '#ffe6b0', glow: 1 }, { p: [0, 13.2, z + 0.8] });
    const door = this.rift([0, 6.4, z], 13.4, {
      ...{ color: '#e88f3c', deep: '#a8562a', light: '#ffc98a', seed: 14, wide: 0.29 },
    });
    door.material.uniforms['calm'].value = 0;
    this.beam([0, 9, z + 0.5], [0, -1, z + 17], 2.6, 6.4, '#ffcf94', 0.13);
    this.beam([1, 11, z + 0.5], [5, -1, z + 13], 1, 3, '#ffd9a4', 0.12);
    this.beam([-1, 11, z + 0.5], [-6, -1, z + 12], 1, 3, '#ffd9a4', 0.12);
    this.air('polvo', '#ffe0a8', {
      ...{ n: 200, box: [16, 9, 20] as P3, at: [0, 4, -5] as P3, go: [0.05, 0.1, 0.5] as P3 },
      ...{ size: 0.034, glow: 1.1 },
    });
    this.fog(
      '#f0c49a',
      [
        [0, -30, 70, 10],
        [0, -12, 26, 2.4],
      ],
      0.4,
    );
    return (t: number) => {
      door.scale.setScalar(13.4 * (1 + Math.sin(t * 1.4) * 0.012));
      lamp(0, new Vector3(0, 5, z + 2.5), '#ffc080', 22, 1.3 + Math.sin(t * 3) * 0.12);
    };
  }
  private puerta(): View[] {
    const beat = this.gate();
    // Those who wait on the other side.
    const crowd = this.folk(9).map((a, i) => {
      const x = (i - 4) * 0.72 + Math.sin(i * 7) * 0.14;
      return this.stand(
        a,
        x,
        -12.6 + Math.sin(i * 5) * 0.7,
        Math.sin(i * 3) * 0.2,
        0.93 + (i % 3) * 0.05,
        1,
      );
    });
    const me = this.me(0, 1.4, Math.PI);
    this.act = (view) => {
      me.root.rotation.y = view ? 0.25 : Math.PI;
      crowd.forEach((a) => (a.root.visible = !view));
      me.act(view ? ACTS.palm : ACTS.dazzled);
    };
    this.tick = (_, t) => {
      beat(t);
      // The needle.
      if (this.t > 1.8 && Math.random() < 0.12 && me.root.rotation.y < 1) {
        const hand = me.rig.bones['handL'].getWorldPosition(new Vector3());
        this.s.burst(hand, '#ffe6a8', 3, 0.25);
      }
    };
    return [
      [
        cut([1.4, 0.7, 6.4], [0, 3.2, -10], [0.6, 1.4, 5.4], [0, 4.4, -10], { s: 6, slow: 7 }),
        cut([1.7, 1.9, -7.4], [-0.4, 2.0, -12.6], [0.7, 1.9, -7.8], [-0.2, 2.1, -12.6], {
          soft: 0.7,
        }),
      ],
      [
        cut([1.4, 1.35, 4.1], [0.15, 1.45, 1.4], [0.85, 1.45, 3.5], [0.12, 1.55, 1.4], {
          ...{ lens: 32, soft: 0.8 },
        }),
      ],
    ];
  }
  private vuelta(): View[] {
    const beat = this.gate();
    const crowd = this.folk(QUALITY[level()].fine ? 12 : 7).map((a, i) => {
      this.stand(a, 0, 0, 0, 0.93 + (i % 3) * 0.05);
      return { a, at: i * 1.35, x: Math.sin(i * 2.7) * 1.5, v: 0.78 + (i % 4) * 0.07 };
    });
    // They come down from the door and spread over the grass, one after another.
    const place = (c: (typeof crowd)[number], z: number) => {
      const out = step(-10, 3, z);
      c.a.root.position.set(c.x * (0.45 + out * 1.7), 0, z);
      const way = c.x * out * 0.12;
      c.a.root.rotation.y = way;
    };
    const height = (z: number, x: number) => Math.max(this.high(x, z), z < -12.4 ? 1 : 0);
    const r = dice(9);
    const lamps = Array.from({ length: 26 }, (_, i) => {
      const l = this.put(this.lantern(r(0.12, 0.2)));
      return { l, x: r(-12, 12), z: r(-15, -1), k: i * 1.7, v: r(0.35, 0.6) };
    });
    const me = this.me(-2.5, 1.2, 2.5);
    this.act = (view) => {
      crowd.forEach((c) => place(c, -14 + ((c.at * 1.2) % 15)));
      me.gaze = [0, -0.2];
      me.root.visible = !view || this.s.camera.aspect > 0.8;
    };
    this.tick = (dt, t) => {
      beat(t);
      for (const c of crowd) {
        const p = c.a.root.position;
        c.a.tread(c.v, dt);
        let z = p.z + c.v * dt;
        if (z > 4) z = -14.4;
        place(c, z);
        p.y = height(p.z, p.x);
        c.a.gaze = [Math.sin(t * 0.6 + c.at) * 0.12 - 0.05, Math.sin(t * 0.4 + c.at * 3) * 0.45];
      }
      for (const o of lamps) {
        const up = (t * o.v + o.k) % 13;
        o.l.position.set(o.x + Math.sin(t * 0.5 + o.k) * 0.5, up + 0.3, o.z);
        o.l.rotation.y = t * 0.2 + o.k;
      }
    };
    return [
      [
        cut([-3.9, 1.3, 5.2], [0.4, 2.0, -9], [-2.8, 2.0, 5.6], [0.4, 3.4, -9], { s: 7, slow: 8 }),
        cut([1.9, 1.15, 0.4], [0.2, 1.4, -7], [1.5, 1.4, 1.2], [0.2, 1.7, -7], { soft: 0.7 }),
      ],
      [cut([4.2, 1.0, 0.2], [0.2, 0.9, -7], [3.8, 1.6, 2.2], [0.2, 1.9, -9], { slow: 12 })],
    ];
  }
  private cosido(): View[] {
    this.meadow();
    const seam = this.seam([0, 44, -92], 84, 1.35, {
      ...{ color: '#ffe0a0', deep: '#fff0cc', thread: '#d99a3a', n: 21, seed: 6, wide: 0.017 },
    });
    const me = this.me(0, 0.6, Math.PI);
    let sewn = false;
    this.act = (view) => {
      me.root.rotation.y = view ? 0.35 : Math.PI;
      sewn = !!view;
      me.act(view ? ACTS.palm : ACTS.stitch);
    };
    this.tick = (_, t) => {
      seam.scale.setScalar(1 + Math.sin(t * 1.2) * 0.006);
      if (sewn || this.t < 2.4) return;
      sewn = true;
      // The thread goes from the hand to the wound.
      const hand = me.rig.bones['handR'].getWorldPosition(new Vector3());
      this.s.bolt(hand, new Vector3(-4, 38, -88), '#ffe0a0', 5, 0.9);
      flames(this.s, new Vector3(0, 0, 0.6), '#ffe0a0', 0.8, 0.9, 3);
    };
    return [
      [cut([1.3, 0.6, 4.2], [0, 3.6, -14], [0.7, 1.2, 5.6], [0, 6.4, -14], { slow: 10, lens: 44 })],
      [
        cut([1.7, 1.3, 3.4], [0.05, 1.45, 0.6], [1.0, 1.45, 2.7], [0.05, 1.55, 0.6], {
          ...{ lens: 32, soft: 0.8 },
        }),
      ],
    ];
  }
}
