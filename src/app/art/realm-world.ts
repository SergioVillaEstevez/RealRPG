import {
  AdditiveBlending,
  BackSide,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  FogExp2,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  OctahedronGeometry,
  PlaneGeometry,
  RepeatWrapping,
  ShaderMaterial,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  Vector3,
} from 'three';
import { RANK_COLORS } from '../core/data';
import { Rank } from '../core/models';
import {
  BUILT,
  GONE,
  stuffOf,
  At,
  CAMP,
  camps,
  EDGE,
  GRAND,
  heightAt,
  heights,
  Prop,
  CELL,
  propIn,
  CRATER,
  SANDS,
  landAt,
  rankOf,
  regionAt,
  Rift,
  gapAt,
  roadGap,
  pages,
  SIDE,
  Site,
  siteKey,
  SIZES,
  sites,
  Source,
  SPAN,
  stonesOf,
  STEP,
  TOWNS,
  townAt,
  WATER,
} from '../core/realm';
import { Rng } from '../core/rng';
import { duskAt, hourAt, nightAt, skyNow, Weather, weatherAt } from '../core/sky';
import { buildCamp } from './camp';
import { Fall } from './weather';
import { bedOf, Garden, girth, rowOf, WIND } from './flora';
import { AIR, facet, lock, loft, Paint, Rig, shade, Skin, TONE, spike, V3 } from './kit';
import { FARM, onLand } from '../core/farm';
import type { Life } from '../core/life';
import { buildFarm, Homestead } from './farm';
import { LANDS } from './lands';
import { CAVE_THEMES } from './cavern';
import { crestAt, paintCrest, Range, ROCKS } from './range';
import { Meadow, relief, soilByte, soilOf } from './meadow';
import { level, QUALITY } from './quality';
import { heaven, lamp, LAMPS, lampsOut, landOf, NATURE, pavedOf, sea } from './nature';
import { casts, SHADE, Shade, SUN } from './shade';
import { paint, sigil, Stage } from './stage';
import { patiently, Toil } from './toil';
import { buildTown, grindStones, pavement, SIGNS, STYLES } from './town';

export { LANDS } from './lands';

/* ---------- sky ---------- */
/** Painted sky that follows the camera and changes with the land below. */
export class Sky {
  private readonly dome: Mesh<SphereGeometry, ShaderMaterial>;
  readonly haze = new Color();
  private readonly fall: Fall;
  /** How thick the air is on a clear day. */
  thick: number;
  /** Metres over the ground of who looks. */
  high = 0;
  constructor(
    private readonly stage: Stage,
    rank: number,
    density: number,
  ) {
    const l = LANDS[rank];
    this.thick = density;
    this.fall = new Fall(stage);
    this.haze.set(l.haze);
    const m = heaven(new Color(l.sky), this.haze, new Color(l.cloud));
    m.side = BackSide;
    this.dome = new Mesh(new SphereGeometry(300, 40, 28), m);
    this.dome.renderOrder = -10;
    this.dome.frustumCulled = false;
    stage.scene.add(this.dome);
    stage.scene.background = null;
    stage.scene.fog = new FogExp2(l.haze, density);
    stage.camera.far = 420;
    stage.camera.updateProjectionMatrix();
  }
  /** Colours follow the land, the hour and the weather. The first time, at once. */
  update(dt: number, rank: number) {
    const l = LANDS[rank];
    const now = skyNow();
    const [night, dusk] = [nightAt(now), duskAt(now)];
    const { kind, k: heavy } = weatherAt(rankOf(rank), now);
    const k = this.fresh ? 1 : 1 - Math.exp(-dt * 1.4);
    this.fresh = false;
    const u = this.dome.material.uniforms;
    u['t'].value += dt;
    u['night'].value = night;
    u['dusk'].value = dusk;
    u['heavy'].value += ((GREY[kind] ?? 0) * heavy - u['heavy'].value) * k;
    u['disc'].value = 1 - Math.min(1, u['heavy'].value * 1.5);
    this.stage.rays = (1 - night) * (0.45 + dusk * 0.55) * u['disc'].value;
    const grey = GLOOM[kind];
    const mist = (hex: string, more: number) => {
      const c = new Color(hex);
      if (grey) c.lerp(new Color(grey), heavy * more);
      return c;
    };
    this.doom += ((this.dread ? 1 : 0) - this.doom) * k;
    // The sky goes dark and only the edge of the clouds keeps the colour.
    const ill = (c: Color, how: number, deep: number) =>
      this.dread ? c.lerp(this.dread.clone().multiplyScalar(deep), how) : c;
    u['top'].value.lerp(
      ill(mist(l.sky, 0.55).lerp(new Color('#050a1c'), night * 0.93), 0.9, 0.07),
      k,
    );
    u['puff'].value.lerp(
      ill(mist(l.cloud, 0.5).lerp(new Color('#27324f'), night * 0.88), 0.85, 0.5),
      k,
    );
    const low = mist(l.haze, 0.7).lerp(new Color('#f0a074'), dusk * 0.45);
    this.haze.lerp(ill(low.lerp(new Color('#1b2747'), night * 0.9), 0.75, 0.26), k);
    const tone = new Color(1, 1, 1).lerp(new Color(1.02, 0.8, 0.64), dusk * 0.8);
    tone.lerp(new Color(0.3, 0.39, 0.6), night);
    if (grey) tone.multiplyScalar(1 - heavy * (1 - night) * 0.16);
    tone.multiplyScalar(1 - this.doom * 0.34);
    TONE.value.lerp(tone, k);
    // From up high one sees further.
    const up = Math.max(0, Math.min(1, (this.high - 8) / 30));
    const thick = this.thick * (1 - up * 0.42) * (1 + heavy * (THICK[kind] ?? 0));
    AIR.value += (thick - AIR.value) * k;
    const fog = this.stage.scene.fog as FogExp2;
    fog.color.copy(this.haze);
    fog.density = AIR.value;
    this.fall.update(dt, kind, heavy);
    this.dome.position.copy(this.stage.camera.position);
  }
  /** Colour that the sky takes while something that should not exist is near. */
  dread: Color | null = null;
  private doom = 0;
  /** Sets the light at once in the next frame. */
  fresh = true;
  /** Colour overhead, for the water to mirror. */
  get top(): { value: Color } {
    return this.dome.material.uniforms['top'] as { value: Color };
  }
  dispose() {
    TONE.value.set(1, 1, 1);
    this.stage.rays = 0;
    lampsOut();
  }
}
/** Colour each weather gives to the air, and how much thicker it makes it. */
const GLOOM: Partial<Record<Weather, string>> = {
  lluvia: '#8296ad',
  nieve: '#d5e0ee',
  arena: '#e3a463',
  niebla: '#a9cdbd',
  ceniza: '#5c434c',
  esquirlas: '#6a49b8',
};
const THICK: Partial<Record<Weather, number>> = {
  lluvia: 0.35,
  nieve: 0.6,
  arena: 1,
  niebla: 1.5,
  ceniza: 0.3,
};

/** The four stones of the ruins. */
export const SYMBOLS = [
  { name: 'Sol', color: '#ffd257' },
  { name: 'Luna', color: '#b69cff' },
  { name: 'Nieve', color: '#8fe6ff' },
  { name: 'Llama', color: '#ff7a3c' },
];
export function label(text: string, color: string, size = 1): Sprite {
  const map = paint(512, (g) => {
    g.font = "400 78px 'Dela Gothic One', sans-serif";
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = 18;
    g.strokeStyle = '#0a0a18';
    g.strokeText(text, 256, 256, 480);
    g.fillStyle = color;
    g.fillText(text, 256, 256, 480);
  });
  const s = new Sprite(
    new SpriteMaterial({ map, transparent: true, depthWrite: false, fog: false }),
  );
  s.scale.setScalar(3.4 * size);
  return s;
}

/* ---------- the world ---------- */
/** Colour of the flags on the tops of each region. */
const RANK_FLAGS = ['#6fbf5a', '#7fd4ff', '#ff9a4c', '#3fc88a', '#ff5a3c', '#a47bff'];
/** How much grass grows in each region. */
const LUSH = [1, 0.3, 0.55, 1, 0.34, 0.72, 0.8, 1, 0.3, 0.05, 1, 0.12, 0.6, 1, 1, 0.6];
/** Share of grass and of sand or snow in the ground of each region; the rest is earth. */
const COVER = [
  [1, 0],
  [0, 1],
  [0.12, 0.88],
  [1, 0],
  [0.1, 0],
  [0.75, 0.1],
  [0.8, 0],
  [1, 0],
  [0.12, 0.8],
  [0, 1],
  [1, 0],
  [0, 0.15],
  [0.6, 0.3],
  [1, 0],
  [1, 0],
  [0.7, 0.1],
];
/** Extra wind of each weather, and how much sun it takes away. */
const GALE: Partial<Record<Weather, number>> = { lluvia: 0.6, nieve: 0.4, arena: 1.4, ceniza: 0.3 };
const GREY: Partial<Record<Weather, number>> = {
  lluvia: 0.7,
  nieve: 0.6,
  arena: 0.6,
  niebla: 0.8,
  ceniza: 0.4,
  esquirlas: 0.2,
};
/** Cells on each side of a piece of land. */
const TILE = 17;
/** The triangles of a piece, the same for all. */
function weave(): BufferAttribute {
  const idx: number[] = [];
  for (let j = 0; j < TILE; j++)
    for (let i = 0; i < TILE; i++) {
      const q = j * (TILE + 1) + i;
      idx.push(q, q + TILE + 1, q + 1, q + 1, q + TILE + 1, q + TILE + 2);
    }
  return new BufferAttribute(new Uint16Array(idx), 1);
}

/** Land, sky, towns and rifts. Creatures and people belong to the screen. */
export class RealmWorld {
  private readonly sky: Sky;
  private readonly garden: Garden;
  private readonly land = new Map<number, { m: Mesh; x: number; z: number }>();
  private readonly towns: { rig?: Rig; signs: Sprite[]; seal?: Mesh; up?: boolean }[] = TOWNS.map(
    () => ({
      signs: [],
    }),
  );
  private readonly rifts = new Map<string, Group>();
  private readonly swirl: ShaderMaterial[] = [];
  private readonly water: Mesh<PlaneGeometry, ShaderMaterial>;
  /** Heights, for the grass and the water. */
  private readonly high = relief();
  private planted: At = { x: 1e9, z: 0 };
  /** Where the camera looked when the last ones were planted. */
  private way = 0;
  private readonly sight = new Vector3();
  private soil!: ShaderMaterial;
  /** Colour of the ground and how much grows, point by point. */
  private readonly turf = new Uint8Array(SIDE * SIDE * 4);
  private meadow?: Meadow;
  private shade?: Shade;
  /** Colour of the distance. */
  get haze() {
    return this.sky.haze;
  }
  /** The sky closes, of that colour, or opens again. */
  omen(color: string | null) {
    if (!color === !this.sky.dread) return;
    this.sky.dread = color ? new Color(color) : null;
  }
  /** The farm of the hero: what stands there, and what lives there. */
  private farm?: { rig: Rig; up?: boolean };
  readonly home: Homestead;
  life?: Life;
  private readonly tents = camps().map((c) => ({ c, rig: undefined as Rig | undefined }));
  private readonly spots = sites().map((s) => ({ s, rig: undefined as Rig | undefined }));
  /** Crystals over the stones of the ruins, by ruin and stone. */
  private readonly gems = new Map<string, Mesh<OctahedronGeometry, MeshBasicMaterial>>();
  /** All that lies further than the land one walks on. */
  private readonly range: Range;
  /** What is being made at the moment, a little in each frame. */
  readonly toil = new Toil();
  private readonly names: { s: Sprite; at: At }[] = [];
  private litter: { x: number; z: number; bed: string; seed: number; key: string }[] = [];
  private readonly pool = new Color(LANDS[0].water);
  private time = 0;

  constructor(
    private readonly stage: Stage,
    at: At,
  ) {
    this.sky = new Sky(stage, landAt(at.x, at.z), 0.0125);
    this.garden = new Garden(stage, this.sky.haze);
    this.home = new Homestead(stage.scene, this.sky.haze);
    this.ground();
    grindStones();
    this.lay(at, 999);
    this.range = new Range(this.turf, this.sky.haze, AIR, TONE);
    stage.scene.add(this.range.group);
    this.water = new Mesh(
      new PlaneGeometry(SPAN, SPAN),
      sea({
        ...{ haze: this.sky.haze, sky: this.sky.top, k: AIR, tone: TONE },
        ...{ high: this.high, span: SPAN, side: SIDE, level: WATER },
      }),
    );
    this.water.rotation.x = -Math.PI / 2;
    this.water.position.y = WATER;
    stage.scene.add(this.water);
    this.tune();
  }
  /** Shadows and grass for what the phone can take. */
  tune() {
    const q = QUALITY[level()];
    this.sky.thick = q.air;
    NATURE.nFine.value = q.fine ? 1 : 0;
    SHADE.sSoft.value = q.fine ? 1 : 0;
    this.garden.range(q.detail, q.sight, q.inked, q.leaves);
    this.shade?.dispose();
    this.shade = q.shadow ? new Shade(q.shadow, q.every, q.sun) : undefined;
    this.meadow?.dispose();
    this.meadow = new Meadow(this.stage, this.sky.haze, this.turf, this.high, q.grass, q.reach);
    this.stage.sharpness(q.pixels);
    this.replant();
  }
  /** Everything is in its place: light it. `feet` tread on the grass. */
  shine(dt: number, feet: [number, number, number, number][], at: At) {
    const now = skyNow();
    const night = nightAt(now);
    const { kind, k } = weatherAt(regionAt(at.x, at.z), now);
    const gale = 1 + (GALE[kind] ?? 0) * k;
    WIND.value.x += dt * (0.8 + gale * 0.4);
    WIND.value.y = gale;
    // The sun crosses the sky; low enough to draw long shadows at both ends.
    const day = ((hourAt(now) - 12) / 7) * 1;
    const side = Math.max(-1, Math.min(1, night > 0.5 ? 0.35 : day));
    this.aim.set(0.35 - side * 0.75, 0.85 - Math.abs(side) * 0.35, 0.5).normalize();
    SUN.value.lerp(this.aim, this.sunny ? 1 - Math.exp(-dt * 0.6) : 1).normalize();
    this.sunny = true;
    const cam = this.stage.camera.position;
    const y = heightAt(at.x, at.z);
    // What is behind the camera does not need grass nor shadows.
    const ahead = new Vector3(at.x - cam.x, 0, at.z - cam.z).normalize();
    const reach = QUALITY[level()].reach;
    this.meadow!.update(
      dt,
      new Vector3(at.x, y, at.z).addScaledVector(ahead, reach * 0.5),
      feet,
      gale,
    );
    this.kindle(at, Math.max(night, duskAt(now) * 0.6));
    const dim = GREY[kind] ? 1 - k * GREY[kind]! : 1;
    this.shade?.draw(
      this.stage.renderer,
      this.stage.scene,
      new Vector3(at.x, y, at.z).addScaledVector(ahead, QUALITY[level()].sun * 0.47),
      (1 - night * 0.35) * dim,
    );
  }
  /** At night the lamps of the nearest houses light the street. */
  private kindle(at: At, dark: number) {
    lampsOut();
    if (dark < 0.05) return;
    const i = TOWNS.findIndex((t) => Math.hypot(t.x - at.x, t.z - at.z) < t.r + 26);
    if (i < 0) return;
    const near = TOWNS[i].houses
      .filter((h) => !['arbol', 'pozo', 'molino', 'fuente', 'jardin'].includes(h.kind))
      .map((h) => {
        const p = { x: h.x + Math.sin(h.face) * (h.d + 1), z: h.z + Math.cos(h.face) * (h.d + 1) };
        return { ...p, far: Math.hypot(p.x - at.x, p.z - at.z) };
      })
      .sort((a, b) => a.far - b.far);
    near.slice(0, LAMPS - 1).forEach((p, n) => {
      // The last ones come in little by little, or they would be seen to jump.
      const k = Math.min(1, Math.max(0, near[LAMPS - 1].far - p.far) / 3);
      lamp(n, this.spot.set(p.x, 2.5, p.z), STYLES[i].lamp, 12, 2.4 * dark * k);
    });
    lamp(LAMPS - 1, this.spot.set(TOWNS[i].x, 2.4, TOWNS[i].z), '#5fb8ff', 9, 0.9 * dark);
  }
  private readonly spot = new Vector3();
  private readonly aim = new Vector3();
  private sunny = false;

  /** Colours of the whole land. The land itself is built in pieces, as one gets near. */
  private ground() {
    const h = heights();
    const half = SPAN / 2;
    this.soil = landOf(this.sky.haze, AIR, TONE);
    const tones = LANDS.map((l) => [new Color(l.ground), new Color(l.shade), new Color(l.path)]);
    const lim = (v: number) => Math.max(0, Math.min(SIDE - 1, v));
    const at = (i: number, j: number) => h[lim(j) * SIDE + lim(i)];
    const zone = new Uint8Array(SIDE * SIDE);
    for (let j = 0; j < SIDE; j++)
      for (let i = 0; i < SIDE; i++) zone[j * SIDE + i] = landAt(i * STEP - half, j * STEP - half);
    // Bare earth: around the places, and in the camps.
    const worn = new Map<number, number>();
    const tread = (p: At, r: number, k: number) => {
      const [a, b] = [Math.round((p.x + half) / STEP), Math.round((p.z + half) / STEP)];
      const n = Math.ceil(r / STEP);
      for (let j = b - n; j <= b + n; j++)
        for (let i = a - n; i <= a + n; i++) {
          const d = Math.hypot(i * STEP - half - p.x, j * STEP - half - p.z);
          if (d < r) worn.set(j * SIDE + i, k * Math.min(1, (r - d) / 3));
        }
    };
    sites().forEach((s) => tread(s, 6.5, 0.01));
    camps().forEach((c) => tread(c, CAMP + 3, 1));
    tread(FARM, FARM.r + 3, 0.5);
    const spread = [0, 0, 2, 1, -2, -1, 1, -2, -1, 2];
    for (let j = 0; j < SIDE; j++)
      for (let i = 0; i < SIDE; i++) {
        const k = j * SIDE + i;
        const [x, z] = [i * STEP - half, j * STEP - half];
        // Slopes, and patches, lean to the darker tone, little by little.
        const slope = (at(i - 1, j) - at(i + 1, j)) * 0.24 + (at(i, j - 1) - at(i, j + 1)) * 0.36;
        const patch = Math.sin(x * 0.19 + Math.sin(z * 0.11) * 2) * Math.sin(z * 0.23 + x * 0.05);
        const dark = Math.max(0, Math.min(1, 0.3 - slope * 0.7 + patch * 0.45));
        const trod = worn.get(k) ?? 0;
        const beach = Math.max(0, Math.min(0.85, (WATER + 1.1 - h[k]) / 0.8));
        const way = Math.max(trod, 1 - Math.min(1, Math.max(0, (gapAt(i, j) - 1.6) / 1.2)));
        const road = Math.max(way, beach);
        let [r, g, b] = [0, 0, 0];
        // A few samples around soften the borders between lands.
        for (let n = 0; n < 10; n += 2) {
          const [m, s, p] = tones[zone[lim(j + spread[n + 1]) * SIDE + lim(i + spread[n])]];
          r += (m.r + (s.r - m.r) * dark) * (1 - road) + p.r * road;
          g += (m.g + (s.g - m.g) * dark) * (1 - road) + p.g * road;
          b += (m.b + (s.b - m.b) * dark) * (1 - road) + p.b * road;
        }
        const low = h[k];
        // Halfway up a mountain there is only rock, and on it, snow.
        const crest = crestAt(x, z, low);
        if (crest) {
          // Five samples have been added up.
          paintCrest(this.dye.setRGB(r / 5, g / 5, b / 5), crest);
          [r, g, b] = [this.dye.r * 5, this.dye.g * 5, this.dye.b * 5];
        }
        const wet = (low < WATER + 0.3 ? 0.72 : 1) * 51;
        const rank = zone[k];
        const bare =
          trod > 0 ||
          road > 0.35 ||
          low < WATER + 0.35 ||
          townAt(x, z, 2.5) >= 0 ||
          onLand(x, z, 1);
        const full = bare
          ? 0
          : LUSH[rank] * (1 - road) * (crest ? 1 - Math.max(crest.rock, crest.way) : 1);
        const o = k * 4;
        this.turf[o] = r * wet;
        this.turf[o + 1] = g * wet;
        this.turf[o + 2] = b * wet;
        this.turf[o + 3] = soilByte(rank, full);
      }
  }
  private readonly dye = new Color();
  /** Puts the nearest pieces of land that are missing, and takes away those left behind. */
  private lay(at: At, most: number) {
    const size = TILE * STEP;
    const half = SPAN / 2;
    const SEEN = QUALITY[level()].land;
    for (const [k, l] of this.land) {
      const far = Math.hypot(l.x - at.x, l.z - at.z);
      l.m.visible = far < SEEN;
      if (far < SEEN + 70) continue;
      l.m.removeFromParent();
      l.m.geometry.dispose();
      this.land.delete(k);
    }
    const last = (SIDE - 1) / TILE - 1;
    const near = (v: number, d: number) =>
      Math.max(0, Math.min(last, Math.floor((v + half + d) / size)));
    const need: { a: number; b: number; far: number }[] = [];
    for (let a = near(at.x, -SEEN); a <= near(at.x, SEEN); a++)
      for (let b = near(at.z, -SEEN); b <= near(at.z, SEEN); b++) {
        if (this.land.has(a * 100 + b)) continue;
        const far = Math.hypot((a + 0.5) * size - half - at.x, (b + 0.5) * size - half - at.z);
        if (far < SEEN) need.push({ a, b, far });
      }
    need.sort((p, q) => p.far - q.far);
    for (const { a, b } of need.slice(0, most)) {
      const m = this.tile(a * TILE, b * TILE);
      const [x, z] = [(a + 0.5) * size - half, (b + 0.5) * size - half];
      this.stage.scene.add(m);
      this.land.set(a * 100 + b, { m, x, z });
    }
  }
  private tile(a: number, b: number): Mesh {
    const h = heights();
    const half = SPAN / 2;
    const n = TILE + 1;
    const pos = new Float32Array(n * n * 3);
    const tint = new Uint8Array(n * n * 3);
    const nor = new Int8Array(n * n * 4);
    const cover = new Uint8Array(n * n * 4);
    const lim = (v: number) => Math.max(0, Math.min(SIDE - 1, v));
    const up = (i: number, j: number) => h[lim(j) * SIDE + lim(i)];
    for (let j = 0, q = 0; j < n; j++)
      for (let i = 0; i < n; i++, q++) {
        const k = (b + j) * SIDE + a + i;
        const [x, z] = [(a + i) * STEP - half, (b + j) * STEP - half];
        pos.set([x, h[k], z], q * 3);
        const [i0, j0] = [a + i, b + j];
        const [sx, sz] = [up(i0 - 1, j0) - up(i0 + 1, j0), up(i0, j0 - 1) - up(i0, j0 + 1)];
        const l = 127 / Math.hypot(sx, 2 * STEP, sz);
        nor.set([sx * l, 2 * STEP * l, sz * l, 0], q * 4);
        // Grass, sand and bare earth, by what the land is made of and how worn it is.
        const a8 = this.turf[k * 4 + 3];
        const { land: rank, full: wild } = soilOf(a8);
        const [grass, sand] = COVER[rank];
        const bare = wild > 0 ? 1 - Math.min(1, wild / (LUSH[rank] || 1)) : 1;
        // By the water there is a beach, not a lawn.
        const low = Math.max(0, Math.min(1, (WATER + 1.1 - h[k]) / 0.8));
        const soft = Math.max(sand, low * 0.8) * (1 - bare * 0.7 * (1 - low));
        const g8 = grass * (1 - bare) * (1 - low);
        cover.set([g8 * 255, soft * 255, Math.max(0, 1 - g8 - soft) * 255, 0], q * 4);
        if (rank === SANDS) cover.set([0, 255, 0, 255], q * 4);
        const crest = crestAt(x, z, h[k]);
        if (crest) {
          const { rock, cap, way } = crest;
          const at = q * 4;
          cover[at] *= 1 - way;
          cover[at + 2] += (255 - cover[at + 2]) * way;
          const lies = 1 - Math.max(rock * 0.75, cap);
          for (let n = 0; n < 4; n++) cover[at + n] *= lies;
          cover[at + 1] += cap * 255;
          // Snow holds on to the walls too, but for the steepest.
          cover[at + 3] += Math.max(cap * 0.72, rock * 0.75) * 255;
        }
        tint.set(this.turf.subarray(k * 4, k * 4 + 3), q * 3);
      }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setAttribute('normal', new BufferAttribute(nor, 4, true));
    g.setAttribute('cover', new BufferAttribute(cover, 4, true));
    g.setAttribute('color', new BufferAttribute(tint, 3, true));
    g.setIndex((this.weave ??= weave()));
    return new Mesh(g, this.soil);
  }
  private weave?: BufferAttribute;

  /** Plants, ore, fish and pages in reach, among the rest of what grows. */
  setLitter(list: Source[], sheets: number[]) {
    const next = [
      ...list.map((s) => ({
        x: s.x,
        z: s.z,
        seed: s.seed,
        key: s.key,
        bed: 'x:' + bedOf(s),
      })),
      ...sheets.map((i) => ({
        x: pages()[i].x,
        z: pages()[i].z,
        seed: i,
        bed: 'x:pagina',
        key: 'n' + i,
      })),
    ];
    const id = (l: typeof next) => l.map((x) => x.bed + x.x).join();
    if (id(next) === id(this.litter)) return;
    this.litter = next;
    this.planted = { x: 1e9, z: 0 };
  }
  private held: { o: Group; key: string; shake: number; fall: number; dir: number; up: boolean }[] =
    [];
  /** Takes a tree, a rock or a vein out of the rows, to work on it. */
  lift(p: Prop | Source) {
    const tree = 'size' in p;
    const bed = tree ? rowOf(p) : 'x:' + bedOf(p);
    const o = this.garden.single(bed);
    o.position.set(p.x, heightAt(p.x, p.z) - (tree ? 0.06 : 0), p.z);
    o.rotation.order = 'YXZ';
    const [wide, tall] = girth(bed);
    const size = tree ? p.size : 1;
    o.scale.set(size * wide, size * tall, size * wide);
    // The turn goes inside, so that it leans towards where it is told.
    o.children.forEach((c) => (c.rotation.y = tree ? p.turn : p.seed % 6));
    this.stage.scene.add(o);
    this.held.push({
      o,
      key: p.key,
      shake: 0,
      fall: -1,
      dir: 0,
      up: tree && stuffOf(p) === 'madera',
    });
    this.replant();
  }
  /** A blow on it. */
  knock(key: string, dir: number) {
    const h = this.held.find((x) => x.key === key);
    if (h) [h.shake, h.dir] = [1, dir];
  }
  /** The last one: trunks fall away from the hunter, stones break. */
  fell(key: string, dir: number) {
    const h = this.held.find((x) => x.key === key);
    if (h) [h.fall, h.dir] = [0, dir];
    this.replant();
  }
  /** Nothing grows under what has been built. */
  mow(list: (At & { r: number })[]) {
    this.mown.forEach((v, k) => (this.turf[k] = v));
    this.mown.clear();
    const half = SPAN / 2;
    for (const p of list) {
      const d = p.r + STEP / 2;
      for (let j = Math.ceil((p.z - d + half) / STEP); j <= (p.z + d + half) / STEP; j++)
        for (let i = Math.ceil((p.x - d + half) / STEP); i <= (p.x + d + half) / STEP; i++) {
          const k = (j * SIDE + i) * 4 + 3;
          if (this.mown.has(k)) continue;
          this.mown.set(k, this.turf[k]);
          this.turf[k] = Math.floor(this.turf[k] / 16) * 16;
        }
    }
    this.meadow?.refresh();
    this.replant();
  }
  private readonly mown = new Map<number, number>();
  replant() {
    this.planted = { x: 1e9, z: 0 };
  }
  private work(dt: number) {
    this.held = this.held.filter((h) => {
      h.shake = Math.max(0, h.shake - dt * 3.2);
      const s = Math.sin(h.shake * 26) * h.shake;
      h.o.rotation.y = h.dir;
      h.o.rotation.x = s * (h.up ? 0.05 : 0.035);
      if (h.fall < 0) return true;
      h.fall += dt;
      if (h.up) {
        h.o.rotation.x = Math.min(1.5, 1.9 * h.fall ** 2.6);
        if (h.fall > 1.25) h.o.position.y -= dt * 1.6;
      } else {
        h.o.scale.multiplyScalar(Math.max(0, 1 - dt * 14));
      }
      if (h.fall < (h.up ? 2.1 : 0.3)) return true;
      h.o.removeFromParent();
      return false;
    });
  }
  /** Lights the crystals of a ruin that have been touched. */
  light(s: Site, on: number[]) {
    for (let i = 0; i < 4; i++) {
      const g = this.gems.get(siteKey(s) + i);
      g?.material.color.set(SYMBOLS[i].color).multiplyScalar(on.includes(i) ? 1.5 : 0.42);
      g?.scale.setScalar(on.includes(i) ? 1.35 : 1);
    }
  }
  /** The top of a mountain: a ring of stones, ropes with flags and a light that is seen from below. */
  private crown(rig: Rig, s: Site, y0: number) {
    const color = RANK_FLAGS[s.rank];
    const stone: Paint = { color: '#b9bccb', metal: 0 };
    const wood: Paint = { color: '#7c5a44', metal: 0 };
    const rng = new Rng(s.peak! * 7 + 3);
    rig.add('all', facet(new CylinderGeometry(3.1, 3.5, 0.5, 12)), stone, { p: [0, 0.05, 0] });
    rig.add('all', facet(new CylinderGeometry(1.15, 1.5, 0.9, 9)), stone, { p: [0, 0.6, 0] });
    for (let i = 0; i < 5; i++)
      rig.add('all', facet(new IcosahedronGeometry(1, 1)), stone, {
        p: [rng.range(-0.1, 0.1), 1.15 + i * 0.34, rng.range(-0.1, 0.1)],
        s: [0.78 - i * 0.13, 0.24 - i * 0.02, 0.7 - i * 0.12],
        r: [0, i * 1.3, 0.05 * (i % 2)],
      });
    for (let i = 0; i < 4; i++) {
      const a = s.face + 0.5 + (i * Math.PI) / 2;
      const [ux, uz] = [Math.sin(a), Math.cos(a)];
      const high = 3.6 + (i % 2) * 0.7;
      rig.add('all', facet(new CylinderGeometry(0.09, 0.13, high, 7)), wood, {
        p: [ux * 5.2, high / 2 - 0.1, uz * 5.2],
        r: [uz * 0.07, 0, -ux * 0.07],
      });
      // Flags on a rope that hangs from each post to the middle.
      for (let k = 0; k < 7; k++) {
        const t = (k + 0.5) / 7;
        const d = 5.1 - t * 4.7;
        const y = high - 0.2 + (3.1 - high) * t - Math.sin(t * Math.PI) * 0.75;
        rig.add(
          'all',
          new BoxGeometry(0.42, 0.44, 0.02),
          { color: [color, '#f4ead2', '#e8503f', '#4f8fe0'][k % 4], sway: 0.5 },
          { p: [ux * d, y - 0.24, uz * d], r: [0, a + Math.PI / 2, 0] },
        );
      }
      const line = [0, 0.25, 0.5, 0.75, 1].map((t): V3 => {
        const d = 5.1 - t * 4.7;
        return [ux * d, high - 0.2 + (3.1 - high) * t - Math.sin(t * Math.PI) * 0.75, uz * d];
      });
      rig.add('all', lock(line, 0.025, 0.02, 12, 4), wood);
    }
    const gem = new Mesh(
      new OctahedronGeometry(0.5),
      new MeshBasicMaterial({ fog: false, color: '#ffd97a' }),
    );
    gem.position.set(s.x, y0 + 3.9, s.z);
    gem.scale.y = 1.6;
    this.gems.set(siteKey(s), gem);
    this.stage.scene.add(gem);
  }
  private erect(s: Site): Rig {
    const land = LANDS[s.rank];
    const skin = new Skin('#ffe6a8', 0.004);
    skin.outdoors(this.sky.haze, true);
    skin.u.uKey.value.set(0.4, 0.75, 0.5);
    const rig = new Rig(skin);
    rig.bone('all', null, [0, 0, 0]);
    const y0 = heightAt(s.x, s.z);
    const P = (color: string, metal = 0): Paint => ({ color, metal });
    const [stone, wood] = ['#aeb2c4', '#7c5a44'];
    const box = (w: number, h: number, d: number) => facet(new BoxGeometry(w, h, d));
    if (s.kind === 'mirador') {
      rig.add(
        'all',
        facet(
          loft(
            [
              [-1, 2, 2],
              [1.4, 1.75, 1.75],
              [11, 1.2, 1.2],
            ],
            9,
            2,
          ),
        ),
        P(stone),
      );
      rig.add('all', facet(new CylinderGeometry(2.3, 1.5, 0.8, 9)), P(wood), { p: [0, 11.2, 0] });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        rig.add('all', box(0.22, 2.4, 0.22), P(wood), {
          p: [Math.sin(a) * 1.9, 12.7, Math.cos(a) * 1.9],
        });
        rig.add(
          'all',
          box(0.5, 0.9, 0.12),
          { color: '#ffe6a8', glow: 1, ink: false },
          { p: [Math.sin(a) * 1.45, 5 + (i % 3) * 1.6, Math.cos(a) * 1.45], r: [0, a, 0] },
        );
      }
      rig.add('all', facet(new ConeGeometry(2.9, 2.6, 9)), P('#e8503f'), { p: [0, 15.2, 0] });
      rig.add(
        'all',
        new OctahedronGeometry(0.75),
        { color: '#ffd257', glow: 1 },
        { p: [0, 12.9, 0], s: [0.8, 1.4, 0.8] },
      );
      rig.add('all', box(1.2, 2.2, 0.5), P(wood), {
        p: [Math.sin(s.face) * 1.75, 1, Math.cos(s.face) * 1.75],
        r: [0, s.face, 0],
      });
    } else if (s.kind === 'ruina') {
      rig.add('all', facet(new CylinderGeometry(6.2, 6.8, 1.4, 14)), P(land.path), {
        p: [0, -0.62, 0],
      });
      rig.add('all', facet(new CylinderGeometry(3.2, 3.4, 0.2, 14)), P(stone), { p: [0, 0.12, 0] });
      rig.add('all', box(1.1, 1.2, 0.5), P(stone), { p: [0, 0.6, 0], r: [0, s.face, 0] });
      rig.add(
        'all',
        box(0.9, 0.06, 0.6),
        { color: '#8ff0ff', glow: 1 },
        { p: [0, 1.25, 0], r: [0.3, s.face, 0] },
      );
      stonesOf(s).forEach((p, i) => {
        const [x, z] = [p.x - s.x, p.z - s.z];
        rig.add('all', box(1, 3, 0.7), P(stone), {
          p: [x, 1.4, z],
          r: [0.03, s.face + 0.9 + i * 1.5, 0.04 * (i - 1.5)],
        });
        const g = new Mesh(new OctahedronGeometry(0.42), new MeshBasicMaterial({ fog: false }));
        g.position.set(p.x, y0 + 3.6, p.z);
        this.gems.set(siteKey(s) + i, g);
        const l = label(SYMBOLS[i].name, SYMBOLS[i].color, 0.75);
        l.position.set(p.x, y0 + 4.4, p.z);
        this.names.push({ s: l, at: s });
        this.stage.scene.add(g, l);
      });
      // Broken columns, further out.
      for (let i = 0; i < 5; i++) {
        const a = s.face + i * 1.27;
        const h = 0.8 + ((i * 7) % 4) * 0.7;
        rig.add('all', facet(new CylinderGeometry(0.42, 0.5, h, 8)), P(stone), {
          p: [Math.sin(a) * 6, h / 2 - 0.1, Math.cos(a) * 6],
          r: [0.06 * i, 0, 0.05],
        });
      }
    } else if (s.kind === 'cumbre') {
      this.crown(rig, s, y0);
    } else {
      // A mouth in the rock: an arch of boulders, a mound behind it and what hangs in front.
      const [fx, fz] = [Math.sin(s.face), Math.cos(s.face)];
      const at = (side: number, y: number, out: number): V3 => [
        fx * out + fz * side,
        y,
        fz * out - fx * side,
      ];
      const t = CAVE_THEMES[s.rank];
      const wall = s.peak === undefined ? t.wall : ROCKS[s.rank];
      const rng = new Rng(s.rank * 31 + (s.n ?? 0) + 5);
      const rock = (p: V3, w: V3, i: number) =>
        rig.add('all', facet(new IcosahedronGeometry(1, 2)), P(shade(wall, 0.86 + (i % 4) * 0.1)), {
          p,
          s: w,
          r: [i * 1.3, s.face + i * 0.7, 0],
        });
      rock(at(0, 1.3, -1.9), [3.3, 2.9, 2.5], 1);
      rock(at(-2.1, 0.7, -1), [2, 2.1, 1.9], 2);
      rock(at(2.1, 0.8, -1), [2.1, 2.3, 1.9], 3);
      for (let i = 0; i < 9; i++) {
        const a = -0.35 + (i / 8) * 3.84;
        const k = rng.range(0.55, 0.85);
        rock(at(Math.cos(a) * 1.85, 0.95 + Math.sin(a) * 1.75, 1.15), [k, k * 0.9, k * 1.1], i + 4);
      }
      rig.add(
        'all',
        new CircleGeometry(1.5, 22),
        { color: '#05060c', ink: false },
        { p: at(0, 1.15, 1.5), r: [0, s.face, 0], s: [1, 1.12, 1] },
      );
      // The tunnel goes on, and something shines at the end of it.
      const depth = [shade(wall, 0.1), shade(wall, 0.2), shade(t.lamp, 0.1), shade(t.lamp, 0.3)];
      depth.forEach((color, i) => {
        const r = 1.16 - i * 0.28;
        rig.add(
          'all',
          new CircleGeometry(r, 18),
          { color, glow: i > 1 ? 0.8 : 0.4, ink: false },
          {
            p: at((i % 2 ? -1 : 1) * i * 0.05, r * 0.96 + i * 0.05, 1.52 + i * 0.02),
            r: [0, s.face, 0],
          },
        );
      });
      for (let i = 0; i < 9; i++) {
        const x = -1.15 + i * 0.29;
        const top = 2.35 - x * x * 0.42;
        const l = rng.range(0.35, 1);
        rig.add(
          'all',
          lock(
            [at(x, top + 0.25, 1.5), at(x, top - l * 0.5, 1.72), at(x + 0.05, top - l, 1.62)],
            0.07,
            0.02,
            7,
            4,
          ),
          { color: shade(t.moss!, 0.75 + (i % 3) * 0.2), sway: 0.4 },
        );
      }
      for (let i = 0; i < 7; i++) {
        const [x, z] = [rng.range(-2.6, 2.6), rng.range(-2.6, 0.6)];
        const y = 3.9 - Math.abs(x) * 0.62 - Math.abs(z + 1.2) * 0.42;
        rig.add(
          'all',
          facet(new IcosahedronGeometry(1, 1)),
          P(shade(t.moss!, 0.85 + (i % 3) * 0.14)),
          {
            p: at(x, y, z),
            s: [0.85, 0.3, 0.75],
            r: [0.1, i, -x * 0.12],
          },
        );
      }
      // Two lanterns of stone show from below that there is a way in.
      if (s.peak !== undefined)
        for (const k of [-1, 1]) {
          const post = (g: BufferGeometry, p: Paint, y: number, w: V3 = [1, 1, 1]) =>
            rig.add('all', facet(g), p, { p: at(k * 2.55, y, 2.5), s: w, r: [0, s.face, 0] });
          post(new CylinderGeometry(0.34, 0.42, 0.3, 6), P('#a9acba'), 0.12);
          post(new CylinderGeometry(0.15, 0.2, 1.1, 6), P('#a9acba'), 0.75);
          post(new BoxGeometry(0.42, 0.4, 0.42), { color: '#ffd98a', glow: 1, ink: false }, 1.45);
          for (const [i, j] of [
            [-1, -1],
            [-1, 1],
            [1, -1],
            [1, 1],
          ])
            // prettier-ignore
            rig.add('all', box(0.07, 0.44, 0.07), P('#8d90a0'), {
              p: at(k * 2.55 + i * 0.21, 1.45, 2.5 + j * 0.21),
              r: [0, s.face, 0],
            });
          post(new ConeGeometry(0.52, 0.42, 4), P('#8d90a0'), 1.84);
        }
      for (const k of [-1, 1])
        for (let i = 0; i < 4; i++)
          rig.add(
            'all',
            facet(
              loft(
                [
                  [-0.2, 0.09, 0.09],
                  [0.55 - i * 0.08, 0.13 - i * 0.015, 0.13 - i * 0.015],
                  [0.95 - i * 0.14, 0.01, 0.01],
                ],
                6,
                1,
              ),
            ),
            { color: i % 2 ? shade(t.lamp, 0.8) : t.lamp, glow: 0.6 },
            {
              p: at(k * (2.15 + i * 0.17), 0, 2 - i * 0.22),
              r: [0.25 * (i - 1), 0, -k * 0.22 * i],
            },
          );
    }
    rig.bake();
    rig.root.position.set(s.x, y0, s.z);
    if (s.kind === 'cueva' && s.peak !== undefined) rig.root.scale.setScalar(GRAND);
    this.stage.scene.add(rig.root);
    if (s.kind === 'ruina') this.light(s, []);
    return rig;
  }

  /** Rifts still open, each with its column of light. */
  setRifts(list: Rift[]) {
    for (const r of list) {
      if (this.rifts.has(r.key)) continue;
      const g = this.tear(RANK_COLORS[r.rank]);
      g.position.set(r.x, heightAt(r.x, r.z), r.z);
      this.stage.scene.add(g);
      this.rifts.set(r.key, g);
    }
    for (const [k, g] of this.rifts)
      if (!list.some((r) => r.key === k)) {
        const gone = (g.getObjectByName('door') as Mesh).material as ShaderMaterial;
        this.swirl.splice(this.swirl.indexOf(gone), 1);
        gone.dispose();
        g.removeFromParent();
        this.rifts.delete(k);
      }
  }
  private tear(rank: string): Group {
    const g = new Group();
    const mat = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      uniforms: {
        t: { value: 0 },
        o: { value: 1 },
        c: { value: new Color('#2f8bff') },
        e: { value: new Color(rank) },
      },
      vertexShader: `varying vec2 u; void main(){ u=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `uniform float t,o; uniform vec3 c,e; varying vec2 u;
void main(){
  float r=length(u),a=atan(u.y,u.x);
  float edge=.86+.06*sin(a*7.+t*2.)+.04*sin(a*13.-t*3.);
  if(r>edge+.1) discard;
  float s=sin(a*3.+log(r+.04)*7.-t*2.6),k=smoothstep(-.1,.25,s)+smoothstep(.55,.7,s);
  vec3 q=mix(c*.10,c,k*.5)+vec3(.55,.8,1.)*smoothstep(.32,.0,r);
  float rim=smoothstep(edge-.16,edge-.05,r);
  q=mix(q,e*1.15+.15,rim);
  gl_FragColor=vec4(q,smoothstep(edge+.1,edge,r)*o);
}`,
    });
    this.swirl.push(mat);
    const door = new Mesh(new PlaneGeometry(3.4, 5), mat);
    door.position.y = 2.6;
    door.name = 'door';
    const beam = new Mesh(
      new CylinderGeometry(1.1, 1.5, 90, 16, 1, true),
      new MeshBasicMaterial({
        color: rank,
        transparent: true,
        opacity: 0.34,
        blending: AdditiveBlending,
        depthWrite: false,
        side: DoubleSide,
        fog: false,
      }),
    );
    beam.position.y = 45;
    beam.name = 'beam';
    const seal = new Mesh(
      new PlaneGeometry(7, 7),
      new MeshBasicMaterial({
        map: sigil(),
        color: rank,
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    );
    seal.rotation.x = -Math.PI / 2;
    seal.position.y = 0.3;
    seal.name = 'seal';
    g.add(door, beam, seal);
    return g;
  }

  /** `at` is the hunter; `ms`, the time that may go in making heavy things in this frame. */
  update(dt: number, at: At, ms: number) {
    // One at a time: the next one waits for its turn.
    let build = ms > 0 && !this.toil.busy;
    this.time += dt;
    this.work(dt);
    const rank = landAt(at.x, at.z);
    this.sky.high = this.stage.camera.position.y - heightAt(at.x, at.z);
    this.sky.update(dt, rank);
    const sea = this.water.material.uniforms;
    sea['t'].value = this.time;
    // Under the volcano it is not water what flows.
    sea['fire'].value = rank === 4 || rank === CRATER ? 1 : 0;
    this.pool.lerp(new Color(LANDS[rank].water), 1 - Math.exp(-dt * 1.5));
    sea['deep'].value.copy(this.pool);
    this.swirl.forEach((m) => (m.uniforms['t'].value = this.time));
    const cam = this.stage.camera.position;
    const eye = Math.hypot(cam.x - at.x, cam.y - heightAt(at.x, at.z) - 1, cam.z - at.z);
    this.garden.clear(eye);
    const hero = Math.hypot(cam.x - at.x, cam.z - at.z);
    for (const g of this.rifts.values()) {
      const door = g.getObjectByName('door') as Mesh;
      // One standing between the camera and the hunter turns to glass.
      const far = Math.hypot(cam.x - g.position.x, cam.z - g.position.z);
      const front = far < hero + 0.3 ? 0.16 : 1;
      const o = (door.material as ShaderMaterial).uniforms['o'];
      o.value += (front - o.value) * Math.min(1, dt * 8);
      // The column shows the way from afar, and would only dazzle up close.
      const gap = Math.hypot(at.x - g.position.x, at.z - g.position.z);
      const beam = g.getObjectByName('beam') as Mesh;
      (beam.material as MeshBasicMaterial).opacity =
        0.03 + 0.25 * Math.max(0, Math.min(1, (gap - 8) / 40));
      door.rotation.y = Math.atan2(cam.x - g.position.x, cam.z - g.position.z);
      g.getObjectByName('seal')!.rotation.z = this.time * 0.4;
    }
    const q = QUALITY[level()];
    this.garden.stand(at.x, at.z);
    this.lay(at, this.land.size ? 2 : 999);
    // Only what is in view is planted, with room to spare on both sides, and what is at hand.
    const lens = this.stage.camera;
    const dir = lens.getWorldDirection(this.sight);
    const way = Math.atan2(dir.x, dir.z);
    const apart = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
    const wide = Math.atan(Math.tan((lens.fov * Math.PI) / 360) * lens.aspect) + 0.62;
    const seen = (p: At) =>
      Math.hypot(p.x - at.x, p.z - at.z) < 13 ||
      Math.hypot(p.x - cam.x, p.z - cam.z) < 9 ||
      apart(Math.atan2(p.x - cam.x, p.z - cam.z), way) < wide;
    if (
      Math.hypot(at.x - this.planted.x, at.z - this.planted.z) > 3 ||
      apart(way, this.way) > 0.3
    ) {
      // Something cut down has to go at once; the rest can take its time.
      const now = this.planted.x > 1e8;
      if (now || !this.sowing) {
        this.sowing = this.sow({ ...at }, seen);
        this.planted = { ...at };
        this.way = way;
      }
      if (now) while (!this.sowing!.next().done);
      if (now) this.sowing = undefined;
    }
    const end = performance.now() + 2;
    while (this.sowing && performance.now() < end)
      if (this.sowing.next().done) this.sowing = undefined;
    // Nothing appears at once: it comes out of the haze dot by dot.
    const edge = q.land - 12;
    for (const p of this.spots) {
      const far = Math.hypot(p.s.x - at.x, p.s.z - at.z);
      if (!p.rig && build && far < edge) {
        const rig = (p.rig = patiently(() => this.erect(p.s)));
        this.toil.add(this.finish(rig));
        rig.skin.u.uShade.value = 0.5;
        build = false;
      }
      if (!p.rig) continue;
      this.reveal(p.rig, far, edge, dt);
      p.rig.skin.u.uTime.value = this.time;
      p.rig.skin.u.uHole.value = eye;
    }
    for (const p of this.tents) {
      const far = Math.hypot(p.c.x - at.x, p.c.z - at.z);
      if (!p.rig && build && far < edge) {
        const rig = (p.rig = patiently(() => buildCamp(p.c, this.sky.haze)));
        this.toil.add(this.finish(rig));
        rig.skin.u.uShade.value = 0.6;
        this.stage.scene.add(rig.root);
        build = false;
      } else if (p.rig && far > edge + 60) {
        p.rig.dispose();
        p.rig = undefined;
      }
      if (!p.rig) continue;
      this.reveal(p.rig, far, edge, dt);
      p.rig.skin.u.uTime.value = this.time;
      p.rig.skin.u.uHole.value = eye;
      const f = p.rig.bones['fire'];
      f.scale.set(1, 1 + Math.sin(this.time * 9) * 0.12 + Math.sin(this.time * 15) * 0.08, 1);
      f.rotation.y = this.time * 1.4;
    }
    {
      const far = Math.hypot(FARM.x - at.x, FARM.z - at.z);
      if (!this.farm && build && far < edge + FARM.r) {
        this.toil.add(this.settle());
        build = false;
      }
      if (this.farm?.up) {
        const { rig } = this.farm;
        this.reveal(rig, far - FARM.r * 0.7, edge, dt);
        for (const k in rig.bones)
          if (k.startsWith('sail')) rig.bones[k].rotation.z = -this.time * 0.55 * WIND.value.y;
        rig.skin.u.uTime.value = this.time;
        rig.skin.u.uHole.value = eye;
      }
      this.home.update(dt, at, this.life, skyNow());
    }
    for (const n of this.names) {
      const far = Math.hypot(n.at.x - at.x, n.at.z - at.z);
      n.s.visible = far < 14;
      n.s.material.opacity = Math.min(1, (14 - far) / 3);
    }
    for (const g of this.gems.values()) g.rotation.y = this.time * 0.8;
    TOWNS.forEach((t, i) => {
      const s = this.towns[i];
      const far = Math.hypot(t.x - at.x, t.z - at.z);
      if (!s.rig && build && far < edge + t.r) {
        this.toil.add(this.raise(i));
        build = false;
      }
      // Whoever arrives by crystal has to find it there.
      if (far < t.r + 12 && !s.up) ms = 1e4;
      if (!s.rig || !s.up) return;
      this.reveal(s.rig, far - t.r * 0.7, edge, dt);
      for (const k in s.rig.bones)
        if (k.startsWith('sail')) s.rig.bones[k].rotation.z = -this.time * 0.55 * WIND.value.y;
      s.rig.skin.u.uTime.value = this.time;
      s.rig.skin.u.uHole.value = eye;
      s.seal!.rotation.z = this.time * 0.25;
      this.thin(s.rig, t, at);
      s.signs.forEach((x) => {
        x.visible = far < 45;
        x.material.opacity = Math.min(1, (45 - far) / 8);
      });
    });
    if (ms) this.toil.run(ms);
    this.settled = build && !this.toil.busy;
  }
  /** Far away only what is big enough is drawn: the rest is behind it anyway. */
  private thin(rig: Rig, t: At, at: At) {
    const k = QUALITY[level()].land / 8.5;
    for (const o of rig.bones['all'].children) {
      const g = ((o as Mesh).geometry ?? (o.children[0] as Mesh)?.geometry) as BufferGeometry;
      if (!g) continue;
      const b = g.boundingSphere ?? (g.computeBoundingSphere(), g.boundingSphere!);
      // The middle of a house is that of its walls: how it is turned hardly matters.
      const c = (o as Mesh).geometry ? b.center : o.position;
      const far = Math.hypot(t.x + c.x - at.x, t.z + c.z - at.z);
      o.visible = far < Math.max(26, b.radius * k);
    }
  }
  /** Nothing in sight is missing. */
  settled = false;
  /** How many things in sight are still to be built. */
  left(at: At): number {
    const edge = QUALITY[level()].land - 12;
    const near = (p: At, more = 0) => Math.hypot(p.x - at.x, p.z - at.z) < edge + more;
    return (
      this.spots.filter((p) => !p.rig && near(p.s)).length +
      this.tents.filter((p) => !p.rig && near(p.c)).length +
      TOWNS.filter((t, i) => !this.towns[i].up && near(t, t.r)).length
    );
  }
  private reveal(rig: Rig, far: number, edge: number, dt: number) {
    const u = rig.skin.u.uFade;
    rig.root.visible = far < edge + 8;
    const want = Math.max(0, Math.min(1, (edge + 6 - far) / 14));
    u.value = far < 30 ? 1 : Math.min(want, u.value + dt * 1.4);
  }
  private sowing?: Generator<void>;
  /** Looks over the land by strips, and then plants what is to be seen. */
  private *sow(at: At, seen: (p: At) => boolean): Generator<void> {
    const q = QUALITY[level()];
    const reach = q.sight + 3;
    const held = new Set(this.held.map((h) => h.key));
    const list: Parameters<Garden['plant']>[0] = [];
    const N = Math.ceil((reach * 2) / CELL);
    for (let a = 0; a <= N; a++) {
      const i = Math.floor((at.x - reach) / CELL) + a;
      for (let j = Math.floor((at.z - reach) / CELL); j <= (at.z + reach) / CELL; j++) {
        // Where nobody looks nothing is needed.
        const spot = { x: (i + 0.5) * CELL, z: (j + 0.5) * CELL };
        const gap = Math.hypot(spot.x - at.x, spot.z - at.z);
        if (gap > reach + CELL || (gap > 20 && !seen(spot))) continue;
        const p = propIn(i, j);
        if (!p) continue;
        const far = Math.hypot(p.x - at.x, p.z - at.z);
        // Bushes are too small to be seen from afar.
        if (far > reach || (p.kind === 'mata' && far > Math.min(90, q.sight))) continue;
        if (BUILT.over.has(p.key)) continue;
        const gone = GONE.has(p.key);
        if (!gone && held.has(p.key)) continue;
        const it = { ...p, y: heightAt(p.x, p.z) - 0.06 };
        const stump = stuffOf(p) === 'madera' ? 'x:tocon' : 'x:cascote';
        // While one shape gives way to the other, both are there.
        if (far < q.detail + 4) list.push({ ...it, bed: gone ? stump : rowOf(p, false) });
        if (far > q.detail - 9) list.push({ ...it, bed: gone ? stump : rowOf(p, true) });
      }
      if (a % 4 === 3) yield;
    }
    for (const l of this.litter)
      if (!held.has(l.key))
        list.push({
          ...l,
          y: l.bed === 'x:pesca' ? WATER + 0.05 : heightAt(l.x, l.z),
          size: 1,
          turn: l.seed % 6,
        });
    yield;
    yield* this.garden.planting(list);
  }
  /** Works on something until it can be seen. */
  *finish(rig: Rig): Generator<void> {
    rig.skin.u.uFade.value = 0;
    yield* rig.toil();
    casts(rig.root, rig.skin.ink);
    rig.skin.u.uFade.value = 0;
  }
  private *settle(): Generator<void> {
    const { rig, work } = buildFarm(this.sky.haze);
    this.farm = { rig };
    rig.root.position.set(FARM.x, heightAt(FARM.x, FARM.z), FARM.z);
    yield* work();
    casts(rig.root, rig.skin.ink);
    rig.skin.u.uFade.value = 0;
    this.farm.up = true;
    this.stage.scene.add(rig.root);
  }
  private *raise(i: number): Generator<void> {
    const t = TOWNS[i];
    const style = STYLES[i];
    const s = this.towns[i];
    const { rig, work } = buildTown(t, style, this.sky.haze);
    s.rig = rig;
    rig.skin.u.uShade.value = 0.5;
    rig.root.position.set(t.x, 0, t.z);
    yield* work();
    const square = new Group();
    square.position.set(t.x, 0, t.z);
    yield* pavement(t, style, (map) => pavedOf({ value: map }, this.sky.haze, AIR, TONE), square);
    casts(rig.root, rig.skin.ink);
    rig.skin.u.uFade.value = 0;
    s.up = true;
    this.stage.scene.add(rig.root);
    s.seal = new Mesh(
      new PlaneGeometry(7, 7),
      new MeshBasicMaterial({
        map: sigil(),
        color: '#4fc4ff',
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    );
    s.seal.rotation.x = -Math.PI / 2;
    s.seal.position.set(t.x, 0.07, t.z);
    this.stage.scene.add(square, s.seal);
    for (const h of t.houses) {
      const sign = SIGNS[h.kind];
      if (!sign) continue;
      const l = label(...sign);
      l.position.set(h.x, SIZES[h.kind][2] + 0.6, h.z);
      this.stage.scene.add(l);
      s.signs.push(l);
    }
  }
  /** Back from another screen, which is seen in plain light. */
  wake() {
    this.sky.fresh = true;
  }
  /** Soft light on the ground, for chests and the like. */
  dispose() {
    this.shade?.dispose();
    this.meadow?.dispose();
    this.sky.dispose();
    this.garden.dispose();
    this.range.dispose();
    this.home.dispose();
    this.farm?.rig.dispose();
    this.land.forEach((l) => l.m.geometry.dispose());
    this.tents.forEach((p) => p.rig?.dispose());
    this.spots.forEach((p) => p.rig?.dispose());
    this.towns.forEach((t) => t.rig?.dispose());
  }
}

/** The whole world seen from above, painted once for the map screen. */
export function chartOf(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const img = g.createImageData(size, size);
  const tones = LANDS.map((l) =>
    [l.ground, l.shade, l.path, l.water].map((h) =>
      [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)),
    ),
  );
  // Borders are looked up every few points; the rest, in each.
  const Q = 3;
  const wide = Math.ceil(size / Q);
  const zone = Array.from({ length: wide * wide }, (_, k) =>
    landAt(
      (((k % wide) * Q) / size - 0.5) * SPAN,
      ((Math.floor(k / wide) * Q) / size - 0.5) * SPAN,
    ),
  );
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const [x, z] = [(i / size - 0.5) * SPAN, (j / size - 0.5) * SPAN];
      const far = Math.hypot(x, z);
      if (far > EDGE + 12) continue;
      const t = tones[zone[Math.floor(j / Q) * wide + Math.floor(i / Q)]];
      const h = heightAt(x, z);
      const lit = heightAt(x - 2, z - 2) < h - 0.05;
      const p =
        far > EDGE + 1
          ? [70, 66, 92]
          : h < WATER
            ? t[3]
            : roadGap(x, z) < 3.4
              ? t[2]
              : t[lit ? 0 : 1];
      img.data.set([...p, 255], (j * size + i) * 4);
    }
  g.putImageData(img, 0, 0);
  return c;
}
