import { Mount } from '../core/mounts';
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
/** The size of the body is that of the common monster of its kind, times `scale`. */
export function buildMount(m: Mount): Actor {
  const a = buildMonster(m.monster, m.boss);
  if (m.hue) {
    a.rig.skin.u.uTinge.value = 0.86;
    a.rig.skin.u.uHue.value.set(m.hue);
  }
  a.root.scale.setScalar(m.scale);
  a.pace = 1 + (m.speed - 1) * 0.35;
  return a;
}
