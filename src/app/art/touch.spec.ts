import { Quaternion, Vector3 } from 'three';
import { humanBones } from './hunter';
import { Rig, Skin } from './kit';
import { BONES, open } from './moves';
import type { Take } from './mover';
import { spanOf, Touch } from './touch';

/** One move in which the right arm ends straight ahead, and another one with the left leg. */
const library = () => {
  const N = 11;
  const data: number[] = [];
  const clips: Record<string, [number, number]> = {};
  ['punch', 'kick', 'flying-knee'].forEach((name, c) => {
    clips[name] = [c * N, N];
    for (let i = 0; i < N; i++) {
      data.push(0, 0, 0);
      for (const n of BONES) {
        const q = new Quaternion();
        const u = i / (N - 1);
        if (!c && n === 'armR') q.setFromAxisAngle(new Vector3(0, 1, 0), (u * Math.PI) / 2);
        if (c === 1 && n === 'thighL') q.setFromAxisAngle(new Vector3(1, 0, 0), -u * 1.4);
        data.push(...q.toArray().map((v) => Math.round(v * 32767)));
      }
    }
  });
  const head = new TextEncoder().encode(JSON.stringify({ fps: 30, clips }));
  const pad = (4 - (head.length % 4)) % 4;
  const raw = new ArrayBuffer(4 + head.length + pad + data.length * 2);
  new DataView(raw).setUint32(0, head.length + pad, true);
  const bytes = new Uint8Array(raw, 4, head.length + pad).fill(32);
  bytes.set(head);
  new Int16Array(raw, 4 + head.length + pad).set(data);
  open(raw);
};
const take = (move: string): Take => ({ move, from: 0, hit: 0.33, to: 0.33, at: 0.2 });

describe('blows that get there', () => {
  beforeAll(library);
  const body = () => {
    const rig = new Rig(new Skin('#ffffff'));
    humanBones(rig);
    return rig;
  };
  it('know which hand or foot gives them, and how far it gets', () => {
    const rig = body();
    const fist = spanOf(take('punch'), 'p', rig)!;
    expect(fist.end).toBe('handR');
    expect(fist.far).toBeGreaterThan(0.35);
    expect(fist.high).toBeGreaterThan(1);
    const leg = spanOf(take('kick'), 'k', rig)!;
    expect(leg.end).toBe('footL');
    expect(leg.far).toBeGreaterThan(0.6);
    // A knee ends somewhere else.
    expect(spanOf(take('flying-knee'), 'k', rig)).toBeNull();
    expect(spanOf({ ...take('punch'), flip: true }, 'p', rig)!.end).toBe('handL');
  });
  it('end on the skin of the other, and nowhere before it is time', () => {
    const rig = body();
    const touch = new Touch();
    rig.bones['armR'].rotation.x = -1.3;
    rig.bones['foreR'].rotation.x = -0.5;
    const fist = () => rig.bones['handR'].getWorldPosition(new Vector3());
    rig.root.updateWorldMatrix(true, true);
    const free = fist();
    touch.aim(take('punch'), 'p', rig, (y, _from, to) => to.set(free.x + 0.1, y, free.z + 0.14));
    touch.reach(rig, 0.05);
    expect(fist().distanceTo(free)).toBe(0);
    expect(touch.landed).toBe(false);
    touch.reach(rig, 0.2);
    expect(touch.landed).toBe(true);
    // The knuckles are a hand further.
    expect(fist().distanceTo(touch.spot)).toBeLessThan(0.14);
    expect(fist().distanceTo(touch.spot)).toBeGreaterThan(0.06);
    touch.reach(rig, 0.2);
  });
});
