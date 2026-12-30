import { BoxGeometry, Mesh, Quaternion, Vector3 } from 'three';
import { humanBones } from './hunter';
import { Rig, Skin } from './kit';
import { Arms, GRIP, WRIST } from './limbs';

const build = () => {
  const rig = new Rig(new Skin('#ffffff'));
  humanBones(rig);
  for (const s of ['L', 'R']) {
    rig.bone('arms' + s, 'hand' + s, [0, 0, 0]);
    rig.bones['arms' + s].position.set(0, 0, GRIP);
  }
  rig.bones['armsR'].add(new Mesh(new BoxGeometry()));
  return { rig, arms: new Arms(rig), b: rig.bones };
};
type Made = ReturnType<typeof build>;
const put = ({ b }: Made, s: string, arm: number[], fore: number, hand: number[]) => {
  b['arm' + s].rotation.set(arm[0], arm[1], arm[2]);
  b['fore' + s].rotation.set(fore, 0, 0);
  b['hand' + s].rotation.set(hand[0], hand[1], hand[2]);
};
const at = ({ rig, b }: Made, n: string) => {
  rig.root.updateMatrixWorld(true);
  return b['torso'].worldToLocal(b[n].getWorldPosition(new Vector3()));
};
const aim = ({ rig, b }: Made) => {
  rig.root.updateMatrixWorld(true);
  return new Vector3(0, 1, 0).applyQuaternion(b['armsR'].getWorldQuaternion(new Quaternion()));
};
const settle = (m: Made, pose: () => void, both = false) => {
  for (let i = 0; i < 90; i++) {
    m.arms.undo();
    pose();
    m.arms.shape(1 / 60, { rest: false, both });
  }
};

describe('arms', () => {
  it('keep the hand and the weapon where the pose wants them, and never break the wrist', () => {
    for (const [arm, fore, hand] of [
      [[-1.4, 0, 0.5], -0.6, [2.9, 0, 0]],
      [[-2.3, 0, -0.5], -0.8, [1.0, 0, 0.6]],
      [[-1, 0, -1.2], -1.2, [2.2, 0.8, 0]],
    ] as [number[], number, number[]][]) {
      const m = build();
      const pose = () => put(m, 'R', arm, fore, hand);
      pose();
      const [was, way] = [at(m, 'handR'), aim(m)];
      settle(m, pose);
      expect(at(m, 'handR').distanceTo(was)).toBeLessThan(0.05);
      expect(aim(m).dot(way)).toBeGreaterThan(0.999);
      const seen = m.arms.wrist.R!;
      const axis = new Vector3(0, 1, 0).applyQuaternion(seen);
      expect(Math.acos(axis.y)).toBeLessThan(Math.hypot(WRIST.edge[1], WRIST.palm) + 0.01);
      // The elbow does not go through the chest.
      expect(at(m, 'foreR').x).toBeLessThan(0);
    }
  });
  it('give the pose back as it was', () => {
    const m = build();
    put(m, 'R', [-1.4, 0, 0.5], -0.6, [2.9, 0, 0]);
    m.arms.shape(1, { rest: false, both: false });
    m.arms.undo();
    expect(m.b['armR'].rotation.x).toBeCloseTo(-1.4);
    expect(m.b['handR'].rotation.x).toBeCloseTo(2.9);
  });
  it('both hands close around the hilt of a great sword', () => {
    const m = build();
    settle(
      m,
      () => {
        put(m, 'R', [-1.0, 0, -0.1], -0.7, [1.9, 0, 0]);
        put(m, 'L', [-1.0, 0, -0.4], -0.8, [1.9, 0, 0]);
      },
      true,
    );
    const gap = at(m, 'armsL').sub(at(m, 'armsR'));
    expect(gap.length()).toBeLessThan(0.16);
    expect(gap.length()).toBeGreaterThan(0.07);
  });
});
