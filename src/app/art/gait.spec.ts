import { Group, Vector3 } from 'three';
import { Actor, strideOf } from './actor';
import { HUMAN_CLIPS, humanBones, humanMotion } from './hunter';
import { Rig, Skin } from './kit';

const build = () => {
  const rig = new Rig(new Skin('#ffffff'));
  humanBones(rig);
  return new Actor(rig, 1.9, {}, {}, humanMotion);
};
/** Heel and ball of each foot. */
const soles = (root: Group, a: Actor) => {
  root.updateMatrixWorld(true);
  return ['L', 'R'].flatMap((s) =>
    [-0.05, 0.115].map((z) =>
      new Vector3(0, -0.072, z).applyMatrix4(a.rig.bones['foot' + s].matrixWorld),
    ),
  );
};
const walk = (run: number, v: number, see: (a: Actor) => void) => {
  const a = build();
  a.walking = 1;
  a.gait = { phase: 0, run };
  for (let i = 0; i < 180; i++) {
    a.gait.phase += ((v / 60) * Math.PI * 2) / strideOf(run);
    a.update(1 / 60);
    if (i > 90) see(a);
  }
};

describe('gait', () => {
  it('keeps the feet above the ground and always near it when walking', () => {
    walk(0, 2, (a) => {
      const low = Math.min(...soles(a.root, a).map((p) => p.y));
      expect(low).toBeGreaterThan(-0.03);
      expect(low).toBeLessThan(0.05);
    });
  });
  it('leaves the ground with both feet when running', () => {
    let high = 0;
    walk(1, 6.4, (a) => (high = Math.max(high, Math.min(...soles(a.root, a).map((p) => p.y)))));
    expect(high).toBeGreaterThan(0.05);
  });
  it('moves every joint of the leg without jumps', () => {
    for (const [run, v] of [
      [0, 2],
      [1, 6.4],
      [2, 9.4],
    ]) {
      const last: Record<string, number> = {};
      walk(run, v, (a) => {
        for (const n of ['thighL', 'shinL', 'footL', 'armL', 'foreL', 'torso']) {
          const x = a.rig.bones[n].rotation.x;
          if (n in last) expect(Math.abs(x - last[n]), `${n} at ${run}`).toBeLessThan(0.62);
          last[n] = x;
        }
      });
    }
  });
  it('rolls once over without stopping, over the floor and not through it', () => {
    const rig = new Rig(new Skin('#ffffff'));
    humanBones(rig);
    const a = new Actor(rig, 1.9, {}, HUMAN_CLIPS, humanMotion);
    for (let i = 0; i < 30; i++) a.update(1 / 60);
    a.play('roll');
    let [last, low, deep] = [0, 9, 9];
    for (let i = 0; i < 34; i++) {
      a.update(1 / 60);
      const { x } = rig.bones['body'].rotation;
      if (i > 3 && i < 30) expect(x, `frame ${i}`).toBeGreaterThan(last);
      last = x;
      a.root.updateMatrixWorld(true);
      const y = (n: string) => new Vector3().setFromMatrixPosition(rig.bones[n].matrixWorld).y;
      low = Math.min(low, y('body'));
      for (const n of ['head', 'footL', 'footR', 'shinL', 'shinR']) {
        deep = Math.min(deep, y(n));
      }
    }
    expect(last).toBeGreaterThan(5.5);
    expect(low).toBeLessThan(0.35);
    expect(deep).toBeGreaterThan(-0.05);
  });
});
