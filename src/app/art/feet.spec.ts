import { Vector3 } from 'three';
import { Actor } from './actor';
import { humanBones, humanMotion } from './hunter';
import { Rig, Skin } from './kit';

const build = () => {
  const rig = new Rig(new Skin('#ffffff'));
  humanBones(rig);
  return new Actor(rig, 1.9, {}, {}, humanMotion);
};
const ankle = (a: Actor, s: string) => {
  a.root.updateMatrixWorld(true);
  return new Vector3().setFromMatrixPosition(a.rig.bones['foot' + s].matrixWorld);
};
const run = (a: Actor, secs: number, each?: (t: number) => void) => {
  for (let t = 0; t < secs; t += 1 / 60) {
    each?.(t);
    a.update(1 / 60);
  }
};

describe('feet', () => {
  it('stay where they are when the body only sways', () => {
    const a = build();
    run(a, 1);
    const was = ankle(a, 'L');
    run(a, 1, (t) => a.root.position.set(Math.sin(t * 6) * 0.04, 0, 0));
    expect(ankle(a, 'L').distanceTo(was)).toBeLessThan(0.012);
  });
  it('step, one after the other, to follow the body', () => {
    const a = build();
    run(a, 1);
    let both = 0;
    run(a, 1.2, (t) => {
      a.root.position.z = Math.min(1, t);
      if (['L', 'R'].every((s) => ankle(a, s).y > 0.13)) both++;
    });
    run(a, 0.8);
    expect(both).toBe(0);
    for (const s of ['L', 'R']) expect(Math.abs(ankle(a, s).z - 1)).toBeLessThan(0.14);
  });
  it('look for the ground on a slope', () => {
    const a = build();
    a.floor = (x) => x * 0.5;
    run(a, 1);
    expect(ankle(a, 'L').y - ankle(a, 'R').y).toBeGreaterThan(0.05);
  });
  it('do not get lost when time stands still', () => {
    const a = build();
    run(a, 1);
    const was = ankle(a, 'R');
    for (let i = 0; i < 20; i++) a.update(0);
    expect(ankle(a, 'R').distanceTo(was)).toBeLessThan(0.02);
  });
});
