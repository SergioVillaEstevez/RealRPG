import { hourAt, isNight, nightAt, weatherAt } from './sky';

describe('sky of the virtual world', () => {
  it('goes from day to night and back without jumps', () => {
    let dark = 0;
    for (let t = 0; t < 1440; t++) {
      const now = 1.8e12 + t * 1000;
      expect(hourAt(now)).toBeGreaterThanOrEqual(0);
      expect(hourAt(now)).toBeLessThan(24);
      expect(Math.abs(nightAt(now) - nightAt(now + 1000))).toBeLessThan(0.03);
      if (isNight(now)) dark++;
    }
    expect(dark / 1440).toBeGreaterThan(0.3);
    expect(dark / 1440).toBeLessThan(0.45);
  });
  it('brings each region its own weather, now and then', () => {
    const seen = ([0, 1, 2, 3, 4, 5] as const).map((r) => {
      const kinds = Array.from({ length: 300 }, (_, i) => weatherAt(r, i * 420_000 + 2e5).kind);
      expect(kinds.filter((k) => k === 'claro').length).toBeGreaterThan(90);
      return [...new Set(kinds)].sort().join();
    });
    expect(seen).toEqual([
      'claro,lluvia',
      'claro,nieve',
      'arena,claro',
      'claro,lluvia,niebla',
      'ceniza,claro',
      'claro,esquirlas',
    ]);
  });
});
