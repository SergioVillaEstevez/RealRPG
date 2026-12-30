import { artOf, artsOf, fusionOf, FUSIONS, NATURAL, NATURES, scrolls } from './arts';
import { Body } from './motion';
import { looseOf } from './monarch';
import { heightAt, propsNear, roamerFight, TOWNS, WATER } from './realm';
import { QUIRK_IDS, QUIRKS, QuirkId, Trait } from './quirks';
import { derive, starterGear } from './rules';
import { kitOf } from './skills';
import { Event, MIRAGE, PLATE, SIGN, Skirmish, standOf } from './skirmish';

const field = (() => {
  for (let i = 0; i < 4000; i++) {
    const at = { x: ((i * 37) % 400) - 200, z: ((i * 91) % 400) - 200 };
    const flat = [...Array(16)].every(
      (_, k) => heightAt(at.x + Math.sin(k) * 9, at.z + Math.cos(k) * 9) > WATER + 0.6,
    );
    const free = TOWNS.every((t) => Math.hypot(t.x - at.x, t.z - at.z) > t.r + 16);
    if (flat && free && !propsNear(at, 4).some((p) => p.r)) return at;
  }
  throw new Error('no open ground');
})();
function begin(quirk: QuirkId, level = 12, count = 1) {
  const { arma: _, ...equip } = starterGear('guerrero');
  const stats = { fuerza: 30, agilidad: 14, vitalidad: 24, inteligencia: 10, percepcion: 10 };
  const kit = kitOf({ hero: { cls: 'guerrero' }, equip, quirk, level });
  const f = new Skirmish('guerrero', derive('guerrero', level, stats, equip), level, 1, kit, 7);
  const g = { ...field, key: 'g', until: 1, monster: 'lobo' as const, count, rank: 0 as const };
  const spots = Array.from({ length: count }, (_, i) => ({
    x: field.x + i * 1.8,
    z: field.z + 1.6,
  }));
  const foes = f.add('g', roamerFight(g, level, 7), spots);
  for (const r of foes) r.foe.hp = r.hp = 1e6;
  f.wake('g');
  f.lock = foes[0];
  const body = new Body(field);
  const run = (t: number, still = true): Event[] => {
    const log: Event[] = [];
    for (let i = 0; i < t * 30; i++) {
      if (still) for (const r of foes) r.stun = Math.max(r.stun, 0.2);
      log.push(...f.tick(1 / 30, { ...body.at, face: 0, high: 0, rolled: 9, guard: false }));
    }
    return log;
  };
  run(0.1);
  return { f, foes, run };
}
const of = (t: Trait) => QUIRKS.find((q) => q.trait.kind === t)!.id;

describe('gifts', () => {
  it('each has its techniques, a trait, a way of being let loose and a nature', () => {
    expect(QUIRK_IDS.length).toBe(13);
    expect(new Set(QUIRKS.map((q) => q.name)).size).toBe(13);
    expect(new Set(QUIRKS.map((q) => q.color)).size).toBe(13);
    const names = QUIRKS.flatMap((q) => [...q.skills, q.ultimate].map((k) => k.name));
    const arts = [...NATURES.flatMap((n) => n.arts), ...FUSIONS.map((x) => x.art)];
    names.push(...arts.map((k) => k.name));
    expect(new Set(names).size).toBe(names.length);
    for (const q of QUIRKS) {
      expect(q.trait.text && q.mode.text).toBeTruthy();
      expect(looseOf(q, q.ultimate).gift).toBe(q);
      expect(NATURAL[q.id]).toBeTruthy();
    }
  });
  it('every two natures give a third one', () => {
    for (const a of NATURES)
      for (const b of NATURES) expect(!!fusionOf(a.id, b.id)).toBe(a.id !== b.id);
  });
  it('arts come with the level, and one chooses which is at hand', () => {
    const s = { quirk: 'titan' as const, level: 1, mastery: {} };
    expect(artsOf(s)).toEqual({ a: 'tierra' });
    expect(artOf(s)).toBeUndefined();
    expect(artOf({ ...s, level: 3 })?.name).toBe('Muralla que sube');
    const two = { ...s, level: 30, arts: { a: 'fuego' as const, b: 'rayo' as const } };
    expect(scrolls(two).map((k) => k.id)).toEqual(['a0', 'a1', 'b0', 'b1', 'mix']);
    expect(artOf({ ...two, arts: { ...two.arts, hand: 'mix' } })?.name).toBe('Cuarto estado');
    expect(artOf({ ...two, level: 5, arts: { ...two.arts, hand: 'mix' } })?.name).toBe('Bola de horno'); // prettier-ignore
  });
});

describe('what a gift does by itself', () => {
  it('strength grows with the blows, and past what one stands it costs life', () => {
    const { f, run } = begin(of('limite'));
    f.attack();
    run(0.8);
    expect(f.power).toBeGreaterThan(0);
    f.power = standOf(f.level) + 5;
    const hp = f.hp;
    f.cast(0);
    const log = run(1.4);
    expect(log.some((e) => e.t === 'strain')).toBe(true);
    expect(f.hp).toBeLessThan(hp);
    f.power = 100;
    f.skillCd = [0, 0, 0];
    f.mana = 100;
    f.cast(0);
    expect(f.power).toBe(30);
  });
  it('hot sweat blows up around the last blow of a chain', () => {
    const { f, foes, run } = begin(of('sudor'), 12, 3);
    f.power = 90;
    const log: Event[] = [];
    for (let i = 0; i < 8 && !log.some((e) => e.t === 'boom'); i++) {
      f.attack();
      log.push(...run(0.7));
    }
    expect(log.some((e) => e.t === 'boom')).toBe(true);
    expect(foes[1].hp).toBeLessThan(foes[1].foe.hp);
  });
  it('ruin goes on by itself and passes to the next one', () => {
    const { f, foes, run } = begin('ceniza', 12, 2);
    f.cast(0);
    run(1.5);
    expect(foes[0].ruin).toBeGreaterThan(2);
    const hp = foes[0].hp;
    run(2);
    expect(foes[0].hp).toBeLessThan(hp);
    foes[1].ruin = 0;
    foes[0].hp = 1;
    expect(run(2).some((e) => e.t === 'spread')).toBe(true);
    expect(foes[1].ruin).toBeGreaterThan(0);
  });
  it('others like oneself come, strike and go', () => {
    const { f, foes, run } = begin('remolino');
    f.mana = 100;
    f.cast(0);
    expect(f.twins.length).toBe(3);
    const log = run(4);
    expect(log.filter((e) => e.t === 'jab').length).toBeGreaterThan(4);
    expect(foes[0].hp).toBeLessThan(foes[0].foe.hp);
    f.summon(9, 5);
    expect(f.twins.length).toBe(6);
    run(9);
    expect(f.twins.length).toBe(0);
  });
  it('the eye makes everybody slow, and closes', () => {
    const { f, run } = begin('centella');
    f.power = 100;
    f.evade();
    expect(f.eye).toBeGreaterThan(4);
    expect(run(5).some((e) => e.t === 'eye' && !e.on)).toBe(true);
    expect(f.eye).toBeLessThanOrEqual(0);
  });
  it('a blow finds nobody, and it takes a while until the next one', () => {
    const { f, run } = begin('luna');
    const hp = f.hp;
    let log: Event[] = [];
    for (let i = 0; i < 20 && !log.some((e) => e.t === 'mirage'); i++) log = run(0.5, false);
    expect(log.some((e) => e.t === 'mirage')).toBe(true);
    expect(f.hp).toBe(hp);
    expect(f.mirage).toBeGreaterThan(MIRAGE - 1);
  });
  it('the skin comes back when nobody touches one', () => {
    const { f, run } = begin(of('coraza'));
    expect(f.shield).toBe(0);
    expect(run(PLATE + 0.5).some((e) => e.t === 'plate')).toBe(true);
    expect(f.shield).toBeGreaterThan(0);
  });
});

describe('signs of the hands', () => {
  it('the art waits for the hands, and a blow undoes it', () => {
    const { f, foes, run } = begin('titan', 20);
    f.kit = { ...f.kit, art: NATURES[0].arts[0] };
    f.mana = 100;
    expect(f.cast(2)).toBeTruthy();
    const wait = NATURES[0].arts[0].signs! * SIGN;
    run(wait);
    expect(foes[0].hp).toBe(foes[0].foe.hp);
    run(1);
    expect(foes[0].hp).toBeLessThan(foes[0].foe.hp);
    const hp = foes[0].hp;
    foes[0].burn = 0;
    f.skillCd = [0, 0, 0];
    f.mana = 100;
    run(0.6);
    f.cast(2);
    f.falter();
    foes[0].burn = 0;
    run(1.2);
    expect(foes[0].hp).toBe(hp);
  });
});
