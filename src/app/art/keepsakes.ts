import { Box3, BoxGeometry, CylinderGeometry, Group, Vector3 } from 'three';
import { ClassId, Item } from '../core/models';
import { At, UNIQUES } from '../core/realm';
import { FRAMES, HANG, SHELF } from './interior';
import { facet, Paint, Rig, Skin, V3 } from './kit';
import { buildMonster } from './monsters';
import { Stage } from './stage';
import { pieceRig } from './thumbs';

/** What makes a house one's own: weapons on the wall and statues of what has been beaten. */
export class Keepsakes {
  private readonly shown: (Rig | undefined)[] = [];
  private readonly ids: string[] = [];
  private readonly statues: Rig[] = [];
  private sign?: Rig;
  constructor(
    private readonly stage: Stage,
    /** Middle of the wall with the frames. */
    private readonly wall: At,
    /** Settles each piece in the light of the room. */
    private readonly settle: (r: Rig) => void,
  ) {}
  /** The board of what is still for sale. */
  offer(at: At) {
    const r = (this.sign = new Rig(new Skin('#ffb45c', 0.0032)));
    r.bone('all', null, [0, 0, 0]);
    const P = (color: string): Paint => ({ color, metal: 0 });
    const put = (w: number, h: number, d: number, p: Paint, at: V3) =>
      r.add('all', facet(new BoxGeometry(w, h, d)), p, { p: at });
    r.add('all', facet(new CylinderGeometry(0.05, 0.07, 1.5, 8)), P('#5b3524'), {
      p: [0, 0.75, 0],
    });
    put(0.5, 0.08, 0.5, P('#5b3524'), [0, 0.04, 0]);
    put(1.12, 0.66, 0.07, P('#5b3524'), [0, 1.3, 0.05]);
    put(1, 0.54, 0.05, P('#e9d3ae'), [0, 1.3, 0.09]);
    // A little house, and a coin.
    put(0.24, 0.2, 0.03, P('#b8304a'), [-0.2, 1.24, 0.13]);
    r.add('all', facet(new CylinderGeometry(0.01, 0.21, 0.16, 4)), P('#7a2030'), {
      ...{ p: [-0.2, 1.42, 0.13] as V3, r: [0, Math.PI / 4, 0] as V3, s: [1, 1, 0.2] as V3 },
    });
    r.add(
      'all',
      facet(new CylinderGeometry(0.13, 0.13, 0.04, 14)),
      { color: '#e2b04a', metal: 1 },
      {
        p: [0.24, 1.3, 0.13],
        r: [Math.PI / 2, 0, 0],
      },
    );
    r.bake();
    this.settle(r);
    r.root.position.set(at.x, 0, at.z);
    r.root.rotation.y = -0.15;
    this.stage.scene.add(r.root);
  }
  sold() {
    this.sign?.dispose();
    this.sign = undefined;
  }
  /** Statue of a unique monster already beaten. */
  trophy(i: number) {
    const a = buildMonster(UNIQUES[i].monster, true);
    const u = a.rig.skin.u;
    u.uTinge.value = 0.92;
    u.uHue.value.set('#ffcf6a');
    // A skinned body needs its bones in place to be measured.
    a.root.updateMatrixWorld(true);
    const box = new Box3().setFromObject(a.root);
    const size = box.getSize(new Vector3());
    a.root.scale.multiplyScalar(0.5 / Math.max(size.x * 1.05, size.y, size.z * 0.7));
    const n = this.statues.length;
    const { x, z } = this.wall;
    a.root.position.set(x - 2.8 + n * 0.51, SHELF + 0.04, z + 0.4);
    this.settle(a.rig);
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
      const k = Math.min(1.24 / size.x, 1.02 / size.y);
      const [x, y, z] = [this.wall.x + FRAMES[i], HANG, this.wall.z + 0.2];
      this.settle(rig);
      rig.root.removeFromParent();
      rig.root.rotation.set(...turn);
      rig.root.scale.setScalar(k);
      rig.root.position.set(x - mid.x * k, y - mid.y * k, z + 0.16 - mid.z * k);
      this.stage.scene.add(rig.root);
      this.shown[i] = rig;
    });
  }
  dispose() {
    [this.sign, ...this.statues, ...this.shown].forEach((r) => r?.dispose());
  }
}
