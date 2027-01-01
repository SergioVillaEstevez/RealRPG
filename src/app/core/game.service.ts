import { POWER } from '../audio/match';
import { sound } from '../audio/sound';
import { Arts, artsOf } from './arts';
import { boonOf, LOST, MARK, REST, sevenOf } from './legends';
import { computed, effect, Injectable, signal } from '@angular/core';
import { ARMS, CLASSES, itemName, START } from './data';
import {
  ClassId,
  CountId,
  Encounter,
  Hero,
  Item,
  Look,
  Loot,
  MatId,
  Rank,
  Run,
  Save,
  Shadow,
  Slot,
  Spot,
  StatId,
} from './models';
import { ARRIVAL, heightAt, MAP, plaza, type Source, TOWNS } from './realm';
import { formOf } from './forms';
import { bossPack, chestIn, newRun, RUN_VERSION } from './dungeon';
import { peakAt } from './peaks';
import { mapOf, newCave } from './cave';
import {
  arsenal,
  derive,
  disarmed,
  infuseCost,
  respecCost,
  dismantleValue,
  forgeCost,
  hunterRank,
  itemPower,
  MAX_PLUS,
  potionCost,
  rollItem,
  rollLoot,
  starterGear,
  upgradeChance,
  upgradeCost,
  xpNeeded,
  ZoneId,
} from './rules';
import { ElementId, elementOf } from './elements';
import { bonusOf, canLearn, cleanLearned, equippedSkills, freePoints, nodeOf } from './skills';
import { randomSeed, hash, Rng } from './rng';
import { SPEC_LEVEL, specCost, specOf, SPECS, squadOf } from './specs';
import { itemKey, killKey } from './lore';
import { CROWN, MonarchId, monarchOf, PathId, pointsLeft, reach, swapCost } from './monarch';
import { isLord, lawsOf, prize, towerOf } from './tower';
import { MOUNT_OF, stableOf } from './mounts';
import { GROWS, MOST, Piece, PIECES, Spot as Site } from './build';
import { added, BREW, canMake, gathered, RECIPES } from './craft';
import { Room, rummaged, Trinket, Visit } from './inside';
import { advance, Chat, chatWith, Deed, DIARY, Errand, errandDay } from './tales';
import { sawOf, sceneNow } from './scenes';
import { ROLES, rolesDue, rolesOf } from './styles';
import { CODES } from './codes';
import {
  ALERTS,
  AlertKind,
  attire,
  bless,
  BeastId,
  BEASTS,
  Chore,
  CropId,
  cropOf,
  dayOf,
  farmLevel,
  FOUND_OUT,
  Goods,
  gradeOf,
  GRADES,
  growth,
  JobId,
  jobOf,
  Life,
  newLife,
  plotsOf,
  REWARD,
  Tell,
  TELLS,
  tend,
  Tending,
  titleOf,
  today,
  untilDawn,
  wageOf,
  wants,
} from './life';
import { canStudy, QuirkId, quirkOf } from './quirks';
import { clock, skyNow } from './sky';
import {
  ALL,
  Board,
  chapterNow,
  chapterTasks,
  FEATS,
  featsOf,
  measure,
  dayId,
  modernize,
  noted,
  rolled,
  STORY,
  tasksOf,
  tierOf,
  TIERS,
} from './quests';
import { DAILY, Prize, TEN, wish, WISH } from './wishes';

const KEY = 'realrpg.save';
const priceOf = (k: Goods) => (k in BEASTS ? BEASTS[k as BeastId] : cropOf(k as CropId)).price;
export const BAG_SIZE = 40;
export const STORE_SIZE = 60;
export const HOME_COST = 2500;

function parse(raw: string | null): Save | null {
  try {
    const s = raw ? (JSON.parse(raw) as Save) : null;
    const ok =
      s?.v === 1 &&
      s.hero?.look &&
      CLASSES[s.hero.cls] &&
      s.stats &&
      s.equip &&
      s.used &&
      s.totals &&
      Array.isArray(s.bag) &&
      [s.level, s.xp, s.gold, s.essence, s.potions, s.hp].every(Number.isFinite);
    return ok ? shed(modernize(s)) : null;
  } catch {
    return null;
  }
}
function load(): Save | null {
  try {
    return parse(localStorage.getItem(KEY));
  } catch {
    return null;
  }
}

/** Puts every weapon in the rack, wherever it was, while the game has none. */
export function shed(s: Save): Save {
  if (ARMS) return s;
  const { arma, ...equip } = s.equip;
  const not = (i: Item | null | undefined) => i?.slot !== 'arma';
  const { home } = s;
  const all = [arma, ...s.bag, ...(home?.store ?? []), ...(home?.stands ?? [])];
  const arms = all.filter((i): i is Item => !!i && !not(i));
  if (!arms.length) return s;
  return {
    ...s,
    equip,
    bag: s.bag.filter(not),
    rack: [...(s.rack ?? []), ...arms],
    ...(home && {
      home: {
        ...home,
        store: home.store.filter(not),
        stands: home.stands.map((i) => (not(i) ? i : null)),
      },
    }),
  };
}

/** With the piece on. A weapon brings its role with it. */
const wielding = (s: Save, item: Item): Pick<Save, 'equip' | 'hero'> => ({
  equip: { ...s.equip, [item.slot]: item },
  hero: item.slot === 'arma' && item.cls ? { ...s.hero, cls: item.cls } : s.hero,
});

/** Owns the save file. Every change goes through here and is stored on the device. */
@Injectable({ providedIn: 'root' })
export class GameService {
  readonly save = signal<Save | null>(load());
  readonly encounter = signal<Encounter | null>(null);
  readonly shop = signal<Spot | null>(null);
  /** The house one has gone into. */
  readonly visit = signal<Visit | null>(null);
  readonly toast = signal<{ text: string; color?: string } | null>(null);
  /** Set when a level is gained; the shell shows the level-up window. */
  readonly levelUp = signal<number | null>(null);

  readonly derived = computed(() => {
    const s = this.save();
    if (!s) return null;
    const bonus = bonusOf(s);
    const now = Date.now();
    if ((s.brews?.atk ?? 0) > now) bonus.atk += 0.12;
    if ((s.brews?.def ?? 0) > now) bonus.def += 0.18;
    return derive(s.hero.cls, s.level, s.stats, s.equip, bonus);
  });
  readonly rank = computed(() => hunterRank(this.save()?.level ?? 1));
  readonly xpNeed = computed(() => xpNeeded(this.save()?.level ?? 1));

  /** Achievements and missions just completed, waiting for their banner. */
  readonly news = signal<{ over: string; title: string; icon: string; color: string }[]>([]);

  /** Just created: once its first scenes are over, it wakes up in the world. */
  newborn = false;
  /** How much of the world is ready, from none to one, while it is being loaded. */
  readonly loading = signal<number | null>(null);

  /** Scene of the tale on screen. */
  readonly scene = signal<string | null>(null);

  private toastTimer?: ReturnType<typeof setTimeout>;

  /** The other life, for those who have one. */
  readonly life = computed(() => this.save()?.life);
  readonly quirk = computed(() => (this.save() ? quirkOf(this.save()!) : undefined));
  private readonly body = computed(() => this.save()?.hero);
  private readonly worn = computed(() => this.save()?.equip);
  private readonly mask = computed(() => this.life()?.as);
  /** The one that others see: with the cape on, or in plain clothes. */
  readonly figure = computed(() => this.dressed(this.mask()));
  /** The same one ready to go out at night: what is on show in the menus. */
  readonly costume = computed(() => this.dressed('heroe'));
  private dressed(as?: Life['as']) {
    const [hero, equip, quirk] = [this.body(), this.worn(), this.quirk()];
    if (!hero || !equip) return undefined;
    return quirk && as ? attire({ hero, equip, quirk: quirk.id } as Save, as) : { hero, equip };
  }

  constructor() {
    clock.ahead = this.life()?.ahead ?? 0;
    effect(() => (clock.ahead = this.life()?.ahead ?? 0));
    effect(() => {
      const s = this.save();
      try {
        if (s) localStorage.setItem(KEY, JSON.stringify(s));
      } catch {
        this.notify('No se puede guardar la partida en este navegador', 'var(--blood)');
      }
    });
  }

  /** Whoever is born with a gift has no weapon, but has a trade to look for. */
  create(hero: Hero, quirk?: QuirkId) {
    const save: Save = {
      v: 1,
      hero,
      level: 1,
      xp: 0,
      points: 3,
      stats: { ...START },
      gold: 100,
      essence: 5,
      potions: 3,
      hp: 1,
      equip: starterGear(hero.cls),
      bag: [],
      // Only the weapon one woke up with; the others come with the levels.
      roles: [hero.cls],
      arsenal: true,
      realm: { ...ARRIVAL, towns: [0], map: MAP },
      used: {},
      fedUntil: 0,
      totals: { walk: 0, wins: 0, raids: 0, chests: 0 },
      ...(quirk && { quirk, mastery: {}, life: newLife(Date.now()) }),
    };
    clock.ahead = 0;
    if (quirk) delete save.equip.arma;
    this.save.set(shed(modernize(save)));
    this.newborn = true;
    this.cue();
  }

  setLook(look: Look) {
    this.patch((s) => ({ hero: { ...s.hero, look } }));
  }

  restore(text: string): boolean {
    const s = parse(text);
    if (s) this.save.set(s);
    return !!s;
  }

  /** Loads a copy made with "Guardar personaje". */
  async restoreFile(input: HTMLInputElement): Promise<boolean> {
    const text = await input.files?.[0]?.text();
    input.value = '';
    if (text === undefined) return false;
    const ok = this.restore(text);
    this.notify(
      ok ? 'Personaje cargado' : 'Ese archivo no es un personaje de RealRPG',
      ok ? undefined : 'var(--blood)',
    );
    return ok;
  }

  /** False when there is no such code. */
  redeem(text: string): boolean {
    const s = this.save();
    const word = text.trim().toLowerCase();
    const code = s && Object.hasOwn(CODES, word) && CODES[word];
    if (!code) return false;
    // Set at once: a banner for each achievement would take minutes.
    this.save.set(shed(code.apply(s)));
    this.news.set([]);
    this.notify(code.text, '#f2c14e');
    return true;
  }
  /** Test mode: puts on any piece straight from the codex. */
  summon(piece: Item) {
    const s = this.save();
    if (!s?.dev) return;
    const cls = piece.cls ?? s.hero.cls;
    const item: Item = {
      ...piece,
      id: 'libro-' + itemKey(piece, cls),
      level: s.level,
      name: itemName(piece.slot, piece.rank, piece.variant, cls),
    };
    this.patch((v) => {
      const old = v.equip[item.slot];
      const bag = v.bag.filter((i) => i.id !== item.id);
      return {
        ...wielding(v, item),
        // Pieces taken from the book go back to it.
        bag: old && !old.id.startsWith('libro-') ? [old, ...bag] : bag,
      };
    });
  }

  /** The character goes with everything: gear, bag, gold, skills, missions and codex. */
  erase() {
    localStorage.removeItem(KEY);
    this.save.set(null);
    this.encounter.set(null);
    this.shop.set(null);
    this.levelUp.set(null);
    this.news.set([]);
  }

  notify(text: string, color?: string) {
    this.toast.set({ text, color });
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.toast.set(null), 2600);
  }

  private patch(fn: (s: Save) => Partial<Save>) {
    const old = this.save();
    if (!old) return;
    const from = rolled(old);
    const to = { ...from, ...fn(from) };
    this.save.set(to);
    this.announce(from, to);
  }
  private tally(s: Save, more: Partial<Record<CountId, number>>): Save['counts'] {
    const counts = { ...s.counts };
    for (const [k, n] of Object.entries(more) as [CountId, number][])
      counts[k] = (counts[k] ?? 0) + n;
    return counts;
  }
  /** Compares before and after a change to tell what it completed. */
  private announce(from: Save, to: Save) {
    const [a, b] = [measure(from), measure(to)];
    const news: ReturnType<typeof this.news> = [];
    for (const x of FEATS) {
      const t = tierOf(x, b[x.metric]);
      if (t > tierOf(x, a[x.metric]))
        news.push({
          over: `Logro de ${TIERS[t - 1].name}`,
          title: x.name,
          icon: x.icon,
          color: TIERS[t - 1].color,
        });
    }
    const chapter = chapterNow(to);
    const open = (s: Save, m: typeof a) => [
      ...tasksOf('day', s, m),
      ...tasksOf('week', s, m),
      ...(chapter < STORY.length && chapterNow(s) === chapter ? chapterTasks(chapter, s, m) : []),
    ];
    const before = new Set(
      open(from, a)
        .filter((t) => t.done)
        .map((t) => t.id),
    );
    // A chapter that has just opened may come with goals met long ago: those stay quiet.
    const quiet = chapterNow(from) !== chapter;
    for (const t of open(to, b))
      if (t.done && !before.has(t.id) && !(quiet && t.id.startsWith('h-')))
        news.push({ over: 'Misión cumplida', title: t.label, icon: t.icon, color: '#58c7ff' });
    if (news.length) this.news.update((n) => [...n, ...news].slice(-6));
  }

  /** Called from the map as the player moves. */
  walked(meters: number, zone: ZoneId) {
    this.patch((s) => ({
      totals: { ...s.totals, walk: s.totals.walk + meters },
      hp: Math.min(1, s.hp + meters * (zone === 'calma' ? 0.002 : 0.0008)),
    }));
  }

  addStat(id: StatId) {
    sound.fx('recoge');
    this.patch((s) =>
      s.points > 0 ? { points: s.points - 1, stats: { ...s.stats, [id]: s.stats[id] + 1 } } : {},
    );
  }

  /* ---------- skill tree ---------- */
  readonly learned = computed(() => {
    const s = this.save();
    return s ? cleanLearned(s.skills) : {};
  });
  readonly skillPoints = computed(() => {
    const s = this.save();
    return s ? freePoints(s.level, s.skills) : 0;
  });
  learn(id: string): boolean {
    const s = this.save();
    const node = nodeOf(id);
    const l = this.learned();
    if (!s || !node || !rolesOf(s).includes(node.cls) || !canLearn(s.level, node, l)) return false;
    this.patch(() => ({ skills: { ...l, [id]: (l[id] ?? 0) + 1 } }));
    sound.fx('aprende');
    return true;
  }
  /** Wakes up another role, and puts its weapon in the bag. */
  rouse(cls: ClassId): boolean {
    const s = this.save();
    if (!s || !rolesDue(s) || rolesOf(s).includes(cls)) return false;
    const roles = [...rolesOf(s), cls];
    const rank = Math.max(0, (s.equip.arma?.rank ?? 0) - 1) as Rank;
    const gift = arsenal(
      s.level,
      rank,
      ROLES.filter((c) => c !== cls),
    );
    this.patch((v) => ({ roles, bag: [...gift, ...v.bag], codex: noted(v, gift) }));
    sound.fx('legendario');
    return true;
  }
  /** Gives every point back. */
  respec() {
    this.patch((s) => {
      const gold = respecCost(s.level);
      return s.gold >= gold ? { gold: s.gold - gold, skills: {}, loadouts: undefined } : {};
    });
  }
  /** Puts a skill in a button; if it was in the other one, they swap. */
  setSkill(slot: 0 | 1, id: string, cls: ClassId) {
    this.patch((s) => {
      const now = equippedSkills(cls, s.skills, s.loadouts?.[cls]).map((k) => k.id);
      if (now[1 - slot] === id) now[1 - slot] = now[slot];
      now[slot] = id;
      return { loadouts: { ...s.loadouts, [cls]: now } };
    });
  }

  /* ---------- speciality ---------- */
  readonly spec = computed(() => {
    const s = this.save();
    return s ? specOf(s.hero.cls, s.specs) : undefined;
  });
  readonly squad = computed(() => {
    const s = this.save();
    return s ? squadOf(s) : [];
  });
  /** One for each role. The first choice of each is free. */
  specialize(id: string): boolean {
    const s = this.save();
    const spec = SPECS.find((o) => o.id === id);
    if (!s || !spec || s.level < SPEC_LEVEL || s.specs?.[spec.cls] === id) return false;
    const gold = s.specs?.[spec.cls] ? specCost(s.level) : 0;
    if (s.gold < gold) return false;
    this.patch(() => ({ specs: { ...s.specs, [spec.cls]: id }, gold: s.gold - gold }));
    return true;
  }
  bind(shadow: Shadow) {
    this.patch((s) => {
      const old = s.shadows ?? [];
      const fresh = !old.some((o) => o.key === shadow.key);
      return {
        shadows: [shadow, ...old.filter((o) => o.key !== shadow.key)],
        counts: this.tally(s, { shadows: fresh ? 1 : 0 }),
      };
    });
  }
  /** Whether the gift is what comes out with the button of the shapes, and not a spirit. */
  readonly loose = computed(() => {
    const s = this.save();
    return !!s?.quirk && (!s.form || s.form === 'don' || !this.form());
  });
  readonly form = computed(() => {
    const s = this.save();
    return s && formOf(s);
  });
  /* ---------- wishes ---------- */
  /** Whether the gems of today are still waiting. */
  readonly gift = computed(() => !!this.save() && this.save()!.gift !== dayId(this.clock()));
  private readonly clock = signal(new Date());
  /** Takes the gems of the day. False when they had already been taken. */
  unwrap(): boolean {
    this.clock.set(new Date());
    if (!this.gift()) return false;
    this.patch((s) => ({ gift: dayId(this.clock()), gems: (s.gems ?? 0) + DAILY }));
    this.notify(`+${DAILY} gemas de hoy`, '#ff9ad5');
    return true;
  }
  /** Gems for something that has no loot of its own. */
  grant(gems: number, why: string) {
    this.patch((s) => ({ gems: (s.gems ?? 0) + gems }));
    this.notify(`${why}: +${gems} gemas`, '#ff9ad5');
  }
  /** Makes one wish, or ten. Nothing when there are not enough gems. */
  wish(times: 1 | 10): { prizes: Prize[]; overflow: number } | null {
    const s = this.save();
    const cost = times === 10 ? TEN : WISH;
    if (!s || (s.gems ?? 0) < cost) return null;
    const { prizes, spirits, hopes } = wish(s, times, new Rng(randomSeed()));
    const loot: Loot = { xp: 0, gold: 0, essence: 0, potions: 0, items: [], gems: 0 };
    const mats = { ...s.mats };
    for (const p of prizes) {
      if (p.kind === 'espiritu') loot.gems! += p.gems;
      else if (p.kind === 'pieza') {
        if (!ARMS) p.item = disarmed(p.item);
        loot.items.push(p.item);
      } else if (p.kind === 'material') mats[p.id] = (mats[p.id] ?? 0) + p.n;
      else if (p.kind === 'esencia') loot.essence += p.n;
      else if (p.kind === 'oro') loot.gold += p.n;
      else loot.potions += p.n;
    }
    this.patch((v) => ({
      gems: v.gems! - cost,
      ...{ spirits, hopes, mats },
      // The first one that comes is ready to be used.
      ...(!v.spirits?.length && spirits.length && { form: spirits[0].id }),
      counts: this.tally(v, { wishes: times }),
    }));
    return { prizes, overflow: this.collect(loot) };
  }
  /** The button of the shapes lets the gift loose, and not a spirit. */
  unleash() {
    this.patch(() => ({ form: 'don' }));
  }
  become(key: string) {
    this.patch((s) =>
      s.spirits?.some((o) => o.id === key) || (key === CROWN && s.monarch?.id) ? { form: key } : {},
    );
  }
  shifted() {
    this.patch((s) => ({ counts: this.tally(s, { shifts: 1 }) }));
  }
  /** The chest of a camp has been opened. */
  sacked() {
    this.patch((s) => ({ counts: this.tally(s, { camps: 1 }) }));
  }
  /** Calls a creature to the group, sending off the one that was called first. */
  rally(key: string) {
    const max = this.spec()?.pets?.count ?? 0;
    this.patch(() => {
      const now = this.squad().map((s) => s.key);
      if (now.includes(key)) return {};
      return { squad: [...now.slice(now.length >= max ? 1 : 0), key] };
    });
  }

  /** Adds loot and returns whatever was turned into essence because the bag was full. */
  /** `own` is the rank of the dungeon it comes from: a piece of the highest from any other is news. */
  collect(loot: Loot, own: Rank = 5): number {
    // Weapons are of no use to a gift.
    if (!ARMS || (this.quirk() && !this.save()!.equip.arma)) loot.items = loot.items.map(disarmed);
    let overflow = 0;
    const before = this.save()?.level ?? 1;
    const crown = this.save()?.monarch?.level ?? 0;
    this.patch((s) => {
      const room = Math.max(0, BAG_SIZE - s.bag.length);
      const lost = loot.items.slice(room);
      overflow = lost.length;
      let level = s.level;
      let xp = s.xp + Math.round(loot.xp * (s.fedUntil > Date.now() ? 1.1 : 1));
      const won = xp - s.xp;
      while (xp >= xpNeeded(level)) xp -= xpNeeded(level++);
      const gained = level - s.level;
      return {
        level,
        xp,
        points: s.points + gained * 3,
        hp: gained ? 1 : s.hp,
        gold: s.gold + loot.gold,
        essence: s.essence + loot.essence + lost.reduce((a, i) => a + dismantleValue(i), 0),
        potions: s.potions + loot.potions,
        ...(loot.gems && { gems: (s.gems ?? 0) + loot.gems }),
        bag: [...loot.items.slice(0, room), ...s.bag],
        codex: noted(s, loot.items),
        ...(s.monarch?.id && { monarch: reach(s.monarch, won) }),
        counts: this.tally(s, {
          gold: loot.gold,
          pieces: loot.items.length,
          legends: loot.items.filter((i) => i.rank === 5).length,
        }),
      };
    });
    const after = this.save()?.level ?? 1;
    if (after > before) this.levelUp.set(after);
    const jewel = own < 5 && loot.items.find((i) => i.rank === 5);
    if (jewel)
      this.news.update((n) => [
        ...n,
        { over: 'Un botín entre mil: rango S', title: jewel.name, icon: 'gem', color: '#ff4f6d' },
      ]);
    const m = this.save()?.monarch;
    if (m && m.level > crown) this.notify(`Monarca de nivel ${m.level}`, this.monarch()?.color);
    return overflow;
  }

  use(key: string, until: number) {
    this.patch((s) => {
      const now = Date.now();
      const used = Object.fromEntries(Object.entries(s.used).filter(([, t]) => t > now));
      return { used: { ...used, [key]: until } };
    });
  }

  openedChest() {
    this.patch((s) => ({ totals: { ...s.totals, chests: s.totals.chests + 1 } }));
  }

  finishFight(enc: Encounter, win: boolean, hp: number, potions: number) {
    this.patch((s) => {
      const drunk = { potions: Math.max(0, s.potions - potions) };
      if (!win)
        return {
          potions,
          hp: 0.35,
          gold: Math.round(s.gold * 0.95),
          counts: this.tally(s, drunk),
        };
      const raid = enc.kind === 'incursion';
      const kills = { ...s.codex?.kills };
      for (const f of enc.foes)
        if (f.monster) {
          const k = killKey(f.monster, f.boss);
          kills[k] = (kills[k] ?? 0) + 1;
        }
      // The gear of rivals and companions goes into the book too.
      const people = [...enc.foes.flatMap((f) => (f.hunter ? [f.hunter] : [])), ...enc.allies];
      const seen = people.flatMap((p) => Object.values(p.equip));
      const counts = this.tally(s, {
        ...drunk,
        duels: enc.kind === 'rival' ? 1 : 0,
        ambushes: enc.kind === 'emboscada' ? 1 : 0,
        flawless: hp >= 0.9 ? 1 : 0,
        uniques: enc.unique === undefined ? 0 : 1,
      })!;
      if (raid) counts.raidRank = Math.max(counts.raidRank ?? 0, enc.rank + 1);
      return {
        potions,
        hp: Math.max(0.05, hp),
        codex: { ...noted(s, seen), kills },
        counts,
        totals: {
          ...s.totals,
          wins: s.totals.wins + 1,
          raids: s.totals.raids + (raid ? 1 : 0),
        },
      };
    });
    if (win && enc.spotKey) this.use(enc.spotKey, enc.spotUntil ?? 0);
    if (enc.kind === 'mazmorra') this.afterPack(enc, win);
    if (enc.world && win) {
      this.did({ do: 'matar', rank: enc.rank, n: enc.foes.length });
      if (enc.unique !== undefined) {
        this.found('u' + enc.unique);
        this.did({ do: 'unico', id: enc.unique });
        const mount = MOUNT_OF[enc.unique];
        if (mount) this.tame(mount);
      }
    }
    if (enc.legend !== undefined) this.afterLegend(enc.legend, win);
    // Falling in the virtual world means waking up in the last town, rested.
    if (enc.world && !win) this.wake();
  }

  /* ---------- the Seven ---------- */
  /** The power won from one of them that is at hand. */
  readonly boon = computed(() => {
    const s = this.save();
    return s ? boonOf(s) : null;
  });
  choose(boon: number) {
    this.patch((s) => (sevenOf(s).won.includes(boon) ? { seven: { ...sevenOf(s), boon } } : {}));
  }
  private afterLegend(i: number, win: boolean) {
    const now = Date.now();
    this.patch((s) => {
      const old = sevenOf(s);
      if (!win) return { seven: { ...old, next: now + MARK, mark: { by: i, until: now + MARK } } };
      const won = old.won.includes(i) ? old.won : [...old.won, i];
      return { seven: { won, boon: old.won.includes(i) ? old.boon : i, next: now + REST } };
    });
  }
  /** It went away, or was left behind. */
  lostLegend() {
    this.patch((s) => ({
      seven: { ...sevenOf(s), next: Math.max(sevenOf(s).next ?? 0, Date.now() + LOST) },
    }));
  }

  /* ---------- the gift ---------- */
  /** The gift wakes up in somebody who used to fight with weapons, or is changed for another. */
  awaken(quirk: QuirkId) {
    this.patch((s) => ({
      quirk,
      mastery: {},
      moves: undefined,
      arts: undefined,
      life: s.life ?? newLife(skyNow()),
    }));
    this.unarm();
  }
  /** Puts the weapon away for good, whatever there is in the bag. */
  unarm() {
    this.patch((s) => {
      const { arma, ...equip } = s.equip;
      return arma ? { equip, bag: [arma, ...s.bag] } : {};
    });
  }
  /** Back to steel for a while: the best of what one has, or something to begin with. */
  rearm() {
    const s = this.save()!;
    const best = Object.values(this.arms()).sort((a, b) => itemPower(b) - itemPower(a))[0];
    this.patch(() => wielding(s, best ?? starterGear(s.hero.cls).arma!));
    if (best) this.patch((v) => ({ bag: v.bag.filter((i) => i.id !== best.id) }));
  }
  study(id: string): boolean {
    const s = this.save()!;
    const q = this.quirk();
    if (!q || !canStudy(q, s.level, s.mastery, id)) return false;
    this.patch((v) => ({ mastery: { ...v.mastery, [id]: (v.mastery?.[id] ?? 0) + 1 } }));
    sound.fx('nivel');
    return true;
  }
  /** Changes the natures of the breath, or the art that the signs bring out. */
  attune(to: Partial<Arts>) {
    this.patch((s) => {
      const next = { ...artsOf(s)!, ...to };
      // Never the same one twice: they change places.
      if (next.a === next.b) next.b = to.a ? artsOf(s)!.a : undefined;
      return { arts: next };
    });
  }
  /** Leaves a technique in one of the two buttons; the other one never has the same. */
  arrange(slot: 0 | 1, move: number, now: [number, number]) {
    const next = [...now] as [number, number];
    if (now[1 - slot] === move) next[1 - slot] = now[slot];
    next[slot] = move;
    this.patch(() => ({ moves: next }));
  }

  /* ---------- the other life ---------- */
  private living(fn: (l: Life, s: Save) => Partial<Life>, more?: (s: Save) => Partial<Save>) {
    this.patch((s) => (s.life ? { ...more?.(s), life: { ...s.life, ...fn(s.life, s) } } : {}));
  }
  /** Changes clothes. Whoever sees it draws conclusions. */
  dressAs(as: Life['as'], seen = false) {
    if (!this.life() || this.life()!.as === as) return;
    this.living(() => ({ as }));
    if (seen) this.tell('cambio');
  }
  /** Something that gives one away, or that makes them forget. */
  tell(what: Tell) {
    const l = this.life();
    if (!l) return;
    const doubt = Math.max(0, Math.min(100, l.doubt + TELLS[what]));
    if (doubt < 100) return this.living(() => ({ doubt }));
    const job = l.job;
    this.living(() => ({
      doubt: FOUND_OUT.doubt,
      ...(job && { days: { ...l.days, [job]: Math.max(0, (l.days[job] ?? 0) - FOUND_OUT.days) } }),
    }));
    this.news.update((n) => [
      ...n,
      { over: 'Te han pillado', title: 'Cuesta una explicación larga y algo de confianza en el trabajo', icon: 'eye', color: '#ff4f6d' }, // prettier-ignore
    ]);
  }
  takeJob(job: JobId) {
    this.living((l) => ({ job, shift: { ...today(l, skyNow()), n: 0 } }));
    this.notify(`Ahora trabajas de ${jobOf(job)!.name.toLowerCase()}`, jobOf(job)!.color);
  }
  /** Work done. When the day's share is over, it is paid. */
  work(chore: Chore, n = 1, who?: string) {
    const [l, s] = [this.life(), this.save()!];
    const job = jobOf(l?.job);
    if (!l || !job?.counts.includes(chore)) return;
    const old = today(l, skyNow());
    if (old.paid) return;
    const shift = { ...old, n: Math.min(job.need, old.n + n) };
    if (who) shift.who = [...(old.who ?? []), who];
    if (shift.n < job.need) return this.living(() => ({ shift }));
    const days = l.days[job.id] ?? 0;
    const gold = wageOf(job, days, s.level);
    this.living(() => ({
      shift: { ...shift, paid: true },
      days: { ...l.days, [job.id]: days + 1 },
      doubt: Math.max(0, l.doubt + TELLS.trabajo),
    }));
    this.pay({ xp: Math.round(xpNeeded(s.level) * 0.12), gold });
    const up = gradeOf(days + 1) > gradeOf(days);
    this.news.update((x) => [
      ...x,
      {
        over: up ? 'Asciendes en el oficio' : 'Jornada terminada',
        title: up ? `${job.name}: ${GRADES[gradeOf(days + 1)]}` : `Has cobrado ${gold} de oro`,
        ...{ icon: job.icon, color: job.color },
      },
    ]);
    sound.fx('monedas');
  }
  /** The sun is up again: whoever did not turn up yesterday is missed. */
  dawn() {
    const l = this.life();
    if (!l) return;
    const day = dayOf(skyNow());
    if (l.shift.day === day) return;
    const missed = !!l.job && !l.shift.paid && l.shift.day === day - 1;
    this.living(() => ({ shift: { day, n: 0, paid: false } }));
    if (!missed) return;
    this.tell('faltar');
    this.notify('Ayer no terminaste tu jornada. Se nota tu ausencia', '#ffb070');
  }
  /** Until the sun comes up. */
  sleep() {
    const now = skyNow();
    this.living((l) => ({ ahead: l.ahead + untilDawn(now) + 2 }));
    clock.ahead = this.life()!.ahead;
    this.patch(() => ({ hp: 1 }));
    this.tell('dormir');
    this.dawn();
  }

  /* ---------- the farm ---------- */
  tendPlot(i: number, how: Tending): { n: number; crop: CropId } | null {
    const [l, s, now] = [this.life(), this.save()!, skyNow()];
    const p = l?.plots[i];
    if (!l || !p || i >= plotsOf(farmLevel(l.picked)) || wants(p, now) !== how) return null;
    const crop = cropOf(how === 'cosechar' ? p.crop! : l.seed);
    if (how === 'sembrar' && s.gold < crop.seed) return null;
    const plots = l.plots.map((q, j) => (j === i ? tend(q, how, now, crop.id) : q));
    const got = how === 'cosechar';
    const before = farmLevel(l.picked);
    this.living(
      () => ({
        plots,
        ...(got && {
          picked: l.picked + 1,
          store: { ...l.store, [crop.id]: (l.store[crop.id] ?? 0) + crop.gives },
        }),
      }),
      (v) => (how === 'sembrar' ? { gold: v.gold - crop.seed } : {}),
    );
    if (farmLevel(l.picked + (got ? 1 : 0)) > before)
      this.news.update((n) => [
        ...n,
        { over: 'La granja crece', title: `Nivel ${before + 2}: más surcos y otra semilla`, icon: 'leaf', color: '#8fe06a' }, // prettier-ignore
      ]);
    this.work('granja');
    return { n: got ? crop.gives : 1, crop: crop.id };
  }
  /** The gift goes over the whole field, once a day. How many plots it did something for. */
  blessField(): number {
    const [l, s, q, now] = [this.life(), this.save()!, this.quirk(), skyNow()];
    if (!l || !q || l.blessed === dayOf(now)) return 0;
    const open = plotsOf(farmLevel(l.picked));
    const { seed } = cropOf(l.seed);
    const seeds = Math.floor(s.gold / seed);
    const got = bless(l.plots.slice(0, open), q.id, now, l.seed, seeds);
    if (!got.done) return 0;
    this.living(
      () => ({ plots: [...got.plots, ...l.plots.slice(open)], blessed: dayOf(now) }),
      (v) => ({ gold: v.gold - got.sown * seed }),
    );
    this.work('granja', Math.min(4, got.done));
    return got.done;
  }
  pickSeed(seed: CropId) {
    this.living(() => ({ seed }));
  }
  /** Feeds them and takes what they give, once a day. */
  feed(): Partial<Record<BeastId, number>> | null {
    const [l, day] = [this.life(), dayOf(skyNow())];
    if (!l || l.fed === day || !Object.values(l.beasts).some(Boolean)) return null;
    this.living(() => {
      const store = { ...l.store };
      for (const [k, n] of Object.entries(l.beasts) as [BeastId, number][])
        store[k] = (store[k] ?? 0) + n;
      return { fed: day, store };
    });
    this.work('granja', 2);
    return l.beasts;
  }
  buyBeast(k: BeastId) {
    const [l, s] = [this.life()!, this.save()!];
    const b = BEASTS[k];
    if (s.gold < b.cost || (l.beasts[k] ?? 0) >= b.most) return;
    this.living(
      () => ({ beasts: { ...l.beasts, [k]: (l.beasts[k] ?? 0) + 1 } }),
      (v) => ({ gold: v.gold - b.cost }),
    );
    sound.fx('monedas');
  }
  /** Worth of everything in the barn. */
  readonly harvestValue = computed(() =>
    Object.entries(this.life()?.store ?? {}).reduce((a, [k, n]) => a + priceOf(k as Goods) * n, 0),
  );
  sellHarvest() {
    const gold = this.harvestValue();
    if (!gold) return;
    this.living(() => ({ store: {} }));
    this.pay({ gold });
    sound.fx('monedas');
  }

  /* ---------- calls for help ---------- */
  /** Somebody has been helped. In plain clothes nobody knows whom to thank, but they wonder. */
  rescue(kind: AlertKind) {
    const [l, s] = [this.life()!, this.save()!];
    const { fame, gold } = REWARD[kind];
    const known = l.as === 'heroe';
    const next = l.fame + (known ? fame : 0);
    this.living(() => ({ fame: next, saved: l.saved + 1 }));
    this.pay({ xp: Math.round(xpNeeded(s.level) * 0.15), gold: gold + s.level * 6, essence: 2 });
    this.news.update((n) => [
      ...n,
      {
        over: known ? `Fama +${fame}` : 'Alguien sin nombre ha ayudado',
        title:
          titleOf(next) !== titleOf(l.fame) ? `Ahora eres: ${titleOf(next)}` : ALERTS[kind].title,
        ...{ icon: ALERTS[kind].icon, color: '#ffd257' },
      },
    ]);
    if (!known) this.tell('poder');
  }

  /* ---------- virtual world ---------- */
  readonly realm = computed((): NonNullable<Save['realm']> => {
    const r = this.save()?.realm;
    if (r?.map === MAP) return r;
    // The world has grown since: what stood there is now somewhere else.
    // It looks at the crystal: with it behind, there would be no room for the camera.
    return { ...plaza(TOWNS[0]), face: Math.PI, towns: r?.towns ?? [0], map: MAP };
  });
  setMode(mode: 'real' | 'virtual') {
    if (this.save()?.mode !== mode) this.patch(() => ({ mode }));
  }
  roam(change: Partial<NonNullable<Save['realm']>>) {
    const realm = { ...this.realm(), ...change };
    this.patch(() => ({ realm }));
  }
  /** The nearest town already known. */
  private wake() {
    const r = this.realm();
    const gap = (i: number) => Math.hypot(TOWNS[i].x - r.x, TOWNS[i].z - r.z);
    const near = r.towns.reduce((a, b) => (gap(b) < gap(a) ? b : a));
    // One's own tent, when it is closer.
    const far = (p: Piece) => Math.hypot(p.x - r.x, p.z - r.z);
    const tent = (this.save()!.built ?? [])
      .filter((p) => p.k === 'tienda')
      .sort((a, b) => far(a) - far(b))[0];
    const to =
      tent && far(tent) < gap(near)
        ? { x: tent.x + Math.sin(tent.a) * 2.4, z: tent.z + Math.cos(tent.a) * 2.4, face: tent.a }
        : { ...plaza(TOWNS[near]), face: Math.PI };
    this.patch(() => ({ hp: 1, realm: { ...r, ...to } }));
  }

  /** Tells the tale and the errands about something done, and pays for the steps it completes. */
  did(deed: Deed) {
    const s = this.save();
    if (!s) return;
    const { save, steps, ready } = advance(s, deed);
    if (!save.tale && !save.errands) return;
    this.patch(() => save);
    for (const e of ready) this.notify(`Encargo hecho. Vuelve con ${e.who}`, '#ffd257');
    for (const step of steps) {
      const { level } = this.save()!;
      this.pay(
        { xp: Math.round(xpNeeded(level) * 0.2), gold: 60 + level * 14, essence: 4, gems: 15 },
        step.gift,
      );
      this.news.update((n) => [
        ...n,
        { over: 'Historia', title: step.text, icon: 'scroll', color: '#ffd257' },
      ]);
    }
  }
  /** Starts the scene that is due now. True when there is one. */
  cue(): boolean {
    const id = this.save() && sceneNow(this.save()!);
    if (id) this.scene.set(id);
    return !!id;
  }
  /** The scene is over; the answer, if there was something to decide, has its own. */
  told(answer?: string) {
    const id = this.scene();
    if (!id) return;
    const again = sawOf(this.save()!, id);
    this.patch((s) => ({ finds: [...new Set([...(s.finds ?? []), 'h:' + id])] }));
    // Two in a row are told without going back to the game in between.
    this.scene.set(answer ?? (again ? null : (sceneNow(this.save()!) ?? null)));
  }
  chat(who: string, usual: string[]): Chat {
    return chatWith(this.save()!, who, usual);
  }
  /** Once everything has been said. */
  heard(who: string, chat: Chat, yes = true) {
    if (chat.kind === 'cuento' || chat.kind === 'hallado') this.did({ do: 'hablar', who });
    if (chat.kind === 'pide' && yes) this.takeOn(chat.errand);
    if (chat.kind === 'paga' && chat.errand) this.payErrand(chat.errand);
  }
  private mark(id: string, n: number) {
    const day = errandDay();
    this.patch((s) => ({
      errands: { day, list: { ...(s.errands?.day === day ? s.errands.list : {}), [id]: n } },
    }));
  }
  private takeOn(e: Errand) {
    this.mark(e.id, 0);
    this.notify(`Encargo aceptado: ${e.text}`, '#ffd257');
  }
  private payErrand(e: Errand) {
    const s = this.save()!;
    if (s.errands?.list[e.id] === -1) return;
    this.mark(e.id, -1);
    this.patch((v) => ({ counts: this.tally(v, { quests: 1 }) }));
    this.pay(
      {
        xp: Math.round(xpNeeded(s.level) * 0.18),
        gold: 70 + s.level * 14 + e.rank * 30,
        essence: 3 + e.rank * 2,
        potions: 1,
        gems: 5 + e.rank * 2,
      },
      // Going far for someone deserves a piece.
      e.kind === 'llevar' || e.kind === 'buscar' ? e.rank : undefined,
    );
  }
  /** Something found once and for all. False when it already was. */
  found(id: string): boolean {
    if (this.save()?.finds?.includes(id)) return false;
    this.patch((s) => ({ finds: [...(s.finds ?? []), id] }));
    const pages = this.save()!.finds!.filter((f) => f[0] === 'n').length;
    if (id[0] === 'n' && pages === DIARY.length) this.tame('alba');
    return true;
  }
  private tame(id: string) {
    const s = this.save()!;
    if (s.mounts?.includes(id)) return;
    this.patch((v) => ({ mounts: [...(v.mounts ?? []), id], mount: id }));
    const m = stableOf(this.save()!).find((x) => x.id === id)!;
    this.news.update((n) => [
      ...n,
      { over: 'Nueva montura', title: m.name, icon: 'paw', color: '#7fe0ff' },
    ]);
  }
  ride(id: string) {
    this.patch((s) => (stableOf(s).some((m) => m.id === id) ? { mount: id } : {}));
  }
  gather(mats: Partial<Record<MatId, number>>) {
    this.patch((s) => ({ mats: added(s.mats, mats) }));
    for (const [mat, n] of Object.entries(mats) as [MatId, number][])
      this.did({ do: 'recoger', mat, n });
    for (const [mat, n] of Object.entries(mats) as [MatId, number][]) this.work(mat, n);
  }
  /** Puts up a piece where `aim` said. */
  build({ no, ...p }: Site): boolean {
    const s = this.save()!;
    if (no || !canMake(s, PIECES[p.k].needs) || (s.built?.length ?? 0) >= MOST) return false;
    this.patch(() => ({
      mats: added(s.mats, PIECES[p.k].needs, -1),
      built: [...(s.built ?? []), p],
    }));
    return true;
  }
  /** Mountains have risen where there were none: what they buried comes back as materials. */
  unearth() {
    const s = this.save();
    const lost = (s?.built ?? []).filter(
      (p) => peakAt(p.x, p.z) >= 0 && Math.abs(heightAt(p.x, p.z) - p.y) > 2.5,
    );
    if (!lost.length) return;
    this.patch((s) => ({
      mats: lost.reduce((all, p) => added(all, PIECES[p.k].needs), s.mats),
      built: s.built!.filter((p) => !lost.includes(p)),
    }));
    this.notify(
      'Una montaña ha crecido donde construiste: recuperas todos los materiales',
      '#ffd257',
    );
  }
  /** Takes it down and gives back everything it was made of. */
  raze(i: number) {
    const p = this.save()?.built?.[i];
    if (!p) return;
    this.patch((s) => ({
      mats: added(s.mats, PIECES[p.k].needs),
      built: s.built!.filter((_, j) => j !== i),
    }));
  }
  /** What the garden has given, or nothing if it is still growing. */
  harvest(i: number): Partial<Record<MatId, number>> | undefined {
    const p = this.save()?.built?.[i];
    if (p?.k !== 'huerto' || (p.t ?? 0) > Date.now()) return undefined;
    const mats = { hierba: 4, escudo: 2 };
    this.patch((s) => ({
      built: s.built!.map((q, j) => (j === i ? { ...q, t: Date.now() + GROWS } : q)),
    }));
    this.gather(mats);
    return mats;
  }
  /** Until when something of a house has been used: it is there again the next day. */
  private tomorrow() {
    return new Date().setHours(24, 0, 0, 0);
  }
  /** Looks inside a piece of furniture. Nothing, if it was already done today. */
  rummage(key: string, kind: Room, rank: Rank): Trinket | null {
    const s = this.save()!;
    if ((s.used[key] ?? 0) > Date.now()) return null;
    const until = this.tomorrow();
    const got = rummaged(kind, rank, hash(key + until));
    this.use(key, until);
    this.gather(got.mats);
    if (got.gold || got.potion)
      this.patch((v) => ({ gold: v.gold + got.gold, potions: v.potions + (got.potion ? 1 : 0) }));
    return got;
  }
  /** Prays at an altar: it heals, and once a day it also protects. */
  pray(key: string): boolean {
    const s = this.save()!;
    const first = !((s.used[key] ?? 0) > Date.now());
    if (first) this.use(key, this.tomorrow());
    this.patch((v) => ({
      hp: 1,
      ...(first && { brews: { ...v.brews, def: Math.max(v.brews?.def ?? 0, Date.now() + BREW) } }),
    }));
    return first;
  }
  /** Makes something out of what was gathered. The new piece, if it is one. */
  craft(id: string): Item | boolean {
    const s = this.save();
    const r = RECIPES.find((x) => x.id === id);
    if (!s || !r || !canMake(s, r.needs)) return false;
    const GEAR: Record<string, [Rank, Slot?]> = {
      pieza: [2],
      hoja: [3, 'arma'],
      filo: [4, 'arma'],
      coraza: [4, 'pecho'],
    };
    const piece = GEAR[id];
    if (piece && s.bag.length >= BAG_SIZE) return false;
    const mats = added(s.mats, r.needs, -1);
    const until = Date.now() + BREW;
    if (piece) {
      const rng = new Rng(randomSeed());
      const rolled = rollItem(rng, s.level, s.hero.cls, ...piece);
      const item = ARMS ? rolled : disarmed(rolled);
      this.patch((v) => ({
        mats,
        bag: [item, ...v.bag],
        codex: noted(v, [item]),
        counts: this.tally(v, { forged: 1, pieces: 1, legends: item.rank === 5 ? 1 : 0 }),
      }));
      return item;
    }
    const feast = (v: Save, k: number) => ({
      hp: 1,
      fedUntil: Math.max(v.fedUntil, Date.now() + BREW * k),
      counts: this.tally(v, { meals: 1 }),
    });
    this.patch((v) => ({
      mats,
      ...(id === 'fundir' && { essence: v.essence + 6 }),
      ...(id === 'pocion' && { potions: v.potions + 1 }),
      ...(id === 'guarda' && { brews: { ...v.brews, ward: until } }),
      ...(id === 'hoguera' && { hp: 1 }),
      ...(id === 'furia' && { brews: { ...v.brews, atk: until } }),
      ...(id === 'piedra' && { brews: { ...v.brews, def: until } }),
      ...(id === 'asado' && feast(v, 1)),
      ...(id === 'festin' && { ...feast(v, 3), brews: { ...v.brews, atk: until } }),
    }));
    return true;
  }

  /* ---------- home ---------- */
  buyHome(): boolean {
    const s = this.save();
    if (!s || s.home || s.gold < HOME_COST) return false;
    this.patch(() => ({
      gold: s.gold - HOME_COST,
      home: { stands: [null, null, null, null], store: [] },
    }));
    return true;
  }
  rest() {
    this.patch(() => ({ hp: 1 }));
  }
  /** From the bag to a stand; whatever was there goes back to the bag. */
  exhibit(slot: number, item: Item | null) {
    this.patch((s) => {
      if (!s.home) return {};
      const stands = [...s.home.stands];
      const old = stands[slot];
      stands[slot] = item;
      const bag = item ? s.bag.filter((i) => i.id !== item.id) : s.bag;
      if (old && bag.length >= BAG_SIZE) return {};
      return { home: { ...s.home, stands }, bag: old ? [old, ...bag] : bag };
    });
  }
  stash(item: Item) {
    this.patch((s) =>
      s.home && s.home.store.length < STORE_SIZE && s.bag.some((i) => i.id === item.id)
        ? {
            home: { ...s.home, store: [item, ...s.home.store] },
            bag: s.bag.filter((i) => i.id !== item.id),
          }
        : {},
    );
  }
  unstash(item: Item) {
    this.patch((s) =>
      s.home?.store.some((i) => i.id === item.id) && s.bag.length < BAG_SIZE
        ? {
            home: { ...s.home, store: s.home.store.filter((i) => i.id !== item.id) },
            bag: [item, ...s.bag],
          }
        : {},
    );
  }

  /* ---------- the tower and the throne ---------- */
  readonly tower = computed(() => towerOf(this.save() ?? {}));
  readonly laws = computed(() => lawsOf(this.tower().week));
  readonly monarch = computed(() => monarchOf(this.save() ?? {}));
  /** Begins a climb, rested, or goes on to the next floor of it. */
  climb(floor: number, fresh = false) {
    this.patch((s) => ({ tower: { ...towerOf(s), floor }, ...(fresh && { hp: 1 }) }));
  }
  /** Out of the tower: beaten or tired. */
  descend() {
    this.patch((s) => ({ tower: { ...towerOf(s), floor: undefined }, hp: 1 }));
  }
  /** A floor is clean. Its lord pays once a week. */
  conquer(floor: number): { loot: Loot; overflow: number } | null {
    const s = this.save()!;
    const t = towerOf(s);
    const pays = isLord(floor) && !t.paid.includes(floor);
    this.patch(() => ({
      tower: {
        ...t,
        best: Math.max(t.best, floor),
        top: Math.max(t.top, floor),
        paid: pays ? [...t.paid, floor] : t.paid,
        // Closing the game now does not ask for the same floor again.
        floor: floor + 1,
      },
      hp: Math.min(1, s.hp + 0.15),
    }));
    if (!pays) return null;
    const loot = { ...prize(floor, s.hero.cls, randomSeed()), gems: 40 };
    return { loot, overflow: this.collect(loot) };
  }
  /** The exam has been passed: there is a throne to choose. */
  ascend() {
    this.patch((s) => (s.monarch ? {} : { monarch: { level: 0, xp: 0, paths: {} }, hp: 1 }));
  }
  /** The first choice is free; the level goes along with any other. */
  reign(id: MonarchId): boolean {
    const m = this.save()?.monarch;
    if (!m || m.id === id) return false;
    const essence = m.id ? swapCost(m.level) : 0;
    if (this.save()!.essence < essence) return false;
    this.patch((s) => ({ monarch: { ...m, id }, essence: s.essence - essence, form: CROWN }));
    return true;
  }
  strengthen(id: PathId) {
    this.patch((s) =>
      s.monarch && pointsLeft(s.monarch) > 0
        ? {
            monarch: {
              ...s.monarch,
              paths: { ...s.monarch.paths, [id]: (s.monarch.paths[id] ?? 0) + 1 },
            },
          }
        : {},
    );
  }

  /* ---------- dungeons ---------- */
  /** The one left halfway, unless the game has since changed how maps are made. */
  readonly run = computed(() => {
    const r = this.save()?.run;
    return r?.v === RUN_VERSION ? r : null;
  });
  /** Everyone starts rested: at home there is no tavern to go to. */
  startRun(rank: Rank, rift?: Run['rift'], cave = false, deep = false) {
    this.patch((s) => ({
      run: {
        ...(cave
          ? newCave(randomSeed(), rank, s.level, deep)
          : newRun(randomSeed(), rank, s.level)),
        rift,
      },
      hp: 1,
    }));
  }
  explore(change: Partial<Run>) {
    if (this.run()) this.patch((s) => ({ run: { ...s.run!, ...change } }));
  }
  endRun() {
    this.patch(() => ({ run: undefined }));
  }
  private afterPack(enc: Encounter, win: boolean) {
    const run = this.run();
    if (!run || enc.pack === undefined) return;
    const map = mapOf(run);
    if (!win) {
      // Wakes up at the entrance, rested. What was beaten stays beaten.
      const { x, z } = map.rooms[0];
      this.patch(() => ({ hp: 1, run: { ...run, x, z, face: Math.PI } }));
      return;
    }
    const boss = enc.pack === bossPack(map);
    this.patch((s) => ({
      run: { ...run, dead: [...new Set([...run.dead, enc.pack!])] },
      counts: this.tally(s, { dungeons: boss ? 1 : 0, rifts: boss && run.rift ? 1 : 0 }),
    }));
    if (boss && run.rift) {
      this.use(run.rift.key, run.rift.until);
      if (run.rift.key.startsWith('rb')) this.did({ do: 'cerrar', id: run.rank });
    }
  }
  /** Opens a chest of the run and gives what it holds. */
  loot(i: number): { loot: Loot; overflow: number } | null {
    const run = this.run();
    if (!run || run.opened.includes(i)) return null;
    const map = mapOf(run);
    const loot = chestIn(map, run, i, this.save()!.hero.cls);
    this.explore({
      opened: [...run.opened, i],
      key: run.key || map.chests[i].kind === 'llave',
    });
    this.openedChest();
    return { loot, overflow: this.collect(loot, run.rank) };
  }
  /** Breaks a vein of the cave and gives what was in it. */
  mine(i: number): Partial<Record<MatId, number>> | null {
    const run = this.run();
    const v = run && mapOf(run).veins?.[i];
    if (!v || run.mined?.includes(i)) return null;
    this.explore({ mined: [...(run.mined ?? []), i] });
    const mats = gathered({ ...v, kind: 'veta', rank: run.rank } as Source, false, false);
    if (new Rng(v.seed).next() < 0.05 + run.rank * 0.03) mats.diamante = 1;
    this.gather(mats);
    return mats;
  }
  drinkSpring() {
    this.patch((s) => ({ hp: 1, run: { ...s.run!, drunk: true } }));
  }
  /** Same potion as in a fight. */
  sip() {
    const { potions, hp } = this.save() ?? { potions: 0, hp: 1 };
    if (potions && hp < 1) sound.fx('pocion');
    this.patch((s) =>
      s.potions < 1 || s.hp >= 1
        ? {}
        : {
            potions: s.potions - 1,
            hp: Math.min(1, s.hp + 0.35),
            counts: this.tally(s, { potions: 1 }),
          },
    );
  }

  /** Life as it stands in the middle of a fight out in the world. */
  wounded(hp: number) {
    this.patch(() => ({ hp: Math.max(0.01, Math.min(1, hp)) }));
  }
  retreat(hp: number, potions: number) {
    this.patch((s) => ({
      hp: Math.max(0.05, hp),
      potions,
      counts: this.tally(s, { potions: Math.max(0, s.potions - potions) }),
    }));
  }

  /* ---------- missions and achievements ---------- */
  private readonly today = computed(() => {
    const s = this.save();
    return s && rolled(s);
  });
  readonly metrics = computed(() => {
    const s = this.today();
    return s && measure(s);
  });
  readonly board = computed(() => {
    const s = this.today();
    const m = this.metrics();
    const of = (b: Board) => {
      const list = s && m ? tasksOf(b, s, m) : [];
      const all = list.length > 0 && list.every((t) => t.claimed);
      const paid = !!s?.rounds?.[b].claimed.includes(ALL);
      return { list, bonus: all && !paid, paid };
    };
    return { day: of('day'), week: of('week') };
  });
  readonly chapter = computed(() => {
    const s = this.today();
    return s ? chapterNow(s) : 0;
  });
  readonly story = computed(() => {
    const s = this.today();
    const m = this.metrics();
    return s && m ? STORY.map((_, i) => chapterTasks(i, s, m)) : [];
  });
  readonly feats = computed(() => {
    const s = this.today();
    const m = this.metrics();
    return s && m ? featsOf(s, m) : [];
  });
  /** Rewards waiting in each tab of the missions screen. */
  readonly waiting = computed(() => {
    const { day, week } = this.board();
    const open = (l: { done: boolean; claimed: boolean }[]) =>
      l.filter((t) => t.done && !t.claimed).length;
    return {
      historia: open(this.story()[this.chapter()] ?? []),
      dia: open(day.list) + (day.bonus ? 1 : 0),
      semana: open(week.list) + (week.bonus ? 1 : 0),
      logros: this.feats().filter((f) => f.ready).length,
    };
  });
  readonly title = computed(() => {
    const s = this.save();
    const f = s?.title && FEATS.find((x) => x.id === s.title);
    const worn = f && (s.feats?.[f.id] ?? 0) >= 3 ? f.title : '';
    return worn || (s && monarchOf(s)?.name) || '';
  });

  private pay(loot: Partial<Loot>, minRank?: number) {
    const s = this.save()!;
    const items =
      minRank === undefined
        ? []
        : [
            (ARMS ? (i: Item) => i : disarmed)(
              rollLoot(new Rng(randomSeed()), s.level, s.hero.cls, Math.min(5, minRank)),
            ),
          ];
    const full = { xp: 0, gold: 0, essence: 0, potions: 0, items, ...loot };
    const lost = this.collect(full);
    this.notify(
      [
        full.gold && `+${full.gold} oro`,
        full.essence && `+${full.essence} esencia`,
        full.gems && `+${full.gems} gemas`,
        full.potions && `+${full.potions} ${full.potions > 1 ? 'pociones' : 'poción'}`,
        ...items.map((i) => (lost ? `${i.name}, convertido en esencia` : i.name)),
      ]
        .filter(Boolean)
        .join(', '),
      '#f2c14e',
    );
  }
  claimTask(board: Board, id: string) {
    const b = this.board()[board];
    const bonus = id === ALL && b.bonus;
    if (!bonus && !b.list.some((t) => t.id === id && t.done && !t.claimed)) return;
    this.patch((s) => {
      const r = s.rounds!;
      return {
        rounds: { ...r, [board]: { ...r[board], claimed: [...r[board].claimed, id] } },
        counts: this.tally(s, { quests: bonus ? 0 : 1 }),
      };
    });
    const { level } = this.save()!;
    const week = board === 'week';
    if (bonus) return this.pay({ essence: week ? 40 : 10, gems: week ? 100 : 30 }, week ? 3 : 1);
    this.pay({
      xp: Math.round(xpNeeded(level) * (week ? 0.3 : 0.12)),
      gold: week ? 160 + level * 30 : 45 + level * 10,
      essence: week ? 15 : 4,
      potions: week ? 2 : 1,
      gems: week ? 30 : 10,
    });
  }
  claimStory(id: string) {
    const c = this.chapter();
    if (!this.story()[c]?.some((t) => t.id === id && t.done && !t.claimed)) return;
    this.patch((s) => ({
      story: [...(s.story ?? []), id],
      counts: this.tally(s, { quests: 1 }),
    }));
    const { level } = this.save()!;
    this.pay(
      {
        xp: Math.round(xpNeeded(level) * 0.25),
        gold: 80 + level * 18,
        essence: 8 + c * 2,
        gems: 25 + c * 5,
      },
      // The last one of a chapter brings a piece of its rank.
      this.chapter() > c ? c : undefined,
    );
  }
  claimFeat(id: string) {
    const f = this.feats().find((x) => x.id === id);
    if (!f?.ready) return;
    this.patch((s) => ({ feats: { ...s.feats, [id]: f.paid + 1 } }));
    const { level, title } = this.save()!;
    this.pay({ gold: (f.paid + 1) * (90 + level * 15), essence: [10, 25, 60][f.paid], gems: [15, 40, 100][f.paid] }); // prettier-ignore
    if (f.paid === 2 && !title) this.wear(id);
  }
  /** Shows the title of an achievement under the name; none takes it off. */
  wear(id?: string) {
    this.patch(() => ({ title: id }));
  }

  /* ---------- gear ---------- */
  equip(item: Item) {
    sound.fx('equipa');
    this.patch((s) => {
      const old = s.equip[item.slot];
      const bag = s.bag.filter((i) => i.id !== item.id);
      return { ...wielding(s, item), bag: old ? [old, ...bag] : bag };
    });
  }
  unequip(slot: Slot) {
    this.patch((s) => {
      const item = s.equip[slot];
      if (!item || s.bag.length >= BAG_SIZE) return {};
      const equip = { ...s.equip };
      delete equip[slot];
      return { equip, bag: [item, ...s.bag] };
    });
  }
  equipBest() {
    const s = this.save();
    if (!s) return;
    for (const item of [...s.bag].sort((a, b) => itemPower(b) - itemPower(a))) {
      const worn = this.save()!.equip[item.slot];
      if (this.suits(item) && (!worn || itemPower(item) > itemPower(worn))) this.equip(item);
    }
  }
  /** Whether it goes with the way one is fighting now. */
  suits(item: Item): boolean {
    const s = this.save();
    return !item.cls || !s?.equip.arma || item.cls === s.hero.cls;
  }
  /** The best weapon of each role that one carries. */
  readonly arms = computed(() => {
    const s = this.save();
    const best: Partial<Record<ClassId, Item>> = {};
    for (const i of s ? s.bag : []) {
      const c = i.slot === 'arma' && i.cls;
      if (c && (!best[c] || itemPower(i) > itemPower(best[c]!))) best[c] = i;
    }
    if (s?.equip.arma) best[s.hero.cls] = s.equip.arma;
    return best;
  });
  /** Takes out the best weapon of a role. */
  wield(cls: ClassId): boolean {
    const item = this.arms()[cls];
    if (!item || item.id === this.save()?.equip.arma?.id) return false;
    this.equip(item);
    return true;
  }
  dismantle(item: Item) {
    sound.fx('rompe');
    this.patch((s) =>
      s.bag.some((i) => i.id === item.id)
        ? {
            bag: s.bag.filter((i) => i.id !== item.id),
            essence: s.essence + dismantleValue(item),
            counts: this.tally(s, { dismantled: 1 }),
          }
        : {},
    );
  }

  /* ---------- shops ---------- */
  upgrade(item: Item): 'ok' | 'fail' | 'no' {
    const s = this.save();
    const cost = upgradeCost(item);
    if (!s || item.plus >= MAX_PLUS || s.gold < cost.gold || s.essence < cost.essence) return 'no';
    const ok = Math.random() < upgradeChance(item);
    const better = ok ? { ...item, plus: item.plus + 1 } : item;
    this.patch((v) => ({
      gold: v.gold - cost.gold,
      essence: v.essence - cost.essence,
      bag: v.bag.map((i) => (i.id === item.id ? better : i)),
      equip: v.equip[item.slot]?.id === item.id ? { ...v.equip, [item.slot]: better } : v.equip,
      counts: {
        ...this.tally(v, { upgrades: ok ? 1 : 0 }),
        bestPlus: Math.max(v.counts?.bestPlus ?? 0, better.plus),
      },
    }));
    sound.fx('forja');
    sound.fx(ok ? 'raro' : 'niega', { late: 0.75 });
    return ok ? 'ok' : 'fail';
  }
  infuse(item: Item, element: ElementId): boolean {
    const s = this.save();
    const cost = infuseCost(item);
    if (!s || item.slot !== 'arma' || elementOf(item) === element) return false;
    if (s.gold < cost.gold || s.essence < cost.essence) return false;
    const next = { ...item, element };
    this.patch((v) => ({
      gold: v.gold - cost.gold,
      essence: v.essence - cost.essence,
      bag: v.bag.map((i) => (i.id === item.id ? next : i)),
      equip: v.equip.arma?.id === item.id ? { ...v.equip, arma: next } : v.equip,
      counts: this.tally(v, { infused: 1 }),
    }));
    sound.fx(POWER[element]);
    return true;
  }
  forge(slot: Slot): Item | null {
    const s = this.save();
    if (!s) return null;
    const cost = forgeCost(s.level);
    if (s.gold < cost.gold || s.essence < cost.essence || s.bag.length >= BAG_SIZE) return null;
    const item = rollItem(new Rng(randomSeed()), s.level, s.hero.cls, 1, slot);
    this.patch((v) => ({
      gold: v.gold - cost.gold,
      essence: v.essence - cost.essence,
      bag: [item, ...v.bag],
      codex: noted(v, [item]),
      counts: this.tally(v, { forged: 1, pieces: 1, legends: item.rank === 5 ? 1 : 0 }),
    }));
    return item;
  }
  buyPotion() {
    this.patch((s) => {
      const price = potionCost(s.level);
      return s.gold >= price ? { gold: s.gold - price, potions: s.potions + 1 } : {};
    });
  }
  drinkPotion() {
    this.patch((s) =>
      s.potions > 0 && s.hp < 1
        ? {
            potions: s.potions - 1,
            hp: Math.min(1, s.hp + 0.35),
            counts: this.tally(s, { potions: 1 }),
          }
        : {},
    );
  }
  eat() {
    this.patch((s) => ({
      hp: 1,
      fedUntil: Date.now() + 20 * 60_000,
      counts: this.tally(s, { meals: 1 }),
    }));
  }
}
