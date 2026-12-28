import { Mount } from '../core/mounts';
import { Shadow } from '../core/models';
import { Spec } from '../core/specs';
import { Actor } from './actor';
import { facet, loft, Paint, spike } from './kit';
import { buildMonster } from './monsters';

/** A creature of the player: made of shadow, or itself when it was tamed. */
export function bound(s: Shadow, spec: Spec): Actor {
  const a = buildMonster(s.monster, s.boss);
  if (spec.pets?.kind === 'sombra') {
    const u = a.rig.skin.u;
    u.uGhost.value = 1;
    u.uHue.value.set(spec.color);
    u.uRimA.value.set(spec.color);
  }
  return a;
}
/** Blanket, seat and girth, on the backs that have room for them. */
function saddle({ rig }: Actor, m: Mount) {
  const dragon = m.monster === 'dragon';
  if (!dragon && m.monster !== 'lobo') return;
  // It keeps its own colour when the beast is recoloured.
  const own = (color: string): Paint => ({ color, metal: 0.3 });
  const [cloth, gold, hide] = [own('#8f2f4c'), own('#ffce5a'), own('#5c3626')];
  const [w, h, l, back] = dragon ? [0.4, 0.45, 0.2, 0.02] : [0.196, 0.245, 0.13, 0.05];
  const lie = { r: [Math.PI / 2, 0, 0] as [number, number, number] };
  const band = (z: number, half: number, k: number) =>
    loft(
      [
        [z - half, w * k * 0.97, h * k * 0.97],
        [z + half, w * k, h * k],
      ],
      14,
      1,
    );
  rig.add('torso', band(back, l, 1), cloth, lie);
  for (const s of [-1, 1]) rig.add('torso', band(back + s * l, 0.016, 1.03), gold, lie);
  rig.add('torso', band(back, 0.035, 1.05), hide, lie);
  // Seat between two raised ends.
  const top = h * 1.02;
  rig.add(
    'torso',
    facet(
      loft(
        [
          [-l * 0.8, 0.09, 0.03],
          [0, 0.11, 0.035],
          [l * 0.8, 0.09, 0.03],
        ],
        8,
        1,
      ),
    ),
    hide,
    {
      ...lie,
      p: [0, top, back],
    },
  );
  rig.add('torso', spike(0.12, 0.035), gold, { p: [0, top, back + l * 0.8], r: [0.25, 0, 0] });
  rig.add(
    'torso',
    facet(
      loft(
        [
          [-0.02, 0.1, 0.02],
          [0.09, 0.06, 0.016],
        ],
        8,
        1,
      ),
    ),
    hide,
    {
      p: [0, top, back - l * 0.85],
      r: [-0.3, 0, 0],
    },
  );
  rig.bake();
}
/** The size of the body is that of the common monster of its kind, times `scale`. */
export function buildMount(m: Mount): Actor {
  const a = buildMonster(m.monster, m.boss, true);
  saddle(a, m);
  if (m.hue) {
    a.rig.skin.u.uTinge.value = 0.86;
    a.rig.skin.u.uHue.value.set(m.hue);
  }
  a.root.scale.setScalar(m.scale);
  return a;
}
