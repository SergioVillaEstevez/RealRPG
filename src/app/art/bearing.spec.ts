import type { Hold } from '../core/styles';
import { Actor } from './actor';
import { bearingOf, COVERS, MANNERS, side } from './bearing';
import { clipsOf } from './combos';
import { HUMAN_CLIPS, humanBones, humanMotion, poise } from './hunter';
import { Rig, Skin } from './kit';

const HOLDS = Object.keys(MANNERS) as Hold[];
const build = (hold: Hold) => {
  const rig = new Rig(new Skin('#ffffff'));
  humanBones(rig);
  const clips = { ...HUMAN_CLIPS, ...clipsOf(hold), ...bearingOf(hold) };
  const a = new Actor(rig, 1.9, {}, clips, humanMotion);
  a.manner = MANNERS[hold];
  poise(a, hold, 'guardia');
  return a;
};
/** The legs take real steps, which are quick: these are the rest. */
const JOINTS = ['body', 'torso', 'head', 'armL', 'armR', 'foreL', 'foreR', 'handL', 'handR'];
const look = (a: Actor) =>
  JOINTS.flatMap((n) => {
    const { x, y, z } = a.rig.bones[n].rotation;
    return [x, y, z];
  });
const run = (a: Actor, secs: number, each?: (now: number[], was: number[]) => void) => {
  let was = look(a);
  for (let t = 0; t < secs; t += 1 / 60) {
    a.update(1 / 60);
    const now = look(a);
    each?.(now, was);
    was = now;
  }
};
const TURN = Math.PI * 2;
const gap = (a: number, b: number) => Math.abs(((((a - b) % TURN) + TURN * 1.5) % TURN) - Math.PI);

describe('bearing', () => {
  it.each(HOLDS)('%s is never still on guard, nor nervous', (hold) => {
    const a = build(hold);
    run(a, 1);
    let still = 0;
    let most = 0;
    run(a, 8, (now, was) => {
      const d = Math.max(...now.map((n, i) => gap(n, was[i])));
      if (d < 1e-4) still++;
      most = Math.max(most, d);
    });
    expect(still).toBe(0);
    expect(most).toBeLessThan(0.1);
  });
  const blows = HOLDS.flatMap((h) =>
    (clipsOf(h).attack as unknown[]).map((_, i) => [h, i] as [Hold, number]),
  );
  it.each(blows)('%s goes from its blow %i to its guard without jumps', (hold, nth) => {
    const a = build(hold);
    run(a, 1);
    a.play('attack', nth);
    let most = 0;
    let seen = false;
    run(a, 3.2, (now, was) => {
      seen ||= !a.swinging && a.acting !== null;
      // A staff may still finish its turn: the hands are let be a little quicker.
      if (seen) most = Math.max(most, ...now.map((n, i) => gap(n, was[i]) * (i < 21 ? 1 : 0.6)));
    });
    expect(seen).toBe(true);
    expect(most).toBeLessThan(0.33);
    expect(a.acting).toBe(null);
  });
  it('gives way as soon as the feet want to go somewhere', () => {
    const a = build('guerrero');
    a.play('attack', 0);
    run(a, 0.9);
    a.walking = 1;
    run(a, 0.05);
    expect(a.acting).toBe(null);
  });
  it('tells where a blow comes from', () => {
    expect([0, Math.PI / 2, -Math.PI / 2, Math.PI, 7 * Math.PI].map(side)).toEqual([0, 1, 2, 3, 3]);
  });
  it('covers itself with whatever cuts or beats', () => {
    for (const h of HOLDS) expect(!!COVERS[h]).toBe(!['mago', 'arquero', 'sanador'].includes(h));
    const a = build('guerrero');
    a.brace = COVERS.guerrero!;
    run(a, 0.6);
    a.play('block', 0);
    expect(a.acting).toBe(0);
    run(a, 0.9);
    expect(a.acting).toBe(null);
  });
});
