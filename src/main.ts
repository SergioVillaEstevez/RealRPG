import { studio } from './studio';
import { outdated, refresh } from './app/core/fresh';

// iOS ignores the viewport limits: without this, tapping fast or pinching zooms the page.
for (const type of ['gesturestart', 'dblclick'])
  document.addEventListener(type, (e) => e.preventDefault(), { passive: false });

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const game = import('./boot');
// The name of the studio covers the loading; without a sound to wait for, it does not wait.
const { still, leave } = studio(
  Promise.race([game.then((g) => g.sting()), wait(1200)]).catch(() => {}),
);

// Building the first screen stops everything for a moment: better when nothing moves.
Promise.all([game, still])
  .then(([g]) => g.boot())
  .catch((err) => {
    if (!outdated(err) || !refresh(location.href)) console.error(err);
  })
  .finally(leave);
