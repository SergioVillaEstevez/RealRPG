import { CLASSES, MONSTERS, Skill } from './data';
import { ClassId, Derived, Encounter, Foe } from './models';
import { Rng } from './rng';

export type CombatEvent =
  | { t: 'attack'; who: number }
  | { t: 'skill'; skill: Skill; ultimate: boolean }
  | { t: 'damage'; amount: number; crit: boolean; who: number; color?: string }
  | { t: 'windup'; heavy: boolean; time: number }
  | { t: 'strike'; heavy: boolean }
  | { t: 'hurt'; who: number; amount: number; absorbed: boolean }
  | { t: 'dodge'; perfect: boolean }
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
const mitigation = (def: number) => 130 / (130 + def);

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

  private events: CombatEvent[] = [];
  private pause = 1;
  private idle = 1.4;
  private dodging = 0;
  private perfect = false;
  private counter = false;
  private queue: { at: number; amount: number; color: string }[] = [];
  private readonly rng: Rng;

  constructor(
    readonly enc: Encounter,
    readonly cls: ClassId,
    readonly me: Derived,
    readonly level: number,
    hpFraction: number,
    allies: (Derived & { cls: ClassId })[] = [],
    public potions = 0,
  ) {
    this.rng = new Rng(enc.seed ^ 0x5bd1e995);
    const fighter = (d: Derived, c: ClassId, f = 1): Fighter => ({
      hp: Math.max(1, Math.round(d.hp * f)),
      max: d.hp,
      atk: d.atk,
      def: d.def,
      cd: 1,
      cls: c,
    });
    this.party = [fighter(me, cls, hpFraction), ...allies.map((a) => fighter(a, a.cls))];
    this.foeHp = this.foe.hp;
  }

  get foe(): Foe {
    return this.enc.foes[Math.min(this.foeIndex, this.enc.foes.length - 1)];
  }
  get busy(): boolean {
    return this.pause > 0 || !!this.over;
  }

  attack(): boolean {
    if (this.busy || this.attackCd > 0 || this.dodging > 0) return false;
    this.attackCd = 0.58 / this.me.haste;
    this.events.push({ t: 'attack', who: 0 });
    this.queue.push({ at: this.time + 0.12, amount: 1, color: '' });
    this.mana = Math.min(100, this.mana + 4);
    return true;
  }

  dodge(): boolean {
    if (this.busy || this.dodgeCd > 0) return false;
    this.dodgeCd = DODGE_CD;
    this.dodging = DODGE_TIME;
    this.perfect = this.windup > 0 && this.windup < 0.3;
    this.events.push({ t: 'dodge', perfect: this.perfect });
    return true;
  }

  cast(slot: 0 | 1 | 'ult'): boolean {
    const def = CLASSES[this.cls];
    const s = slot === 'ult' ? def.ultimate : def.skills[slot];
    if (this.busy || this.dodging > 0 || this.level < s.level) return false;
    if (slot === 'ult') {
      if (this.ult < 100) return false;
      this.ult = 0;
    } else {
      if (this.skillCd[slot] > 0 || this.mana < s.mana) return false;
      this.skillCd[slot] = s.cd;
      this.mana -= s.mana;
    }
    this.attackCd = 0.45;
    this.events.push({ t: 'skill', skill: s, ultimate: slot === 'ult' });
    for (let i = 0; i < s.hits; i++)
      this.queue.push({ at: this.time + 0.22 + i * 0.09, amount: s.mult / s.hits, color: s.color });
    if (s.stun) {
      this.stun = Math.max(this.stun, s.stun * (this.foe.boss ? 0.6 : 1));
      this.windup = 0;
    }
    if (s.shield) this.shield = Math.max(this.shield, this.me.hp * s.shield);
    if (s.heal) {
      this.party.forEach((f) => f.hp > 0 && (f.hp = Math.min(f.max, f.hp + f.max * s.heal!)));
      this.events.push({ t: 'heal', amount: Math.round(this.me.hp * s.heal) });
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
    this.mana = Math.min(100, this.mana + dt * 4);
    this.dodgeCd = Math.max(0, this.dodgeCd - dt);
    this.attackCd = Math.max(0, this.attackCd - dt);
    this.potionCd = Math.max(0, this.potionCd - dt);
    this.skillCd = this.skillCd.map((c) => Math.max(0, c - dt));
    this.dodging = Math.max(0, this.dodging - dt);

    if (this.pause > 0) {
      this.pause -= dt;
      return;
    }
    for (const hit of this.queue.filter((q) => q.at <= this.time))
      if (!this.foeFell) this.hitFoe(0, hit.amount, hit.color);
    this.queue = this.queue.filter((q) => q.at > this.time);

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
    if (this.foeFell) return this.foeDown();
    this.foeTurn(dt);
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
      }
      return;
    }
    let dmg =
      this.foe.atk *
      (this.heavy ? 1.9 : 1) *
      mitigation(f.def) *
      CLASSES[f.cls].taken *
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
    if (f.hp > 0) return;
    this.events.push({ t: 'down', who: i });
    if (i === 0) {
      this.over = 'lose';
      this.events.push({ t: 'end', win: false });
    }
  }

  private hitFoe(who: number, mult: number, color: string) {
    const f = this.party[who];
    const crit = (who === 0 && this.counter) || this.rng.next() < (who === 0 ? this.me.crit : 0.1);
    if (who === 0) this.counter = false;
    const amount = Math.max(
      1,
      Math.round(f.atk * mult * (crit ? 1.8 : 1) * this.rng.range(0.92, 1.08)),
    );
    this.foeHp = Math.max(0, this.foeHp - amount);
    if (who === 0) this.ult = Math.min(100, this.ult + (color ? 1.2 : 3.2));
    this.events.push({ t: 'damage', amount, crit, who, color: color || undefined });
    if (this.foe.boss && !this.enraged && this.foeHp > 0 && this.foeHp < this.foe.hp / 2) {
      this.enraged = true;
      this.events.push({ t: 'enrage' });
    }
  }

  private foeDown() {
    this.events.push({ t: 'foeDead', index: this.foeIndex });
    this.queue = [];
    this.windup = this.stun = 0;
    if (this.foeIndex >= this.enc.foes.length - 1) {
      this.over = 'win';
      this.events.push({ t: 'end', win: true });
      return;
    }
    this.foeIndex++;
    this.foeHp = this.foe.hp;
    this.enraged = false;
    this.idle = 1.2;
    this.pause = 1.5;
    this.events.push({ t: 'nextFoe', index: this.foeIndex });
  }
}
