import { TestBed } from '@angular/core/testing';
import { aim, blocksOf, MOST, Piece, PIECE_IDS, PIECES, pointed, raiseAll } from './build';
import { MAT_IDS } from './craft';
import { GameService } from './game.service';
import { At, BUILT, LAND, plaza, TOWNS } from './realm';

describe('Construir', () => {
  let game: GameService;
  let home: At;
  const have = (n: number) =>
    game['patch'](() => ({ mats: Object.fromEntries(MAT_IDS.map((m) => [m, n])) }));
  const all = () => game.save()!.built ?? [];
  beforeEach(() => {
    localStorage.clear();
    game = TestBed.inject(GameService);
    game.create({
      name: 'Prueba',
      cls: 'guerrero',
      look: { body: 'a', hair: 0, hairColor: '#000000', skin: '#ffffff', aura: '#7a5cff' },
    });
    have(400);
    // Somewhere flat and clear, out of the first town.
    const t = TOWNS[0];
    for (let d = 40; !home && d < 200; d += 4)
      for (let a = 0; !home && a < 6.28; a += 0.2) {
        const p = { x: t.x + Math.sin(a) * d, z: t.z + Math.cos(a) * d };
        const floor = aim('suelo', p, 0, 0, []);
        if (floor.no) continue;
        const next = aim('suelo', { x: p.x, z: p.z + 3 }, 0, 0, [floor]);
        if (!next.no) home = p;
      }
  });
  afterEach(() => raiseAll([]));

  it('coloca una pieza, la cobra y la guarda', () => {
    const s = aim('suelo', home, 0, 0, []);
    expect(s.no).toBeUndefined();
    expect(game.build(s)).toBe(true);
    expect(game.save()!.mats!.madera).toBe(400 - PIECES.suelo.needs.madera!);
    expect(JSON.parse(JSON.stringify(all()))).toEqual(all());
    const next = aim('suelo', home, 0, 0, all());
    expect(next.no).toBeUndefined();
    expect(Math.hypot(next.x - s.x, next.z - s.z)).toBeCloseTo(3, 1);
  });

  it('las piezas se enganchan en una cuadrícula', () => {
    const a = aim('suelo', home, 0.4, 0, []);
    const b = aim(
      'suelo',
      { x: home.x + Math.sin(0.4) * 3, z: home.z + Math.cos(0.4) * 3 },
      0.4,
      0,
      [a],
    );
    expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeCloseTo(3, 1);
    expect(b.y).toBe(a.y);
    for (let turn = 0; turn < 4; turn++) {
      const w = aim('muro', home, 0.4, turn, [a]);
      expect(Math.hypot(a.x - w.x, a.z - w.z)).toBeCloseTo(1.5, 1);
      // And the floor that follows a wall falls on the same grid.
      const c = aim('suelo', home, 0.4, 0, [w]);
      const off = Math.hypot(a.x - c.x, a.z - c.z) / 3;
      expect(Math.abs(off ** 2 - Math.round(off ** 2))).toBeLessThan(0.05);
    }
  });

  it('no deja construir en la ciudad ni sin materiales', () => {
    expect(aim('hoguera', plaza(TOWNS[0]), 0, 0, []).no).toContain('ciudad');
    have(0);
    expect(game.build(aim('hoguera', home, 0, 0, []))).toBe(false);
    expect(all().length).toBe(0);
  });

  it('un tejado pide una pared', () => {
    const a = aim('suelo', home, 0, 0, []);
    expect(aim('techo', home, 0, 0, [a]).no).toContain('pared');
    const w = aim('muro', home, 0, 0, [a]);
    expect(aim('techo', home, 0, 0, [a, w]).no).toBeUndefined();
  });

  it('las paredes paran, las puertas no, y el suelo se pisa', () => {
    const a = aim('suelo', home, 0, 0, []);
    const cross = (k: 'muro' | 'puerta') => {
      const w = aim(k, home, 0, 0, [a]);
      raiseAll([a, w]);
      let p: At = { x: w.x, z: w.z + 1.2 };
      for (let i = 0; i < 40; i++) p = LAND.move(p, 0, -0.1, 0.35);
      return p.z - w.z;
    };
    expect(cross('muro')).toBeGreaterThan(0);
    expect(cross('puerta')).toBeLessThan(-1);
    expect(LAND.height(a.x, a.z)).toBeCloseTo(a.y, 5);
    raiseAll([]);
    expect(BUILT.blocks.length).toBe(0);
  });

  it('al desmontar se recupera todo', () => {
    game.build(aim('taller', home, 0, 0, []));
    expect(pointed(home, 0, all())).toBe(0);
    game.raze(0);
    expect(all().length).toBe(0);
    for (const m of MAT_IDS) expect(game.save()!.mats![m]).toBe(400);
  });

  it('el huerto da una vez y vuelve a crecer', () => {
    game.build(aim('huerto', home, 0, 0, []));
    expect(game.harvest(0)).toBeTruthy();
    expect(game.harvest(0)).toBeUndefined();
  });

  it('hay un máximo de piezas y todas tienen precio', () => {
    const many = Array.from({ length: MOST }, (_, i): Piece => ({
      k: 'valla',
      x: 900 + i,
      z: 0,
      a: 0,
      y: 0,
    }));
    expect(aim('valla', home, 0, 0, many).no).toContain(String(MOST));
    for (const k of PIECE_IDS) expect(Object.keys(PIECES[k].needs).length).toBeGreaterThan(0);
    expect(blocksOf(many).length).toBeGreaterThan(0);
  });
});
