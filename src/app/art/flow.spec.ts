import { Clip } from './actor';
import { between, coil } from './flow';
import { V3 } from './kit';

const REST: V3 = [0, 0, 0];
const cut: Clip = {
  keys: [
    [0.17, { handR: [2, 0, 0], torso: [0, -1, 0] }, 20],
    [0.1, { handR: [-1, 0, 0], torso: [0, 0.6, 0] }, 38],
    [0.27, { handR: [-1.5, 0, 0], torso: [0, 1.1, 0] }, 13],
  ],
};
const at = (t: number) => between(cut, 'handR', t, REST, REST)[0];

describe('flow', () => {
  it('starts where the body was and goes through every pose', () => {
    expect(at(0)).toBe(0);
    const path = Array.from({ length: 34 }, (_, i) => at(i / 60));
    expect(Math.max(...path)).toBeGreaterThan(1.6);
    expect(Math.min(...path)).toBeLessThan(-1.3);
  });
  it('has no jumps, and a blow lasts several frames', () => {
    const step = Array.from({ length: 33 }, (_, i) => Math.abs(at((i + 1) / 60) - at(i / 60)));
    // Three radians of blow: a jump would do them in one or two frames.
    expect(Math.max(...step)).toBeLessThan(0.85);
    expect(step.filter((d) => d > 0.1).length).toBeGreaterThan(8);
  });
  it('is never still in the middle of a clip', () => {
    for (let t = 0.03; t < 0.5; t += 0.05) {
      const some = [0, 1, 2].some((i) => Math.abs(at(t + i * 0.017) - at(t + 0.05)) > 0.002);
      expect(some, `at ${t.toFixed(2)}`).toBe(true);
    }
  });
  it('shares the turn of the chest with the hip without changing where it looks', () => {
    const p = coil({ torso: [0, -1.1, 0] }, () => REST);
    expect(p['torso'][1] + p['body'][1]).toBeCloseTo(-1.1);
    expect(p['body'][1]).toBeLessThan(-0.3);
    expect(p['thighL'][1]).toBeGreaterThan(0.2);
  });
});
