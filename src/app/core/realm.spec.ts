import {
  caches,
  doorOf,
  EDGE,
  heightAt,
  plaza,
  regionAt,
  rifts,
  roadGap,
  roamers,
  TOWNS,
  townAt,
  UNIQUES,
  wander,
  WATER,
} from './realm';

/** Every two-metre spot that can be reached on foot from the capital. */
function reach() {
  const start = plaza(TOWNS[0]);
  const id = (x: number, z: number) => `${x},${z}`;
  const seen = new Set([id(start.x, start.z + 1)]);
  const queue = [{ x: start.x, z: start.z + 1 }];
  for (let p; (p = queue.pop());)
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const to = { x: p.x + dx, z: p.z + dz };
      if (seen.has(id(to.x, to.z)) || Math.hypot(to.x, to.z) > EDGE) continue;
      const got = wander(p, dx, dz, 0.32);
      if (Math.hypot(got.x - to.x, got.z - to.z) > 0.5) continue;
      seen.add(id(to.x, to.z));
      queue.push(to);
    }
  return (at: { x: number; z: number }, d: number) => {
    for (let x = Math.floor(at.x - d); x <= at.x + d; x++)
      for (let z = Math.floor(at.z - d); z <= at.z + d; z++)
        if (seen.has(id(x, z)) && Math.hypot(x - at.x, z - at.z) < d) return true;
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
      expect(open.length).toBe(12);
      open.forEach((r) => expect(can(r, 1.8)).toBe(true));
    }
    for (let day = 0; day < 20; day++) {
      const chests = caches({ x: 0, z: 0 }, 200, now + day * 86_400_000);
      expect(chests.length).toBeGreaterThan(12);
      expect(chests.filter((c) => can(c, 1.8)).length).toBe(chests.length);
    }
    const beasts = roamers({ x: 0, z: 0 }, 200, now);
    expect(beasts.length).toBeGreaterThan(45);
    expect(beasts.filter((b) => can(b, 3)).length / beasts.length).toBeGreaterThan(0.95);
  });

  it('keeps towns safe and roads dry', () => {
    for (const b of roamers({ x: 0, z: 0 }, 200, 5e11)) expect(townAt(b.x, b.z, 8)).toBe(-1);
    for (let x = -150; x < 150; x += 2)
      for (let z = -150; z < 150; z += 2)
        if (roadGap(x, z) < 1.5) expect(heightAt(x, z)).toBeGreaterThan(WATER);
  });
});
