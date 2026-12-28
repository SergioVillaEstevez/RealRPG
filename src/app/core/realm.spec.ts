import {
  caches,
  campChest,
  campEnds,
  camps,
  guardsOf,
  doorOf,
  EDGE,
  heightAt,
  lostIn,
  pages,
  plaza,
  regionAt,
  rifts,
  roadGap,
  roamers,
  siteKey,
  sites,
  sources,
  stonesOf,
  TOWNS,
  townAt,
  UNIQUES,
  wander,
  WATER,
} from './realm';

/** Every spot of a grid that can be reached on foot from the capital: finer in the towns. */
function reach() {
  const W = EDGE * 2 + 1;
  const id = (x: number, z: number) => (x + EDGE) * W + z + EDGE;
  const start = plaza(TOWNS[0]);
  const seen = new Uint8Array(W * W);
  seen[id(start.x, start.z + 1)] = 1;
  const queue = [{ x: start.x, z: start.z + 1 }];
  for (let p; (p = queue.pop());) {
    const fine =
      townAt(p.x, p.z, 5) >= 0 ||
      sites().some((s) => Math.hypot(s.x - p.x, s.z - p.z) < 9) ||
      camps().some((s) => Math.hypot(s.x - p.x, s.z - p.z) < 14);
    for (const [ux, uz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      // Back to even numbers outside, or it would walk everything four times.
      const n = fine || (ux ? p.x : p.z) % 2 ? 1 : 2;
      const to = { x: p.x + ux * n, z: p.z + uz * n };
      if (Math.hypot(to.x, to.z) > EDGE || seen[id(to.x, to.z)]) continue;
      const got = wander(p, ux * n, uz * n, 0.32);
      if (Math.hypot(got.x - to.x, got.z - to.z) > 0.5) continue;
      seen[id(to.x, to.z)] = 1;
      queue.push(to);
    }
  }
  return (at: { x: number; z: number }, d: number) => {
    for (let x = Math.floor(at.x - d); x <= at.x + d; x++)
      for (let z = Math.floor(at.z - d); z <= at.z + d; z++)
        if (seen[id(x, z)] && Math.hypot(x - at.x, z - at.z) < d) return true;
    return false;
  };
}

describe('virtual world', () => {
  it('lets you walk to every town, shop, unique, rift, chest and nearly every monster', () => {
    const can = reach();
    for (const t of TOWNS) {
      expect(can(plaza(t), 1.5)).toBe(true);
      for (const k of ['herrero', 'alquimista', 'taberna'])
        expect(t.houses.filter((h) => h.kind === k).length).toBe(1);
      t.houses.forEach((h) => expect(can(doorOf(h), 1.5)).toBe(true));
      // Every building stands on its own ground, inside the wall.
      t.houses.forEach((a, i) => {
        expect(Math.hypot(a.x - t.x, a.z - t.z) + a.d).toBeLessThan(t.r - 1);
        for (const b of t.houses.slice(i + 1))
          expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(a.d + b.d + 0.3);
      });
      t.folk.forEach((f) => expect(can(f, 1.9)).toBe(true));
    }
    UNIQUES.forEach((u) => {
      expect(can(u, 1.5)).toBe(true);
      expect(regionAt(u.x, u.z)).toBe(u.rank);
      expect(townAt(u.x, u.z, 12)).toBe(-1);
    });
    const now = Date.UTC(2026, 11, 28, 10);
    for (let h = 0; h < 48; h++) {
      const open = rifts(now + h * 3_600_000);
      expect(open.length).toBe(24);
      open.forEach((r) => expect(can(r, 1.8)).toBe(true));
    }
    for (let day = 0; day < 20; day++) {
      const chests = caches({ x: 0, z: 0 }, 800, now + day * 86_400_000);
      expect(chests.length).toBeGreaterThan(40);
      expect(chests.filter((c) => can(c, 1.8)).length).toBe(chests.length);
    }
    const beasts = roamers({ x: 0, z: 0 }, 800, now);
    expect(beasts.length).toBeGreaterThan(160);
    expect(beasts.filter((b) => can(b, 3)).length / beasts.length).toBeGreaterThan(0.95);

    // Three camps in each region, that can be entered and give their chest.
    expect(camps().map((c) => c.id)).toEqual(Array.from({ length: 18 }, (_, i) => i));
    expect(new Set(camps().map(campChest)).size).toBe(18);
    for (const c of camps()) {
      expect(regionAt(c.x, c.z)).toBe(c.rank);
      expect(can(c.chest, 2)).toBe(true);
      const crew = guardsOf(c, campEnds(now));
      expect(crew.filter((g) => g.chief).length).toBe(1);
      crew.forEach((g) => expect(can(g, 1.5)).toBe(true));
      crew.forEach((g) => expect(beasts.some((b) => b.key === g.key)).toBe(true));
    }
    // Groups on their own leave each other room.
    const loose = beasts.filter((b) => b.camp === undefined);
    for (const a of loose)
      for (const b of loose)
        if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(20);

    // Towers, ruins, caves, pages and lost people.
    expect(new Set(sites().map(siteKey)).size).toBe(18);
    for (const p of sites()) {
      expect(can({ x: p.x + Math.sin(p.face) * 2.6, z: p.z + Math.cos(p.face) * 2.6 }, 1.5)).toBe(
        true,
      );
      if (p.kind === 'ruina') stonesOf(p).forEach((q) => expect(can(q, 1.9)).toBe(true));
    }
    expect(pages().length).toBe(12);
    pages().forEach((p) => expect(can(p, 1.6)).toBe(true));
    for (let day = 0; day < 30; day++)
      for (const rank of [0, 1, 2, 3, 4, 5] as const)
        expect(can(lostIn(rank, day), 1.8)).toBe(true);
    const all = sources({ x: 0, z: 0 }, 800, now);
    const of = (k: string) => all.filter((x) => x.kind === k);
    for (const k of ['planta', 'veta', 'pesca']) expect(of(k).length).toBeGreaterThan(25);
    const near = all.filter((x) => can(x, x.kind === 'pesca' ? 5 : 1.8));
    expect(near.length / all.length).toBeGreaterThan(0.95);
  }, 30_000);

  it('keeps towns safe and roads dry', () => {
    for (const b of roamers({ x: 0, z: 0 }, 800, 5e11)) expect(townAt(b.x, b.z, 8)).toBe(-1);
    for (let x = -660; x < 660; x += 3)
      for (let z = -660; z < 660; z += 3)
        if (roadGap(x, z) < 1.5) expect(heightAt(x, z)).toBeGreaterThan(WATER);
  });
});
