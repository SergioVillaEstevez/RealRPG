import { BufferGeometry, IcosahedronGeometry, MathUtils, Vector3 } from 'three';
import { glass, tongue } from './guise-light';
import { facet, Paint, panel } from './kit';
import type { Chain, Mould } from './plate';
import { NAILS, Smith, V, Warrior } from './smith';
import { part } from './takes';
import { points, tissue } from './tissue';

/** The queen of a hive that nobody has come back from: shell, glass wings and a sting. */
const TONES = { plate: '#1d5a48', dark: '#170f24', trim: '#c9a24a', glow: '#b6ff3d' };
const PLUM: Paint = { color: '#5b2380', metal: 0.8 };
const LINKS = 13;

export const VESPERA: Warrior = {
  id: 'vespera',
  name: 'Vespera',
  title: 'Reina del Aguijón',
  element: 'veneno',
  // prettier-ignore
  look: { body: 'b', hair: 0, hairColor: '#2b1440', skin: '#1a1226', aura: '#8dff3f', kit: { face: 2, suit: 2, hair: 0 } },
  suit: ['#12403a', '#7a2fc0'],
  glow: '#8dff3f',
  hide: 5,
  guard: 'dual-guard',
  // prettier-ignore
  blows: [
    part('spin-back-kick', 0.1, 0.55, 1.4, 1.4, { at: 0.32 }),
    part('dual-cross', 0.12, 0.33, 1.2, 1.5, { at: 0.2 }),
    part('air-kicks', 0.16, 0.43, 1.6, 1.7, { at: 0.26, free: true, way: 0.25 }),
    part('flip-heel', 0.1, 0.8, 1.6, 1.2, { at: 0.55, free: true, way: 0.25 }),
  ],
  size: 1.1,
  // prettier-ignore
  build: {
    arm: [[0, 0.95], [0.5, 0.85], [1, 0.8], [1.3, 1.25], [2, 0.9], [3, 1.2]],
    leg: [[0, 1.05], [0.55, 1.1], [1, 0.8, -0.03], [1.25, 1.05, 0.04], [1.7, 0.62, 0.11], [2, 0.7, 0.03]],
    trunk: [[0, 0.95, 0.95], [0.3, 0.66, 0.72], [0.75, 1.0, 1.0], [1, 0.9, 1]],
    broad: 0.02, reach: 1.12, high: 1.12, hunch: 0.14, head: 1.25,
  },
  // prettier-ignore
  seats: [...NAILS, ...['leftWing', 'rightWing', 'leftTail', 'rightTail'].map((name) => ({ name, bone: 'upperChest', at: (m: Mould) => root(m, name) }))],
  *forge(rig, m) {
    const s = new Smith(rig, m, TONES);
    const { J } = s;
    yield;
    // Head of an insect: nearly all of it are eyes.
    const face = J('head').add(V(0, 0.02, 0.03));
    const at = (x: number, y: number, z: number) => V(x, y, z).add(face);
    yield;
    s.put('helm', yield* s.flesh(face, [
      [[0, 0.17, -0.03], [0.035, 0.18, 0.0], 0.07, 0.06, 0.03],
      [[0, 0.12, 0.05], [0, 0.03, 0.085], 0.042, 0.02, 0.03],
      [[0.03, 0.075, 0.055], [0.022, 0.03, 0.08], 0.02, 0.014, 0.015],
      [[0, 0.215, 0.03], [0, 0.13, 0.095], 0.016, 0.014, 0.02],
    ], 0.0065), s.plate_); // prettier-ignore
    yield;
    // They lean outwards, and are made of hundreds of others.
    const eye = facet(new IcosahedronGeometry(1, 4)).scale(0.05, 0.085, 0.056).rotateZ(-0.42).rotateY(0.35); // prettier-ignore
    s.both('helm', eye.translate(...at(0.074, 0.158, 0.05).toArray()), { color: '#6fd414', glow: 0.22, metal: 1 }); // prettier-ignore
    s.both('helm', s.arc(V(0, 0, 0), 1, 0, 360, () => 0.09, 5).scale(0.052, 0.09, 0.05).rotateZ(-0.42).rotateY(0.62).translate(...at(0.068, 0.158, 0.043).toArray()), s.trim); // prettier-ignore
    yield;
    for (const [x, y, z] of [
      [0, 0.212, 0.052],
      [0.022, 0.232, 0.035],
    ] as const)
      s.both('helm', s.ball(at(x, y, z), [0.009, 0.009, 0.007]), s.glow);
    yield;
    // Jaws like tongs, one pair inside the other.
    for (const [x, y, z, l, w, c] of [[0.034, 0.045, 0.07, 1, 0.0135, s.trim], [0.016, 0.03, 0.085, 0.55, 0.009, PLUM]] as const) // prettier-ignore
      s.both('helm', s.horn([V(0, 0, 0), V(0.03, -0.035, 0.03), V(0.022, -0.09, 0.05), V(-0.022, -0.118, 0.052)].map((p) => p.multiplyScalar(l).add(at(x, y, z))), (t) => w * (1 - t) ** 0.7 + 0.0005, 6, 14), c); // prettier-ignore
    yield;
    // A crown of horn, that goes back.
    for (const [x, y, l, w] of [
      [0, 0.235, 0.3, 0.026],
      [0.04, 0.23, 0.25, 0.022],
      [0.072, 0.21, 0.18, 0.018],
    ] as const) {
      // prettier-ignore
      const g = s.horn([V(0, 0, 0), V(x * 0.6, 0.38 * l, -0.32 * l), V(x * 1.6, 0.6 * l, -0.95 * l)].map((p) => p.add(at(x, y - 0.02, 0.0))), (t) => w * (1 - t) ** 0.75 + 0.0005, 6, 14, 0.7); // prettier-ignore
      if (x) s.both('helm', g, PLUM);
      else s.put('helm', g, s.plate_);
    }
    const feel = [V(0.025, 0.225, 0.045), V(0.055, 0.35, 0.12), V(0.13, 0.43, 0.08), V(0.24, 0.42, -0.07), V(0.3, 0.33, -0.2)].map((p) => p.add(face)); // prettier-ignore
    s.both('helm', s.horn(feel, (t) => 0.0085 * (1 - t * 0.7) * (1 + 0.25 * Math.cos(t * 90)), 6, 44), s.dark); // prettier-ignore
    s.both('helm', s.shard(feel[4].clone().add(V(-0.012, 0.02, 0.03)), feel[4].clone().add(V(0.012, -0.035, -0.05)), 0.013, 5), s.glow); // prettier-ignore

    yield;
    // Shell of the body: bands one over another, as a wasp.
    const trunk = s.trunk();
    const [low, top] = [s.up('chest'), s.up('upperChest')];
    const front = s.plate('breast', trunk, { t: [0.84, low + 0.02], a: 0, half: [34, 76, 34], lift: 0.008, ridge: 0.012, swell: [0, 0.005, 0], tip: [-0.2, 0.14] }, s.plate_, s.trim, 16); // prettier-ignore
    yield;
    for (const x of [-1, 1]) {
      s.vein(
        'breast',
        front,
        [
          [x * 0.08, 0.92],
          [x * 0.24, 0.56],
          [x * 0.7, 0.3],
        ],
        0.0035,
      );
      const f = s.plate('breast', trunk, { t: [0.82, top - 0.06], a: x * 62, half: [12, 26, 10], lift: 0.02, ridge: 0.008, tip: [0.02, 0.1] }, PLUM, s.trim); // prettier-ignore
      s.vein(
        'breast',
        f,
        [
          [0, 0.15],
          [0, 0.85],
        ],
        0.003,
      );
    }
    s.gem('breast', front(0, 0.42, 0.012), [0.017, 0.032, 0.012]);
    s.plate('breast', trunk, { t: [0.95, low], a: 180, half: [34, 74, 30], lift: 0.009, ridge: 0.014, tip: [0, 0.14] }, s.plate_, s.trim, 10); // prettier-ignore
    yield;
    for (const a of [0, 180])
      for (const i of [0, 1, 2]) {
        const f = s.plate(i > 1 ? 'waist' : 'belly', trunk, { t: [low + 0.05 - i * 0.09, low - 0.08 - i * 0.09], a, half: [58 - i * 3, 56 - i * 3, 36], lift: 0.009 - i * 0.002, ridge: 0.008, tip: [0, 0.05] }, i % 2 ? PLUM : s.plate_, s.trim); // prettier-ignore
        s.vein(
          'belly',
          f,
          [
            [-0.7, 0.9],
            [0, 1],
            [0.7, 0.9],
          ],
          0.0022,
        );
      }
    yield;
    // A collar of thorns.
    const neck = s.neck();
    yield;
    for (const x of [-1, 1])
      s.plate('breast', neck, { t: [-0.3, 1.05], a: x * 112, half: [46, 46, 10], lift: 0.024, swell: [0.0, 0.02, 0.06], tip: [0, 0.7], ridge: 0.006 }, PLUM, s.trim); // prettier-ignore
    yield;
    // Shoulders: the case of the wings, sharp.
    const arm = s.arm();
    yield;
    for (const [i, up, c] of [
      [2, 0.006, s.dark],
      [1, 0.016, PLUM],
      [0, 0.03, s.plate_],
    ] as const) {
      // prettier-ignore
      const f = s.plate('leftPauldron', arm, { t: [-0.16 + i * 0.2, 0.2 + i * 0.2], a: 0, half: [56, 88 - i * 6, 40], lift: up, ridge: 0.024, swell: [0, 0.012, 0], tip: [0.02, 0.14] }, c, s.trim, 10); // prettier-ignore
      s.vein(
        'leftPauldron',
        f,
        [
          [-0.5, 0.7],
          [0, 0.96],
          [0.5, 0.7],
        ],
        0.003,
      );
      if (!i)
        for (const [k, l] of [[-0.45, 0.13], [0, 0.2], [0.45, 0.13]] as const)
          s.put('leftPauldron', s.horn([V(0, 0, 0), V(0.05 * l * 9, 0.4 * l, 0), V(0.5 * l, 1.0 * l, -k * l)].map((p) => p.add(f(k, 0.4, -0.008))), (t) => 0.019 * (1 - t) ** 0.8, 6, 10), s.plate_); // prettier-ignore
    }
    yield;
    // Forearms with barbs, and nails.
    const fore = s.fore();
    const cuff = s.plate('leftFore', fore, { t: [0.1, 1.04], a: 0, half: [66, 90, 40], lift: 0.007, ridge: 0.014, swell: [0, 0.004, 0.008], tip: [0.1, 0.2] }, s.plate_, s.trim, 10); // prettier-ignore
    s.plate('leftFore', fore, { t: [0.2, 0.98], a: 180, half: [70, 84, 60], lift: 0.006 }, s.dark, s.trim); // prettier-ignore
    s.vein(
      'leftFore',
      cuff,
      [
        [0, 0.1],
        [0.2, 0.4],
        [0, 0.95],
      ],
      0.003,
    );
    yield;
    for (const [t, l] of [[0.25, 0.09], [0.48, 0.075], [0.7, 0.055]] as const)
      s.put('leftFore', s.feather(fore.at(t, 186, 0.01), V(-0.6 * l, 0, -0.9 * l), 0.015, 0, 0.5), PLUM); // prettier-ignore
    const hand = J('leftHand');
    const back = s.m.limb(hand, hand.clone().add(V(0.09, 0, 0)), [0, 1, 0], /^leftHand$/, 0.16);
    const glove = s.plate('leftHand', back, { t: [-0.1, 0.8], a: 0, half: [50, 64, 40], lift: 0.007, ridge: 0.008, tip: [0, 0.14] }, PLUM, s.trim); // prettier-ignore
    s.gem('leftHand', glove(0, 0.5, 0.006), [0.014, 0.007, 0.009]);

    yield;
    // Hips of a wasp: long cases at the sides, as petals.
    const belt = s.belt();
    s.plate('belt', belt, { t: [0.62, 0.3], a: 0, half: [179.5, 179.5, 179.5], lift: 0.008 }, s.dark, s.trim, 30); // prettier-ignore
    s.gem('belt', belt.at(0.44, 0, 0.02), [0.02, 0.03, 0.014]);
    const thigh = s.thigh();
    yield;
    for (const [a, l, e, c] of [
      [-150, 0.016, 0.5, PLUM],
      [-34, 0.012, 0.3, PLUM],
      [-64, 0.02, 0.42, s.plate_],
      [-118, 0.026, 0.56, s.plate_],
      [-92, 0.036, 0.66, PLUM],
    ] as const) {
      // prettier-ignore
      const f = s.plate('leftTasset', thigh, { t: [-0.1, e], a, half: [15, 25, 5], lift: l, ridge: 0.014, swell: [0, 0.012, 0.03], tip: [0, 0.14] }, c, s.trim); // prettier-ignore
      s.vein(
        'leftTasset',
        f,
        [
          [0, 0.2],
          [0, 0.95],
        ],
        0.0035,
      );
    }
    s.claws(0.085, 0.01, s.trim);
    const shin = s.hock(0.68, 0.1);
    const g = s.plate('leftShin', shin, { t: [-0.02, 0.95], a: 0, half: [50, 84, 24], lift: 0.008, ridge: 0.018, tip: [0.2, 0.2] }, s.plate_, s.trim, 10); // prettier-ignore
    s.vein(
      'leftShin',
      g,
      [
        [0, 0.12],
        [0.16, 0.36],
        [0, 0.95],
      ],
      0.0035,
    );
    yield;
    // Feet of two nails, that hardly touch the ground.
    const an = J('leftFoot');
    const low0 = V(an.x, 0, an.z);
    yield;
    s.put('leftFoot', yield* s.flesh(low0, [[[0, an.y + 0.03, -0.03], [0, 0.07, 0.035], 0.03, 0.03, 0.02]], 0.007, undefined, false), s.plate_); // prettier-ignore
    yield;
    for (const [x, z, y] of [[-0.03, 0.14, 0], [0.034, 0.13, 0], [0, -0.1, 0]] as const)
      s.put('leftFoot', s.horn([V(x * 0.4, 0.075, z > 0 ? 0.03 : 0), V(x, 0.075, z * 0.55), V(x * 1.4, y + 0.004, z)].map((p) => p.add(low0)), (t) => 0.021 * (1 - t) ** 0.6 + 0.0005, 6, 12), z > 0 ? s.trim : PLUM); // prettier-ignore
    yield;
    for (const [t, l] of [[0.2, 0.09], [0.36, 0.07], [0.5, 0.05]] as const)
      s.put('leftShin', s.feather(shin.at(t, 180, 0.012), V(0, 0.5 * l, -0.95 * l), 0.015, 0, 0.5), PLUM); // prettier-ignore
  },
  drapes(m) {
    const s = new Smith(null!, m, TONES);
    const belt = s.belt();
    const [floor, top] = [s.J('leftFoot').y, s.J('hips').y + 0.03];
    return [
      {
        bone: 'hips',
        threads: 9,
        joints: 4,
        cols: 36,
        paint: tissue({ fall: [[0, '#1a0f28'], [0.45, '#4d1f73'], [0.8, '#26643f'], [1, '#0f2a20']], edge: points(7, 0.32, 0.04), hem: [['#0f1a18', 34], ['#a4f23c', 11]], sides: true, motif: scales }), // prettier-ignore
        f: (u, v) => {
          const a = MathUtils.lerp(84, 276, u);
          const p = belt.at(0, a, 0.014 + v * (0.22 + 0.02 * Math.cos(u * 44)));
          p.y = top - v * (top - floor) * 0.84;
          return p;
        },
      },
    ];
  },
  chains(m): Chain[] {
    const s = new Smith(null!, m, TONES);
    // Out of the back of the hips, down, and up over her head.
    const h = s.J('hips').add(V(0, 0.03, -0.1));
    const way: [number, number][] = [[0, 0], [-0.06, -0.12], [-0.05, -0.26], [0.04, -0.39], [0.18, -0.48], [0.33, -0.52], [0.48, -0.52], [0.62, -0.49], [0.75, -0.43], [0.86, -0.35], [0.94, -0.26], [0.98, -0.16], [0.97, -0.07], [0.91, 0.02]]; // prettier-ignore
    const at = way.map(([y, z]) => h.clone().add(V(0, y, z)));
    return [
      {
        bone: 'hips',
        at,
        give: { k: 9, g: 0, d: 0.3, most: 0.985 },
        piece: (i): [BufferGeometry, Paint][] => {
          const [a, b] = [at[i], at[i + 1]];
          const k = 1 - i / (LINKS + 3);
          if (i === LINKS - 1) {
            const d = b.clone().sub(a);
            const side = V(0, -d.z, d.y);
            const sting = [a.clone(), a.clone().addScaledVector(d, 0.7).addScaledVector(side, 0.28), a.clone().addScaledVector(d, 1.7).addScaledVector(side, 0.05), a.clone().addScaledVector(d, 2.3).addScaledVector(side, -0.75)]; // prettier-ignore
            return [
              [s.horn(sting, (t) => 0.044 * Math.sin(Math.PI * Math.min(1, 0.22 + t * 0.62)) ** 1.1 * (1 - t) ** 0.55 + 0.0006, 8, 18), s.glow], // prettier-ignore
              [s.horn(sting.slice(0, 2), (t) => 0.043 * (1 - t * 0.5), 8, 6), s.plate_],
            ];
          }
          const [p, q] = [a.clone().lerp(b, -0.12), a.clone().lerp(b, 1.12)];
          const out: [BufferGeometry, Paint][] = [
            [s.horn([p, a.clone().lerp(b, 0.5), q], (t) => k * (0.026 + 0.026 * (1 - t) ** 0.6), 8, 6), i % 2 ? PLUM : s.plate_], // prettier-ignore
            [s.horn([a.clone().lerp(b, -0.02), a.clone().lerp(b, 0.1)], () => k * 0.05, 8, 2), i % 2 ? s.trim : s.glow], // prettier-ignore
          ];
          // Barbs along its back.
          const d = b.clone().sub(a).normalize();
          const up = V(0, d.z, -d.y).multiplyScalar(i < 3 ? 1 : 1);
          out.push([s.feather(a.clone().lerp(b, 0.2).addScaledVector(up, k * 0.035), up.clone().multiplyScalar(0.075 * k).addScaledVector(d, -0.02), 0.018 * k, 0, 0.6), s.trim]); // prettier-ignore
          return out;
        },
      },
      ...[1, -1].map((x) => sickle(s, x)),
    ];
  },
  lights(m) {
    const s = new Smith(null!, m, TONES);
    const out = [];
    for (const k of [1, -1]) {
      const side = k > 0 ? 'left' : 'right';
      for (const [name, long, wide, a0, back] of [
        ['Wing', 0.86, 0.23, 34, 0.32],
        ['Tail', 0.66, 0.2, -8, 0.24],
      ] as const) {
        // prettier-ignore
        const from = root(m, side + name);
        const a = MathUtils.degToRad(a0);
        const g = panel(
          (u, v) => {
            // Narrow at the root, round at the tip, with the front edge nearly straight.
            const w = wide * Math.sin(Math.PI * Math.min(1, 0.06 + u * 0.93) ** 1.35) ** 0.62;
            const [x, y] = [u * long, (0.18 - v) * w * (1 + 0.15 * u)];
            return [from.x + k * (Math.cos(a) * x - Math.sin(a) * y), from.y + Math.sin(a) * x + Math.cos(a) * y, from.z - u * back - 0.04 * Math.sin(u * 3) * v]; // prettier-ignore
          },
          22,
          8,
        );
        out.push(glass(side + name, g, 'veneno'));
      }
      const h = s.J('leftHand');
      out.push(tongue(side + 'Hand', [V(k * (h.x + 0.05), h.y, h.z), V(k * (h.x + 0.1), h.y + 0.05, h.z), V(k * (h.x + 0.02), h.y + 0.05, h.z - 0.2)], 0.05, 'veneno', { pace: 0.6 })); // prettier-ignore
    }
    return out;
  },
  live(seats, t, heat) {
    for (const [name, k, lag] of [
      ['leftWing', 1, 0],
      ['rightWing', -1, 0],
      ['leftTail', 1, 1.2],
      ['rightTail', -1, 1.2],
    ] as const) {
      // prettier-ignore
      const o = seats[name];
      if (!o) continue;
      const beat = Math.sin(t * 2.1 - lag) * 0.09 + Math.sin(t * 46 - lag) * 0.2 * heat;
      o.bone.rotation.set(0, k * (beat - 0.1 + heat * 0.25), k * beat * 0.7);
    }
  },
};
/** Two more arms, folded over her shoulders, that end in a sickle. */
function sickle(s: Smith, x: number): Chain {
  const from = s.J('upperChest').add(V(0, 0.09, -0.1));
  const at = [V(0.05, 0, 0), V(0.27, 0.14, -0.17), V(0.42, 0.38, -0.02), V(0.36, 0.05, 0.34)].map((p) => p.multiply(V(x, 1, 1)).add(from)); // prettier-ignore
  return {
    bone: 'upperChest',
    at,
    give: { k: 12, g: 0, d: 0.35, most: 0.99 },
    piece: (i): [BufferGeometry, Paint][] => {
      const [a, b] = [at[i], at[i + 1]];
      const d = b.clone().sub(a);
      if (i < 2) {
        const w = i ? 0.024 : 0.032;
        return [
          [s.horn([a, a.clone().lerp(b, 0.5).add(V(0.02 * x, 0, -0.02)), b], (t) => w * (0.75 + 0.5 * Math.sin(Math.PI * t) ** 0.7), 8, 12), i ? PLUM : s.plate_], // prettier-ignore
          [s.ball(b, [0.03, 0.03, 0.03]), s.trim],
        ];
      }
      const blade = [a.clone(), a.clone().addScaledVector(d, 0.45).add(V(0.02 * x, 0.1, 0.03)), a.clone().addScaledVector(d, 1.1)]; // prettier-ignore
      const out: [BufferGeometry, Paint][] = [
        [s.horn(blade, (t) => 0.05 * (1 - t) ** 0.6 * (0.55 + 0.9 * Math.sin(Math.PI * Math.min(1, t + 0.25))) + 0.0005, 6, 22, 0.28), s.plate_], // prettier-ignore
        [s.horn(blade.map((p) => p.clone().add(V(0, -0.016, -0.02))), (t) => 0.034 * (1 - t) ** 0.6 + 0.0005, 5, 22, 0.24), s.glow], // prettier-ignore
      ];
      for (const t of [0.25, 0.4, 0.55, 0.7])
        out.push([s.feather(a.clone().addScaledVector(d, t).add(V(0, 0.03, 0)), V(0, -0.075 * (1.2 - t), -0.05), 0.011, 0, 0.5), s.trim]); // prettier-ignore
      return out;
    },
  };
}
function root(m: Mould, name: string): Vector3 {
  const k = name.startsWith('left') ? 1 : -1;
  return m.joint('upperChest').add(V(k * 0.035, name.endsWith('Wing') ? 0.05 : -0.03, -0.12));
}
function scales(g: CanvasRenderingContext2D, w: number, h: number) {
  g.lineWidth = 2.5;
  for (let r = 0; r < 16; r++)
    for (let i = 0; i <= 14; i++) {
      g.strokeStyle = `rgba(160,240,90,${0.05 + 0.02 * r})`;
      g.beginPath();
      g.arc(((i + (r % 2) / 2) * w) / 14, r * h * 0.06, w / 27, 0, Math.PI);
      g.stroke();
    }
}
