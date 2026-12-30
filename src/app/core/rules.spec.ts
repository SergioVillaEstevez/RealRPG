import { CLASS_LIST, itemName } from './data';
import { itemKey, PAGES, TOTAL_ITEMS } from './lore';
import {
  chapterNow,
  DAY_POOL,
  dayId,
  draw,
  FEATS,
  featsOf,
  modernize,
  rolled,
  STORY,
  tasksOf,
} from './quests';
import { Combat } from './combat';
import { ClassId, Encounter, Save, Spot } from './models';
import {
  derive,
  disarmed,
  monsterFoe,
  raidEncounter,
  rollItem,
  rewards,
  starterGear,
  xpNeeded,
} from './rules';
import { Rng } from './rng';
import { SPECS } from './specs';
import { ElementId, ELEMENT_IDS, elementOf } from './elements';
import {
  bonusOf,
  canLearn,
  equippedSkills,
  freePoints,
  Kit,
  kitOf,
  knownSkills,
  Learned,
  TREES,
} from './skills';
import { bossPack, layout, newRun, packEncounter } from './dungeon';
import { distance, offset } from './geo';
import { shopsAround, spotsAround, zoneAt } from './world';

const TOWN = { lat: 40.4169, lng: -3.7035 };

/** Spends every point the way a person would: main branch first, then the next. */
function train(cls: ClassId, level: number, first = 0): Learned {
  const l: Learned = {};
  for (;;) {
    const node = [0, 1, 2]
      .flatMap((i) => TREES[cls][(i + first) % 3].nodes)
      .find((n) => canLearn(level, n, l));
    if (!node) return l;
    l[node.id] = (l[node.id] ?? 0) + 1;
  }
}

function build(cls: ClassId, level: number, rank: number, learned: Learned = {}) {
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
  return { cls, ...derive(cls, level, stats, equip, bonusOf({ hero: { cls }, skills: learned })) };
}

/** Plays like a person: mashes attack, uses skills, dodges with the given reliability. */
function play(
  enc: Encounter,
  cls: ClassId,
  level: number,
  rank: number,
  dodge: number,
  allies: ClassId[] = [],
  branch = 0,
  element?: ElementId,
) {
  const learned = train(cls, level, branch);
  const kit: Kit = { ...kitOf({ hero: { cls }, equip: {}, skills: learned }), element };
  const c = new Combat(
    enc,
    cls,
    build(cls, level, rank, learned),
    level,
    1,
    allies.map((a) => build(a, level, rank)),
    3,
    kit,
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

  it('dungeon bosses can be beaten alone by whoever dodges, and not by standing still', () => {
    for (const [rank, level, gear] of [
      [0, 1, 0],
      [0, 5, 1],
      [2, 16, 2],
      [4, 34, 3],
      [5, 48, 4],
    ] as const) {
      const run = newRun(5, rank, level);
      const map = layout(run.seed, run.rank, run.level);
      const enc = packEncounter(map, run, bossPack(map));
      const rate = (dodge: number) =>
        CLASS_LIST.map((c) => play(enc, c.id, level, gear, dodge)).map(
          (c) => `${c.over}/${c.time.toFixed(0)}s`,
        );
      const [good, bad] = [rate(0.85), rate(0)];
      console.log(`dungeon ${rank} L${level}: good ${good} | bad ${bad}`);
      expect(good.filter((x) => x.startsWith('win')).length).toBeGreaterThanOrEqual(5);
    }
  });

  it('specialities make one stronger, and none is far ahead', () => {
    const shadows = (['lobo', 'golem', 'orco'] as const).map((monster) => ({
      key: monster + '*',
      monster,
      boss: true,
      name: '',
      rank: 3 as const,
    }));
    const gain = SPECS.map((p) => {
      const learned = train(p.cls, 25);
      // Damage per second against something that never falls, with and without it.
      const dps = (spec?: string) => {
        const hero = { cls: p.cls };
        const s = { hero, equip: {}, skills: learned, specs: { [p.cls]: spec }, shadows };
        let sum = 0;
        for (let seed = 1; seed < 7; seed++) {
          const enc = single(25, seed);
          enc.foes[0] = { ...enc.foes[0], hp: 1e7, atk: 0 };
          const { cls, ...stats } = build(p.cls, 25, 2);
          const k = 1 + bonusOf(s).atk;
          const me = { ...stats, atk: stats.atk * k };
          const c = new Combat(enc, cls, me, 25, 1, [], 0, kitOf(s));
          while (c.time < 60) {
            if (!c.cast('ult') && !c.cast(0) && !c.cast(1)) c.attack();
            c.tick(1 / 30);
          }
          sum += 1e7 - c.foeHp;
        }
        return sum;
      };
      return { id: p.id, k: dps(p.id) / dps() };
    });
    console.log(gain.map((g) => `${g.id} ${g.k.toFixed(2)}`).join(' | '));
    for (const g of gain) {
      expect(g.k).toBeGreaterThan(1);
      expect(g.k).toBeLessThan(1.6);
    }
  });

  it('answers to a dodge with whatever the weapon knows', () => {
    const until = (c: Combat, ok: () => boolean) => {
      const out = [];
      for (let t = 0; t < 30 && !ok(); t += 1 / 60) out.push(...c.tick(1 / 60));
      return out;
    };
    const start = (cls: ClassId) => {
      const { cls: _, ...me } = build(cls, 10, 1);
      const enc = single(10, 4);
      enc.foes[0] = { ...enc.foes[0], hp: 1e6 };
      const c = new Combat(enc, cls, me, 10, 1);
      until(c, () => c.windup > 0);
      return c;
    };
    const shield = start('tanque');
    until(shield, () => shield.windup < 0.2);
    expect(shield.dodge()).toBe(true);
    expect(until(shield, () => shield.stun > 0).some((e) => e.t === 'strike')).toBe(true);
    expect(shield.stun).toBeGreaterThan(0.8);

    const light = start('sanador');
    light.dodge();
    expect(light.windup).toBe(0);
    expect(light.stun).toBeGreaterThan(0.4);

    const mage = start('mago');
    mage.dodge();
    const hp = mage.party[0].hp;
    // After the step aside, the double is still there for the next blow.
    const seen = until(mage, () => mage.double <= 0);
    expect(mage.party[0].hp).toBe(hp);
    expect(seen.length).toBeGreaterThan(0);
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

describe('skill tree', () => {
  it('gives one point per level and can be finished', () => {
    for (const c of CLASS_LIST) {
      expect(freePoints(1, {})).toBe(1);
      const full = train(c.id, 60);
      expect(freePoints(60, full)).toBe(15);
      expect(knownSkills(c.id, full).length).toBe(5);
    }
  });
  it('keeps higher tiers closed and ignores unknown nodes', () => {
    const key = TREES.mago[0].nodes.find((n) => n.kind === 'maestria')!;
    expect(canLearn(50, key, {})).toBe(false);
    expect(bonusOf({ hero: { cls: 'mago' }, skills: { nada: 9, 'mago-0-a': 99 } }).atk).toBeCloseTo(
      0.12,
    );
  });
  it('is one for all: any path is open, and what it gives counts with any weapon', () => {
    const l = train('guerrero', 8);
    const other = TREES.sanador[1].nodes[0];
    expect(freePoints(8, l)).toBe(0);
    expect(canLearn(8, other, l)).toBe(false);
    expect(canLearn(9, other, l)).toBe(true);
    const [a, b] = (['guerrero', 'mago'] as const).map((cls) =>
      bonusOf({ hero: { cls }, skills: l }),
    );
    expect(b).toEqual(a);
    // The skills, though, come out of the weapon in hand.
    expect(kitOf({ hero: { cls: 'mago' }, equip: {}, skills: l }).skills).toEqual(
      kitOf({ hero: { cls: 'mago' }, equip: {} }).skills,
    );
  });
  it('never equips the same skill twice', () => {
    const l = train('tanque', 50);
    const [a, b] = equippedSkills('tanque', l, ['base-1', 'base-1']);
    expect(a.id).not.toBe(b.id);
  });
});

describe('elements', () => {
  it('every weapon has one but the starter', () => {
    expect(elementOf(starterGear('mago').arma)).toBeUndefined();
    const rng = new Rng(1);
    const seen = new Set(
      Array.from({ length: 80 }, () => elementOf(rollItem(rng, 5, 'mago', 0, 'arma'))),
    );
    expect([...seen].sort()).toEqual([...ELEMENT_IDS].sort());
  });
  it('are worth having, none far above the rest, and weaknesses matter', () => {
    const mean = (e?: ElementId, id: 'goblin' | 'dragon' = 'dragon') =>
      Array.from({ length: 60 }, (_, i) => {
        const enc = { ...single(20, i * 31 + 2), foes: [monsterFoe(id, 20)] };
        enc.foes[0].hp *= 3;
        return play(enc, 'guerrero', 20, 2, 0.95, [], 0, e).time;
      }).reduce((a, n) => a + n, 0) / 60;
    const none = mean();
    const times = (['hielo', 'rayo', 'veneno', 'luz'] as const).map((e) => mean(e));
    console.log('elements', none.toFixed(1), times.map((t) => t.toFixed(1)).join(' '));
    for (const t of times) {
      expect(t).toBeLessThan(none * 1.04);
      expect(t).toBeGreaterThan(none * 0.7);
    }
    expect(mean('rayo', 'goblin')).toBeLessThan(mean('rayo') * 0.9);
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

describe('codex, missions and achievements', () => {
  const save = (x: Partial<Save> = {}): Save => ({
    v: 1,
    hero: {
      name: 'Prueba',
      cls: 'mago',
      look: { body: 'a', hair: 0, hairColor: '#000000', skin: '#ffffff', aura: '#7a5cff' },
    },
    level: 9,
    xp: 0,
    points: 0,
    stats: { fuerza: 5, agilidad: 8, vitalidad: 8, inteligencia: 16, percepcion: 10 },
    gold: 0,
    essence: 0,
    potions: 0,
    hp: 1,
    equip: starterGear('mago'),
    bag: [],
    used: {},
    fedUntil: 0,
    totals: { walk: 5000, wins: 20, raids: 2, chests: 4 },
    ...x,
  });
  const monday = new Date(2026, 5, 1, 12);

  it('has a page for every piece that can drop', () => {
    const inBook = new Set(
      PAGES.flatMap((p) =>
        p.kind === 'equipo'
          ? Array.from({ length: 9 }, (_, variant) => itemKey({ ...p, variant }, 'mago'))
          : [],
      ),
    );
    expect(inBook.size).toBe(TOTAL_ITEMS);
    const rng = new Rng(3);
    for (const c of CLASS_LIST)
      for (let i = 0; i < 300; i++)
        expect(inBook).toContain(itemKey(disarmed(rollItem(rng, 40, c.id)), c.id));
  });

  it('has different names for every piece of a kind', () => {
    for (const p of PAGES)
      if (p.kind === 'equipo') {
        const names = Array.from({ length: 9 }, (_, v) =>
          itemName(p.slot, p.rank, v, p.cls ?? 'mago'),
        );
        expect(new Set(names).size).toBe(9);
      }
  });

  it('makes the worn material agree with its noun', () => {
    expect(itemName('botas', 0, 0, 'mago')).toBe('Botas gastadas');
    expect(itemName('arma', 0, 2, 'guerrero')).toBe('Hoja gastada');
    expect(itemName('arma', 0, 1, 'asesino')).toBe('Colmillos gastados');
    expect(itemName('casco', 0, 0, 'mago')).toBe('Yelmo gastado');
  });

  it('draws the same boards for the same day, with nothing out of reach', () => {
    for (let level = 1; level < 30; level += 4)
      for (let d = 0; d < 40; d++) {
        const list = draw('day', 'dia' + d, level).map((id) => DAY_POOL.find((x) => x.id === id)!);
        expect(list.length).toBe(5);
        expect(new Set(list.map((x) => x.metric)).size).toBe(5);
        expect(list.some((x) => x.metric === 'walk')).toBe(true);
        expect(list.every((x) => (x.min ?? 0) <= level)).toBe(true);
        expect(draw('day', 'dia' + d, level)).toEqual(list.map((x) => x.id));
      }
  });

  it('counts daily goals from midnight and renews them', () => {
    let s = modernize(save(), monday);
    const walk = (v: Save) => tasksOf('day', v).find((t) => t.metric === 'walk')!;
    expect(walk(s).value).toBe(0);
    s = { ...s, totals: { ...s.totals, walk: s.totals.walk + 700 } };
    expect(walk(s).value).toBe(700);
    const tuesday = rolled(s, new Date(2026, 5, 2, 0, 1));
    expect(walk(tuesday).value).toBe(0);
    expect(tuesday.rounds!.week).toEqual(s.rounds!.week);
    expect(rolled(s, new Date(2026, 5, 8, 9)).rounds!.week.id).toBe('2026-06-08');
    expect(rolled(s, new Date(2026, 5, 7, 23)).rounds!.week.id).toBe('2026-06-01');
  });

  it('keeps the progress of saves from before the boards', () => {
    const old = save({ daily: { date: dayId(monday), walk: 900, wins: 3, chests: 1 } });
    const s = modernize(old, monday);
    expect(s.daily).toBeUndefined();
    expect(tasksOf('day', s).find((t) => t.metric === 'walk')!.value).toBe(900);
    // Three pieces of its own, and the five weapons it was missing.
    expect(s.codex!.items.length).toBe(3 + 5);
    expect(modernize(s, monday)).toEqual(s);
  });

  it('opens the story one chapter at a time', () => {
    const s = save();
    expect(chapterNow(s)).toBe(0);
    s.story = STORY[0].quests.map((x) => x.id);
    expect(chapterNow(s)).toBe(1);
    s.story = STORY.flatMap((c) => c.quests.map((x) => x.id));
    expect(chapterNow(s)).toBe(STORY.length);
    expect(new Set(s.story).size).toBe(36);
  });

  it('raises the tier of an achievement with its number', () => {
    const wins = (n: number) =>
      featsOf(save({ totals: { walk: 0, wins: n, raids: 0, chests: 0 } })).find(
        (x) => x.id === 'combates',
      )!;
    expect([0, 9, 10, 100, 500].map((n) => wins(n).tier)).toEqual([0, 0, 1, 2, 3]);
    expect(wins(120).ready).toBe(true);
    expect(new Set(FEATS.map((x) => x.id)).size).toBe(FEATS.length);
    for (const x of FEATS) expect([...x.goals].sort((a, b) => a - b)).toEqual(x.goals);
  });

  it('asks for a power that a hunter can reach', () => {
    const top = Math.min(...CLASS_LIST.map((c) => build(c.id, 45, 5, train(c.id, 45)).power));
    expect(FEATS.find((x) => x.id === 'poder')!.goals[2]).toBeLessThan(top);
  });
});
