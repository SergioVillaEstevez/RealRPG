// Adds moves recorded from people, or drawn by a model that learned from them, to those of the game.
// node tools/bake-mocap.mjs <moves.bin> <tools/mocap.json> <folder of .bvh> <folder of .npz>
// Of those that the file had, only the ones in tools/moves.json stay.
// The list says { "our name": { "of": file, "cut": [from, to], ... } }, in seconds:
//   aim   the limb that gives the blow, and when: that way is ahead from then on
//   yaw   degrees to turn it, when nothing is aimed
//   loop  seconds in which the end melts into the beginning
//   more  how much further the back and the hip go than they went
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { inflateRawSync } from 'node:zlib';
import { Matrix4, Quaternion, Vector3 } from 'three';
import { BONES } from './bones.mjs';

const FPS = 30;
const [out, list, recorded, drawn] = process.argv.slice(2);
const NAMES = BONES.map(([n]) => n);
const UP = BONES.map(([, , up]) => up);
const at = (n) => NAMES.indexOf(n);
const Y = new Vector3(0, 1, 0);
const axes = (x, y, z) => new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, z));

/* ---------- the recordings of ACCAD ---------- */
const AXIS = { X: new Vector3(1, 0, 0), Y, Z: new Vector3(0, 0, 1) };
const SIDE = { L: 'Left', R: 'Right' };
const BVH = {
  ...{ hips: 'Hips', spine: 'ToSpine', chest: 'Spine', top: 'Spine1', neck: 'Neck', head: 'Head' },
  ...Object.fromEntries(
    ['L', 'R'].flatMap((s) =>
      Object.entries({
        ...{ collar: 'Shoulder', arm: 'Arm', fore: 'ForeArm', hand: 'Hand' },
        ...{ thigh: 'UpLeg', shin: 'Leg', foot: 'Foot', toes: 'ToeBase' },
      }).map(([a, b]) => [a + s, SIDE[s] + b]),
    ),
  ),
};
function readBvh(path) {
  const lines = readFileSync(path, 'utf8')
    .split(/\r?\n/)
    .map((l) => l.trim());
  const joints = [];
  const stack = [];
  let [i, cur] = [0, null];
  for (; lines[i] !== 'MOTION'; i++) {
    const w = lines[i].split(/\s+/);
    const up = stack.at(-1) ?? -1;
    if (w[0] === 'ROOT' || w[0] === 'JOINT') joints.push((cur = { name: w[1], up, does: [] }));
    else if (w[0] === 'End') joints.push((cur = { name: '', up, does: [] }));
    else if (w[0] === '{') stack.push(joints.indexOf(cur));
    else if (w[0] === '}') stack.pop();
    else if (w[0] === 'OFFSET') cur.off = new Vector3(...w.slice(1, 4).map(Number));
    else if (w[0] === 'CHANNELS') cur.does = w.slice(2);
  }
  const step = Number(lines[i + 2].split(/\s+/)[2]);
  const by = Object.fromEntries(joints.map((j, k) => [j.name, k]));
  const frames = lines
    .slice(i + 3)
    .filter(Boolean)
    .map((l) => {
      const v = l.split(/\s+/).map(Number);
      let c = 0;
      const [q, p] = [[], []];
      for (const j of joints) {
        const [r, t] = [new Quaternion(), j.off.clone()];
        for (const d of j.does) {
          const x = v[c++];
          if (d.endsWith('position')) t[d[0].toLowerCase()] = x;
          else r.multiply(new Quaternion().setFromAxisAngle(AXIS[d[0]], (x * Math.PI) / 180));
        }
        p.push(j.up < 0 ? t : t.applyQuaternion(q[j.up]).add(p[j.up]));
        q.push(j.up < 0 ? r : q[j.up].clone().multiply(r));
      }
      return { q, p };
    });
  return { frames, step, by };
}
/** How each of its joints lies against ours, learned from how the actor stands and bends. */
function learn(all) {
  const sum = NAMES.map(() => [0, 0, 0, 0]);
  const add = (n, own, ours, w = 1) => {
    const q = own.clone().invert().multiply(ours).toArray();
    const s = sum[at(n)];
    const k = q.reduce((d, x, i) => d + x * s[i], 0) < 0 ? -w : w;
    q.forEach((x, i) => (s[i] += x * k));
  };
  const flat = (v) => ((v.y = 0), v.normalize());
  const stand = all['Male2_A1_Stand'];
  for (const { q, p } of stand.frames) {
    const x = flat(p[stand.by.LeftUpLeg].clone().sub(p[stand.by.RightUpLeg]));
    const trunk = axes(x, Y, x.clone().cross(Y));
    for (const n of ['hips', 'spine', 'chest', 'top', 'neck', 'head', 'collarL', 'collarR'])
      add(n, q[stand.by[BVH[n]]], trunk);
    for (const s of ['L', 'R']) {
      const z = flat(p[stand.by[BVH['toes' + s]]].clone().sub(p[stand.by[BVH['foot' + s]]]));
      const foot = axes(Y.clone().cross(z), Y, z);
      for (const n of ['foot', 'toes']) add(n + s, q[stand.by[BVH[n + s]]], foot);
    }
  }
  for (const { frames, by } of Object.values(all))
    for (const { q, p } of frames)
      for (const s of ['L', 'R']) {
        const way = (a, b) =>
          p[by[BVH[b + s]]]
            .clone()
            .sub(p[by[BVH[a + s]]])
            .normalize();
        const limb = (a, b, c, lie) => {
          const [u, l] = [way(a, b), way(b, c)];
          const n = u.clone().cross(l);
          const w = n.length();
          if (w < 0.5) return;
          n.divideScalar(w);
          add(a + s, q[by[BVH[a + s]]], lie(u, n), w);
          add(b + s, q[by[BVH[b + s]]], lie(l, n), w);
        };
        limb('arm', 'fore', 'hand', (v, n) => {
          const k = s === 'L' ? 1 : -1;
          const [x, y] = [v.clone().multiplyScalar(k), n.clone().multiplyScalar(-k)];
          return axes(x, y, x.clone().cross(y));
        });
        limb('thigh', 'shin', 'foot', (v, n) => {
          const y = v.clone().negate();
          return axes(n, y, n.clone().cross(y));
        });
      }
  const lies = sum.map((s) => new Quaternion(...s).normalize());
  // At rest a hand goes on from its forearm.
  for (const s of ['L', 'R']) {
    const k = at('hand' + s);
    for (const { q } of stand.frames)
      add('hand' + s, q[stand.by[BVH['hand' + s]]], q[stand.by[BVH['fore' + s]]].clone().multiply(lies[at('fore' + s)])); // prettier-ignore
    lies[k] = new Quaternion(...sum[k]).normalize();
  }
  return { lies, leg: stand.frames[5].p[stand.by.Hips].y };
}

/* ---------- the motions of Kimodo ---------- */
/** Ours among the 77 joints of its skeleton, that rests like ours: arms open, looking ahead. */
const SOMA = [0, 1, 2, 3, 5, 6, 11, 12, 13, 14, 39, 40, 41, 42, 67, 68, 69, 70, 72, 73, 74, 75];
const SOMA_LEG = 0.905;
function readNpz(path) {
  const d = readFileSync(path);
  const arrays = {};
  // Its contents are told at the end.
  let end = d.length - 22;
  while (d.readUInt32LE(end) !== 0x06054b50) end--;
  let o = d.readUInt32LE(end + 16);
  for (let i = d.readUInt16LE(end + 10); i > 0; i--) {
    const [how, size, n, m, c, from] = [d.readUInt16LE(o + 10), d.readUInt32LE(o + 20), d.readUInt16LE(o + 28), d.readUInt16LE(o + 30), d.readUInt16LE(o + 32), d.readUInt32LE(o + 42)]; // prettier-ignore
    const name = d.toString('latin1', o + 46, o + 46 + n);
    const body = from + 30 + d.readUInt16LE(from + 26) + d.readUInt16LE(from + 28);
    const raw = d.subarray(body, body + size);
    const npy = how ? inflateRawSync(raw) : raw;
    const head = npy.readUInt16LE(8);
    const says = npy.toString('latin1', 10, 10 + head);
    if (says.includes("'<f4'") && says.includes("'fortran_order': False"))
      arrays[name.replace('.npy', '')] = new Float32Array(new Uint8Array(npy.subarray(10 + head)).buffer); // prettier-ignore
    o += 46 + n + m + c;
  }
  const { global_rot_mats: r, root_positions: p } = arrays;
  const count = p.length / 3;
  return Array.from({ length: count }, (_, i) => ({
    p: new Vector3(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]).divideScalar(SOMA_LEG),
    w: SOMA.map((j) => {
      const [a, b, c, e, f, g, h, k, l] = r.subarray((i * 77 + j) * 9, (i * 77 + j) * 9 + 9);
      return new Quaternion().setFromRotationMatrix(new Matrix4().set(a, b, c, 0, e, f, g, 0, h, k, l, 0, 0, 0, 0, 1)); // prettier-ignore
    }),
  }));
}

/* ---------- all of them ---------- */
const files = readdirSync(recorded).filter((f) => f.endsWith('.bvh'));
const actor = Object.fromEntries(files.map((f) => [f.slice(0, -4), readBvh(join(recorded, f))]));
const { lies, leg } = learn(actor);
const read = (name) => {
  const m = actor[name];
  if (!m) return readNpz(join(drawn, name + '.npz'));
  const every = 1 / FPS / m.step;
  return Array.from({ length: Math.floor(m.frames.length / every) }, (_, i) => {
    const { q, p } = m.frames[Math.floor(i * every)];
    return {
      p: p[m.by.Hips].clone().divideScalar(leg),
      w: NAMES.map((n, k) => q[m.by[BVH[n]]].clone().multiply(lies[k])),
    };
  });
};
/** Roughly how long each bone is for a leg of one, only to know where a limb points. */
const REACH = { armL: 0.3, foreL: 0.27, armR: -0.3, foreR: -0.27, thigh: -0.46, shin: -0.45 };
function heading({ w }, limb) {
  const s = limb.at(-1);
  const v = new Vector3();
  const go = (n, x, y) => v.add(new Vector3(x, y, 0).applyQuaternion(w[at(n)]));
  if (limb.startsWith('hand')) {
    go('chest', 0, 0.45);
    go('arm' + s, REACH['arm' + s], 0);
    go('fore' + s, REACH['fore' + s], 0);
  } else {
    go('thigh' + s, 0, REACH.thigh);
    go('shin' + s, 0, REACH.shin);
  }
  return Math.atan2(v.x, v.z);
}
const BACK = ['hips', 'spine', 'chest', 'top'].map(at);
function shape(name, { of, cut, aim, yaw = 0, loop = 0, more = 1 }) {
  const all = read(of);
  const f = (t) => Math.max(0, Math.min(all.length - 1, Math.round(t * FPS)));
  const [from, to] = cut ? cut.map(f) : [0, all.length - 1];
  const turn = new Quaternion().setFromAxisAngle(
    Y,
    aim ? -heading(all[f(aim[1])], aim[0]) : (yaw * Math.PI) / 180,
  );
  const start = all[from].p.clone();
  const poses = all.map(({ p, w }) => {
    const world = w.map((q) => turn.clone().multiply(q));
    return {
      p: p
        .clone()
        .sub(start)
        .applyQuaternion(turn)
        .setY(p.y - 1),
      q: world.map((q, k) => (UP[k] < 0 ? q : world[UP[k]].clone().invert().multiply(q))),
    };
  });
  const cutOut = poses.slice(from, to + 1);
  const n = Math.round(loop * FPS);
  for (let i = 0; i < n; i++) {
    const k = (i + 1) / n;
    const e = k * k * (3 - 2 * k);
    const [a, b] = [cutOut[cutOut.length - n + i], poses[Math.max(0, from - n + 1 + i)]];
    a.p.lerp(b.p, e);
    a.q.forEach((q, j) => q.slerp(b.q[j], e));
  }
  if (more !== 1) {
    // Further from how it holds itself most of the time.
    const usual = BACK.map((j) => {
      const m = cutOut[0].q[j].clone();
      cutOut.forEach(({ q }, i) => m.slerp(q[j], 1 / (i + 1)));
      return m;
    });
    for (const { p, q } of cutOut) {
      p.y *= p.y < 0 ? 1 + (more - 1) * 0.6 : 1;
      BACK.forEach((j, i) => {
        if (!i) return;
        const d = usual[i].clone().invert().multiply(q[j]);
        if (d.w < 0) d.set(-d.x, -d.y, -d.z, -d.w);
        const a = 2 * Math.acos(Math.min(1, d.w));
        const s = Math.sin(a / 2);
        if (s < 1e-4) return;
        const axis = new Vector3(d.x, d.y, d.z).divideScalar(s);
        q[j].copy(usual[i]).multiply(new Quaternion().setFromAxisAngle(axis, a * more));
      });
    }
  }
  console.log(name.padEnd(18), (cutOut.length / FPS).toFixed(2), 's');
  return cutOut;
}

const old = readFileSync(out);
const size = old.readUInt32LE(0);
const head = JSON.parse(old.subarray(4, 4 + size).toString());
const was = new Int16Array(new Uint8Array(old.subarray(4 + size)).buffer);
const per = 3 + NAMES.length * 4;
const [clips, data] = [{}, []];
let count = 0;
const kept = JSON.parse(readFileSync(new URL('moves.json', import.meta.url), 'utf8'));
const asked = JSON.parse(readFileSync(list, 'utf8'));
for (const [name, [from, n]] of Object.entries(head.clips)) {
  if (name in asked || !(name in kept)) continue;
  clips[name] = [count, n];
  for (const x of was.subarray(from * per, (from + n) * per)) data.push(x);
  count += n;
}
const put = (v, k) => data.push(Math.max(-32767, Math.min(32767, Math.round(v * k))));
for (const [name, how] of Object.entries(asked)) {
  if (!actor[how.of] && !existsSync(join(drawn, how.of + '.npz')))
    throw new Error(`${name}: there is no ${how.of}`);
  const poses = shape(name, how);
  clips[name] = [count, poses.length];
  count += poses.length;
  for (const { p, q } of poses) {
    p.toArray().forEach((v) => put(v, 8000));
    for (const o of q) o.toArray().forEach((v) => put(v * (o.w < 0 ? -1 : 1), 32767));
  }
}
const text = Buffer.from(JSON.stringify({ ...head, clips }));
const pad = Buffer.alloc((4 - (text.length % 4)) % 4, 32);
const first = Buffer.alloc(4);
first.writeUInt32LE(text.length + pad.length);
writeFileSync(out, Buffer.concat([first, text, pad, Buffer.from(Int16Array.from(data).buffer)]));
console.log(Object.keys(clips).length, 'moves,', count, 'frames');
