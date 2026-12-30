import { MAP, TOWNS, UNIQUES } from './realm';
import { itemName, MONSTERS, RANKS, SLOTS } from './data';
import { LEGENDS, SECRET } from './legends';
import { itemKey, PAGES } from './lore';
import { CountId, Item, Save, Slot, StatId } from './models';
import { FEATS, modernize, STORY, weekId } from './quests';
import { TREES } from './skills';
import { ROLES } from './styles';
import { MOUNTS } from './mounts';
import { MAT_IDS } from './craft';
import { MAX_BOND, MONSTER_IDS } from './forms';
import { SELF, shadowKey } from './specs';

/** Words typed in the options, in lower case, and what each one does to the save. */
export const CODES: Record<string, { text: string; apply: (s: Save) => Save }> = {
  // The letters of the seven steles.
  [SECRET.toLowerCase()]: {
    text: 'El eclipse ha empezado. Ella ya sabe tu nombre.',
    apply: (s) =>
      s.finds?.includes('eclipse') ? s : { ...s, finds: [...(s.finds ?? []), 'eclipse'] },
  },
  desarrollador: { text: 'Modo desarrollador: todo desbloqueado', apply: unlockAll },
};

const VARIANTS = [0, 1, 2, 3, 4, 5, 6, 7, 8];
const TOP = RANKS.length - 1;

/** Everything the game has, at once. What the player already owned stays in the bag. */
function unlockAll(s: Save): Save {
  const nodes = Object.values(TREES).flatMap((t) => t.flatMap((b) => b.nodes));
  const skills = Object.fromEntries(nodes.map((n) => [n.id, n.max]));
  const level = Math.max(s.level, 60);
  const piece = (slot: Slot, variant: number, cls = s.hero.cls): Item => ({
    id: `dev-${slot}-${variant}${slot === 'arma' ? cls : ''}`,
    slot,
    rank: TOP as Item['rank'],
    level,
    plus: 10,
    variant,
    name: itemName(slot, TOP, variant, cls),
    ...(slot === 'arma' ? { cls } : {}),
  });
  const own = [...Object.values(s.equip), ...s.bag].filter((i) => !i.id.startsWith('dev-'));
  // The three shapes of every weapon and of each piece of armour.
  const spare = SLOTS.flatMap(({ id }) =>
    id === 'arma'
      ? ROLES.flatMap((c) => [0, 4, 8].map((v) => piece(id, v, c))).filter(
          (i) => i.variant || i.cls !== s.hero.cls,
        )
      : [4, 8].map((v) => piece(id, v)),
  );

  const goal = (metric: string) =>
    Math.max(0, ...FEATS.filter((f) => f.metric === metric).map((f) => f.goals[2]));
  const counts = { ...s.counts };
  const COUNTS: CountId[] = [
    'duels',
    'ambushes',
    'flawless',
    'gold',
    'pieces',
    'legends',
    'forged',
    'upgrades',
    'infused',
    'potions',
    'meals',
    'dismantled',
    'quests',
    'days',
    'dungeons',
    'rifts',
    'uniques',
    'shadows',
    'camps',
    'spirits',
    'shifts',
  ];
  for (const k of COUNTS) counts[k] = Math.max(counts[k] ?? 0, goal(k));
  counts.bestPlus = 10;
  counts.raidRank = RANKS.length;
  const total = (k: keyof Save['totals']) => Math.max(s.totals[k], goal(k));

  const kills = { ...s.codex?.kills };
  const items: string[] = [];
  for (const p of PAGES) {
    if (p.kind === 'monstruo') {
      const k = p.boss ? p.id + '*' : p.id;
      kills[k] = Math.max(kills[k] ?? 0, 100);
    } else if (p.kind === 'equipo')
      items.push(...VARIANTS.map((variant) => itemKey({ ...p, variant }, s.hero.cls)));
  }

  return modernize({
    ...s,
    dev: true,
    roles: undefined,
    level,
    xp: 0,
    points: Math.max(s.points, 30),
    stats: Object.fromEntries(
      Object.entries(s.stats).map(([k, n]) => [k, Math.max(n, 99)]),
    ) as Record<StatId, number>,
    skills,
    gold: Math.max(s.gold, 999_999),
    essence: Math.max(s.essence, 99_999),
    potions: Math.max(s.potions, 99),
    hp: 1,
    // A weapon in hand would send the gift to sleep.
    equip: Object.fromEntries(
      SLOTS.filter(({ id }) => id !== 'arma' || !s.quirk || s.equip.arma).map(({ id }) => [
        id,
        piece(id, 0),
      ]),
    ),
    bag: [...spare, ...own],
    counts,
    totals: {
      walk: total('walk'),
      wins: total('wins'),
      raids: total('raids'),
      chests: total('chests'),
    },
    codex: { items, kills },
    realm: {
      x: 0,
      z: 3,
      face: Math.PI,
      map: MAP,
      ...(s.realm?.map === MAP && s.realm),
      towns: TOWNS.map((_, i) => i),
    },
    spirits: MONSTER_IDS.flatMap((monster) =>
      [false, true].map((boss) => ({
        key: shadowKey(monster, boss),
        monster,
        boss,
        name: boss ? MONSTERS[monster].boss : MONSTERS[monster].name,
        rank: 5 as const,
        n: MAX_BOND,
      })),
    ),
    mounts: MOUNTS.map((m) => m.id),
    mats: Object.fromEntries(MAT_IDS.map((m) => [m, Math.max(s.mats?.[m] ?? 0, 99)])),
    finds: [
      ...new Set([
        ...(s.finds ?? []),
        ...[0, 1, 2, 3, 4, 5].map((i) => 'm' + i),
        ...UNIQUES.flatMap((_, i) => (i === SELF ? [] : ['u' + i])),
      ]),
    ],
    tower: { week: weekId(), top: 0, paid: [], ...s.tower, best: Math.max(s.tower?.best ?? 0, 60) },
    // The choice of the throne is left to the player.
    monarch: { xp: 0, paths: {}, ...s.monarch, level: Math.max(s.monarch?.level ?? 0, 30) },
    seven: { won: LEGENDS.map((_, i) => i), boon: s.seven?.boon },
    home: s.home ?? { stands: [null, null, null, null], store: [] },
    story: STORY.flatMap((c) => c.quests.map((q) => q.id)),
    feats: Object.fromEntries(FEATS.map((f) => [f.id, 3])),
  });
}
