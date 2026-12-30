import {
  LAST,
  legendFight,
  legendLevel,
  LEGENDS,
  MARK,
  markOf,
  ready,
  SECRET,
  whoComes,
  away,
} from './legends';
import { CLASSES, SLOTS } from './data';
import { ClassId } from './models';
import { heightAt, rumour, steles, townAt } from './realm';
import { Rng } from './rng';
import { derive, dungeonPiece, MIRACLE, rollItem } from './rules';
import { At } from './realm';
import { bonusOf, canLearn, kitOf, Learned, TREES } from './skills';
import { Skirmish } from './skirmish';
import { MOVES } from './strings';

const open = { level: 30, finds: [] as string[] };
const flat = {
  height: () => 0,
  move: (a: At, x: number, z: number) => ({ x: a.x + x, z: a.z + z }),
};

describe('the Seven', () => {
  it('hides one stele of each, on dry land and away from towns', () => {
    const all = steles();
    expect(all.length).toBe(LEGENDS.length);
    expect(SECRET).toBe('ECLIPSE');
    for (const s of all) {
      expect(townAt(s.x, s.z, 5)).toBe(-1);
      expect(heightAt(s.x, s.z)).toBeGreaterThan(0);
      expect(rumour(s)).toMatch(/metros al .+ de/);
    }
  });

  it('leaves alone whoever has just been beaten, and those who begin', () => {
    const now = 1_000_000;
    const rng = new Rng(5);
    expect(whoComes(open, now, true, rng)).not.toBeNull();
    expect(whoComes({ ...open, level: 3 }, now, true, rng)).toBeNull();
    const seven = { won: [], next: now + MARK, mark: { by: 2, until: now + MARK } };
    const marked = { ...open, seven };
    expect(whoComes(marked, now + MARK - 1, true, rng)).toBeNull();
    expect(markOf(marked, now + 1)).toBe(2);
    expect(away(marked, now + MARK)).toBe(0);
    expect(markOf(marked, now + MARK)).toBeNull();
    expect(whoComes(marked, now + MARK, true, rng)).not.toBeNull();
  });

  it('keeps the last one back until the others have fallen or the word is said', () => {
    const six = { ...open, seven: { won: [0, 1, 2, 3, 4, 5] } };
    const met = (s: Parameters<typeof whoComes>[0]) =>
      new Set(Array.from({ length: 200 }, (_, i) => whoComes(s, 0, true, new Rng(i))));
    expect(ready(open)).toBe(false);
    expect(met(open).has(LAST)).toBe(false);
    expect(met(open).size).toBe(6);
    expect(met(six)).toEqual(new Set([LAST]));
    expect(ready({ finds: ['eclipse'] })).toBe(true);
    // The wolf only walks at night.
    expect(whoComes({ ...open, seven: { won: [1, 2, 3, 4, 5] } }, 0, false, new Rng(1))).not.toBe(
      0,
    );
  });

  /** Somebody who fights well but not perfectly: rolls out of most of the blows. */
  const duel = (i: number, cls: ClassId, level: number, skill: number, seed: number) => {
    const { me, save } = fighter(cls, level);
    const f = new Skirmish(cls, me, level, 1, kitOf(save), seed, flat);
    const rng = new Rng(seed);
    const [foe] = f.add('l', legendFight(i, level, seed, 'k', 9), [{ x: 0, z: 2.6 }]);
    f.wake('l');
    f.lock = foe;
    let [t, rolled, sips] = [0, 9, 4];
    let saw = false;
    const at = { x: 0, z: 0 };
    for (; t < 600 && !f.down && foe.hp > 0; t += 1 / 30) {
      rolled += 1 / 30;
      const dir = Math.atan2(foe.x - at.x, foe.z - at.z);
      const danger = foe.state === 'carga' && foe.t < 0.2;
      // One chance for each blow.
      if (!danger) saw = false;
      else if (!saw && rolled > 0.8) {
        saw = true;
        if (rng.next() < skill) rolled = 0;
      }
      if (f.hp < me.hp * 0.45 && sips > 0 && f.potionCd <= 0) {
        f.hp = Math.min(me.hp, f.hp + me.hp * 0.4);
        f.potionCd = 8;
        sips--;
      }
      // Goes in as near as its weapon asks for.
      const far = Math.hypot(foe.x - at.x, foe.z - at.z) - foe.r;
      const step = f.melee && far > 1.3 ? Math.min(far - 1.3, 5 / 30) : 0;
      at.x += Math.sin(dir) * step;
      at.z += Math.cos(dir) * step;
      f.attack();
      if (f.ult >= 100) f.cast('ult');
      f.cast(0);
      f.cast(1);
      f.tick(1 / 30, { ...at, face: dir, high: 0, rolled });
    }
    return { t, won: foe.hp <= 0, left: foe.hp / foe.foe.hp };
  };
  /** With gear of its level, upgraded a little, and the points where they count. */
  const fighter = (cls: ClassId, level: number, bare = false) => {
    const def = CLASSES[cls];
    const pts = (level - 1) * 3;
    const stats = { ...def.base };
    stats[def.main] += Math.round(pts * 0.55);
    stats.vitalidad += Math.round(pts * 0.3);
    stats.agilidad += Math.round(pts * 0.15);
    const skills: Learned = {};
    for (;;) {
      const node = TREES[cls].flatMap((b) => b.nodes).find((n) => canLearn(level, n, skills));
      if (!node) break;
      skills[node.id] = (skills[node.id] ?? 0) + 1;
    }
    const rng = new Rng(level);
    const equip = Object.fromEntries(
      SLOTS.filter((s) => !bare || s.id !== 'arma').map(({ id }) => [
        id,
        { ...rollItem(rng, level, cls, 0, id), rank: 3 as const, plus: 3 },
      ]),
    );
    const save = { hero: { cls }, equip, skills };
    return { me: derive(cls, level, stats, equip, bonusOf(save)), save };
  };

  it('is very hard for a careless hunter, and can be done by a good one', () => {
    let [bad, good, n] = [0, 0, 0];
    for (let i = 0; i < LEGENDS.length; i++)
      for (const cls of Object.keys(CLASSES) as ClassId[])
        for (const seed of [1, 2]) {
          n++;
          bad += +duel(i, cls, 30, 0.1, seed + i * 9).won;
          good += +duel(i, cls, 30, 0.9, seed + i * 9).won;
        }
    expect(legendLevel(30, 1)).toBeGreaterThan(30);
    expect(bad / n).toBeLessThan(good / n - 0.15);
    expect(good / n).toBeGreaterThan(0.75);
  });

  it('lets one fight with bare hands without being helpless', () => {
    for (const level of [5, 20, 45]) {
      const [armed, bare] = [fighter('guerrero', level), fighter('guerrero', level, true)];
      expect(bare.me.atk / armed.me.atk).toBeGreaterThan(0.5);
      expect(bare.me.atk).toBeLessThan(armed.me.atk);
      const f = new Skirmish('mago', bare.me, level, 1, kitOf(bare.save), 1, flat);
      expect(f.hold).toBe('punos');
      expect(f.melee).toBe(true);
      expect(f.steps.length).toBe(MOVES.length);
      expect(f.kit.skills[0].name).toBe('Mil puños');
      // Taking a weapon out changes the way of fighting, and nothing else.
      f.renew(armed.me, level, 1, kitOf(armed.save), 'guerrero');
      expect(f.hold).toBe('guerrero');
    }
  });

  it('gives each power its effect, and its rest', () => {
    for (let i = 0; i < LEGENDS.length; i++) {
      const { me, save } = fighter('guerrero', 30);
      const f = new Skirmish('guerrero', me, 30, 0.4, kitOf(save), 3, flat);
      const [foe] = f.add('l', legendFight(1, 30, 1, 'k', 9), [{ x: 0, z: 2.6 }]);
      f.wake('l');
      const hero = { x: 0, z: 0, face: 0, high: 0, rolled: 9 };
      f.tick(0.01, hero);
      const [hp, life] = [f.hp, foe.hp];
      expect(f.boon(i)).toBeTruthy();
      expect(f.boon(i)).toBeNull();
      for (let t = 0; t < 1.5; t += 0.02) f.tick(0.02, hero);
      const { trait } = LEGENDS[i];
      if (trait === 'renace') expect(f.hp).toBeGreaterThan(hp);
      else if (trait === 'crece') expect(f.wrath).toBeGreaterThan(5);
      else if (trait === 'todo') expect(f.still).toBeGreaterThan(3);
      else if (trait !== 'guardia') expect(foe.hp).toBeLessThan(life);
      expect(f.boonCd).toBeGreaterThan(10);
    }
  });
});

describe('what dungeons drop', () => {
  it('is of their rank, and almost never of the highest', () => {
    for (const own of [0, 1, 2, 3, 4] as const) {
      const rng = new Rng(77 + own);
      const N = 60_000;
      let top = 0;
      for (let i = 0; i < N; i++) {
        const { rank, name } = dungeonPiece(rng, 20, 'mago', own);
        if (rank === own) continue;
        expect(rank).toBe(5);
        expect(name.length).toBeGreaterThan(3);
        top++;
      }
      expect(top).toBeGreaterThan(0);
      expect(top / N).toBeLessThan(MIRACLE[own] * 1.6);
    }
    expect(MIRACLE[0]).toBeLessThan(0.001);
  });
});
