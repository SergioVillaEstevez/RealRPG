import { level, levelOf, Pulse } from './quality';

describe('quality', () => {
  it('starts where the card can keep up', () => {
    expect(levelOf('ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0)')).toBe('ultra');
    expect(levelOf('ANGLE (NVIDIA, NVIDIA GeForce GTX 1050 Direct3D11)')).toBe('alta');
    expect(levelOf('ANGLE (Apple, ANGLE Metal Renderer: Apple M2)')).toBe('alta');
    expect(levelOf('ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11)')).toBe('media');
    expect(levelOf('ANGLE (AMD, AMD Radeon(TM) Graphics Direct3D11)')).toBe('media');
    expect(levelOf('ANGLE (Google, Vulkan (SwiftShader Device))')).toBe('baja');
    expect(levelOf('')).toBe('media');
  });
  it('goes down soon when it is very slow, and little by little when it is close', () => {
    const run = (ms: number, frames: number) => {
      const p = new Pulse();
      return Array.from({ length: frames }, () => p.beat(ms)).filter(Boolean);
    };
    level.set('ultra');
    expect(run(100, 20)).toEqual(['nivel']);
    expect(level()).toBe('media');
    level.set('alta');
    expect(run(24, 90)).toEqual(['nitidez']);
    expect(level()).toBe('alta');
    expect(run(16, 400)).toEqual([]);
  });
});
