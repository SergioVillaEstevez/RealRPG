import { CLASSES, START } from './data';
import { fighterFight, MASTERS, SCHOOL_IDS, SchoolId, SCHOOLS } from './fighters';
import { Body } from './motion';
import { banditsAt, camps, guardsOf, masters, regionAt, roamerFight, roamers } from './realm';
import { derive, rewards } from './rules';
import { Rng } from './rng';
import { Kit, noBonus } from './skills';
import { Event, Rival, Skirmish, within } from './skirmish';
import { effortOf } from './styles';
import { COMBOS, follow, Limb, MOVES, placeOf, SPENT } from './strings';

const flat = {
  height: () => 0,
  move: (a: { x: number; z: number }, x: number, z: number) => ({ x: a.x + x, z: a.z + z }),
};
const LEVEL = 12;
function ring(school: SchoolId, count = 1, seed = 3, master?: number) {
  const kit: Kit = { bonus: noBonus(), skills: CLASSES.guerrero.skills, fists: true };
  const pts = (LEVEL - 1) * 3;
  const stats = {
    ...START,
    fuerza: START.fuerza + Math.round(pts * 0.55),
    vitalidad: START.vitalidad + Math.round(pts * 0.45),
  };
  const f = new Skirmish('guerrero', derive('guerrero', LEVEL, stats, {}), LEVEL, 1, kit, seed, flat); // prettier-ignore
  const enc = fighterFight({ school, count, rank: 1, master }, LEVEL, seed);
  const foes = f.add(
    'g',
    enc,
    enc.foes.map((_, i) => ({ x: i * 2 - 1, z: 6 })),
  );
  f.wake('g');
  return { f, foes, enc };
}
/** A fight from start to end: `care` is how often it gets out of the way, `wall` how often it covers
 * itself, `just` how often right in time, and `mix` if it varies. */
function spar(
  school: SchoolId,
  o: { care: number; seed?: number; count?: number; master?: number; mix?: boolean; wall?: number; just?: number }, // prettier-ignore
) {
  const { care, seed = 3, count = 1, master, mix = true, wall = 0, just = 0 } = o;
  const { f, foes } = ring(school, count, seed, master);
  const rng = new Rng(seed * 31);
  const body = new Body({ x: 0, z: 0 });
  const log: Event[] = [];
  const dt = 1 / 30;
  let [face, will, time] = [0, '', 0];
  let hold = 0;
  let rest = false;
  let known: string | null = null;
  let path = '';
  for (; time < 240 && !f.down && f.active; time += dt) {
    const to = f.aim(30);
    if (to) face = Math.atan2(to.x - body.at.x, to.z - body.at.z);
    const danger = foes.find((r) => r.hp > 0 && r.state === 'carga') ?? null;
    const id = danger && danger.blow + danger.move + danger.total;
    if (id && id !== known) {
      const dice = rng.next();
      // Whoever knows how to cover knows what cannot be stopped.
      const hard = danger!.crush || danger!.blow === 'onda';
      will = dice < care || (hard && dice < care + wall + just) ? 'roll' : dice < care + just ? 'just' : dice < care + just + wall ? 'wall' : ''; // prettier-ignore
    }
    known = id;
    if (danger && will && within(danger, body.at, 0.9)) {
      if (will === 'roll' && danger.t < 0.2) {
        if (danger.blow === 'onda') body.jump();
        else body.dive(face + 1.7);
      }
      if ((will === 'just' && danger.t < 0.12) || (will === 'wall' && danger.t < 0.34)) {
        if (!hold) f.recall();
        hold = will === 'just' ? 0.3 : 0.5;
      }
    }
    hold = Math.max(0, hold - dt);
    const far = to ? Math.hypot(to.x - body.at.x, to.z - body.at.z) - to.r : 0;
    const go = far > 1.2;
    const guard = hold > 0 && !body.spent && body.roll <= 0;
    body.step(dt, { x: go ? Math.sin(face) : 0, z: go ? Math.cos(face) : 0, sprint: false, mount: 0, guard }); // prettier-ignore
    if (!path) path = mix ? rng.pick(COMBOS).path : 'pppp';
    // Whoever knows how to wait lets the breath come back between strings.
    if (body.stamina < 25 && care + wall + just) rest = true;
    else if (body.stamina > 60) rest = false;
    if (!go && !guard && !body.spent && body.rolled > 0.4 && (!rest || path.length < 3))
      if (f.finish(path[0] as Limb)) {
        path = '';
        body.pay(Math.min(Math.max(0, body.stamina - 2), SPENT));
      } else if (f.attack({ limb: path[0] as Limb })) {
        path = path.slice(1);
        body.pay(Math.min(Math.max(0, body.stamina - 2), effortOf('punos', !path)));
      }
    const all = f.tick(dt, { ...body.at, face, high: body.high, rolled: body.rolled, guard, breath: body.stamina }); // prettier-ignore
    for (const e of all)
      if (e.t === 'hurt') {
        body.pay(e.crushed ? 100 : e.cost);
        if (e.held) hold = Math.min(hold, danger?.state === 'carga' ? 0.2 : 0);
      }
    log.push(...all);
  }
  const n = (t: Event['t']) => log.filter((e) => e.t === t).length;
  return { f, foes, log, n, time, won: !f.down && !f.active, left: f.hp / f.me.hp };
}

describe('those who fight like the hunter', () => {
  it('know the same strings, and come with a face and without a weapon', () => {
    for (const id of SCHOOL_IDS) {
      for (const p of SCHOOLS[id].strings)
        [...p].reduce((had, l) => {
          const to = follow(had, l as Limb);
          expect(to.path).toBe(had + l);
          return to.path;
        }, '');
      const [foe] = fighterFight({ school: id, count: 1, rank: 0 }, 9, 5).foes;
      expect(foe.hunter!.equip.arma).toBeUndefined();
      expect(foe.hunter!.equip.casco).toBeUndefined();
      expect(foe.monster).toBeUndefined();
      expect(foe.name.length).toBeLessThan(32);
    }
  });

  it('give whole strings, cover themselves and get out of the way', () => {
    for (const id of SCHOOL_IDS) {
      const all = [1, 2, 3, 4].map((seed) => spar(id, { care: 0.5, seed }));
      const sum = (t: Event['t']) => all.reduce((s, o) => s + o.n(t), 0);
      expect(sum('strike')).toBeGreaterThan(12);
      expect(sum('cover') + sum('evade')).toBeGreaterThan(8);
    }
    // One after the other, and only as they are written.
    const { f, foes } = ring('puno');
    const [foe] = foes;
    const far = { x: 0, z: 0, face: Math.PI, high: 0, rolled: 9 };
    const given: number[] = [];
    for (let t = 0; t < 12; t += 1 / 30) {
      f.hp = f.me.hp;
      const near = { ...far, x: foe.x, z: foe.z - 1.6 };
      for (const e of f.tick(1 / 30, near)) if (e.t === 'windup') given.push(foe.move);
    }
    expect(given.length).toBeGreaterThan(5);
    given.forEach((m) => expect(MOVES[m]).toBeDefined());
    expect(new Set(given).size).toBeGreaterThan(2);
  });

  it('nobody touches them out of the way, and hardly behind their arms', () => {
    const hurt = (set: (r: Rival) => void, limbs: Limb[] = ['p']) => {
      const { f, foes } = ring('puno');
      const [foe] = foes;
      Object.assign(foe, { x: 0, z: 1.6, face: Math.PI, hp: 1e6 });
      const log: Event[] = [];
      for (const limb of limbs) {
        const still = { x: 0, z: 0, face: 0, high: 0, rolled: 9 };
        f.attackCd = 0;
        f.attack({ limb });
        set(foe);
        for (let t = 0; t < 0.3; t += 0.01) log.push(...f.tick(0.01, { ...still, z: foe.z - 1.6 }));
      }
      return { lost: 1e6 - foe.hp, log, foe };
    };
    const open = hurt((r) => Object.assign(r, { slip: 0, cover: 0 })).lost;
    expect(hurt((r) => (r.slip = 0.4)).lost).toBe(0);
    const held = hurt((r) => Object.assign(r, { slip: 0, cover: 0.8 }));
    expect(held.lost).toBeGreaterThan(0);
    expect(held.lost).toBeLessThan(open * 0.3);
    // The end of a string goes through.
    const end = hurt((r) => Object.assign(r, { slip: 0, cover: 0.8 }), ['k', 'k', 'p']);
    expect(end.log.some((e) => e.t === 'crack')).toBe(true);
    expect(end.foe.cover).toBe(0);
  });

  /** Somebody who gives one blow, and how one stands before it. */
  const before = (o: {
    move: string;
    crush?: boolean;
    up?: number;
    face?: number;
    breath?: number;
  }) => {
    // prettier-ignore
    const { f, foes } = ring('puno');
    const [foe] = foes;
    const { up = 0.6, face = 0, breath = 100 } = o;
    Object.assign(foe, { x: 0, z: 1.4, face: Math.PI, state: 'carga', blow: 'artes' });
    Object.assign(foe, { move: placeOf(o.move), t: 0.7, total: 0.7, crush: !!o.crush });
    const log: Event[] = [];
    for (let t = 0; t < 0.75; t += 0.01) {
      const guard = up > 0 && foe.t < up;
      log.push(...f.tick(0.01, { x: 0, z: 0, face, high: 0, rolled: 9, guard, breath }));
    }
    const hurt = log.find((e) => e.t === 'hurt');
    return { f, foe, log, hurt: hurt?.t === 'hurt' ? hurt : undefined, lost: f.me.hp - f.hp };
  };
  it('are stopped by the arms, that get tired and only look ahead', () => {
    const bare = before({ move: 'directo', up: 0 });
    const held = before({ move: 'directo' });
    expect(bare.hurt!.held).toBe(false);
    expect(held.hurt!.held).toBe(true);
    expect(held.lost).toBeLessThan(bare.lost * 0.35);
    expect(held.hurt!.cost).toBeGreaterThan(0);
    // A leg weighs more than a fist, and the great ones more than any other.
    expect(before({ move: 'frontal' }).hurt!.cost).toBeGreaterThan(held.hurt!.cost);
    const crush = before({ move: 'guillotina', crush: true });
    expect(crush.hurt!.held).toBe(true);
    expect(crush.hurt!.cost).toBeGreaterThan(60);
    const weak = before({ move: 'guillotina', crush: true, breath: 50 });
    expect(weak.hurt!.crushed).toBe(true);
    expect(weak.lost).toBeGreaterThan(crush.lost);
    // From behind there is nothing in between.
    expect(before({ move: 'directo', face: Math.PI }).hurt!.held).toBe(false);
  });
  it('are thrown back by whoever covers just in time', () => {
    const { log, lost, foe, hurt } = before({ move: 'directo', up: 0.1 });
    expect(log.some((e) => e.t === 'parry')).toBe(true);
    expect(hurt).toBeUndefined();
    expect(lost).toBe(0);
    expect(foe.stun).toBeGreaterThan(0.5);
    expect(foe.poise).toBeLessThan(1);
    // Up and down without looking is worth nothing.
    const { f, foes } = ring('puno');
    Object.assign(foes[0], { x: 0, z: 1.4, face: Math.PI, state: 'carga', blow: 'artes', move: 0, t: 0.7, total: 0.7 }); // prettier-ignore
    const hasty: Event[] = [];
    for (let i = 0; i < 75; i++)
      hasty.push(...f.tick(0.01, { x: 0, z: 0, face: 0, high: 0, rolled: 9, guard: i % 20 > 9 && i < 71 })); // prettier-ignore
    expect(hasty.some((e) => e.t === 'parry')).toBe(false);
  });
  it('leave one open to a blow of its own, that goes first', () => {
    const { f, foe } = before({ move: 'directo' });
    f.attackCd = 0;
    foe.stun = foe.flinch = foe.slip = foe.cover = 0;
    Object.assign(foe, { state: 'carga', t: 0.6, total: 0.6 });
    f.attack({ limb: 'p' });
    const log: Event[] = [];
    for (let t = 0; t < 0.3; t += 0.01)
      log.push(...f.tick(0.01, { x: 0, z: foe.z - 1.4, face: 0, high: 0, rolled: 9 }));
    expect(log.some((e) => e.t === 'answer')).toBe(true);
    expect(log.some((e) => e.t === 'broken')).toBe(true);
  });
  it('throw back whoever drums on their arms, and legs open them', () => {
    const on = (limbs: Limb[]) => {
      const { f, foes } = ring('puno');
      const [foe] = foes;
      Object.assign(foe, { x: 0, z: 1.6, face: Math.PI, hp: 1e6, cover: 0.8 });
      const log: Event[] = [];
      for (const limb of limbs) {
        f.attackCd = 0;
        f.attack({ limb });
        for (let t = 0; t < 0.2; t += 0.01)
          log.push(...f.tick(0.01, { x: 0, z: foe.z - 1.6, face: 0, high: 0, rolled: 9 }));
      }
      return { f, foe, n: (t: Event['t']) => log.filter((e) => e.t === t).length };
    };
    const fists = on(['p', 'p', 'p']);
    expect(fists.n('repel')).toBe(1);
    expect(fists.foe.state).toBe('carga');
    expect(fists.f.attackCd).toBeGreaterThan(0.2);
    expect(on(['p', 'k']).n('repel')).toBe(0);
    expect(on(['k', 'k', 'k']).n('crack')).toBe(1);
  });
  it('meet halfway when both strike at once', () => {
    const { f, foes } = ring('puno');
    const [foe] = foes;
    Object.assign(foe, { x: 0, z: 1.5, face: Math.PI, state: 'carga', blow: 'artes', move: 0, t: 0.1, total: 0.5 }); // prettier-ignore
    f.attack({ limb: 'p' });
    const log: Event[] = [];
    for (let t = 0; t < 0.2; t += 0.01)
      log.push(...f.tick(0.01, { x: 0, z: 0, face: 0, high: 0, rolled: 9 }));
    expect(log.filter((e) => e.t === 'clash').length).toBe(1);
    expect(log.some((e) => e.t === 'damage' || e.t === 'hurt')).toBe(false);
  });
  describe('with their balance gone', () => {
    const still = { x: 0, z: 0, face: 0, high: 0, rolled: 9 };
    const bare = (boss = false) => {
      const { f, foes } = ring('puno', 1, 3, boss ? 0 : undefined);
      const [foe] = foes;
      Object.assign(foe, { x: 0, z: 1.5, face: Math.PI, state: 'acecha', open: true, stun: 2 });
      return { f, foe };
    };
    const run = (f: Skirmish, secs: number, hero = still) => {
      const log: Event[] = [];
      for (let t = 0; t < secs; t += 1 / 60) log.push(...f.tick(1 / 60, hero));
      return log;
    };
    it('are ended with a whole string', () => {
      for (const boss of [false, true])
        for (const limb of ['p', 'k'] as Limb[]) {
          const { f, foe } = bare(boss);
          f.tick(1 / 60, still);
          foe.hp = foe.foe.hp = 1e6;
          expect(f.ripe()).toBe(foe);
          expect(f.finish(limb)).toBe(true);
          expect(f.finish(limb)).toBe(false);
          expect(f.attack({ limb })).toBeNull();
          const n = f.finale!.how.beats.length;
          const log = run(f, 2.4);
          expect(log.filter((e) => e.t === 'beat').length).toBe(n);
          expect(log.filter((e) => e.t === 'damage' && !e.proc).length).toBe(n);
          expect(log.some((e) => e.t === 'hurt')).toBe(false);
          // Even those who never fall go down with it.
          expect(log.filter((e) => e.t === 'flung').length).toBe(1);
          expect(f.finale).toBeNull();
        }
    });
    it('do not fall before the last blow, and then they do', () => {
      const { f, foe } = bare();
      f.tick(1 / 60, still);
      foe.hp = 1;
      f.finish('p');
      const last = f.finale!.how.beats.at(-1)!.at;
      expect(run(f, last - 0.1).some((e) => e.t === 'foeDead')).toBe(false);
      expect(run(f, 0.4).some((e) => e.t === 'foeDead')).toBe(true);
    });
    it('are left there by whoever gets out of the way', () => {
      // Rolling, and hopping back, that counts from a little later.
      for (const rolled of [0.02, 0.21]) {
        const { f } = bare();
        f.tick(1 / 60, still);
        f.finish('k');
        run(f, 0.5);
        const log = run(f, 1.5, { ...still, rolled });
        expect(log.some((e) => e.t === 'beat')).toBe(false);
        expect(f.finale).toBeNull();
        expect(f.attackCd).toBe(0);
      }
    });
    it('are not reached from afar, nor without having lost it', () => {
      const { f, foe } = bare();
      foe.z = 5;
      f.tick(1 / 60, still);
      expect(f.finish('p')).toBe(false);
      Object.assign(foe, { z: 1.5, open: false });
      expect(f.finish('p')).toBe(false);
    });
  });
  it('go for the arms of whoever only hides', () => {
    const { f, foes } = ring('puno');
    const log: Event[] = [];
    let crush = 0;
    for (let t = 0; t < 14; t += 1 / 30) {
      f.hp = f.me.hp;
      const all = f.tick(1 / 30, { x: 0, z: 0, face: Math.atan2(foes[0].x, foes[0].z), high: 0, rolled: 9, guard: true }); // prettier-ignore
      crush += all.filter((e) => e.t === 'windup' && e.by.crush).length;
      log.push(...all);
    }
    expect(crush).toBeGreaterThan(0);
  });
  it('are hard for whoever only hits, and fair for whoever looks', () => {
    const won = (id: SchoolId, care: number, master?: number) =>
      [1, 2, 3, 4, 5, 6, 7, 8].filter((seed) => spar(id, { care, seed, master }).won).length;
    const blind = SCHOOL_IDS.reduce((s, id) => s + won(id, 0), 0);
    expect(blind).toBeLessThan(16);
    for (const id of SCHOOL_IDS) expect(won(id, 0.8)).toBeGreaterThan(6);
    // Covering, and now and then just in time, is as good as never being there.
    const wise = (id: SchoolId, o: { wall: number; just: number; care: number }) =>
      [1, 2, 3, 4, 5, 6, 7, 8].filter((seed) => spar(id, { ...o, seed }).won).length;
    for (const id of SCHOOL_IDS)
      expect(wise(id, { wall: 0.3, just: 0.25, care: 0.25 })).toBeGreaterThan(6);
    // Of the masters, only those who have learnt.
    expect(won(MASTERS[0].school, 0.3, 0)).toBeLessThan(3);
    expect(won(MASTERS[0].school, 0.92, 0)).toBeGreaterThan(5);
  });

  it('are to be found all over the world', () => {
    const now = 1_700_000_000_000 - (1_700_000_000_000 % 86_400_000) + 43_200_000;
    const all = roamers({ x: 0, z: 0 }, 1200, now).filter((g) => g.school);
    const loose = all.filter((g) => g.camp === undefined && g.master === undefined);
    expect(loose.length).toBeGreaterThan(20);
    expect(new Set(all.map((g) => g.rank)).size).toBe(6);
    expect(all.filter((g) => g.master !== undefined).length).toBe(6);
    masters().forEach((p, i) => expect(regionAt(p.x, p.z)).toBe(i));
    const taken = camps().filter(banditsAt);
    expect(taken.length).toBe(18);
    for (const c of taken) expect(guardsOf(c, now).every((g) => !!g.school)).toBe(true);
    const best = all.find((g) => g.master === 2)!;
    const enc = roamerFight(best, 20, 4);
    expect(enc.title).toBe(MASTERS[2].name);
    expect(enc.foes[0].boss).toBe(true);
    expect(rewards(enc, 'guerrero', 20, 'calma', 7).items.length).toBe(1);
  });
});
