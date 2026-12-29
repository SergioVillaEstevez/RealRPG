import {
  BoxGeometry,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Group,
  IcosahedronGeometry,
  Matrix4,
  Mesh,
  OctahedronGeometry,
  TorusGeometry,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Piece, PieceId, WALL } from '../core/build';
import { At } from '../core/realm';
import { glow } from './dungeon-world';
import { facet, loft, Paint, Rig, Skin, spike } from './kit';
import { casts } from './shade';
import { Stage } from './stage';

const UP = new Vector3(0, 1, 0);

const P = (color: string, metal = 0): Paint => ({ color, metal });
const G = (color: string): Paint => ({ color, glow: 1, ink: false });
const box = (w: number, h: number, d: number) => facet(new BoxGeometry(w, h, d));
const [WOOD, DARK, PALE] = ['#b9804a', '#7a4f30', '#e2b57c'];
const [STONE, MOSS, IRON] = ['#a9b2c9', '#8a94ad', '#59607a'];

/** One of the pieces of a house, with its foot at the origin and facing +z. */
export function buildPiece(k: PieceId, haze: Color, aura: string): Rig {
  const skin = new Skin(aura, 0.004);
  skin.outdoors(haze, true);
  skin.u.uKey.value.set(0.4, 0.75, 0.5);
  const rig = new Rig(skin);
  rig.bone('all', null, [0, 0, 0]);
  const add = (
    g: Parameters<Rig['add']>[1],
    c: Paint,
    p: [number, number, number],
    r: [number, number, number] = [0, 0, 0],
  ) => rig.add('all', g, c, { p, r });
  /** Stones that go down until they find the ground. */
  const foot = (w: number, d: number) => add(box(w, 1.5, d), P(MOSS), [0, -0.77, 0]);
  const post = (x: number, z: number, h: number, w = 0.2) =>
    add(box(w, h, w), P(DARK), [x, h / 2, z]);
  const fire = (y: number, size: number) => {
    rig.bone('fire', 'all', [0, y, 0]);
    for (let i = 0; i < 5; i++) {
      const a = i * 1.257;
      const h = (0.75 + (i % 3) * 0.2) * size;
      rig.add(
        'fire',
        spike(h, 0.19 * size, (i % 2 ? 1 : -1) * 0.16 * size, 6),
        G(i % 2 ? '#ffd257' : '#ff7a2c'),
        {
          p: [Math.sin(a) * 0.17 * size, 0, Math.cos(a) * 0.17 * size],
        },
      );
    }
  };
  switch (k) {
    case 'suelo':
      foot(2.96, 2.96);
      for (let i = 0; i < 6; i++)
        add(box(0.485, 0.09, 2.98), P(i % 3 === 1 ? PALE : i % 2 ? WOOD : '#a87040'), [
          -1.25 + i * 0.5,
          -0.045,
          0,
        ]);
      break;
    case 'muro':
    case 'puerta': {
      const door = k === 'puerta';
      foot(3, 0.24);
      for (const x of [-1.42, 1.42]) post(x, 0, WALL, 0.22);
      add(box(3.1, 0.22, 0.28), P(DARK), [0, WALL - 0.1, 0]);
      const rows = 7;
      const h = (WALL - 0.2) / rows;
      for (let i = 0; i < rows; i++) {
        const y = h * (i + 0.5);
        const c = P(i % 3 === 1 ? PALE : i % 2 ? WOOD : '#a87040');
        const open = door ? (i < 6 ? 0.85 : 0) : i === 3 || i === 4 ? 0.45 : 0;
        if (!open) add(box(2.7, h - 0.02, 0.12), c, [0, y, 0]);
        else
          for (const s of [-1, 1])
            add(box(1.35 - open, h - 0.02, 0.12), c, [s * (open + (1.35 - open) / 2), y, 0]);
      }
      if (door) {
        for (const x of [-0.9, 0.9]) post(x, 0, h * 6, 0.16);
        add(box(1.95, 0.16, 0.2), P(DARK), [0, h * 6, 0]);
        add(new OctahedronGeometry(0.13), G('#ffd98a'), [0, h * 6 + 0.3, 0.16]);
        // The leaf, open against the wall.
        add(box(0.08, h * 6 - 0.1, 0.8), P(PALE), [-0.98, h * 3, 0.45], [0, -0.5, 0]);
      } else {
        const y = h * 4;
        add(box(1.06, 0.1, 0.2), P(DARK), [0, y - h - 0.03, 0]);
        add(box(1.06, 0.1, 0.2), P(DARK), [0, y + h + 0.03, 0]);
        for (const x of [-0.5, 0, 0.5]) add(box(0.07, h * 2, 0.14), P(DARK), [x, y, 0]);
      }
      break;
    }
    case 'piedra':
      foot(3, 0.44);
      for (let j = 0; j < 5; j++)
        for (let i = 0; i < 4; i++) {
          const half = j % 2;
          const w = half && (i === 0 || i === 3) ? 0.5 : half ? 1 : 0.75;
          const x = half ? [-1.25, -0.5, 0.5, 1.25][i] : -1.125 + i * 0.75;
          add(
            box(w - 0.025, 0.475, 0.42 + ((i * 3 + j) % 3) * 0.04),
            P((i + j) % 3 ? STONE : MOSS),
            [x, 0.24 + j * 0.48, 0],
          );
        }
      for (const x of [-1.12, 0, 1.12]) add(box(0.6, 0.4, 0.48), P(STONE), [x, WALL - 0.12, 0]);
      break;
    case 'techo': {
      // Tiles in rows on both sides of the ridge, that goes along.
      const tilt = 0.72;
      for (const s of [-1, 1])
        for (let i = 0; i < 5; i++) {
          const d = 0.2 + i * 0.41;
          add(
            box(0.5, 0.09, 3.3),
            P(i % 2 ? '#c2563c' : '#a8432f'),
            [s * d * Math.cos(tilt), WALL + 1.42 - d * Math.sin(tilt), 0],
            [0, 0, -s * (tilt - 0.09)],
          );
        }
      add(box(0.2, 0.18, 3.4), P(DARK), [0, WALL + 1.48, 0]);
      for (const z of [-1.44, 1.44]) {
        add(box(0.14, 1.3, 0.12), P(DARK), [0, WALL + 0.72, z]);
        for (let i = 0; i < 4; i++)
          add(box(2.7 - i * 0.72, 0.31, 0.08), P(i % 2 ? WOOD : PALE), [
            0,
            WALL + 0.17 + i * 0.32,
            z,
          ]);
      }
      break;
    }
    case 'valla':
      for (const x of [-1.4, -0.7, 0, 0.7, 1.4]) {
        add(facet(new CylinderGeometry(0.09, 0.1, 1.9, 6)), P(DARK), [x, 0.3, 0]);
        add(facet(new ConeGeometry(0.1, 0.24, 6)), P(PALE), [x, 1.36, 0]);
      }
      for (const y of [0.45, 0.95]) add(box(3, 0.13, 0.08), P(WOOD), [0, y, 0.09]);
      break;
    case 'hoguera':
      for (let i = 0; i < 9; i++) {
        const a = i * 0.698;
        rig.add('all', facet(new IcosahedronGeometry(0.19, 0)), P(i % 2 ? STONE : MOSS), {
          p: [Math.sin(a) * 0.68, 0.07, Math.cos(a) * 0.68],
          s: [1, 0.8, 1],
        });
      }
      for (let i = 0; i < 4; i++)
        add(
          facet(new CylinderGeometry(0.085, 0.1, 1, 6)),
          P(DARK),
          [0, 0.2, 0],
          [1.25, i * 0.785, 0],
        );
      fire(0.15, 1);
      break;
    case 'antorcha':
      add(facet(new CylinderGeometry(0.055, 0.08, 1.9, 6)), P(DARK), [0, 0.8, 0]);
      add(facet(new CylinderGeometry(0.16, 0.1, 0.26, 7)), P(IRON, 0.8), [0, 1.8, 0]);
      fire(1.86, 0.62);
      break;
    case 'tienda': {
      // Cloth over a ridge, open at the front.
      for (const s of [-1, 1]) {
        for (let i = 0; i < 4; i++)
          add(
            box(0.09, 2.25, 0.66),
            P(i % 2 ? '#e8d5a8' : '#3f7fb8'),
            [s * 0.62, 0.88, -0.98 + i * 0.65],
            [0, 0, s * 0.62],
          );
        add(
          facet(new CylinderGeometry(0.05, 0.06, 2.4, 5)),
          P(DARK),
          [s * 0.62, 0.95, 1.33],
          [0, 0, s * 0.62],
        );
      }
      add(
        facet(new CylinderGeometry(0.05, 0.05, 2.9, 5)),
        P(DARK),
        [0, 1.86, 0],
        [Math.PI / 2, 0, 0],
      );
      for (let i = 0; i < 4; i++)
        add(box(2.35 - i * 0.6, 0.45, 0.06), P('#3f7fb8'), [0, 0.22 + i * 0.45, -1.26]);
      add(box(0.8, 0.14, 1.9), P('#c95a4a'), [-0.4, 0.08, -0.1]);
      add(box(0.6, 0.18, 0.34), P('#f3ead2'), [-0.4, 0.2, -0.85]);
      add(new OctahedronGeometry(0.12), G('#ffd98a'), [0.02, 1.55, 1.3]);
      break;
    }
    case 'taller':
      for (const x of [-0.75, 0.75]) for (const z of [-0.3, 0.3]) post(x, z, 0.85, 0.14);
      add(box(1.9, 0.14, 0.9), P(PALE), [0, 0.92, 0]);
      add(box(1.7, 0.08, 0.7), P(WOOD), [0, 0.3, 0]);
      // The anvil, a hammer and a piece still hot.
      add(box(0.5, 0.12, 0.26), P(IRON, 1), [0.42, 1.24, 0]);
      add(box(0.24, 0.2, 0.2), P(IRON, 1), [0.42, 1.09, 0]);
      add(facet(new ConeGeometry(0.1, 0.3, 6)), P(IRON, 1), [0.8, 1.24, 0], [0, 0, -Math.PI / 2]);
      add(box(0.34, 0.04, 0.08), G('#ff8a3c'), [0.4, 1.33, 0]);
      add(
        facet(new CylinderGeometry(0.03, 0.03, 0.55, 5)),
        P(DARK),
        [-0.35, 1.03, 0.1],
        [Math.PI / 2, 0, 0.8],
      );
      add(box(0.14, 0.14, 0.28), P(IRON, 1), [-0.15, 1.06, -0.1], [0, 0.8, 0]);
      add(box(1.9, 0.9, 0.07), P(WOOD), [0, 1.44, -0.45]);
      for (const x of [-0.6, -0.2, 0.25])
        add(box(0.09, 0.55, 0.05), P('#cdd6ea', 1), [x, 1.5, -0.39], [0, 0, x * 0.2]);
      break;
    case 'caldero':
      for (let i = 0; i < 7; i++) {
        const a = i * 0.9;
        rig.add('all', facet(new IcosahedronGeometry(0.19, 0)), P(STONE), {
          p: [Math.sin(a) * 0.52, 0.07, Math.cos(a) * 0.52],
        });
      }
      rig.add(
        'all',
        loft(
          [
            [0.24, 0.2, 0.2],
            [0.4, 0.46, 0.46],
            [0.7, 0.55, 0.55],
            [0.98, 0.44, 0.44],
            [1.06, 0.5, 0.5],
          ],
          12,
          2,
        ),
        P(IRON, 0.9),
      );
      add(facet(new CylinderGeometry(0.43, 0.43, 0.05, 12)), G('#7dffb0'), [0, 1.02, 0]);
      add(new TorusGeometry(0.5, 0.05, 5, 14), P(IRON, 1), [0, 1.06, 0], [Math.PI / 2, 0, 0]);
      for (const [x, y, z] of [
        [0.2, 1.1, 0.1],
        [-0.15, 1.14, -0.1],
        [0, 1.08, 0.22],
      ])
        add(new IcosahedronGeometry(0.075, 1), G('#c9ffe0'), [x, y, z]);
      add(
        facet(new CylinderGeometry(0.03, 0.03, 1, 5)),
        P(WOOD),
        [0.2, 1.35, -0.1],
        [0.2, 0, -0.4],
      );
      rig.bone('fire', 'all', [0, 0.02, 0]);
      for (let i = 0; i < 4; i++)
        rig.add('fire', spike(0.36, 0.12, 0.06, 5), G(i % 2 ? '#ffd257' : '#ff7a2c'), {
          p: [Math.sin(i * 1.57) * 0.26, 0, Math.cos(i * 1.57) * 0.26],
        });
      break;
    case 'huerto':
      add(box(2.3, 0.2, 1.8), P('#6b4530'), [0, 0.04, 0]);
      for (const z of [-0.95, 0.95]) add(box(2.6, 0.34, 0.12), P(WOOD), [0, 0.08, z]);
      for (const x of [-1.22, 1.22]) add(box(0.12, 0.34, 1.9), P(WOOD), [x, 0.08, 0]);
      rig.bone('crop', 'all', [0, 0.14, 0]);
      for (let i = 0; i < 12; i++) {
        const [x, z] = [-0.85 + (i % 4) * 0.56, -0.58 + Math.floor(i / 4) * 0.58];
        for (let j = 0; j < 4; j++) {
          const a = j * 1.57 + i;
          rig.add(
            'crop',
            spike(0.42, 0.07, 0.12, 4),
            P(i % 3 === 1 ? '#5fc8f0' : j % 2 ? '#8fe06a' : '#5fb84a'),
            {
              p: [x + Math.sin(a) * 0.05, 0, z + Math.cos(a) * 0.05],
              r: [Math.cos(a) * 0.4, 0, -Math.sin(a) * 0.4],
            },
          );
        }
        if (i % 2)
          rig.add('crop', new OctahedronGeometry(0.05), G(i % 3 === 1 ? '#bff0ff' : '#eaffb0'), {
            p: [x, 0.42, z],
          });
      }
      break;
    case 'estandarte':
      add(facet(new CylinderGeometry(0.06, 0.08, 4, 7)), P(DARK), [0, 1.7, 0]);
      add(box(1.15, 0.09, 0.09), P(DARK), [0, 3.5, 0.08]);
      add(spike(0.4, 0.09), P('#ffd257', 1), [0, 3.7, 0]);
      for (let i = 0; i < 5; i++) {
        const w = i === 4 ? 0.4 : 1;
        rig.add(
          'all',
          box(w, 0.42, 0.04),
          { color: aura, sway: 0.1 + i * 0.12 },
          { p: [0, 3.24 - i * 0.41, 0.1] },
        );
      }
      add(box(0.36, 0.36, 0.06), G('#ffffff'), [0, 2.75, 0.12], [0, 0, Math.PI / 4]);
      add(box(0.2, 0.2, 0.07), { color: aura }, [0, 2.75, 0.13], [0, 0, Math.PI / 4]);
      break;
  }
  rig.bake();
  return rig;
}

/** Metres of each lot: what stands in it is drawn at once. */
const LOT = 40;
const SEEN = 130;
interface Lot extends At {
  root: Group;
  fires: { o: Group; seed: number }[];
}
/** Everything the player has put up, joined so that a whole house costs the same as one piece. */
export class Estate {
  private readonly skin = new Skin('#7a5cff', 0.004);
  /** Roofs apart: they fade when one is below. */
  private readonly tiles = new Skin('#7a5cff', 0.004);
  private readonly molds = new Map<PieceId, Rig>();
  private readonly lots = new Map<string, Lot>();
  private ghost?: { k: PieceId; rig: Rig };
  private roofs: Piece[] = [];
  private time = 0;

  constructor(
    private readonly stage: Stage,
    private readonly haze: Color,
    private readonly aura: string,
  ) {
    for (const s of [this.skin, this.tiles]) {
      s.outdoors(haze, true);
      s.u.uKey.value.set(0.4, 0.75, 0.5);
      s.u.uShade.value = 0.5;
    }
  }
  private mold(k: PieceId): Rig {
    let m = this.molds.get(k);
    if (!m) this.molds.set(k, (m = buildPiece(k, this.haze, this.aura)));
    return m;
  }
  private shape(k: PieceId, bone: string): BufferGeometry | undefined {
    return (this.mold(k).bones[bone]?.children.find((o) => o instanceof Mesh) as Mesh | undefined)
      ?.geometry;
  }
  set(all: readonly Piece[]) {
    this.clear();
    this.roofs = all.filter((p) => p.k === 'techo');
    const lots = new Map<string, Piece[]>();
    for (const p of all) {
      const key = Math.floor(p.x / LOT) + ',' + Math.floor(p.z / LOT);
      lots.set(key, [...(lots.get(key) ?? []), p]);
    }
    for (const [key, list] of lots) {
      const [i, j] = key.split(',').map(Number);
      const [x, z] = [(i + 0.5) * LOT, (j + 0.5) * LOT];
      const lot: Lot = { x, z, root: new Group(), fires: [] };
      lot.root.position.set(x, 0, z);
      const at = (p: Piece, up = 0) =>
        new Matrix4().makeRotationY(p.a).setPosition(p.x - x, p.y + up, p.z - z);
      const join = (from: Piece[], bone: string, skin: Skin) => {
        const parts = from.flatMap((p) => {
          const g = this.shape(p.k, bone);
          if (!g) return [];
          const up = this.mold(p.k).bones[bone].position.y;
          return [g.clone().applyMatrix4(at(p, bone === 'all' ? 0 : up))];
        });
        if (!parts.length) return;
        // The line around turns with each piece.
        let n = 0;
        const g = mergeGeometries(parts);
        const o = g.attributes['onorm'];
        const v = new Vector3();
        for (const [q, p] of from.entries()) {
          const many = parts[q].attributes['position'].count;
          for (let m = n; m < n + many; m++) {
            v.fromBufferAttribute(o, m).applyAxisAngle(UP, p.a);
            o.setXYZ(m, v.x, v.y, v.z);
          }
          n += many;
        }
        parts.forEach((x) => x.dispose());
        for (const mat of [skin.ink, skin.fill]) lot.root.add(new Mesh(g, mat));
      };
      join(
        list.filter((p) => p.k !== 'techo'),
        'all',
        this.skin,
      );
      join(
        list.filter((p) => p.k === 'techo'),
        'all',
        this.tiles,
      );
      join(
        list.filter((p) => p.k === 'huerto' && (p.t ?? 0) < Date.now()),
        'crop',
        this.skin,
      );
      for (const p of list) {
        const g = this.shape(p.k, 'fire');
        if (!g) continue;
        const o = new Group();
        o.position.set(p.x - x, p.y + this.mold(p.k).bones['fire'].position.y, p.z - z);
        o.add(new Mesh(g, this.skin.fill));
        const halo = glow('#ff9a3c', p.k === 'hoguera' ? 6 : 4);
        halo.position.set(p.x - x, p.y + 0.12, p.z - z);
        lot.fires.push({ o, seed: p.x * 3 });
        lot.root.add(o, halo);
      }
      casts(lot.root, this.skin.ink);
      this.stage.scene.add(lot.root);
      this.lots.set(key, lot);
    }
  }
  /** Shows where a piece would go, or marks one that is about to go. */
  aim(p: Piece | null, color = '#6dffb0') {
    if (this.ghost && this.ghost.k !== p?.k) {
      this.ghost.rig.dispose();
      this.ghost = undefined;
    }
    if (!p) return;
    if (!this.ghost) {
      this.ghost = { k: p.k, rig: buildPiece(p.k, this.haze, this.aura) };
      this.stage.scene.add(this.ghost.rig.root);
    }
    const { root, skin } = this.ghost.rig;
    root.position.set(p.x, p.y + 0.015, p.z);
    root.rotation.y = p.a;
    root.scale.setScalar(1.012);
    skin.u.uHue.value.set(color);
    skin.u.uTinge.value = 0.72;
    skin.u.uFade.value = 0.72 + Math.sin(this.time * 5) * 0.08;
  }
  update(dt: number, at: At) {
    this.time += dt;
    const { u } = this.skin;
    u.uTime.value = this.tiles.u.uTime.value = this.time;
    // What stands between the camera and the hunter opens up.
    u.uHole.value = this.stage.camera.position.distanceTo(this.stage.look);
    const below = this.roofs.some((p) => Math.hypot(p.x - at.x, p.z - at.z) < 2.2);
    const fade = this.tiles.u.uFade;
    fade.value += ((below ? 0 : 1) - fade.value) * Math.min(1, dt * 7);
    if (Math.abs(fade.value - (below ? 0 : 1)) < 0.02) fade.value = below ? 0 : 1;
    for (const l of this.lots.values()) {
      l.root.visible = Math.hypot(l.x - at.x, l.z - at.z) < SEEN;
      for (const { o, seed } of l.fires) {
        const t = this.time + seed;
        o.scale.set(1, 1 + Math.sin(t * 9) * 0.12 + Math.sin(t * 15) * 0.08, 1);
        o.rotation.y = t * 1.4;
      }
    }
  }
  private clear() {
    for (const l of this.lots.values()) {
      l.root.removeFromParent();
      const lent = new Set([...this.molds.keys()].map((k) => this.shape(k, 'fire')));
      l.root.traverse((o) => {
        const g = (o as Mesh).geometry;
        if (g && !lent.has(g)) g.dispose();
      });
    }
    this.lots.clear();
  }
  dispose() {
    this.clear();
    this.aim(null);
    this.molds.forEach((m) => m.dispose());
    this.skin.dispose();
    this.tiles.dispose();
  }
}
