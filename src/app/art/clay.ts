import { BufferAttribute, BufferGeometry, Vector3 } from 'three';

/**
 * Heads and bodies of flesh, as somebody would make them in clay: lumps that melt into each other.
 * Each one is a stick with two thicknesses, and both sides of the figure are always alike.
 */
export interface Lump {
  a: Vector3;
  b: Vector3;
  ra: number;
  rb: number;
  /** How much it melts into what there was. */
  melt: number;
  /** It takes away instead. */
  dig?: boolean;
  /** Flatter or wider: how much its distances count in each direction. */
  flat?: Vector3;
}
export const lump = (a: Vector3, b: Vector3, ra: number, rb = ra, melt = 0.02, more: Partial<Lump> = {}): Lump => ({ a, b, ra, rb, melt, ...more }); // prettier-ignore

/** The surface of all of it, in cells of that size. `rough` moves it in or out at each point. */
export function* clay(
  lumps: Lump[],
  cell = 0.007,
  rough?: (x: number, y: number, z: number) => number,
  twin = true,
): Generator<void, BufferGeometry> {
  // prettier-ignore
  const [lo, hi] = [new Vector3(9, 9, 9), new Vector3(-9, -9, -9)];
  for (const l of lumps) {
    if (l.dig) continue;
    for (const [p, r] of [
      [l.a, l.ra],
      [l.b, l.rb],
    ] as const)
      // prettier-ignore
      for (const s of twin ? [1, -1] : [1]) {
        const k = l.flat ? 1 / Math.min(l.flat.x, l.flat.y, l.flat.z) : 1;
        const m = r * k + cell * 3;
        lo.min(new Vector3(p.x * s - m, p.y - m, p.z - m));
        hi.max(new Vector3(p.x * s + m, p.y + m, p.z + m));
      }
  }
  const n = [0, 1, 2].map((i) => Math.ceil((hi.getComponent(i) - lo.getComponent(i)) / cell) + 1);
  // Everything about a stick that does not depend on the point.
  const ready = lumps.map((l) => {
    const d = l.b.clone().sub(l.a);
    const f = l.flat ?? new Vector3(1, 1, 1);
    d.multiply(f);
    return { ...l, d, f, long: Math.max(1e-9, d.lengthSq()) };
  });
  const far = (x: number, y: number, z: number) => {
    const ax = twin ? Math.abs(x) : x;
    let out = 1;
    for (const { a, d, f, long, ra, rb, melt, dig } of ready) {
      const [px, py, pz] = [(ax - a.x) * f.x, (y - a.y) * f.y, (z - a.z) * f.z];
      let t = (px * d.x + py * d.y + pz * d.z) / long;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const [qx, qy, qz] = [px - d.x * t, py - d.y * t, pz - d.z * t];
      const s = Math.sqrt(qx * qx + qy * qy + qz * qz) - (ra + (rb - ra) * t);
      if (dig) {
        const h = Math.max(0, Math.min(1, 0.5 - (out + s) / (2 * melt)));
        out = out * (1 - h) - s * h + melt * h * (1 - h);
      } else {
        const h = Math.max(0, Math.min(1, 0.5 + (out - s) / (2 * melt)));
        out = out * (1 - h) + s * h - melt * h * (1 - h);
      }
    }
    return out + (rough && Math.abs(out) < cell * 3 ? rough(x, y, z) : 0);
  };
  const [nx, ny, nz] = n;
  const grid = new Float32Array(nx * ny * nz);
  for (let k = 0, i = 0; k < nz; k++) {
    for (let j = 0; j < ny; j++)
      for (let q = 0; q < nx; q++, i++)
        grid[i] = far(lo.x + q * cell, lo.y + j * cell, lo.z + k * cell);
    // It is the slowest thing of a figure: a slice at a time.
    yield;
  }
  // One point in each cell that the surface goes through, and a face for each edge that it cuts.
  const point = new Int32Array(nx * ny * nz).fill(-1);
  const pos: number[] = [];
  const nor: number[] = [];
  const step = [1, nx, nx * ny];
  const v = new Vector3();
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let q = 0; q < nx - 1; q++) {
        const i = q + j * nx + k * nx * ny;
        const c: number[] = [];
        let below = 0;
        for (let e = 0; e < 8; e++) {
          const g = grid[i + (e & 1) + ((e >> 1) & 1) * nx + (e >> 2) * nx * ny];
          c.push(g);
          if (g < 0) below++;
        }
        if (!below || below === 8) continue;
        v.set(0, 0, 0);
        let hits = 0;
        for (let e = 0; e < 8; e++)
          for (const b of [1, 2, 4]) {
            if (e & b || c[e] < 0 === c[e | b] < 0) continue;
            const t = c[e] / (c[e] - c[e | b]);
            v.x += (e & 1) + (b === 1 ? t : 0);
            v.y += ((e >> 1) & 1) + (b === 2 ? t : 0);
            v.z += (e >> 2) + (b === 4 ? t : 0);
            hits++;
          }
        v.divideScalar(hits);
        const [x, y, z] = [lo.x + (q + v.x) * cell, lo.y + (j + v.y) * cell, lo.z + (k + v.z) * cell]; // prettier-ignore
        point[i] = pos.length / 3;
        pos.push(x, y, z);
        const h = cell * 0.6;
        v.set(
          far(x + h, y, z) - far(x - h, y, z),
          far(x, y + h, z) - far(x, y - h, z),
          far(x, y, z + h) - far(x, y, z - h),
        ).normalize();
        nor.push(v.x, v.y, v.z);
      }
  const idx: number[] = [];
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let q = 1; q < nx - 1; q++) {
        const i = q + j * nx + k * nx * ny;
        for (let a = 0; a < 3; a++) {
          const [here, next] = [grid[i], grid[i + step[a]]];
          if (here < 0 === next < 0) continue;
          const [u, w] = [step[(a + 1) % 3], step[(a + 2) % 3]];
          const face = [point[i], point[i - u], point[i - u - w], point[i - w]];
          if (face.some((p) => p < 0)) continue;
          const [p0, p1, p2, p3] = here < 0 ? face : [face[0], face[3], face[2], face[1]];
          idx.push(p0, p1, p2, p0, p2, p3);
        }
      }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
  g.setIndex(idx);
  return g;
}
