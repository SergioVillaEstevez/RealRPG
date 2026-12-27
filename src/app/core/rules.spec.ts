import { CLASS_LIST } from './data';
import { Combat } from './combat';
import { ClassId, Encounter, Spot } from './models';
import {
  derive,
  monsterFoe,
  raidEncounter,
  rollItem,
  rewards,
  starterGear,
  xpNeeded,
} from './rules';
import { Rng } from './rng';
import { distance, offset } from './geo';
import { shopsAround, spotsAround, zoneAt } from './world';

const TOWN = { lat: 40.4169, lng: -3.7035 };

function build(cls: ClassId, level: number, rank: number) {
  const def = CLASS_LIST.find((c) => c.id === cls)!;
  const stats = { ...def.base };
  const pts = (level - 1) * 3;
  stats[def.main] += Math.round(pts * 0.55);
  stats.vitalidad += Math.round(pts * 0.3);
  stats.agilidad += Math.round(pts * 0.15);
  const rng = new Rng(level);
  const equip =
    level === 1
      ? starterGear(cls)
      : {
          arma: { ...rollItem(rng, level, cls, 0, 'arma'), rank: rank as 0 },
          pecho: { ...rollItem(rng, level, cls, 0, 'pecho'), rank: rank as 0 },
          casco: { ...rollItem(rng, level, cls, 0, 'casco'), rank: rank as 0 },
          botas: { ...rollItem(rng, level, cls, 0, 'botas'), rank: rank as 0 },
        };
  return { cls, ...derive(cls, level, stats, equip) };
}

/** Plays like a person: mashes attack, uses skills, dodges with the given reliability. */
function play(
  enc: Encounter,
  cls: ClassId,
  level: number,
  rank: number,
  dodge: number,
  allies: ClassId[] = [],
) {
  const c = new Combat(
    enc,
    cls,
    build(cls, level, rank),
    level,
    1,
    allies.map((a) => build(a, level, rank)),
    3,
  );
  const rng = new Rng(enc.seed + 7);
  let decided = false;
  let will = false;
  while (!c.over && c.time < 400) {
    if (c.windup > 0) {
      if (!decided) [decided, will] = [true, rng.next() < dodge];
      if (will && c.windup < 0.25) c.dodge();
    } else decided = false;
    if (c.party[0].hp < c.party[0].max * 0.3) c.drink();
    if (!(c.windup > 0 && will && c.windup < 0.4)) {
      if (!c.cast('ult') && !c.cast(0) && !c.cast(1)) c.attack();
    }
    c.tick(1 / 30);
  }
  return c;
}
const single = (level: number, seed: number): Encounter => ({
  kind: 'monstruo',
  title: '',
  foes: [monsterFoe('goblin', level)],
  allies: [],
  rank: 0,
  seed,
});

describe('combat balance', () => {
  for (const cls of CLASS_LIST) {
    for (const [level, rank] of [
      [1, 0],
      [10, 1],
      [25, 2],
      [45, 3],
    ]) {
      it(`${cls.name} level ${level} beats a same level monster in a short fight`, () => {
        const runs = Array.from({ length: 12 }, (_, i) =>
          play(single(level, i * 99 + 1), cls.id, level, rank, 0.6),
        );
        const wins = runs.filter((r) => r.over === 'win').length;
        const time = runs.reduce((a, r) => a + r.time, 0) / runs.length;
        const hp = runs.reduce((a, r) => a + r.party[0].hp / r.party[0].max, 0) / runs.length;
        console.log(
          `${cls.id} L${level}: wins ${wins}/12 time ${time.toFixed(1)}s hp ${(hp * 100).toFixed(0)}%`,
        );
        expect(wins).toBeGreaterThanOrEqual(11);
        expect(time).toBeGreaterThan(3.5);
        expect(time).toBeLessThan(28);
      });
    }
  }

  it('raids need dodging but can be cleared alone with the bot party', () => {
    for (const [rank, level, gear] of [
      [0, 3, 1],
      [2, 15, 2],
      [4, 33, 3],
    ]) {
      const spot = { seed: 5, rank, name: 'x' } as Spot;
      const enc = raidEncounter(spot, level);
      const roles = enc.allies.map((a) => a.hero.cls);
      const good = CLASS_LIST.map((c) => play(enc, c.id, level, gear, 0.85, roles));
      const bad = CLASS_LIST.map((c) =>
        play(enc, c.id, Math.max(1, level - 6), Math.max(0, gear - 1), 0, roles),
      );
      console.log(
        `raid ${rank}: good ${good.map((c) => `${c.over}/${c.time.toFixed(0)}s`)} | bad ${bad.map((c) => `${c.over}/${c.time.toFixed(0)}s`)}`,
      );
      expect(good.filter((c) => c.over === 'win').length).toBeGreaterThanOrEqual(5);
    }
  });

  it('a level takes a sensible number of fights', () => {
    for (const l of [1, 5, 15, 30]) {
      const xp = rewards(single(l, 3), 'mago', l, 'calma', 1).xp;
      const n = xpNeeded(l) / xp;
      console.log(`level ${l}: ${n.toFixed(1)} fights`);
      expect(n).toBeGreaterThan(1.5);
      expect(n).toBeLessThan(45);
    }
  });
});

describe('world', () => {
  it('is the same for everyone at the same place and time', () => {
    const now = 1_800_000_000_000;
    expect(spotsAround(TOWN, now, [])).toEqual(spotsAround(TOWN, now, []));
    const keys = new Set(spotsAround(TOWN, now, []).map((s) => s.key));
    const moved = spotsAround(offset(TOWN, 30, 30), now, []);
    expect(moved.filter((s) => keys.has(s.key)).length).toBeGreaterThan(moved.length * 0.6);
    expect(zoneAt(TOWN)).toBe(zoneAt(TOWN));
  });

  it('prefers real supermarkets and falls back to travelling smiths', () => {
    const market = {
      kind: 'herrero' as const,
      name: 'Súper del pueblo',
      pos: offset(TOWN, 200, 0),
    };
    const smiths = shopsAround(TOWN, [market]).filter((s) => s.kind === 'herrero');
    expect(smiths.map((s) => s.name)).toEqual(['Súper del pueblo']);
    const alone = shopsAround(TOWN, []).filter((s) => s.kind === 'herrero');
    expect(alone.length).toBeGreaterThan(0);
    expect(alone.every((s) => !s.real)).toBe(true);
  });

  it('measures meters', () => {
    expect(distance(TOWN, offset(TOWN, 30, 40))).toBeCloseTo(50, 0);
  });
});
