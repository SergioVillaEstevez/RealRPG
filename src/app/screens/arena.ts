import { computed, Directive, ElementRef, inject, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { Color, IcosahedronGeometry, Mesh, MeshBasicMaterial, Sprite, Vector3 } from 'three';
import { Actor, strideOf, turn } from '../art/actor';
import { Controls, Cue, CUES, PadState, Playable } from '../ui/controls';
import { SHUT } from '../art/bearing';
import { bound } from '../art/bound';
import type { Fx } from '../audio/effects';
import { battle, heatOf } from '../audio/match';
import type { Piece } from '../audio/score';
import { Air, sound } from '../audio/sound';
import { alarm, glow, shadow } from '../art/dungeon-world';
import { buildHunter, Poise, poise } from '../art/hunter';
import { buildRegalia, Regalia } from '../art/monarch';
import { buildMonster } from '../art/monsters';
import { drawn } from '../art/sculpt';
import { Rig, TONE } from '../art/kit';
import { Stage } from '../art/stage';
import { aura } from '../art/aura';
import { ALIGHT, barrel, Ki, METEOR, TAKEOFF } from '../art/soar';
import { patiently } from '../art/toil';
import { buildTool, edgeTrail, Tool } from '../art/tools';
import { CLASSES, RANK_COLORS } from '../core/data';
import { blowColor, ELEMENTS } from '../core/elements';
import {
  bondOf,
  FORM_REST,
  formKit,
  formName,
  FORMS,
  formStats,
  formTime,
  MAX_BOND,
  spiritOf,
} from '../core/forms';
import { GameService } from '../core/game.service';
import { ClassId, Encounter, Loot, Shadow, Spirit } from '../core/models';
import { Body, BOOST, FLY, JUMP, RUN, SPRINT, WALK } from '../core/motion';
import {
  CROWN,
  looseOf,
  LOOSE_REST,
  looseTime,
  Monarch,
  REIGN_POWER,
  REIGN_REST,
  reignKit,
  reignTime,
} from '../core/monarch';
import { At, Ground } from '../core/realm';
import { randomSeed } from '../core/rng';
import { rewards } from '../core/rules';
import { LOOSE_LEVEL, quirkOf } from '../core/quirks';
import { kitOf } from '../core/skills';
import { REACH, Rival, Skirmish } from '../core/skirmish';
import { LEGENDS } from '../core/legends';
import { follow, Limb, MOVES } from '../core/strings';
import { SCHOOLS } from '../core/fighters';
import { EVASIONS, Hold, holdOf, ROLES, STYLES, TEMPO } from '../core/styles';
import { bindChance, prey, TRIES } from '../core/specs';
import { Brawl } from './brawl';

/** Monsters that go together. */
export interface Band extends At {
  enc: Encounter;
  actors: Actor[];
  /** The same ones, in the fight; empty until their figures are ready. */
  foes: Rival[];
  face: number;
  state: 'calma' | 'caza' | 'vuelta';
  /** When the last one fell. */
  gone: number;
  /** Two who train with each other: until the next blow, who gives it, the string and how far it is. */
  bout?: { t: number; who: number; path: string; given: number };
}
/** What is left of a fallen monster that could be bound. */
export interface Soul extends At {
  s: Shadow;
  left: number;
  until: number;
  halo: Mesh;
}

/** The spirit of a fallen monster, for as long as it stays. */
export interface Wisp extends At {
  s: Omit<Spirit, 'n'>;
  until: number;
  ghost: Actor;
  /** From 0 to 1, on its way to the hunter. */
  taken: number;
}
const GHOST = '#7fe0ff';
/** What the buttons of the gamepad do depends on the moment. */
const SHARED: Cue[] = [
  ...(['hit', 'kick', 'dodge', 'guard', 'lock', 'camera'] as const),
  ...(['sink', 'use', 'boon', 'mount'] as const),
];

const PUFF = new IcosahedronGeometry(1, 1);

/** A place where one walks and fights without leaving it: the open world and the dungeons. */
@Directive()
export abstract class Arena implements Playable {
  readonly game = inject(GameService);
  protected readonly controls = inject(Controls);
  protected readonly router = inject(Router);
  protected readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('c');
  private readonly layer = viewChild.required<ElementRef<HTMLElement>>('layer');

  readonly colors = RANK_COLORS;
  readonly hp = computed(() => this.game.save()?.hp ?? 1);
  readonly life = computed(() =>
    Math.ceil(this.hp() * (this.game.derived()?.hp ?? 1)).toLocaleString('es'),
  );
  readonly potions = computed(() => this.game.save()?.potions ?? 0);
  readonly level = computed(() => this.game.save()?.level ?? 1);
  /** The monster one has turned into. */
  readonly shape = signal<Spirit | null>(null);
  /** The monarch one is being now. */
  readonly reign = signal<Monarch | null>(null);
  /** Seconds left in that shape, and of rest until the next, out of how many. */
  readonly span = signal({ left: 0, total: 1, rest: 0, full: FORM_REST });
  readonly spirit = this.game.form;
  readonly formName = formName;
  /** What the button of the shape turns one into. */
  readonly gift = computed(() => {
    const m = this.game.save()?.form === CROWN ? this.game.monarch() : undefined;
    if (m) return { name: m.name, color: m.color, icon: 'crown' };
    const q = this.kit().quirk && quirkOf(this.game.save()!);
    if (q && this.level() >= LOOSE_LEVEL && this.game.loose())
      return { name: q.mode.name, color: q.color, icon: 'flame' };
    const s = this.spirit();
    return s ? { name: formName(s), color: GHOST, icon: 'spirit' } : null;
  });
  readonly kit = computed(() => {
    const kit = kitOf(this.game.save()!);
    const s = this.shape();
    const m = this.reign();
    return s ? formKit(kit, s) : m ? reignKit(kit, m) : kit;
  });
  readonly ultimate = computed(
    () => this.kit().ultimate ?? CLASSES[this.game.save()!.hero.cls].ultimate,
  );
  /** What is in the hands, if anything. */
  readonly grip = computed(() => holdOf(this.game.save()!));
  /** Looking for another weapon. */
  readonly choosing = signal(false);
  /** The weapons at hand, in the order of the tree. */
  readonly rack = computed(() => {
    const own = this.game.arms();
    const now = this.grip();
    // With a gift the weapons stay at home.
    if (this.game.quirk() && now === 'punos') return [];
    return [...ROLES.filter((c) => own[c]), 'punos' as const].map((c) => ({
      c: c as Hold,
      on: c === now,
      ...STYLES[c],
    }));
  });
  /** How one gets out of the way with what is in hand. */
  readonly evasion = computed(
    () => EVASIONS[this.shape() ? 'rueda' : (this.kit().dodge ?? STYLES[this.grip()].dodge)],
  );
  readonly banner = signal<{ text: string; color: string; more?: string; brief: boolean } | null>(
    null,
  );
  /** How many times each advice has been read: in a fight nobody needs it for ever. */
  private readonly told = new Map<string, number>();
  readonly knob = signal({ x: 0, y: 0 });
  readonly prey = signal(false);
  readonly brawl = signal<Brawl | null>(null);
  readonly duel = computed(() => this.brawl()?.hud() ?? null);
  readonly haul = signal<{ loot: Loot; overflow: number } | null>(null);
  readonly fallen = signal(false);
  readonly mounted = signal(false);
  readonly breath = signal(1);
  readonly winded = signal(false);
  readonly aloft = signal(false);
  readonly flying = signal(false);
  readonly running = signal(false);
  readonly veil = signal(true);
  /** The bag is open: the fight waits. */
  readonly satchel = signal(false);

  protected stage!: Stage;
  /** The body one moves: the hunter, or the monster. */
  protected hero!: Actor;
  private human!: Actor;
  private robe: Regalia | null = null;
  private flare = 0;
  protected fight!: Skirmish;
  protected abstract readonly ground: Ground;
  protected abstract readonly body: Body;
  protected abstract get bands(): ReadonlyMap<string, Band>;
  /** Shadows or beasts that follow on foot. */
  protected readonly pack = this.game
    .squad()
    .map((s) => ({ s, x: 0, z: 0, face: 0, cd: 1, a: null as Actor | null }));
  protected souls: Soul[] = [];
  private wisps: Wisp[] = [];
  /** Skills of the hunter that were still resting on changing shape. */
  private kept = [0, 0, 0];
  private worked = 0;
  protected face = 0;
  /** Where the camera looks from. */
  protected yaw = 0;
  /** Something is happening that cannot be interrupted. */
  protected caught = false;
  /** The stick of the gamepad. */
  private lean = { x: 0, y: 0 };
  /** The mouse was let go only to answer a window. */
  private regrab = false;
  protected stick: { x: number; y: number } | null = null;
  protected readonly keys = new Set<string>();
  protected dash = false;
  /** The buttons that take one up and down in the air. */
  private raising = false;
  private falling = false;
  private ki?: Ki;
  protected dt = 0.016;
  private readonly blobs = new WeakMap<Actor, Mesh>();
  private marks: { s: Sprite; t: number }[] = [];
  private readonly timers = new Set<ReturnType<typeof setTimeout>>();
  /** Life last seen in the save, to know who changed it. */
  private vital = 1;
  private tap: { x: number; y: number; t: number } | null = null;
  private steps = 0;
  private worn = this.game.figure();
  private unedge?: () => void;

  protected get at(): At {
    return this.body.at;
  }
  protected set at(p: At) {
    this.body.place(p);
  }

  /* ---------- what each place decides ---------- */
  /** Another window has the attention: nothing moves. */
  protected abstract busy(): boolean;
  /** Saves where one is. */
  protected abstract readonly keep: () => void;
  /** Goes to where the save says one wakes up. */
  protected abstract respawn(): void;
  /** The button of what is at hand. */
  protected abstract forget(): void;
  /** Does what the button at hand says. True when there was something. */
  protected abstract handy(): boolean;
  /** Whether the button at hand would do anything now. */
  protected abstract apt(): boolean;
  /** Turns the view, where it can be turned. */
  protected turnView?(x: number, y: number): void;
  /** Keys and buttons that only make sense in one of the places. */
  protected extra(_c: Cue) {}
  abstract pause(): void;
  protected dismount() {}
  /** A group has fallen. */
  protected won(_b: Band) {}
  /** What falling costs. */
  protected lose(enc: Encounter) {
    this.game.finishFight(enc, false, 0, this.game.save()!.potions);
  }
  /** What the feet raise, and whether they raise it at each step. */
  protected abstract soil(): { dust: string; bare: boolean; step: Fx };
  /** What is heard here while nothing happens. */
  protected abstract mood(): { piece: Piece; air: Air };

  /* ---------- beginning and end ---------- */
  /** The hunter and everything needed to fight, on a stage that already has a place. */
  protected begin() {
    sound.soon('combate', 'jefe');
    const save = this.game.save()!;
    this.stage.floor = this.ground.height;
    this.dress();
    const kit = this.kit();
    this.vital = save.hp;
    this.fight = new Skirmish(
      save.hero.cls,
      this.game.derived()!,
      save.level,
      save.hp,
      kit,
      randomSeed(),
      this.ground,
    );
    this.brawl.set(
      new Brawl(this.fight, {
        stage: this.stage,
        body: this.body,
        layer: this.layer().nativeElement,
        hero: () => this.hero,
        view: (r) => {
          const b = this.bands.get(r.group);
          return b?.actors[b.foes.indexOf(r)];
        },
        hue: () => this.reign()?.color ?? this.essence() ?? blowColor(),
        essence: () => this.essence(),
        reign: () => this.reign(),
        petHue: () => this.game.spec()?.color ?? '#ffffff',
        buzz: (ms) => this.controls.buzz(ms),
        draw: () => this.unsheathe(),
        say: (t, c, m) => this.say(t, c, m),
        later: (ms, fn) => this.later(ms, fn),
        cleared: (g, r) => this.cleared(g, r),
        fallen: (by) => this.fall(by),
        leap: (to) => {
          const { x, z } = this.at;
          this.body.place(this.ground.move({ x, z }, to.x - x, to.z - z, 0.35));
          this.plant();
        },
        sight: () => this.sight(),
        raise: (to) => this.bend(to),
        help: () => (this.controls.device() === 'keys' ? 0 : 0.28),
      }),
    );
    addEventListener('keydown', this.key);
    addEventListener('blur', this.adrift);
    addEventListener('pointerdown', this.touching, true);
    addEventListener('pointerup', this.touching);
    addEventListener('pointercancel', this.touching);
    const v = this.view;
    v.addEventListener('mousedown', this.mouse);
    v.addEventListener('mousemove', this.mouse);
    v.addEventListener('contextmenu', this.mouse);
    addEventListener('mouseup', this.mouse);
    this.controls.host = this;
    addEventListener('keyup', this.key);
    addEventListener('pagehide', this.keep);
  }
  /** What the blows are made of, if of anything. */
  private essence(): string | null {
    const { quirk, element } = this.kit();
    if (quirk && !this.shape()) return quirkOf({ quirk })!.color;
    return element ? blowColor(element) : null;
  }
  private dress(ready?: Actor) {
    const { hero, equip } = this.game.figure()!;
    this.human = this.hero = ready ?? buildHunter(hero, equip);
    this.settle(this.hero, 1.5);
    this.stage.scene.add(this.hero.root);
    this.unedge?.();
    this.hero.rooted = true;
    this.hero.tempo = TEMPO[this.grip()];
    this.hero.floor = (x, z) => this.ground.height(x, z);
    // Only what the weapon is imbued with leaves a trail.
    const hue = this.essence();
    this.unedge = hue ? edgeTrail(this.stage, this.hero, this.grip(), hue) : undefined;
  }
  /** Puts on what has just been chosen. True when it was something else. */
  protected redress(ready?: Actor): boolean {
    const look = this.game.figure();
    if (!ready) this.unforge();
    if (look === this.worn) return false;
    this.worn = look;
    const old = this.hero;
    this.shed();
    // The double was made out of the one who leaves.
    this.fight.decoy = null;
    this.robe?.loosen();
    this.brawl()!.merge();
    this.brawl()!.scatter();
    this.dress(ready);
    const { gait, walking, lean } = old;
    Object.assign(this.hero, { gait, walking, lean });
    old.dispose();
    return true;
  }
  /** Levels, gear and brews change how one fights. */
  protected renew() {
    const save = this.game.save()!;
    this.vital = save.hp;
    const [me, s] = [this.game.derived()!, this.shape()];
    const now = s
      ? formStats(me, s)
      : this.reign()
        ? { ...me, atk: Math.round(me.atk * REIGN_POWER) }
        : me;
    this.fight.renew(now, save.level, save.hp, this.kit(), save.hero.cls);
  }
  protected quit() {
    if (this.fight) this.vitals();
    this.unforge();
    this.robe?.dispose();
    this.ki?.dispose();
    this.brawl()?.dispose();
    this.timers.forEach(clearTimeout);
    removeEventListener('keydown', this.key);
    removeEventListener('blur', this.adrift);
    removeEventListener('pointerdown', this.touching, true);
    removeEventListener('pointerup', this.touching);
    removeEventListener('pointercancel', this.touching);
    removeEventListener('mouseup', this.mouse);
    if (this.controls.host === this) this.controls.host = null;
    if (document.pointerLockElement) document.exitPointerLock();
    removeEventListener('keyup', this.key);
    removeEventListener('pagehide', this.keep);
    if (!this.caught) this.keep();
    [
      this.hero,
      this.human,
      ...this.wisps.map((w) => w.ghost),
      ...[...this.bands.values()].flatMap((b) => b.actors),
      ...this.pack.map((p) => p.a),
    ].forEach((a) => a?.dispose());
  }

  /* ---------- every frame ---------- */
  /** Seconds that go by in the world: great moments last a little longer. */
  protected tempo(real: number): number {
    const brawl = this.brawl()!;
    if (brawl.stop > 0) {
      brawl.stop -= real;
      return (this.dt = real * 0.03);
    }
    this.dt = brawl.slow > 0 ? real * 0.28 : real;
    brawl.slow -= real;
    return this.dt;
  }
  protected clash(dt: number, busy: boolean) {
    const brawl = this.brawl()!;
    const { body } = this;
    // Holding the button keeps the arms up, and one walks behind them. A shield also goes with the
    // button of getting out of the way.
    brawl.covering =
      !busy &&
      !this.shape() &&
      (this.guarding() ||
        ((this.dash || this.keys.has('shift')) && this.fight.dodge === 'parada')) &&
      !this.mounted() &&
      !body.aloft &&
      !body.spent &&
      body.roll <= 0 &&
      brawl.loose;
    if (!busy) this.hammer();
    if (!busy) brawl.update(dt, this.face);
    this.leash(busy);
    this.tune(dt);
    if (brawl.pain()) this.dismount();
    this.wane(busy ? 0 : dt);
    this.haunt(dt);
    this.marks = this.marks.filter((m) => {
      m.t += dt;
      m.s.position.y += dt * 0.5;
      if (m.t < 0.9) return true;
      m.s.removeFromParent();
      m.s.material.map?.dispose();
      m.s.material.dispose();
      return false;
    });
  }
  private ear = 0;
  /** Seconds since the last foe: the music of the fight does not stop at once. */
  private peace = 99;
  private tune(dt: number) {
    this.ear += dt;
    if (this.ear < 0.3) return;
    const up = this.fight.rivals.filter((r) => r.awake && r.hp > 0);
    this.peace = up.length ? 0 : this.peace + this.ear;
    this.ear = 0;
    const { piece, air } = this.mood();
    // At that speed only the wind is heard.
    const wind = this.body.flying ? 0.25 + this.body.speed / 28 : 0;
    sound.air(wind ? { ...air, viento: Math.max(air.viento ?? 0, wind) } : air);
    if (this.fallen()) sound.score('historia');
    else if (up.length) sound.score(battle(up), heatOf(up.length, this.hp()));
    else if (this.peace > 3.2) sound.score(piece);
  }
  /** Ties a figure to the ground with a dark spot below. */
  protected settle(a: Actor, size: number): Mesh {
    const spot = shadow(size);
    a.root.add(spot);
    this.blobs.set(a, spot);
    return spot;
  }
  /** Puts the hunter where the body is; the spot stays on the ground when the feet leave it. */
  protected plant() {
    const { x, z } = this.at;
    this.hero.root.position.set(x, this.body.y, z);
    this.hero.root.rotation.y = this.face;
    const high = this.body.high;
    const spot = this.blobs.get(this.hero);
    spot?.position.setY(0.015 - high);
    spot?.scale.setScalar(1 / (1 + high * 0.25));
  }
  /** Which way the hand asks to go right now, as seen from the camera. */
  private heed(busy = false) {
    let { x, y } = this.stick ?? this.lean;
    const on = (...k: string[]) => (k.some((c) => this.keys.has(c)) ? 1 : 0);
    x += on('d', 'arrowright') - on('a', 'arrowleft');
    y += on('s', 'arrowdown') - on('w', 'arrowup');
    const l = busy ? 0 : Math.hypot(x, y);
    const [c, s] = [Math.cos(this.yaw), Math.sin(this.yaw)];
    const n = Math.max(1, l);
    const [wx, wz] = l ? [(x * c + y * s) / n, (y * c - x * s) / n] : [0, 0];
    const way = Math.atan2(wx, wz);
    this.brawl()!.wish = { l, way };
    return { x, l, n, wx, wz, way };
  }
  /** Which way the bow points when the view is from above. */
  protected point = 0;
  /** The finger that holds the button of attacking, and where it began. */
  private drawn: { x: number; y: number; x0: number; y0: number } | null = null;
  protected sight(): { from: Vector3; way: Vector3 } | number {
    return this.point;
  }
  protected bend(to?: Rival) {
    this.point = to ? Math.atan2(to.x - this.at.x, to.z - this.at.z) : this.face;
  }
  /** From above it points where the finger, the mouse or either stick says. */
  private direct(x: number, y: number) {
    if (this.turnView || this.brawl()!.bow === null) return;
    const [c, s] = [Math.cos(this.yaw), Math.sin(this.yaw)];
    this.point = Math.atan2(x * c + y * s, y * c - x * s);
  }
  /** The finger on the button of attacking moves: it aims. */
  protected sweep(e: PointerEvent) {
    const d = this.drawn;
    if (!d) return;
    const [dx, dy] = [e.clientX - d.x, e.clientY - d.y];
    [d.x, d.y] = [e.clientX, e.clientY];
    if (this.brawl()!.bow === null) return;
    this.turnView?.(-dx * 0.0085, dy * 0.0062);
    const [x, y] = [d.x - d.x0, d.y - d.y0];
    if (Math.hypot(x, y) > 14) this.direct(x, y);
  }
  /** Moves the body as the hand asks. Returns that wish, as seen on the screen. */
  protected steer(dt: number, busy: boolean, mount = 0): { x: number; l: number } {
    const { x, l, n, wx, wz, way } = this.heed(busy);
    const b = this.body;
    const brawl = this.brawl()!;
    // In the middle of a swing the feet are for the blow.
    const free = brawl.loose ? 1 : 0;
    const keys = this.keys.size > 0;
    b.step(dt, {
      x: wx * free,
      z: wz * free,
      sprint:
        !brawl.covering &&
        !brawl.sip &&
        brawl.bow === null &&
        (this.dash || this.keys.has('shift') || (!keys && l > 1.3)),
      mount,
      pace: this.shape() ? FORMS[this.shape()!.monster].pace : b.sprinting ? 1 : brawl.pace,
      calm: !this.fight.active,
      rise: busy ? 0 : this.upward(),
      guard: brawl.covering,
    });
    const before = this.face;
    // The eyes stay on the one fixed, whichever way the feet go, unless one runs or rolls.
    const hop = b.roll > 0 && b.dash === 'atras';
    const circling = brawl.watching && !b.sprinting && !b.aloft && !mount;
    const watch = (l < 0.15 || circling) && (b.roll <= 0 || hop);
    const eye = this.caught ? null : hop && !brawl.watching ? this.face : brawl.gaze(watch);
    this.circling = circling && eye !== null && b.roll <= 0;
    if (eye !== null) this.face = this.veerTo(eye, dt, 24, 20);
    else if (b.flying || b.aloft || b.roll > 0 || mount) {
      if (b.speed > 0.4 && l > 0.05 && !this.caught)
        this.face = turn(
          this.face,
          Math.atan2(b.vx, b.vz),
          dt * (b.flying ? 4.5 : mount ? 11 : 16),
        );
    } else if (l > 0.15 && !this.caught) this.face = this.veerTo(way, dt, 17, 15);
    else this.veer = 0;
    this.stride(dt, before);
    if (!this.caught) this.bear(dt, l);
    return { x: x / n, l };
  }
  /** Up (1) or down (-1), as the hand asks. */
  private upward(): number {
    // Beasts jump, but they do not know how to fly.
    const up = this.raising && (!this.shape() || this.body.flying);
    return +up - +(this.falling || this.keys.has('x'));
  }
  /** Walking around a foe, and whether that is backwards. */
  private circling = false;
  private back = false;
  /** How fast it is turning. */
  private veer = 0;
  /** Turns as a body does: it takes an instant to start, and never goes past. */
  private veerTo(to: number, dt: number, quick: number, most: number) {
    const d = Math.atan2(Math.sin(to - this.face), Math.cos(to - this.face));
    const want = Math.max(-most, Math.min(most, d * quick));
    this.veer += (want - this.veer) * (1 - Math.exp(-dt * 34));
    const go = this.veer * dt;
    return this.face + (Math.abs(go) > Math.abs(d) ? d : go);
  }
  /** Out of a fight the weapon goes to the back. */
  protected readonly packs: boolean = false;
  private stowing = 0;
  private bear(dt: number, l: number) {
    const h = this.hero;
    if (h !== this.human || this.shape()) return;
    const brawl = this.brawl()!;
    const cls = this.grip();
    // On the move the weapon goes low; the guard is for standing in front of someone.
    const still = l < 0.15 || brawl.swing > 0 || this.circling;
    const soars = this.body.flying;
    const calm = soars || (!brawl.on && this.packs && brawl.rested > 5.5);
    const how: Poise = !soars && brawl.on && still ? 'guardia' : calm ? 'libre' : 'calma';
    if (how !== 'libre') {
      this.stowing = 0;
      return poise(h, cls, how);
    }
    if (h.away || !this.game.save()!.equip.arma) return poise(h, cls, 'libre');
    // Standing, the hand takes it there; at a run it is only a glint.
    if (!this.stowing && !soars) {
      if (h.acting !== null) return;
      if (l < 0.15 && !this.mounted() && this.lived > 2) h.play('sheathe');
      this.stowing = h.acting === null ? 0.01 : 0.19;
      return;
    }
    if ((this.stowing -= dt) > 0) return;
    this.stowing = 0;
    poise(h, cls, 'libre');
    if (this.lived > 2) this.glint();
  }
  /** Seconds since one came in. */
  private lived = 0;
  private glint() {
    const at = this.spot3(this.at, 1.25);
    this.stage.burst(at, STYLES[this.grip()].color, 8, 0.5);
  }
  /** The weapon to the hand, at once. */
  protected unsheathe() {
    this.brawl()!.wake();
    if (this.hero !== this.human || !this.human.away) return;
    sound.fx('arma');
    poise(this.human, this.grip(), 'guardia');
    this.stage.loop(this.spot3(this.at, 1.1), this.stage.camera.position, '#ffffff', 0.5, 0.18);
    this.glint();
  }
  /** Speed of the last frame. */
  private pushed = 0;
  /** Legs, lean and dust, according to the speed. */
  private stride(dt: number, before: number) {
    const b = this.body;
    // Against a wall the legs stop too.
    const blow = !this.brawl()!.loose && !this.shape();
    const v = blow ? 0 : b.speed * (b.free < 0.3 && b.roll <= 0 ? 0.12 : 1);
    const h = this.hero;
    const k = Math.min(1, dt * 10);
    this.lived += dt;
    h.walking += (Math.min(1, v / 1.4) - h.walking) * k;
    h.loft = [b.vy / JUMP, Math.min(1, b.speed / RUN)];
    // Stopping is not walking slower and slower: the last step is the feet's own.
    if (!this.brawl()!.wish.l && v < 2.4 && b.roll <= 0) h.walking = 0;
    if (this.shape()) {
      // Monsters have their own way of walking.
      h.pace = Math.max(0.8, v / 3.4 / Math.sqrt(h.tall / 1.9));
      if (h.nimble) {
        const spin = Math.atan2(Math.sin(this.face - before), Math.cos(this.face - before)) / dt;
        h.tread(v, dt, spin);
        h.air = !b.aloft ? null : b.vy > 0 ? 'sube' : 'baja';
      }
      this.worked += v * dt;
      const step = this.worked > 1.7;
      if (step) this.worked = 0;
      return this.trace(step);
    }
    const run = Math.max(0, Math.min(1, (v - WALK) / (RUN - WALK)));
    const fast = Math.max(0, Math.min(1, (v - RUN) / (SPRINT - RUN)));
    h.gait ??= { phase: 0, run: 0 };
    h.gait.run += (run + fast - h.gait.run) * k;
    // The chest goes ahead when it sets off and stays behind when it brakes.
    const push = Math.max(-0.2, Math.min(0.24, (v - this.pushed) / Math.max(dt, 0.004) / 95));
    this.pushed = v;
    h.surge += (push - h.surge) * Math.min(1, dt * 9);
    const old = h.gait.phase;
    // One turn is two steps; their length grows with speed, so that feet do not skate.
    // Going back, the same steps the other way round.
    const way = this.circling && b.speed > 0.4 ? Math.atan2(b.vx, b.vz) - this.face : 0;
    const off = Math.atan2(Math.sin(way), Math.cos(way));
    this.back = Math.abs(off) > (this.back ? 1.6 : 1.95);
    const drift = this.back ? off - Math.sign(off) * Math.PI : off;
    h.gait.drift = (h.gait.drift ?? 0) + (drift - (h.gait.drift ?? 0)) * Math.min(1, dt * 11);
    h.gait.phase += ((this.back ? -1 : 1) * (v * dt * Math.PI * 2)) / h.strideOf(h.gait.run);
    const spin = Math.atan2(Math.sin(this.face - before), Math.cos(this.face - before)) / dt;
    const lean = Math.max(-0.3, Math.min(0.3, -spin * v * 0.014));
    this.hover(dt);
    h.lean += (lean - h.lean) * Math.min(1, dt * 7);
    h.air = !b.aloft ? null : b.flying ? 'vuela' : b.vy > 0 ? 'sube' : 'baja';
    this.trace(Math.floor(old / Math.PI) !== Math.floor(h.gait.phase / Math.PI));
  }
  private trace(step: boolean) {
    const b = this.body;
    const at = new Vector3(this.at.x, b.y + 0.12, this.at.z);
    const { dust, bare, step: floor } = this.soil();
    if (step && !b.aloft && b.speed > 0.5)
      sound.fx(floor, { k: 0.45 + 0.6 * Math.min(1, b.speed / RUN), rate: this.shape() ? 0.7 : 1 });
    if (step && bare && !b.aloft && b.speed > RUN * 0.8) {
      this.steps++;
      if (b.speed > RUN * 1.1 || this.steps % 2) this.puff(at, dust, b.sprinting ? 0.55 : 0.32);
    }
    for (const f of b.feats) {
      const ring = (n: number, size: number) => {
        for (let i = 0; i < n; i++) {
          const a = (i / n) * 6.28;
          this.puff(
            at.clone().add(new Vector3(Math.sin(a) * 0.35, 0, Math.cos(a) * 0.35)),
            dust,
            size,
            a,
          );
        }
      };
      const own = !this.mounted() && !this.shape();
      if (this.mounted() && f !== 'aterriza' && f !== 'golpe') continue;
      if (f === 'salta') {
        sound.fx('salto');
        if (own) this.hero.play('leap');
        ring(4, 0.35);
      } else if (f === 'rueda') {
        sound.fx('rueda');
        if (own) this.hero.play('roll');
        else this.stage.burst(at, GHOST, 18, 1.2);
        ring(5, 0.45);
      } else if (f === 'atras') {
        sound.fx('rueda', { rate: 1.3, k: 0.8 });
        if (own) this.hero.play('backstep');
        ring(3, 0.35);
      } else if (f === 'sombra' || f === 'clon') {
        // The fight draws them.
        ring(3, 0.35);
      } else if (f === 'frena') {
        sound.fx('frena');
        if (own) this.hero.play('skid');
        ring(4, 0.5);
      } else if (f === 'para') {
        if (own) this.hero.play('halt');
        ring(2, 0.3);
      } else if (f === 'gira') {
        ring(3, 0.4);
      } else if (f === 'vuela') {
        sound.fx('vuela');
        this.hero.act(TAKEOFF);
        this.launch(at, dust);
      } else if (f === 'estalla') {
        sound.fx('estalla');
        this.breakaway();
      } else if (f === 'posa') {
        sound.fx('aterriza');
        this.hero.act(ALIGHT);
        ring(5, 0.4);
      } else if (f === 'cae') {
        sound.fx('caida');
        this.hero.act(METEOR);
        ring(12, 0.95);
        this.stage.shockwave(at, this.hue, 1.5);
        this.stage.shake = Math.max(this.stage.shake, 0.7);
        this.controls.buzz([40, 30, 25]);
      } else {
        const hard = f === 'golpe';
        sound.fx(hard ? 'caida' : 'aterriza');
        if (own && this.brawl()!.loose && (hard || b.speed < RUN * 0.6)) this.hero.play('land');
        ring(hard ? 9 : 4, hard ? 0.75 : 0.35);
        if (hard) {
          this.stage.shake = Math.max(this.stage.shake, 0.4);
          this.controls.buzz(25);
        }
      }
    }
    b.feats.length = 0;
  }
  /** The colour of one's own strength. */
  private get hue() {
    return this.game.save()!.hero.look.aura;
  }
  /** How the body feels the air, and the light that it gives. */
  private hover(dt: number) {
    const { body: b, hero: h } = this;
    const { sky } = h;
    const k = 1 - Math.exp(-dt * 6);
    const go = b.flying ? Math.min(1, b.speed / FLY) : 0;
    const fast = b.flying
      ? Math.max(0, Math.min(1, (b.speed - FLY * 1.05) / (BOOST - FLY) / 0.8))
      : 0;
    // It holds back when the hand lets go of all that speed.
    const slows = b.flying && !this.brawl()!.wish.l ? Math.max(0, b.speed - 3) / 9 : 0;
    sky.brake += (Math.min(1, slows) - sky.brake) * (1 - Math.exp(-dt * (slows ? 9 : 5)));
    sky.go += (go - sky.go) * k;
    sky.fast += (fast - sky.fast) * k;
    sky.rise += (Math.max(-1, Math.min(1, b.vy / 9)) - sky.rise) * k;
    if (!b.flying && !this.ki) return;
    this.ki ??= new Ki(this.stage, this.hue);
    const { x, z } = b.at;
    this.ki.update(
      dt,
      b.flying,
      new Vector3(x, b.y + 1.02 * h.root.scale.y, z),
      new Vector3(b.vx, b.vy, b.vz),
      sky,
    );
  }
  /** Leaves the ground: the air opens under the feet, and what is on the floor goes with it. */
  private launch(at: Vector3, dust: string) {
    const { stage } = this;
    this.ki ??= new Ki(stage, this.hue);
    this.ki.burst(1);
    const low = this.ground.height(this.at.x, this.at.z);
    if (at.y - low < 4) {
      const floor = new Vector3(at.x, low + 0.12, at.z);
      stage.shockwave(floor, '#ffffff', 1.5);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * 6.28;
        this.puff(floor.clone().add(new Vector3(Math.sin(a), 0, Math.cos(a))), dust, 0.95, a);
      }
    }
    stage.shake = Math.max(stage.shake, 0.35);
    this.controls.buzz([20, 20, 35]);
  }
  /** With everything it has: the air rings, and stays behind. */
  private breakaway() {
    const { stage, body: b, hero } = this;
    this.ki?.burst(0.8);
    const way = new Vector3(b.vx, b.vy, b.vz);
    if (way.length() < 1) way.set(Math.sin(this.face), 0, Math.cos(this.face));
    way.normalize();
    [0, 130].forEach((ms, i) =>
      this.later(ms, () => {
        if (!b.flying) return;
        const at = new Vector3(b.at.x, b.y + 1.05, b.at.z);
        stage.loop(at, at.clone().add(way), '#ffffff', 1.5 - i * 0.45, 0.42);
      }),
    );
    stage.shake = Math.max(stage.shake, 0.3);
    this.controls.buzz(30);
    // Into a turn, it goes once around itself.
    if (hero.sky.go > 0.6 && Math.abs(hero.lean) > 0.1) hero.act(barrel(Math.sign(hero.lean)));
  }
  protected puff(at: Vector3, color: string, size: number, way?: number) {
    const m = new Mesh(
      PUFF,
      new MeshBasicMaterial({ color, transparent: true, opacity: 0.34, depthWrite: false }),
    );
    m.material.color.lerp(new Color('#ffffff'), 0.45).multiply(TONE.value);
    m.position.copy(at);
    const a = way ?? Math.random() * 6.28;
    const v = way === undefined ? 0.35 : 1.7;
    const s = size * (0.5 + Math.random() * 0.3);
    this.stage.spawn(m, 0.5, (k, dt) => {
      m.position.x += Math.sin(a) * v * dt * (1 - k);
      m.position.z += Math.cos(a) * v * dt * (1 - k);
      m.position.y += dt * 0.5;
      m.scale.setScalar(s * (0.35 + (1 - (1 - k) ** 2) * 0.55));
      m.material.opacity = 0.34 * (1 - k * k);
    });
  }

  /* ---------- those who follow ---------- */
  /** Builds the next one that is missing. True when it did. */
  protected call(): boolean {
    const pal = this.pack.find((p) => !p.a);
    if (!pal || !drawn(pal.s.monster, pal.s.boss)) return false;
    const a = (pal.a = bound(pal.s, this.game.spec()!));
    a.root.scale.setScalar(Math.min(1, (pal.s.boss ? 1.5 : 1.25) / a.height));
    this.settle(a, 1.7);
    [pal.x, pal.z, pal.face] = [this.at.x, this.at.z, this.face];
    this.stage.scene.add(a.root);
    return true;
  }
  protected follow(dt: number) {
    const prey = this.fight.active && !this.busy() ? this.rival() : undefined;
    // Walls keep them closer, and send them back sooner when they get lost.
    const walls = !!this.ground.clear;
    this.pack.forEach((p, i) => {
      if (!p.a) return;
      const show = !this.mounted();
      if (show !== p.a.root.visible) {
        p.a.root.visible = show;
        [p.x, p.z] = [this.at.x, this.at.z];
      }
      if (!show) return;
      const foe = prey && this.gap(prey) < 11 && this.fight.sees(prey) ? prey : undefined;
      const a = foe ? [1.9, -1.9, 3.1][i] + this.yaw : this.face + Math.PI + [1, -1, 1.5][i];
      const d = foe ? foe.r + 0.95 : (i === 2 ? 3.6 : 2) * (walls ? 0.7 : 1);
      const by = foe ?? this.at;
      const [gx, gz] = [by.x + Math.sin(a) * d - p.x, by.z + Math.cos(a) * d - p.z];
      p.cd -= dt;
      const far = Math.hypot(gx, gz);
      if (far > (walls ? 9 : 16) || (walls && far > 4 && !this.fight.sees(p)))
        [p.x, p.z] = [this.at.x, this.at.z];
      const go = far > 0.35 && (!!foe || this.gap(p) > 1.5);
      if (foe && this.gap(foe, p) < foe.r + 2) {
        p.face = turn(p.face, Math.atan2(foe.x - p.x, foe.z - p.z), dt * 10);
        if (p.cd <= 0) {
          p.cd = 1.2 + Math.random() * 0.4;
          p.a.play('strike');
          this.later(170, () => this.fight.bite(i, foe));
        }
      }
      if (go) {
        const v = Math.min(far, dt * Math.min(9, 2 + far * 2.2)) / far;
        const to = walls
          ? this.ground.move(p, gx * v, gz * v, 0.3)
          : { x: p.x + gx * v, z: p.z + gz * v };
        [p.x, p.z] = [to.x, to.z];
        p.face = turn(p.face, Math.atan2(gx, gz), dt * 8);
      }
      p.a.root.position.set(p.x, this.ground.height(p.x, p.z), p.z);
      p.a.root.rotation.y = p.face;
      p.a.walking += ((go ? 1 : 0) - p.a.walking) * Math.min(1, dt * 8);
      p.a.update(dt);
    });
  }
  /** The group is made up of those chosen now. */
  protected muster(from: At = this.at) {
    const squad = this.game.squad();
    for (let i = this.pack.length - 1; i >= 0; i--)
      if (!squad.some((s) => s.key === this.pack[i].s.key)) this.pack.splice(i, 1)[0].a?.dispose();
    for (const s of squad)
      if (!this.pack.some((p) => p.s.key === s.key))
        this.pack.push({ s, x: from.x, z: from.z, face: 0, cd: 1, a: null });
    this.pack.sort(
      (a, b) =>
        squad.findIndex((s) => s.key === a.s.key) - squad.findIndex((s) => s.key === b.s.key),
    );
  }

  /* ---------- monsters ---------- */
  /** Those that come in pairs walk side by side. */
  protected beside(b: Band, k: number, side = b.bout ? 0.6 : 0.8): At {
    const off = b.enc.foes.length > 1 ? (k ? -side : side) : 0;
    return { x: b.x + Math.cos(b.face) * off, z: b.z - Math.sin(b.face) * off };
  }
  /** Nobody to fight with but the other one: they take turns, circling around each other. */
  private practise(b: Band, bout: NonNullable<Band['bout']>, dt: number) {
    const { actors: two } = b;
    if (two.length < 2 || two.some((a) => a.dead)) return;
    b.face += dt * 0.22;
    two.forEach((a, k) => (a.brace = k !== bout.who && bout.given ? SHUT : null));
    if ((bout.t -= dt) > 0) return;
    const { strings } = SCHOOLS[b.enc.foes[0].school!];
    if (!bout.given) bout.path = strings[Math.floor(Math.random() * strings.length)];
    if (bout.given >= bout.path.length) {
      bout.who = 1 - bout.who;
      bout.given = 0;
      bout.t = 0.5 + Math.random() * 0.9;
      return;
    }
    const [a, o] = [two[bout.who], two[1 - bout.who]];
    const limb = bout.path[bout.given] as Limb;
    const { step } = follow(bout.path.slice(0, bout.given++), limb);
    const { at, cd, hits, feat } = MOVES[step];
    // What throws or knocks down is not for training.
    if (feat) return void (bout.t = 0.05);
    a.play('attack', step);
    if (!hits) a.strikeAt(o, limb);
    bout.t = cd * 1.5;
    this.later((at ?? 0.12) * 1000 + 20, () => {
      if (!b.bout || o.dead) return;
      o.jar(1.2, a.root.rotation.y);
      o.play('block', 0);
      sound.fx('bloqueo', { far: this.gap(b), k: 0.45, rate: limb === 'k' ? 0.85 : 1.15 });
    });
  }
  /** Shows a group: in the fight each goes its own way; otherwise, side by side. */
  protected parade(b: Band, moved: number, busy: boolean, dt: number) {
    if (b.bout && b.state !== 'calma') {
      b.bout = undefined;
      b.actors.forEach((a) => a.free());
    } else if (b.bout && !busy) this.practise(b, b.bout, dt);
    b.actors.forEach((a, k) => {
      const r = b.foes[k];
      const hunting = b.state === 'caza' && !!r;
      let went = moved;
      if (r && !hunting && !a.dead) {
        // Back to its place by the other, without a jump.
        const to = this.beside(b, k);
        const d = Math.hypot(to.x - r.x, to.z - r.z);
        const n = Math.min(1, (6 * dt) / (d || 1));
        const [dx, dz] = [(to.x - r.x) * n, (to.z - r.z) * n];
        const p = this.ground.clear
          ? this.ground.move(r, dx, dz, r.r * 0.8)
          : { x: r.x + dx, z: r.z + dz };
        went = Math.max(moved, Math.hypot(p.x - r.x, p.z - r.z));
        [r.x, r.z] = [p.x, p.z];
        r.face = b.face;
      }
      const { x, z } = r ?? this.beside(b, k);
      if (b.enc.foes[k].school) return this.fighter(a, b, r, { x, z }, dt, k);
      const old = a.root.position;
      const went3 = Math.hypot(x - old.x, z - old.z);
      a.toss(r && r.hp > 0 ? r : null, dt);
      a.root.position.set(x, this.ground.height(x, z) + a.lift, z);
      a.root.rotation.y = r?.face ?? b.face;
      const rush = hunting && r.state === 'golpe' && r.blow === 'embestida';
      const walks = !busy && (rush || (hunting ? r.moved : went) > 0.001);
      // Just built or brought from afar, it has not walked all that way.
      if (a.nimble) a.tread(walks && went3 < 1 ? went3 / Math.max(dt, 1e-3) : 0, dt);
      else a.walking += ((walks ? 1 : 0) - a.walking) * Math.min(1, dt * 8);
      a.pace = rush ? 2.2 : 1;
      if (r?.foe.boss) {
        // The angrier, the redder. The Seven keep their own colour.
        const u = a.rig.skin.u;
        const own = this.bands.get(r.group)?.enc.legend;
        u.uHue.value.set(own === undefined ? '#ff2338' : LEGENDS[own].color);
        const deep = r.phase * 0.17 + (own === undefined ? 0 : 0.3);
        u.uTinge.value += (deep - u.uTinge.value) * Math.min(1, dt * 3);
      }
      a.update(dt);
    });
  }
  private readonly paces = new WeakMap<Actor, { x: number; z: number; vx: number; vz: number; back: boolean }>(); // prettier-ignore
  /** Those who fight like the hunter move like the hunter too. */
  private fighter(a: Actor, b: Band, r: Rival | undefined, at: At, dt: number, k: number) {
    const hunting = b.state === 'caza' && !!r;
    const old = this.paces.get(a) ?? { ...at, vx: 0, vz: 0, back: false };
    const free = !r || (r.state === 'acecha' && r.slip <= 0 && r.flinch <= 0 && r.stun <= 0);
    const step = Math.hypot(at.x - old.x, at.z - old.z);
    const ease = 1 - Math.exp(-dt * 14);
    // Just built or brought from afar, it has not walked all that way.
    const real = step < 1.2 ? 1 / Math.max(dt, 1e-3) : 0;
    old.vx += ((at.x - old.x) * real - old.vx) * ease;
    old.vz += ((at.z - old.z) * real - old.vz) * ease;
    [old.x, old.z] = [at.x, at.z];
    this.paces.set(a, old);
    a.toss(r && r.hp > 0 ? r : null, dt);
    a.root.position.set(at.x, this.ground.height(at.x, at.z) + a.lift, at.z);
    const face = b.bout ? b.face + (k ? 1.571 : -1.571) : (r?.face ?? b.face);
    a.root.rotation.y = turn(a.root.rotation.y, face, dt * (r && r.slip > 0 ? 40 : 18));
    poise(a, 'punos', hunting || b.bout ? 'guardia' : 'calma');
    if (!b.bout) a.brace = r && r.cover > 0 ? SHUT : null;
    const v = free ? Math.hypot(old.vx, old.vz) : 0;
    const n = Math.min(1, dt * 10);
    a.walking += (Math.min(1, v / 1.4) - a.walking) * n;
    if (v < 0.25) a.walking *= 1 - n;
    const g = (a.gait ??= { phase: 0, run: 0 });
    const lim = (n: number) => Math.max(0, Math.min(1, n));
    g.run += (lim((v - WALK) / (RUN - WALK)) + lim((v - RUN) / (SPRINT - RUN)) - g.run) * n;
    const off = v > 0.3 ? Math.atan2(Math.sin(Math.atan2(old.vx, old.vz) - face), Math.cos(Math.atan2(old.vx, old.vz) - face)) : 0; // prettier-ignore
    old.back = Math.abs(off) > (old.back ? 1.6 : 1.95);
    const drift = old.back ? off - Math.sign(off) * Math.PI : off;
    g.drift = (g.drift ?? 0) + (drift - (g.drift ?? 0)) * Math.min(1, dt * 11);
    g.phase += ((old.back ? -1 : 1) * v * dt * Math.PI * 2) / a.strideOf(g.run);
    if (r?.foe.boss) {
      const u = a.rig.skin.u;
      u.uHue.value.set(r.school!.color);
      u.uTinge.value += (r.phase * 0.09 - u.uTinge.value) * Math.min(1, dt * 3);
    }
    a.update(dt);
  }
  /** They have seen us. */
  protected rouse(key: string, b: Band) {
    b.state = 'caza';
    this.fight.wake(key);
    this.shout(b);
  }
  protected shout(b: Band) {
    const a = b.actors[0];
    const people = !!b.enc.foes[0].school;
    if (!people) a.play('roar');
    const s = alarm(this.spot3(b, a.tall + 0.5));
    this.stage.scene.add(s);
    this.marks.push({ s, t: 0 });
    this.controls.buzz(30);
    const boss = b.enc.foes.some((f) => f.boss);
    if (people) return sound.fx('aviso', { far: this.gap(b), rate: 0.8 });
    sound.fx(boss ? 'bramido' : 'rugido', { far: this.gap(b), rate: Math.min(1.3, 2 / a.tall) });
  }
  /** They lose interest and go back. */
  protected tire(key: string, b: Band) {
    b.state = 'vuelta';
    this.fight.calm(key);
    b.actors.forEach((a) => a.free());
  }
  /** The one we have fixed, or the closest that is after us. */
  protected rival(): Rival | undefined {
    if (this.fight.lock) return this.fight.lock;
    return this.fight.rivals
      .filter((r) => r.awake && this.gap(r) < 9)
      .sort((a, b) => this.gap(a) - this.gap(b))[0];
  }

  /* ---------- several times a second ---------- */
  /** Buttons and life. Returns what could be bound here, if anything. */
  protected feel(): Soul | undefined {
    this.breath.set(this.body.stamina / 100);
    this.winded.set(this.body.spent);
    this.aloft.set(this.body.aloft && !this.mounted());
    if (this.flying() !== this.body.flying) {
      // Some buttons go away as one takes off or lands, and never say that the finger left them.
      this.falling = false;
      this.guard(false);
      this.unhold();
    }
    this.flying.set(this.body.flying);
    this.running.set(this.body.sprinting);
    this.prey.set(
      this.fight.rivals.some(
        (r) => r.hp > 0 && this.gap(r) - r.r < REACH + 0.4 && this.fight.sees(r),
      ),
    );
    this.vitals();
    this.souls = this.souls.filter((o) => {
      if (o.until > performance.now()) return true;
      o.halo.removeFromParent();
      return false;
    });
    return this.souls.find((o) => this.gap(o) < 3.4);
  }
  /** Life in the fight and life in the save are the same: whichever changes, the other follows. */
  protected vitals() {
    const f = this.fight;
    if (f.down) return;
    const saved = this.game.save()!.hp;
    if (saved !== this.vital) f.hp = Math.max(1, saved * f.me.hp);
    else if (Math.abs(f.hp / f.me.hp - saved) > 0.001) this.game.wounded(f.hp / f.me.hp);
    this.vital = this.game.save()!.hp;
  }

  /* ---------- the player ---------- */
  strike(limb: Limb = 'p') {
    if (this.busy()) return;
    this.dismount();
    this.brawl()!.strike(limb);
  }
  /** Held down, the blows follow one another. */
  hold(e: PointerEvent, limb: Limb = 'p') {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const [x, y] = [e.clientX, e.clientY];
    this.drawn = { x, y, x0: x, y0: y };
    this.lay(limb);
  }
  /** The button of the fists or that of the legs goes down. */
  private lay(limb: Limb = 'p') {
    if (this.busy()) return;
    if (!this.swings()) return this.strike(limb);
    this.dismount();
    this.brawl()!.press(limb);
  }
  /** Whether the button of attacking attacks: the hands may be busy with something else. */
  protected swings() {
    return true;
  }
  unhold() {
    this.drawn = null;
    this.brawl()!.holding = false;
  }
  cast(slot: 0 | 1 | 2 | 'ult') {
    if (this.busy()) return;
    this.dismount();
    this.brawl()!.cast(slot);
  }
  /** The power won from one of the Seven. */
  readonly boon = computed(() => {
    const i = this.game.boon();
    return i === null || this.shape() ? null : { ...LEGENDS[i].boon, color: LEGENDS[i].color };
  });
  grace() {
    const i = this.game.boon();
    if (i === null || this.busy()) return;
    this.dismount();
    this.brawl()!.boon(i);
  }
  protected openBag() {
    if (this.busy()) return;
    this.release();
    this.unhold();
    this.vitals();
    this.satchel.set(true);
    sound.fx('abre');
  }
  protected stow() {
    this.satchel.set(false);
    this.renew();
  }
  protected drink(): void {
    if ((this.busy() && !this.satchel()) || this.fight.potionCd > 0) return;
    const brawl = this.brawl()!;
    // With someone after us it takes a moment, and a blow spoils it.
    if (this.fight.active && !this.satchel() && !this.shape() && !this.mounted()) {
      if (!brawl.loose || brawl.sip || this.body.roll > 0 || this.body.aloft) return;
      if (!this.potions() || this.hp() >= 1) return void this.game.sip();
      brawl.sip = 0.85;
      this.fight.potionCd = 0.9;
      this.hero.play('drink');
      this.later(520, () => brawl.sip > 0 && this.swallow());
      return;
    }
    this.swallow();
  }
  private swallow() {
    this.vitals();
    this.game.sip();
    this.vitals();
    this.fight.potionCd = this.fight.active ? 2.5 : 0;
    this.stage.burst(this.spot3(this.at, 1), '#4fe08f', 22, 1);
  }
  /** Pressed, it jumps, or takes off from the air; held, it goes up. */
  jump(down = true) {
    this.raising = down && !this.busy();
    if (this.raising && !(this.shape() && this.body.aloft)) this.body.jump();
  }
  /** Held, it comes down from the sky. */
  sink(down: boolean) {
    this.falling = down && !this.busy();
  }
  dodge(down: boolean) {
    this.dash = down && !this.busy();
    if (!this.dash || this.mounted() || this.body.flying) return;
    this.heed();
    this.brawl()!.evade(this.face);
  }
  /** The button of covering oneself is down. */
  readonly guarding = signal(false);
  guard(down: boolean) {
    const on = down && this.swings() && !this.busy() && !this.shape() && !this.body.flying;
    if (on === this.guarding()) return;
    this.guarding.set(on);
    if (!on) return;
    this.dismount();
    this.brawl()!.cover();
  }
  /** Takes out another of the weapons one carries, in the middle of anything. */
  swap(hold: Hold) {
    this.choosing.set(false);
    if (hold === 'punos') return this.disarm();
    const cls = hold;
    const arma = this.game.arms()[cls];
    const { hero, equip } = this.game.figure()!;
    if (this.busy() || this.shape() || !arma || this.grip() === cls) return;
    this.dismount();
    this.unforge();
    // Made little by little, or the game would stop for a moment.
    const a = patiently(() => buildHunter({ ...hero, cls }, { ...equip, arma }));
    this.forge = { cls, a, job: a.rig.toil() };
    this.hero.play('guard');
    this.stage.gather(this.spot3(this.at, 1), STYLES[cls].color, 16, 0.9);
  }
  /** Puts the weapon away: from here on, the hands. */
  private disarm() {
    if (this.busy() || this.shape() || this.grip() === 'punos') return;
    this.game.unequip('arma');
    if (this.grip() !== 'punos')
      return this.game.notify('La mochila está llena: no cabe el arma', '#ff4f6d');
    this.dismount();
    this.redress();
    this.armed('punos', 'Puños');
  }
  private forge: { cls: ClassId; a: Actor; job: Generator<void> } | null = null;
  private unforge() {
    this.forge?.a.dispose();
    this.forge = null;
  }
  private hammer() {
    if (!this.forge) return;
    const { cls, a, job } = this.forge;
    for (const end = performance.now() + 7; performance.now() < end;)
      if (job.next().done) {
        this.forge = null;
        return this.wield(cls, a);
      }
  }
  /** The new figure is ready. */
  private wield(cls: ClassId, a: Actor) {
    this.vitals();
    if (this.shape() || !this.game.wield(cls)) return a.dispose();
    this.redress(a);
    this.armed(cls, CLASSES[cls].name);
  }
  private armed(hold: Hold, name: string) {
    this.renew();
    this.muster();
    this.plant();
    this.hero.snap();
    this.unsheathe();
    this.hero.play('swap');
    const { color, dodge } = STYLES[hold];
    const at = this.spot3(this.at, 1);
    this.stage.loop(at, this.stage.camera.position, color, 1.2, 0.3);
    this.stage.burst(at, color, 18, 1.1);
    this.controls.buzz(12);
    const how = hold === 'arquero' ? 'Mantén atacar para apuntar' : EVASIONS[dodge].label;
    this.game.notify(name + ' · ' + how, color);
  }
  protected move(e: PointerEvent, start = false) {
    const el = e.currentTarget as HTMLElement;
    if (start) el.setPointerCapture(e.pointerId);
    else if (!this.stick) return;
    const r = el.getBoundingClientRect();
    let x = (e.clientX - r.left - r.width / 2) / (r.width / 2);
    let y = (e.clientY - r.top - r.height / 2) / (r.height / 2);
    // Pulling well beyond the ring is asking to sprint.
    const l = Math.hypot(x, y);
    const m = l > 1.45 ? 1.4 / l : l > 1 ? 1 / l : 1;
    x *= m;
    y *= m;
    this.stick = { x, y };
    this.knob.set({ x: x * 38, y: y * 38 });
  }
  protected release() {
    this.stick = null;
    this.knob.set({ x: 0, y: 0 });
  }
  /** A finger on the view that comes and goes without moving chooses whom to fight. */
  protected press(e: PointerEvent, alone = true) {
    this.tap = alone ? { x: e.clientX, y: e.clientY, t: e.timeStamp } : null;
  }
  /** Whether that finger still has not moved. */
  protected pressing(e: PointerEvent): boolean {
    const t = this.tap;
    if (t && Math.hypot(e.clientX - t.x, e.clientY - t.y) > 12) this.tap = null;
    return !!this.tap;
  }
  protected lift(e: PointerEvent) {
    const t = this.pressing(e) ? this.tap : null;
    this.tap = null;
    if (!t || e.type !== 'pointerup' || e.timeStamp - t.t > 450 || this.busy()) return;
    const r = this.canvas().nativeElement.getBoundingClientRect();
    this.brawl()!.touch(e.clientX - r.left, e.clientY - r.top);
  }

  /* ---------- mouse and gamepad ---------- */
  private get view() {
    return this.canvas().nativeElement.parentElement!;
  }
  playing() {
    return !this.busy();
  }
  loose() {
    this.raising = this.falling = false;
    this.lean = { x: 0, y: 0 };
    this.dash = false;
    this.guarding.set(false);
    this.unhold();
  }
  private readonly adrift = () => {
    this.keys.clear();
    this.loose();
  };
  /** Fingers on the screen. With none, no button can be down, even one that went away under them. */
  private readonly touches = new Set<number>();
  private readonly touching = (e: PointerEvent) => {
    if (e.pointerType !== 'touch') return;
    if (e.type === 'pointerdown') return void this.touches.add(e.pointerId);
    this.touches.delete(e.pointerId);
    if (this.touches.size) return;
    this.raising = this.falling = this.dash = false;
    this.guarding.set(false);
    this.unhold();
  };
  /** Whether the right stick has been back to the middle. */
  private flicked = true;
  pad(p: PadState, dt: number) {
    this.lean = p.move;
    // With someone fixed, a flick of the stick passes to the next one.
    const flick = Math.abs(p.view.x);
    const keen = this.brawl()!.bow !== null;
    if (flick > 0.75 && this.flicked && !keen) this.brawl()!.turnTo(Math.sign(p.view.x));
    this.flicked = flick < (this.flicked ? 0.75 : 0.3);
    if (p.view.x || p.view.y) this.turnView?.(-p.view.x * dt * 3, p.view.y * dt * 1.7);
    if (keen && Math.hypot(p.view.x, p.view.y) > 0.4) this.direct(p.view.x, p.view.y);
    // In the sky the legs have nothing to kick: their button takes one down.
    const wing = this.body.flying;
    if (p.did('hit')) this.lay('p');
    else if (p.did('kick') && !wing) this.lay('k');
    else if (p.freed(CUES.hit.pad) || p.freed(CUES.kick.pad)) this.unhold();
    if (p.did('dodge')) this.dodge(true);
    else if (p.freed(CUES.dodge.pad)) this.dodge(false);
    if (p.freed(CUES.jump.pad)) this.jump(false);
    this.sink(wing && p.held(CUES.sink.pad));
    for (const c of Object.keys(CUES) as Cue[])
      if (!SHARED.includes(c) && p.did(c)) this.perform(c);
    // In a fight there is nothing to talk to, to open or to ride.
    const hot = this.brawl()!.on;
    if (p.did('guard')) {
      if (!hot && this.apt()) this.perform('use');
      else this.guard(true);
    }
    if (p.freed(CUES.guard.pad)) this.guard(false);
    if (p.did('mount')) this.perform(hot && this.boon() ? 'boon' : 'mount');
    // With nobody to fix, the same button turns the view to one's own.
    if (p.hit(CUES.lock.pad))
      this.perform(this.fight.lock || this.brawl()!.close().length ? 'lock' : 'camera');
  }
  protected perform(c: Cue) {
    if (this.busy()) return;
    if (c === 'jump') this.jump();
    else if (c === 'use') this.handy();
    else if (c === 'lock') this.brawl()!.toggle();
    else if (c === 'one' || c === 'two') this.cast(c === 'one' ? 0 : 1);
    else if (c === 'ult') this.cast('ult');
    else if (c === 'art') this.cast(2);
    else if (c === 'boon') this.grace();
    else if (c === 'form') this.shift();
    else if (c === 'potion') this.drink();
    else if (c === 'bag') this.openBag();
    else if (c === 'menu') this.pause();
    else this.extra(c);
  }
  /** Whether the mouse moves the view, with no arrow on the screen. */
  private get held() {
    return document.pointerLockElement === this.view;
  }
  /** Holds the mouse, or lets it go while a window asks for it. */
  protected leash(busy: boolean) {
    if (busy && this.held) {
      this.regrab = true;
      document.exitPointerLock();
    } else if (!busy && this.regrab) {
      this.regrab = false;
      this.grab();
    }
  }
  private grab() {
    // It may be refused, and then one drags to look around.
    try {
      void Promise.resolve(this.view.requestPointerLock()).catch(() => {});
    } catch {
      /* The same. */
    }
  }
  private readonly mouse = (e: MouseEvent) => {
    if (e.type === 'contextmenu') return e.preventDefault();
    if (this.controls.device() !== 'keys') return;
    if (e.type === 'mouseup') {
      // One of the two may still be down.
      if (!(e.buttons & 3)) this.unhold();
    } else if (e.type === 'mousemove') {
      if (this.held && !this.busy()) this.turnView?.(-e.movementX * 0.003, e.movementY * 0.0022);
      if (this.brawl()!.bow !== null && !this.turnView) {
        const r = this.canvas().nativeElement.getBoundingClientRect();
        const p = this.stage.project(this.spot3(this.at, 1));
        this.direct(e.clientX - r.left - p.x, e.clientY - r.top - p.y);
      }
    } else if (this.busy()) return;
    else if (this.turnView && !this.held) this.grab();
    else if (e.button === 1) {
      e.preventDefault();
      this.brawl()!.toggle();
    } else this.lay(e.button === 2 ? 'k' : 'p');
  };
  private readonly key = (e: KeyboardEvent) => {
    const k = e.key.toLowerCase();
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.type === 'keyup') {
      this.keys.delete(k);
      if (k === 'shift') this.dodge(false);
      if (k === 'v') this.guard(false);
      if (k === ' ') this.jump(false);
      return;
    }
    if (this.busy()) {
      if (e.repeat) return;
      if (k === 'e') this.controls.confirm();
      if (k === 'm' || k === 'tab') {
        e.preventDefault();
        this.controls.back();
      }
      return;
    }
    // The space bar would press whatever button had the focus.
    if (k === ' ') {
      e.preventDefault();
      if (!e.repeat) this.jump();
      return;
    }
    if (k === 'shift' && !e.repeat) this.dodge(true);
    if (k === 'v' && !e.repeat) this.guard(true);
    if (k === 'j' || k === 'k') this.strike(k === 'j' ? 'p' : 'k');
    if (k === 'tab') e.preventDefault();
    const cue = (Object.keys(CUES) as Cue[]).find((c) => CUES[c].key.toLowerCase() === k);
    if (cue && !e.repeat) this.perform(cue);
    this.keys.add(k);
  };

  /* ---------- how a fight ends ---------- */
  /** The last one of a group has fallen: what they carried is ours, without stopping. */
  private cleared(group: string, last: Rival) {
    const b = this.bands.get(group);
    if (!b || b.gone) return;
    b.gone = performance.now();
    const save = this.game.save()!;
    this.game.finishFight(b.enc, true, this.fight.hp / this.fight.me.hp, save.potions);
    const loot = rewards(b.enc, save.hero.cls, save.level, 'calma', randomSeed());
    const overflow = this.game.collect(loot, b.enc.pack === undefined ? 5 : b.enc.rank);
    this.renew();
    const h = { loot, overflow };
    sound.fx('monedas', { late: 0.5 });
    // After the last blow, not over it.
    this.later(b.enc.foes[0].school ? 1700 : 500, () => {
      this.haul.set(h);
      this.later(loot.items.length ? 5000 : 3200, () => this.haul() === h && this.haul.set(null));
    });
    this.won(b);
    const ghost = spiritOf(save, b.enc, Math.random());
    if (ghost) this.later(750, () => this.rise(ghost, last));
    const soul = prey(save, b.enc);
    if (!soul) return;
    const halo = glow(this.game.spec()!.color, 3);
    halo.position.copy(this.spot3(last, 0.3));
    this.stage.scene.add(halo);
    this.souls.push({
      s: soul,
      x: last.x,
      z: last.z,
      left: TRIES,
      until: performance.now() + 25_000,
      halo,
    });
  }
  /* ---------- spirits ---------- */
  /** What stays of a monster, floating where it fell. */
  private rise(s: Omit<Spirit, 'n'>, p: At) {
    const ghost = buildMonster(s.monster, s.boss);
    const u = ghost.rig.skin.u;
    u.uGhost.value = 1;
    u.uHue.value.set(GHOST);
    u.uRimA.value.set('#ffffff');
    ghost.root.scale.multiplyScalar(Math.min(0.62, 1.7 / ghost.height));
    this.stage.scene.add(ghost.root);
    this.stage.burst(this.spot3(p, 0.6), GHOST, 26, 1.2);
    this.wisps.push({ s, x: p.x, z: p.z, until: performance.now() + 30_000, ghost, taken: 0 });
  }
  private haunt(dt: number) {
    const now = performance.now();
    this.wisps = this.wisps.filter((w) => {
      const g = w.ghost.root;
      g.rotation.y += dt * (0.9 + w.taken * 14);
      const at = this.spot3(w, 0.45 + Math.sin(now / 420) * 0.12);
      if (w.taken) {
        w.taken = Math.min(1, w.taken + dt * 1.7);
        at.lerp(new Vector3(this.at.x, this.body.y + 0.9, this.at.z), w.taken ** 2);
      }
      g.position.copy(at);
      const left = Math.min(1, (w.until - now) / 900);
      g.scale.setScalar(
        w.ghost.size *
          Math.min(0.62, 1.7 / w.ghost.height) *
          Math.max(0.02, left * (1 - w.taken ** 3)),
      );
      w.ghost.update(dt);
      if (left > 0 && w.taken < 1) return true;
      w.ghost.dispose();
      return false;
    });
  }
  /** The spirit within reach, if any. */
  protected wisp(): Wisp | undefined {
    return this.wisps.find((w) => !w.taken && this.gap(w) < 3.6);
  }
  protected capture(w: Wisp) {
    this.face = Math.atan2(w.x - this.at.x, w.z - this.at.z);
    this.caught = true;
    this.forget();
    this.hero.play(this.hero.has('cast') ? 'cast' : 'roar');
    this.stage.pillar(this.spot3(w, 0), GHOST, 1.2);
    w.until = Infinity;
    w.taken = 0.01;
    this.controls.buzz(30);
    sound.fx('captura');
    this.later(640, () => {
      this.caught = false;
      const first = !this.game.save()!.spirits?.length;
      this.game.seize(w.s);
      const n = bondOf(this.game.save()!.spirits!.find((s) => s.key === w.s.key)!);
      this.stage.shockwave(this.spot3(this.at, 0.1), GHOST, 1.8);
      this.stage.burst(this.spot3(this.at, 1), GHOST, 40, 1.6);
      this.say(
        n === 1 ? 'Espíritu capturado' : 'Vínculo más fuerte',
        GHOST,
        first
          ? 'Toca el botón del fantasma para ser como él'
          : `${w.s.name}, vínculo ${n} de ${MAX_BOND}`,
      );
    });
  }
  /** Into the monster, or back. */
  shift() {
    if (this.shape()) return this.unshape();
    if (this.reign()) return this.abdicate();
    const s = this.spirit();
    const m = this.gift()?.icon === 'crown' ? this.game.monarch() : undefined;
    if (m) return this.enthrone(m);
    const q = this.gift()?.icon === 'flame' && this.game.quirk();
    if (q) return this.enthrone(looseOf(q, this.kit().ultimate!));
    if (!s || this.busy() || this.span().rest > 0 || this.body.flying) return;
    const { monster } = s;
    const boss = s.boss || s.key[0] === 'u';
    if (!drawn(monster, boss)) return void this.later(80, () => this.shift());
    this.dismount();
    const a = buildMonster(monster, boss);
    // Bigger than a person, but never so much that it fills the screen.
    a.root.scale.multiplyScalar(Math.min(1, (this.ground.clear ? 2.3 : 2.7) / a.height));
    this.settle(a, 1.9);
    this.stage.scene.add(a.root);
    this.human.root.visible = false;
    this.hero = a;
    const f = FORMS[monster];
    this.vitals();
    this.shape.set(s);
    this.fight.shape = { melee: f.melee, reach: a.tall * 0.22, taken: f.taken };
    this.kept = this.fight.skillCd;
    this.fight.skillCd = [0, 0, 0];
    this.fight.disband();
    this.fight.mana = Math.max(60, this.fight.mana);
    this.fight.shield = Math.max(this.fight.shield, this.fight.me.hp * 0.12);
    this.renew();
    const total = formTime(this.game.save()!, s);
    this.span.set({ left: total, total, rest: 0, full: FORM_REST });
    this.game.shifted();
    this.puffs(f.element ? ELEMENTS[f.element].color : GHOST, 2.4);
    this.brawl()!.slow = 0.4;
    a.play('roar');
    this.say(formName(s), f.element ? ELEMENTS[f.element].color : GHOST, `${total} segundos`);
    this.controls.buzz([30, 30, 70]);
    sound.fx('forma');
    sound.fx('rugido', { late: 0.6 });
  }
  /** The hunter again. */
  protected unshape(quiet = false) {
    if (!this.shape()) return;
    this.vitals();
    const old = this.hero;
    this.shape.set(null);
    this.fight.shape = null;
    this.fight.skillCd = this.kept;
    this.hero = this.human;
    this.human.root.visible = true;
    this.plant();
    this.shed();
    old.dispose();
    this.renew();
    this.span.set({ left: 0, total: 1, rest: FORM_REST, full: FORM_REST });
    if (quiet) return;
    this.puffs(GHOST, 1.5);
    sound.fx('sombra');
  }
  /** One keeps the body and the weapon, and everything else changes. */
  private enthrone(m: Monarch) {
    if (this.busy() || this.span().rest > 0 || this.body.flying) return;
    this.dismount();
    this.vitals();
    this.robe = buildRegalia(m);
    this.reign.set(m);
    this.fight.reign = m.pulse;
    this.renew();
    this.fight.ult = 100;
    this.fight.mana = 100;
    this.fight.shield = Math.max(this.fight.shield, this.fight.me.hp * 0.2);
    const own = !!m.gift;
    const total = own ? looseTime(this.level()) : reignTime(this.game.save()!.monarch!);
    this.span.set({ left: total, total, rest: 0, full: own ? LOOSE_REST : REIGN_REST });
    this.game.shifted();
    this.puffs(m.color, m.gift ? 1.7 : 3);
    const at = this.spot3(this.at, 0.1);
    for (let i = 1; i < 4; i++)
      this.later(i * 140, () => this.stage.shockwave(at, m.color, 1.6 + i));
    this.stage.punch(this.spot3(this.at, 1), m.color, { smear: 0.5, lines: 0.9 });
    this.brawl()!.slow = 0.7;
    this.hero.play('guard');
    this.say(m.name, m.color, `${total} segundos`);
    this.controls.buzz([40, 30, 110]);
    sound.fx('definitiva');
    sound.fx('legendario', { late: 0.4 });
  }
  /** Down from the throne. */
  private abdicate(quiet = false) {
    const m = this.reign();
    if (!m) return;
    this.vitals();
    this.reign.set(null);
    this.fight.reign = null;
    this.robe?.dispose();
    this.robe = null;
    this.renew();
    const full = m.gift ? LOOSE_REST : REIGN_REST;
    this.span.set({ left: 0, total: 1, rest: full, full });
    if (m.gift && !quiet) {
      // Everything has its price.
      this.fight.mana = 0;
      this.body.pay(60);
      this.say('Te quedas sin nada', m.color, m.gift.price);
    }
    if (!quiet) this.puffs(m.color, 1.4);
  }
  /** Crown, mantle and the flames of the presence, while they last. */
  private attire(dt: number) {
    const m = this.reign();
    if (!m || !this.robe) return;
    this.robe.wear(this.human);
    this.robe.update(dt);
    this.flare -= dt;
    if (this.flare > 0 || !this.human.root.visible) return;
    this.flare = 0.5;
    aura(this.stage, this.human.root.position, m.color, 0.72, 0.75);
  }
  /** Takes off the monster whatever has to be kept. */
  protected shed() {}
  private puffs(color: string, size: number) {
    const at = this.spot3(this.at, 0.1);
    this.stage.pillar(at, color, size * 0.8);
    this.stage.shockwave(at, color, size);
    this.stage.burst(this.spot3(this.at, 1), color, 44, 1.8);
    this.stage.flash(this.spot3(this.at, 1.2), color, 4);
    this.stage.shake = Math.max(this.stage.shake, 0.6);
  }
  private wane(dt: number) {
    const t = this.span();
    this.attire(dt);
    if (this.shape() || this.reign()) {
      if (t.left - dt <= 0) this.shape() ? this.unshape() : this.abdicate();
      else this.span.set({ ...t, left: t.left - dt });
    } else if (t.rest > 0) this.span.set({ ...t, rest: Math.max(0, t.rest - dt) });
  }
  /** Tries to bind what is left of a monster. */
  protected raiseSoul(o: Soul) {
    const { color, pets } = this.game.spec()!;
    const at = this.spot3(o, 0);
    this.face = Math.atan2(o.x - this.at.x, o.z - this.at.z);
    this.caught = true;
    this.forget();
    this.hero.play('cast');
    this.stage.pillar(at, color, 1.5);
    this.stage.shake = 0.7;
    this.controls.buzz(40);
    sound.fx('vacio');
    this.later(650, () => {
      this.caught = false;
      o.left--;
      if (Math.random() < bindChance(o.s, this.level(), o.s.rank)) {
        o.until = 0;
        this.game.bind(o.s);
        this.muster(o);
        this.renew();
        this.stage.shockwave(at, color, 2.6);
        this.stage.burst(this.spot3(o, 1), color, 50, 2);
        sound.fx('raro');
        this.say(pets?.kind === 'sombra' ? 'Ahora te sirve' : 'Domado', color, o.s.name);
      } else if (o.left > 0)
        this.say(
          'Se resiste',
          '#ff4f6d',
          o.left === 1 ? 'Queda 1 intento' : `Quedan ${o.left} intentos`,
        );
      else {
        o.until = 0;
        this.say('Se ha perdido', '#ff4f6d');
      }
    });
  }
  protected soulLook() {
    return this.game.spec()?.pets?.kind === 'sombra'
      ? { icon: 'skull', label: 'Alzar' }
      : { icon: 'paw', label: 'Domar' };
  }
  private fall(by: Rival) {
    this.dismount();
    if (this.shape()) {
      this.unshape(true);
      this.human.die();
    }
    this.abdicate(true);
    this.release();
    // Saved right away, so closing the game does not undo it.
    const { enc } = this.bands.get(by.group)!;
    this.lose(enc);
    this.caught = true;
    this.later(1500, () => this.fallen.set(true));
  }
  awaken() {
    this.fallen.set(false);
    this.veil.set(true);
    this.later(350, () => {
      this.fight.down = false;
      this.brawl()!.rest();
      this.bands.forEach((b, k) => b.state === 'caza' && this.tire(k, b));
      this.renew();
      this.hero.rise();
      this.respawn();
      this.caught = false;
      this.keep();
    });
    this.later(700, () => this.veil.set(false));
  }

  /* ---------- small things ---------- */
  protected gap(p: At, from: At = this.at) {
    return Math.hypot(p.x - from.x, p.z - from.z);
  }
  protected spot3(p: At, up = 0.6) {
    return new Vector3(p.x, this.ground.height(p.x, p.z) + up, p.z);
  }
  protected say(text: string, color: string, more?: string) {
    // In a fight what matters is behind the words: few, small and soon gone.
    const brief = !!this.brawl()?.on;
    const n = this.told.get(text) ?? 0;
    if (brief && more) this.told.set(text, n + 1);
    const b = { text, color, more: brief && n > 1 ? undefined : more, brief };
    this.banner.set(b);
    this.later(
      !brief ? 2100 : b.more ? 1500 : 850,
      () => this.banner() === b && this.banner.set(null),
    );
  }
  /** Builds the shaders that all monsters share before the first one is met. */
  protected rehearse() {
    if (!drawn('goblin', false)) return void this.later(120, () => this.rehearse());
    this.stage.rehearse(buildMonster('goblin', false).root);
  }
  protected later(ms: number, fn: () => void) {
    const t = setTimeout(() => {
      this.timers.delete(t);
      fn();
    }, ms);
    this.timers.add(t);
  }

  private tools: Partial<Record<Tool, Rig>> = {};
  /** The tools went away with the old body. */
  protected unarm() {
    this.tools = {};
  }
  /** Puts a tool in the hand, or nothing at all. Without telling, the weapon goes back. */
  protected arm(tool?: Tool | null) {
    const b = this.hero.rig.bones;
    b['armsR'].visible = b['armsL'].visible = b['shield'].visible = tool === undefined;
    for (const t of Object.values(this.tools)) t.root.visible = false;
    if (!tool) return;
    const t = (this.tools[tool] ??= buildTool(tool));
    b['handR'].add(t.root);
    t.root.userData['held'] = true;
    t.root.visible = true;
  }
}
