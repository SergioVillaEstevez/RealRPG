import { BufferAttribute, BufferGeometry } from 'three';
import { sew } from './flesh';

const cloth = (points: number[]) => {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(points), 3));
  return g;
};

describe('seams', () => {
  it('makes both sides of a seam look the same way, so that it does not open', () => {
    const nor = new Float32Array([0.6, 0, 0.8, -0.6, 0, 0.8, 1, 0, 0]);
    sew(cloth([0, 1, 0, 0, 1, 0, 0, 2, 0]), nor);
    expect([...nor.slice(0, 3)]).toEqual([...nor.slice(3, 6)]);
    expect(nor[2]).toBeCloseTo(1);
    // What is not a seam stays.
    expect([...nor.slice(6)]).toEqual([1, 0, 0]);
  });

  it('leaves the two faces of a hem looking opposite ways', () => {
    const nor = new Float32Array([0, 0, 1, 0, 0, -1]);
    sew(cloth([0, 1, 0, 0, 1, 0]), nor);
    expect([...nor]).toEqual([0, 0, 1, 0, 0, -1]);
  });
});
