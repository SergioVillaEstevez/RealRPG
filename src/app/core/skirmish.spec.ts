import { bossPack, groundOf, layout, newRun, packEncounter, sees, tileAt } from './dungeon';
import { Body } from './motion';
import { ClassId, MonsterId, Rank } from './models';
import { heightAt, propsNear, roamerFight, TOWNS, WATER } from './realm';
import { derive, starterGear } from './rules';
import { CLASSES } from './data';
import { kitOf } from './skills';
import { STYLES } from './styles';
import { Event, Rival, Skirmish, within } from './skirmish';

/** Open ground, away from towns, trees and water. */
const field = (() => {
  for (let i = 0; i < 4000; i++) {
    const at = { x: ((i * 37) % 400) - 200, z: ((i * 91) % 400) - 200 };
    const flat = [...Array(16)].every(
      (_, k) => heightAt(at.x + Math.sin(k) * 9, at.z + Math.cos(k) * 9) > WATER + 0.6,
    );
    if (
      flat &&
      !propsNear(at, 4).some((p) => p.r) &&
      TOWNS.every((t) => Math.hypot(t.x - at.x, t.z - at.z) > t.r + 16)
    )
      return at;
  }
  throw new Error('no open ground');
})();

/** Someone of that level with the first gear and its points well spent. */
function hunter(cls: ClassId, level: number) {
  const def = CLASSES[cls];
  const stats = { ...def.base };
  const pts = (level - 1) * 3;
  stats[def.main] += Math.round(pts * 0.55);
  stats.vitalidad += Math.round(pts * 0.45);
  const equip = starterGear(cls);
  return { me: derive(cls, level, stats, equip), kit: kitOf({ hero: { cls }, equip }) };
}
function begin(cls: ClassId, level = 1, count = 1, monster: MonsterId = 'lobo', seed = 5) {
  const { me, kit } = hunter(cls, level);
  const f = new Skirmish(cls, me, level, 1, kit, seed);
  const g = { ...field, key: 'g', until: 1, monster, count, rank: 0 as const };
  const enc = roamerFight(g, level, seed);
  const spots = enc.foes.map((_, i) => ({ x: field.x + i * 1.6, z: field.z + 5 }));
  const foes = f.add('g', enc, spots);
  return { f, foes, body: new Body(field) };
}
/** Plays with a given skill: how often it gets out of the way of a blow. */
function play(
  cls: ClassId,
  level: number,
  count: number,
  monster: MonsterId,
  care: number,
  seed: number,
) {
  return finish(begin(cls, level, count, monster, seed), care, seed);
}
function finish({ f, foes, body }: ReturnType<typeof begin>, care: number, seed: number) {
  f.wake('g');
  f.lock = foes[0];
  let face = 0;
  const dt = 1 / 30;
  let will = false;
  let known: Rival | null = null;
  let n = seed;
  const log: Event[] = [];
  for (let t = 0; t < 180 && !f.down && f.active; t += dt) {
    const to = f.aim(30);
    if (to) face = Math.atan2(to.x - body.at.x, to.z - body.at.z);
    const danger = foes.find((r) => r.state === 'carga') ?? null;
    // Decided once for each blow, and kept until it is over.
    if (danger && !known) {
      n = (n * 16807) % 2147483647;
      will = n / 2147483647 < care;
    }
    known = danger;
    const rush = danger?.blow === 'embestida';
    // The wave along the ground is to be jumped over, not rolled through.
    const wave = foes.find(
      (r) => r.blow === 'onda' && (r.state === 'golpe' || (r.state === 'carga' && r.t < 0.12)),
    );
    if (wave && will && body.high < 0.05 && within(wave, body.at, wave.t < 0.12 ? 3 : 1.4))
      body.jump();
    const wait = danger?.blow === 'onda';
    if (
      danger &&
      will &&
      !wait &&
      danger.t < (rush ? 0.1 : 0.22) &&
      (rush || within(danger, body.at, 0.8))
    ) {
      // With each weapon, in its own way.
      if (f.dodge === 'rueda') body.dive(face + 1.6);
      else if (f.dodge === 'sombra' || f.dodge === 'clon') {
        if (body.dive(face + (f.dodge === 'clon' ? Math.PI : 0), f.dodge)) f.evade();
      } else if (f.dodge === 'destello' && f.dodgeCd > 0) body.dive(face + 1.6);
      else if (f.dodgeCd <= 0 && body.brace(9)) f.evade();
    }
    const far = to ? Math.hypot(to.x - body.at.x, to.z - body.at.z) - to.r : 0;
    const go = far > (f.melee ? 1.8 : 7);
    body.step(dt, {
      x: go ? Math.sin(face) : 0,
      z: go ? Math.cos(face) : 0,
      sprint: false,
      mount: 0,
    });
    if (!go) if (!f.cast('ult') && !f.cast(0) && !f.cast(1)) f.attack();
    log.push(...f.tick(dt, { ...body.at, face, high: body.high, rolled: body.rolled }));
  }
  return { f, foes, log };
}
const still = { ...field, face: 0, high: 0, rolled: 9 };

describe('Combate en el mundo', () => {
  it('is fair: careful players win, careless ones suffer', () => {
    const cases = [
      [1, 1, 'lobo'],
      [1, 1, 'goblin'],
      [6, 2, 'goblin'],
      [8, 1, 'orco'],
      [20, 2, 'espectro'],
    ] as const;
    for (const [level, count, monster] of cases) {
      const row: string[] = [];
      let [skill, luck] = [0, 0];
      for (const cls of Object.keys(CLASSES) as ClassId[]) {
        const rate = (care: number) => {
          const all = [...Array(12)].map((_, i) =>
            play(cls, level, count, monster, care, 11 + i * 7),
          );
          const mean = (f: (r: (typeof all)[number]) => number) =>
            all.reduce((s, r) => s + f(r), 0) / all.length;
          return {
            won: mean((r) => +(!r.f.down && !r.f.active)),
            left: mean((r) => r.f.hp / r.f.me.hp),
            time: mean((r) => r.f.time),
          };
        };
        const [good, bad] = [rate(0.8), rate(0)];
        row.push(
          `${cls} ${good.won.toFixed(2)} ${good.left.toFixed(2)} ${good.time.toFixed(0)}s, ${bad.won.toFixed(2)}`,
        );
        expect(good.won).toBeGreaterThan(0.8);
        expect(good.time).toBeLessThan(60);
        skill += good.left;
        luck += bad.left;
      }
      expect(skill).toBeGreaterThan(luck);
      console.log(level, count, monster, row.join(' | '));
    }
  });

  /** Waits for a blow to be announced and gives it. */
  const wait = (f: Skirmish, foe: Rival) => {
    for (let i = 0; i < 400 && foe.state !== 'carga'; i++) f.tick(1 / 60, still);
    expect(foe.state).toBe('carga');
  };
  const until = (f: Skirmish, foe: Rival, hero: () => typeof still) => {
    const log: Event[] = [];
    for (let i = 0; i < 200 && foe.state !== 'repone'; i++) log.push(...f.tick(1 / 60, hero()));
    return log.map((e) => e.t);
  };
  it('a blow hits who stays, and misses who leaves the mark or rolls', () => {
    const stay = begin('guerrero', 5, 1, 'orco');
    stay.f.wake('g');
    wait(stay.f, stay.foes[0]);
    expect(until(stay.f, stay.foes[0], () => still)).toContain('hurt');

    const away = begin('guerrero', 5, 1, 'orco');
    away.f.wake('g');
    const foe = away.foes[0];
    wait(away.f, foe);
    // Runs off once the monster can no longer turn.
    const log = until(away.f, foe, () =>
      foe.t < foe.total * 0.3 || foe.state === 'golpe' ? { ...still, z: field.z - 9 } : still,
    );
    expect(log).toContain('strike');
    expect(log).not.toContain('hurt');

    const roll = begin('guerrero', 5, 1, 'orco');
    roll.f.wake('g');
    wait(roll.f, roll.foes[0]);
    const seen = until(roll.f, roll.foes[0], () => ({ ...still, rolled: 0.1 }));
    expect(seen).toContain('dodge');
    expect(seen).not.toContain('hurt');
  });
  it('goes on without a fixed target, and hits all that stand before the weapon', () => {
    const { f, foes } = begin('guerrero', 8, 2, 'goblin');
    f.lock = foes[0];
    f.lock = null;
    foes.forEach((r, i) => Object.assign(r, { x: field.x + (i ? 0.7 : -0.7), z: field.z + 1.4 }));
    f.tick(1 / 60, still);
    expect(f.attack()).toBeTruthy();
    for (let i = 0; i < 20; i++) f.tick(1 / 60, still);
    expect(foes.every((r) => r.awake && r.hp < r.foe.hp)).toBe(true);
    expect(f.active).toBe(true);
  });
  it('does not reach those behind, and heals the ones that give up', () => {
    const { f, foes } = begin('guerrero', 8, 1, 'goblin');
    const foe = foes[0];
    Object.assign(foe, { x: field.x, z: field.z - 2 });
    f.tick(1 / 60, still);
    f.attack();
    for (let i = 0; i < 20; i++) f.tick(1 / 60, still);
    expect(foe.hp).toBe(foe.foe.hp);
    f.wake('g');
    foe.hp = 10;
    f.lock = foe;
    f.calm('g');
    expect(f.lock).toBeNull();
    for (let i = 0; i < 12 * 60; i++) f.tick(1 / 60, still);
    expect(foe.hp).toBe(foe.foe.hp);
  });
  it('tells once that a group is over, and the eyes pass to the next foe', () => {
    const { f, foes } = begin('mago', 12, 2, 'goblin');
    f.wake('g');
    f.lock = foes[0];
    foes.forEach((r) => (r.hp = 1));
    const log: Event[] = [];
    let passed = false;
    for (let i = 0; i < 600 && f.active; i++) {
      f.attack();
      log.push(...f.tick(1 / 60, { ...still, rolled: 9 }));
      passed ||= f.lock === foes[1];
    }
    expect(passed).toBe(true);
    expect(log.filter((e) => e.t === 'cleared').length).toBe(1);
    expect(f.lock).toBeNull();
  });

  /** In front of a group of a dungeon, with the door already open. */
  const enter = (cls: ClassId, level: number, rank: Rank, i: number, seed: number) => {
    const run = newRun(seed, rank, level);
    const map = layout(run.seed, run.rank, run.level);
    const ground = groundOf(map, () => false);
    const p = map.packs[i];
    const { me, kit } = hunter(cls, level);
    const f = new Skirmish(cls, me, level, 1, kit, seed, ground);
    const enc = packEncounter(map, run, i);
    const foes = f.add(
      'g',
      enc,
      enc.foes.map((_, k) => ({ x: p.x + (k ? -0.65 : 0.65), z: p.z })),
    );
    return { map, f, foes, body: new Body({ x: p.x, z: p.z + 3 }, ground) };
  };
  it('dungeons can be won with care, boss included, and nobody leaves through a wall', () => {
    for (const [level, rank] of [
      [2, 0],
      [8, 0],
      [14, 1],
    ] as [number, Rank][])
      for (const boss of [false, true]) {
        const row: string[] = [];
        let sum = 0;
        for (const cls of Object.keys(CLASSES) as ClassId[]) {
          let [won, left, time] = [0, 0, 0];
          for (let n = 0; n < 8; n++) {
            const seed = 40 + n * 13;
            const e = enter(cls, level, rank, boss ? 4 : 2, seed);
            const { f } = finish(e, 0.85, seed);
            if (!f.down && !f.active) won++;
            left += f.hp / f.me.hp / 8;
            time += f.time / 8;
            for (const at of [e.body.at, ...e.foes])
              expect(tileAt(e.map, at.x, at.z)).toBeGreaterThan(0);
          }
          row.push(`${cls} ${won}/8 ${left.toFixed(2)} ${time.toFixed(0)}s`);
          expect(won, `${cls} ${level} ${boss}`).toBeGreaterThanOrEqual(4);
          sum += won;
          expect(time, `${cls} ${level} ${boss}`).toBeLessThan(90);
        }
        // Of forty-eight, only with the gear one starts with, and lords have three phases.
        expect(sum).toBeGreaterThanOrEqual(40);
        console.log('mazmorra', level, rank, boss ? 'jefe' : 'grupo', row.join(' | '));
      }
  }, 30_000);
  it('no blow, arrow or spell goes through a wall', () => {
    const { map, f, foes } = enter('arquero', 10, 0, 2, 7);
    const foe = foes[0];
    const room = map.rooms[2];
    // Somewhere close, but with rock in between.
    let at = { x: 0, z: 0 };
    for (let a = 0; a < 6.3; a += 0.05) {
      const to = { x: room.x + Math.sin(a) * 9, z: room.z + Math.cos(a) * 9 };
      if (!sees(map, to, foe, false)) at = to;
    }
    expect(at.x || at.z).toBeTruthy();
    const me = { ...at, face: Math.atan2(foe.x - at.x, foe.z - at.z), high: 0, rolled: 9 };
    f.tick(1 / 60, me);
    f.lock = foe;
    expect(f.aim()).toBeUndefined();
    f.attack();
    for (let i = 0; i < 60; i++) f.tick(1 / 60, me);
    expect(foe.hp).toBe(foe.foe.hp);
    expect(foe.awake).toBe(false);
    expect(bossPack(map)).toBe(4);
  });
  it('indoors there is no sky to open the wings in', () => {
    const { body } = enter('mago', 5, 0, 1, 3);
    body.jump();
    let top = 0;
    for (let i = 0; i < 60; i++) {
      body.step(1 / 60, { x: 0, z: 0, sprint: false, mount: 0 });
      if (body.high > 1) body.jump();
      top = Math.max(top, body.high);
    }
    expect(body.gliding).toBe(false);
    expect(top).toBeLessThan(1.6);
    expect(body.aloft).toBe(false);
  });

  /** Lets the first foe get ready to strike, close by. */
  const threatened = (cls: ClassId) => {
    const b = begin(cls, 10);
    const [foe] = b.foes;
    foe.foe = { ...foe.foe, hp: 1e6 };
    foe.hp = 1e6;
    [foe.x, foe.z] = [field.x, field.z + 1.7];
    b.f.wake('g');
    const log: Event[] = [];
    const tick = (ok: () => boolean, at = still) => {
      for (let t = 0; t < 20 && !ok(); t += 1 / 60) log.push(...b.f.tick(1 / 60, at));
    };
    tick(() => foe.state === 'carga');
    return { ...b, foe, tick, log };
  };

  it('each weapon has a chain of its own', () => {
    const chains = (Object.keys(CLASSES) as ClassId[]).map((c) => {
      const { f } = begin(c, 10);
      f.wake('g');
      const seen: number[] = [];
      for (let t = 0; t < 4; t += 1 / 60) {
        const a = f.attack();
        if (a) seen.push(a.step);
        f.tick(1 / 60, still);
      }
      return Math.max(...seen) + 1;
    });
    expect(chains).toEqual((Object.keys(CLASSES) as ClassId[]).map((c) => STYLES[c].steps.length));
  });
  it('the shield gives the blow back at the right time, and covers the rest of it', () => {
    const { f, foe, tick, log } = threatened('tanque');
    tick(() => foe.t < 0.1);
    expect(f.evade()).toBe(true);
    tick(() => foe.stun > 0);
    expect(log.some((e) => e.t === 'parry')).toBe(true);
    expect(f.hp).toBe(f.me.hp);
    const lost = [false, true].map((guard) => {
      const o = threatened('tanque');
      o.tick(() => o.f.hp < o.f.me.hp, { ...still, guard } as typeof still);
      return o.f.me.hp - o.f.hp;
    });
    expect(lost[1]).toBeLessThan(lost[0] * 0.6);
  });
  it('the shadow cuts whoever it goes through', () => {
    const { f, foe, log } = threatened('asesino');
    f.evade();
    for (let i = 0; i < 12; i++)
      log.push(...f.tick(1 / 60, { ...still, z: field.z + i * 0.33, rolled: i / 60 }));
    expect(foe.hp).toBeLessThan(1e6);
    expect(f.hp).toBe(f.me.hp);
  });
  it('the double fights, draws the blows, and rests', () => {
    const { f, foe, tick, log } = threatened('mago');
    f.evade();
    expect(f.decoy).toBeTruthy();
    f.attack();
    tick(() => !f.decoy, { ...still, z: field.z - 5 });
    expect(foe.hp).toBeLessThan(1e6);
    expect(f.hp).toBe(f.me.hp);
    expect(log.some((e) => e.t === 'damage')).toBe(true);
  });
  it('the flash of light stops everything around', () => {
    const { f, foe, log } = threatened('sanador');
    f.evade();
    log.push(...f.tick(1 / 60, still));
    expect(foe.stun).toBeGreaterThan(0.5);
    expect(foe.state).not.toBe('golpe');
    expect(log.some((e) => e.t === 'dazed')).toBe(true);
    expect(f.evade()).toBe(false);
  });
  it('enough blows break the footing, and the next one is a great one', () => {
    const { f, foes } = begin('guerrero', 10);
    const [foe] = foes;
    foe.foe = { ...foe.foe, hp: 1e6 };
    foe.hp = 1e6;
    f.wake('g');
    const log: Event[] = [];
    const on = () => {
      Object.assign(foe, { x: field.x, z: field.z + 1.5 });
      f.hp = f.me.hp;
      log.push(...f.tick(1 / 60, still));
    };
    for (let t = 0; t < 20 && !foe.open; t += 1 / 60) {
      f.attack();
      on();
    }
    expect(foe.open).toBe(true);
    expect(foe.stun).toBeGreaterThan(1.5);
    for (let t = 0; t < 3 && foe.open; t += 1 / 60) {
      f.attack();
      on();
    }
    expect(log.filter((e) => e.t === 'riposte').length).toBe(1);
  });
  it('a blow held back hits harder, and one that is taken back does nothing', () => {
    const hurt = (how?: { charge: number }) => {
      const { f, foe } = threatened('guerrero');
      Object.assign(foe, { x: field.x, z: field.z + 1.5 });
      f.attack(how);
      if (!how) expect(f.recall()).toBe(true);
      for (let t = 0; t < 2 && foe.hp === 1e6; t += 1 / 60)
        f.tick(1 / 60, { ...still, rolled: 0.3 });
      return 1e6 - foe.hp;
    };
    expect(hurt()).toBe(0);
    expect(hurt({ charge: 1 })).toBeGreaterThan(hurt({ charge: 0 }) * 1.3);
  });
  it('changing weapon changes the way of fighting and nothing else', () => {
    const { f } = begin('guerrero', 10);
    f.hp *= 0.5;
    const { me, kit } = hunter('mago', 10);
    f.renew(me, 10, 0.5, kit, 'mago');
    expect(f.melee).toBe(false);
    expect(f.dodge).toBe('clon');
    expect(f.hp / f.me.hp).toBeCloseTo(0.5, 1);
  });
});

describe('an arrow aimed by hand', () => {
  const sent = (weak: boolean, to = true) => {
    const { f, foes } = begin('arquero', 5);
    const events = () => f.tick(1 / 30, still);
    events();
    expect(f.shoot(1, true, to ? foes[0] : undefined, weak)).toBe(true);
    // One at a time.
    expect(f.shoot(1, true, foes[0])).toBe(false);
    return [...Array(12)].flatMap(events).filter((e) => e.t === 'damage' && !e.proc && !e.pet);
  };
  it('lands once on whoever was in the sight, and always hurts where it is weak', () => {
    const hits = sent(true);
    expect(hits).toHaveLength(1);
    expect(hits[0]).toMatchObject({ crit: true, last: true });
  });
  it('touches nobody when nobody was there', () => {
    expect(sent(false, false)).toHaveLength(0);
  });
});
