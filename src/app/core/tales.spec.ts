import { felled, gathered, MATS, RECIPES } from './craft';
import { Save } from './models';
import { MOUNTS, mountOf } from './mounts';
import { propsNear, sources, TOWNS, UNIQUES } from './realm';
import { SELF } from './specs';
import {
  advance,
  chatWith,
  Deed,
  DIARY,
  doneOf,
  errandsOn,
  facing,
  Goal,
  needOf,
  PEOPLE,
  RIDDLES,
  TALE,
} from './tales';

const save = (x: Partial<Save> = {}) => ({ level: 50, ...x }) as Save;
const deed = (g: Goal): Deed => ({ ...g }) as Deed;

describe('tale and errands', () => {
  it('can be followed from start to end, talking to people who exist', () => {
    let s = save();
    for (const [i, step] of TALE.entries()) {
      const g = step.goal;
      if (g.do === 'hablar') {
        expect(PEOPLE.some((p) => p.name === g.who)).toBe(true);
        expect(chatWith(s, g.who, [], 1)).toEqual({
          kind: 'cuento',
          lines: step.lines,
          replies: step.replies,
        });
      }
      if (g.do === 'llegar') expect(TOWNS[g.id]).toBeTruthy();
      if (g.do === 'unico') expect(step.text).toContain(UNIQUES[g.id].name);
      // The one with the face of the player waits only for its own step.
      expect(facing(s)).toBe(g.do === 'unico' && g.id === SELF);
      // Something else does not count.
      expect(advance(s, { do: 'llegar', id: 77 }, 1).steps.length).toBe(0);
      const r = advance(s, deed(g), 1);
      expect(r.steps).toEqual([step]);
      s = { ...s, ...r.save };
      expect(s.tale).toEqual({ step: i + 1, n: 0 });
    }
    expect(chatWith(s, 'Madre Candil', ['x'], 3).kind).not.toBe('cuento');
  });
  it('gives errands that can be taken, done and paid', () => {
    const kinds = new Set<string>();
    for (let day = 20270101; day < 20270131; day++) {
      const list = errandsOn(day);
      expect(list.length).toBeGreaterThan(2);
      for (const e of list) {
        kinds.add(e.kind);
        const s0 = save({ tale: { step: 999, n: 0 } });
        expect(chatWith(s0, e.who, [], day).kind).toBe('pide');
        const s1 = { ...s0, errands: { day, list: { [e.id]: 0 } } };
        const end = e.kind === 'llevar' ? (e.goal as { who: string }).who : e.who;
        if (e.kind !== 'llevar') {
          expect(chatWith(s1, end, ['x'], day).kind).toBe('nada');
          const r = advance(s1, deed(e.goal), day);
          expect(r.ready).toEqual([e]);
          expect(doneOf(r.save as Save, e.id, day)).toBe(needOf(e.goal));
          Object.assign(s1, r.save);
        }
        const c = chatWith(s1, end, [], day);
        expect(c.kind).toBe('paga');
        // Paid, or left for tomorrow: it is over.
        s1.errands = { day, list: { [e.id]: -1 } };
        expect(chatWith(s1, e.who, ['x'], day).kind).toBe('nada');
      }
    }
    expect(kinds.size).toBe(4);
  });
  it('has riddles with one answer each, and a page for every place', () => {
    for (const r of RIDDLES) expect([...r.order].sort()).toEqual([0, 1, 2, 3]);
    expect(new Set(RIDDLES.map((r) => r.order.join())).size).toBe(6);
    expect(DIARY.length).toBe(12);
  });
  it('gathers what recipes ask for', () => {
    const all = sources({ x: 0, z: 0 }, 800, 1e12);
    const got = new Set(all.flatMap((x) => Object.keys(gathered(x, false, false))));
    for (const p of propsNear({ x: 0, z: 0 }, 100))
      for (const m of Object.keys(felled(p, 1))) got.add(m);
    expect([...got].sort()).toEqual(Object.keys(MATS).sort());
    for (const r of RECIPES) for (const m of Object.keys(r.needs)) expect(got.has(m)).toBe(true);
    expect(mountOf(save()).id).toBe('lobo');
    expect(new Set(MOUNTS.map((m) => m.id)).size).toBe(MOUNTS.length);
  });
});
