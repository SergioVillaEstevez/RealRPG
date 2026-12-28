import { MONSTERS } from './data';
import { captured, formKit, formOf, FORMS, formTime, MAX_BOND, spiritOf } from './forms';
import { Encounter, Save } from './models';
import { kitOf } from './skills';

const save = {
  hero: { cls: 'guerrero' },
  level: 20,
  skills: {},
  spirits: [],
  equip: {},
} as unknown as Save;
const enc = (over: object, unique?: number) =>
  ({
    rank: 1,
    unique,
    foes: [{ monster: 'lobo', boss: false, name: 'Lobo', ...over }],
  }) as Encounter;

describe('spirits', () => {
  it('has a shape with its own skills for every monster', () => {
    expect(Object.keys(FORMS).sort()).toEqual(Object.keys(MONSTERS).sort());
    for (const f of Object.values(FORMS)) {
      expect(f.skills.length).toBe(2);
      expect(f.ultimate.mult).toBeGreaterThan(10);
    }
  });
  it('always gives the first of each kind, and then only now and then', () => {
    const s = spiritOf(save, enc({}), 0.99)!;
    expect(s.monster).toBe('lobo');
    const list = captured([], s);
    expect(list[0].n).toBe(1);
    const own = { ...save, spirits: list };
    expect(spiritOf(own, enc({}), 0.99)).toBeNull();
    expect(spiritOf(own, enc({}), 0.1)).not.toBeNull();
    // Lords and uniques are spirits of their own.
    expect(spiritOf(own, enc({ boss: true }), 0.99)).not.toBeNull();
    expect(spiritOf(own, enc({ boss: true }, 0), 0.99)!.key).not.toBe(s.key);
    // People leave none.
    expect(spiritOf(save, enc({ monster: undefined }), 0)).toBeNull();
  });
  it('ties the same spirit closer, up to a limit', () => {
    const s = spiritOf(save, enc({}), 0)!;
    let list = captured([], s);
    for (let i = 0; i < 9; i++) list = captured(list, s);
    expect(list.length).toBe(1);
    expect(list[0].n).toBe(MAX_BOND);
    expect(spiritOf({ ...save, spirits: list }, enc({}), 0)).toBeNull();
    expect(formOf({ spirits: list, form: 'otro' })).toBe(list[0]);
  });
  it('lasts longer with every point in the tree and with the bond', () => {
    const t = (skills: Record<string, number>, n: number) => formTime({ skills }, { n });
    expect(t({ a: 3, b: 2 }, 1)).toBe(t({}, 1) + 5);
    expect(t({}, 3)).toBeGreaterThan(t({}, 1));
  });
  it('fights with the skills of the monster', () => {
    const s = { ...spiritOf(save, enc({}), 0)!, n: 1 };
    const kit = formKit(kitOf(save), s);
    expect(kit.skills).toEqual(FORMS.lobo.skills);
    expect(kit.element).toBe('hielo');
  });
});
