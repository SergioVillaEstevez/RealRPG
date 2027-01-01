import { FORMS, MAX_LEVEL } from './forms';
import { Encounter, Save } from './models';
import { Rng } from './rng';
import { gemsOf } from './rules';
import { ODDS, SURE, traded, wish, worthOf } from './wishes';

const save = (more: object = {}) =>
  ({ level: 20, hero: { cls: 'guerrero' }, spirits: [], ...more }) as unknown as Save;

describe('wishes', () => {
  it('gives as many as asked, and changes nothing by itself', () => {
    const s = save();
    const { prizes, hopes } = wish(s, 10, new Rng(3));
    expect(prizes.length).toBe(10);
    expect(s.spirits).toEqual([]);
    expect(hopes.myth).toBeLessThanOrEqual(10);
  });
  it('never goes further than it says without a spirit', () => {
    for (let seed = 1; seed < 40; seed++) {
      const { prizes } = wish(save(), 400, new Rng(seed));
      let [l, m] = [0, 0];
      for (const p of prizes) {
        l = p.stars >= 5 ? 0 : l + 1;
        m = p.stars === 6 ? 0 : m + 1;
        expect(l).toBeLessThan(SURE.legend);
        expect(m).toBeLessThan(SURE.myth);
      }
    }
  });
  it('keeps the odds that it tells', () => {
    // Without the help of the guarantee: one wish at a time, always as the first.
    const rng = new Rng(11);
    const n = 40_000;
    let [legend, myth, piece] = [0, 0, 0];
    for (let i = 0; i < n; i++) {
      const [p] = wish(save(), 1, rng).prizes;
      if (p.stars === 5) legend++;
      if (p.stars === 6) myth++;
      if (p.stars === 4) piece++;
    }
    expect(Math.abs(legend / n - ODDS.legend)).toBeLessThan(0.004);
    expect(Math.abs(myth / n - ODDS.myth)).toBeLessThan(0.002);
    expect(Math.abs(piece / n - ODDS.piece)).toBeLessThan(0.008);
  });
  it('makes the same one stronger, and gives gems once it can grow no more', () => {
    const { prizes, spirits } = wish(save(), 4000, new Rng(5));
    expect(new Set(spirits.map((s) => s.id)).size).toBe(spirits.length);
    for (const s of spirits) expect(s.n).toBe(MAX_LEVEL);
    const last = prizes.filter((p) => p.kind === 'espiritu').at(-1)!;
    expect(last.kind === 'espiritu' && last.gems).toBeGreaterThan(0);
    for (const p of prizes) if (p.kind === 'espiritu') expect(FORMS[p.id].stars).toBe(p.stars);
  });
  it('changes the monsters captured before for gems, only once', () => {
    const wolf = { key: 'lobo', monster: 'lobo', boss: false, rank: 2, n: 3 };
    const old = save({ spirits: [wolf], form: 'lobo', gems: 5 });
    const now = traded(old);
    expect(now.spirits).toEqual([]);
    expect(now.form).toBeUndefined();
    expect(now.gems).toBe(5 + worthOf(wolf));
    expect(traded(now)).toBe(now);
    expect(traded(save({ spirits: [wolf], form: 'monarca' })).form).toBe('monarca');
  });
  it('only gives gems for those who rule something', () => {
    const enc = (boss: boolean, more = {}) =>
      ({ rank: 2, foes: [{ boss }], ...more }) as unknown as Encounter;
    expect(gemsOf(enc(false))).toBe(0);
    expect(gemsOf(enc(true))).toBeGreaterThan(0);
    expect(gemsOf(enc(true, { legend: 0 }))).toBe(200);
  });
});
