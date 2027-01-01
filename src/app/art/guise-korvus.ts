import { MathUtils } from 'three';
import { tongue } from './guise-light';
import type { Paint, Rig } from './kit';
import type { Drape, Mould } from './plate';
import { NAILS, Smith, V, Warrior } from './smith';
import { part } from './takes';
import { chance, tissue } from './tissue';

/** The one that comes for what is left: a raven of smoke that keeps a heart between bare ribs. */
const TONES = { plate: '#3b2c70', dark: '#17102e', trim: '#a68fe6', glow: '#a855ff' };
const INK: Paint = { color: '#251b45', metal: 0.4 };
const DUSK: Paint = { color: '#5a3da6', metal: 0.4 };
const BONE: Paint = { color: '#cfc4b4', metal: 0.35 };
const FLOCK = 7;
const place = (m: Mould, i: number) => {
  const a = (i / FLOCK) * Math.PI * 2 + 0.3;
  return m.joint('upperChest').add(V(Math.sin(a) * (0.62 + 0.1 * chance(i)), -0.25 + 0.75 * chance(i + 3), Math.cos(a) * 0.45 - 0.1)); // prettier-ignore
};

export const KORVUS: Warrior = {
  id: 'korvus',
  name: 'Korvus',
  title: 'Rey de la Medianoche',
  element: 'sombra',
  // prettier-ignore
  look: { body: 'a', hair: 0, hairColor: '#15111f', skin: '#15111f', aura: '#a24dff', kit: { face: 2, suit: 2, hair: 0 } },
  suit: ['#120d24', '#6b46c8'],
  glow: '#a24dff',
  hide: 7,
  guard: 'great-guard',
  // prettier-ignore
  blows: [
    part('great-across', 0.2, 0.6, 1.9, 1.3, { at: 0.36, both: true }),
    part('great-spin', 0.22, 0.72, 2, 1.35, { at: 0.42, both: true }),
    part('great-cleave', 0.38, 0.74, 1.8, 1.2, { at: 0.36, both: true }),
    part('great-leap', 0.3, 1.02, 2.5, 1.2, { at: 0.7, both: true }),
  ],
  size: 1.15,
  // prettier-ignore
  build: {
    arm: [[0, 1.05], [0.5, 0.95], [1, 0.85], [1.5, 1.0], [2, 0.95], [3, 1.4]],
    leg: [[0, 1.3], [0.5, 1.2], [1, 0.8, -0.03], [1.25, 0.8, 0.05], [1.7, 0.5, 0.12], [2, 0.6, 0.03]],
    trunk: [[0, 0.95, 0.95], [0.3, 0.72, 0.75], [0.76, 1.2, 1.35], [1, 1.35, 1.35]],
    broad: 0.04, reach: 1.14, high: 1.1, hunch: 0.3, head: 1.24,
  },
  // prettier-ignore
  seats: [
    ...NAILS,
    ...Array.from({ length: FLOCK }, (_, i) => ({ name: 'orbit' + i, bone: 'upperChest', at: (m: Mould) => place(m, i) })),
  ],
  *forge(rig, m) {
    const s = new Smith(rig, m, TONES);
    const { J } = s;
    const face = J('head').add(V(0, 0.0, 0.09));
    const at = (x: number, y: number, z: number) => V(x, y, z).add(face);
    yield;
    // Head of a raven, of bone from the eyes to the tip of the beak.
    s.put('helm', yield* s.flesh(face, [
      [[0, 0.15, -0.06], [0, 0.155, 0.02], 0.086, 0.074, 0.03],
      [[0.03, 0.175, 0.055], [0.06, 0.165, 0.01], 0.022, 0.024, 0.02],
    ], 0.007), INK); // prettier-ignore
    yield;
    s.put('helm', yield* s.flesh(face, [
      [[0, 0.145, 0.05], [0, 0.128, 0.17], 0.056, 0.037, 0.03, { flat: V(1.15, 1, 1) }],
      [[0, 0.128, 0.17], [0, 0.098, 0.29], 0.037, 0.022, 0.03, { flat: V(1.25, 1, 1) }],
      [[0, 0.098, 0.29], [0, 0.045, 0.355], 0.022, 0.005, 0.02],
      [[0.018, 0.182, 0.07], [0.05, 0.17, 0.045], 0.015, 0.014, 0.014],
      [[0.044, 0.146, 0.078], [0.06, 0.155, 0.05], 0.014, 0.012, 0.008, { dig: true }],
      [[0, 0.07, 0.04], [0, 0.078, 0.31], 0.024, 0.006, 0.01, { dig: true, flat: V(0.4, 1, 1) }],
    ], 0.006), BONE); // prettier-ignore
    yield;
    s.put('helm', yield* s.flesh(face, [
      [[0.012, 0.062, 0.05], [0, 0.056, 0.2], 0.026, 0.017, 0.02],
      [[0, 0.056, 0.2], [0, 0.046, 0.285], 0.017, 0.004, 0.02],
    ], 0.006), DUSK); // prettier-ignore
    s.put('helm', s.shard(at(0, 0.075, 0.03), at(0, 0.066, 0.27), 0.022, 6, 0.3), s.glow);
    s.eye(at(0.034, 0.138, 0.1), at(0.075, 0.17, 0.048), 0.0165);
    s.both('helm', s.gemAt(at(0.052, 0.19, 0.052), [0.006, 0.0085, 0.006]), s.glow);
    s.both('helm', s.gemAt(at(0.036, 0.206, 0.054), [0.0045, 0.0065, 0.0045]), s.glow);
    yield;
    // A crown that is also a crest.
    for (let i = 0; i < 30; i++) {
      yield;
      const row = Math.floor(i / 6);
      const a = MathUtils.degToRad(6 + (i % 6) * 17 + (row % 2) * 8);
      const p = at(Math.sin(a) * 0.075, 0.15 + Math.cos(a) * 0.082, 0.015 - row * 0.027);
      const l = 0.17 + row * 0.035 + 0.06 * chance(i);
      s.both('helm', s.feather(p, V(Math.sin(a) * 0.62, Math.cos(a) * 0.55, -0.85).multiplyScalar(l), 0.024, 0.25, 0.3), i % 4 ? INK : DUSK); // prettier-ignore
    }
    yield;
    for (const [x, l] of [
      [0.0, 0.34],
      [0.034, 0.3],
      [0.062, 0.23],
    ] as const) {
      const g = s.horn([V(0, 0, 0), V(x * 0.8, 0.5 * l, 0.02), V(x * 2.2, l, -0.07)].map((p) => p.add(at(x, 0.215 - x * 0.35, 0.025))), (t) => 0.0125 * (1 - t) ** 0.7 + 0.0005, 5, 12); // prettier-ignore
      if (x) s.both('helm', g, s.trim);
      else s.put('helm', g, s.trim);
    }

    yield;
    // A beard of feathers, that hides where the head begins.
    for (let i = 0; i < 24; i++) {
      yield;
      const [row, k] = [Math.floor(i / 8), (i % 8) / 7];
      const a = MathUtils.lerp(0.1, 2.6, k);
      const p = at(Math.sin(a) * 0.062, 0.075 - row * 0.03, Math.cos(a) * 0.06 - 0.05);
      s.both('helm', s.feather(p, V(Math.sin(a) * 0.09, -0.12 - 0.03 * chance(i), Math.cos(a) * 0.07), 0.026, 0.2, 0.3), i % 3 ? INK : DUSK); // prettier-ignore
    }

    yield;
    // Bare ribs, and the heart that he took from somebody.
    const trunk = s.trunk();
    const [low, top] = [s.up('chest'), s.up('upperChest')];
    const heart = trunk.at(top + 0.02, 0, 0.012);
    s.put('breast', s.ball(heart, [0.05, 0.062, 0.03]), s.glow);
    s.put('breast', s.horn([0.86, 0.72, 0.58, low + 0.04].map((t) => trunk.at(t, 0, 0.038)), (t) => 0.015 - 0.007 * t, 6, 12), BONE); // prettier-ignore
    yield;
    for (let i = 0; i < 5; i++) {
      yield;
      const t = 0.86 - i * 0.092;
      const w = 0.0125 - i * 0.0008;
      const rib = Array.from({ length: 9 }, (_, k) => trunk.at(t - 0.05 * Math.sin((k / 8) * Math.PI) + 0.04 * (k / 8), 4 + k * (15.5 - i * 0.8), 0.036 - 0.014 * (k / 8))); // prettier-ignore
      s.both(
        'breast',
        s.horn(rib, (k) => w * (1 - 0.45 * k), 6, 20),
        BONE,
      );
    }
    yield;
    for (let i = 0; i < 9; i++) {
      yield;
      const p = trunk.at(0.95 - i * 0.1, 180, 0.012);
      s.put(i < 5 ? 'breast' : i < 7 ? 'belly' : 'waist', s.feather(p, V(0, -0.045, -0.06), 0.021, 0.1, 0.8), BONE); // prettier-ignore
    }
    yield;
    // The mantle: feathers as long as knives, in four rows.
    const nape = J('neck');
    const wide = J('leftUpperArm').x;
    yield;
    for (let i = 0; i < 168; i++) {
      yield;
      const [row, k] = [Math.floor(i / 42), (i % 42) / 42];
      const a = (k + (row % 2) / 84) * Math.PI * 2;
      const [x, z] = [Math.sin(a), Math.cos(a)];
      // The chest stays open.
      if (z > 0.72 && row > 0) continue;
      const r = 0.085 + row * 0.04;
      const p = nape.clone().add(V(x * r * (1 + (wide / 0.2) * 0.35 * Math.abs(x)), 0.075 - row * 0.034, z * r * 0.85 - 0.005)); // prettier-ignore
      const l = 0.15 + row * 0.03 + 0.06 * chance(i);
      const way = V(x * (0.95 - row * 0.08), 0.28 - row * 0.28, z * 0.85).multiplyScalar(l);
      s.put('breast', s.feather(p, way, 0.029, 0.55, 0.22), i % 5 === 2 ? DUSK : INK);
    }
    const arm = s.arm();
    yield;
    for (let i = 0; i < 40; i++) {
      yield;
      const [row, k] = [Math.floor(i / 10), (i % 10) / 9];
      const a = -100 + 200 * k + (row % 2) * 9;
      const p = arm.at(-0.2 + row * 0.2, a, 0.012 + (3 - row) * 0.009);
      const out = arm.out(a);
      const l = 0.17 + 0.07 * chance(i) + (3 - row) * 0.014;
      s.put('leftPauldron', s.feather(p, V(0.72, -0.02, 0).addScaledVector(out, 0.75).multiplyScalar(l), 0.033, 0.1, 0.22), i % 4 === 1 ? DUSK : INK); // prettier-ignore
    }
    const skull = arm.at(0.0, -8, 0.07);
    yield;
    s.put('leftPauldron', yield* s.flesh(skull, [
      [[0, 0.035, 0], [0, 0.03, 0.02], 0.04, 0.036, 0.02],
      [[0, 0.022, 0.03], [0, -0.012, 0.115], 0.024, 0.005, 0.02],
      [[0.02, 0.036, 0.046], [0.026, 0.036, 0.03], 0.011, 0.01, 0.005, { dig: true }],
      [[-0.02, 0.036, 0.046], [-0.026, 0.036, 0.03], 0.011, 0.01, 0.005, { dig: true }],
    ], 0.006, undefined, false), BONE); // prettier-ignore

    yield;
    // Long arms, with quills at the elbows, and hands to take things away.
    const fore = s.fore();
    const cuff = s.plate('leftFore', fore, { t: [0.2, 1.0], a: 0, half: [60, 92, 50], lift: 0.01, ridge: 0.018, tip: [0.14, 0.16] }, s.plate_, s.trim); // prettier-ignore
    s.vein(
      'leftFore',
      cuff,
      [
        [0, 0.08],
        [0.24, 0.4],
        [-0.1, 0.62],
        [0, 0.95],
      ],
      0.004,
    );
    yield;
    for (let i = 0; i < 12; i++) {
      yield;
      const l = 0.24 - 0.012 * i;
      s.put('leftFore', s.feather(fore.at(0.02 + i * 0.07, 180 + (i % 3 - 1) * 16, 0.004), V(-0.45 * l, -0.1 * l, -0.95 * l), 0.024, 0.1, 0.25), i % 4 ? INK : DUSK); // prettier-ignore
    }
    s.claws(0.1, 0.0115, BONE);
    const belt = s.belt();
    s.plate('belt', belt, { t: [0.55, 0.15], a: 0, half: [179.5, 179.5, 179.5], lift: 0.01 }, s.plate_, s.trim, 30); // prettier-ignore
    s.gem('belt', belt.at(0.35, 0, 0.022), [0.02, 0.034, 0.014]);
    yield;
    // Feathers for thighs, and the feet of a bird.
    s.coat('leftThigh', s.thigh(), [0.05, 0.95], 6, 15, 0.13, 0.03, (r, i) => ((i * 5 + r) % 7 ? INK : DUSK)); // prettier-ignore
    const shin = s.hock(0.7, 0.118);
    yield;
    for (let i = 0; i < 6; i++)
      s.plate('leftShin', shin, { t: [0.16 + i * 0.14, 0.36 + i * 0.14], a: 0, half: [70, 84, 60], lift: 0.012 - i * 0.001, ridge: 0.006, tip: [0, 0.05] }, i % 2 ? s.dark : s.plate_, s.trim, 6); // prettier-ignore
    const an = J('leftFoot');
    const low0 = V(an.x, 0, an.z);
    s.put('leftFoot', s.horn([V(0, an.y + 0.06, -0.05), V(0, 0.1, 0.0), V(0, 0.05, 0.03)].map((p) => p.add(low0)), () => 0.027, 8, 8), s.plate_); // prettier-ignore
    yield;
    for (const [x, z] of [
      [-0.075, 0.14],
      [0.0, 0.18],
      [0.075, 0.13],
      [0.0, -0.12],
    ] as const) {
      const k = Math.sign(z);
      const toe = [V(0, 0.055, 0.01 * k), V(x * 0.5, 0.058, z * 0.5), V(x, 0.022, z)].map((p) => p.add(low0)); // prettier-ignore
      s.put('leftFoot', s.horn(toe, (t) => 0.021 - 0.006 * t + 0.004 * Math.cos(t * 40), 7, 16), s.plate_); // prettier-ignore
      s.put('leftFoot', s.horn([toe[2].clone(), toe[2].clone().add(V(x * 0.25, 0.012, 0.035 * k)), toe[2].clone().add(V(x * 0.4, -0.02, 0.07 * k))], (t) => 0.014 * (1 - t) ** 0.7 + 0.0004, 6, 8), BONE); // prettier-ignore
    }
    yield;
    // Feathers that he drops and never reach the ground.
    for (let i = 0; i < FLOCK; i++) {
      yield;
      const p = place(m, i);
      const l = 0.17 + 0.08 * chance(i + 1);
      s.put('orbit' + i, s.feather(p.clone().add(V(-l * 0.4, l * 0.2, 0)), V(l, -l * 0.5, 0), 0.026, 0.3, 0.2), i % 3 ? INK : DUSK); // prettier-ignore
      s.put('orbit' + i, s.feather(p.clone().add(V(-l * 0.5, l * 0.25, 0.004)), V(l * 0.9, -l * 0.45, 0), 0.0045, 0.3, 0.9), s.glow); // prettier-ignore
    }
  },
  drapes(m) {
    const s = new Smith(null!, m, TONES);
    const [sh, n, floor] = [s.J('leftUpperArm'), s.J('neck'), s.J('leftFoot').y];
    // Quills one over another, down to a torn edge.
    const quills = (g: CanvasRenderingContext2D, w: number, h: number) => {
      const [cols, rows] = [6, 9];
      for (let r = 0; r < rows; r++)
        for (let i = -1; i <= cols; i++) {
          const x = ((i + (r % 2) / 2 + 0.5) / cols) * w;
          const y = (r / rows) * h * 1.02 - h * 0.05;
          const [fw, fl] = [w / cols / 1.8, h * 0.2];
          g.beginPath();
          g.moveTo(x - fw, y);
          g.bezierCurveTo(x - fw * 1.1, y + fl * 0.6, x - fw * 0.7, y + fl * 0.8, x, y + fl);
          g.bezierCurveTo(x + fw * 0.7, y + fl * 0.8, x + fw * 1.1, y + fl * 0.6, x + fw, y);
          g.fillStyle = ['#1b1338', '#211745', '#2a1d58'][(i * 2 + r + 9) % 3];
          g.fill();
          g.strokeStyle = r > 5 ? '#8a5cf0' : '#4f38a0';
          g.lineWidth = 7;
          g.stroke();
          // The side of each one that has the light.
          g.beginPath();
          g.moveTo(x + fw * 0.15, y + fl * 0.35);
          g.quadraticCurveTo(x + fw * 0.75, y + fl * 0.6, x + fw * 0.12, y + fl * 0.88);
          g.closePath();
          g.fillStyle = r > 5 ? '#5a3da6' : '#392873';
          g.fill();
        }
    };
    const deep = (n: number) => (x: number) => {
      const i = Math.min(n - 1, Math.floor(x * n));
      const k = Math.abs((x * n - i) * 2 - 1);
      return 0.02 + 0.12 * k ** 1.6 + 0.16 * chance(i + 3) + 0.1 * Math.abs(x - 0.5);
    };
    const cape = (k: number): Drape => ({
      bone: 'upperChest',
      threads: 7,
      joints: 6,
      cols: 26,
      give: { k: 1.3, g: 0.5, d: 0.34, most: 0.82 },
      paint: tissue({ fall: [[0, '#07050c'], [1, '#1c1430']], edge: deep(9), points: 90, hem: [['#6f45c2', 12], ['#120d1e', 5]], folds: 0, motif: quills }), // prettier-ignore
      f: (u, v) => {
        const x = MathUtils.lerp(0.0, sh.x * 1.12, u);
        // Two wings at rest: they open towards the ground.
        return V(k * (x + v * (0.03 + 0.3 * u)), n.y - 0.02 - 0.06 * u - v * (n.y - floor) * 0.98, n.z - 0.15 - 0.03 * Math.cos(u * 3) - v * 0.26 + 0.07 * u * u); // prettier-ignore
      },
    });
    const belt = s.belt();
    const top = s.J('hips').y + 0.02;
    const rag = (from: number, to: number, long: number): Drape => ({
      bone: 'hips',
      threads: 6,
      joints: 4,
      cols: 24,
      paint: tissue({ fall: [[0, '#0b0813'], [1, '#231838']], edge: deep(6), points: 80, hem: [['#6f45c2', 12]], folds: 0, motif: quills }), // prettier-ignore
      f: (u, v) => {
        const p = belt.at(0, MathUtils.lerp(from, to, u), 0.014 + v * 0.12);
        p.y = top - v * (top - floor) * long;
        return p;
      },
    });
    return [cape(1), cape(-1), rag(-26, 26, 0.7), rag(60, 130, 0.72), rag(230, 300, 0.72)];
  },
  lights(m) {
    const s = new Smith(null!, m, TONES);
    const head = s.J('head').add(V(0, 0, 0.09));
    const out = [];
    for (const k of [1, -1]) {
      const side = k > 0 ? 'left' : 'right';
      // The light of his eyes stays behind him.
      out.push(tongue('helm', [V(k * 0.066, 0.158, 0.055), V(k * 0.13, 0.2, -0.05), V(k * 0.17, 0.27, -0.24)].map((p) => p.add(head)), 0.026, 'sombra', { root: 0.1 })); // prettier-ignore
      const sh = s.arm().at(0.1, 0, 0.06);
      out.push(tongue(side + 'Pauldron', [sh, sh.clone().add(V(0.03, 0.16, -0.06)), sh.clone().add(V(0.0, 0.36, -0.2))].map((p) => p.multiply(V(k, 1, 1))), 0.13, 'sombra', { pace: 0.55 })); // prettier-ignore
      const h = s.J('leftHand');
      out.push(tongue(side + 'Hand', [V(k * (h.x + 0.04), h.y, h.z), V(k * (h.x + 0.02), h.y + 0.06, h.z - 0.09), V(k * (h.x - 0.12), h.y + 0.1, h.z - 0.24)], 0.08, 'sombra', { pace: 0.6 })); // prettier-ignore
      const f = s.J('leftFoot');
      for (const [x, z] of [[0.05, 0.08], [0.02, -0.1]] as const)
        out.push(tongue(side + 'Foot', [V(k * (f.x + x), 0.02, f.z + z), V(k * (f.x + x + 0.07), 0.12, f.z + z - 0.08), V(k * (f.x + x + 0.04), 0.34, f.z + z - 0.2)], 0.12, 'sombra', { pace: 0.5 })); // prettier-ignore
    }
    return out;
  },
  live(seats, t, heat) {
    for (let i = 0; i < FLOCK; i++) {
      const o = seats['orbit' + i];
      if (!o) continue;
      // They fall in zigzag, and begin again.
      const k = (t * 0.11 + chance(i + 5)) % 1;
      o.bone.position.copy(o.home);
      o.bone.position.x += Math.sin(k * 17 + i) * 0.09 * (1 + heat);
      o.bone.position.y += 0.35 - k * 0.7;
      o.bone.scale.setScalar(Math.min(1, 7 * Math.min(k, 1 - k)));
      o.bone.rotation.set(Math.sin(k * 21 + i) * 0.7, t * 0.6 + i, Math.sin(k * 17 + i) * 0.8);
    }
  },
  wield(rig: Rig) {
    const s = new Smith(rig, null!, TONES);
    // A scythe: the pole goes a little crooked, as if it had grown.
    const pole = [V(0, -0.95, 0.02), V(0, -0.45, -0.015), V(0, 0.1, 0.01), V(0, 0.65, -0.02), V(0, 1.02, 0.03)]; // prettier-ignore
    rig.add(
      'armsR',
      s.horn(pole, (t) => 0.0165 + 0.003 * Math.sin(t * 60), 7, 60),
      INK,
    );
    for (const y of [-0.9, -0.3, 0.42, 0.9])
      rig.add(
        'armsR',
        s.horn([V(0, y, 0), V(0, y + 0.05, 0)], () => 0.025, 6, 2),
        s.trim,
      );
    rig.add('armsR', s.shard(V(0, -0.9, 0.02), V(0, -1.16, 0.02), 0.026, 4, 0.2), BONE);
    // The blade is the wing of a raven.
    const edge = [V(0, 1.0, 0.0), V(0, 1.16, 0.26), V(0, 1.1, 0.6), V(0, 0.82, 0.92)];
    rig.add(
      'armsR',
      s.horn(edge, (t) => 0.085 * (1 - t) ** 0.62 + 0.0006, 4, 26, 0.16),
      DUSK,
    );
    rig.add('armsR', s.horn(edge.map((p) => p.clone().add(V(0, -0.045, -0.02))), (t) => 0.05 * (1 - t) ** 0.62 + 0.0006, 4, 26, 0.13), s.glow); // prettier-ignore
    for (let i = 0; i < 5; i++)
      rig.add('armsR', s.feather(V(0, 1.02 + i * 0.012, -0.02 + i * 0.035), V(0, 0.2 - i * 0.012, -0.2 + i * 0.05), 0.022, 0.1, 0.25), i % 2 ? DUSK : INK); // prettier-ignore
    rig.add('armsR', s.ball(V(0, 1.02, 0.03), [0.03, 0.036, 0.036]), s.glow);
  },
};
