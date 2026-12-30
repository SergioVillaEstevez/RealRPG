import { TestBed } from '@angular/core/testing';
import { ARMS } from './data';
import { GameService } from './game.service';
import { itemKey, TOTAL_ITEMS, TOTAL_MONSTERS } from './lore';
import { Encounter, Hero } from './models';
import { monsterFoe, randomHunter } from './rules';
import { Rng } from './rng';
import { ALL, STORY } from './quests';
import { TREES } from './skills';
import { SPECS } from './specs';
import { ROLES } from './styles';
import { heightAt, roamers, townAt, WATER } from './realm';

const fight = (x: Partial<Encounter>): Encounter => ({
  kind: 'monstruo',
  title: '',
  foes: [],
  allies: [],
  rank: 0,
  seed: 1,
  ...x,
});

describe('GameService', () => {
  let game: GameService;
  beforeEach(() => {
    localStorage.clear();
    game = TestBed.inject(GameService);
    game.create({
      name: 'Prueba',
      cls: 'guerrero',
      look: { body: 'a', hair: 0, hairColor: '#000000', skin: '#ffffff', aura: '#7a5cff' },
    });
  });

  it('writes victories down in the codex, but not defeats', () => {
    const enc = fight({ foes: [monsterFoe('lobo', 1), monsterFoe('lobo', 1, true)] });
    game.finishFight(enc, false, 0, 3);
    expect(game.save()!.codex!.kills).toEqual({});
    game.finishFight(enc, true, 0.95, 1);
    const s = game.save()!;
    expect(s.codex!.kills).toEqual({ lobo: 1, 'lobo*': 1 });
    expect(s.counts).toMatchObject({ flawless: 1, potions: 2 });
    expect(s.totals.wins).toBe(1);
    expect(game.news().map((n) => n.title)).toContain('Regicidio');
  });

  it('registers the gear of a beaten rival', () => {
    const hunter = randomHunter(new Rng(5), 20, 'mago');
    const foe = { ...monsterFoe('goblin', 20), monster: undefined, hunter };
    game.finishFight(fight({ kind: 'rival', foes: [foe] }), true, 0.5, 3);
    const s = game.save()!;
    expect(s.codex!.kills).toEqual({});
    expect(s.counts!.duels).toBe(1);
    for (const i of Object.values(hunter.equip))
      expect(s.codex!.items).toContain(itemKey(i, 'mago'));
  });

  it('pays every reward once', () => {
    game.walked(5000, 'calma');
    const walk = game.board().day.list.find((t) => t.metric === 'walk')!;
    expect(walk.done).toBe(true);
    const gold = () => game.save()!.gold;
    const paid = (claim: () => void) => {
      const from = gold();
      claim();
      return gold() - from;
    };
    for (const claim of [
      () => game.claimTask('day', walk.id),
      () => game.claimStory('h-1a'),
      () => game.claimFeat('pasos'),
    ]) {
      expect(paid(claim)).toBeGreaterThan(0);
      expect(paid(claim)).toBe(0);
    }
    // Not finished, from a closed chapter, and the chest before its time.
    expect(paid(() => game.claimStory('h-1f'))).toBe(0);
    expect(paid(() => game.claimStory('h-2a'))).toBe(0);
    const bag = game.save()!.bag.length;
    game.claimTask('day', ALL);
    expect(game.save()!.bag.length).toBe(bag);
  });

  it('unlocks the whole game with the developer code, whatever its case', () => {
    expect(game.redeem('nada')).toBe(false);
    expect(game.redeem('constructor')).toBe(false);
    expect(game.save()!.dev).toBeUndefined();
    expect(game.redeem(' Desarrollador ')).toBe(true);
    const s = game.save()!;
    expect(s.codex!.items.length).toBe(TOTAL_ITEMS);
    expect(Object.keys(s.codex!.kills).length).toBe(TOTAL_MONSTERS);
    expect(Object.values(s.equip).every((i) => i.rank === 5)).toBe(true);
    expect(s.rack!.some((i) => i.id === 'inicio-arma')).toBe(true);
    expect(game.chapter()).toBe(STORY.length);
    expect(game.feats().filter((f) => f.tier < 3)).toEqual([]);
    const nodes = TREES.guerrero.flatMap((b) => b.nodes);
    expect(nodes.every((n) => game.learned()[n.id] === n.max)).toBe(true);
    // Twice does not duplicate anything.
    game.redeem('desarrollador');
    expect(game.save()!.bag.length).toBe(s.bag.length);
    expect(game.restore(JSON.stringify(s))).toBe(true);
  });

  it('wears pieces from the codex only in test mode', () => {
    const piece = { ...game.save()!.equip.pecho!, rank: 3 as const, variant: 5 };
    game.summon(piece);
    expect(game.save()!.equip.pecho!.rank).toBe(0);
    game.redeem('desarrollador');
    const bag = game.save()!.bag.length;
    game.summon(piece);
    game.summon({ ...piece, variant: 2 });
    expect(game.save()!.equip.pecho).toMatchObject({ rank: 3, variant: 2 });
    expect(game.save()!.bag.length).toBe(bag + 1);
  });

  it('leaves nothing of an erased character', () => {
    const hero = game.save()!.hero;
    game.redeem('desarrollador');
    game.erase();
    TestBed.tick();
    expect(game.save()).toBeNull();
    expect(localStorage.getItem('realrpg.save')).toBeNull();
    game.create(hero);
    const s = game.save()!;
    expect([s.level, s.gold, s.bag.length, s.skills, s.dev]).toEqual([
      1,
      100,
      0,
      undefined,
      undefined,
    ]);
    expect(Object.keys(s.equip).sort()).toEqual(['botas', 'pecho']);
    expect(s.codex).toMatchObject({ kills: {} });
    expect(s.codex!.items.length).toBe(3);
  });

  it('restores its own copies with everything in place', () => {
    game.walked(6000, 'calma');
    game.claimFeat('pasos');
    const copy = JSON.stringify(game.save());
    game.erase();
    expect(game.restore(copy)).toBe(true);
    expect(JSON.stringify(game.save())).toBe(copy);
    expect(game.restore('{"v":1}')).toBe(false);
  });
});

describe('Todas las armas', () => {
  const hero: Hero = {
    name: 'Prueba',
    cls: 'guerrero',
    look: { body: 'a', hair: 0, hairColor: '#000000', skin: '#ffffff', aura: '#7a5cff' },
  };
  const fresh = () => {
    localStorage.clear();
    TestBed.resetTestingModule();
    return TestBed.inject(GameService);
  };
  it.runIf(ARMS)('one starts with a single weapon, and chooses another every five levels', () => {
    const game = fresh();
    game.create(hero);
    expect(Object.keys(game.arms())).toEqual(['guerrero']);
    expect(game.rouse('mago')).toBe(false);
    expect(game.wield('mago')).toBe(false);
    game.save.update((s) => ({ ...s!, level: 5 }));
    // What sleeps cannot be learnt.
    const node = (c: 'mago' | 'guerrero') => TREES[c][0].nodes.find((n) => !n.tier)!.id;
    expect(game.learn(node('mago'))).toBe(false);
    expect(game.learn(node('guerrero'))).toBe(true);
    expect(game.rouse('guerrero')).toBe(false);
    expect(game.rouse('mago')).toBe(true);
    expect(game.rouse('arquero')).toBe(false);
    expect(game.learn(node('mago'))).toBe(true);
    expect(game.wield('mago')).toBe(true);
    expect(game.save()!.hero.cls).toBe('mago');
    expect(game.save()!.equip.arma!.cls).toBe('mago');
    expect(Object.keys(game.arms())).toHaveLength(2);
    game.save.update((s) => ({ ...s!, level: 99 }));
    for (const c of ROLES) game.rouse(c);
    expect(Object.keys(game.arms()).sort()).toEqual([...ROLES].sort());
  });
  it('tells the first two scenes in a row, and wakes one up away from the city', () => {
    const game = fresh();
    game.create(hero);
    expect(game.scene()).toBe('prologo');
    game.told();
    expect(game.scene()).toBe('c0');
    game.told();
    expect(game.scene()).toBeNull();
    // Seen again from the diary, it does not bring any other.
    game.scene.set('prologo');
    game.told();
    expect(game.scene()).toBeNull();
    const { x, z } = game.realm();
    expect(townAt(x, z, 50)).toBe(-1);
    expect(townAt(x, z, 110)).toBe(0);
    expect(heightAt(x, z)).toBeGreaterThan(WATER + 1);
    for (let h = 0; h < 24 * 7; h++) expect(roamers({ x, z }, 26, h * 36e5)).toEqual([]);
  });
  it('an old character keeps its points, speciality and skills', () => {
    const game = fresh();
    game.create(hero);
    const { arsenal: _, roles: __, ...old } = game.save()!;
    game.restore(
      JSON.stringify({
        ...old,
        level: 25,
        bag: [],
        skills: { 'guerrero-0-a': 3 },
        spec: SPECS.find((s) => s.cls === 'guerrero')!.id,
        loadout: ['base-1', 'base-0'],
      }),
    );
    const s = game.save()!;
    expect(s.skills).toEqual({ 'guerrero-0-a': 3 });
    expect(game.spec()?.cls).toBe('guerrero');
    expect(s.loadouts?.guerrero).toEqual(['base-1', 'base-0']);
    // With the weapons put away, one of each waits in the rack.
    expect(Object.keys(game.arms())).toHaveLength(ARMS ? 6 : 0);
    const kept = [s.equip.arma, ...s.bag, ...(s.rack ?? [])].filter((i) => i?.slot === 'arma');
    expect(new Set(kept.map((i) => i!.cls)).size).toBe(6);
    // The gift comes only once.
    game.restore(JSON.stringify({ ...s, bag: [], rack: [] }));
    expect(Object.keys(game.arms())).toHaveLength(ARMS ? 1 : 0);
  });
});
