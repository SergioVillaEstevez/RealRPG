import { bar, barsOf, chord, climb, isDrum, melody, midi, Piece, TRACKS } from './score';

const ALL = Object.keys(TRACKS) as Piece[];

describe('music', () => {
  it('reads notes and chords', () => {
    expect(midi('A4')).toBe(69);
    expect(midi('Bb4')).toBe(70);
    expect(chord('F#m')).toEqual({ root: 6, tones: [0, 3, 7] });
    expect([1, 2, 3, 4].map((n) => climb(chord('C'), n))).toEqual([48, 52, 55, 60]);
  });
  it.each(ALL)('%s: each melody fills its section exactly', (p) => {
    const t = TRACKS[p];
    for (const { chords, tune } of Object.values(t.parts)) {
      if (!tune) continue;
      const words = tune.split(/[\s|]+/).filter(Boolean);
      const long = words.reduce((a, w) => a + +w.split(':')[1], 0);
      expect(long).toBeCloseTo(chords.split(' ').length * t.beats);
      // No note goes over the end of its bar, and it can be sung.
      const m = melody(tune);
      m.forEach((n) => expect((n.t % t.beats) + n.d).toBeLessThanOrEqual(t.beats + 1e-6));
      for (let i = 1; i < m.length; i++)
        expect(Math.abs(m[i].n - m[i - 1].n)).toBeLessThanOrEqual(12);
    }
  });
  it.each(ALL)('%s: what opens each bar of the melody belongs to its chord', (p) => {
    const t = TRACKS[p];
    for (const { chords, tune } of Object.values(t.parts)) {
      if (!tune) continue;
      const names = chords.split(' ');
      const m = melody(tune);
      const off = names.filter((c, i) => {
        const first = m.find((n) => Math.abs(n.t - i * t.beats) < 1e-6);
        const { root, tones } = chord(c);
        return first && !tones.includes((((first.n - root) % 12) + 12) % 12);
      });
      expect(off).toEqual([]);
    }
  });
  it.each(ALL)('%s: always something to hear, within what each instrument reaches', (p) => {
    const t = TRACKS[p];
    for (let i = 0; i < barsOf(t); i++)
      for (const heat of [0, 1]) {
        const l = bar(t, i, heat);
        expect(l.length).toBeGreaterThan(1);
        for (const n of l) {
          expect(n.t).toBeGreaterThanOrEqual(0);
          expect(n.t).toBeLessThan(t.beats);
          expect(n.g).toBeGreaterThan(0);
          if (!isDrum(n.i)) {
            expect(n.n).toBeGreaterThanOrEqual(24);
            expect(n.n).toBeLessThanOrEqual(96);
          }
        }
      }
  });
  it('gets fuller when things get worse, and starts again after the end', () => {
    const t = TRACKS.combate;
    const at = 14;
    expect(bar(t, at, 1).length).toBeGreaterThan(bar(t, at, 0).length);
    expect(bar(t, barsOf(t) + 3)).toEqual(bar(t, 3));
  });
});
