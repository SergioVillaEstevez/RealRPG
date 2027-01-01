import { CatmullRomCurve3, MathUtils } from 'three';
import { drawn, plane, tongue } from './guise-light';
import type { Paint } from './kit';
import type { Drape, Mould } from './plate';
import { NAILS, Smith, V, Warrior } from './smith';
import { part } from './takes';
import { chance, flake, points, tissue } from './tissue';

/** The one that holds back the winter: a crown of ice, a moon behind her and a train of snow. */
const TONES = { plate: '#c3d6ee', dark: '#33507f', trim: '#eef5ff', glow: '#7fe4ff' };
const ORBIT = 6;
const moon = (m: Mould) => m.joint('upperChest').add(V(0, 0.24, -0.24));
const ICE: Paint = { color: '#8fd2f7', metal: 1 };
const SNOW: Paint = { color: '#e2ecfa', glow: 0.08 };

export const NIVARA: Warrior = {
  id: 'nivara',
  name: 'Nivara',
  title: 'Luna de Invierno',
  element: 'hielo',
  // prettier-ignore
  look: { body: 'a', hair: 0, hairColor: '#e4efff', skin: '#22335c', aura: '#6fdcff', kit: { face: 2, suit: 2, hair: 0 } },
  suit: ['#1b3f8f', '#6fc0ff'],
  glow: '#6fdcff',
  hide: 3,
  guard: 'idle-subtle',
  // prettier-ignore
  blows: [
    part('wave', 0.2, 0.6, 1.7, 1.25, { at: 0.36 }),
    part('crescent-spin', 0.06, 0.5, 1.45, 1.2, { at: 0.38 }),
    part('staff-swing', 0.2, 0.74, 1.6, 1.2, { at: 0.42 }),
    part('rise', 0.05, 0.86, 1.55, 0.75, { at: 0.75 }),
  ],
  size: 1.06,
  // prettier-ignore
  build: {
    arm: [[0, 1.05], [0.5, 0.85], [1, 0.72], [1.4, 0.95], [2, 0.95], [3, 1.15]],
    leg: [[0, 1.15], [0.6, 1.05], [1, 0.85, -0.02], [1.25, 0.95, 0.045], [1.7, 0.62, 0.1], [2, 0.7, 0.03]],
    trunk: [[0, 1, 1], [0.35, 0.8, 0.9], [0.78, 1.12, 1.3], [1, 1.1, 1.15]],
    broad: 0.015, reach: 1.08, high: 1.1, hunch: 0.1, head: 1.22,
  },
  // prettier-ignore
  seats: [
    ...NAILS,
    { name: 'moon', bone: 'upperChest', at: moon },
    ...Array.from({ length: ORBIT }, (_, i) => ({ name: 'orbit' + i, bone: 'upperChest', at: (m: Mould) => place(m, i) })),
  ],
  *forge(rig, m) {
    const s = new Smith(rig, m, TONES);
    const { J } = s;
    yield;
    // The skull of a deer, carved in ice, that looks down on everybody.
    const face = J('head').add(V(0, 0.03, 0.02));
    const at = (x: number, y: number, z: number) => V(x, y, z).add(face);
    yield;
    s.put('helm', yield* s.flesh(face, [
      [[0, 0.15, -0.04], [0, 0.155, 0.04], 0.074, 0.066],
      [[0, 0.135, 0.06], [0, 0.03, 0.215], 0.05, 0.027, 0.03],
      [[0.03, 0.1, 0.05], [0.03, 0.055, 0.13], 0.034, 0.018, 0.02],
      [[0.026, 0.185, 0.07], [0.064, 0.158, 0.035], 0.018, 0.02, 0.018],
      [[0, 0.17, 0.09], [0, 0.085, 0.195], 0.012, 0.01, 0.02],
      [[0.05, 0.132, 0.083], [0.066, 0.138, 0.05], 0.021, 0.018, 0.008, { dig: true }],
      [[0.013, 0.036, 0.243], [0.02, 0.062, 0.205], 0.009, 0.005, 0.006, { dig: true }],
      [[0.036, 0.09, 0.12], [0.03, 0.062, 0.165], 0.007, 0.006, 0.012, { dig: true }],
    ], 0.0062), s.plate_); // prettier-ignore
    yield;
    s.put('helm', yield* s.flesh(face, [
      [[0, -0.008, 0.185], [0.045, 0.06, 0.02], 0.016, 0.022, 0.02],
      [[0.045, 0.06, 0.02], [0.055, 0.11, 0.0], 0.022, 0.02, 0.02],
    ], 0.0062), s.dark); // prettier-ignore
    s.eye(at(0.036, 0.117, 0.09), at(0.072, 0.147, 0.05), 0.0165);
    yield;
    // Marks of light down its brow.
    s.put('helm', s.shard(at(0, 0.225, 0.08), at(0, 0.12, 0.172), 0.011, 4, 0.4), s.glow);
    yield;
    // Ears like leaves.
    s.both(
      'helm',
      s.feather(at(0.065, 0.17, -0.02), V(0.16, 0.035, -0.05), 0.036, 0.25, 0.4),
      s.dark,
    );
    s.both(
      'helm',
      s.feather(at(0.075, 0.173, -0.008), V(0.12, 0.03, -0.035), 0.02, 0.25, 0.4),
      ICE,
    );
    yield;
    // Antlers: a branch, and what grows out of it.
    const branch = [V(0.035, 0.21, 0.01), V(0.1, 0.32, -0.05), V(0.22, 0.42, -0.08), V(0.31, 0.55, -0.03), V(0.29, 0.7, 0.05)].map((p) => p.add(face)); // prettier-ignore
    s.both('helm', s.horn(branch, (t) => 0.021 * (1 - t) ** 0.55 * (1 + 0.12 * Math.cos(t * 60)) + 0.001, 6, 36), s.plate_); // prettier-ignore
    const beam = new CatmullRomCurve3(branch);
    yield;
    for (const [t, x, y, z, w] of [
      [0.08, 0.02, 0.09, 0.13, 0.014],
      [0.3, -0.03, 0.17, 0.05, 0.016],
      [0.46, 0.13, 0.09, 0.02, 0.013],
      [0.62, -0.05, 0.17, 0.02, 0.015],
      [0.74, 0.11, 0.1, 0.0, 0.012],
      [0.86, -0.07, 0.1, 0.02, 0.01],
    ] as const) {
      // prettier-ignore
      const from = beam.getPointAt(t);
      const to = from.clone().add(V(x, y, z));
      s.both('helm', s.horn([from, from.clone().lerp(to, 0.5).add(V(x * 0.25, -y * 0.12, z * 0.2)), to], (k) => w * (1 - k) ** 0.7 + 0.0006, 6, 12), s.plate_); // prettier-ignore
      s.both('helm', s.shard(from.clone().lerp(to, 0.72), to.clone().add(V(x, y, z).multiplyScalar(0.16)), w * 0.85, 5, 0.35), s.glow); // prettier-ignore
    }
    yield;
    // Drops of ice hang from them.
    for (const [t, l] of [
      [0.36, 0.05],
      [0.55, 0.075],
      [0.7, 0.05],
    ] as const) {
      const from = beam.getPointAt(t).add(V(0, -0.045, 0));
      s.both('helm', s.shard(from, from.clone().add(V(0, -l, 0)), 0.009, 5), ICE);
    }

    yield;
    // A breastplate as thin as frost, with the collar open.
    const trunk = s.trunk();
    const [low, top] = [s.up('chest'), s.up('upperChest')];
    const front = s.plate('breast', trunk, { t: [0.72, low - 0.02], a: 0, half: [58, 80, 34], lift: 0.008, ridge: 0.012, swell: [0, 0.006, 0], tip: [-0.1, 0.18] }, s.plate_, s.trim, 16); // prettier-ignore
    yield;
    for (const x of [-1, 1]) {
      s.vein('breast', front, [[x * 0.06, 0.95], [x * 0.2, 0.6], [x * 0.5, 0.4], [x * 0.86, 0.36]], 0.003); // prettier-ignore
      s.vein(
        'breast',
        front,
        [
          [x * 0.04, 0.6],
          [x * 0.16, 0.36],
          [x * 0.4, 0.2],
        ],
        0.003,
      );
    }
    s.gem('breast', front(0, 0.2, 0.012), [0.016, 0.026, 0.012]);
    s.plate('breast', trunk, { t: [0.78, low], a: 180, half: [40, 78, 30], lift: 0.008, ridge: 0.008, tip: [-0.1, 0.16] }, s.plate_, s.trim, 10); // prettier-ignore
    yield;
    for (const a of [0, 180])
      for (const i of [0, 1])
        s.plate(i ? 'waist' : 'belly', trunk, { t: [low + 0.02 - i * 0.12, low - 0.14 - i * 0.13], a, half: [a ? 60 : 40, a ? 56 : 36, 26], lift: 0.006 - i * 0.001, ridge: 0.006, tip: [0, 0.08] }, i ? s.plate_ : s.dark, s.trim); // prettier-ignore
    yield;
    // A mane of white fur, from the nape to the chest.
    const neck = J('neck');
    const rows = 7;
    yield;
    for (let i = 0; i < 40 * rows; i++) {
      yield;
      const row = Math.floor(i / 40);
      const a = MathUtils.degToRad(((i % 40) + (row % 2) / 2) * 9 + ((i * 7) % 5));
      const k = row / (rows - 1);
      const front = Math.max(0, Math.cos(a));
      const r = MathUtils.lerp(0.07, 0.175, k);
      const y =
        MathUtils.lerp(0.11, -0.05 - 0.09 * front * k, k) - 0.02 * Math.abs(Math.cos(a)) * k;
      const from = neck.clone().add(V(Math.sin(a) * r * 1.15, y, Math.cos(a) * r * 0.86 + 0.012));
      const l = 0.07 + 0.03 * chance(i) + 0.03 * front * k;
      const way = V(Math.sin(a) * 0.7, -0.62 - 0.5 * front, Math.cos(a) * 0.62).multiplyScalar(l);
      s.put('breast', s.feather(from, way, 0.025, 0.4, 0.6), row % 3 === 1 || i % 7 === 3 ? { color: '#b9d6f5', glow: 0.06 } : SNOW); // prettier-ignore
    }
    yield;
    // On one shoulder the ice has grown.
    const arm = s.arm();
    const cap = s.plate('leftPauldron', arm, { t: [-0.1, 0.42], a: 0, half: [60, 86, 40], lift: 0.02, ridge: 0.02, swell: [0, 0.012, 0], tip: [0, 0.16] }, s.plate_, s.trim, 10); // prettier-ignore
    s.vein(
      'leftPauldron',
      cap,
      [
        [-0.4, 0.5],
        [0, 0.8],
        [0.4, 0.5],
      ],
      0.003,
    );
    yield;
    for (const [k, v, l, w] of [
      [-0.5, 0.35, 0.13, 0.02],
      [-0.18, 0.3, 0.22, 0.028],
      [0.12, 0.34, 0.3, 0.032],
      [0.4, 0.4, 0.19, 0.025],
      [0.62, 0.5, 0.11, 0.018],
    ] as const) {
      // prettier-ignore
      const from = cap(k, v, -0.012);
      s.put('leftPauldron', s.shard(from, from.clone().add(V(0.42 * l, 0.9 * l, -k * 0.6 * l)), w, 6, 0.3), k === 0.12 ? s.plate_ : ICE, true); // prettier-ignore
    }
    yield;
    // Forearms and hands.
    const fore = s.fore();
    const cuff = s.plate('leftFore', fore, { t: [0.55, 1.02], a: 0, half: [80, 98, 60], lift: 0.007, ridge: 0.012, tip: [0.16, 0.12] }, s.plate_, s.trim); // prettier-ignore
    s.vein(
      'leftFore',
      cuff,
      [
        [0, 0.1],
        [0.2, 0.5],
        [0, 0.95],
      ],
      0.003,
    );
    s.gem('leftFore', cuff(0, 0.4, 0.008), [0.014, 0.008, 0.009]);
    yield;
    // Belt: a clasp of ice, with leaves over the hips.
    const belt = s.belt();
    s.plate('belt', belt, { t: [0.52, 0.2], a: 0, half: [179.5, 179.5, 179.5], lift: 0.008 }, s.plate_, s.trim, 30); // prettier-ignore
    yield;
    for (const a of [-20, 0, 20]) {
      const from = belt.at(0.5, a, 0.016);
      s.put('belt', s.shard(from.clone().add(V(0, 0.05, 0)), from.clone().add(V(a * 0.0012, -0.13 + Math.abs(a) * 0.002, 0.012)), a ? 0.015 : 0.021, 6), a ? s.trim : ICE); // prettier-ignore
    }
    const thigh = s.thigh();
    yield;
    for (const [a, l, e] of [[-60, 0.016, 0.24], [-96, 0.022, 0.32]] as const)
      s.vein('leftTasset', s.plate('leftTasset', thigh, { t: [-0.08, e], a, half: [22, 27, 10], lift: l, ridge: 0.014, tip: [0, 0.14] }, s.plate_, s.trim), [[0, 0.2], [0, 0.95]], 0.003); // prettier-ignore
    s.claws(0.06, 0.009, ICE);
    yield;
    // Shins with thorns of ice, and hooves.
    const shin = s.hock();
    const g = s.plate('leftShin', shin, { t: [-0.02, 0.95], a: 0, half: [50, 84, 40], lift: 0.009, ridge: 0.016, tip: [0.16, 0.2] }, s.plate_, s.trim, 10); // prettier-ignore
    s.vein(
      'leftShin',
      g,
      [
        [0, 0.12],
        [0.14, 0.4],
        [0, 0.94],
      ],
      0.003,
    );
    yield;
    for (const [t, l] of [
      [0.3, 0.12],
      [0.45, 0.1],
      [0.6, 0.075],
    ] as const) {
      const from = shin.at(t, 180, -0.004);
      s.put(
        'leftShin',
        s.shard(from, from.clone().add(V(0.01, 0.75 * l, -0.7 * l)), 0.015, 5),
        ICE,
      );
    }
    const an = J('leftFoot');
    const low0 = V(an.x, 0, an.z);
    yield;
    s.put('leftFoot', yield* s.flesh(low0, [
      [[0, an.y + 0.03, -0.03], [0, 0.085, 0.03], 0.032, 0.034, 0.02],
    ], 0.007, undefined, false), s.dark); // prettier-ignore
    yield;
    for (const k of [-1, 1])
      s.put('leftFoot', yield* s.flesh(low0, [
        [[k * 0.018, 0.09, 0.03], [k * 0.03, 0.026, 0.085], 0.026, 0.03, 0.01, { flat: V(1.35, 1, 1) }],
        [[k * 0.024, 0.0, 0.06], [k * 0.024, -0.02, 0.06], 0.012, 0.012, 0.004, { dig: true }],
      ], 0.006, undefined, false), s.plate_); // prettier-ignore
    yield;
    for (let i = 0; i < 16; i++) {
      yield;
      const a = (i / 16) * Math.PI * 2;
      s.put('leftFoot', s.feather(V(Math.sin(a) * 0.03, 0.135, Math.cos(a) * 0.03 - 0.005).add(low0), V(Math.sin(a) * 0.035, -0.07, Math.cos(a) * 0.035), 0.014, 0.3, 0.5), SNOW); // prettier-ignore
    }

    yield;
    // The moon: a sickle of ice, with thorns along its back.
    const c = moon(m);
    s.put('moon', s.arc(c, 0.33, -200, 60, (t) => 0.052 * Math.sin(Math.PI * t) ** 0.8 + 0.001, 4, 0.5), s.plate_); // prettier-ignore
    s.put('moon', s.arc(c.clone().add(V(0, 0, 0.012)), 0.3, -176, 36, (t) => 0.006 * Math.sin(Math.PI * t), 4), s.glow); // prettier-ignore
    yield;
    for (let i = 0; i < 13; i++) {
      yield;
      const a = MathUtils.degToRad(-172 + i * 17);
      const l = 0.05 + 0.1 * Math.sin((Math.PI * i) / 12) * (i % 2 ? 0.5 : 1);
      const way = V(Math.sin(a), Math.cos(a), 0);
      s.put('moon', s.shard(c.clone().addScaledVector(way, 0.345), c.clone().addScaledVector(way, 0.36 + l), 0.014, 5, 0.3), i % 2 ? s.plate_ : ICE); // prettier-ignore
    }
    yield;
    for (let i = 0; i < ORBIT; i++) {
      yield;
      const at = place(m, i);
      s.put('orbit' + i, s.shard(at.clone().add(V(0, -0.045, 0)), at.clone().add(V(0, 0.07, 0)), 0.018, 6, 0.4, 1), i % 2 ? ICE : s.plate_); // prettier-ignore
    }
  },
  drapes(m) {
    const s = new Smith(null!, m, TONES);
    const belt = s.belt();
    const [floor, top] = [s.J('leftFoot').y - 0.09, s.J('hips').y + 0.035];
    const skirt = (from: number, to: number, long: number, flare: number, lift: number, paint: Drape['paint']): Drape => ({ bone: 'hips', threads: 10, joints: 5, cols: 40, paint, f: (u, v) => { // prettier-ignore
      const a = MathUtils.lerp(from, to, u);
      const p = belt.at(-Math.min(1, v * 3), a, lift + v ** 1.15 * (flare + 0.028 * Math.cos(u * 52)));
      // Longer behind.
      p.y = top - v * (top - floor) * MathUtils.lerp(long * 0.8, long, Math.sin(u * Math.PI));
      return p;
    } }); // prettier-ignore
    const snow = (n: number) => (g: CanvasRenderingContext2D, w: number, h: number) => {
      for (let i = 0; i < n; i++) flake(g, ((i * 0.618) % 1) * w, h * (0.42 + ((i * 0.37) % 0.5)), 16 + ((i * 7) % 4) * 9, i % 3 ? 'rgba(235,248,255,.75)' : 'rgba(150,215,255,.8)'); // prettier-ignore
    };
    return [
      skirt(-15, 15, 0.7, 0.05, 0.02, tissue({ fall: [[0, '#eef5ff'], [0.5, '#a9cbf3'], [1, '#345aa8']], edge: (x) => Math.abs(x * 2 - 1) * 0.3, hem: [['#dff3ff', 60], ['#7cc6f2', 24]], sides: true, folds: 8, motif: (g, w, h) => flake(g, w / 2, h * 0.55, 90, 'rgba(235,248,255,.9)') })), // prettier-ignore
      skirt(62, 298, 1.0, 0.34, 0.012, tissue({ fall: [[0, '#eef5ff'], [0.35, '#c3dbf6'], [0.7, '#5a8fd6'], [1, '#27448c']], edge: points(13, 0.07, 0.05), hem: [['#dff3ff', 26], ['#7cc6f2', 10]], sides: true, motif: snow(26) })), // prettier-ignore
      skirt(74, 286, 0.6, 0.24, 0.03, tissue({ fall: [[0, '#ffffff'], [0.5, '#eaf3ff'], [1, '#b8d6f6']], edge: points(9, 0.2, 0.05), hem: [['#8fc4ee', 24], ['#ffffff', 9]], sides: true, motif: snow(10) })), // prettier-ignore
    ];
  },
  lights(m) {
    const s = new Smith(null!, m, TONES);
    const c = moon(m);
    const seal = drawn(
      'moon',
      plane(c.clone().add(V(0, 0, -0.02)), 0.74),
      'hielo',
      [640, 640],
      (g, w) => {
        // prettier-ignore
        g.translate(w / 2, w / 2);
        g.lineCap = 'round';
        g.shadowColor = '#58c8ff';
        g.shadowBlur = 6;
        flake(g, 0, 0, w * 0.4, 'rgba(120,200,240,.2)');
        g.strokeStyle = 'rgba(120,200,240,.2)';
        for (const [r, l] of [
          [0.44, 3],
          [0.415, 1.5],
          [0.2, 2],
        ] as const) {
          g.lineWidth = l;
          g.beginPath();
          g.arc(0, 0, w * r, 0, 7);
          g.stroke();
        }
      },
    );
    const hand = s.J('leftHand');
    const cold = [1, -1].map((k) => tongue((k > 0 ? 'left' : 'right') + 'Hand', [V(k * (hand.x + 0.03), hand.y - 0.01, hand.z), V(k * (hand.x + 0.1), hand.y + 0.03, hand.z - 0.04), V(k * (hand.x + 0.1), hand.y + 0.02, hand.z - 0.2)], 0.05, 'hielo', { pace: 0.5 })); // prettier-ignore
    return [seal, ...cold];
  },
  live(seats, t, heat) {
    const o = seats['moon'];
    if (o) {
      o.bone.rotation.z = Math.sin(t * 0.5) * 0.12 + heat * 0.5;
      o.bone.position.copy(o.home);
      o.bone.position.y += Math.sin(t * 1.1) * 0.008;
    }
    for (let i = 0; i < ORBIT; i++) {
      const p = seats['orbit' + i];
      if (!p) continue;
      p.bone.position.copy(p.home);
      p.bone.position.y += Math.sin(t * 1.3 + i * 2) * 0.03;
      p.bone.rotation.y = t * 0.9 + i;
    }
  },
};
function place(m: Mould, i: number) {
  const [x, y, z] = [[0.42, -0.1, 0.02], [0.36, -0.42, 0.16], [0.5, 0.2, -0.06], [-0.42, -0.02, 0.06], [-0.38, -0.36, -0.06], [-0.48, 0.28, -0.02]][i]; // prettier-ignore
  return m.joint('upperChest').add(V(x, y, z));
}
