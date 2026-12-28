import { TestBed } from '@angular/core/testing';
import { felled, MAT_IDS, RECIPES } from './craft';
import { GameService } from './game.service';
import { Item } from './models';
import { propsNear, sources, stuffOf } from './realm';
import { kitOf } from './skills';

describe('Recolectar y fabricar', () => {
  let game: GameService;
  beforeEach(() => {
    localStorage.clear();
    game = TestBed.inject(GameService);
    game.create({
      name: 'Prueba',
      cls: 'guerrero',
      look: { body: 'a', hair: 0, hairColor: '#000000', skin: '#ffffff', aura: '#7a5cff' },
    });
    game['patch'](() => ({ mats: Object.fromEntries(MAT_IDS.map((m) => [m, 20])), hp: 0.3 }));
  });

  it('da madera de los árboles y piedra de las rocas', () => {
    const near = propsNear({ x: 0, z: 0 }, 200);
    for (const stuff of ['madera', 'piedra'] as const) {
      const all = near.filter((p) => stuffOf(p) === stuff);
      expect(all.length).toBeGreaterThan(20);
      for (const [i, p] of all.entries()) expect(felled(p, i)[stuff]).toBeGreaterThan(0);
    }
  });

  it('hay diamantes y hojas de escudo por el mundo', () => {
    const all = sources({ x: 0, z: 0 }, 400, Date.now());
    for (const kind of ['diamante', 'escudo'])
      expect(all.filter((s) => s.kind === kind).length).toBeGreaterThan(5);
  });

  it('la poción protectora da un escudo ante cada enemigo mientras dura', () => {
    const before = kitOf(game.save()!).bonus.barrier;
    expect(game.craft('guarda')).toBe(true);
    expect(kitOf(game.save()!).bonus.barrier).toBeCloseTo(before + 0.2);
    expect(game.save()!.mats!.escudo).toBe(18);
    game['patch']((s) => ({ brews: { ...s.brews, ward: Date.now() - 1 } }));
    expect(kitOf(game.save()!).bonus.barrier).toBeCloseTo(before);
  });

  it('la hoguera cura del todo y gasta los materiales', () => {
    expect(game.craft('hoguera')).toBe(true);
    expect(game.save()!.hp).toBe(1);
    expect(game.save()!.mats!.madera).toBe(16);
  });

  it('con diamantes se forja equipo de rango A o mejor', () => {
    for (const [id, slot] of [
      ['filo', 'arma'],
      ['coraza', 'pecho'],
    ]) {
      const item = game.craft(id) as Item;
      expect(item.slot).toBe(slot);
      expect(item.rank).toBeGreaterThanOrEqual(4);
    }
  });

  it('sin materiales no se fabrica nada', () => {
    game['patch'](() => ({ mats: {} }));
    for (const r of RECIPES) expect(game.craft(r.id)).toBe(false);
  });
});
