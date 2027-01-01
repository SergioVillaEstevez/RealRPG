import { BufferGeometry, CylinderGeometry, MathUtils, Vector3 } from 'three';
import { tongue } from './guise-light';
import type { Paint } from './kit';
import { Chain, Drape, Mould, thorn } from './plate';
import { NAILS, Row, Smith, V, Warrior } from './smith';
import { part } from './takes';
import { chance, points, tissue } from './tissue';

/** The wolf that runs ahead of its own thunder: ears, claws, and the drums of the storm. */
const TONES = { plate: '#273163', dark: '#12152e', trim: '#f0c44a', glow: '#ffe45c' };
const DRUMS = 7;
const hub = (m: Mould) => m.joint('upperChest').add(V(0, 0.06, -0.24));
const spot = (m: Mould, i: number) => {
  const a = MathUtils.degToRad(-120 + (240 * i) / (DRUMS - 1));
  return hub(m).add(V(Math.sin(a) * 0.47, Math.cos(a) * 0.47, 0));
};
const WHITE: Paint = { color: '#e9ecf8', metal: 0.8 };

export const ZHAREK: Warrior = {
  id: 'zharek',
  name: 'Zharek',
  title: 'Colmillo del Trueno',
  element: 'rayo',
  // prettier-ignore
  look: { body: 'a', hair: 0, hairColor: '#f6f1df', skin: '#151a38', aura: '#ffe14d', kit: { face: 2, suit: 2, hair: 0 } },
  suit: ['#22348f', '#c9d6ff'],
  glow: '#ffd93d',
  hide: 4,
  guard: 'dual-guard',
  // prettier-ignore
  blows: [
    part('dual-lunge', 0.18, 0.38, 1.2, 1.7, { at: 0.18 }),
    part('dual-cross', 0.12, 0.33, 1.2, 1.7, { at: 0.18 }),
    part('dual-fury', 0.1, 0.36, 1.6, 1.9, { at: 0.2 }),
    part('dual-spin', 0.05, 0.32, 1.9, 2.6, { at: 0.2 }),
    part('dual-leap', 0.5, 1.5, 2.5, 1.4, { at: 0.75, free: true, way: 0.25 }),
  ],
  size: 1.1,
  // prettier-ignore
  build: {
    arm: [[0, 1.45], [0.5, 1.3], [1, 1.05], [1.4, 1.35], [2, 1.35], [3, 1.45]],
    leg: [[0, 1.3], [0.5, 1.3], [1, 1.0, -0.035], [1.3, 1.15, 0.045], [1.72, 0.75, 0.12], [2, 0.9, 0.035]],
    trunk: [[0, 1.05, 1.1], [0.3, 0.98, 1], [0.76, 1.35, 1.5], [1, 1.5, 1.5]],
    broad: 0.05, reach: 1.1, high: 1.0, hunch: 0.28, head: 1.24,
  },
  // prettier-ignore
  seats: [
    ...NAILS,
    { name: 'wheel', bone: 'upperChest', at: hub },
    ...Array.from({ length: DRUMS }, (_, i) => ({ name: 'orbit' + i, bone: 'upperChest', at: (m: Mould) => spot(m, i) })),
  ],
  *forge(rig, m) {
    const s = new Smith(rig, m, TONES);
    const { J } = s;
    yield;
    // Head of a wolf.
    const face = J('head').add(V(0, 0.0, 0.07));
    const at = (x: number, y: number, z: number) => V(x, y, z).add(face);
    const navy: Paint = { color: '#27336f', glow: 0.06 };
    const pale: Paint = { color: '#dfe4f6', glow: 0.06 };
    yield;
    s.put('helm', yield* s.flesh(face, [
      [[0, 0.15, -0.05], [0, 0.155, 0.03], 0.086, 0.074, 0.03],
      [[0, 0.12, 0.05], [0, 0.092, 0.2], 0.056, 0.03, 0.035],
      [[0.03, 0.18, 0.075], [0.066, 0.178, 0.03], 0.021, 0.024, 0.02],
      [[0.055, 0.105, 0.03], [0.03, 0.085, 0.11], 0.04, 0.026, 0.025],
      [[0.024, 0.074, 0.18], [0.03, 0.072, 0.09], 0.02, 0.022, 0.014],
      [[0.037, 0.143, 0.098], [0.066, 0.156, 0.068], 0.013, 0.011, 0.008, { dig: true }],
    ], 0.0065), navy); // prettier-ignore
    yield;
    s.put('helm', yield* s.flesh(face, [[[0, 0.108, 0.226], [0.012, 0.107, 0.222], 0.015, 0.012, 0.01]], 0.0045), { color: '#0b0c18', metal: 0.5 }); // prettier-ignore
    yield;
    // Its jaw, open.
    s.put('helm', yield* s.flesh(face, [
      [[0, 0.0, 0.17], [0.03, 0.035, 0.05], 0.019, 0.026, 0.02],
      [[0.03, 0.035, 0.05], [0.06, 0.08, -0.02], 0.026, 0.034, 0.02],
    ], 0.0065), pale); // prettier-ignore
    s.put('helm', s.ball(at(0, 0.048, 0.085), [0.03, 0.026, 0.07]), { color: '#e6a21c', glow: 0.5, ink: false }); // prettier-ignore
    const fang: Paint = { color: '#f6f2e4', metal: 0.3 };
    yield;
    for (const [x, z, l, w] of [
      [0.022, 0.198, -0.046, 0.008],
      [0.033, 0.168, -0.02, 0.006],
      [0.036, 0.145, -0.024, 0.0065],
      [0.04, 0.12, -0.02, 0.006],
      [0.008, 0.21, -0.016, 0.005],
    ] as const)
      // prettier-ignore
      s.both('helm', thorn(at(x, 0.068, z), V(0, l * 0.5, 0.006), V(0, l, -0.002), w, 0.8), fang);
    yield;
    for (const [x, z, l, w] of [[0.016, 0.166, 0.038, 0.007], [0.024, 0.138, 0.017, 0.005], [0.029, 0.112, 0.02, 0.0055]] as const) // prettier-ignore
      s.both('helm', thorn(at(x, 0.012 + (0.17 - z) * 0.2, z), V(0, l * 0.5, 0.006), V(0, l, 0), w, 0.8), fang); // prettier-ignore
    s.eye(at(0.031, 0.132, 0.121), at(0.08, 0.172, 0.068), 0.0155);
    yield;
    // Ears of a hunter, with the light inside.
    s.both(
      'helm',
      s.feather(at(0.058, 0.205, -0.03), V(0.06, 0.24, -0.09), 0.05, 0.12, 0.45),
      navy,
    );
    s.both('helm', s.feather(at(0.062, 0.215, -0.008), V(0.05, 0.175, -0.06), 0.027, 0.12, 0.35), s.glow); // prettier-ignore
    yield;
    // A plate of gold down the muzzle.
    s.put('helm', s.shard(at(0, 0.262, 0.03), at(0, 0.128, 0.2), 0.021, 4, 0.35, 0.8), s.trim);
    s.gem('helm', at(0, 0.215, 0.105), [0.011, 0.02, 0.012]);
    s.both('helm', s.feather(at(0.022, 0.21, 0.085), V(0.09, 0.075, -0.12), 0.015, 0, 0.5), s.trim);
    yield;
    // Cheeks, and a mane that stands on end down to the shoulders.
    const tuft = (seat: string, p: Vector3, way: Vector3, w: number, i: number, both = true) => {
      const paint = i % 9 === 0 ? { color: '#ffcf3a', glow: 0.12 } : i % 3 ? navy : pale;
      if (both) s.both(seat, s.feather(p, way, w, 0.2, 0.5), paint);
      else s.put(seat, s.feather(p, way, w, 0.2, 0.5), paint);
    };
    yield;
    for (let i = 0; i < 46; i++) {
      yield;
      const row = Math.floor(i / 12);
      const a = MathUtils.lerp(12, 150, (i % 12) / 11) + row * 5;
      const r = MathUtils.degToRad(a);
      const p = at(Math.sin(r) * 0.088, 0.15 + Math.cos(r) * 0.095, -0.012 - row * 0.038);
      const l = 0.09 + 0.05 * chance(i) + row * 0.018;
      tuft('helm', p, V(Math.sin(r) * 0.75, Math.cos(r) * 0.8, -0.85).multiplyScalar(l), 0.026, i);
    }
    const nape = J('neck');
    yield;
    for (let i = 0; i < 150; i++) {
      yield;
      const [row, k] = [Math.floor(i / 30), (i % 30) / 30];
      const a = (k + row * 0.017) * Math.PI * 2;
      const front = Math.max(0, Math.cos(a));
      const r = 0.1 + row * 0.03;
      const p = nape.clone().add(V(Math.sin(a) * r * 1.25, 0.085 - row * 0.034 - front * row * 0.022, Math.cos(a) * r * 0.95 + 0.01)); // prettier-ignore
      const l = 0.11 + 0.06 * chance(i + 9);
      tuft('breast', p, V(Math.sin(a) * 0.75, -0.35 - 0.6 * front, Math.cos(a) * 0.7 - 0.1).multiplyScalar(l), 0.027, i, false); // prettier-ignore
    }

    yield;
    // Light armour, crossed by a bolt.
    const trunk = s.trunk();
    const [low, top] = [s.up('chest'), s.up('upperChest')];
    const front = s.plate('breast', trunk, { t: [0.9, low + 0.02], a: 0, half: [40, 70, 30], lift: 0.009, ridge: 0.018, swell: [0.002, 0.008, 0], tip: [-0.14, 0.16] }, s.plate_, s.trim, 16); // prettier-ignore
    s.vein(
      'breast',
      front,
      [
        [-0.52, 0.12],
        [0.06, 0.42],
        [-0.14, 0.52],
        [0.3, 0.94],
      ],
      0.009,
    );
    s.plate('breast', trunk, { t: [0.94, low], a: 180, half: [44, 68, 30], lift: 0.009, ridge: 0.012, tip: [0, 0.14] }, s.plate_, s.trim, 10); // prettier-ignore
    yield;
    for (const x of [-1, 1]) {
      const f = s.plate('breast', trunk, { t: [0.86, top - 0.02], a: x * 58, half: [14, 24, 12], lift: 0.022, ridge: 0.006, tip: [0.02, 0.08] }, WHITE, s.trim); // prettier-ignore
      s.vein(
        'breast',
        f,
        [
          [0, 0.2],
          [0, 0.85],
        ],
        0.003,
      );
      s.plate('waist', trunk, { t: [low - 0.02, 0.1], a: x * 42, half: [22, 26, 14], lift: 0.008, ridge: 0.008, tip: [0.02, 0.06] }, s.dark, s.trim); // prettier-ignore
    }
    yield;
    // Shoulders: three fins each, thrown back as if by the wind.
    const arm = s.arm();
    yield;
    for (const [i, up] of [
      [1, 0.012],
      [0, 0.028],
    ] as const) {
      const f = s.plate('leftPauldron', arm, { t: [-0.22 + i * 0.24, 0.24 + i * 0.22], a: 0, half: [56, 88, 46], lift: up, ridge: 0.022, swell: [0, 0.014, 0.002], tip: [0.02, 0.12] }, i ? WHITE : s.plate_, s.trim, 10); // prettier-ignore
      if (i) continue;
      s.vein(
        'leftPauldron',
        f,
        [
          [-0.5, 0.6],
          [-0.08, 0.36],
          [0.05, 0.62],
          [0.5, 0.4],
        ],
        0.005,
      );
      for (const [k, l] of [[-0.5, 0.2], [0, 0.25], [0.45, 0.18]] as const)
        s.put('leftPauldron', s.feather(f(k, 0.4, -0.008), V(0.42 * l, 0.5 * l, -0.85 * l), 0.03, 0.2, 0.4), k ? s.plate_ : s.trim); // prettier-ignore
    }
    yield;
    // Forearms, and claws of pure current.
    const fore = s.fore();
    const cuff = s.plate('leftFore', fore, { t: [0.12, 1.02], a: 0, half: [60, 92, 60], lift: 0.01, ridge: 0.018, swell: [0, 0.006, 0.01], tip: [0.12, 0.14] }, s.plate_, s.trim, 10); // prettier-ignore
    s.plate('leftFore', fore, { t: [0.3, 0.98], a: 180, half: [60, 80, 60], lift: 0.008 }, s.dark, s.trim); // prettier-ignore
    s.vein(
      'leftFore',
      cuff,
      [
        [-0.3, 0.12],
        [0.14, 0.44],
        [-0.1, 0.52],
        [0.2, 0.92],
      ],
      0.005,
    );
    yield;
    for (const [t, l] of [[0.2, 0.17], [0.42, 0.13]] as const)
      s.put('leftFore', s.feather(fore.at(t, 180, 0.014), V(-0.8 * l, 0.1 * l, -0.7 * l), 0.024, 0, 0.45), s.trim); // prettier-ignore
    const hand = J('leftHand');
    const back = s.m.limb(hand, hand.clone().add(V(0.1, 0, 0)), [0, 1, 0], /^leftHand$/, 0.16);
    const glove = s.plate('leftHand', back, { t: [-0.1, 0.85], a: 0, half: [50, 64, 46], lift: 0.008, ridge: 0.008, tip: [0, 0.1] }, s.plate_, s.trim); // prettier-ignore
    s.claws(0.16, 0.015, s.glow);
    yield;
    // Belt with a drum for a buckle, and leaves at the sides.
    const belt = s.belt();
    s.plate('belt', belt, { t: [0.5, 0.05], a: 0, half: [179.5, 179.5, 179.5], lift: 0.009 }, s.dark, s.trim, 30); // prettier-ignore
    const drum = belt.at(0.26, 0, 0.018);
    s.put('belt', new CylinderGeometry(0.04, 0.046, 0.02, 20).rotateX(Math.PI / 2).translate(drum.x, drum.y, drum.z), s.trim); // prettier-ignore
    yield;
    for (const g of comma(drum.x, drum.y, drum.z + 0.013, 0.03)) s.put('belt', g, s.glow);
    const thigh = s.thigh();
    yield;
    for (const [a, l, e, c] of [
      [-120, 0.014, 0.34, s.dark],
      [-52, 0.014, 0.3, s.dark],
      [-86, 0.026, 0.42, s.plate_],
    ] as const) {
      // prettier-ignore
      const f = s.plate('leftTasset', thigh, { t: [-0.08, e], a, half: [24, 28, 8], lift: l, ridge: 0.016, tip: [0, 0.14] }, c, s.trim); // prettier-ignore
      s.vein(
        'leftTasset',
        f,
        [
          [-0.1, 0.2],
          [0.12, 0.5],
          [-0.05, 0.92],
        ],
        0.0035,
      );
    }
    const shin = s.hock(0.7, 0.115);
    const g = s.plate('leftShin', shin, { t: [-0.02, 0.9], a: 0, half: [50, 82, 30], lift: 0.012, ridge: 0.02, tip: [0.16, 0.18] }, s.plate_, s.trim, 10); // prettier-ignore
    s.vein(
      'leftShin',
      g,
      [
        [0, 0.1],
        [-0.18, 0.42],
        [0.1, 0.52],
        [0, 0.95],
      ],
      0.005,
    );
    yield;
    // Fur where there is no plate.
    const fur = (r: number, i: number) => ((i * 3 + r) % 8 === 0 ? pale : navy);
    s.coat('leftThigh', s.thigh(), [0.1, 0.98], 6, 15, 0.1, 0.027, fur);
    yield;
    s.coat('leftShin', shin, [0.05, 0.95], 4, 11, 0.08, 0.021, fur);
    yield;
    s.coat('leftArm', s.arm(), [0.0, 1.0], 6, 12, 0.09, 0.024, fur);
    yield;
    s.coat('leftFore', s.fore(), [-0.05, 0.3], 2, 12, 0.09, 0.022, fur);
    yield;
    // Paws.
    const an = J('leftFoot');
    const low0 = V(an.x + 0.005, 0, an.z);
    yield;
    s.put('leftFoot', yield* s.flesh(low0, [
      [[0, an.y + 0.02, -0.035], [0, 0.055, 0.05], 0.042, 0.05, 0.03],
      ...[-0.05, -0.017, 0.017, 0.05].map((x): Row => [[x * 0.8, 0.045, 0.08], [x * 1.1, 0.03, 0.135 - Math.abs(x) * 0.5], 0.028, 0.025, 0.014]),
    ], 0.0075, undefined, false), navy); // prettier-ignore
    yield;
    for (const x of [-0.055, -0.019, 0.019, 0.055])
      s.put('leftFoot', thorn(V(x, 0.036, 0.152 - Math.abs(x) * 0.5).add(low0), V(0, 0.012, 0.025), V(0, -0.028, 0.055), 0.0085, 0.7), s.glow); // prettier-ignore
    yield;
    // Small wings at the ankles.
    for (const [t, l] of [[0.5, 0.2], [0.62, 0.16], [0.74, 0.12]] as const)
      for (const a of [-130, 130])
        s.put('leftShin', s.feather(shin.at(t, a, 0.008), V(-0.0022 * a * l, 0.55 * l, -0.85 * l), 0.02, 0, 0.35), a > 0 ? s.trim : WHITE); // prettier-ignore

    yield;
    // The drums, in a wheel of gold behind him.
    const c = hub(m);
    s.put(
      'wheel',
      s.arc(c, 0.47, -132, 132, () => 0.0065, 5),
      s.trim,
    );
    s.put('wheel', s.arc(c.clone().add(V(0, 0, 0.004)), 0.405, -118, 118, (t) => 0.005 * Math.sin(Math.PI * t), 4), s.glow); // prettier-ignore
    yield;
    for (let i = 0; i < DRUMS; i++) {
      yield;
      const p = spot(m, i);
      const [r, name] = [i % 2 ? 0.066 : 0.082, 'orbit' + i];
      const disc = (r: number, d: number, z: number) => new CylinderGeometry(r, r, d, 24).rotateX(Math.PI / 2).translate(p.x, p.y, p.z + z); // prettier-ignore
      s.put(name, disc(r, 0.05, 0), s.dark);
      for (const z of [-0.022, 0.022]) s.put(name, disc(r * 1.09, 0.014, z), s.trim);
      s.put(name, disc(r * 0.9, 0.004, 0.03), { color: '#f2ecd8', glow: 0.1 });
      for (const g of comma(p.x, p.y, p.z + 0.034, r * 0.66)) s.put(name, g, { color: '#ffb400', glow: 0.9, ink: false }); // prettier-ignore
    }
    function comma(x: number, y: number, z: number, r: number) {
      return [0, 1, 2].map((i) => {
        const at = (k: number, q: number) => {
          const a = (i / 3 + k) * Math.PI * 2;
          return V(x + Math.sin(a) * r * q, y + Math.cos(a) * r * q, z);
        };
        return s.horn([at(0, 0.42), at(0.07, 0.66), at(0.17, 0.86), at(0.28, 0.98)], (t) => r * 0.27 * (1 - t) ** 0.8, 6, 8, 0.25); // prettier-ignore
      });
    }
  },
  drapes(m) {
    const s = new Smith(null!, m, TONES);
    const n = s.J('neck');
    const tail = (k: number, long: number): Drape => ({
      bone: 'upperChest',
      threads: 3,
      joints: 9,
      cols: 8,
      give: { k: 0.75, g: 0.42, d: 0.22, most: 0.8 },
      paint: tissue({ fall: [[0, '#f0c24a'], [0.5, '#e0a236'], [0.82, '#c97b30'], [1, '#ffe6a0']], edge: points(3, 0.12, 0.03), hem: [['#fff6c8', 40], ['#273163', 14]], sides: true, folds: 8 }), // prettier-ignore
      f: (u, v) => V(n.x + k * (0.03 + v * 0.2) + (u - 0.5) * (0.1 + 0.07 * v), n.y - 0.01 - v * long * 0.78, n.z - 0.075 - v * long * 0.62), // prettier-ignore
    });
    const belt = s.belt();
    const [floor, top] = [s.J('leftFoot').y, s.J('hips').y + 0.02];
    const coat = (k: number): Drape => ({
      bone: 'hips',
      threads: 6,
      joints: 5,
      cols: 20,
      paint: tissue({ fall: [[0, '#1b2250'], [0.6, '#27327a'], [1, '#141838']], edge: (x) => (k > 0 ? x : 1 - x) * 0.5 + points(4, 0.09)(x), hem: [['#f0c44a', 30], ['#141838', 12]], sides: true, folds: 12 }), // prettier-ignore
      f: (u, v) => {
        const a = k > 0 ? MathUtils.lerp(176, 64, u) : MathUtils.lerp(296, 184, u);
        const p = belt.at(0.1, a, 0.02 + v * 0.16);
        p.y = top - v * (top - floor) * 0.92;
        return p;
      },
    });
    return [tail(1, 1.25), tail(-1, 1.02), coat(1), coat(-1)];
  },
  chains(m): Chain[] {
    const s = new Smith(null!, m, TONES);
    // The tail: up, and as thick as fur makes it.
    const h = s.J('hips').add(V(0, 0.02, -0.12));
    const way = [[0, 0], [0.02, -0.1], [0.08, -0.19], [0.17, -0.26], [0.27, -0.31], [0.38, -0.33], [0.49, -0.32], [0.59, -0.28]]; // prettier-ignore
    const at = way.map(([y, z]) => h.clone().add(V(0, y, z)));
    return [
      {
        bone: 'hips',
        at,
        give: { k: 5, g: 0.05, d: 0.25, most: 0.96 },
        piece: (i) => {
          const [a, d] = [at[i], at[i + 1].clone().sub(at[i])];
          const thick = [0.02, 0.035, 0.05, 0.058, 0.055, 0.045, 0.03][i];
          const up = V(0, -d.z, d.y).normalize();
          return Array.from({ length: 16 }, (_, k): [BufferGeometry, Paint] => {
            const r = ((k + (i % 2) / 2) / 8) * Math.PI * 2;
            const out = V(Math.cos(r), 0, 0).addScaledVector(up, Math.sin(r));
            const from = a.clone().addScaledVector(d, k < 8 ? 0 : 0.5).addScaledVector(out, thick * 0.7); // prettier-ignore
            const to = d
              .clone()
              .multiplyScalar(1.5)
              .addScaledVector(out, thick * 1.1);
            return [s.feather(from, to, 0.03, 0, 0.5), i > 4 || k % 5 === 0 ? { color: '#ffcf3a', glow: 0.12 } : { color: k % 3 ? '#27336f' : '#dfe4f6', glow: 0.06 }]; // prettier-ignore
          });
        },
      },
    ];
  },
  lights(m) {
    const s = new Smith(null!, m, TONES);
    const how = { thin: 0.17, wave: 0 };
    const out = [];
    for (let i = 0; i < DRUMS - 1; i++)
      out.push(tongue('wheel', [spot(m, i), spot(m, i).lerp(spot(m, i + 1), 0.5).add(V(0, 0, 0.05)), spot(m, i + 1)], 0.075, 'rayo', how)); // prettier-ignore
    const fore = s.fore();
    const shin = s.shin();
    for (const k of [1, -1]) {
      const [side, on] = [k > 0 ? 'left' : 'right', V(k, 1, 1)];
      out.push(tongue(side + 'Fore', [fore.at(0.1, 20, 0.05), fore.at(0.6, 0, 0.05), fore.at(1.7, 10, 0.03)].map((p) => p.multiply(on)), 0.07, 'rayo', how)); // prettier-ignore
      out.push(tongue(side + 'Shin', [shin.at(0.1, -50, 0.05), shin.at(0.5, -100, 0.07), shin.at(0.95, -60, 0.05)].map((p) => p.multiply(on)), 0.06, 'rayo', how)); // prettier-ignore
    }
    return out;
  },
  live(seats, t, heat) {
    for (let i = 0; i < DRUMS; i++) {
      const o = seats['orbit' + i];
      if (!o) continue;
      // Each one is struck in its turn.
      const hit = Math.max(0, 1 - ((t * 1.6 + i / DRUMS) % 1) * 7);
      o.bone.scale.setScalar(1 + hit * (0.08 + 0.2 * heat));
      o.bone.rotation.z = Math.sin(t * 0.8 + i) * 0.2;
    }
  },
};
