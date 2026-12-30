import {
  AfterViewInit,
  Component,
  computed,
  ElementRef,
  input,
  OnDestroy,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { sound } from '../audio/sound';
import { CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry, Vector3 } from 'three';
import { DungeonWorld, THEMES } from '../art/dungeon-world';
import { buildMonster } from '../art/monsters';
import { drawn } from '../art/sculpt';
import { warmUp } from '../art/spells';
import { Stage } from '../art/stage';
import { DUNGEONS, groundOf } from '../core/dungeon';
import { Encounter, Loot } from '../core/models';
import { exam } from '../core/monarch';
import { Body } from '../core/motion';
import { floorOf, hall, isLord, LAWS, themeOf } from '../core/tower';
import { randomSeed } from '../core/rng';
import { CueKey } from '../ui/cue';
import { DuelBars, DuelPad } from '../ui/duel';
import { Icon } from '../ui/icon';
import { LootList } from '../ui/loot-list';
import { Satchel } from '../ui/satchel';
import { Arena, Band, Soul, Wisp } from './arena';

type Act = { kind: 'alma'; soul: Soul } | { kind: 'espiritu'; w: Wisp } | { kind: 'subir' };
/** What the exam calls its rounds. */
const ROUNDS = ['Primera ronda', 'Segunda ronda', 'El Guardián del Trono'];

/** A floor of the tower after another, or the exam to become a monarch. */
/** What is heard so high up. */
const MOOD = { piece: 'torre' as const, air: { viento: 0.8, crujidos: 0.4 } };

@Component({
  selector: 'app-climb',
  imports: [CueKey, DuelBars, DuelPad, Icon, LootList, Satchel],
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
      <div class="hurt" [class.on]="brawl()?.pain()"></div>

      <header>
        <div class="grow">
          <p class="row">
            <b class="impact storey">{{ trial() ? 'Examen de ascenso' : 'Piso ' + floor() }}</b>
            @for (l of laws; track l) {
              <app-icon
                [name]="LAWS[l].icon"
                [size]="20"
                [style.color]="LAWS[l].color"
                [attr.aria-label]="LAWS[l].name"
              />
            }
          </p>
          <div class="row life">
            <div class="bar hp grow"><i [style.transform]="'scaleX(' + hp() + ')'"></i></div>
            <span class="num small"
              >{{ life() }}
              @if (duel()?.shield; as n) {
                <span style="color: var(--system)">+{{ n }}</span>
              }
            </span>
          </div>
          <app-duel-bars [of]="this" />
          @if (!duel()) {
            <p class="goal small">
              <app-icon [name]="open() ? 'up' : 'swords'" [size]="18" />{{
                open() ? 'Entra en el círculo para subir' : place
              }}
            </p>
          }
        </div>
      </header>
      <div class="tools">
        <button (click)="leaving.set(true)" aria-label="Salir">
          <app-icon name="close" /><app-cue k="menu" />
        </button>
        <button (click)="openBag()" aria-label="Mochila: materiales y pociones">
          <app-icon name="bag" /><app-cue k="bag" />
        </button>
        @if (!fasting) {
          <button
            (click)="drink()"
            [disabled]="!potions() || hp() >= 1 || (duel()?.potionCd ?? 0) > 0"
            aria-label="Beber poción"
          >
            <app-icon name="potion" /><b class="num">{{ potions() }}</b
            ><app-cue k="potion" />
          </button>
        }
      </div>

      @if (banner(); as b) {
        <div class="banner" [class.brief]="b.brief" [style.--c]="b.color">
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
      } @else {
        <button
          class="act"
          [class.near]="prey()"
          (pointerdown)="hold($event)"
          (pointermove)="sweep($event)"
          (pointerup)="unhold()"
          (pointercancel)="unhold()"
          (lostpointercapture)="unhold()"
          (keydown.enter)="strike()"
        >
          <app-icon name="fist" [size]="34" /><span>Puño</span><app-cue k="hit" />
        </button>
      }
      <app-duel-pad [of]="this" />

      @if (fallen()) {
        <div class="over">
          <div class="win stack" role="dialog" aria-label="Has caído">
            <h1>{{ trial() ? 'Todavía no' : 'Caíste en el piso ' + floor() }}</h1>
            @if (trial()) {
              <p>El trono sigue vacío. Puedes repetir el examen cuando quieras, no cuesta nada.</p>
            } @else {
              <p class="row between">
                Tu récord <b class="num">piso {{ game.tower().best }}</b>
              </p>
              <p class="row between">
                Esta semana <b class="num">piso {{ game.tower().top }}</b>
              </p>
              <p class="dim">No pierdes nada: lo que has ganado es tuyo.</p>
            }
            <button class="btn block" (click)="end('repetir')">
              {{ trial() ? 'Repetir el examen' : 'Volver a subir' }}
            </button>
            <button class="btn ghost block" (click)="end('salir')">Salir</button>
          </div>
        </div>
      }
      @if (found(); as f) {
        <div class="over">
          <div class="win stack" role="dialog" aria-label="Premio">
            <h1>Piso {{ floor() }} conquistado</h1>
            <app-loot [loot]="f.loot" />
            @if (f.overflow) {
              <p class="dim small">Mochila llena: lo que no cabía se ha convertido en esencia.</p>
            }
            <p class="dim small">Este cofre vuelve a llenarse la semana que viene.</p>
            <button class="btn block" (click)="found.set(null)">Recoger</button>
          </div>
        </div>
      }
      @if (satchel()) {
        <app-satchel
          [fasting]="fasting"
          [rest]="duel()?.potionCd ?? 0"
          (drink)="drink()"
          (closed)="stow()"
        />
      }
      @if (leaving()) {
        <div class="over">
          <div class="win stack" role="dialog" aria-label="Salir">
            <h1>¿Salir?</h1>
            @if (trial()) {
              <p>Tendrás que empezar el examen desde la primera ronda.</p>
              <button class="btn block" (click)="end('salir')">Dejar el examen</button>
            } @else {
              <p>Puedes seguir más tarde desde el principio de este piso.</p>
              <button class="btn block" (click)="end('guardar')">Guardar y salir</button>
            }
            <button class="btn ghost block" (click)="leaving.set(false)">Seguir luchando</button>
            @if (!trial()) {
              <button class="quit" (click)="end('salir')">Terminar la subida</button>
            }
          </div>
        </div>
      }
      <div class="veil" [class.on]="veil()"></div>
    </div>
  `,
  styleUrls: ['./delve.css', './combat.css', './arena.css'],
  styles: `
    .storey {
      font-size: 1.5rem;
      line-height: 1;
      transform: skewX(-8deg);
      text-shadow: 3px 3px 0 #05060f;
    }
  `,
})
export class Climb extends Arena implements AfterViewInit, OnDestroy {
  readonly from = input.required<number>();
  readonly trial = input(false);
  readonly over = output<'repetir' | 'salir' | 'guardar' | 'tema' | 'trono'>();

  protected readonly LAWS = LAWS;
  protected laws = this.game.laws() as readonly (keyof typeof LAWS)[];
  protected fasting = false;
  protected place = '';
  protected readonly floor = signal(1);
  /** The way up is open. */
  protected readonly open = signal(false);
  protected readonly act = signal<Act | null>(null);
  protected readonly found = signal<{ loot: Loot; overflow: number } | null>(null);
  protected readonly leaving = signal(false);
  protected readonly theme = computed(() => (this.trial() ? 5 : themeOf(this.floor())));

  protected readonly map = hall();
  protected readonly ground = groundOf(this.map, () => false);
  protected readonly body = new Body({ ...this.map.exit }, this.ground);
  protected readonly bands = new Map<string, Band>();
  private world!: DungeonWorld;
  private waves: Encounter[] = [];
  private wave = 0;
  private clock = 0;
  private frames = 0;
  private mark?: Mesh<PlaneGeometry, MeshBasicMaterial>;
  private sheet = document.createElement('canvas');

  ngAfterViewInit() {
    this.floor.set(this.from());
    if (this.trial()) this.laws = [];
    this.fasting = this.laws.includes('ayuno');
    this.place = this.trial() ? 'Tres rondas, sin ayuda' : DUNGEONS[this.theme()].name;
    const s = (this.stage = new Stage(this.canvas().nativeElement, { open: true }));
    s.camera.fov = 44;
    s.camera.updateProjectionMatrix();
    this.world = new DungeonWorld(s, this.map, this.theme(), 977 + this.theme());
    this.emblem();
    this.face = Math.PI;
    this.begin();
    this.fight.laws = new Set(this.laws);
    warmUp(s);
    this.rehearse();
    this.enter();
    this.frame3(1);
    s.onFrame = (dt) => this.frame(dt);
  }

  /* ---------- floors ---------- */
  /** On a floor, just arrived. */
  private enter() {
    const n = this.floor();
    this.waves = this.trial() ? exam() : floorOf(n, this.laws, randomSeed());
    this.wave = 0;
    this.open.set(false);
    this.world.setPortal(false);
    this.number(this.trial() ? 'S' : String(n));
    this.summon();
    const lord = !this.trial() && isLord(n);
    const c = THEMES[this.theme()].lamp;
    this.later(450, () => {
      if (this.trial()) this.say(ROUNDS[0], c, 'Nadie va a ayudarte');
      else if (lord) this.say(this.waves[0].title, '#ff4f6d', `Señor del piso ${n}`);
      else this.say(`Piso ${n}`, c, n === this.from() ? this.reminder() : undefined);
    });
  }
  private reminder() {
    return this.laws.map((l) => LAWS[l].name).join(' y ');
  }
  /** The next ones to come. Their figures are made one per frame. */
  private summon() {
    const enc = this.waves[this.wave];
    const { x, z } = this.map.rooms[0];
    // They come where the hunter is not.
    const far = this.at.z > z ? -1 : 1;
    this.bands.set(`${this.floor()}.${this.wave}`, {
      enc,
      actors: [],
      foes: [],
      x,
      z: z + far * (this.wave ? 2.6 : 2),
      face: far < 0 ? 0 : Math.PI,
      state: 'calma',
      gone: 0,
    });
  }
  protected override beside(b: Band, k: number) {
    const n = b.enc.foes.length;
    const at = (k - (n - 1) / 2) * 2.1;
    return { x: b.x + at, z: b.z + Math.abs(at) * 0.35 * Math.cos(b.face) };
  }
  private raise() {
    const [key, b] = [...this.bands].find(([, b]) => b.actors.length < b.enc.foes.length) ?? [];
    if (!key || !b) return;
    const k = b.actors.length;
    const f = b.enc.foes[k];
    if (!drawn(f.monster!, f.boss)) return;
    const a = buildMonster(f.monster!, f.boss);
    this.settle(a, f.boss ? 3.4 : 1.8);
    const at = this.beside(b, k);
    a.root.position.set(at.x, 0, at.z);
    a.root.rotation.y = b.face;
    this.stage.scene.add(a.root);
    b.actors.push(a);
    const p = this.spot3(at, 0.05);
    this.stage.pillar(p, THEMES[this.theme()].lamp, f.boss ? 1.8 : 0.9);
    this.stage.shockwave(p, THEMES[this.theme()].lamp, f.boss ? 2.4 : 1);
    sound.fx('portal', { k: f.boss ? 1 : 0.6, rate: f.boss ? 0.8 : 1.4 });
    if (b.actors.length < b.enc.foes.length) return;
    b.foes = this.fight.add(
      key,
      b.enc,
      b.actors.map((_, i) => this.beside(b, i)),
    );
    b.foes.forEach((r) => (r.face = b.face));
    this.later(this.wave ? 500 : 1100, () => this.bands.get(key) === b && this.rouse(key, b));
  }
  protected override won() {
    if (++this.wave < this.waves.length) {
      this.later(900, () => {
        if (this.fight.down) return;
        this.summon();
        if (this.trial()) this.say(ROUNDS[this.wave], '#ffd257');
        else this.say('Vienen más', '#ff8a3c');
      });
      if (this.trial()) this.game.wounded(this.hp() + 0.3);
      return;
    }
    if (this.trial()) {
      this.caught = true;
      this.game.ascend();
      const p = this.spot3(this.at, 0.1);
      this.stage.pillar(p, '#ffd257', 2.4);
      this.stage.shockwave(p, '#ffd257', 4);
      sound.fx('legendario');
      this.say('Has superado el examen', '#ffd257', 'El trono espera un nombre');
      this.later(2600, () => this.over.emit('trono'));
      return;
    }
    const best = this.game.tower().best;
    const n = this.floor();
    const got = this.game.conquer(n);
    this.vitals();
    this.later(900, () => {
      this.open.set(true);
      this.world.setPortal(true);
      this.stage.pillar(this.spot3(this.map.portal, 0), '#ffd257', 1.6);
      sound.fx('logro');
      this.say(`Piso ${n} superado`, '#ffd257', n > best ? 'Nuevo récord' : undefined);
    });
    if (got) this.later(2100, () => this.found.set(got));
  }
  private goUp() {
    if (!this.open() || this.caught) return;
    this.caught = true;
    this.release();
    this.open.set(false);
    this.stage.pillar(this.spot3(this.at, 0), '#ffd257', 2);
    sound.fx('portal', { rate: 1.3 });
    this.later(260, () => this.veil.set(true));
    this.later(620, () => {
      const next = this.floor() + 1;
      this.game.climb(next);
      // Another part of the tower is another place.
      if (themeOf(next) !== this.theme()) return this.over.emit('tema');
      this.floor.set(next);
      for (const [k, b] of this.bands) this.bury(k, b);
      this.souls.forEach((o) => (o.until = 0));
      this.at = { ...this.map.exit };
      this.face = Math.PI;
      this.stage.wipe();
      this.enter();
      this.frame3(1);
      this.caught = false;
      this.veil.set(false);
    });
  }
  private bury(key: string, b: Band) {
    b.actors.forEach((a) => a.dispose());
    this.fight.remove(key);
    this.bands.delete(key);
  }

  /** The number of the floor, drawn on it. */
  private emblem() {
    this.sheet.width = this.sheet.height = 512;
    const { x, z } = this.map.rooms[0];
    const m = new Mesh(
      new PlaneGeometry(6.4, 6.4),
      new MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 0.5, fog: false }),
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.012, z);
    this.stage.scene.add((this.mark = m));
  }
  private number(text: string) {
    const g = this.sheet.getContext('2d')!;
    g.clearRect(0, 0, 512, 512);
    g.strokeStyle = g.fillStyle = THEMES[this.theme()].lamp;
    for (const [r, w] of [
      [248, 5],
      [232, 2],
      [172, 3],
    ]) {
      g.lineWidth = w;
      g.beginPath();
      g.arc(256, 256, r, 0, 7);
      g.stroke();
    }
    for (let i = 0; i < 24; i++) {
      g.save();
      g.translate(256, 256);
      g.rotate((i / 24) * Math.PI * 2);
      g.fillRect(-2, -222, 4, i % 2 ? 18 : 38);
      g.restore();
    }
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `400 ${text.length > 2 ? 150 : 210}px ${getComputedStyle(document.body).getPropertyValue('--impact') || 'sans-serif'}`;
    g.fillText(text, 256, 268);
    const m = this.mark!.material;
    m.map?.dispose();
    m.map = new CanvasTexture(this.sheet);
    m.needsUpdate = true;
  }

  /* ---------- what the arena asks ---------- */
  protected respawn() {}
  protected apt() {
    return !!this.act();
  }
  protected handy() {
    const a = this.act();
    if (a) this.use(a);
    return !!a;
  }
  pause() {
    if (!this.busy()) this.leaving.set(true);
  }
  protected forget() {
    this.act.set(null);
  }
  protected override drink() {
    if (!this.fasting) super.drink();
  }
  /** The tower takes nothing from those who fall. */
  protected override lose() {
    if (!this.trial()) this.game.descend();
  }
  protected soil() {
    return { dust: '#8b84a6', bare: true, step: 'piedra' as const };
  }
  protected mood() {
    return MOOD;
  }
  protected busy() {
    return (
      this.caught ||
      this.fallen() ||
      this.leaving() ||
      this.satchel() ||
      !!this.found() ||
      !!this.game.levelUp()
    );
  }
  protected readonly keep = () => {};

  /* ---------- every frame ---------- */
  private frame(real: number) {
    const dt = this.tempo(real);
    if (this.frames++ === 2) this.veil.set(false);
    if (this.frames > 3 && !this.call()) this.raise();
    const busy = this.busy();
    this.steer(dt, busy);
    this.clash(dt, busy);
    for (const [k, b] of this.bands) {
      if (b.gone && performance.now() - b.gone > 1900) {
        this.bury(k, b);
        continue;
      }
      const r = b.foes.find((r) => r.hp > 0);
      if (r && b.state === 'caza') [b.x, b.z] = [r.x, r.z];
      this.parade(b, 0, busy, dt);
    }
    this.follow(dt);
    this.hero.update(dt);
    this.world.update(dt);
    if (this.mark) this.mark.rotation.z += dt * 0.03;
    this.frame3(1 - Math.exp(-real * 6));
    this.stage.camera.lookAt(this.stage.look);
    this.stage.camera.updateMatrixWorld();
    this.brawl()!.draw();
    this.clock += dt;
    if (this.clock > 0.1) {
      this.clock = 0;
      this.sense();
    }
  }
  /** The camera, from above and behind; it leans towards whom one is fighting. */
  private frame3(k: number) {
    const s = this.stage;
    const { x, z } = this.at;
    this.plant();
    const foe = this.rival();
    const k2 = !foe ? 0 : foe === this.fight.lock ? 0.4 : 0.28;
    const [cx, cz] = foe ? [x + (foe.x - x) * k2, z + (foe.z - z) * k2] : [x, z];
    const far = 11.8 + Math.max(0, 0.62 - s.camera.aspect) * 17;
    s.camera.position.lerp(new Vector3(cx, far * 0.72, cz + far * 0.72), k);
    s.look.lerp(new Vector3(cx, 0.8, cz - 0.7), k);
  }
  private sense() {
    const soul = this.feel();
    const w = this.wisp();
    const up = this.open() ? this.gap(this.map.portal) : 99;
    let act: Act | null = null;
    if (this.body.aloft || this.fight.active) act = null;
    else if (w) act = { kind: 'espiritu', w };
    else if (soul) act = { kind: 'alma', soul };
    else if (up < 2.4) act = { kind: 'subir' };
    const old = this.act();
    if (
      old?.kind !== act?.kind ||
      (act?.kind === 'alma' && old?.kind === 'alma' && old.soul !== act.soul)
    )
      this.act.set(act);
    // Standing on it is enough.
    if (up < 0.75 && !this.busy()) this.goUp();
  }

  /* ---------- actions ---------- */
  protected look(a: Act) {
    if (a.kind === 'alma') return this.soulLook();
    if (a.kind === 'espiritu') return { icon: 'spirit', label: 'Capturar' };
    return { icon: 'up', label: 'Subir' };
  }
  protected use(a: Act) {
    if (this.busy()) return;
    if (a.kind === 'espiritu') return this.capture(a.w);
    if (a.kind === 'subir') return this.goUp();
    this.unshape();
    this.raiseSoul(a.soul);
  }
  protected end(how: 'repetir' | 'salir' | 'guardar') {
    this.caught = true;
    this.over.emit(how);
  }

  ngOnDestroy() {
    this.quit();
    this.world?.dispose();
    this.mark?.material.map?.dispose();
    this.stage?.dispose();
  }
}
