import { force, meets, passes } from './aim';

const who = { at: { x: 0, y: 0, z: 10 }, tall: 1.9, r: 0.45, head: { x: 0, y: 1.7, z: 10 } };
const from = { x: 0, y: 1.6, z: 0 };
const to = (x: number, y: number, z: number) => {
  const [a, b, c] = [x - from.x, y - from.y, z - from.z];
  const l = Math.hypot(a, b, c);
  return { x: a / l, y: b / l, z: c / l };
};

describe('aiming by hand', () => {
  it('tells the head from the body', () => {
    expect(meets(from, to(0, 1.7, 10), who)?.weak).toBe(true);
    expect(meets(from, to(0, 0.9, 10), who)?.weak).toBe(false);
  });
  it('misses over, beside and behind', () => {
    expect(meets(from, to(0, 2.6, 10), who)).toBeNull();
    expect(meets(from, to(0.9, 1, 10), who)).toBeNull();
    expect(meets(from, to(0, 1, -10), who)).toBeNull();
  });
  it('helps a finger or a stick a little', () => {
    expect(meets(from, to(0.65, 1, 10), who, 0.3)?.weak).toBe(false);
    expect(meets(from, to(1.4, 1, 10), who, 0.3)).toBeNull();
  });
  it('is worth more the further it is drawn', () => {
    expect(force(1)).toBeGreaterThan(force(0.5) * 1.3);
    expect(force(0)).toBeGreaterThan(0);
    expect(force(2)).toBe(force(1));
  });
  it('measures from above', () => {
    const p = passes({ x: 0, z: 0 }, Math.PI / 2, { x: 6, z: 1 });
    expect(p.t).toBeCloseTo(6);
    expect(p.off).toBeCloseTo(1);
  });
});
