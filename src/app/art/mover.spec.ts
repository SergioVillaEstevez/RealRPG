import { Quaternion, Vector3 } from 'three';
import { Actor } from './actor';
import { HUMAN_CLIPS, humanBones, humanMotion } from './hunter';
import { Rig, Skin } from './kit';
import { B, blank, BONES, Body, copy, knows, long, mirror, open, sample } from './moves';
import { Wear } from './wear';

/** A small library made here: every joint swings a bit, each at its own beat. */
const library = () => {
  const names = ['idle-subtle', 'walk', 'run-anime', 'sprint', 'blow', 'roll'];
  const N = 31;
  const data: number[] = [];
  const clips: Record<string, [number, number]> = {};
  names.forEach((name, k) => {
    clips[name] = [k * N, N];
    for (let i = 0; i < N; i++) {
      const u = (i / (N - 1)) * Math.PI * 2;
      data.push(0, -400 + Math.round(Math.cos(u) * 200), 0);
      BONES.forEach((n, j) => {
        const arm = /^arm/.test(n) ? (n.endsWith('L') ? -1.2 : 1.2) : 0;
        const q = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), arm);
        q.multiply(
          new Quaternion().setFromAxisAngle(
            new Vector3(1, 0, 0),
            Math.sin(u + j + k) * (0.1 + 0.1 * k) + (/^shin/.test(n) ? 0.6 : 0),
          ),
        );
        data.push(...q.toArray().map((v) => Math.round(v * 32767)));
      });
    }
  });
  const head = new TextEncoder().encode(JSON.stringify({ fps: 30, clips }));
  const pad = (4 - (head.length % 4)) % 4;
  const raw = new ArrayBuffer(4 + head.length + pad + data.length * 2);
  new DataView(raw).setUint32(0, head.length + pad, true);
  const bytes = new Uint8Array(raw, 4, head.length + pad).fill(32);
  bytes.set(head);
  new Int16Array(raw, 4 + head.length + pad).set(data);
  open(raw);
};
const apart = (a: Quaternion, b: Quaternion) => 2 * Math.acos(Math.min(1, Math.abs(a.dot(b))));
const worst = (a: Body, b: Body) => Math.max(...a.q.map((q, i) => apart(q, b.q[i])));
const build = () => {
  const rig = new Rig(new Skin('#ffffff'));
  humanBones(rig);
  return new Actor(rig, 1.9, {}, HUMAN_CLIPS, humanMotion);
};

describe('moves', () => {
  beforeAll(library);
  it('go round without a seam', () => {
    expect(knows('walk')).toBe(true);
    const [a, b] = [blank(), blank()];
    sample(a, 'walk', long('walk') - 0.001, true);
    sample(b, 'walk', long('walk') + 0.001, true);
    expect(worst(a, b)).toBeLessThan(0.02);
  });
  it('come back the same from two mirrors', () => {
    const a = sample(blank(), 'blow', 0.3);
    const b = mirror(copy(blank(), a));
    expect(worst(a, b)).toBeGreaterThan(0.1);
    expect(worst(a, mirror(b))).toBeLessThan(1e-3);
  });
  it('are put on the bones and read from them', () => {
    const { rig } = build();
    const wear = new Wear(rig);
    const a = sample(blank(), 'blow', 0.4);
    const before = rig.bones['armL'].quaternion.clone();
    wear.put(a);
    const b = wear.read(blank(), wear.wrist, { L: true, R: true });
    for (const n of [
      'hips',
      'thighL',
      'shinL',
      'footL',
      'thighR',
      'foreL',
      'foreR',
      'handL',
    ] as const)
      expect(apart(a.q[B[n]], b.q[B[n]])).toBeLessThan(0.02);
    expect(b.p.y).toBeCloseTo(a.p.y, 4);
    wear.undo();
    expect(apart(before, rig.bones['armL'].quaternion)).toBeLessThan(1e-3);
  });
});

describe('mover', () => {
  beforeAll(library);
  /** The greatest turn of a joint in an instant, going through everything. */
  const live = (a: Actor, secs: number, each?: (i: number) => void) => {
    let most = 0;
    const was = new Map<string, Quaternion>();
    for (let i = 0; i < secs * 60; i++) {
      each?.(i);
      a.update(1 / 60);
      for (const [n, b] of Object.entries(a.rig.bones)) {
        expect(Number.isFinite(b.quaternion.x + b.position.y)).toBe(true);
        if (/^(arms|relic)/.test(n)) continue;
        const o = was.get(n);
        if (o) most = Math.max(most, apart(o, b.quaternion));
        was.set(n, b.quaternion.clone());
      }
    }
    return most;
  };
  const takes = {
    attack: { move: 'blow', from: 0.1, hit: 0.4, to: 0.9, at: 0.12 },
    roll: { move: 'roll', from: 0, hit: 0.4, to: 1, at: 0.3, free: true },
  };
  it('goes from one move to another without jumps', () => {
    const a = build();
    a.fit(takes);
    const most = live(a, 4, (i) => {
      if (i === 30) a.play('attack');
      if (i === 45) a.play('roll');
      if (i === 120) a.walking = 1;
      if (i > 120 && i < 180) {
        a.gait ??= { phase: 0, run: 0.5 };
        a.gait.phase += 0.2;
      }
      if (i === 180) a.walking = 0;
      if (i === 200) a.jar(1, 0);
    });
    expect(most).toBeLessThan(0.9);
  });
  it('cuts only around the blow, at the moment that the game asks for', () => {
    const a = build();
    a.fit(takes);
    live(a, 0.2);
    a.play('attack');
    const cuts: number[] = [];
    live(a, 0.6, (i) => a.cutting && cuts.push(i / 60));
    expect(Math.min(...cuts)).toBeGreaterThan(0.03);
    expect(Math.min(...cuts)).toBeLessThan(0.14);
    expect(Math.max(...cuts)).toBeLessThan(0.3);
  });
  it('steps longer the more it runs', () => {
    const a = build();
    a.fit(takes);
    expect(a.strideOf(1)).toBeGreaterThan(a.strideOf(0));
    expect(a.strideOf(2)).toBeGreaterThan(a.strideOf(1));
  });
});
