import { BoxGeometry, DodecahedronGeometry, OctahedronGeometry, TorusGeometry } from 'three';
import { facet, Paint, Rig, Skin } from './kit';

/** An old stone with a sign of light in it, broken at the top. Asleep, the light is hardly seen. */
export function buildStele(color: string): Rig {
  const rig = new Rig(new Skin(color, 0.0042));
  const stone: Paint = { color: '#4a4660' };
  const dark: Paint = { color: '#2d2a40' };
  const light: Paint = { color, glow: 1 };
  rig.bone('base', null, [0, 0, 0]);
  rig.bone('orb', 'base', [0, 2.75, 0]);
  const block = (w: number, h: number, d: number) => facet(new BoxGeometry(w, h, d));
  rig.add('base', block(1.9, 0.26, 1.5), dark, { p: [0, 0.1, 0] });
  rig.add('base', block(1.45, 0.24, 1.1), stone, { p: [0, 0.32, 0], r: [0, 0.06, 0] });
  rig.add('base', block(0.95, 1.7, 0.42), stone, { p: [0, 1.2, 0], r: [0.03, 0, 0.02] });
  rig.add('base', block(0.62, 0.7, 0.36), stone, { p: [-0.14, 2.2, 0.02], r: [0.03, 0, 0.22] });
  for (const [x, z, s] of [
    [1.15, 0.5, 0.26],
    [-1.05, 0.72, 0.2],
    [0.7, -0.95, 0.17],
  ])
    rig.add('base', facet(new DodecahedronGeometry(s, 0)), dark, { p: [x, s * 0.6, z] });
  // The seven strokes of the sign.
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    rig.add('base', block(0.045, 0.2, 0.03), light, {
      p: [Math.sin(a) * 0.25, 1.45 + Math.cos(a) * 0.25, 0.235],
      r: [0.03, 0, -a],
    });
  }
  rig.add('base', new TorusGeometry(0.12, 0.018, 6, 24), light, { p: [0, 1.45, 0.24] });
  for (const y of [0.62, 0.78, 0.94])
    rig.add('base', block(0.5, 0.03, 0.03), light, { p: [0, y, 0.225] });
  rig.add('orb', facet(new OctahedronGeometry(0.17).scale(1, 1.7, 1)), light);
  return rig.bake();
}
