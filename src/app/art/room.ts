import {
  Box3,
  BoxGeometry,
  BufferGeometry,
  CylinderGeometry,
  Group,
  OctahedronGeometry,
  Vector3,
} from 'three';
import { ClassId, Item } from '../core/models';
import { UNIQUES } from '../core/realm';
import { facet, loft, Paint, Rig, Skin, V3 } from './kit';
import { buildMonster } from './monsters';
import { Stage } from './stage';
import { pieceRig } from './thumbs';

/** Middle of each frame on the wall. */
const FRAMES: V3[] = [
  [-0.82, 3.52, -2.75],
  [0.82, 3.52, -2.75],
  [-0.82, 2.24, -2.75],
  [0.82, 2.24, -2.75],
];

/** The house in the capital: a warm room with a wall for weapons and a shelf for trophies. */
export class Room {
  private readonly rig: Rig;
  private readonly shown: (Rig | undefined)[] = [];
  private readonly ids: string[] = [];
  private readonly statues: Rig[] = [];
  constructor(
    private readonly stage: Stage,
    won: number[],
  ) {
    const skin = new Skin('#ffb45c', 0.0035);
    skin.u.uKey.value.set(0.55, 0.6, 0.75);
    const r = (this.rig = new Rig(skin));
    r.bone('all', null, [0, 0, 0]);
    const P = (color: string, metal = 0): Paint => ({ color, metal });
    const box = (w: number, h: number, d: number) => facet(new BoxGeometry(w, h, d));
    const put = (g: BufferGeometry, p: Paint, at: V3, turn: V3 = [0, 0, 0]) =>
      r.add('all', g, p, { p: at, r: turn });
    const [wood, dark, plaster] = ['#a8693d', '#5b3524', '#e9d3ae'];
    // Boards of the floor in two tones.
    for (let i = 0; i < 14; i++)
      put(box(0.5, 0.1, 7), P(i % 2 ? '#b87a48' : '#a66a3c'), [-3.25 + i * 0.5, -0.05, 0.4]);
    put(box(7, 5, 0.2), P(plaster), [0, 2.5, -3]);
    for (const x of [-3.5, 3.5]) put(box(0.2, 5, 7), P('#d9bd92'), [x, 2.5, 0.4]);
    for (const x of [-3.3, -1.75, 1.75, 3.3]) put(box(0.22, 5, 0.18), P(dark), [x, 2.5, -2.85]);
    for (const y of [0.15, 4.25]) put(box(7, 0.26, 0.2), P(dark), [0, y, -2.84]);
    for (let i = 0; i < 4; i++) put(box(7, 0.28, 0.3), P(dark), [0, 4.75, -2.2 + i * 1.7]);
    // Frames.
    for (const [x, y, z] of FRAMES) {
      put(box(1.5, 1.2, 0.06), P('#3b2f5e'), [x, y, z - 0.03]);
      for (const s of [-1, 1]) {
        put(box(1.6, 0.08, 0.12), P('#e2b04a', 1), [x, y + s * 0.6, z]);
        put(box(0.08, 1.28, 0.12), P('#e2b04a', 1), [x + s * 0.76, y, z]);
      }
    }
    // Shelf for the trophies.
    put(box(3.3, 0.1, 0.55), P(wood), [0, 0.62, -2.55]);
    for (const x of [-1.55, 1.55]) put(box(0.1, 0.62, 0.5), P(dark), [x, 0.31, -2.55]);
    for (let i = 0; i < 6; i++)
      put(facet(new CylinderGeometry(0.16, 0.19, 0.1, 8)), P('#c9b2ff', 0.4), [
        -1.42 + i * 0.42,
        0.72,
        -2.5,
      ]);
    // Bed on the left.
    put(box(1.25, 0.32, 2.3), P(dark), [-2.7, 0.24, -1.2]);
    put(box(1.15, 0.22, 2.15), P('#f3efe6'), [-2.7, 0.48, -1.2]);
    put(box(1.22, 0.2, 1.45), P('#b8304a'), [-2.7, 0.56, -0.85]);
    put(box(0.85, 0.16, 0.42), P('#ffffff'), [-2.7, 0.66, -1.98]);
    put(box(1.25, 1.1, 0.12), P(dark), [-2.7, 0.55, -2.36]);
    // Hearth on the right.
    put(box(1.5, 1.5, 0.8), P('#8d8798'), [2.6, 0.75, -2.5]);
    put(box(1.1, 3.4, 0.6), P('#9d97a8'), [2.6, 3.2, -2.6]);
    put(box(0.9, 0.85, 0.1), { color: '#241318', glow: 0.5 }, [2.6, 0.55, -2.08]);
    for (let i = 0; i < 5; i++)
      r.add(
        'all',
        new OctahedronGeometry(0.2),
        { color: i % 2 ? '#ffd257' : '#ff7a2c', glow: 1, ink: false },
        { p: [2.36 + i * 0.12, 0.36 + (i % 2) * 0.14, -1.98], s: [0.7, 1.5, 0.5] },
      );
    // Rug, table and mug.
    put(facet(new CylinderGeometry(1.5, 1.5, 0.03, 20)), P('#4a3a9c'), [0, 0.02, 0.1]);
    put(facet(new CylinderGeometry(1.15, 1.15, 0.04, 20)), P('#d9a441'), [0, 0.02, 0.1]);
    put(facet(new CylinderGeometry(1, 1, 0.05, 20)), P('#5a48b4'), [0, 0.02, 0.1]);
    put(facet(new CylinderGeometry(0.55, 0.5, 0.08, 12)), P(wood), [2.5, 0.8, 0.2]);
    put(facet(new CylinderGeometry(0.1, 0.18, 0.78, 8)), P(dark), [2.5, 0.39, 0.2]);
    put(
      loft(
        [
          [0, 0.07, 0.07],
          [0.16, 0.075, 0.075],
        ],
        10,
        2,
      ),
      P('#cfd6ea', 1),
      [2.4, 0.84, 0.25],
    );
    for (const x of [-1.75, 1.75])
      put(new OctahedronGeometry(0.13), { color: '#ffd98a', glow: 1 }, [x, 3.7, -2.65]);
    r.bake();
    stage.scene.add(r.root);
    won.forEach((i) => this.trophy(i));
  }
  /** Statue of a unique monster already beaten. */
  trophy(i: number) {
    const a = buildMonster(UNIQUES[i].monster, true);
    const u = a.rig.skin.u;
    u.uTinge.value = 0.92;
    u.uHue.value.set('#ffcf6a');
    const box = new Box3().setFromObject(a.root);
    const size = box.getSize(new Vector3());
    a.root.scale.multiplyScalar(0.36 / Math.max(size.x * 1.1, size.y, size.z * 0.6));
    a.root.position.set(-1.46 + (i % 6) * 0.42 + (i < 6 ? 0 : 0.2), 0.77, i < 6 ? -2.62 : -2.34);
    a.root.rotation.y = 0.35;
    this.stage.scene.add(a.root);
    this.statues.push(a.rig);
  }
  /** Hangs the pieces chosen; only builds those that change. */
  hang(items: (Item | null)[], cls: ClassId) {
    items.forEach((item, i) => {
      const id = item?.id ?? '';
      if (this.ids[i] === id) return;
      this.ids[i] = id;
      this.shown[i]?.dispose();
      this.shown[i] = undefined;
      if (!item) return;
      const { rig, turn } = pieceRig(item, cls);
      const g = new Group();
      g.rotation.set(...turn);
      g.add(rig.root);
      g.updateMatrixWorld(true);
      const box = new Box3().setFromObject(g);
      const size = box.getSize(new Vector3());
      const mid = box.getCenter(new Vector3());
      const k = Math.min(1.3 / size.x, 1.02 / size.y);
      const [x, y, z] = FRAMES[i];
      rig.root.removeFromParent();
      rig.root.rotation.set(...turn);
      rig.root.scale.setScalar(k);
      rig.root.position.set(x - mid.x * k, y - mid.y * k, z + 0.16 - mid.z * k);
      this.stage.scene.add(rig.root);
      this.shown[i] = rig;
    });
  }
  dispose() {
    [this.rig, ...this.statues, ...this.shown].forEach((r) => r?.dispose());
  }
}
