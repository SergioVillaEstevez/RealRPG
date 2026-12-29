import { MANNERS, pluck, rootOf } from './band';
import { EFFECTS } from './effects';
import { luck, RATE } from './pen';
import { levelsOf, sound } from './sound';

describe('sound', () => {
  it('keeps the levels, and does not trust what is broken', () => {
    expect(levelsOf('{"music":0,"noises":0.4}')).toEqual({ music: 0, noises: 0.4 });
    for (const bad of [null, '', '{', 'null', '{"music":9,"noises":"a"}'])
      expect(levelsOf(bad)).toEqual({ music: 0.7, noises: 0.8 });
  });
  it('says nothing, and breaks nothing, before the first touch', () => {
    sound.fx('impacto');
    sound.score('hogar');
    sound.air({ viento: 1 });
    sound.score(null);
  });
  it('has the same luck with the same seed', () => {
    const [a, b] = [luck(3), luck(3)];
    for (let i = 0; i < 20; i++) expect(a()).toBe(b());
  });
  it('tunes the strings', () => {
    for (const f of [110, 220, 440, 880]) {
      const d = pluck(f, 0.6, 0.4, 2);
      // The delay at which it looks most like itself is its period.
      const at = (lag: number) => {
        let s = 0;
        for (let i = 4000; i < 12000; i++) s += d[i] * d[i + lag];
        return s;
      };
      const near = Math.round(RATE / f);
      let best = near;
      for (let l = Math.floor(near * 0.8); l < near * 1.25; l++) if (at(l) > at(best)) best = l;
      const [x, y, z] = [at(best - 1), at(best), at(best + 1)];
      const exact = best + (x - z) / (2 * (x - 2 * y + z));
      expect(Math.abs(1200 * Math.log2(RATE / exact / f))).toBeLessThan(8);
    }
  });
  it('never plays a note too far from the one it learnt', () => {
    for (let k = 24; k < 97; k++) expect(Math.abs(k - rootOf(k))).toBeLessThanOrEqual(2);
  });
  it('leaves room for all to sound together', () => {
    for (const [n, e] of Object.entries(EFFECTS)) {
      expect(e.g, n).toBeLessThanOrEqual(0.75);
      expect(e.s, n).toBeLessThan(5);
    }
    // The longest note of the slowest piece still fits in what was learnt.
    for (const m of Object.values(MANNERS))
      if (m.held && m.secs > 5) expect(m.secs).toBeGreaterThan((4 * 60) / 58 + m.tail);
  });
});
