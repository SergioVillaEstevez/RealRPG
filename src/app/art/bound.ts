import { Shadow } from '../core/models';
import { Spec } from '../core/specs';
import { Actor } from './actor';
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
