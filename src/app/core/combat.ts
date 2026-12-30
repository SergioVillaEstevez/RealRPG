import { CLASSES, MONSTERS, Skill } from './data';
import { ClassId, Derived, Encounter, Foe } from './models';
import { Rng } from './rng';
import { AFFINITY, ElementId, ELEMENTS } from './elements';
import { Kit, noBonus } from './skills';
import { follow, Limb } from './strings';
import { Evasion, EVASIONS, Hold, STYLES } from './styles';

export type CombatEvent =
  /** Negative numbers are the player's creatures, from -1 down. */
  | { t: 'attack'; who: number; step?: number }
  | { t: 'skill'; skill: Skill; ultimate: boolean }
  | {
      t: 'damage';
      amount: number;
      crit: boolean;
      who: number;
      color?: string;
      /** Damage over time and extra elemental hits. */
      proc?: boolean;
      /** 1 weakness, -1 resistance. */
      match?: number;
    }
  | { t: 'element'; element: ElementId }
  | { t: 'echo' }
  | { t: 'revive' }
  | { t: 'windup'; heavy: boolean; time: number }
  | { t: 'strike'; heavy: boolean }
  | { t: 'hurt'; who: number; amount: number; absorbed: boolean }
  /** `trick` when the double or the flash of light were ready. */
  | { t: 'dodge'; perfect: boolean; kind: Evasion; trick: boolean }
  | { t: 'parry' }
  /** The double took the blow and burst. */
  | { t: 'pop' }
  | { t: 'heal'; amount: number }
  | { t: 'down'; who: number }
  | { t: 'enrage' }
  | { t: 'foeDead'; index: number }
  | { t: 'nextFoe'; index: number }
  | { t: 'end'; win: boolean };

export interface Fighter {
  hp: number;
  max: number;
  atk: number;
  def: number;
  cd: number;
  cls: ClassId;
}

const DODGE_TIME = 0.42;
const DODGE_CD = 1.05;
/** Seconds the double waits to be hit. */
const DOUBLE = 3;
export type Source = 'basic' | 'skill' | 'ult' | 'proc';
export const mitigation = (def: number) => 130 / (130 + def);

/** 1 when the weapon's element is the foe's weakness, -1 when it resists it. */
export function matchOf(kit: Kit, foe: Foe): number {
  const m = foe.monster && AFFINITY[foe.monster];
  if (!m || !kit.element) return 0;
  return m.weak === kit.element ? 1 : m.resist === kit.element ? -1 : 0;
}
/** What the powers of the player add to a blow. Lives go from 0 to 1. */
export function might(
  { bonus: b }: Kit,
  from: Source,
  now: { hp: number; foeHp: number; combo: number; match: number; counter: boolean },
): number {
  let k = 1;
  if (now.counter) k *= 1 + b.counter;
  if (from === 'skill') k *= 1 + b.skill;
  if (from === 'ult') k *= 1 + b.ult;
  k *= 1 + b.fury * (1 - now.hp);
  k *= 1 + b.combo * Math.min(10, now.combo);
  if (now.foeHp < 0.35) k *= 1 + b.execute;
  return k * (now.match > 0 ? 1.3 : now.match < 0 ? 0.8 : 1);
}

/**
 * Real-time combat with no rendering in it: the screen feeds it input and frame
 * time and plays back the events it returns. Fighter 0 is always the player.
 */
export class Combat {
  readonly party: Fighter[];
  foeIndex = 0;
  foeHp: number;
  mana = 60;
  ult = 0;
  shield = 0;
  skillCd = [0, 0];
  dodgeCd = 0;
  attackCd = 0;
  potionCd = 0;
  over: 'win' | 'lose' | null = null;
  /** Remaining time of the enemy wind-up, or 0. */
  windup = 0;
  windupTotal = 1;
  heavy = false;
  enraged = false;
  stun = 0;
  time = 0;
  /** Seconds of burn left, poison doses and seconds left. */
  burn = 0;
  poison = 0;
  poisonTime = 0;
  frozen = 0;
  combo = 0;

  /** Place in the chain of the weapon. */
  link = -1;
  private last = -9;
  /** Seconds until the double or the flash of light are ready again. */
  trickCd = 0;
  double = 0;

  private events: CombatEvent[] = [];
  private pause = 1;
  private idle = 1.4;
  private dodging = 0;
  private perfect = false;
  private counter = false;
  private queue: {
    at: number;
    amount: number;
    color: string;
    from: Source;
    element?: boolean;
    stun?: number;
    /** One of the fists or the legs, which the other limb can cut short. */
    hand?: boolean;
  }[] = [];
  /** Which limb is giving a blow, and the seconds that it takes in all. */
  private giving: { limb: Limb; time: number } | null = null;
  private dot = 0;
  private revived = false;
  /** The way out of a blow, and the string that is being given, press by press. */
  readonly evasion: Evasion;
  trail = '';
  private readonly rng: Rng;
  /** Time until each creature attacks again. They take no damage. */
  private readonly pets: { atk: number; cd: number }[];

  constructor(
    readonly enc: Encounter,
    readonly cls: ClassId,
    readonly me: Derived,
    readonly level: number,
    hpFraction: number,
    allies: (Derived & { cls: ClassId })[] = [],
    public potions = 0,
    readonly kit: Kit = { bonus: noBonus(), skills: CLASSES[cls].skills },
    /** What the player fights with: the weapon of the class, or nothing. */
    readonly hold: Hold = cls,
  ) {
    this.evasion = kit.dodge ?? STYLES[hold].dodge;
    this.rng = new Rng(enc.seed ^ 0x5bd1e995);
    const fighter = (d: Derived, c: ClassId, f = 1): Fighter => ({
      hp: Math.max(1, Math.round(d.hp * f)),
      max: d.hp,
      atk: d.atk,
      def: d.def,
      cd: 1,
      cls: c,
    });
    this.pets = (kit.pets ?? []).map((p, i) => ({ atk: me.atk * p, cd: 1 + i * 0.45 }));
    this.party = [fighter(me, cls, hpFraction), ...allies.map((a) => fighter(a, a.cls))];
    this.foeHp = this.foe.hp;
    this.ult = Math.min(100, kit.bonus.opener * 100);
    this.raiseBarrier();
  }
  private daze(time: number) {
    const s = time * (1 + this.kit.bonus.stun) * (this.foe.boss ? 0.6 : 1);
    this.stun = Math.max(this.stun, s);
  }
  private raiseBarrier() {
    this.shield = Math.max(this.shield, this.me.hp * this.kit.bonus.barrier);
  }
  get match(): number {
    return matchOf(this.kit, this.foe);
  }

  get foe(): Foe {
    return this.enc.foes[Math.min(this.foeIndex, this.enc.foes.length - 1)];
  }
  get busy(): boolean {
    return this.pause > 0 || !!this.over;
  }

  attack(limb: Limb = 'p'): boolean {
    if (this.busy || this.dodging > 0) return false;
    let force = 1;
    if (this.attackCd > 0) {
      // A leg does not wait for a fist, nor a fist for a leg.
      if (!this.giving || this.giving.limb === limb) return false;
      force = 1 - 0.5 * Math.min(1, this.attackCd / this.giving.time);
      this.queue = this.queue.filter((q) => !q.hand || q.at < this.time + 0.06);
    }
    const chain = STYLES[this.hold].steps;
    const on = this.time - this.last < 1.15;
    if (this.hold === 'punos') {
      const next = follow(on ? this.trail : '', limb);
      [this.trail, this.link] = [next.path, next.step];
    } else this.link = on ? (this.link + 1) % chain.length : 0;
    this.last = this.time;
    const s = chain[this.link];
    this.attackCd = s.cd / this.me.haste;
    this.giving = this.hold === 'punos' ? { limb, time: this.attackCd } : null;
    this.events.push({ t: 'attack', who: 0, step: this.link });
    for (let i = 0; i < (s.hits ?? 1); i++)
      this.queue.push({
        at: this.time + (s.at ?? 0.12) + i * (s.gap ?? 0.09),
        // Standing still, some of the time goes in nothing: here all blows land.
        amount: s.mult * 0.94 * force,
        color: '',
        from: 'basic',
        hand: true,
        stun: s.stun,
      });
    this.mana = Math.min(100, this.mana + 7 * s.cd);
    return true;
  }

  dodge(): boolean {
    if (this.busy || this.dodgeCd > 0) return false;
    this.dodgeCd = DODGE_CD;
    this.dodging = DODGE_TIME;
    this.perfect = this.windup > 0 && this.windup < 0.3;
    const kind = this.evasion;
    const { rest } = EVASIONS[kind];
    const trick = (kind === 'clon' || kind === 'destello') && this.trickCd <= 0;
    this.events.push({ t: 'dodge', perfect: this.perfect, kind, trick });
    if (kind === 'sombra' && this.windup > 0)
      this.queue.push({ at: this.time + 0.1, amount: 0.35, color: '#a24dff', from: 'basic' });
    if (!trick) return true;
    this.trickCd = rest;
    if (kind === 'clon') this.double = DOUBLE;
    else {
      this.daze(0.8);
      this.windup = 0;
      this.healMe(this.me.hp * 0.02 * (1 + this.kit.bonus.heal));
    }
    return true;
  }

  cast(slot: 0 | 1 | 'ult'): boolean {
    const s =
      slot === 'ult' ? (this.kit.ultimate ?? CLASSES[this.cls].ultimate) : this.kit.skills[slot];
    const bonus = this.kit.bonus;
    if (this.busy || this.dodging > 0 || this.level < s.level) return false;
    if (slot === 'ult') {
      if (this.ult < 100) return false;
      this.ult = 0;
    } else {
      if (this.skillCd[slot] > 0 || this.mana < s.mana) return false;
      this.skillCd[slot] = s.cd * (1 - bonus.cdr);
      this.mana -= s.mana;
    }
    this.attackCd = 0.45;
    this.giving = null;
    this.events.push({ t: 'skill', skill: s, ultimate: slot === 'ult' });
    const from = slot === 'ult' ? 'ult' : 'skill';
    const echo = slot !== 'ult' && s.hits > 0 && this.rng.next() < bonus.echo;
    if (echo) this.events.push({ t: 'echo' });
    for (let i = 0; i < s.hits * (echo ? 2 : 1); i++)
      this.queue.push({
        at: this.time + 0.22 + i * 0.09 + (i >= s.hits ? 0.25 : 0),
        amount: (s.mult / s.hits) * (i >= s.hits ? 0.5 : 1),
        color: s.color,
        from,
        element: s.element,
      });
    if (s.stun) {
      this.stun = Math.max(this.stun, s.stun * (1 + bonus.stun) * (this.foe.boss ? 0.6 : 1));
      this.windup = 0;
    }
    if (s.shield) this.shield = Math.max(this.shield, this.me.hp * s.shield * (1 + bonus.heal));
    if (s.heal) {
      const heal = s.heal * (1 + bonus.heal);
      this.party.forEach((f) => f.hp > 0 && (f.hp = Math.min(f.max, f.hp + f.max * heal)));
      this.events.push({ t: 'heal', amount: Math.round(this.me.hp * heal) });
    }
    return true;
  }

  drink(): boolean {
    if (this.busy || this.potions < 1 || this.potionCd > 0) return false;
    this.potions--;
    this.potionCd = 6;
    const p = this.party[0];
    const amount = Math.round(p.max * 0.35);
    p.hp = Math.min(p.max, p.hp + amount);
    this.events.push({ t: 'heal', amount });
    return true;
  }

  tick(dt: number): CombatEvent[] {
    if (!this.over) this.step(Math.min(dt, 0.1));
    const out = this.events;
    this.events = [];
    return out;
  }

  private step(dt: number) {
    this.time += dt;
    this.mana = Math.min(100, this.mana + dt * 4 * (1 + this.kit.bonus.mana));
    this.dodgeCd = Math.max(0, this.dodgeCd - dt);
    this.trickCd = Math.max(0, this.trickCd - dt);
    this.double = Math.max(0, this.double - dt);
    this.attackCd = Math.max(0, this.attackCd - dt);
    this.potionCd = Math.max(0, this.potionCd - dt);
    this.skillCd = this.skillCd.map((c) => Math.max(0, c - dt));
    this.dodging = Math.max(0, this.dodging - dt);

    if (this.pause > 0) {
      this.pause -= dt;
      return;
    }
    for (const hit of this.queue.filter((q) => q.at <= this.time))
      if (!this.foeFell) {
        this.hitFoe(0, hit.amount, hit.color, hit.from, hit.element);
        // A push with the shield holds it back, but does not undo its blow.
        if (hit.stun) this.daze(hit.stun * 0.7);
      }
    this.queue = this.queue.filter((q) => q.at > this.time);
    this.ailments(dt);

    for (let i = 1; i < this.party.length; i++) {
      const a = this.party[i];
      if (a.hp <= 0 || this.foeFell) continue;
      a.cd -= dt;
      if (a.cd > 0) continue;
      a.cd = this.rng.range(1.1, 1.7);
      this.events.push({ t: 'attack', who: i });
      if (a.cls === 'sanador' && this.rng.next() < 0.3) {
        const heal = Math.round(this.party[0].max * 0.06);
        this.party.forEach((f) => f.hp > 0 && (f.hp = Math.min(f.max, f.hp + f.max * 0.06)));
        this.events.push({ t: 'heal', amount: heal });
      } else this.hitFoe(i, 0.75, '');
    }
    this.pets.forEach((p, i) => {
      p.cd -= dt;
      if (p.cd > 0 || this.foeFell) return;
      p.cd = this.rng.range(1.2, 1.6);
      this.events.push({ t: 'attack', who: -1 - i });
      this.hitFoe(-1 - i, 1, '');
    });
    if (this.foeFell) return this.foeDown();
    this.foeTurn(dt);
  }

  /** Burn and poison bite twice a second. */
  private ailments(dt: number) {
    this.frozen = Math.max(0, this.frozen - dt);
    if (this.burn <= 0 && this.poisonTime <= 0) return;
    this.dot += dt;
    if (this.dot < 0.5) return;
    this.dot -= 0.5;
    const power = 1 + this.kit.bonus.elem;
    if (this.burn > 0 && !this.foeFell) this.hitFoe(0, 0.13 * power, ELEMENTS.fuego.color, 'proc');
    if (this.poisonTime > 0 && !this.foeFell)
      this.hitFoe(0, 0.035 * this.poison * power, ELEMENTS.veneno.color, 'proc');
    this.burn = Math.max(0, this.burn - 0.5);
    this.poisonTime = Math.max(0, this.poisonTime - 0.5);
    if (!this.poisonTime) this.poison = 0;
  }

  private element(dealt: number, crit: boolean, from: Source, sure: boolean) {
    const e = this.kit.element;
    if (!e) return;
    const power = 1 + this.kit.bonus.elem;
    if (e === 'luz') return this.healMe(dealt * 0.035 * power);
    const base = { fuego: 0.25, hielo: 0.1, rayo: 0.2, veneno: 0.45, sombra: 0.18 }[e];
    // Skills hit many times, so each of their hits triggers less often.
    if (!sure && this.rng.next() > base * power * (from === 'basic' ? 1 : 0.5)) return;
    if (e === 'fuego') this.burn = 3;
    if (e === 'veneno') {
      this.poison = Math.min(5, this.poison + 1);
      this.poisonTime = 5;
    }
    if (e === 'hielo') {
      // It cannot be chained: a frozen foe must thaw first.
      if (this.frozen > 0 || this.stun > 0) return;
      this.frozen = this.stun = (this.foe.boss ? 0.5 : 0.9) * (1 + this.kit.bonus.stun);
      this.windup = 0;
    }
    this.events.push({ t: 'element', element: e });
    if (e === 'rayo') {
      this.hitFoe(0, 0.5 * power * (sure ? 0.6 : 1), ELEMENTS.rayo.color, 'proc');
      this.ult = Math.min(100, this.ult + 2);
    }
    if (e === 'sombra')
      this.hitFoe(0, (crit ? 0.6 : 0.4) * power * (sure ? 0.6 : 1), ELEMENTS.sombra.color, 'proc');
  }
  private healMe(n: number) {
    const p = this.party[0];
    if (p.hp > 0) p.hp = Math.min(p.max, p.hp + n);
  }

  private get foeFell() {
    return this.foeHp <= 0;
  }

  private foeTurn(dt: number) {
    if (this.stun > 0) {
      this.stun -= dt;
      return;
    }
    const speed = this.enraged ? 1.3 : 1;
    if (this.windup > 0) {
      this.windup -= dt;
      if (this.windup <= 0) this.strike();
      return;
    }
    this.idle -= dt * speed;
    if (this.idle > 0) return;
    const tempo = this.foe.monster ? MONSTERS[this.foe.monster].tempo : 0.9;
    this.heavy = this.rng.next() < (this.foe.boss ? 0.35 : 0.22);
    this.windupTotal = this.windup = ((this.heavy ? 1.15 : 0.75) * Math.sqrt(tempo)) / speed;
    this.idle = this.rng.range(0.9, 1.7) * tempo;
    this.events.push({ t: 'windup', heavy: this.heavy, time: this.windup });
  }

  private strike() {
    this.windup = 0;
    this.events.push({ t: 'strike', heavy: this.heavy });
    const all = this.foe.boss && this.heavy;
    const alive = this.party.map((f, i) => (f.hp > 0 ? i : -1)).filter((i) => i >= 0);
    // The player is always in danger; allies share some of the single hits.
    const tank = alive.find((i) => i > 0 && this.party[i].cls === 'tanque');
    const target =
      tank !== undefined && this.rng.next() < 0.45
        ? tank
        : this.rng.next() < 0.3
          ? this.rng.pick(alive)
          : 0;
    for (const i of all ? alive : [target]) this.hurt(i);
  }

  private hurt(i: number) {
    const f = this.party[i];
    if (i === 0 && this.dodging > 0) {
      if (this.perfect) {
        this.counter = true;
        this.mana = Math.min(100, this.mana + 18);
        this.ult = Math.min(100, this.ult + 14);
        if (this.evasion === 'parada') {
          this.daze(1.2);
          this.events.push({ t: 'parry' });
        }
      }
      return;
    }
    if (i === 0 && this.double > 0) {
      this.double = 0;
      this.events.push({ t: 'pop' });
      this.hitFoe(0, 0.8, '#a99bff', 'skill');
      return;
    }
    let dmg =
      this.foe.atk *
      (this.heavy ? 1.9 : 1) *
      mitigation(f.def) *
      CLASSES[f.cls].taken *
      (i === 0 ? 1 - this.kit.bonus.taken : 1) *
      this.rng.range(0.9, 1.1);
    let absorbed = false;
    if (i === 0 && this.shield > 0) {
      const take = Math.min(this.shield, dmg);
      this.shield -= take;
      dmg -= take;
      absorbed = dmg <= 0;
    }
    f.hp = Math.max(0, f.hp - Math.round(dmg));
    this.events.push({ t: 'hurt', who: i, amount: Math.round(dmg), absorbed });
    if (i === 0) {
      if (!absorbed) this.combo = 0;
      if (this.kit.bonus.thorns && !this.foeFell)
        this.hitFoe(0, this.kit.bonus.thorns, '#ff7a5c', 'proc');
      if (f.hp <= 0 && this.kit.bonus.revive && !this.revived) {
        this.revived = true;
        f.hp = Math.round(f.max * this.kit.bonus.revive);
        this.events.push({ t: 'revive' });
      }
    }
    if (f.hp > 0) return;
    this.events.push({ t: 'down', who: i });
    if (i === 0) {
      this.over = 'lose';
      this.events.push({ t: 'end', win: false });
    }
  }

  private hitFoe(who: number, mult: number, color: string, from: Source = 'basic', sure = false) {
    const f = who < 0 ? { atk: this.pets[-1 - who].atk, hp: 1, max: 1 } : this.party[who];
    const mine = who === 0;
    const proc = from === 'proc';
    const b = this.kit.bonus;
    const counter = mine && !proc && this.counter;
    const crit = !proc && (counter || this.rng.next() < (mine ? this.me.crit : 0.1));
    if (counter) this.counter = false;
    let k = mult * this.rng.range(0.92, 1.08);
    if (crit) k *= mine ? 1.8 + b.critDmg + (this.kit.element === 'sombra' ? 0.25 : 0) : 1.8;
    if (mine) {
      k *= might(this.kit, from, {
        hp: f.hp / f.max,
        foeHp: this.foeHp / this.foe.hp,
        combo: this.combo,
        match: this.match,
        counter,
      });
      if (!proc) this.combo++;
    }
    const amount = Math.max(1, Math.round(f.atk * k));
    this.foeHp = Math.max(0, this.foeHp - amount);
    if (mine && !proc)
      this.ult = Math.min(100, this.ult + (from === 'basic' ? 3.2 * mult : 1.2) * (1 + b.ultGain));
    this.events.push({
      t: 'damage',
      amount,
      crit,
      who,
      color: color || undefined,
      proc,
      match: mine ? this.match : 0,
    });
    if (mine && b.leech) this.healMe(amount * b.leech);
    if (mine && !proc && !this.foeFell) this.element(amount, crit, from, sure);
    if (this.foe.boss && !this.enraged && this.foeHp > 0 && this.foeHp < this.foe.hp / 2) {
      this.enraged = true;
      this.events.push({ t: 'enrage' });
    }
  }

  private foeDown() {
    this.events.push({ t: 'foeDead', index: this.foeIndex });
    this.queue = [];
    this.windup = this.stun = this.burn = this.poison = this.poisonTime = this.frozen = 0;
    if (this.foeIndex >= this.enc.foes.length - 1) {
      this.over = 'win';
      this.events.push({ t: 'end', win: true });
      return;
    }
    this.foeIndex++;
    this.foeHp = this.foe.hp;
    this.enraged = false;
    this.raiseBarrier();
    this.idle = 1.2;
    this.pause = 1.5;
    this.events.push({ t: 'nextFoe', index: this.foeIndex });
  }
}
