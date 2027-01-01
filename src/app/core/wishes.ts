import { MATS } from './craft';
import { FORMS, MAX_LEVEL, WARRIOR_IDS } from './forms';
import { Hopes, Item, MatId, Save, Spirit, WarriorId } from './models';
import { Rng } from './rng';
import { rollLoot } from './rules';

/**
 * Wishes: gems that are only won by playing, and spirits that answer. The odds are told on screen
 * as they are here, and nobody goes for ever without luck.
 */
export const WISH = 100;
export const TEN = 900;
export const ODDS = { myth: 0.006, legend: 0.03, piece: 0.14 } as const;
/** Wishes in which one of them has come for sure. */
export const SURE = { legend: 40, myth: 90 } as const;
/** Gems of every day, just for being here. */
export const DAILY = 40;

export type Prize = { stars: 3 | 4 | 5 | 6 } & (
  | { kind: 'espiritu'; id: WarriorId; n: number; gems: number }
  | { kind: 'pieza'; item: Item }
  | { kind: 'esencia' | 'oro' | 'pociones'; n: number }
  | { kind: 'material'; id: MatId; n: number }
);
const ofStars = (n: 5 | 6) => WARRIOR_IDS.filter((id) => FORMS[id].stars === n);
/** Gems for one that can grow no more. */
export const spare = (id: WarriorId) => (FORMS[id].stars === 6 ? 300 : 120);
const PLAIN: MatId[] = ['hierro', 'cristal', 'flor', 'escudo', 'madera'];

/** Those that would come out for the next one, whatever luck says. */
export const due = (h: Hopes) => ({
  myth: h.myth + 1 >= SURE.myth,
  legend: h.legend + 1 >= SURE.legend,
});

/** Asks `times` in a row. It changes nothing: it tells what comes and how everything is left. */
export function wish(
  s: Pick<Save, 'spirits' | 'hopes' | 'level' | 'hero'>,
  times: number,
  rng: Rng,
): { prizes: Prize[]; spirits: Spirit[]; hopes: Hopes } {
  let spirits = s.spirits ?? [];
  const hopes = { legend: 0, myth: 0, ...s.hopes };
  const prizes: Prize[] = [];
  for (let i = 0; i < times; i++) {
    const luck = rng.next();
    const sure = due(hopes);
    const myth = sure.myth || luck < ODDS.myth;
    const legend = !myth && (sure.legend || luck < ODDS.myth + ODDS.legend);
    hopes.myth = myth ? 0 : hopes.myth + 1;
    hopes.legend = myth || legend ? 0 : hopes.legend + 1;
    if (myth || legend) {
      const id = rng.pick(ofStars(myth ? 6 : 5));
      const own = spirits.find((o) => o.id === id);
      const n = (own?.n ?? 0) + 1;
      const gems = n > MAX_LEVEL ? spare(id) : 0;
      if (!gems)
        spirits = own ? spirits.map((o) => (o === own ? { ...o, n } : o)) : [...spirits, { id, n }];
      prizes.push({ kind: 'espiritu', stars: myth ? 6 : 5, id, n: Math.min(n, MAX_LEVEL), gems });
    } else if (luck > 1 - ODDS.piece) {
      const item = rollLoot(rng, s.level, s.hero.cls, s.level >= 30 ? 4 : s.level >= 12 ? 3 : 2);
      prizes.push({ kind: 'pieza', stars: 4, item });
    } else prizes.push(small(s.level, rng));
  }
  return { prizes, spirits, hopes };
}
function small(level: number, rng: Rng): Prize {
  switch (rng.weighted([34, 26, 28, 12])) {
    case 0:
      return { kind: 'esencia', stars: 3, n: rng.int(12, 24) + Math.floor(level / 3) };
    case 1:
      return { kind: 'oro', stars: 3, n: rng.int(12, 22) * (10 + level) };
    case 2: {
      const id = rng.pick(PLAIN);
      return { kind: 'material', stars: 3, id, n: rng.int(3, 6) };
    }
    default:
      return { kind: 'pociones', stars: 3, n: 2 };
  }
}
/** Its name, as it is written under its picture. */
export function prizeName(p: Prize): string {
  switch (p.kind) {
    case 'espiritu':
      return FORMS[p.id].name;
    case 'pieza':
      return p.item.name;
    case 'material':
      return `${MATS[p.id].name} ×${p.n}`;
    case 'esencia':
      return `${p.n} de esencia`;
    case 'oro':
      return `${p.n.toLocaleString('es')} de oro`;
    case 'pociones':
      return `${p.n} pociones`;
  }
}

/** A monster that was captured when that could be done. */
interface Caught {
  monster: string;
  boss: boolean;
  rank: number;
  n: number;
}
/** What the captured monsters are worth now that nobody turns into them. */
export const worthOf = (c: Caught) => 20 * Math.min(5, c.n) + 5 * c.rank + (c.boss ? 20 : 0);
/** Changes the captured monsters of an old save for gems. */
export function traded(s: Save): Save {
  const all = (s.spirits ?? []) as unknown as (Spirit | Caught)[];
  const old = all.filter((o): o is Caught => 'monster' in o);
  if (!old.length) return s;
  const { form, ...rest } = s;
  const keep = form === 'monarca' || form === 'don';
  return {
    ...rest,
    spirits: all.filter((o): o is Spirit => 'id' in o),
    gems: (s.gems ?? 0) + old.reduce((a, c) => a + worthOf(c), 0),
    ...(keep && { form }),
  };
}
