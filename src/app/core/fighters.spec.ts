import { CLASSES, START } from './data';
import { fighterFight, MASTERS, SCHOOL_IDS, SchoolId, SCHOOLS } from './fighters';
import { Body } from './motion';
import { banditsAt, camps, guardsOf, masters, regionAt, roamerFight, roamers } from './realm';
import { derive, rewards } from './rules';
import { Rng } from './rng';
import { Kit, noBonus } from './skills';
import { Event, Rival, Skirmish, within } from './skirmish';
import { COMBOS, follow, Limb, MOVES } from './strings';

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
/** A fight from start to end: `care` is how often it gets out of the way, `mix` if it varies. */
function spar(
  school: SchoolId,
  o: { care: number; seed?: number; count?: number; master?: number; mix?: boolean },
) {
  const { care, seed = 3, count = 1, master, mix = true } = o;
  const { f, foes } = ring(school, count, seed, master);
  const rng = new Rng(seed * 31);
  const body = new Body({ x: 0, z: 0 });
  const log: Event[] = [];
  const dt = 1 / 30;
  let [face, will, time] = [0, false, 0];
  let known: string | null = null;
  let path = '';
  for (; time < 240 && !f.down && f.active; time += dt) {
    const to = f.aim(30);
    if (to) face = Math.atan2(to.x - body.at.x, to.z - body.at.z);
    const danger = foes.find((r) => r.hp > 0 && r.state === 'carga') ?? null;
    const id = danger && danger.blow + danger.move + danger.total;
    if (id && id !== known) will = rng.next() < care;
    known = id;
    if (danger && will && danger.t < 0.2 && within(danger, body.at, 0.9)) {
      if (danger.blow === 'onda') body.jump();
      else body.dive(face + 1.7);
    }
    const far = to ? Math.hypot(to.x - body.at.x, to.z - body.at.z) - to.r : 0;
    const go = far > 1.2;
    body.step(dt, { x: go ? Math.sin(face) : 0, z: go ? Math.cos(face) : 0, sprint: false, mount: 0 }); // prettier-ignore
    if (!path) path = mix ? rng.pick(COMBOS).path : 'pppp';
    if (!go && body.rolled > 0.4 && f.attack({ limb: path[0] as Limb })) path = path.slice(1);
    log.push(...f.tick(dt, { ...body.at, face, high: body.high, rolled: body.rolled }));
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

  it('are hard for whoever only hits, and fair for whoever looks', () => {
    const won = (id: SchoolId, care: number, master?: number) =>
      [1, 2, 3, 4, 5, 6, 7, 8].filter((seed) => spar(id, { care, seed, master }).won).length;
    const blind = SCHOOL_IDS.reduce((s, id) => s + won(id, 0), 0);
    expect(blind).toBeLessThan(25);
    for (const id of SCHOOL_IDS) expect(won(id, 0.8)).toBeGreaterThan(6);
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
    expect(taken.length).toBe(12);
    for (const c of taken) expect(guardsOf(c, now).every((g) => !!g.school)).toBe(true);
    const best = all.find((g) => g.master === 2)!;
    const enc = roamerFight(best, 20, 4);
    expect(enc.title).toBe(MASTERS[2].name);
    expect(enc.foes[0].boss).toBe(true);
    expect(rewards(enc, 'guerrero', 20, 'calma', 7).items.length).toBe(1);
  });
});
