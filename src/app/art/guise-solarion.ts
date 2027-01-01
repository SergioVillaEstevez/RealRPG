import { MathUtils, TorusGeometry } from 'three';
import { drawn, plane, tongue } from './guise-light';
import type { Paint } from './kit';
import type { Drape, Mould } from './plate';
import { NAILS, Smith, V, Warrior } from './smith';
import { part } from './takes';
import { points, tissue } from './tissue';

/** An oath that put on armour: inside there is only light, and where a head should be, a sun. */
const TONES = { plate: '#e6e2ea', dark: '#8c7a68', trim: '#e6b04a', glow: '#ffcf5a' };
const GOLD: Paint = { color: '#e6b04a', metal: 1 };
const sun = (m: Mould) => m.joint('head').add(V(0, 0.17, 0.03));
const WINGS = [0, 1, 2].flatMap((i) => [`left${i}`, `right${i}`]);

export const SOLARION: Warrior = {
  id: 'solarion',
  name: 'Solarion',
  title: 'Juramento del Alba',
  element: 'luz',
  // prettier-ignore
  look: { body: 'a', hair: 0, hairColor: '#fff2b0', skin: '#ffe9b8', aura: '#fff2b0', kit: { face: 2, suit: 2, hair: 0 } },
  suit: ['#ffa62e', '#ffe9a6'],
  glow: '#ffdf8e',
  hide: 6,
  guard: 'idle-subtle',
  // prettier-ignore
  blows: [
    part('palm', 0.12, 0.46, 1.4, 1.25, { at: 0.3 }),
    part('great-spin', 0.22, 0.72, 2, 1.35, { at: 0.4 }),
    part('superman-punch', 0.14, 0.58, 1.5, 1.25, { at: 0.38, free: true, way: 0.25 }),
    part('comet', 0.2, 1.21, 1.9, 1.1, { at: 0.8, free: true, way: 0.25 }),
  ],
  size: 1.12,
  hover: 0.16,
  // prettier-ignore
  build: {
    arm: [[0, 0.9], [0.5, 0.75], [1, 0.6], [1.5, 0.75], [2, 0.7], [3, 1.1]],
    leg: [[0, 0.95], [0.6, 0.85], [1, 0.6], [1.5, 0.75], [2, 0.5]],
    trunk: [[0, 0.85, 0.85], [0.3, 0.6, 0.65], [0.76, 1.05, 1.1], [1, 0.7, 0.75]],
    broad: 0.05, reach: 1.08, high: 1.12, hunch: -0.02, head: 1.2,
  },
  // prettier-ignore
  seats: [
    ...NAILS,
    ...['sun', 'ringA', 'ringB', 'ringC'].map((name) => ({ name, bone: 'head', at: sun })),
    ...WINGS.map((name) => ({ name, bone: 'upperChest', at: (m: Mould) => root(m, name) })),
  ],
  *forge(rig, m) {
    const s = new Smith(rig, m, TONES);
    const { J } = s;
    const c = sun(m);
    yield;
    // The eye of the sun, and three rings that never stop.
    const off = (x: number, y: number, z: number) => c.clone().add(V(x, y, z));
    yield;
    // An eye in layers, each one a little more in front than the last.
    const almond = (w: number, h: number, z: number, paint: Paint) => {
      const line = [V(-w, -0.016, z), V(-w * 0.45, 0, z), V(0, 0, z), V(w * 0.45, 0, z), V(w, 0.016, z)]; // prettier-ignore
      const g = s.horn(line, (t) => h * Math.sin(Math.PI * t) ** 0.8 + 0.001, 16, 28);
      s.put('sun', g.scale(1, 1, 0.2).translate(c.x, c.y, c.z + z * 0.8), paint);
    };
    almond(0.128, 0.072, 0.0, { color: '#6b3210' });
    almond(0.104, 0.054, 0.012, { color: '#fff1cf', glow: 1, ink: false });
    s.put('sun', s.ball(off(0, 0, 0.026), [0.043, 0.046, 0.008]), { color: '#ff8a14', glow: 1, ink: false }); // prettier-ignore
    s.put('sun', s.ball(off(0, 0, 0.033), [0.0105, 0.037, 0.006]), {
      color: '#3a1406',
      ink: false,
    });
    s.put('sun', s.ball(off(0.018, 0.021, 0.036), [0.0105, 0.0105, 0.006]), { color: '#ffffff', glow: 1, ink: false }); // prettier-ignore
    yield;
    for (const [x, l] of [
      [0, 0.2],
      [0.035, 0.13],
      [0.068, 0.09],
    ] as const) {
      s.both('sun', s.shard(off(x, 0.062 - x * 0.4, 0.004), off(x * 1.9, 0.062 + l, 0.0), 0.017, 4, 0.5, 0.3), GOLD); // prettier-ignore
      if (x < 0.06) s.both('sun', s.shard(off(x, -0.06 + x * 0.4, 0.004), off(x * 1.3, -0.06 - l * 0.7, 0.0), 0.014, 4, 0.5, 0.3), GOLD); // prettier-ignore
    }
    yield;
    for (const [name, r, w] of [
      ['ringA', 0.105, 0.009],
      ['ringB', 0.152, 0.008],
      ['ringC', 0.182, 0.011],
    ] as const) {
      // prettier-ignore
      s.put(name, new TorusGeometry(r, w, 6, 56).translate(c.x, c.y, c.z), name === 'ringB' ? s.plate_ : GOLD); // prettier-ignore
      const n = name === 'ringC' ? 12 : 4;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const way = V(Math.sin(a), Math.cos(a), 0);
        const l = name === 'ringC' ? (i % 3 ? 0.055 : 0.13) : 0.03;
        s.put(name, s.shard(c.clone().addScaledVector(way, r - 0.012), c.clone().addScaledVector(way, r + l), 0.012, 4, 0.25), i % 3 ? GOLD : s.plate_); // prettier-ignore
      }
    }
    yield;
    // A collar with nothing in it but light.
    const neck = s.neck();
    yield;
    for (const x of [-1, 1]) {
      s.plate('breast', neck, { t: [-0.45, 0.7], a: x * 100, half: [66, 62, 16], lift: 0.034, swell: [0.0, 0.012, 0.045], tip: [0, 0.7], ridge: 0.01 }, s.plate_, GOLD); // prettier-ignore
      s.plate('breast', neck, { t: [-0.5, 0.25], a: x * 42, half: [36, 34, 8], lift: 0.04, swell: [0.0, 0.01, 0.03], tip: [0, 0.4], ridge: 0.008 }, GOLD, s.plate_); // prettier-ignore
    }

    yield;
    // Plates that float a finger away from what they cover.
    const trunk = s.trunk();
    const [low, top] = [s.up('chest'), s.up('upperChest')];
    const front = s.plate('breast', trunk, { t: [0.94, low + 0.03], a: 0, half: [44, 84, 30], lift: 0.022, ridge: 0.034, swell: [0.002, 0.02, 0], tip: [-0.06, 0.2] }, s.plate_, GOLD, 16); // prettier-ignore
    yield;
    for (const x of [-1, 1]) {
      const f = s.plate('breast', trunk, { t: [0.93, low + 0.16], a: x * 42, half: [10, 24, 8], lift: 0.058, ridge: 0.008, tip: [0.02, 0.1] }, GOLD, s.plate_); // prettier-ignore
      s.vein(
        'breast',
        f,
        [
          [0, 0.1],
          [0, 0.9],
        ],
        0.004,
      );
      for (const [k, l] of [[0.3, 0.16], [0.44, 0.13], [0.58, 0.1]] as const)
        s.put('breast', s.feather(front(x * 0.12, k, 0.004), V(x * 0.8 * l, 0.42 * l, 0.004), 0.013, 0.2, 0.3), GOLD); // prettier-ignore
      s.plate('waist', trunk, { t: [low - 0.04, 0.12], a: x * 56, half: [26, 26, 12], lift: 0.016, ridge: 0.01, tip: [0.02, 0.1] }, s.plate_, GOLD); // prettier-ignore
    }
    s.gem('breast', front(0, 0.42, 0.014), [0.026, 0.044, 0.016]);
    s.put(
      'breast',
      s.arc(front(0, 0.42, 0.012), 0.052, 0, 360, () => 0.0055, 5),
      GOLD,
    );
    s.plate('breast', trunk, { t: [0.97, low], a: 180, half: [44, 80, 30], lift: 0.02, ridge: 0.022, tip: [0, 0.14] }, s.plate_, GOLD, 10); // prettier-ignore
    yield;
    for (const i of [0, 1, 2])
      s.plate(i > 1 ? 'waist' : 'belly', trunk, { t: [low + 0.0 - i * 0.1, low - 0.13 - i * 0.1], a: 0, half: [26, 22 - i * 3, 5], lift: 0.014, ridge: 0.012, tip: [-0.03, 0.06] }, i % 2 ? GOLD : s.plate_, i % 2 ? s.plate_ : GOLD); // prettier-ignore
    yield;
    // Shoulders of feathers of metal.
    const arm = s.arm();
    yield;
    for (const [i, up] of [
      [2, 0.018],
      [1, 0.032],
      [0, 0.05],
    ] as const) {
      const f = s.plate('leftPauldron', arm, { t: [-0.3 + i * 0.22, 0.2 + i * 0.22], a: 0, half: [66, 96 - i * 5, 44], lift: up, ridge: 0.026, swell: [0, 0.018, 0.004], tip: [0.02, 0.16] }, i === 1 ? GOLD : s.plate_, i === 1 ? s.plate_ : GOLD, 10); // prettier-ignore
      if (i) continue;
      s.vein(
        'leftPauldron',
        f,
        [
          [-0.6, 0.5],
          [0, 0.85],
          [0.6, 0.5],
        ],
        0.004,
      );
      for (let k = 0; k < 7; k++) {
        const x = -0.75 + k * 0.25;
        const l = 0.24 - 0.1 * Math.abs(x);
        s.put('leftPauldron', s.feather(f(x, 0.3, -0.006), V(0.5 * l, 0.85 * l, -x * 0.7 * l), 0.026, 0.2, 0.3), k % 2 ? GOLD : s.plate_); // prettier-ignore
      }
    }
    const fore = s.fore();
    yield;
    for (const a of [0, 180]) {
      const f = s.plate('leftFore', fore, { t: [0.08, 0.98], a, half: [58, 78, 50], lift: 0.024, ridge: 0.018, swell: [0.012, 0, 0.012], tip: [0.12, 0.1] }, a ? GOLD : s.plate_, a ? s.plate_ : GOLD); // prettier-ignore
      s.vein(
        'leftFore',
        f,
        [
          [0, 0.1],
          [0, 0.9],
        ],
        0.0045,
      );
    }
    yield;
    for (const [t, l] of [[0.1, 0.2], [0.3, 0.16], [0.5, 0.12]] as const)
      s.put('leftFore', s.feather(fore.at(t, 180, 0.03), V(-0.75 * l, 0.1 * l, -0.7 * l), 0.022, 0, 0.35), GOLD); // prettier-ignore
    const hand = J('leftHand');
    const back = s.m.limb(hand, hand.clone().add(V(0.1, 0, 0)), [0, 1, 0], /^leftHand$/, 0.16);
    s.gem('leftHand', s.plate('leftHand', back, { t: [-0.1, 0.8], a: 0, half: [50, 70, 40], lift: 0.012, ridge: 0.01, tip: [0, 0.14] }, s.plate_, GOLD)(0, 0.5, 0.008), [0.016, 0.008, 0.011]); // prettier-ignore
    s.claws(0.045, 0.012, GOLD);

    const belt = s.belt();
    s.plate('belt', belt, { t: [0.62, 0.22], a: 0, half: [179.5, 179.5, 179.5], lift: 0.016 }, GOLD, s.plate_, 30); // prettier-ignore
    s.gem('belt', belt.at(0.42, 0, 0.03), [0.026, 0.04, 0.016]);
    const thigh = s.thigh();
    yield;
    for (const [a, l, e, g] of [[-140, 0.022, 0.5, 0], [-30, 0.02, 0.42, 0], [-58, 0.032, 0.56, 1], [-112, 0.034, 0.6, 1], [-85, 0.046, 0.7, 0]] as const) // prettier-ignore
      s.vein('leftTasset', s.plate('leftTasset', thigh, { t: [-0.1, e], a, half: [15, 24, 5], lift: l, ridge: 0.014, swell: [0, 0.01, 0.03], tip: [0, 0.16] }, g ? GOLD : s.plate_, g ? s.plate_ : GOLD), [[0, 0.2], [0, 0.95]], 0.0035); // prettier-ignore
    const shin = s.shin();
    const g = s.plate('leftShin', shin, { t: [-0.06, 0.96], a: 0, half: [56, 84, 40], lift: 0.022, ridge: 0.024, swell: [0.014, 0, 0], tip: [0.22, 0.04] }, s.plate_, GOLD, 12); // prettier-ignore
    s.plate('leftShin', shin, { t: [0.06, 0.9], a: 180, half: [50, 76, 36], lift: 0.022, tip: [0.02, 0.05] }, GOLD, s.plate_); // prettier-ignore
    s.vein(
      'leftShin',
      g,
      [
        [0, 0.1],
        [0, 0.96],
      ],
      0.005,
    );
    yield;
    for (const [t, l] of [[0.12, 0.2], [0.28, 0.16], [0.44, 0.12]] as const)
      s.put('leftShin', s.feather(shin.at(t, -95, 0.03), V(0.35 * l, 0.75 * l, -0.6 * l), 0.022, 0, 0.35), GOLD); // prettier-ignore
    yield;
    // Feet that end in a point, as those of who never treads on the ground.
    const an = J('leftFoot');
    const low0 = V(an.x, 0, an.z);
    s.put('leftFoot', s.horn([V(0, an.y + 0.03, -0.02), V(0, 0.085, 0.02), V(0, 0.04, 0.1), V(0, 0.014, 0.23)].map((p) => p.add(low0)), (t) => 0.046 * (1 - t) ** 0.55 + 0.001, 8, 16), s.plate_); // prettier-ignore
    s.put('leftFoot', s.shard(V(0, 0.07, -0.03).add(low0), V(0, 0.0, -0.075).add(low0), 0.016, 5), GOLD); // prettier-ignore

    yield;
    // Six wings made of swords.
    for (const name of WINGS.filter((n) => n.startsWith('left'))) {
      const i = +name.at(-1)!;
      const at = root(m, name);
      const n = 6;
      for (let k = 0; k < n; k++) {
        const a = MathUtils.degToRad([58, 12, -34][i] - k * [9, 8, 9][i]);
        const l = [1.02, 0.86, 0.66][i] * (1 - 0.085 * k);
        const way = V(Math.cos(a), Math.sin(a), -0.34 - 0.03 * k).normalize();
        const from = at
          .clone()
          .addScaledVector(way, 0.12 + 0.02 * k)
          .add(V(0, 0, -0.012 * k));
        const blade = s.feather(from, way.clone().multiplyScalar(l), 0.036, -0.05, 0.22);
        const line = s.feather(from.clone().addScaledVector(way, 0.05).add(V(0, 0, 0.007)), way.clone().multiplyScalar(l * 0.82), 0.0085, -0.05, 0.6); // prettier-ignore
        const hilt = s.shard(from.clone().addScaledVector(way, -0.08), from.clone().addScaledVector(way, 0.07), 0.021, 4, 0.55); // prettier-ignore
        for (const [seat, turn] of [
          [name, false],
          [name.replace('left', 'right'), true],
        ] as const) {
          // prettier-ignore
          rig.add(seat, blade, k % 2 ? { color: '#c9bfe6', metal: 0.6 } : s.plate_, {}, turn);
          rig.add(seat, line, s.glow, {}, turn);
          rig.add(seat, hilt, GOLD, {}, turn);
        }
      }
    }
  },
  drapes(m) {
    const s = new Smith(null!, m, TONES);
    const belt = s.belt();
    const [floor, top] = [s.J('leftFoot').y - 0.05, s.J('hips').y + 0.03];
    const cross = (g: CanvasRenderingContext2D, w: number, h: number) => {
      g.save();
      g.translate(w / 2, h * 0.55);
      g.strokeStyle = g.fillStyle = '#d79a2c';
      g.lineWidth = 9;
      g.beginPath();
      g.arc(0, 0, 74, 0, 7);
      g.stroke();
      for (let i = 0; i < 16; i++) {
        g.rotate(Math.PI / 8);
        g.beginPath();
        g.moveTo(-11, -88);
        g.lineTo(0, i % 2 ? -128 : -190);
        g.lineTo(11, -88);
        g.fill();
      }
      g.beginPath();
      g.arc(0, 0, 32, 0, 7);
      g.fill();
      g.restore();
    };
    const cloth = (from: number, to: number, long: number, flare: number, deep: number, motif?: typeof cross): Drape => ({ bone: 'hips', threads: 7, joints: 5, cols: 26, // prettier-ignore
      paint: tissue({ fall: [[0, '#fffaf0'], [0.55, '#f4e6cf'], [1, '#e0b57a']], edge: points(1, -deep, 0), points: 40, hem: [['#d79a2c', 44], ['#fff6e2', 22]], sides: true, folds: 12, motif }), // prettier-ignore
      f: (u, v) => {
        const p = belt.at(-0.1, MathUtils.lerp(from, to, u), 0.03 + v * (flare + 0.02 * Math.cos(u * 30))); // prettier-ignore
        p.y = top - v * (top - floor) * long;
        return p;
      },
    }); // prettier-ignore
    return [cloth(-20, 20, 0.86, 0.07, 0.0, cross), cloth(132, 228, 1.0, 0.24, 0, cross), cloth(70, 122, 0.92, 0.2, 0), cloth(238, 290, 0.92, 0.2, 0)]; // prettier-ignore
  },
  lights(m) {
    const c = sun(m);
    const seal = drawn('sun', plane(c.clone().add(V(0, 0, -0.1)), 0.95), 'luz', [720, 720], (g, w) => { // prettier-ignore
      g.translate(w / 2, w / 2);
      g.strokeStyle = g.fillStyle = 'rgba(255,214,130,.42)';
      for (const [r, l] of [[0.33, 4], [0.352, 1.5], [0.455, 2]] as const) {
        g.lineWidth = l;
        g.beginPath();
        g.arc(0, 0, w * r, 0, 7);
        g.stroke();
      }
      for (let i = 0; i < 48; i++) {
        g.rotate(Math.PI / 24);
        g.beginPath();
        g.moveTo(-(i % 4 ? 2 : 7), -w * 0.365);
        g.lineTo(0, -w * (i % 4 ? 0.41 : 0.485));
        g.lineTo(i % 4 ? 2 : 7, -w * 0.365);
        g.fill();
      }
    }, 0.95); // prettier-ignore
    // The light that comes up out of the collar.
    const n = m.joint('neck');
    const up = [-0.03, 0, 0.03].map((x) => tongue('helm', [n.clone().add(V(x, 0.02, 0)), n.clone().add(V(x * 1.6, 0.1, 0)), n.clone().add(V(x * 0.4, 0.26, 0.02))], 0.045, 'luz', { pace: 0.6 })); // prettier-ignore
    return [seal, ...up];
  },
  live(seats, t, heat) {
    const turn = (name: string, x: number, y: number, z: number) => seats[name]?.bone.rotation.set(x, y, z); // prettier-ignore
    const v = t * 0.9 + heat * 0.6;
    turn('ringA', Math.PI / 2 + Math.sin(v) * 0.5, v * 1.6, 0);
    turn('ringB', v * 1.1, 0.5, v * 0.4);
    turn('ringC', 0, Math.sin(v * 0.5) * 0.35, v * 0.35);
    const s = seats['sun'];
    if (s) s.bone.position.copy(s.home).y += Math.sin(t * 1.4) * 0.012;
    for (const name of WINGS) {
      const k = name.startsWith('left') ? 1 : -1;
      const i = +name.at(-1)!;
      const beat = Math.sin(t * 1.3 - i * 0.7) * 0.07;
      turn(name, 0, k * (0.12 - heat * 0.35 + beat * 0.6), k * (beat + heat * 0.18));
    }
  },
};
function root(m: Mould, name: string) {
  const k = name.startsWith('left') ? 1 : -1;
  return m.joint('upperChest').add(V(k * 0.05, [0.08, 0.02, -0.06][+name.at(-1)!], -0.17));
}
