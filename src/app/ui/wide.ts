import { signal } from '@angular/core';

/** The phone on its side, or a computer. The same condition is written in the styles of every screen. */
const query = matchMedia(
  '(max-height: 520px) and (orientation: landscape), (min-width: 900px) and (orientation: landscape)',
);
const now = signal(query.matches);
query.addEventListener('change', (e) => now.set(e.matches));
export const wide = now.asReadonly();
