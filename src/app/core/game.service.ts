import { computed, effect, Injectable, signal } from '@angular/core';
import { CLASSES } from './data';
import { Daily, Encounter, Hero, Item, Look, Loot, Save, Slot, Spot, StatId } from './models';
import {
  derive,
  infuseCost,
  respecCost,
  dismantleValue,
  forgeCost,
  hunterRank,
  itemPower,
  MAX_PLUS,
  potionCost,
  rollItem,
  starterGear,
  upgradeChance,
  upgradeCost,
  xpNeeded,
  ZoneId,
} from './rules';
import { ElementId, elementOf } from './elements';
import { bonusOf, canLearn, cleanLearned, equippedSkills, freePoints, TREES } from './skills';
import { randomSeed, Rng } from './rng';

const KEY = 'realrpg.save';
export const BAG_SIZE = 40;

const today = () => new Date().toLocaleDateString('sv');
const freshDaily = (): Daily => ({ date: today(), walk: 0, wins: 0, chests: 0, claimed: [] });

export const DAILIES = [
  { id: 'walk', label: 'Camina 1 km', goal: 1000, unit: 'm' },
  { id: 'wins', label: 'Gana 5 combates', goal: 5, unit: '' },
  { id: 'chests', label: 'Abre 3 cofres', goal: 3, unit: '' },
] as const;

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
      s.daily &&
      s.totals &&
      Array.isArray(s.bag) &&
      [s.level, s.xp, s.gold, s.essence, s.potions, s.hp].every(Number.isFinite);
    return ok ? s : null;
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

/** Owns the save file. Every change goes through here and is stored on the device. */
@Injectable({ providedIn: 'root' })
export class GameService {
  readonly save = signal<Save | null>(load());
  readonly encounter = signal<Encounter | null>(null);
  readonly shop = signal<Spot | null>(null);
  readonly toast = signal<{ text: string; color?: string } | null>(null);
  /** Set when a level is gained; the shell shows the level-up window. */
  readonly levelUp = signal<number | null>(null);

  readonly derived = computed(() => {
    const s = this.save();
    return s ? derive(s.hero.cls, s.level, s.stats, s.equip, bonusOf(s.hero.cls, s.skills)) : null;
  });
  readonly rank = computed(() => hunterRank(this.save()?.level ?? 1));
  readonly xpNeed = computed(() => xpNeeded(this.save()?.level ?? 1));

  private toastTimer?: ReturnType<typeof setTimeout>;

  constructor() {
    effect(() => {
      const s = this.save();
      try {
        if (s) localStorage.setItem(KEY, JSON.stringify(s));
      } catch {
        this.notify('No se puede guardar la partida en este navegador', 'var(--blood)');
      }
    });
  }

  create(hero: Hero) {
    this.save.set({
      v: 1,
      hero,
      level: 1,
      xp: 0,
      points: 3,
      stats: { ...CLASSES[hero.cls].base },
      gold: 100,
      essence: 5,
      potions: 3,
      hp: 1,
      equip: starterGear(hero.cls),
      bag: [],
      used: {},
      fedUntil: 0,
      daily: freshDaily(),
      totals: { walk: 0, wins: 0, raids: 0, chests: 0 },
    });
  }

  setLook(look: Look) {
    this.patch((s) => ({ hero: { ...s.hero, look } }));
  }

  restore(text: string): boolean {
    const s = parse(text);
    if (s) this.save.set(s);
    return !!s;
  }

  erase() {
    localStorage.removeItem(KEY);
    this.save.set(null);
  }

  notify(text: string, color?: string) {
    this.toast.set({ text, color });
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.toast.set(null), 2600);
  }

  private patch(fn: (s: Save) => Partial<Save>) {
    this.save.update((s) => (s ? { ...s, ...fn(s) } : s));
  }
  private daily(s: Save): Daily {
    return s.daily.date === today() ? s.daily : freshDaily();
  }

  /** Called from the map as the player moves. */
  walked(meters: number, zone: ZoneId) {
    this.patch((s) => {
      const d = this.daily(s);
      return {
        daily: { ...d, walk: d.walk + meters },
        totals: { ...s.totals, walk: s.totals.walk + meters },
        hp: Math.min(1, s.hp + meters * (zone === 'calma' ? 0.002 : 0.0008)),
      };
    });
  }

  addStat(id: StatId) {
    this.patch((s) =>
      s.points > 0 ? { points: s.points - 1, stats: { ...s.stats, [id]: s.stats[id] + 1 } } : {},
    );
  }

  /* ---------- skill tree ---------- */
  readonly learned = computed(() => {
    const s = this.save();
    return s ? cleanLearned(s.hero.cls, s.skills) : {};
  });
  readonly skillPoints = computed(() => {
    const s = this.save();
    return s ? freePoints(s.hero.cls, s.level, s.skills) : 0;
  });
  learn(id: string): boolean {
    const s = this.save();
    const node = s && TREES[s.hero.cls].flatMap((b) => b.nodes).find((n) => n.id === id);
    const l = this.learned();
    if (!s || !node || !canLearn(s.hero.cls, s.level, node, l)) return false;
    this.patch(() => ({ skills: { ...l, [id]: (l[id] ?? 0) + 1 } }));
    return true;
  }
  /** Gives every point back. */
  respec() {
    this.patch((s) => {
      const gold = respecCost(s.level);
      return s.gold >= gold ? { gold: s.gold - gold, skills: {}, loadout: undefined } : {};
    });
  }
  /** Puts a skill in a button; if it was in the other one, they swap. */
  setSkill(slot: 0 | 1, id: string) {
    this.patch((s) => {
      const now = equippedSkills(s.hero.cls, s.skills, s.loadout).map((k) => k.id);
      if (now[1 - slot] === id) now[1 - slot] = now[slot];
      now[slot] = id;
      return { loadout: now };
    });
  }

  /** Adds loot and returns whatever was turned into essence because the bag was full. */
  collect(loot: Loot): number {
    let overflow = 0;
    const before = this.save()?.level ?? 1;
    this.patch((s) => {
      const room = Math.max(0, BAG_SIZE - s.bag.length);
      const lost = loot.items.slice(room);
      overflow = lost.length;
      let level = s.level;
      let xp = s.xp + Math.round(loot.xp * (s.fedUntil > Date.now() ? 1.1 : 1));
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
        bag: [...loot.items.slice(0, room), ...s.bag],
      };
    });
    const after = this.save()?.level ?? 1;
    if (after > before) this.levelUp.set(after);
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
    this.patch((s) => {
      const d = this.daily(s);
      return {
        daily: { ...d, chests: d.chests + 1 },
        totals: { ...s.totals, chests: s.totals.chests + 1 },
      };
    });
  }

  finishFight(enc: Encounter, win: boolean, hp: number, potions: number) {
    this.patch((s) => {
      const d = this.daily(s);
      return {
        potions,
        hp: win ? Math.max(0.05, hp) : 0.35,
        gold: win ? s.gold : Math.round(s.gold * 0.95),
        daily: win ? { ...d, wins: d.wins + 1 } : d,
        totals: win
          ? {
              ...s.totals,
              wins: s.totals.wins + 1,
              raids: s.totals.raids + (enc.kind === 'incursion' ? 1 : 0),
            }
          : s.totals,
      };
    });
    if (win && enc.spotKey) this.use(enc.spotKey, enc.spotUntil ?? 0);
  }

  retreat(hp: number, potions: number) {
    this.patch(() => ({ hp: Math.max(0.05, hp), potions }));
  }

  readonly dailies = computed(() => {
    const s = this.save();
    const d = s ? this.daily(s) : freshDaily();
    return DAILIES.map((q) => ({
      ...q,
      value: Math.min(q.goal, Math.floor(d[q.id])),
      done: d[q.id] >= q.goal,
      claimed: d.claimed.includes(q.id),
    }));
  });
  claimDaily(id: string) {
    const s = this.save();
    if (!s || !this.dailies().some((q) => q.id === id && q.done && !q.claimed)) return;
    this.patch((v) => ({ daily: { ...this.daily(v), claimed: [...this.daily(v).claimed, id] } }));
    const gold = 60 + s.level * 12;
    this.collect({
      xp: Math.round(xpNeeded(s.level) * 0.15),
      gold,
      essence: 5,
      potions: 1,
      items: [],
    });
    this.notify(`+${gold} oro, +5 esencia, +1 poción`, '#f2c14e');
  }

  /* ---------- gear ---------- */
  canUse(item: Item): boolean {
    return !item.cls || item.cls === this.save()?.hero.cls;
  }
  equip(item: Item) {
    if (!this.canUse(item)) return;
    this.patch((s) => {
      const old = s.equip[item.slot];
      const bag = s.bag.filter((i) => i.id !== item.id);
      return { equip: { ...s.equip, [item.slot]: item }, bag: old ? [old, ...bag] : bag };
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
      if (this.canUse(item) && (!worn || itemPower(item) > itemPower(worn))) this.equip(item);
    }
  }
  dismantle(item: Item) {
    this.patch((s) =>
      s.bag.some((i) => i.id === item.id)
        ? { bag: s.bag.filter((i) => i.id !== item.id), essence: s.essence + dismantleValue(item) }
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
    }));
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
    }));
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
      s.potions > 0 && s.hp < 1 ? { potions: s.potions - 1, hp: Math.min(1, s.hp + 0.35) } : {},
    );
  }
  eat() {
    this.patch(() => ({ hp: 1, fedUntil: Date.now() + 20 * 60_000 }));
  }
}
