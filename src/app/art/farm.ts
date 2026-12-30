import { BoxGeometry, Color, ConeGeometry, CylinderGeometry, OctahedronGeometry } from 'three';
import {
  FARM,
  FARM_HOUSES,
  FURROW,
  onFarm,
  PEN,
  PEN_POSTS,
  plotAt,
  POSTS,
  STALL,
} from '../core/farm';
import { BeastId, BEAST_IDS, CropId, farmLevel, growth, Life, Plot, plotsOf } from '../core/life';
import { heightAt } from '../core/realm';
import { Rng } from '../core/rng';
import { ball } from './flora';
import { facet, loft, Paint, Place, Rig, Skin, spike } from './kit';
import { casts } from './shade';
import { patiently } from './toil';
import { buildHouses, STYLES } from './town';

type V3 = [number, number, number];
const box = (w: number, h: number, d: number) => facet(new BoxGeometry(w, h, d));
const P = (color: string, more: Partial<Paint> = {}): Paint => ({ color, ...more });
const outdoors = (haze: Color) => {
  const skin = new Skin('#ffd98a', 0.004);
  skin.outdoors(haze, true);
  skin.u.uKey.value.set(0.4, 0.75, 0.5);
  skin.u.uShade.value = 0.5;
  return skin;
};

/** What does not change: the houses, the fences and the stall. */
export function buildFarm(haze: Color): { rig: Rig; work: () => Generator<void> } {
  const skin = outdoors(haze);
  const rig = patiently(() => new Rig(skin));
  rig.bone('all', null, [0, 0, 0]);
  return { rig, work: () => raise(rig) };
}
function* raise(rig: Rig): Generator<void> {
  yield* buildHouses(rig, FARM_HOUSES, FARM, STYLES[6], 9);
  const wood = P('#a87848');
  const pale = P('#d8b484');
  const rail = (p: { x: number; z: number; a: number }, wide: number, i: number) => {
    const at: V3 = [p.x - FARM.x, 0, p.z - FARM.z];
    const [c, s] = [Math.cos(p.a), Math.sin(p.a)];
    for (const k of [-0.5, 0.5])
      rig.add('all', box(0.15, 1.15 + (i % 3) * 0.05, 0.15), wood, {
        p: [at[0] + c * k * wide, 0.55, at[2] - s * k * wide],
        r: [0, p.a, 0],
      });
    for (const y of [0.45, 0.86])
      rig.add('all', box(wide, 0.13, 0.07), i % 2 ? pale : wood, {
        p: [at[0], y, at[2]],
        r: [0, p.a + (i % 5 ? 0 : 0.02), 0],
      });
  };
  POSTS.forEach((p, i) => rail(p, 2.02, i));
  rig.bake(true);
  yield* rig.toil();
  PEN_POSTS.forEach((p, i) => rail(p, 1.78, i));
  const put = (
    g: Parameters<Rig['add']>[1],
    p: Paint,
    a: number,
    y: number,
    b: number,
    more: Place = {},
  ) => {
    const q = onFarm(a, b);
    rig.add('all', g, p, {
      ...more,
      p: [q.x - FARM.x, y, q.z - FARM.z],
      r: more.r ?? [0, FARM.face, 0],
    });
  };
  // The arch of the gate, with its sign.
  for (const s of [-1, 1]) put(box(0.32, 3.4, 0.32), wood, s * 1.75, 1.7, FARM.r - 0.2);
  put(box(4.4, 0.32, 0.4), wood, 0, 3.4, FARM.r - 0.2);
  put(box(2.3, 0.75, 0.12), pale, 0, 2.85, FARM.r - 0.1);
  put(ball(1), P('#8fc84c'), 0, 2.85, FARM.r + 0.02, { s: [0.24, 0.24, 0.05] });
  // Trough and hay in the pen, a cart by the stall, a scarecrow in the field.
  const trough = onFarm(17.3, 3.5);
  rig.add('all', box(0.8, 0.5, 2.4), wood, {
    p: [trough.x - FARM.x, 0.25, trough.z - FARM.z],
    r: [0, FARM.face, 0],
  });
  rig.add('all', box(0.6, 0.06, 2.2), P('#6fc0e8', { glow: 0.25, ink: false }), {
    p: [trough.x - FARM.x, 0.5, trough.z - FARM.z],
    r: [0, FARM.face, 0],
  });
  for (const [a, b, k] of [
    [11.5, 0, 0.75],
    [12.7, -0.8, 0.6],
    [6.4, -7.6, 0.9],
    [7.9, -8.3, 0.75],
  ])
    put(facet(new CylinderGeometry(k, k, k * 1.5, 11)), P('#e8c058'), a, k, b, {
      r: [Math.PI / 2, 0, a],
    });
  put(box(0.14, 2.3, 0.14), wood, -6.6, 1.15, -3.4);
  put(box(1.8, 0.12, 0.12), wood, -6.6, 1.6, -3.4);
  put(
    facet(new CylinderGeometry(0.3, 0.46, 0.95, 8)),
    P('#4f7fa0', { sway: 0.1 }),
    -6.6,
    1.32,
    -3.4,
  );
  put(ball(1), P('#efcf8a'), -6.6, 2.12, -3.4, { s: 0.27 });
  put(facet(new CylinderGeometry(0.52, 0.52, 0.05, 12)), P('#c98f3c'), -6.6, 2.32, -3.4);
  put(facet(new ConeGeometry(0.28, 0.42, 10)), P('#c98f3c'), -6.6, 2.54, -3.4);
  // A path from the gate to the door.
  const rng = new Rng(4);
  for (let i = 0; i < 26; i++) {
    const t = i / 25;
    const [a, b] = [-10 * Math.max(0, t - 0.55) * 1.9 + rng.range(-0.5, 0.5), FARM.r - 2 - t * 30];
    if (Math.abs(a) < 6.5 && b < 5 && b > -5) continue;
    put(
      facet(new CylinderGeometry(0.42, 0.46, 0.08, 7)),
      P('#b8b0a0'),
      a - 7 * Math.min(1, t * 3),
      0.04,
      b,
      {
        s: [rng.range(0.8, 1.3), 1, rng.range(0.7, 1.1)],
      },
    );
  }
  const sign = { x: STALL.x - FARM.x, z: STALL.z - FARM.z };
  rig.add('all', new OctahedronGeometry(0.14), P('#ffd257', { glow: 0.8 }), {
    p: [sign.x, 2.9, sign.z],
  });
  rig.bake(true);
  yield* rig.toil();
}

/* ---------- the field ---------- */
type Put = (g: Parameters<Rig['add']>[1], p: Paint, at: V3, r?: V3, s?: number | V3) => void;
/** One plant, from a sprout to what is picked. `k` goes from 0 to 1. */
const PLANT: Record<CropId, (put: Put, k: number, i: number) => void> = {
  nabo(put, k, i) {
    for (let n = 0; n < 4; n++)
      put(
        spike(0.16 + k * 0.3, 0.05),
        P('#5fae4c'),
        [0, 0.02 + k * 0.1, 0],
        [0.5, n * 1.57 + i, 0],
      );
    if (k >= 1) {
      put(ball(1), P('#f4e6f0'), [0, 0.06, 0], [0, 0, 0], 0.15);
      put(ball(1), P('#d47ac0'), [0, 0.12, 0], [0, 0, 0], [0.135, 0.1, 0.135]);
    }
  },
  trigo(put, k, i) {
    const c = k >= 1 ? '#eec04c' : k > 0.6 ? '#c9b850' : '#7fb84c';
    for (let n = 0; n < 5; n++) {
      const [x, z] = [Math.sin(n * 2.4 + i) * 0.13, Math.cos(n * 2.4 + i) * 0.13];
      const h = 0.2 + k * (0.62 + (n % 3) * 0.08);
      put(
        box(0.022, h, 0.022),
        P(c, { sway: 0.12, ink: false }),
        [x, h / 2, z],
        [0.06 * (n - 2), 0, 0.05],
      );
      if (k > 0.55)
        put(
          ball(0),
          P(k >= 1 ? '#ffd766' : c, { sway: 0.12 }),
          [x, h + 0.08, z + 0.02],
          [0.2, n, 0],
          [0.045, 0.14, 0.045],
        );
    }
  },
  tomate(put, k, i) {
    put(box(0.05, 0.95, 0.05), P('#a87848'), [0, 0.48, 0]);
    for (let n = 0; n < 2 + Math.round(k * 4); n++)
      put(
        ball(0),
        P(n % 2 ? '#4f9a44' : '#68b254'),
        [Math.sin(n * 2.4 + i) * 0.13, 0.14 + n * 0.15, Math.cos(n * 2.4 + i) * 0.13],
        [n, i, 0],
        0.12 + k * 0.08,
      );
    if (k > 0.75)
      for (let n = 0; n < 5; n++)
        put(
          ball(1),
          P(k >= 1 ? '#f2452c' : '#c8d050'),
          [Math.sin(n * 1.9) * 0.24, 0.24 + n * 0.13, Math.cos(n * 1.9) * 0.24],
          [0, 0, 0],
          0.075,
        );
  },
  maiz(put, k, i) {
    const h = 0.25 + k * 1.35;
    put(facet(new CylinderGeometry(0.025, 0.045, h, 6)), P('#6fae44', { sway: 0.05 }), [
      0,
      h / 2,
      0,
    ]);
    for (let n = 0; n < 2 + Math.round(k * 4); n++)
      put(
        facet(new ConeGeometry(0.07, 0.6, 4)),
        P(n % 2 ? '#5f9e3c' : '#83bc4c', { sway: 0.08 }),
        [Math.sin(n * 2.4 + i) * 0.16, 0.2 + n * h * 0.15, Math.cos(n * 2.4 + i) * 0.16],
        [0.9 * Math.cos(n * 2.4 + i), 0, -0.9 * Math.sin(n * 2.4 + i)],
        [1, 1, 0.3],
      );
    if (k > 0.75)
      put(
        ball(1),
        P(k >= 1 ? '#ffd23f' : '#a8c050'),
        [0.09, h * 0.62, 0.05],
        [0, 0, -0.35],
        [0.075, 0.2, 0.075],
      );
  },
  calabaza(put, k, i) {
    for (let n = 0; n < 5; n++)
      put(
        facet(new CylinderGeometry(0.2 * (0.4 + k * 0.6), 0.04, 0.08, 6)),
        P(n % 2 ? '#4a8f40' : '#63a84c'),
        [
          Math.sin(n * 1.257 + i) * 0.36 * k,
          0.12 + (n % 2) * 0.07,
          Math.cos(n * 1.257 + i) * 0.36 * k,
        ],
        [0.2, n, 0.1],
      );
    if (k > 0.55) {
      const r = k >= 1 ? 0.3 : 0.18;
      for (let n = 0; n < 5; n++)
        put(
          ball(1),
          P(k >= 1 ? '#f5822a' : '#b8b04c'),
          [Math.sin(n * 1.257) * r * 0.42, r * 0.72, Math.cos(n * 1.257) * r * 0.42],
          [0, n * 1.257, 0],
          [r * 0.62, r * 0.78, r * 0.72],
        );
      put(box(0.05, 0.16, 0.05), P('#5a7a34'), [0, r * 1.45, 0], [0.2, 0, 0.2]);
    }
  },
  uva(put, k, i) {
    for (const s of [-1, 1]) put(box(0.05, 1.3, 0.05), P('#8a5f3c'), [s * 0.24, 0.65, 0]);
    for (const y of [0.7, 1.2]) put(box(0.62, 0.035, 0.035), P('#8a5f3c'), [0, y, 0]);
    for (let n = 0; n < 2 + Math.round(k * 5); n++)
      put(
        ball(0),
        P(n % 2 ? '#5a9a4c' : '#76b45a'),
        [((n % 4) - 1.5) * 0.17, 0.4 + n * 0.14, 0.04],
        [n, i, 0],
        [0.15, 0.13, 0.09],
      );
    if (k > 0.75)
      for (const s of [-1, 0, 1])
        for (let n = 0; n < 5; n++)
          put(
            ball(0),
            P(k >= 1 ? '#8f52f0' : '#9ab87a', { glow: k >= 1 ? 0.25 : 0 }),
            [s * 0.2 + ((n % 2) - 0.5) * 0.07, 1 - n * 0.055, 0.12],
            [n, 0, 0],
            0.055,
          );
  },
};
/** The plots, as they are now. */
function buildField(plots: Plot[], open: number, now: number, haze: Color): Rig {
  const rig = new Rig(outdoors(haze));
  rig.bone('all', null, [0, 0, 0]);
  const put =
    (x: number, z: number): Put =>
    (g, p, [a, y, b], r = [0, 0, 0], s = 1) => {
      const [c, q] = [Math.cos(FARM.face), Math.sin(FARM.face)];
      rig.add('all', g, p, {
        p: [x + a * c + b * q, y, z - a * q + b * c],
        r: [r[0], r[1] + FARM.face, r[2]],
        s,
      });
    };
  for (let i = 0; i < open; i++) {
    const p = plots[i];
    const at = plotAt(i);
    const on = put(at.x - FARM.x, at.z - FARM.z);
    const w = FURROW - 0.22;
    const damp = p.wet > now;
    const soil = P(!p.dug ? '#7d8f4c' : damp ? '#54382a' : '#96694a');
    on(box(w, 0.14, w), soil, [0, 0.06, 0]);
    if (!p.dug) {
      const rng = new Rng(i + 40);
      for (let n = 0; n < 9; n++)
        on(
          spike(0.3, 0.05),
          P(n % 3 ? '#6f9a44' : '#9ab04c'),
          [rng.range(-0.7, 0.7), 0.12, rng.range(-0.7, 0.7)],
          [rng.range(-0.4, 0.4), n, 0],
        );
      on(
        ball(0),
        P('#a8a090'),
        [rng.range(-0.5, 0.5), 0.15, rng.range(-0.5, 0.5)],
        [i, n(i), 0],
        0.15,
      );
      continue;
    }
    const ridge = P(damp ? '#66452f' : '#a87a56');
    for (const z of [-0.54, 0, 0.54])
      on(
        facet(new CylinderGeometry(0.19, 0.24, w * 0.96, 6)),
        ridge,
        [0, 0.1, z],
        [0, 0, Math.PI / 2],
      );
    if (!p.crop) continue;
    const k = Math.max(0.08, Math.floor(growth(p, now) * 5) / 5);
    const wide = p.crop === 'calabaza' ? [-0.4, 0.4] : [-0.56, 0, 0.56];
    for (const z of p.crop === 'calabaza' ? [-0.4, 0.4] : [-0.54, 0, 0.54])
      for (const x of wide)
        PLANT[p.crop](
          (g, q, [a, y, b], r, s) => on(g, q, [a + x, y + 0.24, b + z], r, s),
          k,
          i + x * 9 + z * 5,
        );
  }
  rig.bake();
  return rig;
}
const n = (i: number) => i * 1.7;
const signOf = (l: Life, open: number, now: number) =>
  l.plots
    .slice(0, open)
    .map((p) => [p.dug, p.crop, Math.floor(growth(p, now) * 5), p.wet > now].join())
    .join('|');

/* ---------- the beasts ---------- */
/** A hen, a sheep or a cow: round, and with a face that asks for bread. */
function buildBeast(kind: BeastId, i: number, haze: Color): Rig {
  const rig = new Rig(outdoors(haze));
  rig.bone('all', null, [0, 0, 0]);
  const put = (
    bone: string,
    g: Parameters<Rig['add']>[1],
    p: Paint,
    at: V3,
    s: number | V3 = 1,
    r: V3 = [0, 0, 0],
  ) => rig.add(bone, g, p, { p: at, s, r });
  const eyes = (x: number, y: number, z: number, k: number) => {
    for (const s of [-1, 1]) put('head', ball(1), P('#17131f', { ink: false }), [s * x, y, z], k);
    for (const s of [-1, 1])
      put(
        'head',
        ball(0),
        P('#ffffff', { ink: false, glow: 0.6 }),
        [s * x + 0.01, y + k * 0.4, z + k * 0.7],
        k * 0.35,
      );
  };
  if (kind === 'gallina') {
    const c = ['#fffaf0', '#c8743c', '#f0e0c0'][i % 3];
    rig.bone('head', 'all', [0, 0.42, 0.17]);
    for (const s of ['L', 'R'] as const)
      rig.bone('leg' + s, 'all', [s === 'L' ? 0.07 : -0.07, 0.18, 0]);
    put('all', ball(2), P(c), [0, 0.3, 0], [0.18, 0.17, 0.24]);
    for (const k of [-0.3, 0, 0.3])
      put('all', spike(0.26, 0.06), P(k ? c : '#ffffff'), [k * 0.2, 0.38, -0.2], 1, [-0.8, k, 0]);
    for (const s of [-1, 1]) put('all', ball(1), P(c), [s * 0.16, 0.31, -0.02], [0.05, 0.11, 0.16]);
    put('head', ball(1), P(c), [0, 0.04, 0], [0.1, 0.13, 0.1]);
    put('head', spike(0.11, 0.035), P('#ffb02e'), [0, 0.04, 0.09], 1, [1.6, 0, 0]);
    for (const k of [-1, 0, 1])
      put('head', ball(0), P('#e8372c'), [0, 0.17 - Math.abs(k) * 0.02, k * 0.045], 0.035);
    put('head', ball(0), P('#e8372c'), [0, -0.04, 0.1], [0.025, 0.045, 0.025]);
    eyes(0.075, 0.07, 0.055, 0.02);
    for (const s of ['L', 'R'])
      put('leg' + s, box(0.025, 0.18, 0.025), P('#f0a02e'), [0, -0.09, 0]);
    for (const s of ['L', 'R'])
      put('leg' + s, box(0.07, 0.02, 0.1), P('#f0a02e'), [0, -0.17, 0.02]);
  } else {
    const cow = kind === 'vaca';
    const k = cow ? 1.45 : 1;
    const hide = cow ? '#fbf6ee' : '#e9dcc6';
    rig.bone('head', 'all', [0, 0.82 * k, 0.52 * k]);
    const legs: [string, number, number][] = [
      ['legFL', 0.17, 0.3],
      ['legFR', -0.17, 0.3],
      ['legBL', 0.17, -0.3],
      ['legBR', -0.17, -0.3],
    ];
    for (const [b, x, z] of legs) {
      rig.bone(b, 'all', [x * k, 0.45 * k, z * k]);
      put(
        b,
        facet(new CylinderGeometry(0.06 * k, 0.05 * k, 0.42 * k, 7)),
        P(cow ? hide : '#4a3c38'),
        [0, -0.2 * k, 0],
      );
      put(b, facet(new CylinderGeometry(0.055 * k, 0.06 * k, 0.08 * k, 7)), P('#3a2f2e'), [
        0,
        -0.41 * k,
        0,
      ]);
    }
    if (cow) {
      put(
        'all',
        loft(
          [
            [-0.62, 0.02, 0.02],
            [-0.56, 0.24, 0.27],
            [0, 0.29, 0.32],
            [0.45, 0.25, 0.29],
            [0.62, 0.12, 0.14],
          ],
          14,
          3,
        ),
        P(hide),
        [0, 0.98, 0],
        1,
        [Math.PI / 2, 0, 0],
      );
      const spot = ['#4a3630', '#a8623c', '#2f2a30'][i % 3];
      for (const [x, y, z, r] of [
        [0.24, 1.08, 0.2, 0.2],
        [-0.25, 1.02, -0.12, 0.24],
        [0.16, 1.2, -0.36, 0.2],
        [-0.1, 1.24, 0.34, 0.16],
      ])
        put('all', ball(1), P(spot, { ink: false }), [x, y, z], [r * 0.62, r * 0.75, r]);
      put('all', ball(1), P('#f4b0b0'), [0, 0.72, -0.24], [0.16, 0.12, 0.18]);
      put(
        'head',
        loft(
          [
            [-0.28, 0.1, 0.09],
            [-0.2, 0.15, 0.13],
            [0.02, 0.15, 0.17],
            [0.2, 0.12, 0.12],
          ],
          12,
          2,
        ),
        P(hide),
        [0, 0.02, 0.12],
        1,
        [-1.2, 0, 0],
      );
      put('head', ball(1), P('#f2a8a8'), [0, -0.1, 0.33], [0.14, 0.1, 0.1]);
      for (const s of [-1, 1]) {
        put('head', spike(0.2, 0.045), P('#e8d8b8'), [s * 0.12, 0.14, 0], 1, [0, 0, s * -0.7]);
        put('head', ball(1), P(spot), [s * 0.22, 0.05, 0], [0.12, 0.05, 0.07], [0, 0, s * -0.3]);
        put('head', ball(0), P('#7a4a4a', { ink: false }), [s * 0.05, -0.08, 0.42], 0.018);
      }
      eyes(0.125, 0.05, 0.2, 0.034);
      put('head', ball(1), P('#ffc93f', { metal: 1 }), [0, -0.3, 0.1], 0.06);
      put('all', box(0.035, 0.6, 0.035), P(hide), [0, 0.86, -0.64], 1, [0.12, 0, 0]);
      put('all', ball(0), P(spot), [0, 0.54, -0.68], [0.05, 0.1, 0.05]);
    } else {
      const rng = new Rng(i + 3);
      put('all', ball(2), P('#f6efe2'), [0, 0.66, 0], [0.33, 0.3, 0.46]);
      for (let a = 0; a < 26; a++) {
        const [u, v] = [a * 2.4, Math.acos(1 - ((a + 0.5) / 26) * 1.7)];
        put(
          'all',
          ball(1),
          P(a % 3 ? '#fbf6ec' : '#e6dac8'),
          [
            Math.sin(v) * Math.sin(u) * 0.3,
            0.66 + Math.cos(v) * 0.27,
            Math.sin(v) * Math.cos(u) * 0.42,
          ],
          0.11 + rng.next() * 0.05,
        );
      }
      put('head', ball(2), P('#54443f'), [0, -0.02, 0.1], [0.11, 0.13, 0.17]);
      for (let a = 0; a < 6; a++)
        put(
          'head',
          ball(1),
          P('#fbf6ec'),
          [Math.sin(a) * 0.08, 0.11, -0.02 + Math.cos(a) * 0.07],
          0.075,
        );
      for (const s of [-1, 1])
        put(
          'head',
          ball(1),
          P('#54443f'),
          [s * 0.16, 0.02, 0],
          [0.09, 0.04, 0.05],
          [0, 0, s * -0.3],
        );
      eyes(0.085, 0.02, 0.2, 0.026);
    }
  }
  rig.bake();
  return rig;
}
interface Beast {
  kind: BeastId;
  rig: Rig;
  x: number;
  z: number;
  face: number;
  to: { x: number; z: number };
  rest: number;
  step: number;
  peck: number;
}
const PACE: Record<BeastId, number> = { gallina: 1.1, oveja: 0.7, vaca: 0.55 };
const ROOMY: Record<BeastId, number> = { gallina: 0.25, oveja: 0.55, vaca: 0.9 };

/** The part of the farm that lives: the field and its beasts. */
export class Homestead {
  private field?: Rig;
  private sign = '';
  private herd: Beast[] = [];
  private count = '';
  private readonly rng = new Rng(77);
  private time = 0;
  private wait = 0;
  constructor(
    private readonly scene: { add(o: Rig['root']): void },
    private readonly haze: Color,
  ) {}
  /** Something in reach that would like some company. */
  update(dt: number, at: { x: number; z: number }, life: Life | undefined, now: number) {
    const far = Math.hypot(at.x - FARM.x, at.z - FARM.z);
    if (!life || far > 95) return this.clear();
    this.time += dt;
    if ((this.wait -= dt) < 0) {
      this.wait = 0.5;
      this.look(life, now);
    }
    if (this.field) this.field.skin.u.uTime.value = this.time;
    for (const b of this.herd) this.live(b, dt, at);
  }
  /** Shows at once what has just been done. */
  look(life: Life, now: number) {
    const open = plotsOf(farmLevel(life.picked));
    const sign = signOf(life, open, now);
    if (sign !== this.sign) {
      this.sign = sign;
      this.field?.dispose();
      this.field?.root.removeFromParent();
      const rig = (this.field = buildField(life.plots, open, now, this.haze));
      rig.root.position.set(FARM.x, heightAt(FARM.x, FARM.z), FARM.z);
      casts(rig.root, rig.skin.ink);
      this.scene.add(rig.root);
    }
    const count = BEAST_IDS.map((k) => life.beasts[k] ?? 0).join();
    if (count === this.count) return;
    this.count = count;
    for (const kind of BEAST_IDS) {
      const have = this.herd.filter((b) => b.kind === kind).length;
      for (let i = have; i < (life.beasts[kind] ?? 0); i++) {
        const rig = buildBeast(kind, i, this.haze);
        casts(rig.root, rig.skin.ink);
        this.scene.add(rig.root);
        const p = this.spot(kind);
        this.herd.push({
          kind,
          rig,
          ...p,
          face: this.rng.range(0, 6),
          to: p,
          rest: this.rng.range(0, 3),
          step: 0,
          peck: 0,
        });
      }
    }
  }
  private spot(kind: BeastId) {
    const [a, r] = [
      this.rng.range(0, 6.28),
      Math.sqrt(this.rng.next()) * (PEN.r - 0.5 - ROOMY[kind]),
    ];
    return { x: PEN.x + Math.sin(a) * r, z: PEN.z + Math.cos(a) * r };
  }
  private live(b: Beast, dt: number, at: { x: number; z: number }) {
    const [dx, dz] = [b.to.x - b.x, b.to.z - b.z];
    const d = Math.hypot(dx, dz);
    const near = Math.hypot(at.x - b.x, at.z - b.z) < 3.2;
    let go = 0;
    if (b.rest > 0) {
      b.rest -= dt;
      // Whoever comes close is looked at.
      if (near) b.face += turn(b.face, Math.atan2(at.x - b.x, at.z - b.z)) * Math.min(1, dt * 3);
      if (b.rest <= 0) b.to = this.spot(b.kind);
    } else if (d < 0.15) b.rest = this.rng.range(1.5, 7);
    else {
      go = PACE[b.kind];
      const gap = turn(b.face, Math.atan2(dx, dz));
      b.face += gap * Math.min(1, dt * 4);
      const v = go * Math.max(0, 1 - Math.abs(gap));
      b.x += Math.sin(b.face) * v * dt;
      b.z += Math.cos(b.face) * v * dt;
      for (const o of this.herd) {
        const gapO = Math.hypot(b.x - o.x, b.z - o.z);
        const min = ROOMY[b.kind] + ROOMY[o.kind];
        if (o === b || gapO >= min || gapO < 0.01) continue;
        b.x += ((b.x - o.x) / gapO) * (min - gapO) * 0.3;
        b.z += ((b.z - o.z) / gapO) * (min - gapO) * 0.3;
      }
    }
    b.step += dt * (go ? (b.kind === 'gallina' ? 14 : 6.5) : 0);
    const swing = go ? Math.sin(b.step) * 0.5 : 0;
    const { bones, root } = b.rig;
    const hen = b.kind === 'gallina';
    if (hen) {
      bones['legL'].rotation.x = swing;
      bones['legR'].rotation.x = -swing;
    } else {
      bones['legFL'].rotation.x = bones['legBR'].rotation.x = swing;
      bones['legFR'].rotation.x = bones['legBL'].rotation.x = -swing;
    }
    // Head down to eat when there is nothing else to see.
    const eat = !go && !near && Math.sin(this.time * 0.6 + b.x * 3) > 0.1 ? 1 : 0;
    b.peck += (eat - b.peck) * Math.min(1, dt * 4);
    const bob = hen
      ? Math.max(0, Math.sin(this.time * 9 + b.x)) * 0.5
      : Math.sin(this.time * 3 + b.x) * 0.08;
    bones['head'].rotation.x = b.peck * (hen ? 1.5 + bob : 0.95 + bob);
    bones['head'].position.y =
      (hen ? 0.42 : b.kind === 'vaca' ? 1.19 : 0.82) - b.peck * (hen ? 0.12 : 0.24);
    if (hen && go) bones['head'].position.z = 0.17 + Math.sin(b.step * 2) * 0.03;
    root.position.set(b.x, heightAt(b.x, b.z) + Math.abs(swing) * 0.03, b.z);
    root.rotation.y = b.face;
    b.rig.skin.u.uTime.value = this.time;
  }
  private clear() {
    if (!this.sign && !this.herd.length) return;
    this.field?.root.removeFromParent();
    this.field?.dispose();
    this.field = undefined;
    for (const b of this.herd) {
      b.rig.root.removeFromParent();
      b.rig.dispose();
    }
    this.herd = [];
    this.sign = this.count = '';
  }
  dispose() {
    this.clear();
  }
}
const turn = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
