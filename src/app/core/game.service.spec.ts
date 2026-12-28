import { TestBed } from '@angular/core/testing';
import { GameService } from './game.service';
import { itemKey } from './lore';
import { Encounter } from './models';
import { monsterFoe, randomHunter } from './rules';
import { Rng } from './rng';
import { ALL } from './quests';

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
