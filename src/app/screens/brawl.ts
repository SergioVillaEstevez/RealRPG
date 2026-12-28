import { signal } from '@angular/core';
import { BufferAttribute, BufferGeometry, Mesh, Vector3 } from 'three';
import { Actor } from '../art/actor';
import { castSpell, debris, POSE, spellOf } from '../art/spells';
import { Stage } from '../art/stage';
import { claws, elemental, finisher } from '../art/strike';
import { Telegraph } from '../art/telegraph';
import { CLASSES, Skill } from '../core/data';
import { AFFINITY, ElementId, ELEMENTS } from '../core/elements';
import { Body } from '../core/motion';
import { FORMS } from '../core/forms';
import { aimed, Event, Rival, Skirmish, waveAt } from '../core/skirmish';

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
  petHue: string;
  /** Shakes what is in the hands. */
  buzz(ms: number | number[]): void;
  say(text: string, color: string, more?: string): void;
  later(ms: number, fn: () => void): void;
  /** All those that came together have fallen. */
  cleared(group: string, last: Rival): void;
  fallen(by: Rival): void;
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
  } | null;
  mana: number;
  ult: number;
  cd: number[];
  shield: number;
  potionCd: number;
}

/** Shows a fight in the open and passes on what the player does. */
export class Brawl {
  readonly hud = signal<Hud | null>(null);
  readonly locked = signal(false);
  /** A blow is about to land on the hunter. */
  readonly danger = signal(false);
  readonly pain = signal(false);
  holding = false;
  /** Seconds left of the swing, in which the hunter hardly walks. */
  swing = 0;
  /** Seconds in which time runs slowly. */
  slow = 0;
  /** The last one that was hit, to show its life. */
  private last?: Rival;
  private calm = 9;
  private clock = 0;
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
  }
  /** Fighting, or with someone in the eye. */
  get on() {
    return this.calm < 2.5 || !!this.fight.lock;
  }

  /** Blows are still in the air: nobody wants to pick flowers. */
  get hot() {
    return this.calm < 1.2;
  }
  rest() {
    this.calm = 9;
    this.holding = false;
    this.last = undefined;
  }

  /* ---------- the player ---------- */
  lock(r: Rival | null) {
    this.fight.lock = r;
    this.locked.set(!!r);
    if (r) this.ring.buzz(15);
  }
  /** Fixes the closest one, or lets go of the one fixed. */
  toggle() {
    const { fight, ring } = this;
    if (fight.lock) return this.lock(null);
    const near = fight.rivals
      .filter((r) => r.hp > 0 && this.far(r) < 20 && fight.sees(r))
      .sort((a, b) => this.far(a) - this.far(b) + (a.awake ? 0 : 8) - (b.awake ? 0 : 8))[0];
    if (near) this.lock(near);
    else ring.say('No hay nadie cerca', '#8fc9ff');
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
  strike() {
    const { ring, fight } = this;
    const { body } = ring;
    if (body.gliding || body.high > 2.5) return;
    const hit = fight.attack();
    if (!hit) return;
    const basic = CLASSES[fight.cls].basic;
    const hero = ring.hero();
    // A monster throws what it has with a roar.
    hero.play(
      fight.shape ? (fight.melee ? 'attack' : 'roar') : basic === 'slash' ? 'attack' : basic,
    );
    this.swing = hit.last ? 0.42 : 0.32;
    if (hit.to) this.face = this.way(hit.to);
    this.last3 = hit.last;
    if (fight.melee && !fight.shape) this.arc(hit.last);
    if (fight.melee) {
      // Each blow takes a step towards the foe, but never through it.
      const gap = hit.to ? this.far(hit.to) - hit.to.r - 1 : 0.35;
      const a = this.face ?? hero.root.rotation.y;
      const v = Math.max(0, Math.min(hit.to ? 2.4 : 0.5, gap)) * 9;
      if (hit.to && this.far(hit.to) > 6) return;
      body.shove(Math.sin(a) * v, Math.cos(a) * v);
    } else if (hit.to) {
      const to = hit.to;
      ring.later(90, () => {
        const a = ring.view(to);
        const far = this.far(to);
        if (a)
          ring.stage.bolt(
            this.at(hero, 0.66),
            this.at(a),
            ring.hue(),
            hit.last ? 1.6 : 1.1,
            0.05 + far * 0.02,
          );
      });
    }
  }
  /** Whether the blow being given is the last of its chain, and which hand comes next. */
  private last3 = false;
  private hand = 0;
  /** The way of the blade around the hunter, whether it finds someone or not. */
  private arc(last: boolean) {
    const { ring } = this;
    const hero = ring.hero();
    const step = last ? 2 : this.hand++ % 2;
    if (last) this.hand = 0;
    ring.later(last ? 120 : 75, () => {
      const face = this.face ?? hero.root.rotation.y;
      const size = hero.tall * (last ? 1.12 : 0.92);
      ring.stage.sweep(
        this.at(hero, 0.55),
        face,
        ring.hue(),
        size,
        [0.38, -0.42, Math.PI / 2 - 0.15][step],
        step === 1,
      );
    });
  }
  cast(slot: 0 | 1 | 'ult') {
    const { ring, fight } = this;
    const { stage: s, body } = ring;
    if (body.gliding) return;
    const got = fight.cast(slot);
    if (got === 'lejos') return ring.say('No hay nadie a tu alcance', '#8fc9ff');
    if (!got) return;
    const { skill: k, to } = got;
    const kind = spellOf(k);
    const hero = ring.hero();
    const near = k.anim === 'slash' && kind !== 'wave' && kind !== 'ward';
    const pose = k.mult ? POSE[kind](k.anim, k.hits) : 'guard';
    hero.play(hero.has(pose) ? pose : near ? 'attack' : 'roar');
    this.swing = 0.45 + k.hits * 0.05;
    s.flash(this.at(hero), k.color, got.ultimate ? 4 : 2);
    if (got.ultimate) {
      this.slow = 0.35;
      ring.say(k.name, k.color);
      s.shockwave(hero.root.position, k.color, 2);
    }
    if (to) this.face = this.way(to);
    if (to && near) {
      const v = Math.max(0, this.far(to) - to.r - 1.1) * 10;
      const a = this.face!;
      body.shove(Math.sin(a) * v, Math.cos(a) * v);
    }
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
    });
    if (k.mult && (k.heal || k.shield)) s.pillar(flat, k.color, 0.7);
    for (let i = 0; i < Math.max(1, k.hits); i++) ring.later(320 + i * 90, () => land(i));
    if (near && kind !== 'quake')
      for (let t = 500; t < k.hits * 90; t += 380) ring.later(t, () => hero.play('attack'));
  }

  /* ---------- time ---------- */
  update(dt: number, face: number) {
    const { fight, ring } = this;
    const { body } = ring;
    this.slow = Math.max(0, this.slow - dt);
    this.swing = Math.max(0, this.swing - dt);
    if (!this.swing) this.face = null;
    if (this.holding) this.strike();
    const events = fight.tick(dt, {
      ...body.at,
      face: this.face ?? face,
      high: body.high,
      rolled: body.rolled,
    });
    for (const e of events) this.show(e);
    this.calm = fight.active || this.swing ? 0 : this.calm + dt;
    if (this.locked() !== !!fight.lock) this.locked.set(!!fight.lock);
    this.warn(dt);
    this.clock += dt;
    if (this.clock > 0.08) {
      this.clock = 0;
      this.report();
    }
  }
  /** Where the hunter should look now, if the fight has a say in it. */
  gaze(still: boolean): number | null {
    if (this.swing && this.face !== null) return this.face;
    return still && this.fight.lock ? this.way(this.fight.lock) : null;
  }
  /** Called with the camera in place: bars over the heads and the mark on the locked one. */
  draw() {
    const { fight, ring } = this;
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
    this.aim.style.display = a ? 'block' : 'none';
    if (!a) return;
    const p = ring.stage.project(this.at(a, 0.55));
    this.aim.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
  }
  private warn(dt: number) {
    const { fight, ring } = this;
    let near = false;
    for (const r of fight.rivals) {
      if (r.state === 'carga' && r.awake) {
        if (!this.signs.has(r)) this.signs.set(r, this.pool.pop() ?? new Telegraph(ring.stage));
        near ||= r.t < 0.32 && this.far(r) < 9;
      }
    }
    for (const [r, t] of this.signs) {
      const shown = t.update(r, dt);
      if (shown || (r.state === 'carga' && r.awake)) continue;
      this.signs.delete(r);
      this.pool.push(t);
    }
    if (near !== this.danger()) this.danger.set(near);
  }
  private report() {
    const { fight } = this;
    if (!this.on) {
      if (this.hud()) this.hud.set(null);
      return;
    }
    const near = fight.rivals.filter((r) => r.awake).sort((a, b) => this.far(a) - this.far(b))[0];
    const r = fight.lock ?? (this.last?.awake ? this.last : near);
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
            ].filter((s) => s.n),
          }
        : null,
      mana: Math.floor(fight.mana),
      ult: Math.floor(fight.ult),
      cd: fight.skillCd,
      shield: Math.round(fight.shield),
      potionCd: fight.potionCd,
    });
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
        if (!e.proc) a.hit();
        const own = !e.pet && !e.proc;
        if (own && !e.color && fight.melee) {
          const size = Math.min(1.7, a.tall / 1.9);
          if (this.last3) finisher(s, at, a.root.position, ring.hue(), size);
          else {
            s.slash(at, ring.hue(), (e.crit ? 1.5 : 1.15) * size);
            s.impact(at, ring.hue(), (e.crit ? 2.2 : 1.25) * size);
          }
          // The blade bites: time holds its breath for an instant.
          this.slow = Math.max(this.slow, this.last3 ? 0.13 : e.crit ? 0.09 : 0.04);
        }
        s.burst(
          at,
          e.color ?? (e.crit ? '#ffd257' : e.pet ? ring.petHue : ring.hue()),
          e.crit ? 16 : 7,
          e.crit ? 1.5 : 1,
        );
        if (own && !e.color && !fight.melee) s.impact(at, ring.hue(), e.crit ? 1.9 : 1.1);
        if (e.crit && own) {
          s.shake = Math.max(s.shake, 0.4);
          s.punch(at, '#ffd257', { smear: 0.5, lines: 0.45 });
        }
        this.number(
          at,
          String(e.amount) + (e.match === 1 && !e.proc ? '!' : ''),
          e.pet ? ring.petHue : e.proc ? e.color! : e.crit ? '#ffd257' : '#ffffff',
          e.crit && !e.pet,
        );
        break;
      }
      case 'element': {
        const a = ring.view(e.to);
        if (!a) break;
        elemental(s, e.element, this.at(a), a.root.position, Math.min(1.8, a.tall / 1.9));
        break;
      }
      case 'windup': {
        const a = ring.view(e.by);
        a?.play('windup');
        if (e.by.blow === 'onda') ring.say('¡Salta!', '#ffd21f');
        if (a) s.flash(this.at(a, 0.85), '#ff7a1f', 1.2);
        break;
      }
      case 'spit': {
        const a = ring.view(e.by);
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
        a.play('strike');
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
      case 'broken': {
        const a = ring.view(e.to);
        if (!a) break;
        a.free();
        this.number(this.at(a, 1), '¡Cortado!', '#7fd4ff', false);
        break;
      }
      case 'hurt': {
        if (!e.absorbed) hero.hit();
        if (ring.body.roll <= 0) hero.play('hurt');
        const a = Math.atan2(ring.body.at.x - e.by.x, ring.body.at.z - e.by.z);
        const v = e.absorbed ? 3 : e.heavy ? 13 : 7;
        ring.body.shove(Math.sin(a) * v, Math.cos(a) * v);
        s.slash(this.at(hero), e.absorbed ? '#7fd4ff' : '#ff4f6d', 0.8);
        this.number(
          this.at(hero, 1),
          e.absorbed ? 'Bloqueado' : `-${e.amount}`,
          e.absorbed ? '#7fd4ff' : '#ff7a8d',
          false,
        );
        if (e.absorbed) break;
        s.shake = Math.max(s.shake, e.heavy ? 0.9 : 0.4);
        this.pain.set(true);
        ring.later(90, () => this.pain.set(false));
        this.ring.buzz(e.heavy ? 70 : 40);
        break;
      }
      case 'dodge':
        this.slow = 0.45;
        ring.say('Esquiva perfecta', '#9fe0ff');
        s.flash(this.at(hero), '#9fe0ff', 3);
        this.ring.buzz(15);
        break;
      case 'heal':
        this.number(this.at(hero, 1), `+${e.amount}`, '#4fe08f', false);
        break;
      case 'echo':
        this.number(this.at(hero, 1.1), 'Eco', '#d59bff', false);
        break;
      case 'revive':
        ring.say('Te levantas', '#ffe27a');
        this.slow = 0.5;
        s.pillar(hero.root.position, '#ffe27a', 1.4);
        s.shockwave(hero.root.position, '#ffe27a', 2);
        break;
      case 'phase': {
        const a = ring.view(e.by);
        a?.play('roar');
        const angry = e.by.phase === 2;
        const c = angry ? '#ff2f4f' : '#ffb02e';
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
        a.die();
        s.burst(this.at(a), '#ffe7a0', 34, 1.8);
        s.shockwave(a.root.position, '#ffd257', 1.4);
        this.slow = Math.max(this.slow, 0.3);
        break;
      }
      case 'cleared':
        ring.cleared(e.group, e.last);
        break;
      case 'fallen':
        this.holding = false;
        hero.die();
        this.slow = 0.9;
        ring.fallen(e.by);
    }
  }
  private spit(r: Rival) {
    const el = r.foe.monster && FORMS[r.foe.monster].element;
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
  private front(a: Actor, d: number) {
    const f = a.root.rotation.y;
    return this.at(a, 0.55).add(new Vector3(Math.sin(f) * d, 0, Math.cos(f) * d));
  }
  view(r: Rival) {
    return this.ring.view(r);
  }
  far(r: Rival) {
    const { x, z } = this.ring.body.at;
    return Math.hypot(r.x - x, r.z - z);
  }
  private behind(r: Rival) {
    const c = this.ring.stage.camera;
    const d = c.getWorldDirection(new Vector3());
    return (r.x - c.position.x) * d.x + (r.z - c.position.z) * d.z < 0.5;
  }
  private way(r: Rival) {
    const { x, z } = this.ring.body.at;
    return Math.atan2(r.x - x, r.z - z);
  }
  dispose() {
    [...this.signs.values(), ...this.pool].forEach((t) => t.dispose());
  }
}
