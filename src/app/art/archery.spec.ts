import { Group, Mesh } from 'three';
import { BOW, BOW2, REST, STRING, strung, tense } from './archery';
import { DUAL, DUAL2, GREAT, GREAT2 } from './dances';
import { humanBones } from './hunter';
import { Rig, Skin } from './kit';

const build = () => {
  const rig = new Rig(new Skin('#ffffff'));
  humanBones(rig);
  for (const s of ['L', 'R']) rig.bone('arms' + s, 'hand' + s, [0, 0, 0]);
  rig.bone('string', 'armsL', [0, 0, 0]);
  strung(rig, 0.6, '#ffffff');
  const of = (n: string) => rig.root.getObjectByName(n)!;
  return { rig, arrow: of('flecha') as Group, line: of('arriba') as Mesh };
};

describe('archery', () => {
  it('draws the string with an arrow on it, and lets both go', () => {
    const { rig, arrow, line } = build();
    expect(arrow.visible).toBe(false);
    // From the tip to over the fist, where the arrow goes.
    expect(line.scale.y).toBeCloseTo(0.6 - REST.y);
    expect(line.position.z).toBeCloseTo(STRING);
    for (const k of [0.4, 0.8, 1]) {
      rig.bones['string'].rotation.x = k;
      tense(rig);
    }
    expect(arrow.visible).toBe(true);
    expect(line.scale.y).toBeGreaterThan(0.6);
    rig.bones['string'].rotation.x = 0.3;
    tense(rig);
    expect(arrow.visible).toBe(false);
    expect(line.scale.y).toBeLessThan(0.57);
  });
  it('no two blows of a chain are the same, and whole turns end where they began', () => {
    for (const l of [
      [...GREAT, ...GREAT2],
      [...DUAL, ...DUAL2],
      [...BOW, ...BOW2],
    ]) {
      expect(new Set(l.map((c) => JSON.stringify(c.keys.map(([, p]) => p)))).size).toBe(l.length);
      for (const { keys } of l)
        for (const x of keys.at(-1)![1]['body'] ?? [0])
          expect(Math.abs(Math.sin(x / 2))).toBeLessThan(0.1);
    }
  });
});
