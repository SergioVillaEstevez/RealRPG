import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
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
  Points,
  RepeatWrapping,
  ShaderMaterial,
  Sprite,
  SpriteMaterial,
  Texture,
  TorusGeometry,
  Vector3,
} from 'three';
import { CAVE_THEMES, grow, pools, shafts, vein } from './cavern';
import { lampLit } from './nature';
import { Layout, tileAt } from '../core/dungeon';
import { Rng } from '../core/rng';
import { facet, loft, Paint, Rig, Skin, spike, V3 } from './kit';
import { dot, paint, sigil, Stage } from './stage';

export interface Theme {
  /** Light of torches or crystals, and of everything magical in the place. */
  lamp: string;
  floor: string;
  wall: string;
  trim: string;
  dark: string;
  /** Rough rock, or walls laid by someone. */
  rough: boolean;
  torch: boolean;
  clutter: 'huesos' | 'hielo' | 'barriles' | 'tumbas' | 'lava' | 'esquirlas' | 'gruta';
  /** What covers the floor of a cave, and the caps of its mushrooms. */
  moss?: string;
  cap?: string;
}
export const THEMES: Theme[] = [
  {
    lamp: '#ffab52',
    floor: '#8a7668',
    wall: '#7d6a72',
    trim: '#c9a98c',
    dark: '#0b0811',
    rough: true,
    torch: true,
    clutter: 'huesos',
  },
  {
    lamp: '#6fdcff',
    floor: '#a9c6de',
    wall: '#7ba0cd',
    trim: '#eefaff',
    dark: '#070d1c',
    rough: true,
    torch: false,
    clutter: 'hielo',
  },
  {
    lamp: '#ff8038',
    floor: '#86707a',
    wall: '#96565c',
    trim: '#e0a07a',
    dark: '#10060b',
    rough: false,
    torch: true,
    clutter: 'barriles',
  },
  {
    lamp: '#58ff9d',
    floor: '#73867e',
    wall: '#5d7a72',
    trim: '#b4e6c8',
    dark: '#050f0d',
    rough: false,
    torch: true,
    clutter: 'tumbas',
  },
  {
    lamp: '#ff5a26',
    floor: '#6e5552',
    wall: '#75504a',
    trim: '#f0915c',
    dark: '#110504',
    rough: true,
    torch: false,
    clutter: 'lava',
  },
  {
    lamp: '#a87bff',
    floor: '#71679c',
    wall: '#5f5494',
    trim: '#cdb8ff',
    dark: '#08051a',
    rough: false,
    torch: false,
    clutter: 'esquirlas',
  },
];

const HIGH = 2.7;
const LOW = 0.32;
const noise = (x: number, y: number, z: number) => {
  const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453;
  return s - Math.floor(s) - 0.5;
};

/** Grey drawing that the colours of the theme multiply. It repeats every four metres. */
export function surface(rough: boolean, seed: number): CanvasTexture {
  const rng = new Rng(seed);
  const t = paint(512, (g) => {
    g.fillStyle = '#d9d9d9';
    g.fillRect(0, 0, 512, 512);
    g.lineJoin = g.lineCap = 'round';
    // Drawn again on the other sides, so the joins do not show.
    const wrap = (f: () => void) => {
      for (const x of [-512, 0, 512])
        for (const y of [-512, 0, 512]) {
          g.save();
          g.translate(x, y);
          f();
          g.restore();
        }
    };
    if (rough) {
      for (let i = 0; i < 46; i++) {
        const [x, y, r] = [rng.range(0, 512), rng.range(0, 512), rng.range(26, 74)];
        const n = rng.int(5, 7);
        const pts = Array.from({ length: n }, (_, k) => {
          const a = (k / n) * Math.PI * 2;
          const q = r * rng.range(0.7, 1.1);
          return [x + Math.cos(a) * q * 1.25, y + Math.sin(a) * q * 0.8];
        });
        const v = rng.int(196, 240);
        wrap(() => {
          g.beginPath();
          pts.forEach(([a, b]) => g.lineTo(a, b));
          g.closePath();
          g.fillStyle = `rgb(${v},${v},${v})`;
          g.fill();
          g.lineWidth = 3.5;
          g.strokeStyle = 'rgba(48,42,58,.75)';
          g.stroke();
          // Lit upper edge.
          g.beginPath();
          for (let k = Math.ceil(n / 2) + 1; k < n; k++)
            g.lineTo(pts[k][0] * 0.94 + x * 0.06, pts[k][1] * 0.94 + y * 0.06);
          g.lineWidth = 3;
          g.strokeStyle = 'rgba(255,255,255,.8)';
          g.stroke();
        });
      }
    } else {
      for (let row = 0; row < 8; row++)
        for (let k = 0; k < 4; k++) {
          const [x, y] = [k * 128 + (row % 2) * 64, row * 64];
          const v = rng.int(188, 242);
          const crack = rng.next() < 0.3 ? [rng.range(20, 100), rng.range(-14, 14)] : null;
          wrap(() => {
            g.fillStyle = '#4a4356';
            g.fillRect(x, y, 128, 64);
            g.fillStyle = `rgb(${v},${v},${v})`;
            g.fillRect(x + 3, y + 3, 122, 58);
            g.fillStyle = 'rgba(255,255,255,.75)';
            g.fillRect(x + 5, y + 5, 118, 3);
            g.fillStyle = 'rgba(60,50,80,.22)';
            g.fillRect(x + 3, y + 48, 122, 13);
            if (crack) {
              g.beginPath();
              g.moveTo(x + crack[0], y + 4);
              g.lineTo(x + crack[0] + crack[1], y + 24);
              g.lineTo(x + crack[0] - crack[1] * 0.4, y + 44);
              g.lineWidth = 3;
              g.strokeStyle = 'rgba(48,42,58,.7)';
              g.stroke();
            }
          });
        }
    }
  });
  t.wrapS = t.wrapT = RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/** Loose quads with their light painted on every corner. */
class Soup {
  private readonly pos: number[] = [];
  private readonly uv: number[] = [];
  private readonly col: number[] = [];
  quad(p: V3[], uv: [number, number][], tint: (p: V3) => Color) {
    const c = p.map(tint);
    for (const i of [0, 1, 2, 0, 2, 3]) {
      this.pos.push(...p[i]);
      this.uv.push(...uv[i]);
      this.col.push(c[i].r, c[i].g, c[i].b);
    }
  }
  mesh(map?: Texture): Mesh {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('uv', new BufferAttribute(new Float32Array(this.uv), 2));
    g.setAttribute('color', new BufferAttribute(new Float32Array(this.col), 3));
    return new Mesh(
      g,
      lampLit(new MeshBasicMaterial({ map: map ?? null, vertexColors: true, side: DoubleSide })),
    );
  }
}

interface Lamp {
  p: V3;
  power: number;
  /** Torch or crystal on the wall; the others only give light. */
  wall: boolean;
}

/** Rooms, corridors and everything standing in them. Creatures belong to the screen. */
export class DungeonWorld {
  private readonly theme: Theme;
  private readonly lamps: Lamp[] = [];
  private readonly rigs: Rig[] = [];
  private readonly chests: { rig: Rig; open: number; goal: number; halo: Mesh }[] = [];
  private readonly door: { rig: Rig; open: number; goal: number };
  private readonly portals: Mesh[] = [];
  private readonly fires: ShaderMaterial;
  private readonly water: Mesh;
  private readonly way: Group;
  private readonly alive: ShaderMaterial[] = [];
  private readonly ores: Rig[] = [];
  private time = 0;

  constructor(
    private readonly stage: Stage,
    private readonly map: Layout,
    rank: number,
    seed: number,
  ) {
    const t = (this.theme = (map.cave ? CAVE_THEMES : THEMES)[rank]);
    stage.scene.background = new Color(t.dark);
    stage.scene.fog = new FogExp2(t.dark, 0.03);
    this.hang();
    this.shell(seed);
    this.furnish(new Rng(seed ^ 0x3c6ef372));
    this.fires = this.flames();
    for (const c of map.chests) this.chests.push(this.chest(c));
    this.door = { rig: this.gate(), open: 0, goal: 0 };
    this.water = new Mesh(
      new CylinderGeometry(0.76, 0.76, 0.02, 10),
      new MeshBasicMaterial({ color: '#1fa3dd' }),
    );
    this.water.position.set(map.spring.x, 0.575, map.spring.z);
    stage.scene.add(this.water);
    this.circle(map.exit.x, map.exit.z, '#7fc4ff');
    this.way = this.circle(map.portal.x, map.portal.z, '#ffd257');
    this.way.visible = false;
    if (map.cave) {
      this.alive.push(pools(stage, map, t, rank === 4), ...shafts(stage, map, t, seed));
      for (const v of map.veins!) {
        const rig = this.rig();
        rig.bone('all', null, [0, 0, 0]);
        vein((g, p, at, r, s) => rig.add('all', g, p, { p: at, r, s }), t, v.rare, v.seed);
        rig.bake();
        rig.root.position.set(v.x, 0, v.z);
        stage.scene.add(rig.root);
        this.ores.push(rig);
      }
      this.door.rig.root.visible = false;
    }
    if (map.bare) this.door.rig.root.visible = this.water.visible = false;
  }

  /* ---------- state ---------- */
  setChest(i: number, open: boolean, now = false) {
    const c = this.chests[i];
    c.goal = open ? 1 : 0;
    if (now) c.open = c.goal;
  }
  setDoor(open: boolean, now = false) {
    this.door.goal = open ? 1 : 0;
    if (now) this.door.open = this.door.goal;
  }
  setSpring(full: boolean) {
    this.water.visible = full;
  }
  setVein(i: number, whole: boolean) {
    this.ores[i].root.visible = whole;
  }
  setPortal(on: boolean) {
    this.way.visible = on;
  }

  update(dt: number) {
    this.time += dt;
    for (const m of [this.fires, ...this.alive]) m.uniforms['t'].value = this.time;
    this.portals.forEach((p) => (p.rotation.z += dt * 0.5));
    this.water.scale.setScalar(1 + Math.sin(this.time * 2.2) * 0.03);
    const go = (v: number, goal: number, speed: number) =>
      v + Math.sign(goal - v) * Math.min(Math.abs(goal - v), dt * speed);
    for (const c of this.chests) {
      c.open = go(c.open, c.goal, 2.6);
      const k = 1 - (1 - c.open) ** 3;
      c.rig.bones['lid'].rotation.x = -1.9 * k;
      c.halo.visible = c.goal === 0;
      (c.halo.material as MeshBasicMaterial).opacity = 0.35 + Math.sin(this.time * 3) * 0.12;
    }
    const d = this.door;
    d.open = go(d.open, d.goal, 0.7);
    d.rig.bones['left'].position.x = -0.8 - d.open * 1.55;
    d.rig.bones['right'].position.x = 0.8 + d.open * 1.55;
    for (const leaf of ['left', 'right']) d.rig.bones[leaf].visible = d.open < 1;
    d.rig.skin.u.uTime.value = this.time;
  }
  dispose() {
    this.rigs.forEach((r) => r.dispose());
  }

  /* ---------- light ---------- */
  private hang() {
    const l = this.map;
    if (l.cave) {
      for (const r of l.rooms) {
        // Crystals on the walls at the back, wherever these are.
        for (const s of [-0.5, 0.5]) {
          const x = Math.round(r.x + s * r.half);
          let z = r.z;
          while (tileAt(l, x, z)) z--;
          if (z < r.z) this.lamps.push({ p: [x, 1.5, z + 0.62], power: 0.95, wall: true });
        }
        this.lamps.push({ p: [r.x, 1.8, r.z + 1], power: 0.62, wall: false });
        this.lamps.push({ p: [r.x, 1.2, r.z + r.half - 1], power: 0.4, wall: false });
      }
      // The tunnels keep a little light, enough not to walk blind.
      for (let z = 3; z < l.depth; z += 5)
        for (let x = 3; x < l.width; x += 5)
          if (tileAt(l, x, z) === 2) this.lamps.push({ p: [x, 1.2, z], power: 0.42, wall: false });
      return;
    }
    for (const r of l.rooms) {
      const i = r.half - (r.half === 5 ? 2 : 1);
      for (const s of [-1, 1]) {
        let z = r.z;
        while (tileAt(l, r.x + s * i, z)) z--;
        this.lamps.push({ p: [r.x + s * i, 1.75, z + 0.62], power: 1, wall: true });
        this.lamps.push({
          p: [r.x + s * (r.half - 0.5), 1, r.z + r.half - 1.5],
          power: 0.55,
          wall: false,
        });
      }
      // Large rooms would be black in the middle.
      if (r.half > 3) this.lamps.push({ p: [r.x, 1.5, r.z], power: 0.5, wall: false });
    }
    this.lamps.push({ p: [l.door.x, 1.6, l.door.z + 1], power: 0.8, wall: false });
  }
  private readonly lit = new Color();
  private readonly dirt = new Color();
  /** Colour of a surface once the lamps nearby have painted it. */
  private light(base: Color, x: number, y: number, z: number, k = 1): Color {
    const lamp = this.lit.set(this.theme.lamp);
    let sum = 0;
    for (const { p, power } of this.lamps) {
      const d = Math.hypot(x - p[0], (y - p[1]) * 0.8, z - p[2]);
      if (d < 6.5) sum += (1 - d / 6.5) ** 2 * power;
    }
    sum = Math.min(1.25, sum * 1.25);
    // Shadows go to cool violet instead of grey.
    const [ar, ag, ab] = this.map.cave ? [0.25, 0.27, 0.36] : [0.3, 0.27, 0.42];
    return new Color(
      base.r * k * (ar + sum * (0.35 + lamp.r * 0.85)),
      base.g * k * (ag + sum * (0.35 + lamp.g * 0.85)),
      base.b * k * (ab + sum * (0.35 + lamp.b * 0.85)),
    );
  }

  /* ---------- floor and walls ---------- */
  private shell(seed: number) {
    const l = this.map;
    const t = this.theme;
    const [floor, walls, edges] = [new Soup(), new Soup(), new Soup()];
    const ground = new Color(t.floor);
    const stone = new Color(t.wall);
    const trim = new Color(t.trim);
    const moss = new Color(t.moss ?? t.floor);
    const patch = (x: number, z: number) => {
      const v = Math.sin(x * 0.43 + Math.sin(z * 0.31) * 2) * Math.sin(z * 0.37 + x * 0.12);
      return Math.max(0, Math.min(0.8, v * 1.3 + 0.12));
    };
    const at = (x: number, z: number) => tileAt(l, x, z);
    const touches = (x: number, z: number, r: number) => {
      for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) if (at(x + i, z + j)) return true;
      return false;
    };
    // Walls between the camera and the floor stay low, or they would hide the hunter.
    const height = (x: number, z: number) => {
      if (at(x, z) || !touches(x, z, 2)) return 0;
      for (let k = 1; k <= 3; k++) if (at(x, z - k)) return LOW;
      return at(x - 1, z - 1) || at(x + 1, z - 1) ? LOW : HIGH;
    };
    // Corners of a cave are cut, so that its walls go round instead of in steps.
    const cut = (x: number, z: number): [number, number] => {
      if (!l.cave) return [x, z];
      const four = [-0.5, 0.5].flatMap((i) => [-0.5, 0.5].map((j) => [i, j]));
      const open = four.filter(([i, j]) => at(x + i, z + j));
      const odd =
        open.length === 1
          ? open[0]
          : open.length === 3
            ? four.find(([i, j]) => !at(x + i, z + j))!
            : [0, 0];
      return [x + odd[0] * 0.56, z + odd[1] * 0.56];
    };
    const bend = (x0: number, y: number, z0: number, h: number): V3 => {
      const [x, z] = cut(x0, z0);
      if (!t.rough) return [x, y, z];
      const k = y / HIGH;
      return [
        x + noise(x, y, z) * 0.34 * k,
        y + (y === h ? noise(x, 9, z) * (h === LOW ? 0.16 : 0.7) : 0),
        z + noise(z, y, x) * 0.34 * k,
      ];
    };
    for (let z = 0; z < l.depth; z++)
      for (let x = 0; x < l.width; x++) {
        if (at(x, z) || (l.cave && touches(x, z, 1))) {
          for (const i of [-0.5, 0])
            for (const j of [-0.5, 0]) {
              const [a, b] = [x + i, z + j];
              const p: V3[] = [
                [a, 0, b],
                [a, 0, b + 0.5],
                [a + 0.5, 0, b + 0.5],
                [a + 0.5, 0, b],
              ];
              floor.quad(
                p,
                p.map(([u, , v]) => [u / 3.2, -v / 3.2]),
                ([u, , v]) => {
                  // Darker where the floor meets a wall.
                  const e = 0.3;
                  const shut =
                    !at(u - e, v - e) ||
                    !at(u + e, v - e) ||
                    !at(u - e, v + e) ||
                    !at(u + e, v + e);
                  const wild = l.cave ? this.dirt.copy(ground).lerp(moss, patch(u, v)) : ground;
                  return this.light(wild, u, 0, v, shut ? 0.5 : 1);
                },
              );
            }
          if (at(x, z)) continue;
        }
        const h = height(x, z);
        if (!h) continue;
        const [x0, x1, z0, z1] = [x - 0.5, x + 0.5, z - 0.5, z + 0.5];
        const thick = touches(x, z, 1) ? 0.62 : 0.26;
        const top = [
          bend(x0, h, z0, h),
          bend(x0, h, z1, h),
          bend(x1, h, z1, h),
          bend(x1, h, z0, h),
        ];
        walls.quad(
          top,
          top.map(([u, , v]) => [u / 4, -v / 4]),
          ([u, y, v]) => this.light(stone, u, y, v, thick),
        );
        const side = (ax: number, az: number, bx: number, bz: number, low: number, k: number) => {
          const rows = h === LOW ? 1 : 3;
          for (let r = 0; r < rows; r++) {
            const [y0, y1] = [low + ((h - low) * r) / rows, low + ((h - low) * (r + 1)) / rows];
            const p = [
              bend(ax, y0, az, h),
              bend(bx, y0, bz, h),
              bend(bx, y1, bz, h),
              bend(ax, y1, az, h),
            ];
            walls.quad(
              p,
              p.map(([u, y, v]) => [(u + v) / 4, y / 4]),
              ([u, y, v]) => this.light(stone, u, y, v, k * (y < 0.1 ? 0.6 : 1)),
            );
          }
          // Lit edge along the top, like the line of a drawing.
          const [a, b] = [bend(ax, h, az, h), bend(bx, h, bz, h)];
          const up = (q: V3, d: number): V3 => [q[0], q[1] + d, q[2] + 0.01];
          edges.quad(
            [up(a, -0.05), up(b, -0.05), up(b, 0.02), up(a, 0.02)],
            [
              [0, 0],
              [1, 0],
              [1, 1],
              [0, 1],
            ],
            ([u, y, v]) => this.light(trim, u, y, v, h === LOW ? 0.8 : 1.05),
          );
        };
        const s = height(x, z + 1);
        if (s < h && (s || at(x, z + 1))) side(x0, z1, x1, z1, s, 1);
        const w = height(x - 1, z);
        if (w < h && (w || at(x - 1, z))) side(x0, z0, x0, z1, w, 0.72);
        const e = height(x + 1, z);
        if (e < h && (e || at(x + 1, z))) side(x1, z1, x1, z0, e, 0.72);
      }
    this.stage.scene.add(
      floor.mesh(surface(t.rough, seed)),
      walls.mesh(surface(t.rough, seed + 1)),
      edges.mesh(),
    );
  }

  /* ---------- furniture ---------- */
  private rig(outline = 0.0034): Rig {
    const r = new Rig(new Skin(this.theme.lamp, outline));
    this.rigs.push(r);
    return r;
  }
  private furnish(rng: Rng) {
    const l = this.map;
    const t = this.theme;
    const rig = this.rig();
    rig.bone('all', null, [0, 0, 0]);
    const lit = (color: string, x: number, z: number, more: Partial<Paint> = {}): Paint => ({
      color: '#' + this.light(new Color(color), x, 0.8, z, 1.15).getHexString(),
      metal: 0.1,
      ...more,
    });
    const glow: Paint = { color: t.lamp, glow: 1, ink: false };
    const put = (g: BufferGeometry, p: Paint, at: V3, r: V3 = [0, 0, 0], s: number | V3 = 1) =>
      rig.add('all', g, p, { p: at, r, s });

    for (const { p, wall } of this.lamps) {
      if (!wall) continue;
      const [x, y, z] = p;
      if (t.torch) {
        put(
          loft(
            [
              [-0.42, 0.03, 0.03],
              [-0.05, 0.045, 0.045],
              [0, 0.12, 0.12],
              [0.1, 0.14, 0.14],
            ],
            8,
            2,
          ),
          { color: '#4b3a34', metal: 0.4 },
          [x, y - 0.12, z - 0.02],
          [0.25, 0, 0],
        );
        put(new OctahedronGeometry(0.11), glow, [x, y + 0.12, z + 0.05], [0, 0.4, 0], [1, 1.9, 1]);
        put(new OctahedronGeometry(0.07), { ...glow, color: '#fff1c4' }, [x, y + 0.06, z + 0.1]);
      } else
        for (const [a, s] of [
          [0, 0.42],
          [0.75, 0.27],
          [-0.8, 0.3],
        ])
          put(
            new OctahedronGeometry(0.16),
            { color: t.lamp, glow: 0.75 },
            [x + Math.sin(a) * 0.16, y - 0.25 + Math.cos(a) * 0.14, z],
            [0.35, 0, -a],
            [0.55, s * 6, 0.55],
          );
    }

    if (l.cave) {
      grow(l, t, put, lit, rng.int(1, 1e9));
      rig.bake();
      this.stage.scene.add(rig.root);
      return;
    }
    for (const s of l.solids) {
      if (s.kind === 'pilar') this.pillar(put, lit, glow, s.x, s.z, rng);
      if (s.kind === 'fuente') {
        put(
          facet(
            loft(
              [
                [0, 0.95, 0.95],
                [0.12, 0.95, 0.95],
                [0.16, 0.8, 0.8],
                [0.36, 0.78, 0.78],
                [0.42, 0.92, 0.92],
                [0.56, 0.92, 0.92],
              ],
              10,
              1,
            ),
          ),
          lit(t.trim, s.x, s.z),
          [s.x, 0, s.z],
        );
        put(
          facet(
            loft(
              [
                [0, 0.2, 0.2],
                [0.5, 0.1, 0.1],
                [0.62, 0.3, 0.3],
                [0.7, 0.32, 0.32],
              ],
              8,
              1,
            ),
          ),
          lit(t.trim, s.x, s.z),
          [s.x, 0.4, s.z],
        );
        put(
          new OctahedronGeometry(0.2),
          { color: '#9ff0ff', glow: 1 },
          [s.x, 1.45, s.z],
          [0, 0.4, 0],
          [0.8, 1.5, 0.8],
        );
      }
    }

    // Small things against the walls, never in the way.
    const taken = [
      ...l.solids,
      l.exit,
      l.portal,
      ...this.lamps.filter((a) => a.wall).map((a) => ({ x: a.p[0], z: a.p[2] })),
    ];
    for (const r of l.rooms)
      for (let i = -r.half; i <= r.half; i++)
        for (let j = -r.half; j <= r.half; j++) {
          const [x, z] = [r.x + i, r.z + j];
          if (!tileAt(l, x, z)) continue;
          const [w, e, n, s] = [
            !tileAt(l, x - 1, z),
            !tileAt(l, x + 1, z),
            !tileAt(l, x, z - 1),
            !tileAt(l, x, z + 1),
          ];
          if ((!w && !e && !n) || s || rng.next() > 0.42) continue;
          if (taken.some((q) => Math.hypot(q.x - x, q.z - z) < 1.1)) continue;
          const a = x + (e ? 0.22 : w ? -0.22 : rng.range(-0.2, 0.2));
          const b = z - (n ? 0.22 : 0);
          this.clutter(put, lit, a, b, rng);
        }
    rig.bake();
    this.stage.scene.add(rig.root);
  }

  private pillar(
    put: (g: BufferGeometry, p: Paint, at: V3, r?: V3, s?: number | V3) => void,
    lit: (c: string, x: number, z: number, more?: Partial<Paint>) => Paint,
    glow: Paint,
    x: number,
    z: number,
    rng: Rng,
  ) {
    const t = this.theme;
    if (t.rough) {
      const h = rng.range(1.2, 1.9);
      put(
        facet(
          loft(
            [
              [0, 0.5, 0.48],
              [h * 0.4, 0.34, 0.36, 0.03, 0.04],
              [h * 0.8, 0.17, 0.18, 0, 0.09],
              [h, 0.03, 0.03, 0, 0.1],
            ],
            7,
            1,
          ),
        ),
        lit(t.clutter === 'hielo' ? '#a8dcff' : t.wall, x, z),
        [x, 0, z],
        [0, rng.range(0, 6), 0],
      );
      for (let i = 0; i < 3; i++)
        put(
          spike(rng.range(0.4, 0.75), 0.13),
          t.clutter === 'huesos' ? lit(t.trim, x, z) : { color: t.lamp, glow: 0.55 },
          [x + Math.cos(i * 2.1) * 0.36, 0, z + Math.sin(i * 2.1) * 0.36],
          [Math.sin(i * 2.1) * 0.4, 0, -Math.cos(i * 2.1) * 0.4],
        );
      return;
    }
    // Broken here and there: a full column would cover the room.
    const h = rng.range(1.25, 1.75);
    const stone = lit(t.wall, x, z);
    const box = (w: number, y: number, d: number, p: Paint) =>
      put(facet(new BoxGeometry(w, y, w)), p, [x, d, z]);
    box(0.92, 0.22, 0.11, lit(t.trim, x, z));
    put(
      facet(
        loft(
          [
            [0.2, 0.36, 0.36],
            [h, 0.31, 0.31],
            [h + 0.02, 0.2, 0.2],
          ],
          8,
          1,
        ),
      ),
      stone,
      [x, 0, z],
    );
    put(new CylinderGeometry(0.352, 0.36, 0.07, 8, 1, true), glow, [x, h * 0.62, z]);
    box(0.7, 0.14, h, lit(t.trim, x, z));
  }

  private clutter(
    put: (g: BufferGeometry, p: Paint, at: V3, r?: V3, s?: number | V3) => void,
    lit: (c: string, x: number, z: number, more?: Partial<Paint>) => Paint,
    x: number,
    z: number,
    rng: Rng,
  ) {
    const t = this.theme;
    const turn = rng.range(0, 6);
    const rock = (s: number, dx = 0, dz = 0) =>
      put(
        facet(new IcosahedronGeometry(1, 0)),
        lit(t.wall, x, z),
        [x + dx, s * 0.45, z + dz],
        [turn, turn * 2, dx],
        [s * 1.2, s * 0.85, s],
      );
    switch (t.clutter) {
      case 'huesos':
        if (rng.next() < 0.5) {
          rock(rng.range(0.18, 0.3));
          rock(0.13, 0.26, 0.14);
          break;
        }
        put(new IcosahedronGeometry(0.13, 1), lit('#f1e6cf', x, z), [x, 0.12, z], [0, turn, 0]);
        for (let i = 0; i < 3; i++)
          put(
            new CylinderGeometry(0.03, 0.03, 0.42, 5),
            lit('#e6d8ba', x, z),
            [x + 0.12, 0.04 + i * 0.03, z + 0.14],
            [Math.PI / 2, 0, turn + i],
          );
        break;
      case 'hielo':
        for (let i = 0; i < 4; i++)
          put(
            spike(rng.range(0.3, 0.85), 0.1),
            { color: i ? '#a8e4ff' : t.lamp, glow: i ? 0.12 : 0.5, metal: 0.6 },
            [x + Math.cos(i * 1.7) * 0.15, 0, z + Math.sin(i * 1.7) * 0.15],
            [Math.sin(i * 1.7) * 0.5, 0, -Math.cos(i * 1.7) * 0.5],
          );
        break;
      case 'barriles':
        put(
          loft(
            [
              [0, 0.2, 0.2],
              [0.28, 0.26, 0.26],
              [0.56, 0.2, 0.2],
            ],
            10,
            3,
          ),
          lit('#a8713f', x, z),
          [x, 0, z],
        );
        for (const y of [0.14, 0.42])
          put(new CylinderGeometry(0.253, 0.253, 0.05, 10, 1, true), lit('#5c5a66', x, z), [
            x,
            y,
            z,
          ]);
        break;
      case 'tumbas':
        put(
          loft(
            [
              [0, 0.24, 0.07],
              [0.5, 0.24, 0.07],
              [0.68, 0.14, 0.06],
              [0.72, 0.02, 0.02],
            ],
            10,
            2,
            0.45,
          ),
          lit('#a5b8b0', x, z),
          [x, 0, z],
          [rng.range(-0.15, 0.1), rng.range(-0.3, 0.3), rng.range(-0.14, 0.14)],
        );
        put(new BoxGeometry(0.05, 0.3, 0.02), { color: t.lamp, glow: 0.7, ink: false }, [
          x,
          0.42,
          z + 0.09,
        ]);
        break;
      case 'lava':
        put(new CylinderGeometry(0.3, 0.34, 0.02, 7), { color: '#ff7a2a', glow: 1, ink: false }, [
          x,
          0.012,
          z,
        ]);
        rock(0.17, 0.3, -0.12);
        rock(0.12, -0.28, 0.16);
        break;
      case 'esquirlas':
        for (let i = 0; i < 3; i++)
          put(
            new OctahedronGeometry(0.13),
            i ? lit('#8f7ce0', x, z, { metal: 1 }) : { color: t.lamp, glow: 0.8 },
            [x + (i - 1) * 0.2, 0.35 + ((i * 7 + turn) % 1) * 0.8, z],
            [0.3 * i, turn, 0.4],
            [0.7, 2, 0.7],
          );
    }
  }

  private flames(): ShaderMaterial {
    const at = this.lamps.filter((l) => l.wall);
    const g = new BufferGeometry();
    g.setAttribute(
      'position',
      new BufferAttribute(new Float32Array(at.flatMap((l) => [l.p[0], l.p[1], l.p[2] + 0.15])), 3),
    );
    const m = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: {
        t: { value: 0 },
        c: { value: new Color(this.theme.lamp) },
        map: { value: dot() },
      },
      vertexShader: `uniform float t; varying float a; void main(){ vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; float f=.85+.15*sin(t*9.+position.x*5.)*sin(t*13.+position.z); a=f; gl_PointSize=min(420.,2600./-m.z*f); }`,
      fragmentShader: `uniform vec3 c; uniform sampler2D map; varying float a; void main(){ gl_FragColor=vec4(c,texture2D(map,gl_PointCoord).a*.42*a); }`,
    });
    const p = new Points(g, m);
    p.frustumCulled = false;
    this.stage.scene.add(p);
    return m;
  }

  private glowDisc(r: number, color: string, opacity: number, map?: Texture): Mesh {
    const m = new Mesh(
      map ? new PlaneGeometry(r * 2, r * 2) : new CylinderGeometry(r, r, 0.02, 20),
      new MeshBasicMaterial({
        color,
        map: map ?? null,
        transparent: true,
        opacity,
        blending: AdditiveBlending,
        depthWrite: false,
        side: DoubleSide,
      }),
    );
    this.stage.scene.add(m);
    return m;
  }
  /** Way in or out: a turning seal under a column of light. */
  private circle(x: number, z: number, color: string): Group {
    const g = new Group();
    const seal = this.glowDisc(1, color, 0.9, sigil());
    seal.rotation.x = -Math.PI / 2;
    seal.position.y = 0.03;
    this.portals.push(seal);
    const beam = new Mesh(
      new CylinderGeometry(0.86, 0.86, 2.2, 24, 1, true),
      new MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.5,
        blending: AdditiveBlending,
        depthWrite: false,
        side: DoubleSide,
        map: paint(64, (c) => {
          const v = c.createLinearGradient(0, 0, 0, 64);
          v.addColorStop(0, '#000');
          v.addColorStop(1, '#fff');
          c.fillStyle = v;
          c.fillRect(0, 0, 64, 64);
        }),
      }),
    );
    beam.position.y = 1.1;
    g.add(seal, beam);
    g.position.set(x, 0, z);
    this.stage.scene.add(g);
    return g;
  }

  private chest(c: Layout['chests'][number]) {
    const rig = buildChest(c.kind !== 'cofre', this.theme.lamp);
    this.rigs.push(rig);
    rig.root.position.set(c.x, 0, c.z);
    rig.root.scale.setScalar(c.kind === 'jefe' ? 1.3 : 1);
    this.stage.scene.add(rig.root);
    const halo = this.glowDisc(1.1, c.kind === 'cofre' ? '#ffe2a0' : '#ffc94a', 0.4, dot());
    halo.rotation.x = -Math.PI / 2;
    halo.position.set(c.x, 0.02, c.z);
    return { rig, open: 0, goal: 0, halo };
  }

  private gate(): Rig {
    const { x, z } = this.map.door;
    const t = this.theme;
    const rig = this.rig(0.0042);
    rig.bone('frame', null, [0, 0, 0]);
    for (const [name, s] of [
      ['left', -1],
      ['right', 1],
    ] as const) {
      rig.bone(name, 'frame', [s * 0.8, 0, 0]);
      const iron: Paint = { color: '#4d4a66', metal: 0.6 };
      const post: Paint = { color: t.wall, metal: 0.1 };
      rig.add('frame', facet(new BoxGeometry(0.5, 2.3, 0.5)), post, { p: [s * 1.86, 1.15, 0] });
      rig.add('frame', facet(new BoxGeometry(0.66, 0.2, 0.66)), post, { p: [s * 1.86, 2.36, 0] });
      rig.add(
        'frame',
        new OctahedronGeometry(0.16),
        { color: t.lamp, glow: 1 },
        { p: [s * 1.86, 2.72, 0], s: [1, 1.5, 1] },
      );
      rig.add(name, facet(new BoxGeometry(1.58, 2, 0.24)), iron, { p: [0, 1, 0] });
      for (const y of [0.35, 1.65])
        rig.add(
          name,
          facet(new BoxGeometry(1.58, 0.14, 0.32)),
          { color: '#c79a4a', metal: 1 },
          {
            p: [0, y, 0],
          },
        );
      for (let i = -1; i <= 1; i++)
        rig.add(
          name,
          facet(new ConeGeometry(0.09, 0.2, 4)),
          { color: '#c79a4a', metal: 1 },
          {
            p: [i * 0.5, 1, 0.2],
            r: [Math.PI / 2, 0, 0],
          },
        );
      // Each leaf carries half of the seal.
      rig.add(
        name,
        new TorusGeometry(0.42, 0.05, 6, 16, Math.PI),
        { color: t.lamp, glow: 1, ink: false },
        { p: [-s * 0.79, 1, 0.16], r: [0, 0, s < 0 ? Math.PI / 2 : -Math.PI / 2] },
      );
    }
    rig.bake();
    rig.root.position.set(x, 0, z);
    this.stage.scene.add(rig.root);
    return rig;
  }
}

/** Chest with a hinged `lid` bone. The rich ones are purple and gold. */
export function buildChest(rich: boolean, lamp: string): Rig {
  const rig = new Rig(new Skin(lamp, 0.0042));
  const wood: Paint = { color: rich ? '#5a2f7c' : '#8a4f2c' };
  const gold: Paint = { color: rich ? '#ffc94a' : '#c9ced9', metal: 1 };
  rig.bone('base', null, [0, 0, 0]);
  rig.bone('lid', 'base', [0, 0.36, -0.24]);
  rig.add('base', facet(new BoxGeometry(0.82, 0.36, 0.5)), wood, { p: [0, 0.18, 0] });
  rig.add(
    'base',
    facet(new BoxGeometry(0.7, 0.02, 0.38)),
    { color: '#ffe08a', glow: 1 },
    {
      p: [0, 0.35, 0],
    },
  );
  const lid = facet(
    new CylinderGeometry(0.25, 0.25, 0.82, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2),
  );
  rig.add('lid', lid, wood, { p: [0, 0, 0.25], r: [0, 0, 0] });
  for (const x of [-0.3, 0.3]) {
    rig.add('base', facet(new BoxGeometry(0.09, 0.38, 0.54)), gold, { p: [x, 0.18, 0] });
    const band = facet(
      new CylinderGeometry(0.27, 0.27, 0.09, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2),
    );
    rig.add('lid', band, gold, { p: [x, 0, 0.25] });
  }
  rig.add('base', facet(new BoxGeometry(0.86, 0.06, 0.54)), gold, { p: [0, 0.03, 0] });
  rig.add('lid', facet(new BoxGeometry(0.16, 0.18, 0.05)), gold, { p: [0, 0, 0.52] });
  rig.add(
    'lid',
    new OctahedronGeometry(0.045),
    { color: lamp, glow: 1 },
    {
      p: [0, 0, 0.55],
    },
  );
  rig.bake();
  return rig;
}

/** Light lying on the ground, for what is worth a look. */
export function glow(color: string, size: number): Mesh {
  const m = new Mesh(
    new PlaneGeometry(size, size),
    new MeshBasicMaterial({
      map: dot(),
      color,
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
    }),
  );
  m.rotation.x = -Math.PI / 2;
  return m;
}

/** Soft dark spot that ties a figure to the ground. */
export function shadow(size: number): Mesh {
  const m = new Mesh(
    new PlaneGeometry(size, size),
    new MeshBasicMaterial({
      map: dot(),
      color: '#05030c',
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    }),
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.015;
  return m;
}

/** Exclamation mark over a monster that has just seen you. */
export function alarm(at: Vector3): Sprite {
  const map = paint(128, (g) => {
    g.font = "400 112px 'Dela Gothic One', sans-serif";
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = 16;
    g.lineJoin = 'round';
    g.strokeStyle = '#1a0410';
    g.strokeText('!', 64, 66);
    g.fillStyle = '#ff4f6d';
    g.fillText('!', 64, 66);
  });
  const s = new Sprite(new SpriteMaterial({ map, transparent: true, depthTest: false }));
  s.position.copy(at);
  s.scale.setScalar(0.8);
  return s;
}
