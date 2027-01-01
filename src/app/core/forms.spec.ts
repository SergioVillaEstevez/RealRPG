import { blowsOf, formKit, formOf, FORMS, formStats, formTime, levelOf, MAX_LEVEL, WARRIOR_IDS } from './forms'; // prettier-ignore
import { Derived, Save } from './models';
import { kitOf } from './skills';
import { Encounter } from './models';
import { Skirmish } from './skirmish';
import { MOVES } from './strings';

const save = {
  hero: { cls: 'guerrero' },
  level: 20,
  skills: {},
  spirits: [],
  equip: {},
} as unknown as Save;

describe('spirits', () => {
  it('has two powers and a great one for each of the six', () => {
    expect(WARRIOR_IDS.length).toBe(6);
    expect(new Set(WARRIOR_IDS.map((id) => FORMS[id].element)).size).toBe(6);
    for (const f of Object.values(FORMS)) {
      expect(f.skills.length).toBe(2);
      expect(f.ultimate.mult).toBeGreaterThan(10);
    }
  });
  it('gives every blow of the strings, at its own pace', () => {
    for (const id of WARRIOR_IDS) {
      const l = blowsOf(id);
      expect(l.length).toBe(MOVES.length);
      l.forEach((m, i) => {
        expect(m.id).toBe(MOVES[i].id);
        expect(m.at!).toBeLessThan(m.cd + 0.15);
        // What it takes longer it hits harder, so that nobody is worse for being slow.
        expect(m.mult / m.cd).toBeCloseTo(MOVES[i].mult / MOVES[i].cd, 5);
      });
    }
    const pace = (id: 'rhaz' | 'zharek') => blowsOf(id)[0].cd;
    expect(pace('rhaz')).toBeGreaterThan(pace('zharek'));
  });
  it('lasts longer with every point in the tree and with its level', () => {
    const t = (skills: Record<string, number>, n: number) =>
      formTime({ skills }, { id: 'rhaz', n });
    expect(t({ a: 3, b: 2 }, 1)).toBe(t({}, 1) + 5);
    expect(t({}, 3)).toBeGreaterThan(t({}, 1));
    expect(t({}, 40)).toBe(t({}, MAX_LEVEL));
  });
  it('hits harder with its level, and fights with its own powers', () => {
    const me = { atk: 100 } as Derived;
    expect(formStats(me, { id: 'zharek', n: 1 }).atk).toBeGreaterThan(100);
    expect(formStats(me, { id: 'zharek', n: 4 }).atk).toBeGreaterThan(formStats(me, { id: 'zharek', n: 1 }).atk); // prettier-ignore
    expect(levelOf({ n: 99 })).toBe(MAX_LEVEL);
    const kit = formKit(kitOf(save), { id: 'nivara', n: 1 });
    expect(kit.skills).toEqual(FORMS.nivara.skills);
    expect(kit.element).toBe('hielo');
    expect(kit.fists).toBe(true);
  });
  it('comes the one chosen, or the last that came', () => {
    const spirits = [
      { id: 'rhaz' as const, n: 1 },
      { id: 'korvus' as const, n: 1 },
    ];
    expect(formOf({ spirits, form: 'rhaz' })!.id).toBe('rhaz');
    expect(formOf({ spirits })!.id).toBe('korvus');
    expect(formOf({})).toBeUndefined();
  });
});

describe('fighting as a spirit', () => {
  const start = (id: (typeof WARRIOR_IDS)[number]) => {
    const spirit = { id, n: 1 };
    const me = formStats({ atk: 100, def: 40, hp: 1000, crit: 0, haste: 0, power: 1 } as Derived, spirit); // prettier-ignore
    const f = new Skirmish('guerrero', me, 20, 0.4, formKit(kitOf(save), spirit), 7);
    f.shape = { steps: blowsOf(id), taken: FORMS[id].taken, firm: !!FORMS[id].firm };
    const enc = {
      ...{ rank: 1, kind: 'rival', title: '', allies: [], seed: 1 },
      foes: [{ name: 'x', monster: 'golem', boss: true, level: 20, atk: 60, def: 10, hp: 9e5, speed: 1 }], // prettier-ignore
    } as unknown as Encounter;
    const [r] = f.add('a', enc, [{ x: 0, z: 1.8 }]);
    return { f, r };
  };
  const run = (f: Skirmish, secs: number) => {
    const seen: string[] = [];
    for (let t = 0; t < secs; t += 1 / 30) {
      seen.push(...f.tick(1 / 30, { x: 0, z: 0, face: 0, high: 0, rolled: 9 }).map((e) => e.t));
    }
    return seen;
  };
  it('hurts with its blows, its powers and the great one', () => {
    for (const id of WARRIOR_IDS) {
      const { f, r } = start(id);
      run(f, 0.1);
      let before = r.hp;
      expect(f.attack()).toBeTruthy();
      run(f, 1);
      expect(r.hp, id + ' blow').toBeLessThan(before);
      for (const slot of [0, 1, 'ult'] as const) {
        f.mana = 100;
        f.ult = 100;
        before = r.hp;
        const got = f.cast(slot);
        expect(got && got !== 'lejos', id + ' ' + slot).toBeTruthy();
        run(f, 1.6);
        const k = slot === 'ult' ? FORMS[id].ultimate : FORMS[id].skills[slot];
        if (k.mult) expect(r.hp, id + ' ' + slot).toBeLessThan(before);
      }
    }
  });
  it('takes life with the scythe, and brings lightning with the drums', () => {
    const k = start('korvus');
    run(k.f, 0.1);
    const life = k.f.hp;
    k.f.mana = 100;
    k.f.cast(0);
    run(k.f, 0.5);
    expect(k.f.hp).toBeGreaterThan(life);
    const z = start('zharek');
    run(z.f, 0.1);
    z.f.mana = 100;
    z.f.cast(1);
    run(z.f, 0.6);
    expect(z.f.thunder).toBeGreaterThan(6);
    z.f.attack();
    expect(run(z.f, 0.6)).toContain('element');
  });
});
