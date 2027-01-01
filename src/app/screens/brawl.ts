import { signal } from '@angular/core';
import {
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Vector3,
} from 'three';
import { Actor } from '../art/actor';
import type { Fx } from '../audio/effects';
import { landing, POWER, spellSound, SWING } from '../audio/match';
import { Hear, sound } from '../audio/sound';
import { COVERS, side, wince } from '../art/bearing';
import { LETGO, sighting } from '../art/archery';
import { charged } from '../art/combos';
import { arrow, double, echo, vanish } from '../art/doubles';
import { splash, swirl } from '../art/aura';
import { signing } from '../art/evasions';
import { blackFire, crows, flakes, gaze, rot, seal } from '../art/arcana';
import { fangs, blast, castSpell, debris, hurl, POSE, spellOf } from '../art/spells';
import { Stage } from '../art/stage';
import { claws, elemental, ember, flames, lightning } from '../art/strike';
import { brand, lash, mantle, trace, wonder } from '../art/wonders';
import { edges } from '../art/tools';
import { Telegraph } from '../art/telegraph';
import { DRAWN, FLIGHT, force, meets, passes } from '../core/aim';
import { Skill } from '../core/data';
import { AFFINITY, BREATH, ElementId, ELEMENTS } from '../core/elements';
import { Body } from '../core/motion';
import type { Form } from '../core/forms';
import { ClassId } from '../core/models';
import { LAWS } from '../core/tower';
import { quirkOf } from '../core/quirks';
import { Combo, comboAt, Limb, MOVES, near, placeOf, SPENT } from '../core/strings';
import {
  aimed,
  BLAST,
  Blow,
  Event,
  FUSE,
  heavy,
  MIRAGE,
  NOVA,
  PLATE,
  Rival,
  SIGN,
  Skirmish,
  standOf,
  Swing,
  Twin,
  waveAt,
  WEARY,
} from '../core/skirmish';
import { LEGENDS } from '../core/legends';
import { effortOf, Hold, TEMPO } from '../core/styles';
import type { Monarch } from '../core/monarch';

/** What the fight needs from the world it happens in. */
export interface Ring {
  stage: Stage;
  body: Body;
  /** Where the floating numbers and the bars over the heads go. */
  layer: HTMLElement;
  hero(): Actor;
  view(r: Rival): Actor | undefined;
  /** Colour of the blows of the hunter, and of those of the creatures that follow. */
  hue(): string;
  /** That of what the weapon is imbued with, if anything. */
  essence(): string | null;
  petHue: () => string;
  /** The monarch the hunter is being, if any, or the spirit. */
  reign(): Monarch | null;
  form(): Form | null;
  /** Shakes what is in the hands. */
  buzz(ms: number | number[]): void;
  /** The weapon to the hand, if it was on the back. */
  draw(): void;
  say(text: string, color: string, more?: string): void;
  later(ms: number, fn: () => void): void;
  /** All those that came together have fallen. */
  cleared(group: string, last: Rival): void;
  fallen(by: Rival): void;
  /** To another place at once, as near to it as one fits. */
  leap(to: { x: number; z: number }): void;
  /** Where the hand aims: along the view, or only which way when it is seen from above. */
  sight(): { from: Vector3; way: Vector3 } | number;
  /** Begins to aim, towards somebody if there is one. */
  raise(to?: Rival): void;
  /** Metres that it forgives, which depend on what one plays with. */
  help(): number;
}
/** What is told of the gift by itself: a measure from 0 to 1, the mark not to pass, and a word. */
export interface Gauge {
  name: string;
  color: string;
  k?: number;
  cap?: number;
  hot?: boolean;
  over?: boolean;
  say: string;
}
export interface Hud {
  foe: {
    name: string;
    level: number;
    hp: number;
    /** Lords change when their life goes below each mark. */
    lord: boolean;
    weak?: (typeof ELEMENTS)[ElementId];
    status: { icon: string; color: string; n: number }[];
    /** How firm it stands, and whether it has fallen open. */
    poise: number;
    open: boolean;
  } | null;
  mana: number;
  ult: number;
  cd: number[];
  /** How the gift is going. */
  trait: Gauge | null;
  shield: number;
  potionCd: number;
  dodgeCd: number;
  /** Rest of the power won from one of the Seven. */
  boonCd: number;
  /** Blows in a row without being hit. */
  hits: number;
  /** The string being given, what it can end in, and its name once it has. */
  chain: { path: string; next: ReturnType<typeof near>; done?: Combo; nth: number } | null;
}

const TWIN = '#a99bff';
/** With which of their blows the masters let out what they keep for the end. */
const LETS: Partial<Record<Blow, string>> = {
  onda: 'hacha',
  pisoton: 'meteoro',
  lluvia: 'palmas',
  embestida: 'superman',
};
const NOVA_HUE = '#ffe07a';

/** Metres that each weapon steps into its blows. */
const STRIDE: Partial<Record<Hold, number>> = {
  guerrero: 0.95,
  asesino: 0.85,
  tanque: 0.8,
  punos: 0.7,
};
/** Seconds of holding the button that turn a blow into a great one, and until it is full. */
const [HOLD, FULL] = [0.2, 0.95];
const apart = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

/** Shows a fight in the open and passes on what the player does. */
export class Brawl {
  readonly hud = signal<Hud | null>(null);
  readonly locked = signal(false);
  /** A blow is about to land on the hunter. */
  readonly danger = signal(false);
  /** And the arms would be enough to stop it. */
  readonly stoppable = signal(false);
  /** Somebody is there to be finished off. */
  readonly ripe = signal(false);
  readonly pain = signal(false);
  holding = false;
  /** The arms are up, or the shield. */
  covering = false;
  /** Seconds left of the swing, in which the hunter hardly walks. */
  swing = 0;
  /** Seconds in which time runs slowly. */
  slow = 0;
  /** Seconds in which it stands still: the blade has met something. */
  stop = 0;
  /** Where the hand asks to go, and how much. */
  wish = { l: 0, way: 0 };
  /** What was asked for a moment too early: it is done as soon as it can be. */
  private want: { t: number; go: () => boolean } | null = null;
  /** Seconds since the last swing began, and those until walking away can cut it short. */
  private since = 9;
  private due = 0;
  /** When the blade gets there, and which swing it is. */
  private cut = 0;
  private nth = 0;
  /** Seconds that the button has been down, and those holding a great blow back. */
  private pressed = 0;
  charge: number | null = null;
  /** How far the bow is drawn, from 0 to 1, while one aims by hand. */
  bow: number | null = null;
  /** Seconds since the last arrow that was aimed. */
  private flown = 9;
  /** What is in the sight right now. */
  mark: { at: Vector3; to?: Rival; weak: boolean } | null = null;
  private readonly cross: HTMLElement;
  private line: Mesh<PlaneGeometry, MeshBasicMaterial> | null = null;
  /** Seconds out of balance, and drinking. */
  daze = 0;
  sip = 0;
  /** The last one that was hit, to show its life. */
  private last?: Rival;
  private calm = 9;
  private clock = 0;
  /** Seconds until it can be told again that the string is known. */
  private hushed = 0;
  private face: number | null = null;
  private readonly signs = new Map<Rival, Telegraph>();
  private readonly pool: Telegraph[] = [];
  private readonly bars = new Map<Rival, HTMLElement>();
  private readonly aim: HTMLElement;

  constructor(
    readonly fight: Skirmish,
    private readonly ring: Ring,
  ) {
    this.aim = document.createElement('i');
    this.aim.className = 'aim';
    ring.layer.append(this.aim);
    this.cross = document.createElement('div');
    this.cross.className = 'sight';
    this.cross.append(document.createElement('i'), document.createElement('b'));
    ring.layer.append(this.cross);
  }
  /** Fighting, or with someone in the eye. */
  get on() {
    return this.calm < 2.5 || !!this.fight.lock;
  }

  /** Seconds since the last of it. */
  get rested() {
    return this.calm;
  }
  /** A weapon has just been drawn. */
  wake() {
    this.calm = Math.min(this.calm, 2.5);
  }
  /** Blows are still in the air: nobody wants to pick flowers. */
  get hot() {
    return this.calm < 1.2;
  }
  rest() {
    this.calm = 9;
    this.holding = false;
    this.charge = this.bow = null;
    this.daze = this.sip = 0;
    this.last = undefined;
  }

  /* ---------- what is heard ---------- */
  /** A noise that comes from somebody: farther is softer, and it has its side of the screen. */
  private hear(n: Fx, from?: Rival | { x: number; z: number }, how: Hear = {}) {
    if (!from) return sound.fx(n, how);
    const far = this.far(from);
    const { camera } = this.ring.stage;
    const side = new Vector3(from.x, 1, from.z).applyMatrix4(camera.matrixWorldInverse).x;
    sound.fx(n, { far, pan: far < 1.5 ? 0 : side / 9, ...how });
  }

  /* ---------- the player ---------- */
  lock(r: Rival | null) {
    this.fight.lock = r;
    this.locked.set(!!r);
    if (!r) return;
    this.ring.buzz(15);
    sound.fx('toque', { k: 1.6, rate: 1.3 });
  }
  /** Fixes the closest one, or lets go of the one fixed. */
  toggle() {
    if (this.fight.lock) return this.lock(null);
    const [near] = this.close();
    if (near) this.lock(near);
    else this.ring.say('No hay nadie cerca', '#8fc9ff');
  }
  /** Who can be fixed, the best first. */
  close(): Rival[] {
    return this.fight.rivals
      .filter((r) => r.hp > 0 && this.far(r) < 20 && this.fight.sees(r))
      .sort((a, b) => this.far(a) - this.far(b) + (a.awake ? 0 : 8) - (b.awake ? 0 : 8));
  }
  /** The eyes pass to the next one on that side: 1 to the right, -1 to the left. */
  turnTo(side: number) {
    const { lock } = this.fight;
    if (!lock) return;
    const from = this.way(lock);
    const off = (r: Rival) => {
      const a = from - this.way(r);
      return side * Math.atan2(Math.sin(a), Math.cos(a));
    };
    const [next] = this.close()
      .filter((r) => r !== lock && off(r) > 0)
      .sort((a, b) => off(a) - off(b));
    if (next) this.lock(next);
  }
  /** The one drawn under a finger. */
  touch(x: number, y: number): boolean {
    const { stage } = this.ring;
    let best: Rival | undefined;
    let least = 1;
    for (const r of this.fight.rivals) {
      const a = this.ring.view(r);
      if (
        !a?.root.visible ||
        r.hp <= 0 ||
        this.far(r) > 32 ||
        this.behind(r) ||
        !this.fight.sees(r)
      )
        continue;
      const p = stage.project(this.at(a, 0.5));
      const top = stage.project(this.at(a, 1));
      const h = Math.max(30, Math.abs(p.y - top.y) + 14);
      const d = Math.hypot((p.x - x) / Math.max(34, h * 0.75), (p.y - y) / h);
      if (d < least) [best, least] = [r, d];
    }
    if (!best) return false;
    this.lock(best === this.fight.lock ? null : best);
    return true;
  }
  /** Whether nothing holds the feet nor the eyes: neither a blow, nor having been hit. */
  get loose() {
    return this.swing <= 0 && this.daze <= 0;
  }
  strike(limb: Limb = 'p') {
    if (this.fight.finale) return;
    if (this.end(limb)) return;
    if (this.sway(limb)) return;
    // Pressed as fast as one can, a whole string comes out: three wait while the first is given.
    // Beyond that, the newest takes the place of the last, so that none in the middle is lost.
    if (this.keys.length || !this.blow({ limb }))
      this.keys = [...this.keys.slice(0, 2), { limb, t: 1.2 }];
  }
  /** Its balance is gone: the button ends it. */
  private end(limb: Limb): boolean {
    if (this.daze > 0 || this.sip > 0 || this.ring.body.aloft) return false;
    if (!this.fight.finish(limb)) return false;
    this.keys = [];
    this.want = this.charge = null;
    this.pressed = -9;
    this.nth++;
    return true;
  }
  /** Whoever has just taken the last blow of a string. */
  private grand: Rival | null = null;
  /** The hands are in the middle of an ending. */
  private ending = false;
  /** The view stays on them for a moment after it. */
  private after = 0;
  private star: Rival | null = null;
  /** With whom it is ending it, or has just done so: that is worth a view of its own. */
  get scene(): Rival | null {
    return this.ending || this.after > 0 ? this.star : null;
  }
  /** A leg does not wait for a fist, nor a fist for a leg: the new one comes out at once. */
  private sway(limb: Limb): boolean {
    const { ring, fight } = this;
    if (ring.body.spent || this.daze > 0 || this.sip > 0) return false;
    const waiting = this.keys.map((k) => k.limb);
    const force = fight.cede(limb, waiting);
    if (force === null) return false;
    this.keys = [];
    return this.blow({ limb, force });
  }
  /** The last blow of the hands that was given. */
  private blowOf: (typeof MOVES)[number] | null = null;
  /** Body against body: the air gives, the clothes let their dust out, and both feel it in the bones. */
  private smack(at: Vector3, k: number) {
    const s = this.ring.stage;
    s.press(at, 0.45 * k);
    s.strew(at, '#f4ead8', k > 1.4 ? 8 : 3, 0.5 + 0.3 * k, 0.4, 0.3);
  }
  /** Blows asked for before the one now is over. */
  private keys: { limb: Limb; t: number }[] = [];
  private type(dt: number) {
    for (const k of this.keys) k.t -= dt;
    this.keys = this.keys.filter((k) => k.t > 0);
    if (this.keys.length && this.blow({ limb: this.keys[0].limb })) this.keys.shift();
  }
  /** What the button that is down is for. */
  private limb: Limb = 'p';
  /** The button goes down: a blow now, and a great one if it stays there. */
  press(limb: Limb = 'p') {
    this.holding = true;
    this.limb = limb;
    // The other button of the mouse shoots what this one was aiming.
    if (this.bow !== null) return this.loosen();
    this.pressed = 0;
    this.strike(limb);
  }
  /** Holds the great blow back. The light one that had begun turns into it. */
  private hoard() {
    const { ring, fight } = this;
    const { body } = ring;
    if (body.aloft || body.roll > 0 || body.spent || this.daze > 0 || this.sip > 0) return;
    if (this.swing > 0 && this.since < this.cut - 0.02) fight.recall();
    if (fight.attackCd > 0.02 || fight.down) return;
    this.nth++;
    if (fight.hold === 'arquero') return this.raise();
    this.charge = 0;
    this.want = null;
    this.keys = [];
    ring.draw();
    ring.hero().act(charged(fight.hold));
    sound.fx('carga', { k: 0.8 });
  }
  /* ---------- the bow, aimed by hand ---------- */
  /** Aiming, or with the arrow still on its way. */
  get keen() {
    return this.bow !== null || this.flown < 0.35;
  }
  private raise() {
    const { ring, fight } = this;
    this.bow = 0;
    this.want = null;
    this.swing = 0;
    ring.draw();
    ring.hero().free();
    sound.fx('carga', { k: 0.5, rate: 1.4 });
    const lock = fight.lock ?? undefined;
    ring.raise(lock ?? (ring.help() ? this.close()[0] : undefined));
    this.seek();
  }
  /** Lowers it without shooting. */
  private lower() {
    if (this.bow === null) return;
    this.bow = null;
    this.pressed = -9;
  }
  /** What the line of the sight meets first. */
  private seek() {
    const { ring, fight } = this;
    const { at } = ring.body;
    const s = ring.stage;
    const look = ring.sight();
    const help = ring.help();
    const alive = fight.rivals.filter((r) => r.hp > 0 && ring.view(r)?.root.visible);
    if (typeof look === 'number') {
      const all = alive
        .map((r) => ({ r, ...passes(at, look, r) }))
        .filter((o) => o.t > 0 && o.t < 18 && o.off < o.r.r + 0.3 + help && fight.sees(o.r))
        .sort((a, b) => a.t - b.t);
      const [first] = all;
      const spot = (d: number) => ({ x: at.x + Math.sin(look) * d, z: at.z + Math.cos(look) * d });
      // As far as the first wall.
      let d = first?.t ?? 1;
      while (!first && d < 15 && fight.sees(spot(d + 0.5))) d += 0.5;
      this.mark = {
        at: first
          ? this.at(ring.view(first.r)!)
          : new Vector3(spot(d).x, ring.body.y + 1.1, spot(d).z),
        to: first?.r,
        // From above there is no head to aim at: the middle of the body, and all the strength.
        weak: !!first && first.off < first.r.r * 0.5 && (this.bow ?? 0) >= 1,
      };
      return;
    }
    const { from, way } = look;
    const ahead = Math.hypot(from.x - at.x, from.z - at.z);
    let t = FLIGHT + ahead;
    let to: Rival | undefined;
    let weak = false;
    for (const r of alive) {
      const a = ring.view(r)!;
      if (this.far(r) > FLIGHT) continue;
      const head = a.rig.bones['head']?.getWorldPosition(new Vector3());
      const { tall } = a;
      // From the joint of the neck to the middle of the face.
      if (head) head.y += tall * (a.puppet ? 0.06 : 0.03);
      const met = meets(from, way, { at: a.root.position, tall, r: r.r * 0.85, head }, help);
      if (!met || met.t > t || met.t < ahead || !fight.sees(r)) continue;
      [t, to, weak] = [met.t, r, met.weak];
    }
    // The ground comes first where it does.
    const p = new Vector3();
    for (let d = ahead + 0.6; d < t - 0.8; d += 0.7) {
      p.copy(from).addScaledVector(way, d);
      if (s.floor(p.x, p.z) < p.y) continue;
      [t, to, weak] = [d, undefined, false];
    }
    this.mark = { at: from.clone().addScaledVector(way, t), to, weak };
  }
  private aiming(dt: number) {
    this.flown += dt;
    const hero = this.ring.hero();
    const { body } = this.ring;
    if (this.bow !== null && (this.daze > 0 || this.sip > 0 || body.roll > 0)) this.lower();
    if (this.bow !== null && body.aloft && body.high > 0.7) this.lower();
    if (this.bow !== null) {
      const was = this.bow;
      this.bow = Math.min(1, was + (dt / DRAWN) * this.fight.me.haste);
      this.calm = 0;
      if (was < 1 && this.bow >= 1) {
        sound.fx('listo');
        this.ring.buzz(20);
      }
      if (this.bow >= 1) hero.tremble(0.05);
    }
    if (this.keen) this.seek();
    const m = this.mark;
    if (this.keen && m) {
      const { x, z } = body.at;
      const [dx, dz] = [m.at.x - x, m.at.z - z];
      this.face = Math.atan2(dx, dz);
      const up = m.at.y - body.y - hero.tall * 0.78;
      hero.slant = Math.max(-0.75, Math.min(0.85, Math.atan2(up, Math.max(1, Math.hypot(dx, dz)))));
    } else hero.slant = 0;
    if (this.bow !== null && !this.holding) this.loosen();
  }
  /** The fingers open. */
  private loosen() {
    const { ring, fight } = this;
    const draw = this.bow ?? 0;
    this.seek();
    const { at, to, weak } = this.mark!;
    this.bow = null;
    this.pressed = 0;
    if (!fight.shoot(force(draw), draw >= 1, to, weak)) return;
    this.nth++;
    this.flown = 0;
    const s = ring.stage;
    const { body } = ring;
    body.pay(Math.min(body.stamina - 6, effortOf('arquero', draw >= 1)));
    const hero = ring.hero();
    hero.act(LETGO);
    this.swing = 0.24;
    this.since = 0;
    this.cut = this.due = 0;
    const color = ring.hue();
    const from = hero.rig.bones['armsL']?.getWorldPosition(new Vector3()) ?? this.at(hero, 0.75);
    const time = 0.03 + from.distanceTo(at) * 0.012;
    sound.fx(SWING['arquero'], { k: 0.8 + draw * 0.45, rate: 1.12 - draw * 0.2 });
    arrow(s, from, at, color, 0.8 + draw * 0.35, time);
    if (draw >= 1) s.loop(from, at, color, 0.55, 0.22);
    s.nudge(0, 0.12 + draw * 0.2, 1 + draw * 1.6);
    ring.buzz(10 + Math.round(draw * 16));
    ring.later(time * 1000, () => {
      if (!to) return s.puff(at, '#d8c8a4', 0.35, 0.35, 1);
      this.cross.classList.remove('hit');
      void this.cross.offsetWidth;
      this.cross.classList.add('hit');
      if (weak)
        this.number(at.clone().add(new Vector3(0, 0.5, 0)), '¡Punto débil!', '#ffd257', false);
    });
  }
  /** The sight in the middle of the picture, or the way of the arrow on the floor. */
  private point() {
    const { ring, bow, mark } = this;
    const on = bow !== null && !!mark;
    const flat = on && typeof ring.sight() === 'number';
    const shown = on && !flat;
    this.cross.classList.toggle('on', shown);
    if (shown) {
      this.cross.style.setProperty('--d', bow!.toFixed(3));
      this.cross.classList.toggle('full', bow! >= 1);
      this.cross.classList.toggle('foe', !!mark!.to);
      this.cross.classList.toggle('weak', mark!.weak);
    }
    if (!flat && !this.line) return;
    if (!this.line) {
      const g = new PlaneGeometry(1, 1, 1, 6).rotateX(-Math.PI / 2).translate(0, 0, 0.5);
      const p = g.getAttribute('position');
      const c = new Float32Array(p.count * 4).fill(1);
      for (let i = 0; i < p.count; i++) c[i * 4 + 3] = Math.max(0, 1 - p.getZ(i)) ** 1.2;
      g.setAttribute('color', new BufferAttribute(c, 4));
      const m = new MeshBasicMaterial({ transparent: true, vertexColors: true, depthWrite: false });
      this.line = new Mesh(g, m);
      this.line.renderOrder = 3;
      ring.stage.scene.add(this.line);
    }
    const { line } = this;
    line.visible = flat;
    if (!flat) return;
    const { x, z } = ring.body.at;
    const d = Math.hypot(mark!.at.x - x, mark!.at.z - z);
    line.position.set(x, ring.body.y + 0.07, z);
    line.rotation.y = this.face!;
    line.scale.set(0.5 - bow! * 0.3, 1, d * 1.25);
    line.material.color.set(mark!.weak ? '#ffd257' : mark!.to ? '#ff6b5c' : '#e8f4ff');
    line.material.opacity = 0.45 + bow! * 0.4;
  }
  private strain(dt: number, t: number) {
    const { ring } = this;
    const s = ring.stage;
    const hero = ring.hero();
    const to = this.fight.lock;
    this.charge = t + dt;
    // The more it holds back, the more it shakes.
    hero.tremble(0.08 + 0.3 * Math.min(1, t / FULL) ** 2);
    this.swing = Math.max(this.swing, 0.12);
    this.since = 0;
    this.cut = this.due = 9;
    this.face = to ? this.way(to) : this.wish.l > 0.15 ? this.wish.way : this.face;
    if (t < FULL && t + dt >= FULL) {
      s.gather(this.at(hero, 0.7), '#ffffff', 12, 0.7);
      sound.fx('listo');
      ring.buzz(25);
    }
    if (this.holding && t < FULL + 0.45) return;
    this.charge = null;
    this.swing = 0;
    // What is held for ever goes by itself, and the next one has to be asked for.
    this.pressed = -9;
    if (!this.blow({ charge: Math.min(1, t / FULL), limb: this.limb })) hero.free();
  }
  private round = 0;
  /** The string as it goes, seconds since its last blow, and the last one that was closed. */
  private path = '';
  private pathed = 9;
  /** Blows given without a pause and without taking any, and seconds since the last. */
  private row = 0;
  private quiet = 0;
  private named: (Combo & { nth: number }) | null = null;
  private blow(how: Swing = {}): boolean {
    const { ring, fight } = this;
    const { body } = ring;
    if (body.spent || this.daze > 0 || this.sip > 0) return false;
    if (fight.attackCd > 0) return false;
    const falls = body.aloft && body.high > 0.45;
    // Who flies may fall on them from anywhere.
    if (falls && (!fight.melee || (body.high > 7 && !body.flying))) return false;
    if (falls) how = { ...how, plunge: body.plunge() };
    else if (body.sprinting && how.charge === undefined) how = { ...how, rush: true };
    const weary = body.stamina < WEARY && fight.hold === 'punos';
    const hit = fight.attack(how);
    if (!hit) return false;
    if (weary) this.pant();
    this.want = null;
    this.nth++;
    // There is always breath left to get out of the way.
    body.pay(
      Math.min(
        Math.max(0, body.stamina - 2),
        effortOf(fight.hold, hit.last || how.charge !== undefined),
      ),
    );
    ring.draw();
    const hero = ring.hero();
    const { step, last, to } = hit;
    const s = ring.stage;
    const chain = fight.steps[step];
    const { at } = hit;
    const form = ring.form();
    // Two rounds in a row are not given the same way.
    if (!step) this.round++;
    const act = step + (this.round % 2 || fight.hold === 'punos' ? 0 : fight.steps.length);
    const move = fight.hold === 'punos' ? MOVES[step] : null;
    this.path = move ? fight.trail : '';
    this.pathed = 0;
    if (move && comboAt(this.path)) this.named = { ...comboAt(this.path)!, nth: this.nth };
    hero.play('attack', act);
    this.blowOf = move;
    this.swing = Math.max(chain.cd, weary ? fight.attackCd : 0);
    this.since = 0;
    this.cut = at;
    const great = how.charge !== undefined || last;
    if (form) this.sweep(form, step, last || how.charge !== undefined, at, chain.gap ?? 0, chain.hits ?? 1); // prettier-ignore
    for (let i = 0; i < (chain.hits ?? 1); i++)
      sound.fx(great && fight.hold === 'guerrero' ? 'mandoble' : SWING[fight.hold], {
        late: Math.max(0, at - (fight.melee ? 0.1 : 0.03)) + i * (chain.gap ?? 0.09),
        k: great ? 1.15 : 0.9,
        // A leg is heavier than an arm.
        rate: move
          ? (move.limb === 'k' ? 0.8 : 1.05) * (last ? 0.9 : 1)
          : great
            ? 0.88
            : 1 + step * 0.04,
      });
    this.due =
      at +
      (fight.melee ? 0.17 * TEMPO[fight.hold] : 0.1) +
      ((chain.hits ?? 1) - 1) * (chain.gap ?? 0.09);
    // The blow goes where the hand says. It only helps with whoever is already almost there.
    const asked = this.wish.l > 0.15;
    const ask = asked ? this.wish.way : hero.root.rotation.y;
    const mine =
      !!to &&
      (to === fight.lock ||
        !fight.melee ||
        (this.far(to) < 4.6 + to.r && apart(ask, this.way(to)) < (asked ? 0.65 : 1.1)));
    this.face = mine ? this.way(to) : asked ? ask : null;
    const foe = mine && move && !falls ? ring.view(to) : undefined;
    // The fist and the foot end on the body, so it stops as far from it as they get.
    if (foe && !move!.hits) hero.strikeAt(foe, move!.limb);
    const near = foe?.rig.bones['footL'] && !move!.hits ? hero.roomFor(step, move!.limb) : null;
    const stop = near ? Math.max(0.4, Math.min(1.05, near - to!.r)) : 0.95;
    if (fight.melee) {
      // Each blow takes its own step, whoever is there, but never through the foe.
      const own = how.rush ? 2.5 : (move?.go ?? (STRIDE[fight.hold] ?? 0.8) * (last ? 1.35 : 1));
      const room = mine ? Math.max(0.04, this.far(to) - to.r - stop) : own;
      const time = how.rush ? 0.26 : last ? 0.2 : 0.16;
      const turn = this.nth;
      if (move?.feat === 'aplasta' && !falls)
        ring.later(at * 1000, () => {
          if (this.nth !== turn) return;
          const p = hero.root.position.clone();
          s.dust(p, '#cbb796', 1.3, 10);
          s.shockwave(p, '#e6dcc4', 1.1);
          s.shake = Math.max(s.shake, 0.55);
          if (move.limb === 'p') sound.fx('caida');
        });
      if (!falls)
        body.lunge(
          this.face ?? hero.root.rotation.y,
          Math.min(own, room),
          Math.max(0, at - time + 0.02),
          time,
        );
      else
        ring.later(at * 1000, () => {
          const p = this.front(hero, 0.8);
          p.y = s.floor(p.x, p.z);
          s.dust(p, '#cbb796', 0.9, 6);
          sound.fx('caida');
          s.shake = Math.max(s.shake, 0.5);
        });
    } else if (to) {
      if (last && fight.cls === 'arquero') {
        body.lunge(this.way(to) + Math.PI, 1.7, 0.07, 0.34);
      }
      this.launch(hero, to, step, fight.cls);
      if (this.twin && fight.decoy) {
        this.twin.play('attack', act);
        const { x, z } = fight.decoy;
        this.twin.root.rotation.y = Math.atan2(to.x - x, to.z - z);
        this.launch(this.twin, to, step, fight.cls, 100);
      }
    }
    return true;
  }
  /** What leaves the hands towards the foe: an orb, an arrow or a light. */
  private launch(from: Actor, to: Rival, step: number, cls: ClassId | null, late = 0) {
    const { ring, fight } = this;
    const s = ring.stage;
    const chain = fight.steps[step];
    const color = ring.hue();
    const wait = (chain.at ?? 0.15) * 1000 + late;
    const last = step === fight.steps.length - 1;
    const time = 0.02 + this.far(to) * 0.02;
    const n = chain.hits ?? 1;
    const me = this.nth;
    for (let i = 0; i < n; i++)
      ring.later(wait - 30 + i * 90, () => {
        const a = ring.view(to);
        if (!a || me !== this.nth) return;
        const f = from.root.rotation.y;
        const out = (n > 1 ? i - 1 : 0) * 0.75;
        const hand = this.at(from, last ? 0.95 : 0.68).add(
          new Vector3(
            Math.sin(f) * 0.6 + Math.cos(f) * out,
            0,
            Math.cos(f) * 0.6 - Math.sin(f) * out,
          ),
        );
        const goal = this.at(a);
        if (fight.far) {
          // A gift that leaves with the fist: bigger with the last one.
          s.loop(hand, goal, color, last ? 0.8 : 0.4, 0.2);
          hurl(s, hand, goal, color, last ? 0.34 : 0.2, time + 0.03, () => {
            s.puff(goal, color, last ? 0.6 : 0.35, 0.4, 1);
            if (last) s.shockwave(a.root.position, color, 0.8);
          });
        } else if (cls === 'arquero') {
          s.loop(hand, goal, color, 0.4, 0.2);
          arrow(s, hand, goal, color, last ? 1.25 : 1, time);
        } else if (cls === 'sanador' && last) {
          s.pillar(a.root.position, color, 1.1);
          s.loop(goal.clone().add(new Vector3(0, 2.4, 0)), goal, color, 1.5, 0.4);
        } else if (cls) {
          s.impact(hand, color, 0.6, 0.2);
          hurl(s, hand, goal, color, last ? 0.2 : 0.24, time + 0.04, () => {
            if (last || step) s.puff(goal, color, last ? 0.5 : 0.35, 0.4, 1);
          });
        } else s.bolt(hand, goal, color, last ? 1.6 : 1.1, time);
      });
  }
  /** What burns, freezes or crackles on the blade falls from it while it cuts. */
  private shed(dt: number) {
    const { ring, fight } = this;
    const hero = ring.hero();
    const hue = ring.essence();
    if (!hue || !hero.cutting || (this.drop -= dt) > 0) return;
    this.drop = 0.03;
    for (const at of edges(hero, fight.hold)) ring.stage.strew(at, hue, 1, 0.35, 0.55, 0.5);
  }
  private drop = 0;
  private panted = -9;
  /** Hammering the buttons has an end, and it is told. */
  private pant() {
    const now = performance.now() / 1000;
    if (now - this.panted < 4) return;
    this.panted = now;
    this.number(this.at(this.ring.hero(), 1.05), 'Sin aliento', '#ff9aa8', false);
  }
  /** The arms go up at once: like getting out of the way, it does not wait for the blow to end. */
  cover() {
    const { ring, fight } = this;
    const { body } = ring;
    if (this.daze > 0 || body.aloft || body.roll > 0 || body.spent || this.ending) return;
    if (this.swing > 0 || this.charge !== null) {
      fight.recall();
      this.nth++;
      ring.hero().free();
    }
    this.swing = this.sip = 0;
    this.face = this.want = this.charge = this.bow = null;
    this.keys = [];
    this.pressed = -9;
    ring.draw();
    if (this.on) sound.fx('guardia', { k: 0.3, rate: 1.5 });
  }
  /** Gets out of the way as the weapon in hand does it. */
  evade(face: number) {
    // Nothing goes before it: only a blow taken makes it wait.
    if (!this.slip(face)) this.want = { t: 0.3 + this.daze, go: () => this.slip(face) };
  }
  private slip(face: number): boolean {
    const { ring, fight } = this;
    const { body, stage: s } = ring;
    const kind = fight.dodge;
    const hero = ring.hero();
    if (this.daze > 0) return false;
    // Where the stick points now, also in the middle of a blow, when the feet do not follow it.
    const asked = this.wish.l > 0.15;
    if (asked) face = this.wish.way;
    // Whatever the arm was doing, it stops here, and a blow that had not landed never does.
    const go = (ok: boolean) => {
      if (!ok) return false;
      fight.recall();
      this.swing = this.stop = this.sip = 0;
      this.face = this.want = this.charge = this.bow = null;
      this.keys = [];
      this.flown = 9;
      this.nth++;
      this.pressed = -9;
      ring.draw();
      return true;
    };
    if (kind === 'rueda') {
      // With the stick still, a hop back without looking away.
      if (this.on && !asked) return go(body.dive(face + Math.PI, 'atras'));
      return go(body.dive(face));
    }
    const here = hero.root.position.clone();
    if (kind === 'sombra' || kind === 'clon') {
      // With nowhere to go, the mage steps back from the foe.
      const to = fight.lock ? this.way(fight.lock) : face;
      if (!go(body.dive(kind === 'clon' && !asked ? to + Math.PI : face, kind))) return false;
      fight.evade();
      sound.fx(kind === 'sombra' ? 'sombra' : 'parpadeo');
      if (kind === 'sombra') {
        hero.play('shade');
        vanish(s, hero, ring.later, 0.27);
        return true;
      }
      hero.play('blink');
      if (fight.trait === 'clones') this.smoke(this.at(hero));
      else {
        echo(s, hero, TWIN, 0.3);
        s.puff(this.at(hero), '#8f7dff', 0.55, 0.4);
      }
      if (fight.decoy && !this.twin) this.split(hero, here);
      return true;
    }
    if (fight.dodgeCd > 0 || !go(body.brace(kind === 'parada' ? 9 : 20))) return false;
    fight.evade();
    if (kind === 'parada') {
      hero.play('parry');
      sound.fx('guardia');
      s.loop(this.front(hero, 0.6), this.front(hero, 4), '#cfe4ff', 0.75, 0.24, true);
      return true;
    }
    hero.play('nova');
    sound.fx('nova');
    s.gather(this.at(hero), NOVA_HUE, 24, 1.3);
    ring.later(110, () => {
      const at = this.at(hero);
      s.flash(at, NOVA_HUE, 4);
      s.shockwave(here, NOVA_HUE, NOVA * 0.42);
      s.shockwave(here, '#ffffff', NOVA * 0.3);
      s.impact(at, NOVA_HUE, 2.6);
      s.pillar(here, NOVA_HUE, 1);
      s.dust(here, '#fff3c4', 1.1, 7);
      s.punch(at, NOVA_HUE, { smear: 0.4, lines: 0.6 });
      s.shake = Math.max(s.shake, 0.4);
      ring.buzz(30);
    });
    return true;
  }
  /** The double of the mage, while it lasts. */
  private twin: Actor | null = null;
  private split(hero: Actor, at: Vector3) {
    const real = this.fight.trait === 'clones';
    const t = (this.twin = real ? hero.double() : double(hero, TWIN));
    t.root.position.copy(at);
    this.ring.stage.scene.add(t.root);
    t.snap();
    t.play('swap');
    if (!real) this.ring.stage.loop(this.at(t), this.ring.stage.camera.position, TWIN, 1.3, 0.35);
  }
  merge() {
    this.twin?.dispose();
    this.twin = null;
  }
  /** White smoke with nobody inside any more. */
  private smoke(at: Vector3, k = 1) {
    const s = this.ring.stage;
    for (let i = 0; i < 4; i++) {
      const way = new Vector3(Math.random() - 0.5, Math.random() * 0.7, Math.random() - 0.5);
      s.puff(at.clone().addScaledVector(way, 0.7 * k), '#eef2f7', 0.5 * k, 0.55, 0, way);
    }
  }
  /* ---------- as a spirit ---------- */
  /** Its blows are seen in the air: each of them cuts it in its own way. */
  private sweep(f: Form, step: number, great: boolean, at: number, gap: number, hits: number) {
    const { ring } = this;
    const turn = this.nth;
    for (let i = 0; i < hits; i++)
      ring.later((at - 0.05 + i * gap) * 1000, () => {
        if (this.nth !== turn) return;
        const hero = ring.hero();
        const high = MOVES[step].limb === 'k' ? 0.5 : 0.62;
        trace(ring.stage, f, this.at(hero, high), hero.root.rotation.y, step + i + this.round, great); // prettier-ignore
      });
  }
  private brand(f: Form, a: Actor, great: boolean) {
    const hero = this.ring.hero();
    const at = hero.contact?.clone() ?? this.at(a);
    brand(this.ring.stage, f, at, a.root.position, great, Math.min(1.5, a.tall / 1.9));
  }
  /** What a power of its own does besides hurting. */
  private wonder(f: Form, k: Skill, great: boolean, to?: Rival) {
    const { ring } = this;
    const s = ring.stage;
    const hero = ring.hero();
    const foe = to && ring.view(to);
    const foot = hero.root.position.clone();
    const o = {
      ...{ me: this.at(hero), foot },
      ...{ foe: foe ? this.at(foe) : this.at(hero), base: foe?.root.position.clone() ?? foot },
      later: (ms: number, fn: () => void) => ring.later(ms, fn),
    };
    if (k.behind && to) {
      crows(s, o.me, o.foe, f.color, 18, 0.7);
      s.puff(o.me, '#1a1230', 1.4, 0.7, 1);
      const way = this.way(to);
      const d = to.r + 1.5;
      ring.leap({ x: to.x + Math.sin(way) * d, z: to.z + Math.cos(way) * d });
      this.face = way + Math.PI;
      hero.root.rotation.y = way + Math.PI;
    } else if (k.double) {
      // Its reflection stays, and it steps back.
      this.split(hero, foot);
      fangs(s, foot, f.color, 5, 0.6, 1.1, true);
      const way = hero.root.rotation.y;
      const { x, z } = foot;
      ring.leap({ x: x - Math.sin(way) * 2.6, z: z - Math.cos(way) * 2.6 });
    } else if (!k.mult) return mantle(s, f, o);
    if (great) wonder(s, f, o);
    else if (k.mult) lash(s, f, o, hero.root.rotation.y, k.hits);
  }
  /** Those like oneself that fight on their own. */
  private readonly mates = new Map<Twin, Actor>();
  private arrive(c: Twin) {
    const { ring, fight } = this;
    // Something was about to be made of it, but it is gone already.
    if (!fight.twins.includes(c) || this.mates.has(c)) return;
    const a = fight.kit.quirk === 'umbra' ? double(ring.hero(), ring.hue()) : ring.hero().double();
    a.root.position.set(c.x, ring.stage.floor(c.x, c.z), c.z);
    a.root.rotation.y = c.face;
    ring.stage.scene.add(a.root);
    a.snap();
    this.mates.set(c, a);
    if (fight.kit.quirk === 'umbra') ring.stage.puff(this.at(a), '#1a1230', 0.8, 0.5, 1);
    else this.smoke(this.at(a), 1.1);
    this.hear('parpadeo', c, { k: 0.6, rate: 0.9 + Math.random() * 0.3 });
  }
  /** All of them at once, without a word. */
  scatter() {
    this.mates.forEach((a) => a.dispose());
    this.mates.clear();
    this.fight.twins = [];
  }
  private herd(dt: number) {
    for (const [c, a] of this.mates) {
      a.root.position.set(c.x, this.ring.stage.floor(c.x, c.z), c.z);
      const turn = apart(c.face, a.root.rotation.y);
      a.root.rotation.y +=
        Math.sign(Math.sin(c.face - a.root.rotation.y)) * Math.min(turn, dt * 12);
      a.tread(c.moved / Math.max(dt, 1e-3), dt);
      a.update(dt);
    }
  }
  /** Sparks of what it can hardly hold. */
  private spill(dt: number) {
    const { fight, ring } = this;
    const { power, trait } = fight;
    const hot = trait === 'limite' ? power > 25 : trait === 'sudor' && power >= 40;
    if (!hot || (this.leak -= dt * (0.4 + power / 60)) > 0) return;
    this.leak = 0.12;
    const s = ring.stage;
    const at = this.at(ring.hero(), 0.25 + Math.random() * 0.6);
    const k = () => (Math.random() - 0.5) * 1.1;
    if (trait === 'sudor') return s.strew(at, ring.hue(), 2, 0.6, 0.9, 0.6);
    const over = power > standOf(fight.level);
    lightning(s, at.clone().add(new Vector3(k(), k(), k())), at, over ? '#ff4f6d' : ring.hue(), 0.3, 0.12); // prettier-ignore
  }
  private leak = 0;
  /** How the gift is going, for the screen. */
  private gauge(): Gauge | null {
    const { fight } = this;
    const q = fight.trait && quirkOf(fight.kit);
    if (!q) return null;
    const { power } = fight;
    const it = { name: q.trait.name, color: q.color };
    const pct = Math.round(power) + '%';
    if (fight.trait === 'limite') {
      const cap = standOf(fight.level) / 100;
      const over = power / 100 > cap;
      const say = power >= 100 ? '¡Suéltalo!' : over ? pct + ' te rompes' : pct;
      return { ...it, k: power / 100, cap, over, hot: power >= 100, say };
    }
    if (fight.trait === 'sudor')
      return {
        ...it,
        k: power / 100,
        cap: 0.4,
        hot: power >= 40,
        say: power >= 40 ? 'Explota' : pct,
      };
    if (fight.trait === 'ojo')
      return fight.eye > 0
        ? { ...it, k: fight.eye / 4.5, hot: true, say: 'Lo ves todo' }
        : { ...it, k: power / 100, say: power >= 100 ? 'Esquiva y ábrelo' : pct };
    if (fight.trait === 'ilusion')
      return { ...it, k: 1 - fight.mirage / MIRAGE, hot: !fight.mirage, say: fight.mirage ? '' : 'Lista' }; // prettier-ignore
    if (fight.trait === 'coraza')
      return { ...it, k: fight.shield ? 1 : fight.unhurt / PLATE, hot: !!fight.shield, say: '' };
    if (fight.trait === 'clones')
      return { ...it, say: fight.twins.length ? '×' + (fight.twins.length + 1) : 'Esquiva justo a tiempo' }; // prettier-ignore
    const n = fight.rivals.reduce((sum, r) => sum + (r.hp > 0 ? r.ruin : 0), 0);
    return { ...it, say: n ? '×' + Math.round(n) : '' };
  }
  cast(slot: 0 | 1 | 2 | 'ult') {
    const { ring, fight } = this;
    const { stage: s, body } = ring;
    if (body.flying || this.daze > 0 || this.ending) return;
    const got = fight.cast(slot);
    if (got === 'lejos') return ring.say('No hay nadie a tu alcance', '#8fc9ff');
    if (!got) return;
    ring.draw();
    this.want = this.charge = this.bow = null;
    this.sip = 0;
    this.nth++;
    const { skill: k, to } = got;
    if (to) this.face = this.way(to);
    const n = k.signs ?? 0;
    if (!n) return this.unleash(got);
    // First the hands talk.
    const hero = ring.hero();
    const wait = n * SIGN;
    hero.act(signing(n, SIGN));
    this.swing = wait + 0.4;
    this.since = 0;
    this.cut = this.due = this.swing;
    const turn = this.nth;
    ring.say(k.name, k.color);
    for (let i = 0; i < n; i++)
      ring.later(i * SIGN * 1000, () => {
        if (this.nth !== turn) return;
        seal(s, () => this.front(hero, 0.42, 0.68), k.color, i, n);
        sound.fx('listo', { k: 0.5, rate: 0.8 + i * 0.1 });
      });
    ring.later(wait * 1000, () => this.nth === turn && this.unleash(got));
  }
  /** The technique itself, once nothing keeps it in. */
  private unleash(got: { skill: Skill; to?: Rival; ultimate: boolean }) {
    const { ring } = this;
    const { stage: s, body } = ring;
    const { skill: k, to } = got;
    const kind = spellOf(k);
    const hero = ring.hero();
    const near = k.anim === 'slash' && kind !== 'wave' && kind !== 'ward';
    const form = ring.form();
    // A spirit has a gesture for each of its powers.
    const pose = form
      ? got.ultimate
        ? 'slam'
        : k.name === form.skills[0].name
          ? 'cast'
          : 'nova'
      : k.mult
        ? POSE[kind](k.anim, k.hits)
        : 'guard';
    hero.play(hero.has(pose) ? pose : near ? 'attack' : 'roar');
    if (form) this.wonder(form, k, got.ultimate, to);
    this.swing = 0.45 + k.hits * 0.05;
    this.since = 0;
    this.cut = this.due = this.swing;
    s.flash(this.at(hero), k.color, got.ultimate ? 3 : 1.6);
    // The voice of the spell, and the last word of each of its blows.
    const voice = spellSound(kind);
    if (got.ultimate) sound.fx('definitiva');
    sound.fx(voice, { late: got.ultimate ? 0.4 : 0.12, k: 1.1 });
    if (k.hits > 2) sound.fx(voice, { late: 0.32 + k.hits * 0.06, k: 0.7, rate: 0.9 });
    if (got.ultimate) {
      this.slow = 0.35;
      ring.say(k.name, k.color);
      s.shockwave(hero.root.position, k.color, 2);
    }
    if (to) this.face = this.way(to);
    if (to && near && !k.behind) {
      body.lunge(this.face!, Math.min(11, Math.max(0.1, this.far(to) - to.r - 1.1)), 0.14, 0.18);
    }
    // Theirs are already on their way.
    if (form) return;
    const foe = to && ring.view(to);
    const flat = hero.root.position.clone();
    const base =
      foe?.root.position.clone() ??
      flat
        .clone()
        .add(new Vector3(Math.sin(hero.root.rotation.y), 0, Math.cos(hero.root.rotation.y)));
    const land = castSpell(s, {
      skill: k,
      kind,
      big: got.ultimate,
      me: this.at(hero),
      foe: foe ? this.at(foe) : base.clone().add(new Vector3(0, 1.1, 0)),
      base,
      size: foe ? foe.tall / 1.9 : 1,
      team: [flat],
      hand: () => this.palm(hero),
    });
    if (k.mult && (k.heal || k.shield)) s.pillar(flat, k.color, 0.7);
    if (got.ultimate && to && ring.reign())
      for (let i = 0; i < 6; i++) ring.later(300 + i * 130, () => this.pulse([to]));
    for (let i = 0; i < Math.max(1, k.hits); i++) ring.later(320 + i * 90, () => land(i));
    if (near && kind !== 'quake')
      for (let t = 500; t < k.hits * 90; t += 380) ring.later(t, () => hero.play('attack'));
  }

  /** The power won from one of the Seven. */
  boon(i: number) {
    const { fight, ring } = this;
    if (ring.body.spent || this.daze > 0 || ring.form()) return;
    const got = fight.boon(i);
    if (!got) return;
    if (got === 'lejos') return ring.say('Demasiado lejos', '#9fb0d8');
    const { boon, color, trait } = LEGENDS[i];
    const s = ring.stage;
    const hero = ring.hero();
    const { to } = got;
    ring.draw();
    this.sip = 0;
    this.nth++;
    this.slow = 0.45;
    s.shake = Math.max(s.shake, 0.7);
    ring.say(boon.name, color, trait === 'todo' ? 'Cinco segundos' : undefined);
    ring.buzz([20, 20, 50]);
    sound.fx('definitiva');
    if (trait === 'lluvia') for (const late of [0.2, 0.5, 0.9]) sound.fx('rayo', { late });
    const me = this.at(hero);
    const flat = hero.root.position.clone();
    swirl(s, me, color, 1.6, { n: 3, life: 0.6 });
    s.pillar(flat, color, 1.4);
    const strike = (r: Rival, ms: number, fn: (at: Vector3, a: Actor) => void) =>
      ring.later(ms, () => {
        const a = ring.view(r);
        if (a) fn(this.at(a), a);
      });
    if (trait === 'acecho') {
      // Somewhere else, before anybody sees it.
      const r = to[0];
      const way = this.way(r);
      const d = r.r + 1.3;
      s.puff(me, '#1a1230', 1.3, 0.7, 1);
      ring.leap({ x: r.x + Math.sin(way) * d, z: r.z + Math.cos(way) * d });
      this.face = way + Math.PI;
      hero.root.rotation.y = way + Math.PI;
      this.swing = 0.55;
      this.since = 0;
      this.cut = this.due = 0.22;
      hero.play(hero.has('thrust') ? 'thrust' : 'attack');
      strike(r, 220, (at) => {
        s.gash(at, color, 9, -0.6);
        s.gash(at, '#ffffff', 6, 0.7, 0.3);
        s.burst(at, color, 34, 2.2);
      });
      return;
    }
    hero.play('nova');
    if (trait === 'marea' || trait === 'renace' || trait === 'todo') {
      const k = trait === 'todo' ? 4.4 : 3;
      for (let n = 0; n < 3; n++)
        ring.later(n * 110, () =>
          s.shockwave(flat, n % 2 ? '#ffffff' : color, k * (0.6 + n * 0.3)),
        );
      splash(s, flat, color, 5, 1.4);
    }
    if (trait === 'lluvia')
      for (const r of to)
        for (let n = 0; n < 6; n++)
          strike(r, 180 + n * 160, (at) => {
            const up = at
              .clone()
              .add(new Vector3(Math.random() * 3 - 1.5, 7, Math.random() * 2 - 1));
            lightning(s, up, at, color, 0.5, 0.22);
            s.impact(at, color, 1.3, 0.24);
          });
    if (trait === 'marea') for (const r of to) strike(r, 150, (at) => s.impact(at, color, 2, 0.4));
  }

  /* ---------- time ---------- */
  update(dt: number, face: number) {
    const { fight, ring } = this;
    const { body } = ring;
    this.slow = Math.max(0, this.slow - dt);
    this.swing = Math.max(0, this.swing - dt);
    this.since += dt;
    this.daze = Math.max(0, this.daze - dt);
    this.sip = Math.max(0, this.sip - dt);
    this.shed(dt);
    if (this.holding) this.pressed += dt;
    if (this.charge !== null) this.strain(dt, this.charge);
    else if (this.bow === null && this.holding && this.pressed > HOLD) this.hoard();
    // Until the blade comes down it follows whoever is fixed.
    if (this.swing && fight.lock && this.since < this.cut - 0.06) this.face = this.way(fight.lock);
    if (this.ending && !fight.finale) {
      // It is over, or it has been left halfway by getting out of there.
      this.ending = false;
      if (body.roll <= 0) this.swing = Math.min(this.swing, 0.4);
      this.since = this.due = 0;
      this.after = Math.max(this.after, 0.7);
    }
    this.after = Math.max(0, this.after - dt);
    if (!!fight.ripe() !== this.ripe()) this.ripe.set(!this.ripe());
    const off = !this.ending && this.wish.l > 0.3 && !this.want && !this.keys.length;
    // The blow has been given: whoever wants to walk away does not wait for the arm to come back.
    if (this.swing && off && this.since > this.due + 0.05) {
      this.swing = 0;
      if (!body.aloft && body.roll <= 0) ring.hero().free();
    }
    if (!this.swing) this.face = null;
    // The arms go between oneself and whoever is about to strike.
    if (this.covering) {
      const to = fight.lock ?? this.menace();
      if (to) this.face = this.way(to);
    }
    this.aiming(dt);
    if (this.want && ((this.want.t -= dt) <= 0 || this.want.go())) this.want = null;
    this.type(dt);
    const events = fight.tick(dt, {
      ...body.at,
      face: this.face ?? face,
      high: body.high,
      rolled: body.rolled,
      guard: this.covering,
      breath: body.stamina,
    });
    ring.hero().brace =
      this.bow !== null
        ? // It comes up first, and then the string goes back.
          sighting(Math.max(0, Math.min(1, this.bow * 1.25 - 0.08)))
        : (this.covering && COVERS[fight.hold]) || null;
    if (this.twin) {
      if (!fight.decoy) this.merge();
      this.twin?.update(dt);
    }
    this.march(dt);
    this.herd(dt);
    this.spill(dt);
    for (const e of events) this.show(e);
    this.calm = fight.active || this.swing ? 0 : this.calm + dt;
    if (this.locked() !== !!fight.lock) this.locked.set(!!fight.lock);
    this.warn(dt);
    this.pathed += dt;
    if ((this.quiet += dt) > 2.6) this.row = 0;
    this.clock += dt;
    this.hushed -= dt;
    if (this.clock > 0.08) {
      this.clock = 0;
      this.report();
    }
  }
  /** Whom to cover from: the first one that is going to strike, or the closest. */
  private menace(): Rival | undefined {
    const worth = (r: Rival) => this.far(r) - (r.state === 'carga' ? 4 - r.t * 2 : 0);
    return this.fight.rivals
      .filter((r) => r.awake && r.hp > 0 && this.far(r) < 9)
      .sort((a, b) => worth(a) - worth(b))[0];
  }
  /** Where the hunter should look now, if the fight has a say in it. */
  gaze(watch: boolean): number | null {
    if ((this.swing || this.keen || this.covering) && this.face !== null) return this.face;
    return watch && this.fight.lock ? this.way(this.fight.lock) : null;
  }
  /** Whether it walks around the one fixed without looking away. */
  get watching() {
    if (this.bow !== null || (this.covering && this.face !== null)) return true;
    const { lock } = this.fight;
    return !!lock && this.far(lock) < 18;
  }
  /** Part of its speed that is left with someone in front. */
  get pace(): number {
    if (this.sip > 0) return 0.36;
    if (this.covering) return 0.45;
    if (this.bow !== null) return 0.42;
    if (!this.on) return 1;
    if (!this.watching) return this.fight.active ? 0.84 : 1;
    const off = apart(this.wish.way, this.way(this.fight.lock!));
    return off < 0.8 ? 0.7 : off < 2 ? 0.62 : 0.5;
  }
  /** Called with the camera in place: bars over the heads and the mark on the locked one. */
  draw() {
    const { fight, ring } = this;
    this.point();
    const seen = new Set<Rival>();
    for (const r of fight.rivals) {
      const a = ring.view(r);
      if (!a?.root.visible || r.hp <= 0 || (!r.awake && r !== fight.lock)) continue;
      if (this.far(r) > 30 || this.behind(r)) continue;
      seen.add(r);
      let el = this.bars.get(r);
      if (!el) {
        el = document.createElement('div');
        el.className = 'life';
        el.append(document.createElement('i'));
        ring.layer.append(el);
        this.bars.set(r, el);
      }
      const p = ring.stage.project(this.at(a, 1.12));
      el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -100%)`;
      (el.firstChild as HTMLElement).style.transform = `scaleX(${r.hp / r.foe.hp})`;
      el.classList.toggle('now', r.state === 'carga');
    }
    for (const [r, el] of this.bars)
      if (!seen.has(r)) {
        el.remove();
        this.bars.delete(r);
      }
    const t = fight.lock;
    const a = t && seen.has(t) && ring.view(t);
    this.aim.style.display = a && this.bow === null ? 'block' : 'none';
    if (!a) return;
    const p = ring.stage.project(this.at(a, 0.55));
    this.aim.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
  }
  private warn(dt: number) {
    const { fight, ring } = this;
    let near = false;
    let firm = true;
    for (const r of fight.rivals) {
      if (r.state === 'carga' && r.awake) {
        // A light blow is read in the body of whoever gives it.
        if (!this.signs.has(r) && (r.blow !== 'artes' || heavy(r)))
          this.signs.set(r, this.pool.pop() ?? new Telegraph(ring.stage));
        const now = r.t < 0.32 && this.far(r) < 9;
        near ||= now;
        if (now && (r.crush || r.blow === 'onda')) firm = false;
      }
    }
    for (const [r, t] of this.signs) {
      const shown = t.update(r, dt);
      if (shown || (r.state === 'carga' && r.awake)) continue;
      this.signs.delete(r);
      this.pool.push(t);
    }
    if (near !== this.danger()) this.danger.set(near);
    if ((near && firm) !== this.stoppable()) this.stoppable.set(near && firm);
  }
  private report() {
    const { fight } = this;
    if (!this.on) {
      if (this.hud()) this.hud.set(null);
      return;
    }
    const awake = fight.rivals.filter((r) => r.awake);
    const near = awake.sort((a, b) => this.far(a) - this.far(b))[0];
    // Before one of the Seven nobody else counts.
    const great = awake.find((r) => r.trait);
    const r = fight.lock ?? great ?? (this.last?.awake ? this.last : near);
    const m = r?.foe.monster;
    this.hud.set({
      foe: r
        ? {
            name: r.foe.name,
            level: r.foe.level,
            hp: r.hp / r.foe.hp,
            lord: r.foe.boss,
            weak: m && ELEMENTS[AFFINITY[m].weak],
            status: [
              { ...ELEMENTS.fuego, n: r.burn > 0 ? 1 : 0 },
              { ...ELEMENTS.hielo, n: r.frozen > 0 ? 1 : 0 },
              { ...ELEMENTS.veneno, n: r.poison },
              { ...LAWS.coraza, n: fight.exposed(r) ? 0 : 1 },
            ].filter((s) => s.n),
            poise: r.poise,
            open: r.open,
          }
        : null,
      mana: Math.floor(fight.mana),
      ult: Math.floor(fight.ult),
      cd: fight.skillCd,
      trait: this.gauge(),
      shield: Math.round(fight.shield),
      potionCd: fight.potionCd,
      boonCd: fight.boonCd,
      dodgeCd: fight.dodgeCd,
      hits: this.row,
      chain: this.path && this.pathed < 1.3 ? this.spell() : null,
    });
  }
  private spell(): Hud['chain'] {
    const { path, named } = this;
    const done = named?.path === path ? named : undefined;
    return { path, next: near(path), done, nth: done ? named!.nth : 0 };
  }
  ready(s: Skill, i: number, h: Hud) {
    return this.fight.level >= s.level && h.cd[i] <= 0 && h.mana >= s.mana;
  }

  /* ---------- what happens, seen ---------- */
  private show(e: Event) {
    const { ring, fight } = this;
    const s = ring.stage;
    const hero = ring.hero();
    switch (e.t) {
      case 'surprise':
        ring.say('Golpe por sorpresa', '#ffd257');
        break;
      case 'damage': {
        const a = ring.view(e.to);
        if (!a) break;
        const at = this.at(a);
        this.last = e.to;
        if (e.held) {
          // The arms take it: a dry sound, and the two of them stay where they are.
          this.hear('bloqueo', e.to, { k: 0.8, rate: 1.1 });
          a.jar(1.4, this.way(e.to));
          a.tremble(0.9);
          this.stop = Math.max(this.stop, 0.055);
          hero.jar(0.7);
          this.smack(hero.contact?.clone() ?? this.front(a, 0.45), 0.8);
          ring.buzz(10);
          this.number(at, String(e.amount), '#8fa3c0', false);
          break;
        }
        if (!e.proc) a.hit();
        this.grand = e.last ? e.to : null;
        if (!e.proc && !e.pet) [this.row, this.quiet] = [this.row + 1, 0];
        if (!e.proc)
          this.hear(
            landing(ring.form()?.reach! >= 0.7 ? 'guerrero' : fight.hold, !!e.last, e.crit),
            e.to,
            {
              k: e.pet ? 0.4 : e.color ? 0.7 : 1,
            },
          );
        const heavy = e.crit || !!e.last;
        const hands = !e.proc && !e.pet && fight.hold === 'punos' && fight.melee;
        const leg = hands && this.blowOf?.limb === 'k';
        if (!e.proc) a.jar((heavy ? 1.7 : 1) * (hands ? 1.45 : 1), this.way(e.to));
        if (hands && !e.color) {
          this.smack(hero.contact?.clone() ?? this.front(a, 0.25, 0.7), e.last ? 1.9 : leg ? 1.25 : 1); // prettier-ignore
          // Under the slap of the skin, the weight.
          if (leg || heavy) this.hear('impacto', e.to, { k: 0.5, rate: 0.6 });
        }
        // Unless it is busy with a blow of its own, it feels this one.
        const free = e.to.state === 'acecha' || e.to.state === 'repone';
        const people = !!e.to.school;
        if (free && !e.proc && !e.pet && (people || !e.to.foe.boss || e.crit || e.last))
          if (people && e.last) a.play('knock');
          else {
            const from = side(this.way(e.to) + Math.PI - e.to.face);
            const how = hands && !from && this.blowOf ? wince(this.blowOf.id, hero.striker) : from;
            a.play('hurt', people ? how : undefined);
          }
        const own = !e.pet && !e.proc;
        if (own && !e.color && fight.melee) {
          hero.jar(e.last ? 0.45 : 0.2);
          // Both stay stuck for an instant, and the view goes with the blade.
          const quick = fight.hold === 'asesino' || fight.hold === 'punos';
          const long = hands ? (heavy ? 0.11 : leg ? 0.07 : 0.055) : (heavy ? 0.095 : 0.055) * (quick ? 0.62 : 1); // prettier-ignore
          this.stop = Math.max(this.stop, long);
          a.tremble(heavy ? 1.6 : 1);
          const side = (e.step ?? 0) % 2 ? -1 : 1;
          const kick = (heavy ? 1.7 : 1) * (hands ? 0.85 : quick ? 0.6 : 1);
          s.nudge(e.last ? 0 : side * 0.22 * kick, e.last ? -0.4 : -0.05 * kick, 3.2 * kick);
          ring.buzz(heavy ? 28 : 12);
        }
        // A plain blow speaks for itself: the body that takes it, the stop and the number.
        const plain = own && !e.color;
        const form = ring.form();
        if (plain && form) this.brand(form, a, !!e.last);
        if (!plain)
          s.burst(
            at,
            e.color ?? (e.crit ? '#ffd257' : ring.petHue()),
            e.crit ? 16 : 7,
            e.crit ? 1.5 : 1,
          );
        if (plain && !fight.melee) {
          s.burst(at, ring.hue(), 5, 0.8);
        }
        if (e.crit && own) {
          s.shake = Math.max(s.shake, plain ? 0.25 : 0.4);
          if (!plain) s.punch(at, '#ffd257', { smear: 0.5, lines: 0.45 });
        }
        this.number(
          at,
          String(e.amount) + (e.match === 1 && !e.proc ? '!' : ''),
          e.pet ? ring.petHue() : e.proc ? (e.color ?? ring.hue()) : e.crit ? '#ffd257' : '#ffffff',
          e.crit && !e.pet,
        );
        break;
      }
      case 'element': {
        const a = ring.view(e.to);
        if (!a) break;
        ember(s, e.element, this.at(a), a.root.position, Math.min(1.8, a.tall / 1.9));
        this.hear(POWER[e.element], e.to, { k: 0.5, rate: 1.15 });
        break;
      }
      case 'windup': {
        const a = ring.view(e.by);
        if (e.by.school && a) {
          this.threat(e.by, a);
          break;
        }
        a?.wind(e.by.blow, e.by.t);
        this.hear('aviso', e.by, { k: e.by.foe.boss ? 1.2 : 0.8, rate: e.by.foe.boss ? 0.75 : 1 });
        if (e.by.blow !== 'zarpazo') this.hear('grunyido', e.by, { rate: 2 / (a?.tall ?? 2) });
        if (e.by.blow === 'onda') ring.say('¡Salta!', '#ffd21f');
        if (a) s.flash(this.at(a, 0.85), '#ff7a1f', 1.2);
        break;
      }
      case 'spit': {
        const a = ring.view(e.by);
        this.hear('escupe', e.by);
        const { x, z } = e.by.spot;
        if (a)
          s.bolt(
            this.at(a, 0.75),
            new Vector3(x, s.floor(x, z) + 0.2, z),
            this.spit(e.by),
            2.6,
            0.24,
          );
        break;
      }
      case 'strike': {
        const a = ring.view(e.by);
        if (!a) break;
        const { blow } = e.by;
        if (blow === 'artes') {
          this.swish(e.by, a);
          break;
        }
        if (!e.by.school) a.strike(blow);
        this.hear(
          blow === 'pisoton' || blow === 'onda' ? 'seismo' : aimed(blow) ? 'veneno' : 'zarpazo',
          e.by,
          { k: blow === 'brutal' ? 1.3 : 1, rate: blow === 'brutal' ? 0.75 : 1 },
        );
        if (e.by.blow === 'pisoton') {
          s.shockwave(a.root.position, '#ff4f6d', 1.5);
          debris(s, this.at(a, 0.15), '#a89a80', 18, 1.1, 0.1);
          s.shake = Math.max(s.shake, 0.8);
        } else if (e.by.blow === 'onda') {
          this.wave(e.by);
          debris(s, this.at(a, 0.1), '#ffd21f', 18, 1.2, 0.1);
          s.shake = Math.max(s.shake, 1);
        } else if (aimed(e.by.blow)) {
          const { x, z } = e.by.spot;
          const at = new Vector3(x, s.floor(x, z) + 0.3, z);
          s.burst(at, this.spit(e.by), 24, 1.4);
          s.shockwave(at, this.spit(e.by), 0.7);
        } else if (e.by.blow === 'brutal') {
          s.sweep(this.at(a, 0.5), a.root.rotation.y, '#ff4f6d', a.tall * 1.05, 1.4);
          s.shake = Math.max(s.shake, 0.4);
        } else if (e.by.blow === 'furia')
          s.sweep(
            this.at(a, 0.5),
            a.root.rotation.y,
            '#ff7a1f',
            a.tall * 0.95,
            Math.random() - 0.5,
          );
        else if (e.by.blow === 'zarpazo') claws(s, this.front(a, 1), '#ffb066', 1.1);
        break;
      }
      case 'cover':
        this.hear('bloqueo', e.by, { k: 0.35, rate: 1.4 });
        if (!this.taught)
          ring.say('Se cubre', '#cfe4ff', 'Patadas o un remate para romper su guardia');
        this.taught = true;
        break;
      case 'crack': {
        const a = ring.view(e.by);
        if (!a) break;
        a.free();
        a.play('knock');
        a.jar(2.6, this.way(e.by));
        this.hear('postura', e.by, { k: 0.8 });
        s.loop(this.at(a, 0.7), s.camera.position, '#cfe4ff', 1.1, 0.3);
        s.burst(this.front(a, 0.4), '#e8f2ff', 14, 1.2);
        this.number(this.at(a, 1.05), 'Guardia rota', '#cfe4ff', false);
        this.stop = Math.max(this.stop, 0.09);
        ring.buzz(30);
        break;
      }
      case 'repel': {
        // Fists on a closed guard: the arms go up, and there is nothing in between.
        const a = ring.view(e.by);
        hero.play('hurt', 0);
        this.daze = 0.24;
        this.swing = 0;
        this.keys = [];
        this.charge = this.want = null;
        this.pressed = -9;
        this.nth++;
        const way = this.way(e.by);
        ring.body.shove(-Math.sin(way) * 4, -Math.cos(way) * 4);
        hero.jar(1.4, way + Math.PI);
        sound.fx('parada', { k: 0.6, rate: 0.85 });
        this.stop = Math.max(this.stop, 0.08);
        if (a) this.number(this.at(a, 1.05), '¡Contra!', '#ffb27a', false);
        if (!this.schooled)
          ring.say('Te ha frenado', '#ffb27a', 'Contra una guardia, patadas. O cúbrete y contesta');
        this.schooled = true;
        ring.buzz(35);
        break;
      }
      case 'clash': {
        // Fist against fist: the two of them go back, and it all begins again.
        const a = ring.view(e.by);
        hero.free();
        a?.free();
        this.swing = 0;
        this.keys = [];
        this.nth++;
        const way = this.way(e.by);
        ring.body.shove(-Math.sin(way) * 5, -Math.cos(way) * 5);
        const at = this.front(hero, this.far(e.by) / 2, 0.7);
        hero.jar(1.8, way + Math.PI);
        a?.jar(1.8, way);
        this.smack(at, 2);
        s.impact(at, '#fff4dc', 0.9, 0.22);
        this.hear('mazazo', e.by, { k: 0.8, rate: 1.2 });
        this.stop = Math.max(this.stop, 0.13);
        s.shake = Math.max(s.shake, 0.35);
        this.number(at, '¡Choque!', '#ffe9c4', false);
        ring.buzz([25, 20, 25]);
        break;
      }
      case 'known': {
        const a = ring.view(e.by);
        if (a) this.number(this.at(a, 1.12), 'Te lee', '#ffb27a', false);
        if (this.hushed > 0) break;
        this.hushed = 25;
        ring.say('Ya se sabe ese combo', '#ffb27a', 'Cambia de golpes');
        break;
      }
      case 'answer': {
        const a = ring.view(e.to);
        if (a) this.number(this.at(a, 1.12), 'Contragolpe', '#8fe0ff', true);
        this.stop = Math.max(this.stop, 0.09);
        break;
      }
      case 'evade': {
        const a = ring.view(e.by);
        if (!a) break;
        a.free();
        a.play(e.roll ? 'roll' : 'backstep');
        s.dust(a.root.position.clone(), '#cbb796', 0.6, 5);
        this.hear('rueda', e.by, { k: 0.7 });
        break;
      }
      case 'broken': {
        const a = ring.view(e.to);
        if (!a) break;
        a.free();
        this.number(this.at(a, 1), '¡Cortado!', '#7fd4ff', false);
        break;
      }
      case 'open': {
        const a = ring.view(e.to);
        if (!a) break;
        a.free();
        a.play('hurt');
        a.jar(3, this.way(e.to));
        this.hear('postura', e.to);
        s.loop(this.at(a, 0.6), s.camera.position, '#ffe07a', 1.3, 0.35);
        s.burst(this.at(a), '#ffe07a', 16, 1.3);
        this.stop = Math.max(this.stop, 0.1);
        this.ring.buzz(40);
        const near = !!e.to.school && fight.hold === 'punos';
        ring.say('Postura rota', '#ffe07a', near ? 'Acércate y golpea: ¡remate!' : 'Tu próximo golpe será crítico'); // prettier-ignore
        break;
      }
      case 'flung': {
        const a = ring.view(e.to);
        if (!a) break;
        a.refell(!!this.blowOf && ['frontal', 'lateral'].includes(this.blowOf.id));
        a.free();
        a.play('hurt');
        a.jar(e.to.school ? 0.8 : 2.4, this.way(e.to));
        const flat = a.root.position.clone();
        s.dust(flat, '#cbb796', e.feat === 'lanza' ? 1 : 0.7, 7);
        this.hear('derribo', e.to, { k: 0.9 });
        this.stop = Math.max(this.stop, 0.1);
        if (e.feat === 'alza') this.slow = Math.max(this.slow, 0.12);
        s.shake = Math.max(s.shake, 0.3);
        break;
      }
      case 'thud': {
        const a = ring.view(e.to);
        if (!a) break;
        s.dust(a.root.position.clone(), '#cbb796', Math.min(1.4, a.tall * 0.5), 8);
        this.hear('caida', e.to, { k: 0.8 });
        break;
      }
      case 'finale': {
        const a = ring.view(e.to);
        this.swing = 9;
        this.ending = true;
        ring.body.pay(Math.min(Math.max(0, ring.body.stamina - 2), SPENT));
        this.star = e.to;
        this.keys = [];
        hero.free();
        ring.draw();
        this.slow = Math.max(this.slow, 0.2);
        sound.fx('carga', { k: 0.8, rate: 1.3 });
        ring.say(e.name, '#ffe07a');
        ring.buzz(40);
        if (a) s.press(this.at(a), 0.8);
        break;
      }
      case 'beat': {
        const a = ring.view(e.to);
        const move = MOVES[e.step];
        this.blowOf = move;
        this.face = this.way(e.to);
        this.nth++;
        hero.deal(e.step, e.at);
        if (a && !move.hits) hero.strikeAt(a, move.limb);
        const near = move.hits ? null : hero.roomFor(e.step, move.limb);
        const stop = near ? Math.max(0.4, Math.min(1.05, near - e.to.r)) : 0.95;
        const gone = this.far(e.to) - e.to.r - stop;
        if (gone > 0.03) ring.body.lunge(this.face, gone, Math.max(0, e.at - 0.18), 0.16);
        sound.fx(SWING['punos'], {
          late: Math.max(0, e.at - 0.1),
          k: e.last ? 1.2 : 0.9,
          rate: (move.limb === 'k' ? 0.8 : 1.05) * (e.last ? 0.85 : 1),
        });
        // The last one is seen coming.
        if (e.last) this.slow = Math.max(this.slow, 0.34);
        break;
      }
      case 'riposte': {
        const a = ring.view(e.to);
        if (!a) break;
        s.punch(this.at(a), '#ffe07a', { smear: 0.5, lines: 0.7 });
        this.hear('mazazo', e.to, { k: 1.2, rate: 0.85 });
        this.stop = Math.max(this.stop, 0.14);
        this.slow = Math.max(this.slow, 0.25);
        this.number(this.at(a, 1.1), 'Golpe crítico', '#ffe07a', true);
        break;
      }
      case 'hurt': {
        if (!e.absorbed && !e.held) this.row = 0;
        if (!e.absorbed) hero.hit();
        sound.fx(e.held || e.absorbed ? 'bloqueo' : e.heavy ? 'derribo' : 'dolor', {
          k: e.held && e.heavy ? 1.3 : 1,
        });
        const from = this.way(e.by) - hero.root.rotation.y;
        if (e.crushed) ring.body.pay(100);
        if (e.held) {
          ring.body.pay(e.cost);
          hero.play('block', e.heavy ? 1 : 0);
        } else if (!e.firm && ring.body.roll <= 0) {
          // It loses its balance, and whatever it was doing.
          const blow = e.by.blow === 'artes' ? MOVES[e.by.move] : null;
          const how = side(from);
          if (e.heavy || e.crushed) hero.play('knock');
          else hero.play('hurt', blow && !how ? wince(blow.id, ring.view(e.by)?.striker ?? null) : how); // prettier-ignore
          this.daze = e.crushed ? 0.95 : e.heavy ? 0.62 : 0.3;
          this.swing = this.sip = 0;
          this.want = this.charge = null;
          this.keys = [];
          this.pressed = -9;
          this.nth++;
          fight.falter();
        }
        hero.jar(e.heavy ? 2 : 1.2, this.way(e.by) + Math.PI);
        const fist = e.by.blow === 'artes';
        this.stop = Math.max(this.stop, e.heavy ? 0.12 : fist ? 0.065 : 0.05);
        const met = (fist && ring.view(e.by)?.contact?.clone()) || this.front(hero, 0.35, 0.68);
        if (fist) this.smack(met, e.heavy ? 1.9 : 1);
        if (e.held && !(fist && fight.hold === 'punos')) {
          // The shield takes it, and the arm that holds it gets tired.
          s.impact(this.front(hero, 0.7), '#cfe4ff', 1.3);
          s.loop(this.front(hero, 0.7), this.front(hero, 4), '#cfe4ff', 0.8, 0.26);
        }
        if (e.crushed) {
          sound.fx('postura', { k: 0.9 });
          s.loop(met, s.camera.position, '#ff9a7a', 1, 0.3);
          this.number(this.at(hero, 1.15), 'Guardia rota', '#ff9a7a', true);
          this.slow = Math.max(this.slow, 0.18);
        }
        const a = Math.atan2(ring.body.at.x - e.by.x, ring.body.at.z - e.by.z);
        const v = e.absorbed || e.held ? 3 : e.firm ? 1.5 : e.heavy ? 11 : 5;
        ring.body.shove(Math.sin(a) * v, Math.cos(a) * v);
        // What is stopped does not cut, and neither does a fist.
        if (fist && !e.held) this.hear(landing('punos', e.heavy, e.heavy), e.by, { k: 1.1 });
        if (!e.held && !fist) s.slash(this.at(hero), e.absorbed ? '#7fd4ff' : '#ff4f6d', 0.8);
        this.number(
          this.at(hero, 1),
          e.absorbed ? 'Bloqueado' : `-${e.amount}`,
          e.absorbed ? '#7fd4ff' : '#ff7a8d',
          false,
        );
        if (e.absorbed) break;
        s.shake = Math.max(s.shake, e.heavy ? 0.9 : 0.4);
        this.ring.buzz(e.heavy ? 70 : 40);
        // The arms took it: that is felt, but it does not redden the view.
        if (e.held && !e.crushed) break;
        this.pain.set(true);
        ring.later(90, () => this.pain.set(false));
        break;
      }
      case 'parry': {
        const at = this.front(hero, 0.8);
        hero.play('deflect');
        sound.fx('parada');
        this.stop = 0.12;
        this.slow = 0.5;
        ring.say('¡Parry!', '#cfe4ff', this.open);
        // Sharp and gone: what comes next is the opening, and it has to be seen.
        s.flash(at, '#cfe4ff', 2.6);
        s.impact(at, '#cfe4ff', 1.5, 0.22);
        s.burst(at, '#ffe7a0', 14, 1.5);
        s.punch(at, '#cfe4ff', { smear: 0.4, lines: 0.5 });
        s.shake = Math.max(s.shake, 0.6);
        this.ring.buzz([20, 20, 45]);
        break;
      }
      case 'dazed': {
        const a = ring.view(e.to);
        if (!a) break;
        a.free();
        a.play('hurt');
        s.loop(this.at(a, 1.05), this.at(a, 3), '#ffe07a', 0.55, 0.7);
        this.number(this.at(a, 1.05), 'Aturdido', '#ffe07a', false);
        break;
      }
      case 'pop': {
        const at = new Vector3(e.at.x, s.floor(e.at.x, e.at.z) + 1, e.at.z);
        s.puff(at, TWIN, 1.1, 0.6, 1);
        this.hear('estallido', e.at, { k: 0.7, rate: 1.3 });
        s.impact(at, TWIN, 2.2);
        s.shockwave(at, TWIN, 1.3);
        debris(s, at, '#d9d0ff', 12, 1.1, 0.06, true);
        this.merge();
        break;
      }
      case 'twin':
        // Not all in the same frame.
        ring.later(this.mates.size * 40, () => this.arrive(e.who));
        break;
      case 'jab': {
        this.mates.get(e.who)?.play('attack', Math.floor(Math.random() * 3));
        break;
      }
      case 'poof': {
        const a = this.mates.get(e.who);
        if (!a) break;
        if (fight.kit.quirk === 'umbra') s.puff(this.at(a), '#1a1230', 1, 0.6, 1);
        else this.smoke(this.at(a));
        this.hear('parpadeo', e.who, { k: 0.4, rate: 1.3 });
        a.dispose();
        this.mates.delete(e.who);
        break;
      }
      case 'eye': {
        if (!e.on) break;
        ring.say('Ojo abierto', ring.hue(), 'Todos van a cámara lenta');
        sound.fx('perfecta', { rate: 0.7 });
        const at = this.at(hero, 0.88);
        s.punch(at, ring.hue(), { dark: 0.45, lines: 0.4 });
        gaze(s, at, ring.hue(), 0.9, 0.7);
        s.loop(at, s.camera.position, ring.hue(), 2.4, 0.5);
        break;
      }
      case 'boom': {
        const at = new Vector3(e.at.x, s.floor(e.at.x, e.at.z) + 0.9, e.at.z);
        blast(s, at, ring.hue(), 0.75 + e.k * 0.6);
        s.shockwave(at, ring.hue(), 1 + e.k * 0.7);
        s.shake = Math.max(s.shake, 0.5 + e.k * 0.4);
        this.hear('estallido', e.at, { k: 0.6 + e.k * 0.5 });
        break;
      }
      case 'spread': {
        const [a, b] = [e.from, e.to];
        const at = (r: Rival, y: number) => new Vector3(r.x, s.floor(r.x, r.z) + y, r.z);
        flakes(s, at(a, 1), ring.hue(), 20, 1.2, 1.2);
        for (let i = 1; i < 4; i++)
          ring.later(i * 60, () => rot(s, at(a, 0).lerp(at(b, 0), i / 3), 1.6, 1.3));
        break;
      }
      case 'plate':
        s.loop(this.at(hero), s.camera.position, ring.hue(), 1.4, 0.4);
        s.strew(this.at(hero), ring.hue(), 14, 0.9, 1.1, 0.9);
        sound.fx('bloqueo', { k: 0.6, rate: 1.3 });
        break;
      case 'mirage': {
        const at = this.at(hero);
        const birds = fight.kit.quirk === 'luna';
        if (birds) crows(s, at, at.clone().add(new Vector3(0, 0.8, 0)), ring.hue(), 22, 1, 1);
        else {
          s.press(at, 4);
          s.loop(this.front(hero, 0.7), this.front(hero, 4), ring.hue(), 1.2, 0.4);
        }
        ring.say(birds ? 'Nunca estuviste ahí' : 'Quieto en el aire', ring.hue(), 'Contraataca');
        sound.fx(birds ? 'sombra' : 'perfecta');
        this.slow = 0.25;
        break;
      }
      case 'strain':
        this.number(this.at(hero, 1), `-${e.amount}`, '#ff7a8d', false);
        s.punch(this.at(hero), '#ff4f6d', { smear: 0.4, lines: 0.5 });
        ring.buzz([15, 15, 40]);
        this.pain.set(true);
        ring.later(90, () => this.pain.set(false));
        break;
      case 'dodge':
        this.slow = 0.2;
        ring.say('Esquiva perfecta', '#9fe0ff', this.open);
        sound.fx('perfecta');
        s.flash(this.at(hero), '#9fe0ff', 3);
        this.ring.buzz(15);
        break;
      case 'fuse':
        this.fuse(e.at.x, e.at.z);
        this.hear('mecha', e.at);
        break;
      case 'blast': {
        const at = new Vector3(e.at.x, s.floor(e.at.x, e.at.z) + 0.5, e.at.z);
        s.puff(at, '#ff8a3c', 1.8, 0.6, 1);
        this.hear('estallido', e.at);
        s.impact(at, '#ff8a3c', 2.6);
        s.shockwave(at, '#ff6a2e', BLAST * 0.55);
        debris(s, at, '#ffb347', 14, 1.3, 0.08, true);
        s.shake = Math.max(s.shake, 0.6);
        break;
      }
      case 'reborn': {
        const a = ring.view(e.by);
        a?.play('roar');
        ring.say('No ha muerto', '#ffab2e', 'Se levanta otra vez');
        this.hear('bramido', e.by);
        sound.fx('leyenda', { k: 0.8 });
        this.slow = 0.7;
        s.shake = 1.4;
        ring.buzz([60, 40, 90]);
        if (!a) break;
        s.pillar(a.root.position, '#ffab2e', 3);
        s.shockwave(a.root.position, '#ffab2e', 3);
        s.burst(this.at(a), '#ffd76b', 50, 2.4);
        break;
      }
      case 'heat': {
        const a = ring.view(e.by);
        if (a) s.shockwave(a.root.position, '#7be08a', 1.6);
        this.number(this.at(a ?? hero, 1.1), `×${e.by.heat.toFixed(2)}`, '#ff6a5a', true);
        break;
      }
      case 'vanish': {
        const a = ring.view(e.by);
        if (!a) break;
        const from = new Vector3(e.from.x, s.floor(e.from.x, e.from.z) + 1, e.from.z);
        for (const at of [from, this.at(a)]) {
          s.puff(at, '#1a1230', 1.5, 0.7, 1);
          s.burst(at, '#7d6bff', 16, 1.4);
        }
        ring.say('¡Detrás de ti!', '#a99bff');
        this.hear('sombra', e.by);
        ring.buzz(30);
        break;
      }
      case 'oath': {
        const a = ring.view(e.by);
        if (a) s.gash(this.at(a), '#ff5a4a', 3.4, Math.random() * 3, 0.3);
        s.loop(this.at(hero), this.at(a ?? hero, 1), '#ffd0b8', 1.4, 0.3);
        break;
      }
      case 'pulse':
        this.pulse(e.to);
        break;
      case 'heal':
        this.number(this.at(hero, 1), `+${e.amount}`, '#4fe08f', false);
        sound.fx('cura', { k: 0.7 });
        break;
      case 'echo':
        this.number(this.at(hero, 1.1), 'Eco', '#d59bff', false);
        break;
      case 'revive':
        ring.say('Te levantas', '#ffe27a');
        sound.fx('revive');
        this.slow = 0.5;
        s.pillar(hero.root.position, '#ffe27a', 1.4);
        s.shockwave(hero.root.position, '#ffe27a', 2);
        break;
      case 'phase': {
        const a = ring.view(e.by);
        if (e.by.school) a?.play('nova');
        else a?.play('roar');
        const angry = e.by.phase === 2;
        if (!e.by.school) this.hear('bramido', e.by, { rate: angry ? 0.9 : 1.05 });
        else this.hear('carga', e.by, { k: 1.2 });
        const c = e.by.school?.color ?? (angry ? '#ff2f4f' : '#ffb02e');
        ring.say(
          angry ? 'Se enfurece' : 'Ahora va en serio',
          c,
          angry ? 'Es más rápido y no descansa' : 'Tiene golpes nuevos',
        );
        this.slow = 0.5;
        s.shake = 1.2;
        this.ring.buzz([40, 30, 60]);
        if (!a) break;
        s.pillar(a.root.position, c, angry ? 2.6 : 1.9);
        s.flash(this.at(a), c, 5);
        for (let i = 0; i < 3; i++)
          ring.later(i * 160, () => s.shockwave(a.root.position, c, 2 + i * 0.9));
        break;
      }
      case 'foeDead': {
        const a = ring.view(e.who);
        if (!a) break;
        // It goes the way that the last blow sends it.
        const m = this.blowOf;
        const ahead = Math.cos(this.way(e.who) + Math.PI - a.root.rotation.y) > 0.3;
        const thrown = !!m && ahead && (this.grand === e.who || ['lanza', 'tumba', 'alza'].includes(m.feat ?? '')); // prettier-ignore
        a.die(thrown);
        if (e.who.school && !fight.rivals.some((r) => r.awake && r.hp > 0)) {
          // The last one: it is seen as it deserves.
          if (this.far(e.who) < 4) this.after = 1.1;
          this.star = e.who;
          this.slow = Math.max(this.slow, 0.8);
          this.stop = Math.max(this.stop, 0.16);
          s.shake = Math.max(s.shake, 0.5);
          this.hear('mazazo', e.who, { k: 1.3, rate: 0.7 });
          ring.say('K.O.', '#ffe07a');
        }
        if (e.who.school) this.hear('caida', e.who);
        else this.hear(e.who.foe.boss ? 'bramido' : 'muere', e.who, { rate: Math.min(1.3, 2 / a.tall) }); // prettier-ignore
        if (e.who.school) s.dust(a.root.position.clone(), '#cbb796', 0.9, 7);
        else {
          s.burst(this.at(a), '#ffe7a0', 34, 1.8);
          s.shockwave(a.root.position, '#ffd257', 1.4);
        }
        this.stop = Math.max(this.stop, 0.08);
        this.slow = Math.max(this.slow, 0.32);
        break;
      }
      case 'cleared':
        ring.cleared(e.group, e.last);
        break;
      case 'fallen':
        this.holding = false;
        hero.die();
        sound.fx('caes');
        this.slow = 0.9;
        ring.fallen(e.by);
    }
  }
  /** What a good parry is worth in the weeks of armour. */
  private get open() {
    return this.fight.laws.has('coraza') ? 'Su coraza se abre' : undefined;
  }
  /** A circle that fills until it bursts. */
  private fuse(x: number, z: number) {
    const s = this.ring.stage;
    const y = s.floor(x, z) + 0.05;
    const g = new Group();
    const disc = (r: number, o: number) => {
      const m = new Mesh(new CircleGeometry(r, 40).rotateX(-Math.PI / 2), s.glow('#ff6a2e', o));
      g.add(m);
      return m;
    };
    disc(BLAST, 0.28);
    const core = disc(BLAST, 0.5);
    g.position.set(x, y, z);
    s.spawn(g, FUSE, (k) => {
      core.scale.setScalar(0.05 + k * 0.95);
      core.position.y = 0.02;
    });
  }
  /** The presence of a monarch, each in its own way. */
  private pulse(to: Rival[]) {
    const { ring } = this;
    const m = ring.reign();
    const s = ring.stage;
    if (!m) return;
    const hero = ring.hero();
    const me = hero.root.position;
    if (m.id === 'hielo') {
      s.shockwave(me, m.color, 3);
      s.puff(this.at(hero, 0.1), '#bfeeff', 1.4, 0.6);
    }
    if (m.id === 'fuego') flames(s, me, m.color, 2.4, 0.6, 5);
    const q = m.gift?.id;
    if (q === 'detonar' || q === 'llama') flames(s, me, m.color, 2.2, 0.5, 4);
    if (q === 'ceniza') rot(s, me, 7, 1.6);
    if (q === 'escarcha') s.shockwave(me, m.color, 2.6);
    for (const r of to) {
      const a = ring.view(r);
      if (!a) continue;
      const size = Math.min(1.8, a.tall / 1.9);
      const base = a.root.position;
      const chest = this.at(a);
      if (q === 'remolino' || q === 'titan') {
        // A tail, or the wind of a fist: it gets where the arm does not.
        claws(s, chest, m.color, 1.4 * size, Math.random() * 3);
        s.loop(chest, this.at(hero), m.color, 1.3 * size, 0.28);
        if (q === 'remolino') s.bolt(this.at(hero, 0.6), chest, m.color, 3, 0.12);
      } else if (q === 'centella' || q === 'trueno')
        lightning(s, this.at(hero, 1.1), chest, m.color, 0.9, 0.24);
      else if (q === 'luna') blackFire(s, base, m.color, 0.8 * size, 1, 2);
      else if (q === 'detonar') blast(s, chest, m.color, 0.6 * size);
      else if (q === 'ceniza') flakes(s, chest, m.color, 18, 1.2 * size, 1);
      else if (q === 'umbra') this.soldier(hero, r, m.color);
      else if (q === 'vector') {
        s.press(chest, 3);
        debris(s, base, '#9a8f86', 8, 1.2, 0.1);
      } else if (m.id === 'sombras') this.soldier(hero, r, m.color);
      else if (m.id === 'bestias') claws(s, this.at(a), m.color, 1.3 * size, Math.random() * 3);
      else if (m.id === 'fuego') flames(s, base, m.color, 1.1 * size, 0.6);
      else if (m.element) elemental(s, m.element, this.at(a), base, size);
    }
  }
  /** One of the army comes out of the ground, strikes and is gone. */
  private soldier(hero: Actor, r: Rival, color: string) {
    const { ring } = this;
    const s = ring.stage;
    const a = double(hero, color);
    const w = Math.random() * 6.28;
    const d = r.r + 1.1;
    const at = new Vector3(r.x + Math.sin(w) * d, 0, r.z + Math.cos(w) * d);
    at.y = s.floor(at.x, at.z);
    a.root.position.copy(at);
    a.root.rotation.y = w + Math.PI;
    a.snap();
    a.play('attack', Math.floor(Math.random() * 3));
    this.army.push({ a, t: 0.62 });
    s.scene.add(a.root);
    s.puff(at, color, 0.7, 0.45);
    ring.later(200, () => {
      const foe = ring.view(r);
      if (foe) s.slash(this.at(foe), color, 1.3, Math.random() * 3);
    });
  }
  private readonly army: { a: Actor; t: number }[] = [];
  /** Whether it has been told what to do with somebody covered. */
  private taught = false;
  private warned = false;
  private schooled = false;
  /** Somebody like the hunter begins a blow, or lets out what its school keeps for the end. */
  private threat(r: Rival, a: Actor) {
    const { ring } = this;
    const s = ring.stage;
    a.free();
    if (r.blow !== 'artes') {
      a.act(charged('punos'));
      this.hear('aviso', r, { k: 1.2, rate: 0.75 });
      if (r.blow === 'onda') ring.say('¡Salta!', '#ffd21f');
      s.flash(this.at(a, 0.6), r.school!.color, 2.4);
      return ring.later(Math.max(0, r.t - 0.22) * 1000, () => {
        if (r.state === 'carga' && r.hp > 0 && r.stun <= 0)
          a.deal(placeOf(LETS[r.blow] ?? 'meteoro'), 0.22);
      });
    }
    a.deal(r.move, r.t);
    const { limb, hits } = MOVES[r.move];
    if (!hits && !this.fight.decoy && this.far(r) < 5) a.strikeAt(this.ring.hero(), limb);
    if (r.crush) {
      this.number(this.at(a, 1.12), '¡Rompe guardia!', '#ff7a3c', true);
      if (!this.warned) this.ring.say('¡Rompe guardia!', '#ff7a3c', 'No la pares: esquívala');
      this.warned = true;
    }
    const great = heavy(r);
    if (great || r.t > 0.45) this.hear('aviso', r, { k: great ? 0.9 : 0.5, rate: great ? 0.9 : 1.25 }); // prettier-ignore
    if (great) s.flash(this.at(a, 0.7), '#ff7a1f', 1.4);
  }
  /** Its fist or its leg goes through the air. */
  private swish(r: Rival, a: Actor) {
    const m = MOVES[r.move];
    this.hear(SWING['punos'], r, { k: 0.9, rate: m.limb === 'k' ? 0.8 : 1.05 });
    if (m.feat !== 'aplasta') return;
    const s = this.ring.stage;
    s.dust(a.root.position.clone(), '#cbb796', 1.2, 9);
    s.shockwave(a.root.position, '#e6dcc4', 1);
    s.shake = Math.max(s.shake, 0.45);
    this.hear('caida', r);
  }
  private march(dt: number) {
    for (let i = this.army.length - 1; i >= 0; i--) {
      const o = this.army[i];
      o.t -= dt;
      o.a.update(dt);
      if (o.t > 0) continue;
      this.ring.stage.puff(this.at(o.a, 0.5), this.ring.reign()?.color ?? '#8f5bff', 0.6, 0.4);
      o.a.dispose();
      this.army.splice(i, 1);
    }
  }
  private spit(r: Rival) {
    const el = r.foe.monster && BREATH[r.foe.monster];
    return el ? ELEMENTS[el].color : '#c9a06a';
  }
  /** A wall of light that runs along the ground: one has to jump over it. */
  private wave(r: Rival) {
    const { stage: s } = this.ring;
    const N = 64;
    const g = new BufferGeometry();
    const p = new BufferAttribute(new Float32Array((N + 1) * 6), 3);
    const tint: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= N; i++) {
      tint.push(1, 0.82, 0.12, 0.95, 1, 0.45, 0.05, 0);
      if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    g.setAttribute('position', p);
    g.setAttribute('color', new BufferAttribute(new Float32Array(tint), 4));
    g.setIndex(idx);
    const m = s.glow('#ffffff');
    m.vertexColors = true;
    const o = new Mesh(g, m);
    o.frustumCulled = false;
    const { x, z } = r;
    let d = r.r;
    s.spawn(o, r.total, (k) => {
      d = r.state === 'golpe' && r.blow === 'onda' ? waveAt(r) : d;
      const h = 0.95 * Math.min(1, k * 8) * (1 - k * 0.4);
      for (let i = 0; i <= N; i++) {
        const a = (i / N) * Math.PI * 2;
        const [px, pz] = [x + Math.sin(a) * d, z + Math.cos(a) * d];
        const y = s.floor(px, pz);
        p.setXYZ(i * 2, px, y + 0.06, pz);
        p.setXYZ(i * 2 + 1, px, y + h * (0.8 + Math.sin(i * 2.7 + k * 30) * 0.2), pz);
      }
      p.needsUpdate = true;
      m.opacity = Math.min(1, (1 - k) * 5);
    });
  }
  private number(at: Vector3, text: string, color: string, crit: boolean) {
    const p = this.ring.stage.project(at);
    const el = document.createElement('span');
    el.className = crit ? 'n crit' : 'n';
    el.textContent = text;
    el.style.color = color;
    el.style.left = `${p.x + (Math.random() - 0.5) * 60}px`;
    el.style.top = `${p.y - 10 + (Math.random() - 0.5) * 30}px`;
    this.ring.layer.append(el);
    this.ring.later(850, () => el.remove());
  }
  /** A point of the body, from the feet (0) to the head (1). */
  private at(a: Actor, k = 0.6): Vector3 {
    return a.root.position.clone().add(new Vector3(0, a.tall * k, 0));
  }
  private front(a: Actor, d: number, h = 0.55) {
    const f = a.root.rotation.y;
    return this.at(a, h).add(new Vector3(Math.sin(f) * d, 0, Math.cos(f) * d));
  }
  view(r: Rival) {
    return this.ring.view(r);
  }
  far(r: { x: number; z: number }) {
    const { x, z } = this.ring.body.at;
    return Math.hypot(r.x - x, r.z - z);
  }
  private behind(r: Rival) {
    const c = this.ring.stage.camera;
    const d = c.getWorldDirection(new Vector3());
    return (r.x - c.position.x) * d.x + (r.z - c.position.z) * d.z < 0.5;
  }
  /** The palm of the right hand, wherever the arm has it. */
  private palm(a: Actor): Vector3 {
    const at = a.rig.bones['handR']?.getWorldPosition(new Vector3());
    return at ? at.lerp(this.front(a, 0.75), 0.25) : this.front(a, 0.7);
  }
  private way(r: Rival) {
    const { x, z } = this.ring.body.at;
    return Math.atan2(r.x - x, r.z - z);
  }
  dispose() {
    this.merge();
    this.scatter();
    this.line?.removeFromParent();
    this.line?.geometry.dispose();
    this.line?.material.dispose();
    this.army.forEach((o) => o.a.dispose());
    [...this.signs.values(), ...this.pool].forEach((t) => t.dispose());
  }
}
