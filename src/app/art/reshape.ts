import type { Build } from './smith';

type V3 = [number, number, number];
const smooth = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** What a list says at one place, going softly from one row to the next. */
function read(
  rows: readonly (readonly (number | undefined)[])[],
  at: number,
  column: number,
): number {
  let i = 0;
  while (i < rows.length - 2 && at > rows[i + 1][0]!) i++;
  const [a, b] = [rows[i], rows[Math.min(rows.length - 1, i + 1)]];
  const k = a === b ? 0 : smooth(a[0]!, b[0]!, at);
  return (a[column] ?? 0) + ((b[column] ?? 0) - (a[column] ?? 0)) * k;
}

/** Takes each point of a person with open arms to where it is in one that is not. */
export function reshaper(
  joint: (name: string) => V3,
  { arm, leg, trunk, broad, reach, high }: Build,
) {
  // prettier-ignore
  const [hips, neck, chest] = ['hips', 'neck', 'upperChest'].map(joint);
  const [sh, el, wr] = ['leftUpperArm', 'leftLowerArm', 'leftHand'].map(joint);
  const [hip, knee, ankle] = ['leftUpperLeg', 'leftLowerLeg', 'leftFoot'].map(joint);
  const up = (y: number) => (y - hips[1]) / (neck[1] - hips[1]);
  const middle = (y: number) => chest[2] + (hips[2] - chest[2]) * (1 - smooth(0, 1, up(y)));
  const wide = read(trunk, up(sh[1]), 1);
  const grown = hip[1] * (high - 1);
  return ([x, y, z]: V3): V3 => {
    const [side, ax] = [x < 0 ? -1 : 1, Math.abs(x)];
    // As part of the trunk.
    const t = up(y);
    const m = middle(y);
    let px = ax * read(trunk, t, 1) + broad * smooth(0.02, sh[0], ax) * smooth(-0.1, 0.55, t);
    let py = y + grown;
    let pz = m + (z - m) * read(trunk, t, 2);
    // As part of an arm.
    const a = smooth(sh[0] - 0.05, sh[0] + 0.05, ax) * smooth(sh[1] - 0.2, sh[1] - 0.12, y);
    if (a > 0) {
      const [p, q, n] = ax < el[0] ? [sh, el, 0] : ax < wr[0] ? [el, wr, 1] : [wr, [wr[0] + 0.17, wr[1], wr[2]], 2]; // prettier-ignore
      const k = (ax - p[0]) / (q[0] - p[0]);
      const f = Math.max(0, Math.min(1, k));
      const thick = read(arm, n + k, 1);
      const [cy, cz] = [p[1] + (q[1] - p[1]) * f, p[2] + (q[2] - p[2]) * f];
      const ox = sh[0] * wide + broad + (ax - sh[0]) * reach;
      px += (ox - px) * a;
      py += (cy + (y - cy) * thick + grown - py) * a;
      pz += (cz + (z - cz) * thick - pz) * a;
    }
    // As part of a leg.
    const l = (1 - smooth(hip[1] - 0.1, hip[1] + 0.02, y)) * (1 - a);
    if (l > 0) {
      const [p, q, n] = y > knee[1] ? [hip, knee, 0] : [knee, ankle, 1];
      const k = (p[1] - y) / (p[1] - q[1]);
      const f = Math.max(0, Math.min(1, k));
      const thick = read(leg, n + k, 1);
      const [cx, cz] = [p[0] + (q[0] - p[0]) * f, p[2] + (q[2] - p[2]) * f];
      px += (cx + (ax - cx) * thick - px) * l;
      py += (y * high - py) * l;
      pz += (cz + (z - cz) * thick - read(leg, n + k, 2) - pz) * l;
    }
    return [side * px, py, pz];
  };
}
