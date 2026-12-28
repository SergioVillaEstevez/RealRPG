const KEY = 'realrpg.fresh';
/** What each browser says when a piece of the game is no longer on the server. */
const GONE =
  /dynamically imported module|importing a module script failed|valid javascript mime type|loading chunk/i;

/** Whether it failed because a newer version was published while this one was open. */
export const outdated = (e: unknown) => GONE.test(e instanceof Error ? e.message : String(e));

/** Loads the new version where one was going. Only once in a while, so it never goes round. */
export function refresh(url: string, now = Date.now(), go = (u: string) => location.assign(u)) {
  if (now - Number(sessionStorage.getItem(KEY) ?? 0) < 20_000) return false;
  sessionStorage.setItem(KEY, String(now));
  go(url);
  return true;
}
