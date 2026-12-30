import { STYLES, Hold, weighty, TEMPO } from '../core/styles';
import { Clip } from './actor';
import { clipsOf } from './combos';
import { EVADES } from './evasions';

const long = (c: Clip) => c.keys.reduce((n, [d]) => n + d, 0);

describe('richness of the gestures', () => {
  it('no way of getting out of a blow is a single pose, nor takes longer than it did', () => {
    const most = { shade: 0.38, blink: 0.36, parry: 0.3, deflect: 0.38, nova: 0.48, backstep: 0.4 };
    for (const [name, secs] of Object.entries(most)) {
      const c = EVADES[name as keyof typeof EVADES]!;
      expect(c.keys.length).toBeGreaterThanOrEqual(6);
      expect(long(c)).toBeLessThanOrEqual(secs + 1e-6);
    }
  });
  it('every blow of every weapon goes through five poses or more and fits before the next', () => {
    for (const hold of Object.keys(STYLES) as Hold[]) {
      const steps = weighty(hold);
      (clipsOf(hold).attack as Clip[]).forEach((c, i) => {
        expect(c.keys.length).toBeGreaterThanOrEqual(5);
        expect(long(c) * TEMPO[hold]).toBeLessThanOrEqual(steps[i % steps.length].cd + 0.05);
      });
    }
  });
});
