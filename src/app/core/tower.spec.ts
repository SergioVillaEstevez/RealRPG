import { groundOf } from './dungeon';
import {
  canTry,
  crownFx,
  crownNeed,
  exam,
  MONARCHS,
  pointsLeft,
  reach,
  reignKit,
  reignTime,
} from './monarch';
import { ClassId, Save } from './models';
import { weekId } from './quests';
import { derive, starterGear } from './rules';
import { CLASSES } from './data';
import { kitOf } from './skills';
import { Event, FUSE, Skirmish } from './skirmish';
import {
  floorOf,
  hall,
  isLord,
  LawId,
  LAWS,
  lawsOf,
  prize,
  starts,
  themeOf,
  towerOf,
} from './tower';

const weeks = Array.from({ length: 42 }, (_, i) => weekId(new Date(2026, 0, 5 + i * 7, 12)));

describe('tower', () => {
  it('changes its two rules every week, and all of them come round', () => {
    weeks.forEach((w, i) => {
      const [a, b] = lawsOf(w);
      expect(a).not.toBe(b);
      expect(lawsOf(w)).toEqual([a, b]);
      if (i) expect(lawsOf(weeks[i - 1])).not.toEqual([a, b]);
    });
    expect(new Set(weeks.flatMap((w) => lawsOf(w))).size).toBe(Object.keys(LAWS).length);
    expect(new Set(weeks.map((w) => lawsOf(w).join())).size).toBe(21);
  });
  it('has no last floor, and each lord is worse than the one before', () => {
    let hp = 0;
    let atk = 0;
    for (let f = 1; f <= 200; f++) {
      const waves = floorOf(f, []);
      expect(waves.length).toBeGreaterThan(0);
      for (const w of waves)
        for (const foe of w.foes) {
          expect(foe.hp).toBeGreaterThan(0);
          expect(Number.isFinite(foe.atk)).toBe(true);
        }
      if (!isLord(f)) continue;
      const lord = waves[0].foes[0];
      expect(lord.boss).toBe(true);
      expect(lord.hp).toBeGreaterThan(hp);
      expect(lord.atk).toBeGreaterThan(atk);
      [hp, atk] = [lord.hp, lord.atk];
    }
    expect(themeOf(10)).toBe(themeOf(1));
    expect(themeOf(11)).not.toBe(themeOf(10));
  });
  it('brings one more to each hall in the weeks of the pack', () => {
    for (const f of [3, 8, 10])
      expect(floorOf(f, ['manada'])[0].foes.length).toBe(floorOf(f, [])[0].foes.length + 1);
  });
  it('lets one start after each lord beaten, or where it would be too easy', () => {
    expect(starts(0, 25)).toEqual([1]);
    expect(starts(9, 25)).toEqual([1]);
    expect(starts(20, 25)).toEqual([1, 11, 21]);
    expect(starts(0, 55)).toEqual([1, 11, 21]);
  });
  it('forgets the board of last week but not the record', () => {
    const tower = { best: 34, week: '2020-01-06', top: 34, paid: [10, 20, 30], floor: 35 };
    expect(towerOf({ tower })).toEqual({ best: 34, week: weekId(), top: 0, paid: [], floor: 35 });
    expect(towerOf({}).best).toBe(0);
  });
  it('always has a piece in the chest of a lord', () => {
    for (let i = 0; i < 60; i++)
      expect(prize(10 + (i % 9) * 10, 'mago', i * 77).items.length).toBeGreaterThan(0);
  });
  it('has a hall where one can walk from the arrival to the way up', () => {
    const l = hall();
    const g = groundOf(l, () => false);
    let at = { x: l.exit.x, z: l.exit.z };
    for (let i = 0; i < 200; i++) at = g.move(at, 0, -0.1, 0.32);
    expect(at.z).toBeLessThan(l.portal.z);
    const p = g.move(l.portal, 0, 0, 0.32);
    expect(p.z).toBeCloseTo(l.portal.z);
  });
});

/* ---------- the rules, in a fight ---------- */
function begin(laws: LawId[], floor = 3, cls: ClassId = 'guerrero', level = 40) {
  const def = CLASSES[cls];
  const stats = { ...def.base };
  stats[def.main] += level * 2;
  stats.vitalidad += level;
  const equip = starterGear(cls);
  const kit = kitOf({ hero: { cls }, equip });
  const f = new Skirmish(cls, derive(cls, level, stats, equip), level, 1, kit, 7);
  f.laws = new Set(laws);
  const enc = floorOf(floor, [])[0];
  const foes = f.add(
    'g',
    enc,
    enc.foes.map((_, i) => ({ x: i * 1.6, z: 2 })),
  );
  f.wake('g');
  const run = (time: number, more = {}) => {
    const log: Event[] = [];
    for (let t = 0; t < time; t += 1 / 30)
      log.push(...f.tick(1 / 30, { x: 0, z: 0, face: 0, high: 0, rolled: 9, ...more }));
    return log;
  };
  return { f, foes, run };
}
const first = (log: Event[]) => log.find((e) => e.t === 'damage' && !e.proc) as { amount: number };

describe('rules of the week', () => {
  it('armour stops most of a blow until it is opened', () => {
    const plain = begin([]);
    plain.f.attack();
    const thick = begin(['coraza']);
    thick.f.attack();
    const [a, b] = [first(plain.run(0.5)).amount, first(thick.run(0.5)).amount];
    expect(b / a).toBeCloseTo(0.25, 1);
    thick.foes[0].stun = 1;
    expect(thick.f.exposed(thick.foes[0])).toBe(true);
    expect(thick.f.exposed(thick.foes[1])).toBe(false);
  });
  it('those who fall burst, except the last one', () => {
    const { f, foes, run } = begin(['estalla']);
    foes[0].hp = 1;
    f.lock = foes[0];
    f.attack();
    const log = run(FUSE + 0.8);
    expect(log.filter((e) => e.t === 'fuse').length).toBe(1);
    expect(log.filter((e) => e.t === 'blast').length).toBe(1);
    foes.forEach((r) => r.hp > 0 && (r.hp = 1));
    let fuses = 0;
    for (let i = 0; i < 20 && f.active; i++) {
      f.attack();
      fuses += run(0.6).filter((e) => e.t === 'fuse').length;
    }
    expect(f.active).toBe(false);
    expect(fuses).toBe(foes.length - 2);
  });
  it('fasting heals with each one that falls', () => {
    const { f, foes, run } = begin(['ayuno']);
    f.hp = f.me.hp * 0.5;
    foes[0].hp = 1;
    f.lock = foes[0];
    f.attack();
    expect(run(0.4).some((e) => e.t === 'heal')).toBe(true);
  });
});

describe('monarchs', () => {
  const crowned = (id: string | undefined, paths = {}, level = 0): Pick<Save, 'monarch'> => ({
    monarch: { id, level, xp: 0, paths },
  });
  it('asks for a level and a floor, once', () => {
    const tower = { best: 20, week: '', top: 0, paid: [] };
    expect(canTry({ level: 50, tower })).toBe(true);
    expect(canTry({ level: 49, tower })).toBe(false);
    expect(canTry({ level: 50, tower: { ...tower, best: 19 } })).toBe(false);
    expect(canTry({ level: 50, tower, ...crowned(undefined) })).toBe(false);
    expect(exam().length).toBe(3);
  });
  it('grows without end, a point at a time', () => {
    const c = reach({ level: 0, xp: 0, paths: {} }, crownNeed(0) + crownNeed(1) + 5);
    expect([c.level, c.xp]).toEqual([2, 5]);
    expect(pointsLeft({ ...c, paths: { fuerza: 1 } })).toBe(1);
    expect(crownFx(crowned('fuego', { temple: 10 }, 10)).hp).toBeCloseTo(0.15);
    expect(crownFx(crowned(undefined, { temple: 10 }, 10))).toEqual({});
    expect(reignTime({ level: 9, xp: 0, paths: { dominio: 10 } })).toBe(30);
  });
  it('strikes by itself while it lasts, each in its own way', () => {
    for (const m of MONARCHS) {
      const { f, run } = begin([]);
      f.kit = reignKit(f.kit, m);
      f.reign = m.pulse;
      const pulses = run(4).filter((e) => e.t === 'pulse');
      expect(pulses.length).toBeGreaterThan(0);
      f.ult = 100;
      const got = f.cast('ult');
      expect(got && got !== 'lejos' && got.skill.name).toBe(m.ultimate.name);
    }
  });
});
