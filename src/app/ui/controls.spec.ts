import { beyond, Cue, CUES, PAD, PadState, readPad, stick } from './controls';

const pad = (id: string, mapping: string, on: number[], axes: number[], n = 18) =>
  ({
    id,
    mapping,
    axes,
    buttons: Array.from({ length: n }, (_, i) => ({ pressed: on.includes(i), value: 0 })),
  }) as unknown as Gamepad;
const PS5 = 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)';

describe('controls', () => {
  it('reads the PS5 gamepad the same in every browser', () => {
    const { now } = readPad(pad(PS5, 'standard', [PAD.a, 17], [0, 0, 0, 0]));
    expect([now[PAD.a], now[PAD.b], now[PAD.select]]).toEqual([true, false, true]);
    // Unordered: 0 is the square, 1 the cross; the right stick is in 2 and 5.
    const raw = pad(
      '054c-0ce6-Wireless Controller',
      '',
      [0, 7],
      [0, 0, 0.5, -1, -1, 0.7, 0, 0, 0, -1],
      14,
    );
    const r = readPad(raw);
    expect([r.now[PAD.x], r.now[PAD.a], r.now[PAD.rt], r.now[PAD.up]]).toEqual([
      true,
      false,
      true,
      true,
    ]);
    expect(r.now[PAD.down] || r.now[PAD.left] || r.now[PAD.right]).toBe(false);
    expect(r.axes.slice(2)).toEqual([0.5, 0.7]);
    const free = readPad(pad('054c-0ce6', '', [], [0, 0, 0, -1, -1, 0, 0, 0, 0, 1.29], 14));
    expect(free.now.some(Boolean)).toBe(false);
  });
  it('ignores a stick at rest and reaches full before the edge', () => {
    expect(stick(0.1, 0.1)).toEqual({ x: 0, y: 0 });
    expect(stick(0, -0.95).y).toBeCloseTo(-1);
    expect(Math.hypot(...Object.values(stick(1, 1)))).toBeCloseTo(1);
  });
  it('goes to the closest button in each direction', () => {
    const box = (x: number, y: number) => new DOMRect(x, y, 40, 40);
    const all = [box(60, 0), box(120, 0), box(0, 60), box(200, 60)];
    expect(beyond(box(0, 0), all, 1, 0)).toBe(0);
    expect(beyond(box(0, 0), all, 0, 1)).toBe(2);
    expect(beyond(box(0, 0), all, -1, 0)).toBe(-1);
  });
  it('gives each thing its own key and button', () => {
    const all = Object.values(CUES);
    expect(new Set(all.map((c) => c.key)).size).toBe(all.length);
    // The one that fixes a foe turns the view when there is none.
    expect(CUES.camera.pad).toBe(CUES.lock.pad);
    // And the power of the Seven waits while one flies: its button comes down.
    expect(CUES.sink.pad).toBe(CUES.boon.pad);
    expect(new Set(all.map((c) => `${c.hold}${c.pad}`)).size).toBe(all.length - 2);
  });
  it('casts with L1 and any of the four, and does nothing else with them', () => {
    const none = { x: 0, y: 0 };
    const done = (...on: (keyof typeof PAD)[]) => {
      const now = Object.keys(PAD).map((k) => on.includes(k as keyof typeof PAD));
      const p = new PadState(none, none, now, []);
      return (Object.keys(CUES) as Cue[]).filter((c) => p.did(c));
    };
    expect([done('lb', 'x'), done('lb', 'y'), done('lb', 'b')]).toEqual([
      ['one'],
      ['two'],
      ['ult'],
    ]);
    expect([done('x'), done('y'), done('b')]).toEqual([['potion'], ['use'], ['dodge']]);
    expect(done('lb')).toEqual([]);
    expect(done('lb', 'a')).toEqual(['art']);
    expect(done('a')).toEqual(['jump']);
  });
});
