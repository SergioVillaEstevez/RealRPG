import { madeAt } from './craft';
import { WORN } from './data';
import { shed } from './game.service';
import { PAGES } from './lore';
import { Item, Save } from './models';

describe('a game without weapons', () => {
  const blade = (id: string): Item => ({
    ...{ id, slot: 'arma', cls: 'arquero', rank: 5, level: 9, plus: 7, name: 'Arco', variant: 1 },
  });
  it('puts those of an old save in the rack, and loses none', () => {
    const s = {
      hero: { cls: 'guerrero' },
      equip: { arma: blade('a'), casco: { ...blade('c'), slot: 'casco' } },
      bag: [blade('b'), { ...blade('d'), slot: 'botas' }],
      home: { stands: [blade('e'), null], store: [blade('f')] },
    } as unknown as Save;
    const to = shed(s);
    expect(to.rack!.map((i) => i.id)).toEqual(['a', 'b', 'f', 'e']);
    expect(to.rack![0]).toEqual(blade('a'));
    expect(to.equip.arma).toBeUndefined();
    expect(to.equip.casco!.id).toBe('c');
    expect(to.bag.map((i) => i.id)).toEqual(['d']);
    expect(to.home).toEqual({ stands: [null, null], store: [] });
    // Once done, there is nothing else to do.
    expect(shed(to)).toBe(to);
  });
  it('shows none in the lists', () => {
    expect(WORN.some((s) => s.id === 'arma')).toBe(false);
    expect(PAGES.some((p) => p.kind === 'equipo' && p.slot === 'arma')).toBe(false);
    expect(madeAt('herrero').some((r) => r.icon === 'sword')).toBe(false);
  });
});
