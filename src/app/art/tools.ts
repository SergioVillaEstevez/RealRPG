import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  ConeGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  OctahedronGeometry,
  Vector3,
} from 'three';
import { Hold } from '../core/styles';
import { Actor } from './actor';
import { Stage } from './stage';
import { facet, loft, Paint, Rig, Skin } from './kit';

export type Tool = 'hacha' | 'pico';

/** What a hunter holds to work. The grip is at the origin and the head up, like a weapon. */
export function buildTool(kind: Tool): Rig {
  const rig = new Rig(new Skin('#ffd257'));
  rig.bone('all', null, [0, 0, 0]);
  const wood: Paint = { color: '#8a5530' };
  const steel: Paint = { color: '#c3cce0', metal: 1 };
  const dark: Paint = { color: '#565d78', metal: 0.8 };
  rig.add(
    'all',
    loft(
      [
        [-0.26, 0.02, 0.024],
        [-0.22, 0.015, 0.018],
        [0.3, 0.014, 0.017],
        [0.62, 0.017, 0.02],
      ],
      10,
      2,
    ),
    wood,
  );
  rig.add('all', facet(new BoxGeometry(0.05, 0.05, 0.05)), { color: '#3a2a3c' }, { p: [0, 0, 0] });
  if (kind === 'hacha') {
    rig.add('all', facet(new BoxGeometry(0.05, 0.13, 0.1)), dark, { p: [0, 0.54, 0] });
    // The bit opens towards the edge.
    rig.add(
      'all',
      facet(
        loft(
          [
            [0, 0.022, 0.06],
            [0.13, 0.016, 0.085],
            [0.2, 0.003, 0.15],
          ],
          4,
          1,
        ),
      ),
      steel,
      { p: [0, 0.54, 0.03], r: [Math.PI / 2, 0, 0] },
    );
    rig.add('all', facet(new ConeGeometry(0.035, 0.1, 4)), dark, {
      p: [0, 0.54, -0.09],
      r: [-Math.PI / 2, 0, 0],
    });
  } else {
    rig.add('all', facet(new BoxGeometry(0.06, 0.08, 0.1)), dark, { p: [0, 0.56, 0] });
    for (const s of [1, -1]) {
      rig.add('all', facet(new BoxGeometry(0.042, 0.05, 0.16)), steel, {
        p: [0, 0.557, s * 0.11],
        r: [s * 0.14, 0, 0],
      });
      rig.add('all', facet(new ConeGeometry(0.034, 0.2, 4)), steel, {
        p: [0, 0.52, s * 0.27],
        r: [s * (Math.PI / 2 + 0.32), 0, 0],
      });
    }
    rig.add(
      'all',
      new OctahedronGeometry(0.03),
      { color: '#7fdcff', glow: 1 },
      { p: [0.03, 0.56, 0] },
    );
  }
  return rig.bake();
}

const EDGE: Partial<Record<Hold, [string, number, number][]>> = {
  guerrero: [['armsR', 0.72, 1.27]],
  tanque: [['armsR', 0.42, 0.84]],
  asesino: [
    ['armsR', 0.24, 0.5],
    ['armsL', 0.24, 0.5],
  ],
  punos: [
    ['handR', -0.12, 0],
    ['handL', -0.12, 0],
  ],
};
/** The light a blade leaves behind. What comes back takes it away. */
export function edgeTrail(
  s: Stage,
  a: Actor,
  of: Hold | [string, number, number][],
  color: string,
): () => void {
  const all = (typeof of === 'string' ? (EDGE[of] ?? []) : of).map(([bone, y0, y1]) =>
    s.trail(a.rig.bones[bone], y0, y1, color, () => a.cutting),
  );
  return () => all.forEach((f) => f());
}
/** Somewhere along the edge of each blade, in the world. */
export function edges(a: Actor, cls: Hold): Vector3[] {
  return (EDGE[cls] ?? []).map(([bone, y0, y1]) =>
    a.rig.bones[bone].localToWorld(new Vector3(0, y0 + (y1 - y0) * Math.random(), 0)),
  );
}
