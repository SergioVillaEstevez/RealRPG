import {
  bossPack,
  chestIn,
  layout,
  Layout,
  newRun,
  packEncounter,
  sees,
  slide,
  tileAt,
} from './dungeon';
import { cavern } from './cave';
import { Rank } from './models';

/** Tiles a body can walk to from the entrance. */
function reach(l: Layout, sealed: boolean) {
  const { x, z } = l.rooms[0];
  const seen = new Set([`${x},${z}`]);
  const queue = [{ x, z }];
  for (let p; (p = queue.pop());)
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const to = { x: p.x + dx, z: p.z + dz };
      const k = `${to.x},${to.z}`;
      if (seen.has(k)) continue;
      const got = slide(l, p, dx, dz, 0.32, sealed);
      if (Math.hypot(got.x - to.x, got.z - to.z) > 0.45) continue;
      seen.add(k);
      queue.push(to);
    }
  return [...seen].map((k) => k.split(',').map(Number));
}
const close = (at: number[][], p: { x: number; z: number }, d: number) =>
  at.some(([x, z]) => Math.hypot(x - p.x, z - p.z) < d);

describe('dungeons', () => {
  const seeds = Array.from({ length: 150 }, (_, i) => i * 7919 + 3);

  it('can always be finished: key first, boss after the door', () => {
    for (const seed of seeds) {
      const l = layout(seed, (seed % 6) as Rank, 20);
      expect(l).toEqual(layout(seed, (seed % 6) as Rank, 20));
      const shut = reach(l, true);
      const free = reach(l, false);
      l.chests.forEach((c) => {
        expect(close(shut, c, 1.5)).toBe(c.kind !== 'jefe');
        expect(close(free, c, 1.5)).toBe(true);
      });
      l.packs.forEach((p) => {
        expect(close(free, p, 1)).toBe(true);
        expect(close(shut, p, 1)).toBe(!p.boss);
      });
      expect(close(shut, l.spring, 1.75)).toBe(true);
      expect(close(shut, l.door, 2.2)).toBe(true);
      expect(close(shut, l.exit, 0.9)).toBe(true);
      expect(close(free, l.portal, 1.1)).toBe(true);
      // Nobody waits next to where you appear.
      l.packs.forEach((p) =>
        expect(Math.hypot(p.x - l.rooms[0].x, p.z - l.rooms[0].z)).toBeGreaterThan(8),
      );
    }
  }, 20_000);

  it('never lets anyone through a wall, a column or the sealed door', () => {
    const l = layout(11, 2, 20);
    for (let i = 0; i < 400; i++) {
      let at = { x: l.door.x, z: l.door.z + 2 };
      const a = i * 0.7;
      for (let k = 0; k < 40; k++) at = slide(l, at, Math.cos(a + k), Math.sin(a + k), 0.32, true);
      expect(tileAt(l, at.x, at.z)).toBeGreaterThan(0);
      expect(at.z).toBeGreaterThan(l.door.z);
    }
    expect(sees(l, { x: l.door.x, z: l.door.z + 2 }, { x: l.door.x, z: l.door.z - 2 }, true)).toBe(
      false,
    );
  });

  it('gives a group its fight and the boss chest always a piece', () => {
    for (const seed of seeds.slice(0, 40)) {
      const run = newRun(seed, 0, 1);
      const l = layout(run.seed, run.rank, run.level);
      const enc = packEncounter(l, run, bossPack(l));
      expect(enc.foes[0].boss).toBe(true);
      expect(enc.kind).toBe('mazmorra');
      expect(chestIn(l, run, 3, 'mago').items.length).toBeGreaterThan(0);
      expect(chestIn(l, run, 3, 'mago').gold).toBe(chestIn(l, run, 3, 'mago').gold);
    }
  });
});

describe('caves', () => {
  it('leads everywhere, and nobody waits at the entrance', () => {
    for (let i = 0; i < 90; i++) {
      const [seed, rank] = [i * 7919 + 3, (i % 6) as Rank];
      const deep = i % 3 === 0;
      const l = cavern(seed, rank, 20, deep);
      expect(l).toEqual(cavern(seed, rank, 20, deep));
      expect(l.chests.length).toBe(deep ? 7 : 4);
      expect(l.packs[bossPack(l)].boss).toBe(true);
      expect(l.chests[3].kind).toBe('jefe');
      const free = reach(l, false);
      l.chests.forEach((c) => expect(close(free, c, 1.5)).toBe(true));
      l.packs.forEach((p) => {
        expect(close(free, p, 1)).toBe(true);
        expect(Math.hypot(p.x - l.rooms[0].x, p.z - l.rooms[0].z)).toBeGreaterThan(7);
      });
      l.veins!.forEach((v) => expect(close(free, v, 1.45)).toBe(true));
      expect(l.veins!.length).toBeGreaterThan(4);
      expect(close(free, l.spring, 1.9)).toBe(true);
      expect(close(free, l.exit, 0.9)).toBe(true);
      expect(close(free, l.portal, 1.1)).toBe(true);
    }
  }, 20_000);
});
