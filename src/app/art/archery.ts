import { BufferGeometry, ConeGeometry, CylinderGeometry, Group, Mesh, MeshBasicMaterial, Quaternion, Vector3 } from 'three'; // prettier-ignore
import { Clip, Pose } from './actor';
import { HOPS, LONG, SLIDE } from './dances';
import type { Rig } from './kit';
import { V3 } from './kit';
import { BACK, Brief, flip, legs, LOW, LUNGE, PLANT, pose, STEP, TUCK, WIDE } from './poses';

/* ---------- the shots ---------- */
type Key = [seconds: number, body: Brief, legs: Pose, snap?: number];
/** One curve through all the poses. From `loose` on, the feet may take it wherever they want. */
const flow = (loose: number | undefined, ...keys: Key[]): Clip => ({
  keys: keys.map(([d, b, l, s]) => [d, pose(b, l), s]),
  fluid: true,
  loose,
});
const LAP = Math.PI * 2;

const DRAW: Brief = {
  t: [0, -1.1],
  h: [0, 1.0],
  al: [0, 0, 1.5],
  fl: 0,
  hl: [1.57, 0, -1.57],
  ar: [-0.2, 0, -1.5],
  fr: [-2.45, 0, 0],
  pull: 1,
};
const LOOSE: Brief = {
  t: [-0.06, -1.18],
  h: [0, 1.08],
  al: [0, 0, 1.53],
  fl: 0,
  hl: [1.57, 0, -1.57],
  ar: [0.35, 0, -1.4],
  fr: [-1.3, 0, 0],
  pull: 0,
};
/** Where each arrow comes from: over the shoulder, from the hip, or already between the fingers. */
const FETCH = {
  espalda: { ar: [-2.75, 0, -0.45], fr: -2.1, al: [-0.35, 0, 0.85], fl: -0.55, h: [0.1, 0.35] },
  cadera: { ar: [0.55, 0, -0.35], fr: -1.15, al: [-0.5, 0, 0.6], fl: -0.8, h: [0.25, 0.3] },
  dedos: { ar: [-0.95, 0, -0.7], fr: -1.75, al: [-0.2, 0, 1.15], fl: -0.35, h: [0, 0.6] },
} satisfies Record<string, Brief>;
interface Shot {
  from: keyof typeof FETCH;
  /** Legs while the arrow is looked for, drawn, let go, and after that. */
  steps: [Pose, Pose, Pose, Pose?];
  at: V3;
  /** How much it leans ahead, and to its side with the bow. */
  tilt?: number;
  cant?: number;
  /** Laps that it turns while it looks for the arrow. */
  turn?: number;
  /** Metres off the ground when it lets go. */
  hop?: number;
}
/** Looks for the arrow, puts it on the string, draws, lets go, gives, and lowers the bow. */
const shot = (o: Shot): Clip => {
  const { from, at, tilt = 0, cant = 0, turn = 0, hop = 0 } = o;
  const [a, b, c, end = c] = o.steps;
  const [x, y, z] = at;
  const far = from === 'espalda';
  const body = (k: number, lean = 0): Brief =>
    turn || lean ? { body: [lean, LAP * turn * k] } : {};
  return flow(
    hop || turn ? 0.46 : 0.42,
    // Over the shoulder is a longer way.
    [
      far ? 0.1 : 0.085,
      {
        ...FETCH[from],
        ...body(0.28),
        t: [tilt + 0.2, -0.35, cant * 0.4],
        at: [x, y * 0.6 - (hop ? 0.3 : 0), z * 0.5],
      },
      a,
      32,
    ],
    [
      0.07,
      {
        ...body(0.7),
        t: [tilt + 0.06, -0.85, cant * 0.8],
        h: [0, 0.78, -cant * 0.5],
        al: [-0.12, 0, 1.38],
        fl: -0.12,
        hl: [1.4, 0, -1.4],
        ar: [-0.75, 0, -1.15],
        fr: -1.7,
        at: [x, hop ? hop * 0.55 : y * 0.9, z],
        pull: 0.16,
      },
      b,
      33,
    ],
    [
      far ? 0.1 : 0.105,
      {
        ...DRAW,
        ...body(1),
        t: [tilt - 0.04, -1.2, cant],
        h: [0, 1.06, -cant * 0.6],
        at: [x, hop || y, z],
      },
      b,
      33,
    ],
    [
      // The hand flies back and the chest opens.
      0.05,
      {
        ...LOOSE,
        ...body(1),
        t: [tilt - 0.18, -1.36, cant],
        h: [0, 1.2, -cant * 0.6],
        ar: [0.85, 0, -1.6],
        fr: -0.55,
        at: [x, (hop && hop + 0.06) || y + 0.03, z - 0.07],
      },
      c,
      33,
    ],
    [
      0.08,
      {
        ...LOOSE,
        ...body(1),
        t: [tilt - 0.04, -1.12, cant * 0.7],
        h: [0, 1.02, -cant * 0.4],
        // The bow falls forward in the hand.
        al: [-0.05, 0, 1.4],
        hl: [2.1, 0, -1.5],
        ar: [0.6, 0, -1.25],
        fr: -0.9,
        at: [x, hop ? hop * 0.4 : y - 0.03, z - 0.03],
      },
      hop ? end : c,
      26,
    ],
    [
      0.12,
      {
        ...body(1),
        t: [tilt * 0.5 + 0.1, -0.8, cant * 0.3],
        h: [0, 0.72],
        al: [-0.3, 0, 0.95],
        fl: -0.4,
        hl: [1.3, 0, -1.0],
        ar: [-0.1, 0, -0.85],
        fr: -1.3,
        at: [x * 0.5, hop ? -0.28 : y * 0.7, z * 0.6],
      },
      end,
      18,
    ],
  );
};
/** With the bow drawn towards where it looks; how much, says the string. */
const SIGHTED = legs([-0.25, 0.1, 0.25], 0.15, [0.15, -0.1, -0.28], 0.1);
const SIGHT = pose({ ...DRAW, t: [0, -1.52], h: [0, 1.36], at: [0, -0.02, 0] }, SIGHTED);
export const sighting = (pull: number): Pose => ({ ...SIGHT, string: [pull, 0, 0] });
/** What the arms do when an arrow that was aimed leaves. */
export const LETGO: Clip = flow(
  0.12,
  [0.045, { ...LOOSE, t: [-0.08, -1.76], h: [0, 1.58], ar: [0.8, 0, -1.6], fr: -0.6 }, SIGHTED, 33],
  [
    0.11,
    { ...LOOSE, t: [0, -1.6], hl: [2.0, 0, -1.5], ar: [0.6, 0, -1.25], fr: -0.9 },
    SIGHTED,
    26,
  ],
  [0.16, { t: [0.05, -1.15], h: [0, 1.02], al: [-0.25, 0, 1.05], fl: -0.35, hl: [1.4, 0, -1.1], ar: [-0.1, 0, -0.9], fr: -1.3 }, SIGHTED, 18], // prettier-ignore
);
const TALL = legs([-0.25, 0.1, 0.25], 0.15, [0.15, -0.1, -0.28], 0.1);
/** The shot that never aims: three arrows between the fingers. */
const FAN: Brief = { ...DRAW, ar: [-0.3, 0, -1.45], fr: -2.3 };
/** Stands into it, slides on a knee, turns a whole lap; and a wheel in the air without losing sight
 * of the foe, with three arrows let go upside down. */
export const BOW: Clip[] = [
  shot({ from: 'espalda', steps: [WIDE, TALL, TALL, BACK], at: [0, -0.02, 0], tilt: -0.06 }),
  shot({ from: 'cadera', steps: [LUNGE, SLIDE, SLIDE], at: [0, -0.42, 0.3], tilt: -0.1, cant: -0.2 }), // prettier-ignore
  shot({ from: 'dedos', steps: [STEP, HOPS, LUNGE], at: [0, -0.2, 0.12], turn: 1 }),
  flow(
    undefined,
    [
      0.07,
      {
        t: [0.5, -0.7, -0.2],
        h: [-0.35, 0.6],
        al: [-0.5, 0, 0.7],
        fl: -0.6,
        ar: [0.4, 0, -0.5],
        fr: -1.2,
        at: [0, -0.4, 0],
      },
      LOW,
      30,
    ],
    [
      0.07,
      {
        ...FAN,
        body: [0, 0, 0.9],
        t: [0.05, -0.85],
        h: [0, 0.8],
        al: [-0.1, 0, 1.4],
        ar: [-0.7, 0, -1.15],
        fr: -1.7,
        at: [0, 0.55, -0.05],
        pull: 0.4,
      },
      HOPS,
      30,
    ],
    [
      0.1,
      { ...FAN, body: [0, 0, 2.75], t: [-0.05, -1.15], at: [0, 1.2, -0.1] },
      legs([-0.9, 0, 0.55], 0.5, [0.45, 0, -0.55], 0.7),
      30,
    ],
    [
      0.06,
      { ...LOOSE, body: [0, 0, 3.7], ar: [0.85, 0, -1.6], fr: -0.55, at: [0, 1.2, -0.14] },
      legs([-0.6, 0, 0.7], 0.4, [0.35, 0, -0.65], 0.6),
      33,
    ],
    [
      0.1,
      { ...LOOSE, body: [0, 0, 5.4], t: [0.15, -1.0], hl: [1.9, 0, -1.5], at: [0, 0.75, -0.14] },
      TUCK,
      28,
    ],
    [
      0.08,
      {
        ...LOOSE,
        body: [0, 0, LAP],
        t: [0.5, -0.9, 0.1],
        h: [-0.35, 0.8],
        al: [-0.35, 0, 1.1],
        hl: [2.0, 0, -1.2],
        ar: [0.7, 0, -1.1],
        fr: -0.4,
        at: [0, -0.46, 0],
      },
      SLIDE,
      33,
    ],
    [
      0.18,
      {
        body: [0, 0, LAP],
        t: [0.3, -0.8],
        h: [-0.2, 0.72],
        al: [-0.35, 0, 0.95],
        fl: -0.4,
        hl: [1.4, 0, -1.0],
        ar: [0.1, 0, -0.85],
        fr: -1.0,
        at: [0, -0.36, 0],
      },
      SLIDE,
      16,
    ],
  ),
];
/** Leaning away, from the air, with a lap on the knee; and two laps up like a top, to land with the
 * bow flat. */
export const BOW2: Clip[] = [
  shot({ from: 'dedos', steps: [BACK, SLIDE, SLIDE], at: [0.05, -0.34, -0.1], tilt: -0.34, cant: 0.12 }), // prettier-ignore
  shot({ from: 'espalda', steps: [LOW, HOPS, LONG, PLANT], at: [0, -0.1, 0], cant: 0.18, hop: 0.42 }), // prettier-ignore
  shot({ from: 'cadera', steps: [LOW, flip(SLIDE), flip(SLIDE)], at: [0, -0.4, 0.05], turn: -1 }),
  flow(
    undefined,
    [
      0.07,
      {
        body: [0, 0.4],
        t: [0.45, -0.2],
        h: [-0.3, 0.2],
        al: [-0.9, 0, 0.3],
        fl: -0.9,
        ar: [-0.8, 0, -0.3],
        fr: -1.4,
        at: [0, -0.4, 0],
      },
      LOW,
      30,
    ],
    [
      0.075,
      {
        ...{ body: [0, -3.4], t: [0, -0.5], h: [0, 0.4], at: [0, 0.65, -0.05] },
        ...{ al: [-1.0, 0, 0.4], fl: -1.1, ar: [-1.0, 0, -0.4], fr: -1.6, pull: 0.2 },
      },
      TUCK,
      33,
    ],
    [
      0.095,
      { ...FAN, body: [-0.1, -LAP * 1.7], t: [-0.1, -1.0], at: [0, 1.0, -0.1], pull: 0.8 },
      LONG,
      33,
    ],
    [
      0.045,
      {
        ...FAN,
        ...{ body: [0, -LAP * 2], t: [0.05, -1.2, 0.25], at: [0, 0.45, -0.12] },
        ...{ hl: [1.57, 0, -0.4] },
      },
      legs([-1.0, 0, 0.3], 0.6, [0.3, 0, -0.35], 0.8),
      33,
    ],
    [
      0.05,
      {
        ...LOOSE,
        ...{ body: [0, -LAP * 2], t: [0.1, -1.3, 0.3], h: [-0.05, 1.15, -0.2] },
        ...{ hl: [1.57, 0, -0.3], ar: [0.8, 0, -1.5], fr: -0.5, at: [0, -0.05, -0.14] },
      },
      LUNGE,
      33,
    ],
    [
      0.1,
      {
        ...LOOSE,
        ...{ body: [0, -LAP * 2], t: [0.25, -1.2, 0.32], h: [-0.15, 1.05, -0.2] },
        ...{ hl: [1.6, 0, -0.3], ar: [0.7, 0, -1.3], fr: -0.5, at: [0, -0.46, -0.16] },
      },
      SLIDE,
      33,
    ],
    [
      0.2,
      {
        ...{ body: [0, -LAP * 2], t: [0.2, -0.85, 0.12], h: [-0.12, 0.76], at: [0, -0.36, -0.1] },
        ...{ al: [-0.3, 0, 1.0], fl: -0.4, hl: [1.3, 0, -0.9], ar: [0.1, 0, -0.85], fr: -1.0 },
      },
      SLIDE,
      16,
    ],
  ),
];

/* ---------- the string ---------- */
const NAME = 'cuerda';
interface Cord {
  half: number;
  up: Mesh;
  down: Mesh;
  arrow: Group;
  last: number;
}
const Y = new Vector3(0, 1, 0);
/** From the grip back to the string, when nobody draws it. */
export const STRING = -0.165;
/** Where the arrow is put on it: over the fist. */
export const REST = new Vector3(0, 0.052, STRING);
const [nock, tip, way] = [new Vector3(), new Vector3(), new Vector3()];
const q = new Quaternion();
/** A string that is drawn with the hand, and the arrow on it. `half` is from the grip to each tip. */
export function strung(rig: Rig, half: number, color: string) {
  const bow = rig.bones['armsL'];
  const light = new MeshBasicMaterial({ color });
  const pale = new MeshBasicMaterial({ color: '#fff4dc' });
  const wood = new MeshBasicMaterial({ color: '#5b4334' });
  const root = new Group();
  root.name = NAME;
  const put = (g: BufferGeometry, m: MeshBasicMaterial, y = 0, to: Group = root) => {
    const mesh = new Mesh(g, m);
    mesh.position.y = y;
    to.add(mesh);
    return mesh;
  };
  const line = () => put(new CylinderGeometry(0.0028, 0.0028, 1, 5).translate(0, 0.5, 0), light);
  const arrow = new Group();
  arrow.name = 'flecha';
  put(new CylinderGeometry(0.0045, 0.0045, 0.8, 6).translate(0, 0.4, 0), wood, 0, arrow);
  put(new ConeGeometry(0.017, 0.085, 4), light, 0.84, arrow);
  for (let i = 0; i < 3; i++)
    put(
      new ConeGeometry(0.013, 0.1, 3, 1).scale(0.16, 1, 1).translate(0, 0, 0.008).rotateY((i * LAP) / 3), // prettier-ignore
      pale,
      0.09,
      arrow,
    );
  arrow.visible = false;
  root.add(arrow);
  root.userData['half'] = half;
  bow.add(root);
  const [up, down] = [line(), line()];
  up.name = 'arriba';
  down.name = 'abajo';
  tense(rig);
}
const cords = new WeakMap<Rig, Cord | null>();
/** The string goes where the fingers are, and shivers when they let go. */
export function tense(rig: Rig) {
  let c = cords.get(rig);
  if (c === undefined) {
    const root = rig.bones['string'] && rig.bones['armsL']?.getObjectByName(NAME);
    const of = (n: string) => root!.getObjectByName(n);
    c = !root
      ? null
      : {
          ...{ half: root.userData['half'] as number, last: 0, arrow: of('flecha') as Group },
          ...{ up: of('arriba') as Mesh, down: of('abajo') as Mesh },
        };
    cords.set(rig, c);
  }
  if (!c) return;
  const asked = Math.max(-0.2, Math.min(1, rig.bones['string'].rotation.x));
  const held = rig.bones['string'].userData['nock'] as Vector3 | null | undefined;
  c.arrow.visible = held === undefined ? asked > 0.22 && asked > c.last - 0.05 : !!held;
  c.last = asked;
  // Let go, it is back before the hand opens.
  const pull = c.arrow.visible || asked < 0 ? asked : asked ** 3 * 0.6;
  const bow = rig.bones['armsL'];
  const hand = rig.bones['armsR'];
  nock.set(0, REST.y, STRING);
  // Between the fingers, if they have it.
  if (held) nock.copy(held);
  else if (held === undefined && pull > 0.02 && hand) {
    bow.updateWorldMatrix(true, false);
    hand.updateWorldMatrix(true, false);
    bow.worldToLocal(hand.getWorldPosition(tip));
    // Only backwards, and no further than an arm draws it.
    tip.z = Math.min(tip.z, STRING);
    tip.y = Math.max(-c.half * 0.4, Math.min(c.half * 0.4, tip.y));
    tip.x = Math.max(-0.2, Math.min(0.2, tip.x));
    way.copy(tip).sub(nock);
    if (way.length() > 0.62) way.setLength(0.62);
    nock.addScaledVector(way, pull);
  } else nock.z += -pull * 0.28;
  for (const [m, s] of [
    [c.up, 1],
    [c.down, -1],
  ] as const) {
    m.position.set(0, s * c.half, STRING);
    way.copy(nock).sub(m.position);
    m.scale.y = way.length();
    m.quaternion.setFromUnitVectors(Y, way.normalize());
  }
  if (!c.arrow.visible) return;
  c.arrow.position.copy(nock);
  c.arrow.quaternion.copy(
    q.setFromUnitVectors(Y, way.set(0.02, REST.y, 0.02).sub(nock).normalize()),
  );
}
