import { enterable, floorOf, inside, reading, rumour, rummaged } from './inside';
import { TOWNS } from './realm';

describe('houses from the inside', () => {
  const all = TOWNS.flatMap((t, town) =>
    t.houses.flatMap((h, i) => {
      const r = inside(town, i);
      return r ? [{ r, h }] : [];
    }),
  );
  it('opens every house with a door, and only those', () => {
    TOWNS.forEach((t, town) =>
      t.houses.forEach((h, i) =>
        expect(!!inside(town, i)).toBe(enterable(h) && h.kind !== 'hogar'),
      ),
    );
    expect(new Set(all.map((a) => a.r.kind)).size).toBe(10);
    expect(inside(0, 3)).toEqual(inside(0, 3));
  });
  it('can be walked: everything useful and everybody is within reach of the door', () => {
    const seen = new Set<string>();
    for (const { r } of all) {
      const id = r.title + r.w + r.d;
      if (seen.has(id)) continue;
      seen.add(id);
      const g = floorOf(r);
      const step = 0.2;
      const key = (x: number, z: number) => Math.round(x / step) + ',' + Math.round(z / step);
      const been = new Map([[key(r.start.x, r.start.z), r.start]]);
      const todo = [r.start];
      while (todo.length) {
        const p = todo.pop()!;
        for (const [dx, dz] of [
          [step, 0],
          [-step, 0],
          [0, step],
          [0, -step],
        ]) {
          const q = g.move(p, dx, dz, 0.35);
          if (Math.hypot(q.x - p.x, q.z - p.z) < step * 0.9 || been.has(key(q.x, q.z))) continue;
          been.set(key(q.x, q.z), q);
          todo.push(q);
        }
      }
      const floor = [...been.values()];
      const near = (p: { x: number; z: number }) =>
        Math.min(...floor.map((q) => Math.hypot(q.x - p.x, q.z - p.z)));
      for (const s of r.spots) expect(near(s), id + ' ' + s.name + s.x).toBeLessThan(1.2);
      for (const p of r.people) expect(near(p), id + ' ' + p.name).toBeLessThan(1.6);
      expect(floor.length).toBeGreaterThan(300);
    }
  });
  it('says true things and never leaves too much in a drawer', () => {
    TOWNS.forEach((t, i) => expect(rumour(i)).toContain(t.name));
    expect(reading(5).text.length).toBeGreaterThan(40);
    let gold = 0;
    for (let i = 0; i < 400; i++) gold += rummaged('casa', 0, i * 977).gold;
    expect(gold / 400).toBeLessThan(10);
  });
});
