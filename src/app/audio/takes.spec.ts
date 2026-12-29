import { SCENES } from '../core/scenes';
import { takeOf } from './takes';

describe('El sonido de las escenas', () => {
  it('gives every shot its own noises', () => {
    for (const s of SCENES)
      s.shots.forEach((shot, i) => {
        const t = takeOf(s, i);
        expect(t.cues.length, `${s.id} ${i}`).toBeGreaterThan(0);
        expect(Object.keys(t.air).length, `${s.id} ${i}`).toBeGreaterThan(0);
        // Nothing comes before its time, nor so often that it is a machine gun.
        for (const [, at, how] of t.cues) {
          expect(at).toBeGreaterThanOrEqual(0);
          if (how?.every) expect(how.every).toBeGreaterThan(0.7);
        }
        // Views that are not there would sound like another one.
        const same = SCENES.flatMap((x) => x.shots.map((y, j) => [x, y, j] as const)).filter(
          ([, y]) => y.at === shot.at && (y.view ?? 0) !== (shot.view ?? 0),
        );
        for (const [x, , j] of same) expect(takeOf(x, j).cues).not.toBe(t.cues);
      });
  });
  it('never tells two scenes in the same way', () => {
    const all = SCENES.map((s) =>
      JSON.stringify(s.shots.map((_, i) => [takeOf(s, i).cues, takeOf(s, i).piece])),
    );
    expect(new Set(all).size).toBe(SCENES.length);
  });
});
