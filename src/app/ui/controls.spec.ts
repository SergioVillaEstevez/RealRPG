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
    const all = Object.entries(CUES);
    expect(new Set(all.map(([, c]) => c.key)).size).toBe(all.length);
    // Those that share a button are never there at the same time.
    const shared = [...new Set(all.map(([, c]) => c.pad))]
      .map((p) => all.filter(([, c]) => c.pad === p).map(([k]) => k))
      .filter((l) => l.length > 1);
    expect(shared).toEqual([
      ['kick', 'sink', 'spin'],
      ['guard', 'use'],
      ['lock', 'camera'],
      ['boon', 'mount'],
    ]);
  });
  it('punches with the square, kicks with the circle and casts with R1, R2 and L1', () => {
    const none = { x: 0, y: 0 };
    const done = (...on: (keyof typeof PAD)[]) => {
      const now = Object.keys(PAD).map((k) => on.includes(k as keyof typeof PAD));
      const p = new PadState(none, none, now, []);
      return (Object.keys(CUES) as Cue[]).filter((c) => p.did(c));
    };
    expect(done('x')).toEqual(['hit']);
    expect(done('b')).toContain('kick');
    expect([done('rb'), done('rt'), done('lb')]).toEqual([['one'], ['two'], ['ult']]);
    expect([done('lt'), done('a')]).toEqual([['dodge'], ['jump']]);
    // They do not wait for each other: one can cast with the fist still down.
    expect(done('x', 'rb')).toEqual(['hit', 'one']);
  });
});
