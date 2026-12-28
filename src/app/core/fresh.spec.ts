import { outdated, refresh } from './fresh';

describe('new version published', () => {
  it('knows the message of each browser', () => {
    for (const m of [
      'Failed to fetch dynamically imported module: https://x/chunk-A.js',
      'error loading dynamically imported module: https://x/chunk-A.js',
      'Importing a module script failed.',
      "'text/html' is not a valid JavaScript MIME type.",
    ])
      expect(outdated(new TypeError(m))).toBe(true);
    expect(outdated(new TypeError('x is undefined'))).toBe(false);
  });
  it('reloads once, not in circles', () => {
    sessionStorage.clear();
    const went: string[] = [];
    const go = (u: string) => went.push(u);
    expect(refresh('/mundo', 1e6, go)).toBe(true);
    expect(refresh('/mundo', 1e6 + 3000, go)).toBe(false);
    expect(refresh('/equipo', 1e6 + 60_000, go)).toBe(true);
    expect(went).toEqual(['/mundo', '/equipo']);
  });
});
