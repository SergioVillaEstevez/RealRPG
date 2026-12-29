import { battle, heatOf } from './match';

const foe = (boss: boolean, trait?: 'marea') => ({ foe: { boss }, trait }) as never;
describe('music of a fight', () => {
  it('belongs to the worst of those in it', () => {
    expect(battle([foe(false)])).toBe('combate');
    expect(battle([foe(false), foe(true)])).toBe('jefe');
    expect(battle([foe(true), foe(true, 'marea')])).toBe('leyenda');
  });
  it('burns more the worse it goes', () => {
    expect(heatOf(1, 1)).toBe(0);
    expect(heatOf(3, 1)).toBeGreaterThan(0.2);
    expect(heatOf(1, 0.2)).toBeGreaterThan(0.4);
    expect(heatOf(9, 0)).toBe(1);
  });
});
