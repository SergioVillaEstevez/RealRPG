import { FACES, HAIRS, SUITS } from '../art/vroid';
import { ARMS } from './data';
import { piecesFor } from './figure';
import { Save } from './models';
import { modernize } from './quests';
import { Rng } from './rng';
import { neighbour, randomHunter, starterGear } from './rules';

describe('figure', () => {
  it('gives every hunter pieces that exist', () => {
    for (let seed = 0; seed < 300; seed++) {
      const { look } = randomHunter(new Rng(seed), 10).hero;
      const { face, suit, hair } = piecesFor(look);
      expect(FACES[look.body][face]).toBeDefined();
      expect(SUITS[look.body][suit]).toBeDefined();
      expect(HAIRS[hair]).toBeDefined();
    }
  });
  it('dresses a character that was drawn, and keeps all the rest', () => {
    const { hero } = randomHunter(new Rng(7), 10, 'mago');
    const old = {
      ...{ v: 1, hero, level: 12, xp: 5, points: 0, gold: 70, essence: 1, potions: 2, hp: 1 },
      ...{ stats: {}, equip: starterGear('mago'), bag: [], used: {}, fedUntil: 0 },
      totals: { walk: 1, wins: 2, raids: 0, chests: 0 },
    } as unknown as Save;
    expect(old.hero.look.kit).toBeUndefined();
    const s = modernize(old);
    expect(s.hero.look).toEqual({ ...hero.look, kit: piecesFor(hero.look) });
    expect([s.level, s.gold, s.hero.name]).toEqual([12, 70, hero.name]);
    // The one who already has them does not change.
    const kit = { face: 1, suit: 0, hair: 3 };
    const mine = { ...old, hero: { ...hero, look: { ...hero.look, kit } } };
    expect(modernize(mine).hero.look.kit).toEqual(kit);
  });
  it('lets the neighbours go in plain clothes, and dresses those who guard the town', () => {
    expect(neighbour('Abuelo Tomé', 12).equip).toEqual({});
    const { equip } = neighbour('Capitana Ruth', 12);
    expect(Object.values(equip).filter((i) => i).length).toBeGreaterThan(0);
    expect(!!equip.arma).toBe(ARMS);
  });
});
