import {
  BoxGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  IcosahedronGeometry,
  OctahedronGeometry,
  TorusGeometry,
} from 'three';
import { RANK_COLORS } from '../core/data';
import { Camp, CAMP, heightAt } from '../core/realm';
import { Rank } from '../core/models';
import { AIR, facet, loft, lock, Paint, Rig, Skin, spike, V3 } from './kit';

const P = (color: string, metal = 0): Paint => ({ color, metal });
const G = (color: string): Paint => ({ color, glow: 1, ink: false });
const box = (w: number, h: number, d: number) => facet(new BoxGeometry(w, h, d));

/** Canvas, trim and wood of the camps of each region. */
const LOOKS: [string, string, string][] = [
  ['#d9a55a', '#b8433a', '#7c5236'],
  ['#dfe9f2', '#3f78b8', '#6d5a4c'],
  ['#c2503a', '#f0c060', '#5e3a2a'],
  ['#5d8a5a', '#d8c070', '#4b4632'],
  ['#4a4048', '#ff8a3c', '#3c3036'],
  ['#4b3f7a', '#d58bff', '#393350'],
];

/** Tents around a fire, inside a fence of stakes. */
export function buildCamp(c: Camp, haze: Color): Rig {
  const [cloth, trim, wood] = LOOKS[c.rank];
  const skin = new Skin(RANK_COLORS[c.rank], 0.004);
  skin.u.uFog.value = haze;
  skin.u.uHaze = AIR;
  skin.u.uKey.value.set(0.4, 0.75, 0.5);
  const rig = new Rig(skin);
  rig.bone('all', null, [0, 0, 0]);
  rig.bone('fire', 'all', [0, 0.25, 0]);
  const y0 = heightAt(c.x, c.z);
  const up = (x: number, z: number) => heightAt(c.x + x, c.z + z) - y0;
  // Stakes: three together, leaning outwards, each of its own height.
  c.fence.forEach((f, i) => {
    for (const k of [-1, 0, 1]) {
      const [x, z] = [f.x - c.x + Math.cos(f.a) * k * 0.62, f.z - c.z - Math.sin(f.a) * k * 0.62];
      const h = 2.3 + ((i * 3 + k * 5 + 7) % 5) * 0.16;
      const y = up(x, z) - 0.3;
      rig.add('all', facet(new CylinderGeometry(0.17, 0.2, h, 6)), P(wood), {
        p: [x, y + h / 2, z],
        r: [0.05 * Math.cos(f.a), 0, -0.05 * Math.sin(f.a)],
      });
      rig.add('all', facet(new ConeGeometry(0.18, 0.5, 6)), P('#e6cf9e'), {
        p: [x, y + h + 0.24, z],
      });
    }
    const [x, z] = [f.x - c.x, f.z - c.z];
    rig.add('all', box(2, 0.14, 0.12), P(trim), { p: [x, up(x, z) + 1.2, z], r: [0, f.a, 0] });
  });
  // Two posts with a skull and a banner at the way in.
  for (const s of [-1, 1]) {
    const a = c.face + s * 0.4;
    const [x, z] = [Math.sin(a) * CAMP, Math.cos(a) * CAMP];
    const y = up(x, z);
    rig.add('all', facet(new CylinderGeometry(0.2, 0.27, 4.4, 7)), P(wood), { p: [x, y + 2, z] });
    rig.add('all', facet(new IcosahedronGeometry(0.3, 1)), P('#f1e6cf'), {
      p: [x, y + 4.35, z],
      s: [0.9, 1, 1.1],
    });
    for (const k of [-1, 1])
      rig.add('all', facet(spike(0.7, 0.1, 0.35)), P('#d8c4a0'), {
        p: [x + Math.cos(a) * k * 0.2, y + 4.45, z - Math.sin(a) * k * 0.2],
        r: [0, a, -k * 0.8],
      });
    rig.add('all', box(0.85, 1.9, 0.05), P(trim), {
      p: [x + Math.sin(a) * 0.24, y + 2.7, z + Math.cos(a) * 0.24],
      r: [0, a, 0],
    });
    rig.add('all', box(0.34, 0.34, 0.07), G(RANK_COLORS[c.rank]), {
      p: [x + Math.sin(a) * 0.27, y + 2.9, z + Math.cos(a) * 0.27],
      r: [0, a, Math.PI / 4],
    });
  }
  c.tents.forEach((t, i) =>
    tent(rig, [t.x - c.x, up(t.x - c.x, t.z - c.z), t.z - c.z], t.face, i, [cloth, trim, wood]),
  );
  // The fire, with its stones, logs and a pot.
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    rig.add('all', facet(new IcosahedronGeometry(0.24, 0)), P('#8f8a98'), {
      p: [Math.sin(a) * 0.85, 0.1, Math.cos(a) * 0.85],
      r: [i, i * 2, 0],
    });
  }
  for (let i = 0; i < 4; i++)
    rig.add('all', facet(new CylinderGeometry(0.1, 0.12, 1.2, 6)), P('#4a2f22'), {
      p: [0, 0.2, 0],
      r: [Math.PI / 2 - 0.3, i * 0.8, 0],
    });
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05;
    const h = 0.9 + (i % 3) * 0.28;
    rig.add('fire', spike(h, 0.2, (i % 2 ? 1 : -1) * 0.18, 6), G(i % 2 ? '#ffd257' : '#ff7a2c'), {
      p: [Math.sin(a) * 0.22, 0, Math.cos(a) * 0.22],
    });
  }
  // Barrels, sacks and crates by the tents.
  const rest: [number, number][] = [
    [1.75, 7.9],
    [-1.75, 7.9],
    [2.75, 8.2],
    [0.85, 8.6],
  ];
  rest.forEach(([b, d], i) => {
    const [x, z] = [Math.sin(c.face + b) * d, Math.cos(c.face + b) * d];
    const y = up(x, z);
    if (i % 2)
      rig.add('all', box(0.85, 0.75, 0.85), P('#a8713f'), { p: [x, y + 0.36, z], r: [0, i, 0] });
    else
      rig.add(
        'all',
        loft(
          [
            [0, 0.3, 0.3],
            [0.4, 0.39, 0.39],
            [0.82, 0.3, 0.3],
          ],
          10,
          2,
        ),
        P('#a8713f'),
        { p: [x, y, z] },
      );
    rig.add('all', facet(new IcosahedronGeometry(0.36, 1)), P('#d8bf8e'), {
      p: [x + 0.7, y + 0.24, z + 0.2],
      s: [1, 0.8, 0.85],
    });
  });
  // A rug of loot under the chest.
  const [cx, cz] = [c.chest.x - c.x, c.chest.z - c.z];
  rig.add('all', facet(new CylinderGeometry(1.7, 1.8, 0.16, 12)), P(trim), {
    p: [cx, up(cx, cz) + 0.04, cz],
  });
  for (let i = 0; i < 10; i++) {
    const a = i * 2.4;
    const d = 0.95 + (i % 3) * 0.2;
    rig.add('all', new CylinderGeometry(0.1, 0.1, 0.03, 8), P('#ffd257', 1), {
      p: [cx + Math.sin(a) * d, up(cx, cz) + 0.14, cz + Math.cos(a) * d],
      r: [0.2 * (i % 3), 0, 0.2],
    });
  }
  rig.bake();
  rig.root.position.set(c.x, y0, c.z);
  return rig;
}

function tent(rig: Rig, [x, y, z]: V3, face: number, i: number, [cloth, trim, wood]: string[]) {
  const [s, c] = [Math.sin(face), Math.cos(face)];
  // A cone of cloth in stripes, open towards the fire.
  const n = 9;
  for (let k = 0; k < n; k++) {
    const a = face + ((k + 0.5) / n) * (Math.PI * 2 - 0.9) + 0.45;
    const [dx, dz] = [Math.sin(a), Math.cos(a)];
    const g = lock(
      [
        [x + dx * 1.65, y - 0.1, z + dz * 1.65],
        [x + dx * 0.85, y + 1.25, z + dz * 0.85],
        [x + dx * 0.08, y + 2.75, z + dz * 0.08],
      ],
      0.66,
      0.12,
    );
    rig.add('all', facet(g), P((k + i) % 2 ? cloth : trim));
  }
  rig.add('all', facet(new ConeGeometry(1.5, 2.5, 9)), P('#33261f'), { p: [x, y + 1.15, z] });
  for (const k of [-1, 1])
    rig.add('all', facet(new CylinderGeometry(0.05, 0.06, 3.3, 5)), P(wood), {
      p: [x + s * 0.12 + c * k * 0.16, y + 1.6, z + c * 0.12 - s * k * 0.16],
      r: [0, face, k * 0.18],
    });
  rig.add('all', new OctahedronGeometry(0.16), G('#ffd98a'), {
    p: [x + s * 1.45, y + 1.5, z + c * 1.45],
    s: [0.8, 1.2, 0.8],
  });
}

/** The chest of a camp: horned, on claws, with chains until its guards fall. */
export function buildHoard(rank: Rank): Rig {
  const lamp = RANK_COLORS[Math.min(5, rank + 1)];
  const rig = new Rig(new Skin(lamp, 0.0046));
  const [wood, gold] = [
    P(['#7a2f3a', '#2f5f8a', '#8a3a24', '#2f6a4a', '#3a2a34', '#3f2a7a'][rank]),
    P('#ffc94a', 1),
  ];
  const dark = P('#2a2236', 0.7);
  rig.bone('base', null, [0, 0, 0]);
  rig.bone('lid', 'base', [0, 0.78, -0.42]);
  rig.bone('chains', 'base', [0, 0, 0]);
  rig.add('base', box(1.5, 0.62, 0.9), wood, { p: [0, 0.47, 0] });
  rig.add('base', box(1.58, 0.12, 0.98), gold, { p: [0, 0.2, 0] });
  rig.add('base', box(1.56, 0.1, 0.96), gold, { p: [0, 0.75, 0] });
  rig.add('base', box(1.34, 0.03, 0.74), { color: '#ffe08a', glow: 1 }, { p: [0, 0.8, 0] });
  // Coins that show when it opens.
  for (let i = 0; i < 16; i++)
    rig.add(
      'base',
      i % 5 ? new CylinderGeometry(0.1, 0.1, 0.03, 8) : new OctahedronGeometry(0.1),
      i % 5 ? P('#ffd257', 1) : { color: lamp, glow: 0.7 },
      { p: [-0.55 + (i % 8) * 0.157, 0.82, -0.2 + (i >> 3) * 0.3], r: [i, 0, i * 2] },
    );
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      // Paws with their claws.
      rig.add('base', facet(new IcosahedronGeometry(0.17, 1)), gold, {
        p: [x * 0.68, 0.12, z * 0.38],
        s: [1, 0.85, 1.2],
      });
      for (const k of [-1, 0, 1])
        rig.add('base', spike(0.16, 0.035), dark, {
          p: [x * 0.68 + k * 0.08, 0.06, z * 0.52],
          r: [z * 1.7, 0, 0],
        });
      rig.add('base', box(0.14, 0.66, 0.14), gold, { p: [x * 0.72, 0.47, z * 0.42] });
    }
  const arch = (r: number, w: number) =>
    facet(new CylinderGeometry(r, r, w, 14, 1, false, 0, Math.PI).rotateZ(Math.PI / 2));
  rig.add('lid', arch(0.44, 1.5), wood, { p: [0, 0, 0.42] });
  for (const x of [-0.68, 0, 0.68]) rig.add('lid', arch(0.48, 0.15), gold, { p: [x, 0, 0.42] });
  // Horns and a row of spines on the lid.
  rig.pair(
    'lid',
    lock(
      [
        [0.6, 0.32, 0.5],
        [0.95, 0.62, 0.6],
        [1.02, 1.05, 0.42],
      ],
      0.11,
      0.1,
    ),
    P('#f1e6cf'),
  );
  for (let i = 0; i < 4; i++)
    rig.pair('lid', spike(0.2, 0.05), gold, { p: [0.17 + i * 0.13, 0.45, 0.42] });
  // The face that guards the lock.
  rig.add('lid', facet(new IcosahedronGeometry(0.24, 1)), gold, {
    p: [0, 0.08, 0.86],
    s: [1.1, 1.1, 0.55],
  });
  rig.pair('lid', new OctahedronGeometry(0.06), G(lamp), {
    p: [0.1, 0.13, 0.98],
    s: [1.3, 0.7, 0.6],
  });
  for (const x of [-1, 0, 1])
    rig.add('lid', spike(0.13, 0.03), P('#fff6e0'), {
      p: [x * 0.08, -0.1, 0.97],
      r: [Math.PI, 0, 0],
    });
  rig.add('base', new OctahedronGeometry(0.13), G(lamp), { p: [0, 0.45, 0.48], s: [1, 1.3, 0.5] });
  for (const k of [-1, 1])
    for (let i = 0; i < 9; i++) {
      const t = (i - 4) / 4;
      rig.add('chains', facet(new TorusGeometry(0.09, 0.028, 5, 8)), P('#8f93a8', 1), {
        p: [t * 0.78, 0.5 + t * k * 0.34, 0.53],
        r: [i % 2 ? Math.PI / 2 : 0, 0, k * 0.5],
        s: [1.35, 1, 1],
      });
    }
  rig.bake();
  return rig;
}
