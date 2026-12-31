import { BoxGeometry, BufferGeometry, Matrix4, TorusGeometry, Vector3 } from 'three';
import type { Item, Slot } from '../core/models';
import { mix } from './ink';
import type { Paint, Rig } from './kit';
import { Limb, Mould, solid } from './plate';

/**
 * What a fighter wears over plain clothes: belts, straps, bags and bracers of leather. As the armour
 * of plate.ts, each piece is measured over the body that wears it.
 */
interface Leather {
  hide: string;
  /** Edges and the straps on top. */
  worn: string;
  metal: string;
}
/** New ones go last: characters keep the position. */
export const STRAPS: { name: string; of?: Leather }[] = [
  { name: 'Cuero', of: { hide: '#4a2f22', worn: '#80563a', metal: '#c79a52' } },
  { name: 'Negro y acero', of: { hide: '#24222c', worn: '#474455', metal: '#a9b0c0' } },
  { name: 'Granate y oro', of: { hide: '#4c1a22', worn: '#7d3036', metal: '#dba84a' } },
  { name: 'Ninguno' },
];

/** Where a bracer is on the forearm, half of what it covers, and how thick what it holds can be. */
export const bracerOf = (girl: boolean) =>
  girl ? { mid: 0.76, half: 0.15, most: 0.037 } : { mid: 0.7, half: 0.22, most: 0.05 };

/** A point of the way that a strap goes, along the limb and in degrees around it. */
type Way = (v: number) => [t: number, a: number];

export function buckleUp(
  rig: Rig,
  m: Mould,
  { hide, worn, metal }: Leather,
  girl: boolean,
  equip: Partial<Record<Slot, Item>>,
  /** Over the suit of a hero: only the belt. */
  plain = false,
) {
  const J = m.joint;
  const HIDE: Paint = { color: hide };
  const EDGE: Paint = { color: worn, ink: false };
  const TOP: Paint = { color: mix(hide, worn, 0.55) };
  const METAL: Paint = { color: metal, metal: 1 };
  const THREAD: Paint = { color: mix(worn, '#f4e2c4', 0.6), ink: false };
  /** The left ones are repeated on the right, unless they are the only one. */
  const put = (seat: string, g: BufferGeometry, paint: Paint, alone = false) => {
    rig.add(seat, g, paint);
    if (seat.startsWith('left') && !alone)
      rig.add(seat.replace('left', 'right'), g, paint, {}, true);
  };
  /** Where a strap is, which way it goes and which way is out. */
  const frame = (l: Limb, way: Way, v: number, lift: number) => {
    const at = (x: number, up = lift) => l.at(...way(x), up);
    const p = at(v);
    const along = at(v + 0.01)
      .sub(at(v - 0.01))
      .normalize();
    const up = at(v, lift + 0.03)
      .sub(p)
      .normalize();
    const side = new Vector3().crossVectors(up, along).normalize();
    up.crossVectors(along, side);
    return { p, along, up, side };
  };
  /** The same limb, but no thicker than this: what is loose is gathered under the strap. */
  const snug = (l: Limb, from: Vector3, to: Vector3, most: number, tight = 1): Limb => ({
    out: l.out,
    at: (t, a, lift) => {
      const c = from.clone().lerp(to, t);
      const r = Math.min(most, l.at(t, a, 0).distanceTo(c) * tight);
      return c.addScaledVector(l.out(a), r + lift);
    },
  });
  interface Cut {
    wide: number;
    lift?: number;
    thick?: number;
    paint?: Paint;
    alone?: boolean;
    /** Stitches along both edges. */
    sewn?: boolean;
    n?: number;
    from?: number;
    to?: number;
  }
  /** A band of leather with its edges turned down. */
  const strap = (seat: string, l: Limb, way: Way, c: Cut) => {
    const { wide, lift = 0.006, thick = 0.005, n = 40, from = 0, to = 1 } = c;
    const rows = Array.from({ length: n + 1 }, (_, i) => {
      const { p, side, up } = frame(l, way, from + ((to - from) * i) / n, lift);
      const pt = (s: number, h: number) =>
        p
          .clone()
          .addScaledVector(side, (s * wide) / 2)
          .addScaledVector(up, h);
      // Under one edge, over it, across, and under the other.
      return [pt(-1, -thick), pt(-0.98, 0), pt(-0.8, 0.0022), pt(0.8, 0.0022), pt(0.98, 0), pt(1, -thick)]; // prettier-ignore
    });
    const [body, edge]: number[][] = [[], []];
    for (let i = 0; i < n; i++)
      for (let k = 0; k < 5; k++) {
        const [a, b, d, e] = [rows[i][k], rows[i][k + 1], rows[i + 1][k], rows[i + 1][k + 1]];
        const list = k === 2 ? body : edge;
        for (const q of [a, b, d, b, e, d]) list.push(q.x, q.y, q.z);
      }
    put(seat, solid(body), c.paint ?? HIDE, c.alone);
    put(seat, solid(edge), EDGE, c.alone);
    if (!c.sewn) return;
    const long = rows.reduce((s, r, i) => s + (i ? r[2].distanceTo(rows[i - 1][2]) : 0), 0);
    const count = Math.round(long / 0.016);
    const list: number[] = [];
    for (let i = 0; i < count; i++)
      for (const s of [-1, 1]) {
        const { p, along, side, up } = frame(l, way, from + ((to - from) * (i + 0.5)) / count, lift + 0.0032); // prettier-ignore
        p.addScaledVector(side, s * (wide / 2 - 0.0055));
        void up;
        const [x, y] = [along.multiplyScalar(0.0045), side.multiplyScalar(0.0011)];
        const c4 = [-1, 1].flatMap((a) => [-1, 1].map((b) => p.clone().addScaledVector(x, a).addScaledVector(y, b))); // prettier-ignore
        for (const q of [c4[0], c4[1], c4[2], c4[1], c4[3], c4[2]]) list.push(q.x, q.y, q.z);
      }
    put(seat, solid(list), THREAD, c.alone);
  };
  /** Puts something made around zero on a strap: x goes along it, y across, z out. */
  const pin = (
    seat: string,
    g: BufferGeometry,
    l: Limb,
    way: Way,
    v: number,
    lift: number,
    paint: Paint,
    alone = false,
  ) => {
    // prettier-ignore
    const { p, along, side, up } = frame(l, way, v, lift);
    put(seat, g.applyMatrix4(new Matrix4().makeBasis(along, side, up).setPosition(p)), paint, alone); // prettier-ignore
  };
  const ring = (w: number, h: number, r: number) => {
    // Four corners: a buckle.
    const g = new TorusGeometry(1, r / Math.min(w, h), 6, 4).rotateZ(Math.PI / 4);
    return g.scale(w * Math.SQRT1_2 * 2, h * Math.SQRT1_2 * 2, Math.min(w, h));
  };
  const buckle = (
    seat: string,
    l: Limb,
    way: Way,
    v: number,
    size: number,
    lift: number,
    alone = false,
  ) => {
    // prettier-ignore
    pin(seat, ring(size * 0.62, size * 0.62, size * 0.1), l, way, v, lift + 0.004, METAL, alone);
    pin(seat, new BoxGeometry(size * 1.05, size * 0.13, size * 0.12).translate(size * 0.1, 0, 0), l, way, v, lift + 0.007, METAL, alone); // prettier-ignore
  };
  const stud = (seat: string, l: Limb, way: Way, v: number, lift: number, alone = false) =>
    pin(seat, new TorusGeometry(0.0028, 0.0026, 5, 8), l, way, v, lift, METAL, alone);
  /** A bag with its lid, hung from a strap. */
  const bag = (seat: string, l: Limb, way: Way, v: number, [w, h, d]: number[], lift: number) => {
    const box = (x: number, y: number, z: number, at: [number, number, number]) =>
      new BoxGeometry(x, y, z, 1, 1, 1).translate(...at);
    const s = drop(l, way, v);
    pin(seat, box(w, h, d, [0, s * h * 0.35, d / 2]), l, way, v, lift, HIDE, true);
    pin(seat, box(w * 1.08, h * 0.5, d * 1.16, [0, s * h * 0.08, d * 0.56]), l, way, v, lift, TOP, true); // prettier-ignore
    pin(seat, box(w * 0.2, h * 0.62, 0.006, [0, s * h * 0.16, d * 1.16]), l, way, v, lift, HIDE, true); // prettier-ignore
    pin(seat, new TorusGeometry(0.006, 0.0025, 5, 8).translate(0, s * h * 0.34, d * 1.2), l, way, v, lift, METAL, true); // prettier-ignore
  };
  /** Which side of a strap is the one below. */
  const drop = (l: Limb, way: Way, v: number) => (frame(l, way, v, 0).side.y > 0 ? -1 : 1);

  // Two belts: one that holds, and one that hangs to a side.
  const belt = m.limb(J('hips'), J('hips').add(new Vector3(0, 0.13, 0)), [0, 0, 1], /./, 0.24, [-0.6, 1]); // prettier-ignore
  const top = girl ? 0.42 : plain ? 0.3 : 0.16;
  const main: Way = (v) => [top, v * 360];
  strap('belt', belt, main, { wide: 0.036, lift: 0.007, sewn: true, n: 56 });
  buckle('belt', belt, main, 0, 0.046, 0.009);
  for (const v of [0.05, 0.075, 0.1, 0.9, 0.925]) stud('belt', belt, main, v, 0.0105);
  if (plain) return;
  const slack: Way = (v) => [
    top - 0.34 - (girl ? 0.16 : 0.24) * Math.cos((v * 360 - 100) * (Math.PI / 180)),
    v * 360,
  ];
  strap('belt', belt, slack, { wide: 0.024, lift: 0.011, paint: TOP, n: 56 });
  bag('belt', belt, slack, 0.27, [0.062, 0.07, 0.03], 0.012);
  bag('belt', belt, main, 0.64, [0.085, 0.06, 0.036], 0.008);
  bag('belt', belt, main, 0.36, [0.05, 0.055, 0.028], 0.008);

  // Over one shoulder and under the other arm.
  if (!girl && !equip.pecho) {
    const TRUNK = /^(hips|spine|chest|upperChest|neck|.*Shoulder)$/;
    const trunk = m.limb(J('hips'), J('neck'), [0, 0, 1], TRUNK, 0.3, [-0.1, 1]);
    const sash: Way = (v) => [0.72 + 0.2 * Math.cos((v * 360 - 78) * (Math.PI / 180)), v * 360];
    strap('breast', trunk, sash, { wide: 0.034, lift: 0.009, sewn: true, n: 64 });
    buckle('breast', trunk, sash, 0.955, 0.042, 0.011);
    for (const v of [0.02, 0.05]) stud('breast', trunk, sash, v, 0.0125);
    bag('breast', trunk, sash, 0.86, [0.05, 0.06, 0.024], 0.01);
  }

  // Bracers: a cuff of hide, laced with two straps, and a plate on top.
  if (!equip.guantes) {
    const [el, wr] = [J('leftLowerArm'), J('leftHand')];
    const arm = m.limb(el, wr, [0, 1, 0], /^left(LowerArm|Hand)$|J_Sec_L_(Lower|Tip)/, 0.12);
    const { mid, half, most } = bracerOf(girl);
    const fore = snug(arm, el, wr, most);
    const long = el.distanceTo(wr);
    const around = (t: number): Way => (v) => [t, v * 360 + 180]; // prettier-ignore
    strap('leftFore', fore, around(mid), { wide: long * half * 2, lift: 0.004, n: 28, sewn: true }); // prettier-ignore
    for (const t of [mid - half * 0.6, mid + half * 0.6]) {
      strap('leftFore', fore, around(t), { wide: 0.015, lift: 0.0085, paint: TOP, n: 28 });
      buckle('leftFore', fore, around(t), 0.5, 0.02, 0.011);
    }
  }

  // A bag on one thigh, with two straps that hold it.
  const [hip, knee] = [J('leftUpperLeg'), J('leftLowerLeg')];
  const leg = m.limb(hip, knee, [0, 0, 1], /^leftUpperLeg$/, 0.2, [0.15, 0.85], 1); // prettier-ignore
  const thigh = snug(leg, hip, knee, 1, 0.98);
  const band = (t: number): Way => (v) => [t, v * 360]; // prettier-ignore
  const at = girl ? 0.44 : 0.5;
  for (const t of girl ? [at] : [at, at + 0.12])
    strap('leftThigh', thigh, band(t), { wide: 0.02, lift: 0.006, alone: true, n: 36 });
  bag('leftThigh', thigh, band(at), 0.73, [0.06, 0.085, 0.03], 0.007);

  // And over the boots.
  if (!equip.botas && !girl) {
    const [kn, an] = [J('leftLowerLeg'), J('leftFoot')];
    const calf = m.limb(kn, an, [0, 0, 1], /^left(LowerLeg|UpperLeg|Foot)$|J_Sec_L_LowerLeg/, 0.16, [-0.15, 1], 1); // prettier-ignore
    const shin = snug(calf, kn, an, 1, 0.99);
    for (const t of [0.5, 0.64]) {
      strap('leftShin', shin, band(t), { wide: 0.022, lift: 0.005, n: 32 });
      buckle('leftShin', shin, band(t), 0.8, 0.026, 0.0075);
    }
  }
}
