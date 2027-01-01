import { Vector3 } from 'three';
import type { Form } from '../core/forms';
import type { WarriorId } from '../core/models';
import { crows, flakes } from './arcana';
import { aura, splash, swirl } from './aura';
import { blast, debris, fangs } from './spells';
import type { Stage } from './stage';
import { claws, elemental, ember, flames, geyser, lightning } from './strike';

/** What comes out of the spirits: in the air with each blow, on the foe, and with their powers. */
const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
const rand = (n: number) => (Math.random() - 0.5) * 2 * n;
/** How each one cuts the air: how tilted, and how big. */
const AIR: Record<WarriorId, { roll: number[]; size: number }> = {
  rhaz: { roll: [0.5, -0.4, 1.4, 0.2], size: 1.25 },
  nivara: { roll: [0.1, -0.15, 0.3, -0.3], size: 1.45 },
  zharek: { roll: [0.9, -0.9, 0.5, -0.5], size: 1 },
  vespera: { roll: [0.7, -0.7, 0.2, -1.1], size: 1.2 },
  solarion: { roll: [0, 0.35, -0.35, 1.2], size: 1.15 },
  korvus: { roll: [0.25, -0.3, 1.35, 0.05], size: 1.75 },
};
/** The trace of a blow in the air. `at` is the middle of the body. */
export function trace(s: Stage, f: Form, at: Vector3, face: number, n: number, great: boolean) {
  const { roll, size } = AIR[f.id];
  s.sweep(at, face, f.color, size * (great ? 1.3 : 1), roll[n % 4], !!(n % 2));
}
/** What is left on whoever takes it. */
export function brand(s: Stage, f: Form, at: Vector3, base: Vector3, great: boolean, size: number) {
  if (great) {
    elemental(s, f.element, at, base, 0.85 * size);
    s.shockwave(base, f.color, 0.9 * size);
    s.shake = Math.max(s.shake, 0.5);
  } else {
    s.impact(at, f.color, 0.75, 0.22);
    if (Math.random() < 0.34) ember(s, f.element, at, base, 0.8 * size);
  }
  if (f.id === 'zharek' || f.id === 'vespera') claws(s, at, f.color, great ? 1.2 : 0.7, rand(1));
}

/** Where everything happens: who does it, and to whom. */
export interface Scene {
  me: Vector3;
  foot: Vector3;
  foe: Vector3;
  base: Vector3;
  later(ms: number, fn: () => void): void;
}
/** The one that lasts over its body while a power that protects it is on. */
export function mantle(s: Stage, f: Form, o: Scene) {
  aura(s, o.foot, f.color, 1.05, 0.6);
  swirl(s, o.me, f.color, 1.5, { n: 3, life: 0.8 });
  s.shockwave(o.foot, f.color, 1.6);
  if (f.id === 'rhaz') {
    debris(s, o.me, '#4a3340', 14, 1, 0.09);
    flames(s, o.foot, f.color, 0.6, 0.7, 3);
  }
  if (f.id === 'nivara') {
    fangs(s, o.foot, f.color, 7, 0.7, 1.6, true);
    flakes(s, o.me, '#dff4ff', 26, 2, 1.6);
  }
  if (f.id === 'zharek')
    for (let i = 0; i < 5; i++)
      o.later(i * 80, () => {
        const a = (i / 5) * 6.28;
        lightning(s, o.foot.clone().add(V(Math.sin(a) * 2, 5, Math.cos(a) * 2)), o.me, f.color, 0.6, 0.26); // prettier-ignore
      });
  if (f.id === 'solarion')
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * 6.28;
      o.later(
        i * 45,
        () =>
        geyser(s, o.foot.clone().add(V(Math.sin(a) * 1.5, 0, Math.cos(a) * 1.5)), f.color, 0.14, 2.6, 0.6), // prettier-ignore
      );
    }
}
/** A power that goes for somebody: its cuts, and what the element does when they land. */
export function lash(s: Stage, f: Form, o: Scene, face: number, hits: number) {
  const { color } = f;
  const { foe, base, me, later } = o;
  for (let i = 0; i < hits; i++)
    later(300 + i * 90, () => {
      trace(s, f, me.clone().lerp(foe, 0.3), face, i, true);
      s.gash(foe, color, 3.4, [-0.7, 0.75, 0.1][i % 3], 0.32);
      brand(s, f, foe, base, i === hits - 1, 0.8);
    });
  switch (f.id) {
    case 'rhaz':
      return later(340, () => {
        geyser(s, base, color, 0.55, 3, 0.6);
        flames(s, base, color, 0.85, 1, 2);
        debris(s, base.clone().add(V(0, 0.4, 0)), '#3b2433', 12, 1.3, 0.11);
      });
    case 'nivara':
      return later(360, () => fangs(s, base, color, 6, 0.7, 1.1, true));
    case 'zharek':
      return later(430, () => lightning(s, me, foe, color, 0.8, 0.25));
    case 'vespera':
      return later(420, () => {
        for (let i = 0; i < 4; i++)
          s.puff(foe.clone().add(V(rand(0.7), rand(0.4), rand(0.7))), color, 0.5, 0.9, 0, V(rand(0.7), 0.5, rand(0.7))); // prettier-ignore
      });
    case 'solarion':
      for (let i = 0; i < 3; i++)
        later(260 + i * 70, () => s.loop(me.clone().lerp(foe, 0.4 + i * 0.4), me, color, 1 + i * 0.5, 0.45)); // prettier-ignore
      return;
    case 'korvus':
      return later(300, () => crows(s, foe, foe.clone().lerp(me, -1.4).add(V(0, 2, 0)), color, 12, 0.9)); // prettier-ignore
  }
}
/** What makes the great power of each one different from any other spell. */
export function wonder(s: Stage, f: Form, o: Scene) {
  const { color } = f;
  const { foe, base, me, later } = o;
  const front = Math.atan2(foe.x - me.x, foe.z - me.z);
  const ring = (i: number, n: number, r: number) => {
    // On the far side: whoever gives it, and whoever looks, keep seeing the fight.
    const a = front + (n > 1 ? (i / (n - 1) - 0.5) * 3.6 : 0);
    return base.clone().add(V(Math.sin(a) * r, 0, Math.cos(a) * r));
  };
  switch (f.id) {
    case 'rhaz':
      // Three mouths open, one after the other, and then all of them together.
      for (let i = 0; i < 3; i++)
        later(460 + i * 170, () => {
          const at = ring(i, 3, 2.1);
          geyser(s, at, color, 0.6, 4.4, 0.75);
          flames(s, at, color, 0.9, 0.8, 2);
          debris(s, at.clone().add(V(0, 0.4, 0)), '#3b2433', 10, 1.4, 0.1);
          s.dust(at, '#5a4048', 1, 4);
          s.shake = Math.max(s.shake, 1);
        });
      later(1050, () => {
        blast(s, foe, color, 1.1);
        geyser(s, base, '#ffb04a', 0.9, 7, 0.8);
      });
      break;
    case 'nivara':
      // The forest grows from the middle outwards.
      for (let i = 0; i < 3; i++)
        later(380 + i * 150, () => {
          for (let n = 0; n < 2 + i * 2; n++)
            fangs(s, ring(n, 2 + i * 2, 1.1 + i * 1.25), color, 4, 1.05 - i * 0.12, 1.7, true);
          splash(s, base, color, 4 + i * 2.4, 2);
          s.shake = Math.max(s.shake, 0.5);
        });
      flakes(s, foe, '#e8f8ff', 60, 5, 2.4);
      later(300, () => s.loop(foe.clone().add(V(0, 2.4, 0)), s.camera.position, '#dff6ff', 2.6, 1));
      break;
    case 'zharek':
      for (let i = 0; i < 9; i++)
        later(330 + i * 95, () => {
          const at = i % 3 ? ring(i, 9, 1.3 + (i % 3)) : base;
          lightning(s, at.clone().add(V(rand(2.5), 9, rand(2))), at, color, 1.2, 0.3);
          s.shockwave(at, color, 0.8);
          s.shake = Math.max(s.shake, 0.55);
        });
      break;
    case 'vespera':
      for (let i = 0; i < 7; i++)
        later(420 + i * 90, () => {
          const at = i ? ring(i, 6, 1.9) : base;
          geyser(s, at, color, 0.5, 2.6, 0.7);
          s.puff(at.clone().add(V(0, 0.9, 0)), color, 0.7, 1.1, 0, V(rand(0.7), 0.8, rand(0.7)));
        });
      later(420, () => {
        blast(s, foe, color, 1.1);
        splash(s, base, color, 5, 2.2);
      });
      break;
    case 'solarion': {
      // A sun over the foe, and its light down to the ground.
      const sun = foe.clone().add(V(0, 3.4, 0));
      for (let i = 0; i < 3; i++)
        later(i * 160, () => s.loop(sun, s.camera.position, i % 2 ? '#ffffff' : color, 3.2 - i * 0.7, 0.9, true)); // prettier-ignore
      s.gather(sun, color, 40, 2.4);
      later(480, () => {
        s.flash(sun, color, 4);
        blast(s, sun, color, 1.2);
        geyser(s, base, color, 1, 7, 0.9);
        for (let i = 0; i < 6; i++) later(i * 60, () => geyser(s, ring(i, 6, 2.6), color, 0.22, 4, 0.6)); // prettier-ignore
        s.shake = Math.max(s.shake, 0.9);
      });
      break;
    }
    case 'korvus':
      crows(s, me, foe, color, 38, 1.7, 1.25);
      for (let i = 0; i < 3; i++)
        later(280 + i * 210, () => {
          crows(s, ring(i, 3, 5).add(V(0, 3, 0)), foe, color, 16, 1.1);
          s.gash(foe, color, 7, [-0.7, 0.8, 0.05][i], 0.5);
          s.puff(ring(i, 3, 1.4).add(V(0, 1, 0)), '#1a1230', 1.4, 0.9, 1);
        });
      later(950, () => s.loop(foe, s.camera.position, color, 3, 0.7, true));
  }
}

/** The change: the element closes over the one who calls it, and somebody else comes out. */
export function omen(s: Stage, f: Form, o: Scene) {
  s.gather(o.me, f.color, 34, 1.9);
  aura(s, o.foot, f.color, 1.1, 0.5);
  swirl(s, o.me, f.color, 1.1, { n: 3, life: 0.55 });
  s.punch(o.me, f.color, { dark: 0.75, lines: 0.3 });
  if (f.element === 'sombra') crows(s, o.me.clone().add(V(0, 4, 0)), o.me, f.color, 22, 0.9);
  if (f.element === 'rayo')
    for (let i = 0; i < 3; i++)
      o.later(i * 110, () => lightning(s, o.foot.clone().add(V(rand(3), 9, rand(3))), o.foot, f.color, 1, 0.26)); // prettier-ignore
}
export function birth(s: Stage, f: Form, o: Scene) {
  s.flash(o.me, f.color, 7);
  s.pillar(o.foot, f.color, 1.9);
  s.burst(o.me, f.color, 46, 2.2);
  s.strew(o.me, f.color, 26, 1.9, 1.5, 1.4);
  s.punch(o.me, f.color, { smear: 0.6, lines: 0.8, dark: 0.35 });
  s.shake = Math.max(s.shake, 0.9);
  for (let i = 0; i < 3; i++)
    o.later(i * 120, () => s.shockwave(o.foot, i % 2 ? '#ffffff' : f.color, 1.7 + i * 1.1));
  const n = f.stars;
  for (let i = 0; i < n; i++)
    o.later(60 + i * 40, () => {
      const a = (i / n) * 6.28;
      const at = o.foot.clone().add(V(Math.sin(a) * 2.4, 0, Math.cos(a) * 2.4));
      if (f.element === 'hielo') fangs(s, at, f.color, 4, 0.7, 0.9, true);
      else if (f.element === 'fuego') flames(s, at, f.color, 0.75, 0.6, 1);
      else if (f.element === 'rayo')
        lightning(s, at.clone().add(V(0, 7, 0)), at, f.color, 0.8, 0.3); // prettier-ignore
      else if (f.element === 'veneno')
        s.puff(at.add(V(0, 0.5, 0)), f.color, 0.6, 1.1, 0, V(0, 0.8, 0)); // prettier-ignore
      else geyser(s, at, f.color, 0.22, 3.4, 0.6);
    });
  if (f.element === 'sombra') crows(s, o.me, o.me.clone().add(V(0, 2.5, 0)), f.color, 30, 1.3);
}
