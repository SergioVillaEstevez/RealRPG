// Turns the animations of a library with the skeleton of the mannequin into turns of our own bones.
// node tools/bake-moves.mjs <out.bin> <list.json> <folder> [folder...]
// The list says { "our name": ["file or clip", ...others that go on from it] }, with two numbers for
// a gait (see `even`); an empty one takes everything.
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Matrix4, Quaternion, Vector3 } from 'three';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

await MeshoptDecoder.ready;

const FPS = 30;
/** Our bone, that of the library, and the one it hangs from. */
export const BONES = [
  ['hips', 'pelvis', -1],
  ['spine', 'spine_01', 0],
  ['chest', 'spine_02', 1],
  ['top', 'spine_03', 2],
  ['neck', 'neck_01', 3],
  ['head', 'Head', 4],
  ['collarL', 'clavicle_l', 3],
  ['armL', 'upperarm_l', 6],
  ['foreL', 'lowerarm_l', 7],
  ['handL', 'hand_l', 8],
  ['collarR', 'clavicle_r', 3],
  ['armR', 'upperarm_r', 10],
  ['foreR', 'lowerarm_r', 11],
  ['handR', 'hand_r', 12],
  ['thighL', 'thigh_l', 0],
  ['shinL', 'calf_l', 14],
  ['footL', 'foot_l', 15],
  ['toesL', 'ball_l', 16],
  ['thighR', 'thigh_r', 0],
  ['shinR', 'calf_r', 18],
  ['footR', 'foot_r', 19],
  ['toesR', 'ball_r', 20],
];

const walk = (d) =>
  readdirSync(d).flatMap((f) => {
    const p = join(d, f);
    return statSync(p).isDirectory() ? walk(p) : p.endsWith('.glb') ? [p] : [];
  });

class Glb {
  constructor(path) {
    const d = readFileSync(path);
    const n = d.readUInt32LE(12);
    this.g = JSON.parse(d.subarray(20, 20 + n).toString());
    this.bin = d.subarray(28 + n);
    this.up = {};
    this.g.nodes.forEach((o, i) => (o.children ?? []).forEach((c) => (this.up[c] = i)));
    this.byName = Object.fromEntries(this.g.nodes.map((o, i) => [o.name, i]));
  }
  /** The bytes of a view, squeezed or not. */
  view(i) {
    const v = this.g.bufferViews[i];
    const z = v.extensions?.EXT_meshopt_compression;
    if (!z) return this.bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength);
    if (!(this.open ??= {})[i]) {
      const to = new Uint8Array(z.count * z.byteStride);
      const from = this.bin.subarray(z.byteOffset ?? 0, (z.byteOffset ?? 0) + z.byteLength);
      MeshoptDecoder.decodeGltfBuffer(to, z.count, z.byteStride, from, z.mode, z.filter);
      this.open[i] = Buffer.from(to.buffer);
    }
    return this.open[i];
  }
  read(i) {
    const a = this.g.accessors[i];
    const d = this.view(a.bufferView);
    const size = { SCALAR: 1, VEC3: 3, VEC4: 4 }[a.type];
    const [bytes, get] = {
      5126: [4, (o) => d.readFloatLE(o)],
      5122: [2, (o) => Math.max(-1, d.readInt16LE(o) / 32767)],
      5120: [1, (o) => Math.max(-1, d.readInt8(o) / 127)],
    }[a.componentType];
    if (bytes < 4 && !a.normalized) throw new Error('whole numbers');
    const step = this.g.bufferViews[a.bufferView].byteStride ?? size * bytes;
    const from = a.byteOffset ?? 0;
    return Array.from({ length: a.count }, (_, k) =>
      Array.from({ length: size }, (_, c) => get(from + k * step + c * bytes)),
    );
  }
  /** World place and turn of every node of a clip at a time. */
  tracks(clip) {
    const t = {};
    for (const c of clip.channels) {
      const s = clip.samplers[c.sampler];
      const kind = { translation: 't', rotation: 'r', scale: 's' }[c.target.path];
      if (!kind) continue;
      const [times, values] = [this.read(s.input).map((x) => x[0]), this.read(s.output)];
      (t[c.target.node] ??= {})[kind] = { times, values, cubic: s.interpolation === 'CUBICSPLINE', step: s.interpolation === 'STEP' }; // prettier-ignore
    }
    return t;
  }
  pose(tracks, time) {
    const world = {};
    const at = (tr, kind, rest) => {
      if (!tr) return rest;
      const { times, values, cubic, step } = tr;
      const val = (i) => values[cubic ? i * 3 + 1 : i];
      let i = 0;
      while (i < times.length - 1 && times[i + 1] <= time) i++;
      const j = Math.min(times.length - 1, i + 1);
      const u = step || i === j ? 0 : Math.max(0, Math.min(1, (time - times[i]) / (times[j] - times[i]))); // prettier-ignore
      if (kind === 'r')
        return new Quaternion(...val(i)).slerp(new Quaternion(...val(j)), u).toArray();
      return val(i).map((x, k) => x + (val(j)[k] - x) * u);
    };
    const solve = (i) => {
      if (world[i]) return world[i];
      const o = this.g.nodes[i];
      const m = new Matrix4();
      if (o.matrix) m.fromArray(o.matrix);
      else
        m.compose(
          new Vector3(...at(tracks[i]?.t, 't', o.translation ?? [0, 0, 0])),
          new Quaternion(...at(tracks[i]?.r, 'r', o.rotation ?? [0, 0, 0, 1])),
          new Vector3(...at(tracks[i]?.s, 's', o.scale ?? [1, 1, 1])),
        );
      return (world[i] = this.up[i] === undefined ? m : solve(this.up[i]).clone().multiply(m));
    };
    this.g.nodes.forEach((_, i) => solve(i));
    return Object.fromEntries(
      Object.entries(this.byName).map(([n, i]) => {
        const [p, q, s] = [new Vector3(), new Quaternion(), new Vector3()];
        world[i].decompose(p, q, s);
        return [n, { p, q }];
      }),
    );
  }
}

const [out, list, ...folders] = process.argv.slice(2);
const files = folders.flatMap(walk).map((path) => ({ path, glb: new Glb(path) }));
const all = files.flatMap(({ path, glb }) =>
  (glb.g.animations ?? []).map((a) => ({
    glb,
    a,
    file: path.split('/').pop().replace('.glb', ''),
  })),
);
const find = (n) => all.find((x) => x.file === n) ?? all.find((x) => x.a.name === n);
// Each library has its own rest: arms open, looking ahead.
const flats = ['A_TPose', 'rest-pose'].map((n) => {
  const x = find(n);
  const pose = x.glb.pose(x.glb.tracks(x.a), 0);
  if (process.env.LOOK)
    for (const [, b] of BONES) console.log(n, b, (pose[b] ?? pose[b.toLowerCase()]).p.toArray().map((v) => v.toFixed(2)).join(' ')); // prettier-ignore
  return {
    head: pose['Head'] ? 'Head' : 'head',
    inv: Object.fromEntries(
      BONES.map(([, b]) => [b, (pose[b] ?? pose[b.toLowerCase()]).q.clone().invert()]),
    ),
    leg: pose['pelvis'].p.y,
  };
});

/**
 * A gait that does the same with both legs. It is given when the left and the right foot land, as
 * parts of the whole round, and comes out with the left one landing at zero and the right at a half.
 */
function even(frames, l, r) {
  const last = frames.length - 1;
  const at = (u) => {
    u = ((u % 1) + 1) % 1;
    const x = (u < 0.5 ? l + (r - l) * u * 2 : r + (1 + l - r) * (u * 2 - 1)) * last;
    const [a, b] = [frames[Math.floor(x) % last], frames[(Math.floor(x) + 1) % last]];
    const k = x % 1;
    return { p: a.p.map((v, i) => v + (b.p[i] - v) * k), q: a.q.map((q, i) => q.clone().slerp(b.q[i], k)) }; // prettier-ignore
  };
  const twin = BONES.map(([n]) => {
    const o = n.replace(/[LR]$/, (s) => (s === 'L' ? 'R' : 'L'));
    return BONES.findIndex((b) => b[0] === o);
  });
  const made = frames.map((_, i) => {
    const [a, b] = [at(i / last), at(i / last + 0.5)];
    const q = a.q.map((v, k) => {
      const o = b.q[twin[k]];
      return v.slerp(new Quaternion(o.x, -o.y, -o.z, o.w), 0.5);
    });
    return { p: [(a.p[0] - b.p[0]) / 2, (a.p[1] + b.p[1]) / 2, (a.p[2] + b.p[2]) / 2], q };
  });
  const middle = made.reduce((s, f) => s + f.p[2], 0) / made.length;
  for (const f of made) f.p[2] -= middle;
  return made;
}

const wanted = JSON.parse(readFileSync(list));
const want = Object.keys(wanted).length
  ? Object.entries(wanted)
  : all.map((x) => [x.file.startsWith('UAL') ? x.a.name : x.file, [x.a.name]]);
const [clips, data] = [{}, []];
let at = 0;
for (const [name, parts] of want) {
  const [names, lands] = [0, 1].map((k) => parts.filter((x) => (typeof x === 'number') === !!k));
  let first = null;
  let frames = [];
  for (const from of names) {
    const x = find(from);
    if (!x) throw new Error('no ' + from);
    const tr = x.glb.tracks(x.a);
    const { head, inv, leg } = flats.find((f) => x.glb.byName[f.head] !== undefined);
    const end = Math.max(...x.a.samplers.map((s) => x.glb.g.accessors[s.input].max[0]));
    const count = Math.max(2, Math.round(end * FPS) + 1);
    // The first pose of what goes on is the last one of what was before.
    for (let i = frames.length ? 1 : 0; i < count; i++) {
      const w = x.glb.pose(tr, (end * i) / (count - 1));
      const turned = BONES.map(([, b]) => (w[b] ?? w[head]).q.clone().multiply(inv[b]));
      // Where the hip is, for a leg of one, from where it began.
      const { p } = w['pelvis'];
      first ??= p.clone();
      frames.push({
        p: [p.x - first.x, p.y - leg, p.z - first.z].map((v) => v / leg),
        q: BONES.map(([, , up], k) =>
          up < 0 ? turned[k] : turned[up].clone().invert().multiply(turned[k]),
        ),
      });
    }
  }
  if (lands.length) frames = even(frames, ...lands);
  for (const { p, q } of frames) {
    data.push(...p.map((v) => Math.round(v * 8000)));
    for (const o of q) {
      if (o.w < 0) o.set(-o.x, -o.y, -o.z, -o.w);
      data.push(...o.toArray().map((v) => Math.round(v * 32767)));
    }
  }
  clips[name] = [at, frames.length];
  at += frames.length;
}
const head = Buffer.from(JSON.stringify({ fps: FPS, bones: BONES.map((b) => b[0]), clips }));
const pad = Buffer.alloc((4 - ((4 + head.length) % 4)) % 4, 32);
const size = Buffer.alloc(4);
size.writeUInt32LE(head.length + pad.length);
if (process.env.ALL) console.log(clips);
writeFileSync(out, Buffer.concat([size, head, pad, Buffer.from(Int16Array.from(data).buffer)]));
console.log(want.length, 'clips', at, 'frames', statSync(out).size, 'bytes');
