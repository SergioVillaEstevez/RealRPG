import { TestBed } from '@angular/core/testing';
import { GameService } from './game.service';
import { itemKey, TOTAL_ITEMS, TOTAL_MONSTERS } from './lore';
import { Encounter } from './models';
import { monsterFoe, randomHunter } from './rules';
import { Rng } from './rng';
import { ALL, STORY } from './quests';
import { TREES } from './skills';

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
    expect(s.bag.some((i) => i.id === 'inicio-arma')).toBe(true);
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
    expect(Object.keys(s.equip).sort()).toEqual(['arma', 'botas', 'pecho']);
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
