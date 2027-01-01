import { MathUtils, Vector3 } from 'three';
import { NAILS, Smith, V, Warrior } from './smith';
import { part } from './takes';
import { tongue } from './guise-light';
import type { Paint } from './kit';
import { Drape, Mould, thorn } from './plate';

/** The one that a volcano gave back: horns, black stone and what burns inside it. */
const TONES = { plate: '#3b2740', dark: '#1e1424', trim: '#d0782a', glow: '#ff7a24' };
const RED = '#a01c1c';
const ORBIT = 7;
const mid = (m: Mould) => m.joint('upperChest').add(V(0, 0.1, -0.2));

export const RHAZ: Warrior = {
  id: 'rhaz',
  name: 'Rhaz',
  title: 'Corazón del Volcán',
  element: 'fuego',
  // prettier-ignore
  look: { body: 'a', hair: 0, hairColor: '#ff5a1c', skin: '#241a1d', aura: '#ff6a2b', kit: { face: 2, suit: 2, hair: 0 } },
  suit: ['#2a1a26', '#4b2a35'],
  glow: '#ff6a1c',
  hide: 2,
  guard: 'great-guard',
  // prettier-ignore
  blows: [
    part('haymaker', 0.12, 0.6, 1.4, 1.05, { at: 0.42 }),
    part('great-across', 0.2, 0.6, 1.9, 1.15, { at: 0.42 }),
    part('great-cleave', 0.3, 0.74, 1.8, 1.05, { at: 0.46 }),
    part('pound', 0.32, 1.36, 2.6, 1.15, { at: 0.8, free: true, way: 0.25 }),
  ],
  size: 1.16,
  // prettier-ignore
  build: {
    arm: [[0, 1.55], [0.5, 1.45], [1, 1.35], [1.5, 1.8], [2, 1.75], [3, 1.6]],
    leg: [[0, 1.3], [0.6, 1.35], [1, 1.25], [1.5, 1.5], [2, 1.6]],
    trunk: [[0, 1.3, 1.25], [0.35, 1.25, 1.2], [0.75, 1.5, 1.5], [1, 1.75, 1.6]],
    broad: 0.09, reach: 1.16, high: 0.86, hunch: 0.26, head: 1.12,
  },
  // prettier-ignore
  seats: [...NAILS, ...Array.from({ length: ORBIT }, (_, i) => ({ name: 'orbit' + i, bone: 'upperChest', at: (m: Mould) => place(m, i) }))],
  *forge(rig, m) {
    const s = new Smith(rig, m, TONES);
    const { J } = s;
    const head = J('head');
    const cord: Paint = { color: RED };
    const gold: Paint = { color: '#c8862e', metal: 1 };
    const hot: Paint = { color: '#ff9a3a', glow: 1, ink: false };

    yield;
    // A head of stone, low between the shoulders, with a furnace behind the teeth.
    const rough = (x: number, y: number, z: number) =>
      0.005 * Math.sin(x * 61 + Math.sin(y * 43) * 2) * Math.sin(y * 57 + z * 39) + 0.003 * Math.sin(z * 97 + x * 71); // prettier-ignore
    const face = head.clone().add(V(0, -0.02, 0.09));
    yield;
    const top = yield* s.flesh(face, [
      [[0, 0.16, -0.05], [0.02, 0.16, 0.03], 0.105, 0.1],
      [[0, 0.165, 0.115], [0.088, 0.2, 0.06], 0.03, 0.034, 0.018],
      [[0.05, 0.09, 0.1], [0.1, 0.11, 0.01], 0.034, 0.036],
      [[0, 0.095, 0.12], [0.03, 0.07, 0.115], 0.03, 0.03],
      [[0, 0.13, 0.13], [0, 0.1, 0.15], 0.014, 0.022, 0.015],
      [[0.043, 0.136, 0.14], [0.074, 0.148, 0.115], 0.019, 0.013, 0.008, { dig: true }],
      [[0.012, 0.093, 0.178], [0.016, 0.1, 0.165], 0.007, 0.007, 0.005, { dig: true }],
    ], 0.0085, rough); // prettier-ignore
    s.put('helm', top, s.plate_);
    yield;
    const jaw = yield* s.flesh(face, [
      [[0, -0.045, 0.12], [0.075, 0.0, 0.06], 0.036, 0.034, 0.02],
      [[0.075, 0.0, 0.06], [0.1, 0.075, -0.02], 0.034, 0.03, 0.02],
      [[0, -0.075, 0.13], [0.02, -0.07, 0.12], 0.02, 0.022, 0.02],
    ], 0.0085, rough); // prettier-ignore
    s.put('helm', jaw, s.dark);
    s.put('helm', s.ball(face.clone().add(V(0, 0.022, 0.05)), [0.066, 0.034, 0.072]), hot);
    s.eye(face.clone().add(V(0.03, 0.126, 0.142)), face.clone().add(V(0.094, 0.164, 0.098)), 0.0165, { color: '#ffb327', glow: 1 }); // prettier-ignore
    const bone: Paint = { color: '#d9c3a0', metal: 0.3 };
    yield;
    for (const [x, y, z, l, w] of [
      [0.014, 0.05, 0.146, -0.034, 0.008],
      [0.04, 0.052, 0.138, -0.06, 0.012],
      [0.066, 0.06, 0.116, -0.036, 0.009],
      [0.026, -0.02, 0.15, 0.04, 0.009],
      [0.054, -0.008, 0.125, 0.074, 0.013],
      [0.08, 0.02, 0.085, 0.036, 0.009],
    ] as const)
      // prettier-ignore
      s.both('helm', thornOf(face.clone().add(V(x, y, z)), l, w), bone);
    yield;
    // Horns: they go out, up and in again, with their tips red hot.
    const horn = [V(0.07, 0.2, 0.03), V(0.16, 0.235, 0.05), V(0.25, 0.32, 0.03), V(0.265, 0.45, -0.01), V(0.19, 0.56, -0.02)].map((p) => p.add(face)); // prettier-ignore
    s.both('helm', s.horn(horn, (t) => 0.043 * (1 - t) ** 0.65 * (1 + 0.09 * Math.cos(t * 80)) + 0.001, 9, 48), s.plate_); // prettier-ignore
    s.both('helm', s.horn(horn.slice(2), (t) => 0.031 * (1 - t) ** 0.72 * (t < 0.3 ? 0.88 : 1.1) + 0.0005, 7, 18), hot); // prettier-ignore
    yield;
    for (const [x, y, z, a, b, c] of [[0.1, 0.13, -0.03, 0.11, 0.02, -0.06], [0.1, 0.08, -0.03, 0.09, -0.05, -0.05], [0.03, 0.24, -0.02, 0.02, 0.1, -0.07], [0.0, 0.26, 0.02, 0, 0.1, -0.03]] as const) // prettier-ignore
      s.both('helm', s.shard(face.clone().add(V(x, y, z)), face.clone().add(V(x + a, y + b, z + c)), 0.028, 5), s.dark); // prettier-ignore

    yield;
    // The heart: a crater in the chest.
    const trunk = s.trunk();
    const [c, w] = [s.up('upperChest') + 0.18, s.up('chest')];
    const eye = trunk.at(c, 0, 0.004);
    s.gem('breast', eye, [0.05, 0.064, 0.026]);
    yield;
    for (let i = 0; i < 9; i++) {
      yield;
      const a = (i / 9) * Math.PI * 2 + 0.2;
      const far = trunk.at(c + Math.cos(a) * 0.19, MathUtils.radToDeg(Math.sin(a) * 0.4), 0.004);
      const near = trunk.at(c + Math.cos(a) * 0.1, MathUtils.radToDeg(Math.sin(a) * 0.2), 0.016);
      s.put('breast', s.shard(far, near.add(V(0, 0, 0.012)), 0.034, 5, 0.4, 0.8), i % 2 ? s.dark : s.plate_); // prettier-ignore
    }
    yield;
    // Slabs over the chest and the back.
    for (const x of [-1, 1]) {
      const f = s.plate('breast', trunk, { t: [0.93, w + 0.03], a: x * 52, half: [22, 27, 16], lift: 0.022, ridge: 0.02, swell: [0, 0.012, 0], tip: [0.02, 0.08] }, s.plate_, s.trim, 8); // prettier-ignore
      s.vein(
        'breast',
        f,
        [
          [-x * 0.4, 0.2],
          [x * 0.1, 0.45],
          [-x * 0.1, 0.8],
        ],
        0.005,
      );
      s.plate('waist', trunk, { t: [w + 0.02, 0.16], a: x * 40, half: [20, 28, 14], lift: 0.014, ridge: 0.012, tip: [0.02, 0.08] }, s.dark, s.trim); // prettier-ignore
      s.plate('breast', trunk, { t: [0.98, w], a: 180 + x * 38, half: [30, 36, 20], lift: 0.02, ridge: 0.024, tip: [0, 0.1] }, s.plate_, s.trim); // prettier-ignore
    }
    yield;
    for (const [y, l] of [
      [0.93, 0.2],
      [0.74, 0.26],
      [0.55, 0.2],
      [0.38, 0.13],
    ] as const) {
      const from = trunk.at(y, 180, 0.0);
      const to = from.clone().add(V(0, 0.55 * l, -0.85 * l));
      s.put('breast', s.shard(from, to, 0.055, 6, 0.3), s.plate_);
      s.put('breast', s.shard(from.clone().lerp(to, 0.6), to.clone().lerp(from, -0.02), 0.028, 5), hot); // prettier-ignore
    }

    yield;
    // Shoulders like the mouth of a crater, the left one much bigger.
    const arm = s.arm();
    yield;
    for (const [i, up, wide] of [
      [2, 0.012, 88],
      [1, 0.024, 98],
      [0, 0.04, 106],
    ] as const) {
      // prettier-ignore
      const f = s.plate('leftPauldron', arm, { t: [-0.34 + i * 0.22, 0.22 + i * 0.2], a: 0, half: [66, wide, 60], lift: up, ridge: 0.03, swell: [0, 0.022, 0.004], tip: [0.02, 0.14] }, i === 1 ? s.dark : s.plate_, i ? s.trim : gold, 10); // prettier-ignore
      s.vein('leftPauldron', f, [[-0.62, 0.4], [-0.3, 0.7], [0, 0.55], [0.34, 0.76], [0.6, 0.42]], 0.0045); // prettier-ignore
      s.vein(
        'leftPauldron',
        f,
        [
          [-0.1, 0.1],
          [0.06, 0.3],
          [0, 0.55],
        ],
        0.004,
      );
      if (i) continue;
      for (const [k, v, l, w] of [
        [-0.62, 0.5, 0.1, 0.024],
        [-0.3, 0.42, 0.17, 0.032],
        [0.06, 0.36, 0.22, 0.036],
        [0.4, 0.44, 0.15, 0.03],
        [0.68, 0.52, 0.09, 0.022],
      ] as const) {
        // prettier-ignore
        const from = f(k, v, -0.012);
        const to = from.clone().add(V(0.35 * l, 0.95 * l, -k * 0.7 * l));
        s.put('leftPauldron', s.shard(from, to, w, 5, 0.28), s.plate_);
        s.put('leftPauldron', s.shard(from.clone().lerp(to, 0.62), to.clone().lerp(from, -0.03), w * 0.5, 5, 0.3), hot); // prettier-ignore
      }
    }
    const big = s.plate('leftPauldron', arm, { t: [-0.5, 0.1], a: -8, half: [40, 74, 46], lift: 0.075, ridge: 0.03, swell: [0, 0.02, 0], tip: [0.05, 0.1] }, s.dark, gold, 10, true); // prettier-ignore
    s.vein('leftPauldron', big, [[-0.5, 0.6], [-0.1, 0.35], [0.1, 0.7], [0.5, 0.45]], 0.005, true); // prettier-ignore
    yield;
    for (const [k, l] of [
      [-0.5, 0.2],
      [-0.05, 0.29],
      [0.42, 0.2],
    ] as const) {
      const from = big(k, 0.4, -0.01);
      const to = from.clone().add(V(0.1 * l, l, -k * l * 0.7));
      s.put('leftPauldron', s.shard(from, to, 0.04, 5, 0.25), s.plate_, true);
      s.put('leftPauldron', s.shard(from.clone().lerp(to, 0.6), to.clone().lerp(from, -0.02), 0.021, 5), hot, true); // prettier-ignore
    }

    yield;
    // Arms of a giant: stone in pieces, with fire in between.
    const fore = s.fore();
    yield;
    for (const [t0, t1, lift] of [
      [0.1, 0.5, 0.012],
      [0.42, 1.0, 0.022],
    ] as const)
      for (const a of [0, 120, 240]) {
        const f = s.plate('leftFore', fore, { t: [t0, t1], a: a + (t0 > 0.3 ? 60 : 0), half: [46, 56, 50], lift, ridge: 0.016, swell: [0, 0.012, 0.006], tip: [0.06, 0.06] }, t0 > 0.3 ? s.plate_ : s.dark, s.trim, 6); // prettier-ignore
        s.vein(
          'leftFore',
          f,
          [
            [-0.3, 0.15],
            [0.1, 0.45],
            [-0.12, 0.8],
          ],
          0.004,
        );
      }
    yield;
    for (const [t, l] of [
      [0.45, 0.1],
      [0.62, 0.14],
      [0.8, 0.11],
    ] as const) {
      const from = fore.at(t, 180 + 8, 0.02);
      const to = from.clone().add(V(-0.75 * l, -0.1 * l, -0.9 * l));
      s.put('leftFore', s.shard(from, to, 0.024, 5, 0.3), s.plate_);
    }
    const hand = J('leftHand');
    const fist = s.m.limb(hand, hand.clone().add(V(0.1, 0, 0)), [0, 1, 0], /^leftHand$/, 0.16);
    const knuckle = s.plate('leftHand', fist, { t: [-0.15, 0.9], a: 0, half: [70, 84, 64], lift: 0.01, ridge: 0.01, tip: [0, 0.1] }, s.plate_, gold); // prettier-ignore
    s.vein(
      'leftHand',
      knuckle,
      [
        [-0.4, 0.1],
        [0, 0.5],
        [0.3, 0.9],
      ],
      0.004,
    );
    s.claws(0.085, 0.017, hot);

    yield;
    // A thick rope of a temple, with the face of what he locked up in there.
    const belt = s.belt();
    yield;
    for (let n = 0; n < 2; n++) {
      const at = Array.from({ length: 41 }, (_, i) => {
        const a = (i / 40) * 360;
        const k = (i / 40) * Math.PI * 22 + n * Math.PI;
        return belt.at(0.36 + Math.cos(k) * 0.13, a, 0.02 + Math.sin(k) * 0.018);
      });
      s.put(
        'belt',
        s.horn(at, () => 0.026, 6, 150),
        n ? { color: '#c9a46a' } : cord,
      );
    }
    const mask = s.plate('belt', belt, { t: [0.95, -0.35], a: 0, half: [22, 28, 13], lift: 0.056, ridge: 0.022, tip: [-0.12, 0.2] }, s.plate_, gold, 12); // prettier-ignore
    yield;
    for (const x of [-1, 1]) {
      s.vein(
        'belt',
        mask,
        [
          [x * 0.78, 0.26],
          [x * 0.42, 0.4],
          [x * 0.18, 0.42],
        ],
        0.0075,
      );
      s.blade('belt', mask(x * 0.4, 0.06, 0), [x * 0.03, 0.03, 0.02], [x * 0.03, 0.09, 0.0], 0.012, gold); // prettier-ignore
      for (const [a, l] of [[0.5, 0.03], [0.2, 0.022]] as const)
        s.blade('belt', mask(x * a, 0.62, 0.002), [0, -0.012, 0.012], [0, -l, 0.004], 0.007, { color: '#e9d9bd', metal: 0.2 }); // prettier-ignore
    }
    yield;
    // Thighs, shins and feet.
    const thigh = s.thigh();
    yield;
    for (const [a, l, e] of [
      [-128, 0.014, 0.42],
      [-40, 0.014, 0.4],
      [-85, 0.03, 0.52],
    ] as const) {
      // prettier-ignore
      const f = s.plate('leftTasset', thigh, { t: [-0.08, e], a, half: [28, 33, 16], lift: l, ridge: 0.018, tip: [0, 0.14] }, a === -85 ? s.plate_ : s.dark, s.trim); // prettier-ignore
      s.vein(
        'leftTasset',
        f,
        [
          [-0.2, 0.2],
          [0.14, 0.5],
          [-0.1, 0.9],
        ],
        0.004,
      );
    }
    const shin = s.shin();
    const g = s.plate('leftShin', shin, { t: [-0.06, 0.92], a: 0, half: [66, 92, 62], lift: 0.012, ridge: 0.022, swell: [0.014, 0.006, 0.01], tip: [0.12, 0.06] }, s.plate_, s.trim, 12); // prettier-ignore
    s.plate('leftShin', shin, { t: [0.08, 0.9], a: 180, half: [70, 84, 60], lift: 0.012, tip: [0, 0.05] }, s.dark, s.trim); // prettier-ignore
    s.vein(
      'leftShin',
      g,
      [
        [0, 0.2],
        [-0.2, 0.42],
        [0.12, 0.62],
        [0, 0.95],
      ],
      0.0045,
    );
    const knee = g(0, 0.05, 0);
    s.put('leftShin', s.shard(knee.clone().add(V(0, -0.04, -0.01)), knee.clone().add(V(0.01, 0.13, 0.05)), 0.034, 5), s.plate_); // prettier-ignore
    yield;
    // Feet like boulders, with three toes that burn.
    const an = J('leftFoot');
    const at0 = V(an.x + 0.012, 0, an.z);
    yield;
    s.put('leftFoot', yield* s.flesh(at0, [
      [[0, 0.1, -0.01], [0, 0.055, 0.04], 0.075, 0.062, 0.03],
      [[0, 0.045, -0.05], [0, 0.045, 0.0], 0.045, 0.05, 0.03],
      [[-0.045, 0.036, 0.09], [-0.052, 0.03, 0.15], 0.038, 0.03, 0.02],
      [[0.002, 0.038, 0.1], [0.004, 0.032, 0.17], 0.04, 0.032, 0.02],
      [[0.05, 0.036, 0.08], [0.064, 0.03, 0.14], 0.038, 0.03, 0.02],
    ], 0.01, rough, false), s.plate_); // prettier-ignore
    yield;
    for (const [x, z] of [[-0.054, 0.165], [0.005, 0.185], [0.068, 0.155]] as const)
      s.put('leftFoot', s.shard(V(x, 0.04, z).add(at0), V(x * 1.15, 0.008, z + 0.075).add(at0), 0.022, 5), hot); // prettier-ignore

    yield;
    // Stones that never fell: a crown around his back.
    for (let i = 0; i < ORBIT; i++) {
      yield;
      const at = place(m, i);
      const out = at.clone().sub(mid(m)).setZ(0).normalize();
      const l = i % 2 ? 0.14 : 0.2;
      const [from, to] = [at.clone().addScaledVector(out, -l * 0.6), at.clone().addScaledVector(out, l)]; // prettier-ignore
      s.put('orbit' + i, s.shard(from, to, 0.05, 6, 0.36, 0.55), s.plate_);
      s.put('orbit' + i, s.shard(from.clone().add(V(0, 0, 0.012)).lerp(to, 0.18), to.clone().lerp(from, 0.2).add(V(0, 0, 0.012)), 0.013, 4), hot); // prettier-ignore
    }
  },
  drapes: (m) => skirts(m),
  lights(m) {
    const s = new Smith(null!, m, TONES);
    const head = s.J('head');
    const fore = s.fore();
    const out = [];
    // A mane of fire, from the brow to the back.
    for (const [x, y, z, l] of [[0, 0.24, 0.06, 0.34], [0.05, 0.22, 0.03, 0.3], [-0.05, 0.22, 0.03, 0.32], [0.08, 0.14, -0.02, 0.3], [-0.08, 0.14, -0.02, 0.28], [0.03, 0.12, -0.08, 0.36], [-0.03, 0.12, -0.08, 0.34]]) // prettier-ignore
      out.push(tongue('helm', [V(x, y, z), V(x * 1.7, y + l * 0.4, z - l * 0.45), V(x * 2, y + l * 0.9, z - l * 0.9)].map((p) => p.add(head)), 0.12, 'fuego')); // prettier-ignore
    for (const [name, k] of [
      ['left', 1],
      ['right', -1],
    ] as const) {
      const to = (p: Vector3) => p.multiply(V(k, 1, 1));
      for (const [t, a, l] of [
        [0.35, 180, 0.24],
        [0.7, 150, 0.3],
        [0.9, 200, 0.26],
      ] as const) {
        // prettier-ignore
        const from = fore.at(t, a, 0.02);
        out.push(tongue(name + 'Fore', [from, from.clone().add(V(-0.3 * l, 0.1 * l, -0.5 * l)), from.clone().add(V(-0.9 * l, 0.1 * l, -0.8 * l))].map(to), 0.07, 'fuego')); // prettier-ignore
      }
      const sh = s.arm().at(-0.2, -20, 0.05);
      out.push(tongue(name + 'Pauldron', [sh, sh.clone().add(V(0.02, 0.14, -0.05)), sh.clone().add(V(0.0, 0.34, -0.12))].map(to), 0.1, 'fuego')); // prettier-ignore
    }
    return out;
  },
  live(seats, t, heat) {
    for (let i = 0; i < ORBIT; i++) {
      const o = seats['orbit' + i];
      if (!o) continue;
      const a = Math.sin(t * 0.9 + i * 1.7);
      const out = 1 + heat * 0.18 + a * 0.03;
      o.bone.position.copy(o.home).sub(HUB).multiplyScalar(out).add(HUB);
      o.bone.rotation.set(0, a * 0.35, Math.sin(t * 0.7 + i) * 0.06);
    }
  },
};
/** A tooth, down or up. */
const thornOf = (from: Vector3, l: number, w: number) => thorn(from, V(0, l * 0.5, 0.012), V(0, l, 0.002), w, 0.8); // prettier-ignore
/** Middle of the crown, from the joint of the chest. */
const HUB = V(0, 0.1, -0.2);
function place(m: Mould, i: number) {
  const a = MathUtils.degToRad(-108 + (216 * i) / (ORBIT - 1));
  const r = 0.6 + 0.04 * (i % 2);
  return mid(m).add(V(Math.sin(a) * r, Math.cos(a) * r, 0));
}

/** Rags of a cape around the hips, burnt along the edge. */
function skirts(m: Mould): Drape[] {
  const s = new Smith(null!, m, TONES);
  const belt = s.belt();
  const floor = s.J('leftFoot').y;
  const top = s.J('hips').y + 0.02;
  const cloth = (from: number, to: number, long: number, flare: number): Drape => ({
    bone: 'hips',
    threads: 8,
    joints: 5,
    cols: 34,
    paint: burnt(from),
    f: (u, v) => {
      const a = MathUtils.lerp(from, to, u);
      const p = belt.at(0.15, a, 0.016 + v * (flare + 0.022 * Math.cos(u * 40)));
      p.y = top - v * (top - floor) * long;
      return p;
    },
  });
  return [cloth(70, 290, 0.86, 0.17), cloth(-17, 17, 0.62, 0.05)];
}
const burnt = (seed: number) => (g: CanvasRenderingContext2D, w: number, h: number) => {
  const rnd = (i: number) => Math.abs(Math.sin(i * 12.9898 + seed) * 43758.5453) % 1;
  // Torn in long strips.
  const edge = (up: number) => {
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(w, 0);
    const n = 26;
    for (let i = n; i >= 0; i--) {
      const deep = i % 2 ? 0.02 + rnd(i) * 0.1 : 0.12 + rnd(i) * 0.3;
      g.lineTo((i / n) * w, h * (1 - deep) - up);
    }
    g.closePath();
  };
  edge(0);
  const fall = g.createLinearGradient(0, 0, 0, h);
  fall.addColorStop(0, '#2a0b0c');
  fall.addColorStop(0.4, '#8a1a14');
  fall.addColorStop(0.75, '#5a100e');
  fall.addColorStop(1, '#1b0808');
  g.fillStyle = fall;
  g.fill();
  g.save();
  g.clip();
  for (let i = 0; i < 24; i++) {
    const x = ((i + 0.5) / 24) * w;
    g.strokeStyle = i % 2 ? 'rgba(255,190,150,.07)' : 'rgba(0,0,0,.3)';
    g.lineWidth = 5 + rnd(i) * 9;
    g.beginPath();
    g.moveTo(x, 0);
    g.quadraticCurveTo(x + 8 * Math.sin(i * 3), h / 2, x + 12 * Math.sin(i), h);
    g.stroke();
  }
  // Waves of gold thread.
  g.lineWidth = 4;
  g.strokeStyle = '#b9772c';
  for (let r = 0; r < 2; r++)
    for (let i = 0; i < 9; i++) {
      g.beginPath();
      for (const q of [26, 17, 8]) g.arc(((i + (r % 2) / 2) * w) / 8, h * 0.13 + r * 20, q, Math.PI, 0); // prettier-ignore
      g.stroke();
    }
  g.lineJoin = 'round';
  for (const [c, l] of [
    ['#1a0606', 40],
    ['#c02a08', 17],
    ['#ff8a10', 8],
  ] as const) {
    // prettier-ignore
    edge(0);
    g.strokeStyle = c;
    g.lineWidth = l;
    g.stroke();
  }
  g.restore();
};
