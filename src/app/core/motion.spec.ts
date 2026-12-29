import { Body, DASHES, RUN, SPRINT, Wish } from './motion';
import { EDGE, heightAt, propsNear, TOWNS, WATER } from './realm';

const still: Wish = { x: 0, z: 0, sprint: false, mount: 0 };
/** Open ground, away from towns, trees and water. */
const open = (() => {
  for (let i = 0; i < 4000; i++) {
    const at = { x: ((i * 37) % 400) - 200, z: ((i * 91) % 400) - 200 };
    const flat = [...Array(16)].every(
      (_, k) => heightAt(at.x + Math.sin(k) * 9, at.z + Math.cos(k) * 9) > WATER + 0.6,
    );
    if (
      flat &&
      !propsNear(at, 4).some((p) => p.r) &&
      TOWNS.every((t) => Math.hypot(t.x - at.x, t.z - at.z) > t.r + 16)
    )
      return at;
  }
  throw new Error('no open ground');
})();
const run = (b: Body, secs: number, w: Partial<Wish> = {}) => {
  let top = 0;
  for (let t = 0; t < secs; t += 1 / 60) {
    b.step(1 / 60, { ...still, ...w });
    top = Math.max(top, b.high);
  }
  return top;
};

describe('Movimiento', () => {
  it('con medio mando anda, con todo corre y al esprintar va más deprisa', () => {
    const speeds = [{ x: 0.4 }, { x: 1 }, { x: 1, sprint: true }].map((w) => {
      const b = new Body(open);
      run(b, 0.8, w);
      return b.speed;
    });
    expect(speeds[0]).toBeLessThan(3);
    expect(speeds[1]).toBeCloseTo(RUN, 1);
    expect(speeds[2]).toBeCloseTo(SPRINT, 1);
  });

  it('esprintar cansa, y descansando se recupera', () => {
    const b = new Body(open);
    b.stamina = 5;
    run(b, 0.6, { x: 1, sprint: true });
    expect(b.spent).toBe(true);
    expect(b.sprinting).toBe(false);
    expect(b.dive(0)).toBe(false);
    run(b, 5);
    expect(b.stamina).toBe(100);
    expect(b.spent).toBe(false);
  });

  it('el paso atrás es corto, y sin rivales correr no cansa', () => {
    const b = new Body(open);
    expect(b.dive(Math.PI, 'atras')).toBe(true);
    run(b, 0.8);
    const far = open.z - b.at.z;
    expect(far).toBeGreaterThan(0.8);
    expect(far).toBeLessThan(2.6);
    const c = new Body(open);
    run(c, 1, { x: 1, sprint: true, calm: true });
    expect(c.stamina).toBe(100);
  });

  it('salta algo más de un metro y vuelve al suelo', () => {
    const b = new Body(open);
    expect(b.jump()).toBe(true);
    const top = run(b, 1.2);
    expect(top).toBeGreaterThan(1.1);
    expect(top).toBeLessThan(1.7);
    expect(b.aloft).toBe(false);
    expect(b.feats).toEqual(['salta', 'aterriza']);
  });

  it('las alas frenan la caída desde lo alto', () => {
    const [falls, glides] = [new Body(open), new Body(open)];
    for (const b of [falls, glides]) b.place(open, 14);
    glides.jump();
    run(falls, 1.6);
    run(glides, 1.6);
    expect(falls.aloft).toBe(false);
    expect(falls.feats).toContain('golpe');
    expect(glides.gliding).toBe(true);
    expect(glides.high).toBeGreaterThan(9);
  });

  it('rueda una distancia corta y no puede repetir a la vez', () => {
    const b = new Body(open);
    expect(b.dive(0)).toBe(true);
    expect(b.dive(0)).toBe(false);
    run(b, DASHES.rueda[1] + 0.4);
    const far = Math.hypot(b.at.x - open.x, b.at.z - open.z);
    expect(far).toBeGreaterThan(1.5);
    expect(far).toBeLessThan(5);
  });

  it('entra en el golpe justo lo que se le pide, y a su tiempo', () => {
    const b = new Body(open);
    b.lunge(0, 2, 0.1, 0.15);
    run(b, 0.08);
    expect(b.at.z).toBeCloseTo(open.z, 2);
    run(b, 0.4);
    expect(b.at.z - open.z).toBeCloseTo(2, 1);
    expect(b.speed).toBeLessThan(0.1);
  });

  it('un golpe corta la rueda, y soltar el mando en carrera pide frenar', () => {
    const b = new Body(open);
    b.dive(0);
    b.lunge(0, 0.5, 0, 0.1);
    expect(b.roll).toBe(0);
    run(b, 0.6, { x: 1 });
    b.feats.length = 0;
    run(b, 0.2);
    expect(b.feats).toEqual(['para']);
  });

  it('en cualquier instante de un golpe, el dash va hacia donde se pide', () => {
    for (const dash of ['rueda', 'sombra'] as const)
      for (let n = 0; n < 30; n++) {
        const b = new Body(open);
        b.lunge(0, 0.8, 0.1, 0.15);
        for (let i = 0; i < n; i++) b.step(1 / 60, still);
        const from = { ...b.at };
        expect(b.dive(Math.PI / 2, dash)).toBe(true);
        run(b, 0.15);
        expect(b.at.x - from.x, `${dash} ${n}`).toBeGreaterThan(0.8);
        expect(Math.abs(b.at.z - from.z), `${dash} ${n}`).toBeLessThan(0.05);
      }
  });

  it('nunca acaba dentro del agua ni fuera del mundo', () => {
    let lake = { x: 0, z: 0 };
    for (let x = -250; x < 250; x += 5)
      for (let z = -250; z < 250; z += 5)
        if (heightAt(x, z) < heightAt(lake.x, lake.z)) lake = { x, z };
    expect(heightAt(lake.x, lake.z)).toBeLessThan(WATER - 0.5);
    const b = new Body(open);
    b.place(lake, 8);
    for (let i = 0; i < 60 * 40 && b.aloft; i++) b.step(1 / 60, still);
    expect(b.aloft).toBe(false);
    expect(heightAt(b.at.x, b.at.z)).toBeGreaterThan(WATER - 0.6);

    b.place({ x: EDGE - 2, z: 0 }, 30);
    b.jump();
    run(b, 3, { x: 1 });
    expect(Math.hypot(b.at.x, b.at.z)).toBeLessThanOrEqual(EDGE + 0.01);
  });
});
