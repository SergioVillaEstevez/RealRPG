import { CLASSES, START } from './data';
import { derive, fieldEncounter } from './rules';
import { Kit, noBonus } from './skills';
import { Event, prone, Skirmish } from './skirmish';
import { closes, COMBOS, FEATS_OF, follow, Limb, MOVES, near, placeOf, SINGLE } from './strings';

const flat = {
  height: () => 0,
  move: (a: { x: number; z: number }, x: number, z: number) => ({ x: a.x + x, z: a.z + z }),
};
/** Presses the buttons of a string against one beast, or several, that stand in front. */
function give(path: string, boss = false, at = [{ x: 0, z: 1.8 }], life = 1e6) {
  const kit: Kit = { bonus: noBonus(), skills: CLASSES.guerrero.skills, fists: true };
  const me = derive('guerrero', 10, START, {});
  const f = new Skirmish('guerrero', { ...me, haste: 1 }, 10, 1, kit, 3, flat);
  const e = fieldEncounter(7, 10, false);
  const foes = at.map(() => ({ ...e.foes[0], boss, hp: life, atk: 0 }));
  const all = f.add('g', { ...e, foes }, at);
  f.wake('g');
  const hero = { x: 0, z: 0, face: 0, high: 0, rolled: 9 };
  const seen: Event[] = [];
  const steps: number[] = [];
  const keys = [...path] as Limb[];
  let top = 0;
  for (let t = 0; t < 4; t += 0.02) {
    // As in the world, each blow steps into it.
    hero.z += Math.max(0, Math.min(0.1, all[0].z - hero.z - 1.6));
    seen.push(...f.tick(0.02, hero));
    if (keys.length) {
      const hit = f.attack({ limb: keys[0] });
      if (hit) steps.push((keys.shift(), hit.step));
    }
    top = Math.max(top, ...all.map((r) => r.air));
  }
  return { f, all, seen, steps, top, life };
}

describe('strings of the fists and the legs', () => {
  it('goes on from any press, and always comes to an end', () => {
    const walk = (path: string) => {
      expect(path.length).toBeLessThan(5);
      for (const l of ['p', 'k'] as const) {
        const to = follow(path, l);
        expect(MOVES[to.step].limb).toBe(l);
        if (closes(path)) expect(to.path).toBe(l);
        else if (to.path !== l || !path) walk(to.path);
      }
    };
    walk('');
  });

  it('does not make a leg wait for a fist, nor the other way round', () => {
    const { f, all } = give('');
    const run = (time: number) => {
      // Always in front of it, wherever it goes.
      const near = () => ({ x: all[0].x, z: all[0].z - 1.6, face: 0, high: 0, rolled: 9 });
      for (let t = 0; t < time; t += 0.01) f.tick(0.01, near());
    };
    f.attack({ limb: 'p' });
    run(0.02);
    // The same one waits for its turn.
    expect(f.cede('p')).toBeNull();
    const force = f.cede('k')!;
    expect(force).toBeGreaterThan(0.45);
    expect(force).toBeLessThan(0.6);
    expect(MOVES[f.attack({ limb: 'k', force })!.step].id).toBe('circular');
    run(0.5);
    // Only the kick has landed.
    expect(all[0].hp).toBeLessThan(1e6);
    expect(f.combo).toBe(1);
    run(1.5);
    // Those that nobody saw count too: fist, fist, fist and leg is still the axe.
    f.attack({ limb: 'p' });
    run(0.05);
    expect(f.cede('k', ['p', 'p'])).toBeLessThan(0.6);
    expect(MOVES[f.attack({ limb: 'k' })!.step].id).toBe('hacha');
    // And with nothing under way there is nothing to leave.
    run(2);
    expect(f.cede('p')).toBeNull();
  });

  it('ends each one in a blow of its own that does something', () => {
    const ends = COMBOS.map((c) => {
      expect(closes(c.path)).toBe(true);
      expect(FEATS_OF[c.feat]).toBeTruthy();
      return follow(c.path.slice(0, -1), c.path.at(-1) as Limb).step;
    });
    expect(new Set(ends).size).toBe(COMBOS.length);
    // And nothing closes without a name.
    const names = new Set(COMBOS.map((c) => c.path));
    const walk = (p: string): string[] =>
      p && closes(p) ? [p] : ['p', 'k'].flatMap((l) => walk(p + l));
    expect(walk('').every((p) => names.has(p))).toBe(true);
    expect(near('pp').map((n) => [n.limb, n.combo.name])).toEqual([['k', 'Tornado']]);
    for (const s of Object.values(SINGLE))
      for (const id of Object.values(s)) expect(placeOf(id)).toBeGreaterThan(-1);
  });

  it('gives in a fight the blow that was asked for', () => {
    for (const c of COMBOS) {
      const { steps, all, life } = give(c.path);
      const last = follow(c.path.slice(0, -1), c.path.at(-1) as Limb).step;
      expect(steps.length).toBe(c.path.length);
      expect(steps.at(-1)).toBe(last);
      expect(all[0].hp).toBeLessThan(life);
    }
  });

  it('lifts, knocks down and throws the small ones, and never the great', () => {
    for (const c of COMBOS.filter((o) => ['alza', 'tumba', 'lanza'].includes(o.feat))) {
      const small = give(c.path);
      expect(small.seen.some((e) => e.t === 'flung' && e.feat === c.feat)).toBe(true);
      expect(small.seen.some((e) => e.t === 'thud')).toBe(true);
      expect(prone(small.all[0])).toBe(false);
      expect(small.top).toBeGreaterThan(0);
      if (c.feat === 'alza') expect(small.top).toBeGreaterThan(1);
      const great = give(c.path, true);
      expect(great.seen.some((e) => e.t === 'flung')).toBe(false);
      expect(great.top).toBe(0);
    }
  });

  it('keeps in the air whoever is hit there, but not for ever', () => {
    const { seen, all } = give('pkppppppppppppp');
    expect(seen.filter((e) => e.t === 'thud').length).toBeGreaterThan(0);
    expect(all[0].air).toBeLessThan(3.5);
  });

  it('reaches all around with those that crush', () => {
    const round = [
      { x: 0, z: 1.8 },
      { x: 1.8, z: 0 },
      { x: -1.8, z: 0 },
    ];
    for (const c of COMBOS.filter((o) => o.feat === 'aplasta')) {
      const { all, life } = give(c.path, false, round);
      expect(all.every((r) => r.hp < life)).toBe(true);
    }
  });
});
