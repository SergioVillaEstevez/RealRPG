import { sound } from '../audio/sound';
import { AfterViewInit, Component, computed, effect, OnDestroy, signal } from '@angular/core';
import { Sprite, Vector3 } from 'three';
import { Actor } from '../art/actor';
import { buildHunter } from '../art/hunter';
import { InteriorWorld } from '../art/interior';
import { Keepsakes } from '../art/keepsakes';
import { bringMonsters } from '../art/sculpt';
import { summon } from '../art/vroid';
import { label } from '../art/realm-world';
import { Stage } from '../art/stage';
import { RANK_COLORS, RANKS } from '../core/data';
import { MATS } from '../core/craft';
import { Dweller, floorOf, inside, OwnSpot, reading, rumour, Spot, SpotKind } from '../core/inside';
import { MatId } from '../core/models';
import { Body } from '../core/motion';
import { TOWNS, UNIQUES } from '../core/realm';
import { neighbour } from '../core/rules';
import { isNight } from '../core/sky';
import { SELF } from '../core/specs';
import { Cue } from '../ui/controls';
import { CueKey } from '../ui/cue';
import { Homestead } from '../ui/homestead';
import { Icon } from '../ui/icon';
import { Satchel } from '../ui/satchel';
import { Arena, Band } from './arena';
import { Journal } from './journal';

interface Person extends Dweller {
  actor?: Actor;
  tag?: Sprite;
}
type Act = { kind: 'salir' } | { kind: 'hablar'; who: Person } | { kind: 'usar'; spot: Spot };
const LOOK: Record<SpotKind, { icon: string; label: string }> = {
  tienda: { icon: 'coin', label: 'Comprar' },
  dormir: { icon: 'moon', label: 'Dormir' },
  buscar: { icon: 'eye', label: 'Registrar' },
  leer: { icon: 'book', label: 'Leer' },
  rezar: { icon: 'gem', label: 'Rezar' },
  tablon: { icon: 'scroll', label: 'Encargos' },
  mirar: { icon: 'eye', label: 'Mirar' },
  pared: { icon: 'swords', label: 'Pared' },
  baul: { icon: 'chest', label: 'Baúl' },
  comprar: { icon: 'coin', label: 'Comprar' },
};

/** The board that says that the house is for sale, and whoever sells it. */
const SIGN = { x: 1.7, z: 1.9 };
const SELLER: Dweller = {
  name: 'Doña Casilda',
  body: 'b',
  x: 3.1,
  z: 1.6,
  face: -0.5,
  lines: [
    'Pasa sin miedo. Está amueblada, la chimenea tira bien y desde la cama no se oye la plaza.',
    'Si la quieres, el cartel dice lo que vale. Quien vivía antes no volvió a por sus cosas.',
  ],
};

/** The inside of a building: people to talk to, and things to look into. */
@Component({
  selector: 'app-inside',
  imports: [CueKey, Homestead, Icon, Journal, Satchel],
  host: { '[class.telling]': '!!talk()' },
  template: `
    <div class="screen">
      <div
        class="scene"
        (pointerdown)="press($event, $event.pointerType !== 'mouse')"
        (pointermove)="pressing($event)"
        (pointerup)="lift($event)"
        (pointercancel)="lift($event)"
      >
        <canvas #c></canvas>
      </div>
      <div #layer class="layer" aria-hidden="true"></div>

      <header>
        <div class="grow">
          <p class="row">
            <span class="rank" [style.--rc]="color">{{ rank }}</span>
            <b class="impact name">{{ room.title }}</b>
          </p>
          <p class="goal small">
            <app-icon name="house" [size]="18" /><span>{{ town.name }}</span>
          </p>
        </div>
      </header>
      <div class="tools">
        <button (click)="exit()" aria-label="Salir a la calle">
          <app-icon name="door" /><app-cue k="menu" />
        </button>
        <button (click)="openBag()" aria-label="Mochila: materiales y pociones">
          <app-icon name="bag" /><app-cue k="bag" />
        </button>
      </div>

      @if (banner(); as b) {
        <div class="banner" [style.--c]="b.color">
          <p class="impact">{{ b.text }}</p>
          @if (b.more) {
            <p class="more">{{ b.more }}</p>
          }
        </div>
      }

      <div
        class="stick"
        (pointerdown)="move($event, true)"
        (pointermove)="move($event)"
        (pointerup)="release()"
        (pointercancel)="release()"
        (lostpointercapture)="release()"
        role="application"
        aria-label="Mover al cazador"
      >
        <i [style.transform]="'translate(' + knob().x + 'px,' + knob().y + 'px)'"></i>
      </div>
      @if (act(); as a) {
        <button class="act use" (click)="use(a)">
          <app-icon [name]="look(a).icon" [size]="34" /><span>{{ look(a).label }}</span
          ><app-cue k="use" />
        </button>
      }

      @if (talk(); as t) {
        <i class="film" aria-hidden="true"></i>
        <div class="talk" role="dialog" [attr.aria-label]="t.name" (click)="listen()">
          <p class="impact">{{ t.name }}</p>
          <p class="line" aria-live="polite">
            <span>{{ said() }}</span><span class="rest" aria-hidden="true">{{ rest() }}</span>
          </p>
          <button class="btn slim">
            {{ t.line < t.lines.length - 1 ? 'Sigue' : 'De acuerdo' }}
          </button>
        </div>
      }
      @if (board()) {
        <div class="menu">
          <app-journal />
          <nav>
            <button class="shut" (click)="board.set(false)">
              <app-icon name="close" /><span>Volver</span>
            </button>
          </nav>
        </div>
      }
      @if (chore(); as c) {
        <app-homestead [what]="c" (bought)="settleIn()" (closed)="chore.set(null)" />
      }
      @if (satchel()) {
        <app-satchel
          [fasting]="false"
          [rest]="duel()?.potionCd ?? 0"
          (drink)="drink()"
          (closed)="stow()"
        />
      }
      <div class="veil" [class.on]="veil()"></div>
    </div>
  `,
  styleUrls: ['./delve.css', './combat.css', './arena.css', './realm.css'],
})
export class Inside extends Arena implements AfterViewInit, OnDestroy {
  private readonly visit = this.game.visit()!;
  protected readonly room = inside(this.visit.town, this.visit.house)!;
  protected readonly town = TOWNS[this.visit.town];
  protected readonly rank = RANKS[this.town.rank];
  protected readonly color = RANK_COLORS[this.town.rank];
  protected readonly act = signal<Act | null>(null);
  protected readonly board = signal(false);
  /** One's own house, and what one is doing in it. */
  private readonly own = this.room.kind === 'hogar';
  protected readonly chore = signal<OwnSpot | null>(null);
  private keepsakes?: Keepsakes;
  private readonly spots = computed((): Spot[] =>
    !this.own || this.game.save()?.home
      ? this.room.spots
      : [{ kind: 'comprar', name: 'la casa', n: 0, ...SIGN }],
  );
  protected readonly talk = signal<{
    name: string;
    lines: string[];
    line: number;
    who?: Person;
  } | null>(null);

  protected readonly ground = floorOf(this.room);
  protected readonly body = new Body({ ...(this.visit.at ?? this.room.start) }, this.ground);
  protected readonly bands = new Map<string, Band>();
  private people: Person[] = [
    ...this.room.people,
    ...(this.own && !this.game.save()?.home ? [SELLER] : []),
  ].map((p) => ({ ...p }));
  private world!: InteriorWorld;
  private clock = 0;
  private frames = 0;
  /** Things said so far, so that nobody repeats the same rumour. */
  private heard = 0;

  constructor() {
    super();
    effect(() => {
      const s = this.game.save();
      if (s?.home) this.keepsakes?.hang(s.home.stands, s.hero.cls);
    });
  }
  ngAfterViewInit() {
    const s = (this.stage = new Stage(this.canvas().nativeElement, { open: true }));
    s.camera.fov = 44;
    s.camera.updateProjectionMatrix();
    this.world = new InteriorWorld(s, this.room, this.town.rank, isNight(Date.now()));
    this.face = this.visit.at?.face ?? Math.PI;
    if (this.own) this.furnish();
    this.begin();
    this.place(1);
    s.onFrame = (dt) => this.frame(dt);
    this.later(700, () => this.say(this.room.title, this.color, this.town.name));
  }

  private furnish() {
    const wall = this.room.pieces.find((p) => p.k === 'marcos')!;
    const k = (this.keepsakes = new Keepsakes(this.stage, wall, (r) => {
      r.skin.outdoors(this.world.haze);
      r.skin.u.uHaze.value = 0;
    }));
    const { home, hero } = this.game.save()!;
    if (!home) return k.offer(SIGN);
    k.hang(home.stands, hero.cls);
    void this.trophies();
  }
  private async trophies() {
    const { finds } = this.game.save()!;
    const won = UNIQUES.map((_, i) => i).filter((i) => i !== SELF && finds?.includes('u' + i));
    await bringMonsters(won.map((i) => [UNIQUES[i].monster, true]));
    if (!this.gone) won.forEach((i) => this.keepsakes!.trophy(i));
  }
  /** It has just been bought: the sign goes, and so does whoever sold it. */
  protected settleIn() {
    if (!this.game.buyHome()) return;
    this.chore.set(null);
    this.act.set(null);
    this.caught = true;
    this.veil.set(true);
    sound.fx('monedas');
    this.later(420, () => {
      this.keepsakes!.sold();
      this.people.forEach((p) => p.actor?.dispose());
      this.people = [];
      void this.trophies();
    });
    this.later(900, () => {
      this.caught = false;
      this.veil.set(false);
      sound.fx('logro');
      this.say('La casa es tuya', '#ffd257', 'Cama, pared, baúl y chimenea');
    });
  }

  /* ---------- what the arena asks ---------- */
  protected respawn() {}
  protected apt() {
    return true;
  }
  protected handy() {
    const a = this.act();
    if (a) this.use(a);
    return !!a;
  }
  /** Weapons stay in their place under a roof. */
  protected override perform(c: Cue) {
    if (this.talk()) {
      if (c === 'use' || c === 'jump') this.listen();
      return;
    }
    if (c === 'use' || c === 'bag' || c === 'menu' || c === 'potion') super.perform(c);
  }
  override guard() {}
  override strike() {
    if (this.talk()) return this.listen();
    if (!this.busy()) this.handy();
  }
  pause() {
    if (!this.busy()) this.exit();
  }
  protected forget() {
    this.act.set(null);
  }
  protected soil() {
    return { dust: '#b09a80', bare: false, step: 'madera' as const };
  }
  protected mood() {
    if (this.own) return { piece: 'hogar' as const, air: { crujidos: 0.6 } };
    return { piece: 'ciudad' as const, air: { gente: this.people.length > 1 ? 0.9 : 0.2 } };
  }
  protected busy() {
    return (
      this.caught ||
      !!this.talk() ||
      this.board() ||
      !!this.chore() ||
      this.satchel() ||
      !!this.game.levelUp()
    );
  }
  protected readonly keep = () => {};

  /* ---------- every frame ---------- */
  private frame(real: number) {
    const dt = this.tempo(real);
    if (this.frames++ === 3) this.veil.set(false);
    if (this.frames > 4) this.raise();
    const busy = this.busy();
    this.steer(dt, busy);
    this.clash(dt, busy);
    const t = this.talk();
    if (t && this.typed() < this.words().length) {
      this.typed.set(this.typed() + real * 48);
      sound.fx('habla');
    }
    for (const p of this.people) {
      if (!p.actor) continue;
      const near = this.gap(p) < 3;
      const to = near ? Math.atan2(this.at.x - p.x, this.at.z - p.z) : p.face;
      const r = p.actor.root.rotation;
      r.y += Math.atan2(Math.sin(to - r.y), Math.cos(to - r.y)) * Math.min(1, dt * 5);
      p.tag!.visible = !t && this.gap(p) < 4.5;
      p.actor.update(dt);
    }
    this.hero.update(dt);
    this.world.update(dt, this.at);
    this.place(1 - Math.exp(-real * 6));
    this.stage.camera.lookAt(this.stage.look);
    this.stage.camera.updateMatrixWorld();
    this.brawl()!.draw();
    this.clock += dt;
    if (this.clock > 0.1) {
      this.clock = 0;
      this.sense();
    }
  }
  /** One person per frame, so that coming in does not stop the picture. */
  private raise() {
    const lives = (p: { name: string; body?: 'a' | 'b' }) =>
      neighbour(p.name, 12 + this.town.rank * 7, p.body);
    const p = this.people.find((p) => !p.actor && summon(lives(p).hero.look));
    if (!p) return;
    const h = lives(p);
    const a = (p.actor = buildHunter(h.hero, h.equip));
    a.root.scale.setScalar(a.size * h.size);
    this.settle(a, 1.5);
    a.root.position.set(p.x, 0, p.z);
    a.root.rotation.y = p.face;
    p.tag = label(p.name, '#ffffff', 0.42);
    p.tag.position.y = 2.15;
    a.root.add(p.tag);
    this.stage.scene.add(a.root);
  }
  /** From the front, where there is no wall; closer to whoever is talking. */
  private place(k: number) {
    const s = this.stage;
    const { x, z } = this.at;
    this.plant();
    const who = this.talk()?.who;
    const tall = s.camera.aspect < 0.8;
    if (who) {
      const [mx, mz] = [who.x + (x - who.x) * 0.3, who.z + (z - who.z) * 0.3];
      const side = x < who.x ? -1 : 1;
      const far = tall ? 3.6 : 3;
      s.camera.position.lerp(new Vector3(mx + side * 0.9, 1.85, mz + far), k);
      s.look.lerp(new Vector3(mx, tall ? 1.05 : 1.2, mz), k);
      return;
    }
    const far = tall ? 9 : 6.9;
    // The view stays inside, and shows the walls instead of what is beyond them.
    const wide = Math.max(0, this.room.w / 2 - (tall ? 2 : 4.4));
    const cx = Math.max(-wide, Math.min(wide, x));
    const cz = Math.min(z, this.room.d / 2 - 1.6);
    s.camera.position.lerp(new Vector3(cx, far * 0.62, cz + far * 0.8), k);
    s.look.lerp(new Vector3(cx + (x - cx) * 0.3, 0.95, cz - 0.7), k);
  }
  private sense() {
    if (this.busy()) return;
    const { d } = this.room;
    // Going through the door is enough.
    if (
      this.frames > 30 &&
      this.at.z > d / 2 - 0.5 &&
      Math.abs(this.at.x) < 0.8 &&
      this.stickDown()
    )
      return this.exit();
    const near = <T extends { x: number; z: number }>(list: T[], far: number) =>
      list.filter((p) => this.gap(p) < far).sort((a, b) => this.gap(a) - this.gap(b))[0] as
        T | undefined;
    const spot = near(
      this.spots().filter((s) => !this.empty(s)),
      1.35,
    );
    const who = near(this.people, 1.7);
    const act: Act | null =
      spot && (!who || spot.kind === 'tienda' || this.gap(spot) < this.gap(who))
        ? { kind: 'usar', spot }
        : who
          ? { kind: 'hablar', who }
          : this.at.z > d / 2 - 1.3 && Math.abs(this.at.x) < 1.2
            ? { kind: 'salir' }
            : null;
    const id = (a: Act | null) =>
      a && (a.kind === 'usar' ? a.spot : a.kind === 'hablar' ? a.who : 1);
    if (id(this.act()) !== id(act)) this.act.set(act);
  }
  private stickDown() {
    return (
      (this.stick?.y ?? 0) > 0.3 ||
      this.keys.has('s') ||
      this.keys.has('arrowdown') ||
      (this.body.speed > 0.6 && Math.cos(this.face) > 0.5)
    );
  }
  private key4(s: Spot) {
    return `in:${this.visit.town}.${this.visit.house}.${s.n}`;
  }
  /** Already looked into today. */
  private empty(s: Spot) {
    return s.kind === 'buscar' && (this.game.save()!.used[this.key4(s)] ?? 0) > Date.now();
  }

  /* ---------- actions ---------- */
  protected look(a: Act) {
    if (a.kind === 'salir') return { icon: 'door', label: 'Salir' };
    if (a.kind === 'hablar') return { icon: 'scroll', label: 'Hablar' };
    return LOOK[a.spot.kind];
  }
  protected use(a: Act) {
    if (this.busy()) return;
    if (a.kind === 'salir') return this.exit();
    this.release();
    if (a.kind === 'hablar') {
      const { who } = a;
      this.face = Math.atan2(who.x - this.at.x, who.z - this.at.z);
      const lines = [...who.lines];
      // Those who have already said theirs, or those who hear everything, know of places.
      if (this.visitors(who)) lines.push(rumour(this.visit.town, this.heard++));
      return this.tell(who.name, lines, who);
    }
    const { spot } = a;
    const color = '#ffd257';
    switch (spot.kind) {
      case 'tienda':
        return this.trade();
      case 'pared':
      case 'baul':
      case 'comprar':
        sound.fx(spot.kind === 'baul' ? 'cofre' : 'abre', { k: 0.6 });
        return this.chore.set(spot.kind);
      case 'tablon':
        sound.fx('pagina');
        return this.board.set(true);
      case 'leer': {
        sound.fx('pagina');
        const page = reading(this.room.seed + this.heard++ + Math.floor(Date.now() / 6e4));
        return this.tell(page.title, [page.text]);
      }
      case 'mirar':
        return this.tell('Por el telescopio', [rumour(this.visit.town, this.heard++)]);
      case 'dormir':
        this.caught = true;
        this.act.set(null);
        this.veil.set(true);
        return this.later(900, () => {
          this.vitals();
          this.game.rest();
          this.vitals();
          this.caught = false;
          this.veil.set(false);
          this.say('Has descansado', '#8fdcff', 'Vida al máximo');
        });
      case 'rezar': {
        this.vitals();
        const first = this.game.pray(this.key4(spot) + 'r');
        this.vitals();
        this.renew();
        this.hero.play('cast');
        sound.fx('bendicion');
        this.stage.pillar(this.spot3(this.at, 0), '#9fd8ff', 1.4);
        this.stage.burst(this.spot3(this.at, 1), '#cfeeff', 30, 1.2);
        return this.say(
          first ? 'El altar te bendice' : 'El altar te cura',
          '#8fdcff',
          first ? 'Vida al máximo y +18 % de defensa un rato' : 'La bendición vuelve mañana',
        );
      }
      case 'buscar':
        this.caught = true;
        this.act.set(null);
        this.arm(null);
        this.hero.play('open');
        return this.later(520, () => {
          const got = this.game.rummage(this.key4(spot), this.room.kind, this.town.rank);
          const words = got
            ? [
                got.gold ? `${got.gold} de oro` : '',
                got.potion ? 'una poción' : '',
                ...Object.entries(got.mats).map(
                  ([m, n]) => `${n} de ${MATS[m as MatId].name.toLowerCase()}`,
                ),
              ].filter(Boolean)
            : [];
          const at = this.spot3(this.at, 0.9);
          sound.fx(words.length ? 'recoge' : 'puerta', { k: words.length ? 1 : 0.5 });
          this.stage.burst(at, words.length ? color : '#a89a88', words.length ? 24 : 10, 0.9);
          this.game.notify(
            words.length
              ? `Encuentras ${words.join(' y ')} en ${spot.name}`
              : `En ${spot.name} no hay más que polvo`,
            words.length ? color : '#a89a88',
          );
          this.later(420, () => {
            this.caught = false;
            this.arm();
          });
        });
    }
  }
  private visitors(who: Person) {
    const i = this.people.indexOf(who);
    return !who.name.startsWith('Niña') && (i > 0 || this.people.length === 1);
  }
  private trade() {
    const kind = this.room.kind as 'herrero' | 'alquimista' | 'taberna';
    this.game.visit.set({ ...this.visit, at: { ...this.at, face: this.face } });
    this.game.shop.set({
      key: `mundo:${this.visit.town}:${kind}`,
      kind,
      name: this.town.name,
      pos: { lat: 0, lng: 0 },
      seed: this.visit.town,
      rank: this.town.rank,
      until: 0,
    });
    void this.router.navigateByUrl('/tienda');
  }
  protected exit() {
    if (this.busy()) return;
    this.caught = true;
    this.release();
    this.veil.set(true);
    sound.fx('puerta');
    this.later(280, () => void this.router.navigateByUrl('/mundo', { replaceUrl: true }));
  }

  /* ---------- words ---------- */
  private readonly typed = signal(0);
  private readonly words = computed(() => {
    const t = this.talk();
    return t ? t.lines[t.line] : '';
  });
  protected readonly said = computed(() => this.words().slice(0, this.typed()));
  protected readonly rest = computed(() => this.words().slice(this.typed()));
  private tell(name: string, lines: string[], who?: Person) {
    this.typed.set(0);
    this.talk.set({ name, lines, line: 0, who });
  }
  protected listen() {
    const t = this.talk();
    if (!t) return;
    // The first touch completes the words, the next one goes on.
    if (this.typed() < this.words().length) return this.typed.set(this.words().length);
    this.typed.set(0);
    this.talk.set(t.line < t.lines.length - 1 ? { ...t, line: t.line + 1 } : null);
  }

  private gone = false;
  ngOnDestroy() {
    this.gone = true;
    this.quit();
    this.people.forEach((p) => p.actor?.dispose());
    this.keepsakes?.dispose();
    this.world?.dispose();
    this.stage?.dispose();
  }
}
