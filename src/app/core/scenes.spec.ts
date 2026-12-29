import { Save } from './models';
import { album, SCENES, sceneNow, sceneOf } from './scenes';
import { CHAPTERS, SIGNS, TALE } from './tales';

/** Everything that is seen when playing from this step to the end. */
function watch(from: number) {
  const s: Pick<Save, 'finds' | 'tale'> = { tale: { step: from, n: 0 }, finds: [] };
  const seen: string[] = [];
  for (let step = from; step <= TALE.length; step++) {
    s.tale = { step, n: 0 };
    for (let id = sceneNow(s); id; id = sceneNow(s)) {
      seen.push(id);
      s.finds!.push('h:' + id);
    }
  }
  return { seen, s };
}

describe('scenes of the tale', () => {
  it('opens every chapter once and in order', () => {
    const { seen, s } = watch(0);
    expect(seen).toEqual([
      'prologo',
      ...[0, 1, 2, 3, 4, 5].map((i) => 'c' + i),
      'rey',
      ...[6, 7, 8, 9].map((i) => 'c' + i),
      'final',
    ]);
    expect(SIGNS.length).toBe(CHAPTERS.length);
    expect(new Set(TALE.map((t) => t.chapter)).size).toBe(CHAPTERS.length);
    // Of the endings, only the one that was chosen.
    expect(album(s).some((x) => x.id === 'coser')).toBe(false);
    s.finds!.push('h:coser');
    expect(album(s).map((x) => x.id)).toEqual([...seen, 'coser']);
  });
  it('goes on for those who had finished the first six chapters', () => {
    const old = TALE.findIndex((t) => t.chapter === 6);
    expect(watch(old).seen[0]).toBe('c6');
    expect(album({ tale: { step: old, n: 0 } }).length).toBe(8);
    // In the middle of a count nothing interrupts.
    expect(sceneNow({ tale: { step: 0, n: 1 } })).toBeUndefined();
  });
  it('has words for every view, and an ending for every answer', () => {
    for (const s of SCENES) {
      expect(s.shots.length).toBeGreaterThan(0);
      for (const o of s.ask?.options ?? []) expect(sceneOf(o.to)).toBeTruthy();
      for (const x of s.shots) expect(x.text.length).toBeLessThan(150);
    }
  });
});
