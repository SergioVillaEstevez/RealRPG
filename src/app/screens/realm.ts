import {
  AfterViewInit,
  Component,
  computed,
  ElementRef,
  inject,
  OnDestroy,
  signal,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import { Color, IcosahedronGeometry, Mesh, MeshBasicMaterial, Sprite, Vector3 } from 'three';
import { Actor, turn } from '../art/actor';
import { alarm, buildChest, shadow } from '../art/dungeon-world';
import { buildHunter } from '../art/hunter';
import { Rig } from '../art/kit';
import { bound, buildMount } from '../art/bound';
import { TONE } from '../art/kit';
import { LANDS } from '../art/lands';
import { FEET } from '../art/meadow';
import { level, Pulse, QUALITY } from '../art/quality';
import { casts } from '../art/shade';
import { buildMonster } from '../art/monsters';
import { chartOf, label, RealmWorld, SYMBOLS } from '../art/realm-world';
import { debris } from '../art/spells';
import { Stage } from '../art/stage';
import { buildTool, buildWings, edgeTrail, Tool, Wings } from '../art/tools';
import { CLASSES, RAID_LEVEL, RANK_COLORS, RANKS } from '../core/data';
import { Body, RUN, SPRINT, WALK } from '../core/motion';
import { canEnter, DUNGEONS } from '../core/dungeon';
import { GameService } from '../core/game.service';
import { felled, gathered, MATS } from '../core/craft';
import { Loot, MatId, Rank } from '../core/models';
import { mountOf } from '../core/mounts';
import { hourAt, isNight, WEATHER, weatherAt } from '../core/sky';
import {
  Chat,
  DIARY,
  doneOf,
  errandDay,
  errandsOn,
  Goal,
  lostSpot,
  needOf,
  PEOPLE,
  RIDDLES,
  stepOf,
  taleOf,
} from '../core/tales';
import {
  At,
  Cache,
  caches,
  doorOf,
  GONE,
  heightAt,
  House,
  pages,
  plaza,
  Prop,
  propsNear,
  regionAt,
  roadGap,
  REGROW,
  REGIONS,
  Rift,
  rifts,
  Roamer,
  roamerFight,
  roamers,
  Site,
  siteKey,
  sites,
  Source,
  sources,
  stonesOf,
  stuffOf,
  SPAN,
  TOWNS,
  townAt,
  UNIQUES,
  WATER,
  wander,
} from '../core/realm';
import { randomSeed, Rng } from '../core/rng';
import { chestLoot, randomHunter, rollItem } from '../core/rules';
import { Icon } from '../ui/icon';
import { LootList } from '../ui/loot-list';
import { Gear } from './gear';
import { Journal } from './journal';
import { Skills } from './skills';
import { Stable } from './stable';

/** Metres at which monsters are built, and at which they are forgotten. */
const NEAR = 40;
const FAR = 62;

interface Beast {
  g: Roamer;
  actors: Actor[];
  tag?: Sprite;
  x: number;
  z: number;
  face: number;
  state: 'calma' | 'caza' | 'vuelta';
  goal: At;
  wait: number;
  daze: number;
}
interface Person extends At {
  name: string;
  lines: string[];
  town: number;
  actor?: Actor;
  tag?: Sprite;
  /** Sign over the head: something to ask or to say. */
  sign?: { kind: string; s: Sprite };
  rank?: Rank;
}
type Act =
  | { kind: 'fuente'; source: Source }
  | { kind: 'talar'; prop: Prop }
  | { kind: 'pagina'; page: number }
  | { kind: 'mirador' | 'tablilla' | 'cueva'; site: Site }
  | { kind: 'piedra'; site: Site; stone: number }
  | { kind: 'brecha'; rift: Rift }
  | { kind: 'cofre'; chest: Cache }
  | { kind: 'tienda'; house: House; town: number }
  | { kind: 'hablar'; who: Person }
  | { kind: 'cristal' };

const PUFF = new IcosahedronGeometry(1, 1);
const ZOOM = 'realrpg.zoom';
function zoomKept(): number {
  const z = Number(localStorage.getItem(ZOOM));
  return z >= 0.6 && z <= 1.8 ? z : 1;
}
const keepZoom = (z: number) => localStorage.setItem(ZOOM, z.toFixed(2));

let chart: HTMLCanvasElement | undefined;
const CHART = 768;

/** The virtual world: walking from town to town, hunting, and looking for rifts. */
@Component({
  selector: 'app-realm',
  imports: [Gear, Icon, Journal, LootList, Skills, Stable],
  template: `
    <div class="screen">
      <div
        class="scene"
        (pointerdown)="aim($event, true)"
        (pointermove)="aim($event)"
        (pointerup)="drop($event)"
        (pointercancel)="drop($event)"
      >
        <canvas #c></canvas>
      </div>

      <header>
        <div class="grow">
          <p class="row">
            <span class="rank" [style.--rc]="colors[region()]">{{ ranks[region()] }}</span>
            <b class="impact name">{{ place() }}</b>
          </p>
          <div class="row life">
            <div class="bar hp grow"><i [style.transform]="'scaleX(' + hp() + ')'"></i></div>
            <span class="num small">{{ life() }}</span>
          </div>
          <div class="breath" [class.full]="breath() >= 1" [class.spent]="winded()">
            <i [style.transform]="'scaleX(' + breath() + ')'"></i>
          </div>
          <p class="goal small">
            <app-icon [name]="sky().icon" [size]="18" /><span>{{ sky().text }}</span>
          </p>
          @if (quest(); as q) {
            <button class="goal small quest" (click)="show('diario')">
              <app-icon
                [name]="q.turn === null ? 'scroll' : 'up'"
                [size]="18"
                [style.transform]="q.turn === null ? '' : 'rotate(' + q.turn + 'rad)'"
              />
              <span>{{ q.text }}</span>
            </button>
          }
          @if (lead(); as l) {
            <p class="goal small">
              <app-icon name="up" [size]="18" [style.transform]="'rotate(' + l.turn + 'rad)'" />
              <span
                >Brecha <b [style.color]="colors[l.rank]">{{ ranks[l.rank] }}</b> a
                {{ l.far }} m</span
              >
            </p>
          }
        </div>
        <button class="map" (click)="atlas.set(true)" aria-label="Abrir el mapa del mundo">
          <canvas #m width="208" height="208"></canvas>
        </button>
      </header>
      <div class="tools">
        <button (click)="show('equipo')" aria-label="Menú: equipo, habilidades, monturas y diario">
          <app-icon name="menu" />
        </button>
        <button
          class="mount"
          [class.on]="mounted()"
          (click)="saddle()"
          [attr.aria-label]="mounted() ? 'Bajar de la montura' : 'Llamar a la montura'"
        >
          <app-icon name="paw" />
        </button>
        <button (click)="game.sip()" [disabled]="!potions() || hp() >= 1" aria-label="Beber poción">
          <app-icon name="potion" /><b class="num">{{ potions() }}</b>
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
          <app-icon [name]="look(a).icon" [size]="34" /><span>{{ look(a).label }}</span>
        </button>
      } @else {
        <button
          class="act"
          [class.near]="prey()"
          (pointerdown)="strike()"
          (keydown.enter)="strike()"
        >
          <app-icon name="sword" [size]="34" /><span>Atacar</span>
        </button>
      }

      <button class="move jump" (pointerdown)="jump()" [class.on]="aloft()">
        <app-icon [name]="aloft() ? 'wing' : 'jump'" [size]="26" />
        <span>{{ aloft() ? 'Planear' : 'Saltar' }}</span>
      </button>
      <button
        class="move dash"
        [class.on]="running()"
        [disabled]="winded()"
        (pointerdown)="dodge(true)"
        (pointerup)="dodge(false)"
        (pointercancel)="dodge(false)"
        (pointerleave)="dodge(false)"
        [attr.aria-label]="mounted() ? 'Galopar' : 'Rodar; si lo mantienes, correr más'"
      >
        <app-icon name="dodge" [size]="26" />
        <span>{{ mounted() ? 'Galope' : 'Rodar' }}</span>
      </button>

      @if (talk(); as t) {
        <div class="talk win" role="dialog" [attr.aria-label]="t.who.name" (click)="listen()">
          <p class="impact">{{ t.who.name }}</p>
          <p>{{ t.chat.lines[t.line] }}</p>
          @if (t.line < t.chat.lines.length - 1) {
            <button class="btn slim">Sigue</button>
          } @else if (t.chat.kind === 'pide') {
            <div class="row end">
              <button class="btn ghost slim" (click)="listen(false); $event.stopPropagation()">
                Ahora no
              </button>
              <button class="btn slim">Lo haré</button>
            </div>
          } @else {
            <button class="btn slim">
              {{
                t.chat.kind === 'paga'
                  ? 'Cobrar'
                  : t.chat.kind === 'nada'
                    ? 'Hasta luego'
                    : 'De acuerdo'
              }}
            </button>
          }
        </div>
      }

      @if (gate(); as g) {
        <div class="over">
          <div class="win stack" role="dialog" aria-label="Brecha">
            <h1>{{ cave(g) ? 'Cueva escondida' : 'Brecha de rango ' + ranks[g.rank] }}</h1>
            <p class="impact" [style.color]="colors[g.rank]">{{ dungeons[g.rank].name }}</p>
            <p class="dim">{{ dungeons[g.rank].text }}</p>
            @if (!allowed(g)) {
              <p>Te rechaza. Vuelve cuando seas nivel {{ levels[g.rank] - 3 }}.</p>
            } @else {
              @if (halfway(g)) {
                <p style="color: var(--gold)">
                  Tienes otra mazmorra a medias. Si entras aquí, la pierdes.
                </p>
              }
              <p class="dim small">
                {{
                  cave(g)
                    ? 'No sale en el mapa. Se vuelve a llenar cada día.'
                    : 'Se cierra en ' + minutes(g) + ' min. Dentro no corre el tiempo.'
                }}
              </p>
              <button class="btn block" (click)="enter(g)">
                {{ game.run()?.rift?.key === g.key ? 'Seguir dentro' : 'Entrar' }}
              </button>
            }
            <button class="btn ghost block" (click)="gate.set(null)">Ahora no</button>
          </div>
        </div>
      }

      @if (found(); as f) {
        <div class="over">
          <div class="win stack" role="dialog" aria-label="Cofre">
            <h1>{{ f.title }}</h1>
            <app-loot [loot]="f.loot" />
            @if (f.overflow) {
              <p class="dim small">Mochila llena: lo que no cabía se ha convertido en esencia.</p>
            }
            <button class="btn block" (click)="found.set(null)">Recoger</button>
          </div>
        </div>
      }

      @if (note(); as n) {
        <div class="over" (click)="note.set(null)">
          <div class="paper" role="dialog" [attr.aria-label]="n.title">
            <h1>{{ n.title }}</h1>
            <p>{{ n.text }}</p>
            <p class="small">{{ n.more }}</p>
            <button class="btn block">Seguir</button>
          </div>
        </div>
      }

      @if (line(); as f) {
        <div class="fishing" (pointerdown)="pull()" role="button" aria-label="Tirar de la caña">
          <p class="impact">{{ f.word }}</p>
          <div class="reel">
            <i class="zone" [style.left.%]="f.zone - f.wide / 2" [style.width.%]="f.wide"></i>
            <i class="cork" [style.left.%]="f.at"></i>
          </div>
          <p>Toca cuando el corcho esté en lo verde. {{ f.hits }} de 3</p>
        </div>
      }

      @if (menu(); as m) {
        <div class="menu">
          @switch (m) {
            @case ('equipo') {
              <app-gear />
            }
            @case ('habilidades') {
              <app-skills />
            }
            @case ('monturas') {
              <app-stable />
            }
            @default {
              <app-journal />
            }
          }
          <nav>
            @for (t of tabs; track t.id) {
              <button [class.on]="m === t.id" (click)="menu.set(t.id)">
                <app-icon [name]="t.icon" /><span>{{ t.name }}</span>
              </button>
            }
            <button class="shut" (click)="shut()">
              <app-icon name="close" /><span>Volver</span>
            </button>
          </nav>
        </div>
      }

      @if (atlas()) {
        <div class="over">
          <div class="win stack atlas" role="dialog" aria-label="Mapa del mundo">
            <div class="row between">
              <h1>Mapa del mundo</h1>
              <button class="closer" (click)="atlas.set(false)" aria-label="Cerrar">
                <app-icon name="close" />
              </button>
            </div>
            <div class="sheet-map">
              <img [src]="picture()" alt="" />
              @for (s of marked(); track s.key) {
                <span
                  class="pin site"
                  [style]="pin(s)"
                  [class.done]="s.done"
                  [attr.aria-label]="s.name"
                  ><app-icon [name]="s.icon" [size]="16"
                /></span>
              }
              @for (r of charted(); track r.key) {
                <i class="pin rift" [style]="pin(r)" [style.--c]="colors[r.rank]"></i>
              }
              @for (u of legends(); track u.name) {
                <span class="pin beast" [style]="pin(u)" [attr.aria-label]="u.name"
                  ><app-icon name="skull" [size]="16"
                /></span>
              }
              <i class="pin me" [style]="pin(at)"></i>
              @for (t of towns; track t.name; let i = $index) {
                <button
                  class="pin town"
                  [style]="pin(t)"
                  [disabled]="!known().includes(i)"
                  (click)="travel(i)"
                >
                  <app-icon [name]="known().includes(i) ? 'gem' : 'lock'" [size]="16" />
                  <span>{{ t.name }}</span>
                </button>
              }
            </div>
            <p class="small">
              Toca una ciudad que ya conozcas para viajar a ella. Los puntos de color son brechas,
              las calaveras, monstruos únicos, y las estrellas, ruinas. Sube a la torre de cada
              región para ver lo que hay en ella.
            </p>
            <button class="btn ghost block" (click)="home()">Salir del mundo virtual</button>
          </div>
        </div>
      }
      <div class="veil" [class.on]="veil()"></div>
    </div>
  `,
  styleUrls: ['./delve.css', './realm.css'],
})
export class Realm implements AfterViewInit, OnDestroy {
  protected readonly game = inject(GameService);
  private readonly router = inject(Router);
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('c');
  private readonly mini = viewChild.required<ElementRef<HTMLCanvasElement>>('m');

  protected readonly ranks = RANKS;
  protected readonly colors = RANK_COLORS;
  protected readonly levels = RAID_LEVEL;
  protected readonly dungeons = DUNGEONS;
  protected readonly towns = TOWNS;
  protected readonly known = computed(() => this.game.realm().towns);
  protected readonly hp = computed(() => this.game.save()?.hp ?? 1);
  protected readonly life = computed(() =>
    Math.ceil(this.hp() * (this.game.derived()?.hp ?? 1)).toLocaleString('es'),
  );
  protected readonly potions = computed(() => this.game.save()?.potions ?? 0);
  protected readonly region = signal<Rank>(0);
  protected readonly place = signal('');
  protected readonly lead = signal<{ rank: Rank; far: number; turn: number } | null>(null);
  protected readonly banner = signal<{ text: string; color: string; more?: string } | null>(null);
  protected readonly knob = signal({ x: 0, y: 0 });
  protected readonly act = signal<Act | null>(null);
  protected readonly prey = signal(false);
  protected readonly found = signal<{ title: string; loot: Loot; overflow: number } | null>(null);
  protected readonly gate = signal<Rift | null>(null);
  protected readonly talk = signal<{ who: Person; chat: Chat; line: number } | null>(null);
  protected readonly atlas = signal(false);
  protected readonly note = signal<{ title: string; text: string; more: string } | null>(null);
  protected readonly menu = signal<string | null>(null);
  protected readonly tabs = [
    { id: 'equipo', icon: 'bag', name: 'Equipo' },
    { id: 'habilidades', icon: 'tree', name: 'Poderes' },
    { id: 'monturas', icon: 'paw', name: 'Monturas' },
    { id: 'diario', icon: 'book', name: 'Diario' },
  ];
  protected readonly mounted = signal(false);
  protected readonly sky = signal({ icon: 'sun', text: '' });
  protected readonly quest = signal<{ text: string; turn: number | null } | null>(null);
  /** The line in the water: cork, green zone and pulls that worked. */
  protected readonly line = signal<{
    source: Source;
    at: number;
    zone: number;
    wide: number;
    hits: number;
    word: string;
  } | null>(null);
  private readonly finds = computed(() => new Set(this.game.save()?.finds));
  /** Regions one can see on the map: the first, and those with their tower climbed. */
  private readonly seen = computed(() => REGIONS.map((_, i) => !i || this.finds().has('m' + i)));
  protected readonly charted = computed(() => this.open().filter((r) => this.seen()[r.rank]));
  protected readonly marked = computed(() =>
    sites()
      .filter((s) => s.kind === 'mirador' || (s.kind === 'ruina' && this.seen()[s.rank]))
      .map((s) => ({
        ...s,
        key: siteKey(s),
        icon: s.kind === 'mirador' ? 'tower' : 'star',
        name: s.kind === 'mirador' ? 'Mirador' : 'Ruina',
        done: this.finds().has(siteKey(s)),
      })),
  );
  protected readonly open = signal<Rift[]>([]);
  protected readonly legends = computed(() => {
    const used = this.game.save()?.used ?? {};
    return UNIQUES.filter((u, i) => this.seen()[u.rank] && !(used[`ru:${i}`] > Date.now()));
  });
  protected readonly veil = signal(true);

  private stage!: Stage;
  private world!: RealmWorld;
  private hero!: Actor;
  private readonly beasts = new Map<string, Beast>();
  /** Figures of monsters left behind, ready for the next ones. */
  private readonly spare = new Map<string, Actor[]>();
  private readonly people: Person[] = TOWNS.flatMap((t, town) =>
    t.folk.map((f) => ({ ...f, town })),
  );
  private readonly chests = new Map<string, { c: Cache; rig: Rig; halo: Mesh; open: number }>();
  private mount?: { id: string; a: Actor };
  /** Shadows or beasts that follow on foot. */
  private readonly pack = this.game
    .squad()
    .map((s) => ({ s, x: 0, z: 0, face: 0, a: null as Actor | null }));
  private near: Source[] = [];
  /** Stones touched in the ruin at hand. */
  private touched: { key: string; list: number[] } = { key: '', list: [] };
  /** Looking around from a tower. */
  private flight: { t: number; site: Site } | null = null;
  private fishing = 0;
  private dark = isNight(Date.now());
  private marks: { s: Sprite; t: number }[] = [];
  private readonly body = new Body({ x: this.game.realm().x, z: this.game.realm().z });
  protected get at(): At {
    return this.body.at;
  }
  protected set at(p: At) {
    this.body.place(p);
  }
  private face = this.game.realm().face;
  /** Where the camera looks from. */
  private yaw = this.face + Math.PI;
  private pitch = 0.2;
  protected gaze: { x: number; y: number; id: number } | null = null;
  /** Fingers on the view: two of them bring the camera near or far. */
  private readonly fingers = new Map<number, { x: number; y: number }>();
  private zoom = zoomKept();
  /** Seconds since the view was last moved by hand. */
  private idle = 9;
  private dash = false;
  /** Smoothed distance and width of the view. */
  private lens = { far: 6, fov: 48 };
  private wings?: Wings;
  private readonly blobs = new WeakMap<Actor, Mesh>();
  private readonly pulse = new Pulse();
  private beatAt = 0;
  private dt = 0.016;
  private steps = 0;
  protected readonly breath = signal(1);
  protected readonly winded = signal(false);
  protected readonly aloft = signal(false);
  protected readonly running = signal(false);
  private stick: { x: number; y: number } | null = null;
  private readonly keys = new Set<string>();
  private spot = '';
  private clock = 0;
  private slow = 9;
  private saved = 0;
  private frames = 0;
  private caught = false;
  private readonly timers = new Set<ReturnType<typeof setTimeout>>();

  ngAfterViewInit() {
    this.game.setMode('virtual');
    const save = this.game.save()!;
    const s = (this.stage = new Stage(this.canvas().nativeElement, { open: true, bloom: 0.22 }));
    s.camera.fov = 48;
    this.world = new RealmWorld(s, this.at);
    this.hero = buildHunter(save.hero, save.equip);
    this.settle(this.hero, 1.5);
    s.scene.add(this.hero.root);
    this.edge();
    chart ??= chartOf(CHART);
    this.wings = buildWings(save.hero.look.aura);
    s.beforeDraw = () => this.world.shine(this.dt, this.treading(), this.at);
    this.pose(1);
    s.onFrame = (dt) => this.frame(dt);
    this.canvas().nativeElement.parentElement!.addEventListener('wheel', this.wheel, {
      passive: false,
    });
    addEventListener('keydown', this.key);
    addEventListener('keyup', this.key);
    addEventListener('pagehide', this.keep);
  }

  /* ---------- every frame ---------- */
  private busy() {
    return (
      !!this.note() ||
      !!this.line() ||
      !!this.menu() ||
      !!this.flight ||
      this.caught ||
      !!this.found() ||
      !!this.gate() ||
      !!this.talk() ||
      this.atlas()
    );
  }
  /** Ties a figure to the ground: a dark spot below and, if the phone can, its own shadow. */
  private settle(a: Actor, size: number) {
    const spot = shadow(size);
    a.root.add(spot);
    this.blobs.set(a, spot);
    casts(a.root, a.rig.skin.ink);
    a.rig.skin.u.uShade.value = Math.max(2.3, a.height * 1.35);
    if (QUALITY[level()].shadow) (spot.material as MeshBasicMaterial).opacity = 0.5;
  }
  /** Whose feet bend the grass: the hunter and those closest. */
  private treading(): [number, number, number, number][] {
    const { x, z } = this.at;
    const near = [
      ...this.pack.filter((p) => p.a?.root.visible),
      ...[...this.beasts.values()].filter((b) => b.actors.length && this.gap(b) < 18),
    ].sort((a, b) => this.gap(a) - this.gap(b));
    return [
      [x, z, this.mounted() ? 1.5 : 1, Math.max(0, 1 - this.body.high * 1.4)],
      ...near.slice(0, FEET - 1).map((p) => [p.x, p.z, 1, 1] as [number, number, number, number]),
    ];
  }
  private frame(dt: number) {
    this.dt = dt;
    const now = performance.now();
    // The first seconds, while everything is being built, do not count.
    if (this.frames > 150 && this.pulse.beat(now - this.beatAt)) this.world.tune();
    this.beatAt = now;
    if (this.frames++ === 3) this.veil.set(false);
    const busy = this.busy();
    this.walk(dt, busy);
    this.slow += dt;
    if (this.slow > 0.8) {
      this.slow = 0;
      this.survey();
    }
    // One heavy thing per frame: a town, a monster or a person.
    const made = this.frames > 4 && this.raise();
    for (const b of this.beasts.values()) this.think(b, dt, busy);
    this.follow(dt);
    this.fish(dt);
    for (const p of this.people) {
      if (!p.actor) continue;
      const far = this.gap(p);
      p.actor.root.visible = far < 45;
      if (far > 45) continue;
      const to = far < 5 ? Math.atan2(this.at.x - p.x, this.at.z - p.z) : 0;
      if (far < 5) p.actor.root.rotation.y = turn(p.actor.root.rotation.y, to, dt * 5);
      p.actor.update(dt);
      // Names keep a similar size on screen, near or far.
      const eye = this.stage.camera.position.distanceTo(p.actor.root.position);
      p.tag!.scale.setScalar(2.1 * Math.max(0.2, Math.min(1, eye / 9)));
      p.sign?.s.position.setY(2.75 + Math.sin(performance.now() / 260) * 0.08);
    }
    for (const c of this.chests.values()) {
      const shut = !this.used(c.c.key);
      c.open += ((shut ? 0 : 1) - c.open) * Math.min(1, dt * 7);
      c.rig.bones['lid'].rotation.x = -1.9 * c.open;
      c.halo.visible = shut;
    }
    this.hero.update(dt);
    this.world.update(dt, this.at, this.frames > 1 && !made);
    this.pose(1 - Math.exp(-dt * 9));
    this.marks = this.marks.filter((m) => {
      m.t += dt;
      m.s.position.y += dt * 0.5;
      if (m.t < 0.9) return true;
      m.s.removeFromParent();
      m.s.material.map?.dispose();
      m.s.material.dispose();
      return false;
    });
    this.clock += dt;
    if (this.clock > 0.1) {
      this.clock = 0;
      this.sense();
      this.draw();
    }
    this.saved += dt;
    if (this.saved > 15 && !busy) this.keep();
  }
  private pose(k: number) {
    const s = this.stage;
    const { x, z } = this.at;
    const { y, speed } = this.body;
    this.hero.root.position.set(x, y, z);
    this.hero.root.rotation.y = this.face;
    // The spot stays on the ground when the feet leave it.
    const high = this.body.high;
    const spot = this.blobs.get(this.hero);
    spot?.position.setY(0.015 - high);
    spot?.scale.setScalar(1 / (1 + high * 0.25));
    if (this.mount && this.mounted()) {
      const [up, on] = mountOf(this.game.save()!).seat;
      this.mount.a.root.position.set(x, y, z);
      this.mount.a.root.rotation.y = this.face;
      this.hero.root.position.set(
        x + Math.sin(this.face) * on,
        y + up - 0.92,
        z + Math.cos(this.face) * on,
      );
    }
    if (this.flight) return this.fly(k);
    const { sprinting, gliding } = this.body;
    const riding = this.mounted();
    // Close and low when walking; it opens up with speed and in the air.
    const pace = Math.min(1, Math.max(0, (speed - WALK) / (SPRINT - WALK)));
    const foe = riding || gliding ? undefined : this.rival();
    const want =
      (5.1 + pace * 2 + (riding ? 2.6 : 0) + (gliding ? 2.2 : 0) + (foe ? 0.9 : 0)) * this.zoom +
      Math.max(0, 0.62 - s.camera.aspect) * 6;
    const slow = 1 - Math.exp(-this.dt * 2.6);
    this.lens.far += (want - this.lens.far) * (k === 1 ? 1 : slow);
    const fov = 47 + pace * 5 + (sprinting ? 4 : 0) + (gliding ? 5 : 0);
    if (Math.abs(fov - this.lens.fov) > 0.05 || k === 1) {
      this.lens.fov += (fov - this.lens.fov) * (k === 1 ? 1 : slow);
      s.camera.fov = this.lens.fov;
      s.camera.updateProjectionMatrix();
    }
    const most = this.lens.far;
    const spotAt = (pitch: number, d: number) =>
      new Vector3(
        x + Math.sin(this.yaw) * Math.cos(pitch) * d,
        y + 1.45 + Math.sin(pitch) * d,
        z + Math.cos(this.yaw) * Math.cos(pitch) * d,
      );
    // How far back it can go before a house or a wall gets between.
    const room = (pitch: number) => {
      let d = 0.4;
      while (d < most && !this.solid(spotAt(pitch, d + 0.4))) d += 0.4;
      return Math.min(d, most);
    };
    let pitch = this.pitch;
    let far = room(pitch);
    // With little room it looks from higher up.
    for (let p = pitch + 0.1; far < Math.min(4.2, most) && p < 1.45; p += 0.1) {
      const d = room(p);
      if (d > far + 0.3) [far, pitch] = [d, p];
    }
    if (far < 1.5) [far, pitch] = [6, 1];
    const c = spotAt(pitch, far);
    c.y = Math.max(c.y, heightAt(c.x, c.z) + 0.6);
    s.camera.position.lerp(c, k);
    const look = new Vector3(x, y + (riding ? 2.1 : 1.35), z);
    // Looks a little ahead of the way, or between the hunter and the foe.
    if (foe) look.lerp(new Vector3(foe.x, heightAt(foe.x, foe.z) + 1.3, foe.z), 0.3);
    else look.add(new Vector3(this.body.vx, 0, this.body.vz).multiplyScalar(0.1));
    s.look.lerp(look, Math.min(1, k * 1.3));
  }
  /** The monster at hand that is after us, or that we are facing. */
  private rival(): Beast | undefined {
    return [...this.beasts.values()]
      .filter((b) => b.actors.length && this.gap(b) < (b.state === 'caza' ? 11 : 5.5))
      .sort((a, b) => this.gap(a) - this.gap(b))[0];
  }
  /** A turn around the land from the top of a tower. */
  private fly(k: number) {
    const { t, site } = this.flight!;
    const y = heightAt(site.x, site.z);
    const a = this.yaw + (t / 5.5) * Math.PI * 1.6;
    const up = 20 + Math.min(1, t / 2) * 16;
    const s = this.stage;
    s.camera.position.lerp(
      new Vector3(site.x + Math.sin(a) * 17, y + up, site.z + Math.cos(a) * 17),
      Math.min(1, k * 0.35),
    );
    s.look.lerp(
      new Vector3(site.x - Math.sin(a) * 30, y + 4, site.z - Math.cos(a) * 30),
      Math.min(1, k * 0.35),
    );
  }
  /** Whether a point is inside a building of a town, with a little margin. */
  private solid(p: Vector3) {
    const t = TOWNS[townAt(p.x, p.z, 4)];
    if (!t) return false;
    const [dx, dz] = [p.x - t.x, p.z - t.z];
    const r = Math.hypot(dx, dz);
    if (r < 1.5 && p.y < (r < 1 ? 4 : 1)) return true;
    if (Math.abs(r - t.r) < 1.7 && p.y < 6.2) {
      const off = Math.min(
        ...t.gates.map((g) => {
          const a = Math.atan2(dx, dz) - g;
          return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) * t.r;
        }),
      );
      if (off > 1.9 && off < 4.8) return true;
      if (off > 2 && p.y < 3.5 && Math.abs(r - t.r) < 0.75) return true;
    }
    return t.houses.some((h) => {
      const [ox, oz] = [p.x - h.x, p.z - h.z];
      if (h.kind === 'torre') return Math.hypot(ox, oz) < 3.6 && p.y < 26;
      const [c, s] = [Math.cos(h.face), Math.sin(h.face)];
      const [ax, az] = [Math.abs(ox * c - oz * s), ox * s + oz * c];
      const tall = h.kind === 'taberna' ? 3.5 : 2.5;
      // At the door of a shop the awning is overhead, and does not count.
      const under = Math.hypot(this.at.x - doorOf(h).x, this.at.z - doorOf(h).z) < 2.2;
      if (p.y > tall + 2.6) return false;
      if (p.y > tall - 0.3) return ax < h.w * 1.22 + 0.2 && Math.abs(az) < h.d * 1.3 + 0.2;
      const porch = h.kind !== 'casa' && p.y > 1.8 && !under ? 1.25 : 0.12;
      return ax < h.w * 1.04 + 0.12 && az > -h.d * 1.04 - 0.12 && az < h.d + porch;
    });
  }
  private walk(dt: number, busy: boolean) {
    let [x, y] = this.stick ? [this.stick.x, this.stick.y] : [0, 0];
    const on = (...k: string[]) => (k.some((c) => this.keys.has(c)) ? 1 : 0);
    x += on('d', 'arrowright') - on('a', 'arrowleft');
    y += on('s', 'arrowdown') - on('w', 'arrowup');
    const b = this.body;
    if (this.flight && (this.flight.t += dt) > 5.5) this.leave(this.flight.site);
    const mount = this.mounted() ? this.mount : undefined;
    const l = busy ? 0 : Math.hypot(x, y);
    const [c, s] = [Math.cos(this.yaw), Math.sin(this.yaw)];
    const n = Math.max(1, l);
    const keys = this.keys.size > 0;
    b.step(dt, {
      x: l ? (x * c + y * s) / n : 0,
      z: l ? (y * c - x * s) / n : 0,
      sprint: this.dash || on('shift') > 0 || (!keys && l > 1.3),
      mount: mount ? mountOf(this.game.save()!).speed : 0,
    });
    const v = b.speed;
    const before = this.face;
    if (v > 0.4 && !this.caught)
      this.face = turn(this.face, Math.atan2(b.vx, b.vz), dt * (b.gliding ? 3 : 11));
    // The camera drifts behind when walking to a side, so one thumb is enough.
    this.idle += this.gaze ? -this.idle : dt;
    if (!this.gaze && l > 0.15) {
      this.yaw -= (x / n) * dt * (0.7 + Math.min(1, v / RUN) * 0.45);
      if (this.idle > 2.5) this.pitch += (0.17 - this.pitch) * Math.min(1, dt * 0.5);
    }
    const foe = !busy && this.idle > 1.2 && !mount && !b.gliding ? this.rival() : undefined;
    if (foe?.state === 'caza') {
      const to = Math.atan2(this.at.x - foe.x, this.at.z - foe.z);
      this.yaw = turn(this.yaw, to, dt * 1.7);
    }

    const h = this.hero;
    const k = Math.min(1, dt * 10);
    h.walking += (Math.min(1, v / 1.4) - h.walking) * k;
    const run = Math.max(0, Math.min(1, (v - WALK) / (RUN - WALK)));
    const fast = Math.max(0, Math.min(1, (v - RUN) / (SPRINT - RUN)));
    h.gait ??= { phase: 0, run: 0 };
    h.gait.run += (run + fast - h.gait.run) * k;
    const old = h.gait.phase;
    // One turn is two steps; their length grows with speed, so that feet do not skate.
    h.gait.phase += (v * dt * Math.PI * 2) / (1.45 + run * 1.45 + fast * 0.7);
    const spin = Math.atan2(Math.sin(this.face - before), Math.cos(this.face - before)) / dt;
    const lean = Math.max(-0.3, Math.min(0.3, -spin * v * 0.014));
    h.lean += (lean - h.lean) * Math.min(1, dt * 7);
    h.air = !b.aloft ? null : b.gliding ? 'planea' : b.vy > 0 ? 'sube' : 'baja';
    this.trace(dt, Math.floor(old / Math.PI) !== Math.floor(h.gait.phase / Math.PI));
    if (!mount) return;
    mount.a.walking = h.walking;
    mount.a.pace = 0.75 + (v / RUN) * 0.35;
    mount.a.update(dt);
  }
  /** Wings, dust and grass that the hunter raises. */
  private trace(dt: number, step: boolean) {
    const b = this.body;
    const w = this.wings!;
    if (w.root.parent !== this.hero.rig.bones['torso']) this.hero.rig.bones['torso'].add(w.root);
    w.update(dt, b.gliding);
    const at = new Vector3(this.at.x, b.y + 0.12, this.at.z);
    const wet = heightAt(this.at.x, this.at.z) < WATER + 0.05;
    const dust = wet ? '#d9f4ff' : LANDS[this.region()].path;
    // In the grass there is no dust to raise.
    const bare = wet || roadGap(this.at.x, this.at.z) < 2.6;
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
      if (this.mounted() && f !== 'aterriza' && f !== 'golpe') continue;
      if (f === 'salta') {
        this.hero.play('leap');
        ring(4, 0.35);
      } else if (f === 'rueda') {
        this.hero.play('roll');
        ring(5, 0.45);
      } else if (f === 'frena') {
        this.hero.play('skid');
        ring(4, 0.5);
      } else if (f === 'planea') {
        this.hero.free();
        this.stage.burst(at, this.game.save()!.hero.look.aura, 18, 0.9);
      } else {
        const hard = f === 'golpe';
        if (!this.mounted() && (hard || b.speed < RUN * 0.6)) this.hero.play('land');
        ring(hard ? 9 : 4, hard ? 0.75 : 0.35);
        if (hard) {
          this.stage.shake = Math.max(this.stage.shake, 0.4);
          navigator.vibrate?.(25);
        }
      }
    }
    b.feats.length = 0;
  }
  /** A round cloud of dust that opens and fades. */
  private puff(at: Vector3, color: string, size: number, way?: number) {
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
  /** From the top of a tower one comes down on the wings. */
  private leave(s: Site) {
    this.flight = null;
    this.face = s.face;
    this.yaw = s.face + Math.PI;
    this.body.place({ x: s.x + Math.sin(s.face) * 3.6, z: s.z + Math.cos(s.face) * 3.6 }, 13.5);
    [this.body.vx, this.body.vz] = [Math.sin(s.face) * 6, Math.cos(s.face) * 6];
    this.body.jump();
    this.game.notify('Planeas: dirige con el mando', '#7fd4ff');
  }
  protected jump() {
    if (this.busy()) return;
    this.body.jump();
  }
  /** A tap rolls; holding it, one keeps on sprinting. */
  protected dodge(down: boolean) {
    this.dash = down && !this.busy();
    if (this.dash && !this.mounted()) this.body.dive(this.face);
  }
  /** The group trots behind, each in its place. */
  private follow(dt: number) {
    this.pack.forEach((p, i) => {
      if (!p.a) return;
      const show = !this.mounted();
      if (show !== p.a.root.visible) {
        p.a.root.visible = show;
        [p.x, p.z] = [this.at.x, this.at.z];
      }
      if (!show) return;
      const a = this.face + Math.PI + [1, -1, 1.5][i];
      const d = i === 2 ? 3.6 : 2;
      const [gx, gz] = [this.at.x + Math.sin(a) * d - p.x, this.at.z + Math.cos(a) * d - p.z];
      const far = Math.hypot(gx, gz);
      if (far > 16) [p.x, p.z] = [this.at.x, this.at.z];
      const go = far > 0.35 && this.gap(p) > 1.5;
      if (go) {
        const v = Math.min(far, dt * Math.min(9, 2 + far * 2.2)) / far;
        [p.x, p.z] = [p.x + gx * v, p.z + gz * v];
        p.face = turn(p.face, Math.atan2(gx, gz), dt * 8);
      }
      p.a.root.position.set(p.x, heightAt(p.x, p.z), p.z);
      p.a.root.rotation.y = p.face;
      p.a.walking += ((go ? 1 : 0) - p.a.walking) * Math.min(1, dt * 8);
      p.a.update(dt);
    });
  }
  private gap(p: At) {
    return Math.hypot(p.x - this.at.x, p.z - this.at.z);
  }
  private used(key: string) {
    return (this.game.save()?.used[key] ?? 0) > Date.now();
  }

  /** Who and what is around now. */
  private survey() {
    const now = Date.now();
    const list = roamers(this.at, FAR - 6, now).filter((g) => !this.used(g.key));
    for (const g of list) {
      // At dusk and dawn those in sight stay a while, instead of changing before one's eyes.
      const twin = g.unique === undefined && (g.night ? g.key.slice(0, -1) : g.key + 'n');
      const old = twin && this.beasts.get(twin);
      if (old && this.gap(old) < 30) continue;
      if (old) old.g = { ...old.g, until: 0 };
      if (!this.beasts.has(g.key))
        this.beasts.set(g.key, {
          g,
          actors: [],
          x: g.x,
          z: g.z,
          face: Math.random() * 6,
          state: 'calma',
          goal: { x: g.x, z: g.z },
          wait: Math.random() * 3,
          daze: this.frames < 5 ? 4 : 0,
        });
    }
    for (const [k, b] of this.beasts)
      if (this.gap(b) > FAR || !b.g.until || (this.used(k) && !this.caught)) {
        b.actors.forEach((a) => {
          a.root.visible = false;
          const id = b.g.monster + (b.g.unique === undefined ? '' : '*');
          const kept = this.spare.get(id) ?? [];
          if (kept.length < 2) this.spare.set(id, [...kept, a]);
          else a.dispose();
        });
        b.tag?.removeFromParent();
        this.beasts.delete(k);
        // Those of regions left behind are let go, so phones do not run out of memory.
        for (const [id, pool] of this.spare) {
          if ([...this.spare.values()].flat().length <= 8) break;
          pool.forEach((a) => a.dispose());
          this.spare.delete(id);
        }
      }
    const open = rifts(now).filter((r) => !this.used(r.key));
    this.open.set(open);
    this.world.setRifts(open);
    // What was cut down stays down until its time comes.
    const down = Object.keys(this.game.save()!.used).filter(
      (k) => k.startsWith('pr:') && this.used(k),
    );
    if (down.length !== GONE.size || down.some((k) => !GONE.has(k))) {
      GONE.clear();
      down.forEach((k) => GONE.add(k));
      this.world.replant();
    }
    this.near = sources(this.at, 58, now).filter((s) => !this.used(s.key));
    this.world.setLitter(
      this.near,
      pages().flatMap((p, i) => (this.gap(p) < 60 && !this.finds().has('n' + i) ? [i] : [])),
    );
    for (const s of sites()) {
      if (s.kind !== 'ruina' || this.gap(s) > 60) continue;
      const key = siteKey(s);
      const solved = this.finds().has(key);
      this.world.light(
        s,
        solved ? [0, 1, 2, 3] : this.touched.key === key ? this.touched.list : [],
      );
    }
    this.neighbours();
    this.weather();
    for (const c of caches(this.at, 55, now)) {
      if (this.chests.has(c.key) || this.used(c.key)) continue;
      const rig = buildChest(c.rank > 2, RANK_COLORS[c.rank]);
      const y = heightAt(c.x, c.z);
      rig.root.position.set(c.x, y, c.z);
      rig.root.rotation.y = c.seed % 6;
      casts(rig.root, rig.skin.ink);
      rig.skin.u.uShade.value = 0.6;
      const halo = this.world.halo('#ffd98a', 2.6);
      halo.position.set(c.x, y + 0.12, c.z);
      this.stage.scene.add(rig.root, halo);
      this.chests.set(c.key, { c, rig, halo, open: 0 });
    }
    for (const [k, c] of this.chests)
      if (this.gap(c.c) > 70) {
        c.rig.dispose();
        c.halo.removeFromParent();
        this.chests.delete(k);
      }
  }
  /** People lost today come and go; everybody shows whether they want something. */
  private neighbours() {
    const day = errandDay();
    const save = this.game.save()!;
    for (const e of errandsOn(day)) {
      if (e.kind !== 'buscar') continue;
      const name = (e.goal as { who: string }).who;
      const here = this.people.findIndex((p) => p.name === name);
      const out = doneOf(save, e.id, day) === 0;
      if (out && here < 0)
        this.people.push({
          ...lostSpot(e, day),
          name,
          town: -1,
          rank: e.rank,
          lines: ['Estoy bien, de verdad.'],
        });
      if (!out && here >= 0 && this.gap(this.people[here]) > 20)
        this.people.splice(here, 1)[0].actor?.dispose();
    }
    for (const p of this.people) {
      if (!p.actor) continue;
      const { kind } = this.game.chat(p.name, p.lines);
      if (p.sign?.kind === kind) continue;
      p.sign?.s.removeFromParent();
      p.sign = undefined;
      if (kind === 'nada') continue;
      const s = label('!', kind === 'pide' ? '#6fd0ff' : '#ffd257', 1.1);
      p.actor.root.add(s);
      p.sign = { kind, s };
    }
  }
  private brewed(id: 'atk' | 'def' | 'ward', name: string) {
    const left = (this.game.save()!.brews?.[id] ?? 0) - Date.now();
    return left > 0 ? `. ${name} ${Math.ceil(left / 60_000)}\u00a0min` : '';
  }
  private weather() {
    const now = Date.now();
    const { kind, k } = weatherAt(this.region(), now);
    const h = hourAt(now);
    const dark = isNight(now);
    const part = dark ? 'Noche' : h < 9 ? 'Amanecer' : h > 17.5 ? 'Atardecer' : 'Día';
    this.sky.set({
      icon: dark ? 'moon' : 'sun',
      text:
        (k > 0.3 ? `${part}, ${WEATHER[kind].toLowerCase()}` : part) +
        this.brewed('atk', 'Furia') +
        this.brewed('def', 'Piedra') +
        this.brewed('ward', 'Escudo'),
    });
    if (dark === this.dark) return;
    this.dark = dark;
    this.say(
      dark ? 'Cae la noche' : 'Sale el sol',
      dark ? '#8fa6ff' : '#ffd257',
      dark ? 'Salen otros monstruos. Pegan más y dan más' : 'Los de la noche se esconden',
    );
  }

  /** Builds at most one figure. True when it did. */
  private raise(): boolean {
    const pal = this.pack.find((p) => !p.a);
    if (pal) {
      const a = (pal.a = bound(pal.s, this.game.spec()!));
      a.root.scale.setScalar(Math.min(1, (pal.s.boss ? 1.5 : 1.25) / a.height));
      this.settle(a, 1.7);
      [pal.x, pal.z, pal.face] = [this.at.x, this.at.z, this.face];
      this.stage.scene.add(a.root);
      return true;
    }
    const who = this.people.find((p) => !p.actor && this.gap(p) < 32);
    if (who) {
      const rng = new Rng(who.name.length * 977 + who.name.charCodeAt(0));
      const h = randomHunter(rng, 12 + (who.rank ?? TOWNS[who.town].rank) * 7);
      const a = (who.actor = buildHunter(h.hero, h.equip));
      this.settle(a, 1.5);
      a.root.position.set(who.x, who.town < 0 ? heightAt(who.x, who.z) : 0.04, who.z);
      const tag = (who.tag = label(who.name, '#ffffff', 0.62));
      tag.position.y = 2.25;
      a.root.add(tag);
      this.stage.scene.add(a.root);
      return true;
    }
    const need = [...this.beasts.values()]
      .filter((b) => b.actors.length < this.count(b) && this.gap(b) < NEAR)
      .sort((a, b) => this.gap(a) - this.gap(b))[0];
    if (!need) return false;
    const unique = need.g.unique !== undefined;
    const pool = this.spare.get(need.g.monster + (unique ? '*' : ''));
    const old = pool?.pop();
    const a = old ?? buildMonster(need.g.monster, unique);
    if (!old) {
      this.settle(a, unique ? 3.6 : 1.9);
      if (unique) a.root.scale.setScalar(1.45);
      this.stage.scene.add(a.root);
    }
    need.actors.push(a);
    if (unique && !need.tag) {
      need.tag = label(UNIQUES[need.g.unique!].name, '#ff8094', 1.25);
      this.stage.scene.add(need.tag);
    }
    return !old;
  }
  private count(b: Beast) {
    return this.game.save()!.level >= 4 ? b.g.count : 1;
  }

  private think(b: Beast, dt: number, busy: boolean) {
    const far = this.gap(b);
    const unique = b.g.unique !== undefined;
    const sight = unique ? 10 : 7.5;
    b.daze -= dt;
    let speed = 0;
    if (!busy && b.actors.length) {
      const home = Math.hypot(b.x - b.g.x, b.z - b.g.z);
      // Towns are safe: nobody hunts inside them.
      const safe = townAt(this.at.x, this.at.z, 3) >= 0;
      if (b.state !== 'caza' && b.daze <= 0 && far < sight && home < 10 && !safe) {
        b.state = 'caza';
        this.shout(b);
      } else if (b.state === 'caza' && (home > 20 || far > sight * 2 || safe)) {
        b.state = 'vuelta';
        b.daze = 2.5;
      }
      if (b.state === 'caza') {
        b.goal = { ...this.at };
        speed = unique ? 3.9 : 4.4;
      } else if (b.state === 'vuelta') {
        b.goal = { x: b.g.x, z: b.g.z };
        speed = 3.2;
        if (home < 0.6) b.state = 'calma';
      } else if (Math.hypot(b.goal.x - b.x, b.goal.z - b.z) < 0.4) {
        b.wait -= dt;
        if (b.wait < 0) {
          b.wait = 1 + Math.random() * 3;
          const a = Math.random() * Math.PI * 2;
          b.goal = { x: b.g.x + Math.cos(a) * 4, z: b.g.z + Math.sin(a) * 4 };
        }
      } else speed = 1.2;
    }
    const [dx, dz] = [b.goal.x - b.x, b.goal.z - b.z];
    const d = Math.hypot(dx, dz);
    let moved = 0;
    if (speed && d > 0.05) {
      const step = Math.min(d, speed * dt) / d;
      const to = wander(b, dx * step, dz * step, unique ? 0.8 : 0.45);
      moved = Math.hypot(to.x - b.x, to.z - b.z);
      [b.x, b.z] = [to.x, to.z];
      if (moved < speed * dt * 0.2) {
        if (b.state === 'calma') b.goal = { x: b.x, z: b.z };
        // Stuck behind something on the way back: settles there.
        if (b.state === 'vuelta') b.state = 'calma';
      }
      b.face = turn(b.face, Math.atan2(dx, dz), dt * 7);
    }
    b.actors.forEach((a, k) => {
      a.root.visible = far < NEAR + 8;
      if (!a.root.visible) return;
      const off = this.count(b) > 1 ? (k ? -0.8 : 0.8) : 0;
      const [x, z] = [b.x + Math.cos(b.face) * off, b.z - Math.sin(b.face) * off];
      a.root.position.set(x, heightAt(x, z), z);
      a.root.rotation.y = b.face;
      a.walking += ((moved > 0.001 ? 1 : 0) - a.walking) * Math.min(1, dt * 8);
      a.update(dt);
    });
    b.tag?.position.set(b.x, heightAt(b.x, b.z) + (b.actors[0]?.height ?? 2) * 1.45 + 0.9, b.z);
    if (
      !busy &&
      b.actors.length &&
      far < (unique ? 2 : 1.25) &&
      b.daze <= 0 &&
      this.body.high < 1.5 &&
      this.body.roll <= 0
    )
      this.engage(b, false);
  }
  private shout(b: Beast) {
    const a = b.actors[0];
    a.play('roar');
    const s = alarm(new Vector3(b.x, heightAt(b.x, b.z) + a.height * a.root.scale.x + 0.5, b.z));
    this.stage.scene.add(s);
    this.marks.push({ s, t: 0 });
    navigator.vibrate?.(30);
    if (b.g.unique !== undefined) {
      this.say(UNIQUES[b.g.unique].name, '#ff4f6d', 'Monstruo único');
      this.stage.shake = 0.9;
    }
  }

  /** What is within reach, and what this place is called. */
  private sense() {
    const by = (p: At, d: number) => this.gap(p) < d;
    const town = townAt(this.at.x, this.at.z);
    let act: Act | null = null;
    this.breath.set(this.body.stamina / 100);
    this.winded.set(this.body.spent);
    this.aloft.set(this.body.aloft && !this.mounted());
    this.running.set(this.body.sprinting);
    const rift = this.open().find((r) => by(r, 2.6));
    const chest = [...this.chests.values()].find((c) => !this.used(c.c.key) && by(c.c, 1.7));
    if (this.body.aloft) act = null;
    else if (rift) act = { kind: 'brecha', rift };
    else if (chest) act = { kind: 'cofre', chest: chest.c };
    else if (town < 0) act = this.reach();
    else if (town >= 0) {
      const who = this.people.find((p) => p.town === town && by(p, 2.1));
      const house = TOWNS[town].houses.find(
        (h) => h.kind !== 'casa' && h.kind !== 'torre' && by(doorOf(h), 1.7),
      );
      if (who) act = { kind: 'hablar', who };
      else if (house) act = { kind: 'tienda', house, town };
      else if (by(TOWNS[town], 3.4)) act = { kind: 'cristal' };
      if (by(TOWNS[town], 5) && !this.known().includes(town)) {
        this.game.roam({ towns: [...this.known(), town] });
        this.game.notify(`Cristal de ${TOWNS[town].name} activado`, '#7fd4ff');
        this.stage.pillar(new Vector3(TOWNS[town].x, 0, TOWNS[town].z), '#7fd4ff', 2);
      }
    }
    const id = (a: Act | null) =>
      a &&
      a.kind +
        (a.kind === 'brecha'
          ? a.rift.key
          : a.kind === 'cofre'
            ? a.chest.key
            : a.kind === 'hablar'
              ? a.who.name
              : a.kind === 'fuente'
                ? a.source.key
                : a.kind === 'talar'
                  ? a.prop.key
                  : a.kind === 'pagina'
                    ? a.page
                    : 'site' in a
                      ? siteKey(a.site) + (a.kind === 'piedra' ? a.stone : '')
                      : a.kind === 'tienda'
                        ? a.house.kind
                        : '');
    if (id(this.act()) !== id(act)) this.act.set(act);
    this.prey.set(!!this.target());

    const region = regionAt(this.at.x, this.at.z);
    const name = town >= 0 ? TOWNS[town].name : REGIONS[region].name;
    this.region.set(region);
    if (name !== this.spot) {
      this.spot = name;
      this.place.set(name);
      if (town >= 0) this.game.did({ do: 'llegar', id: town });
      const level = this.game.save()!.level;
      const hard = town < 0 && !canEnter(region, level);
      this.say(
        name,
        hard ? '#ff4f6d' : RANK_COLORS[region],
        hard
          ? `Peligro: monstruos de nivel ${RAID_LEVEL[region]} o más`
          : town >= 0
            ? 'Zona segura'
            : REGIONS[region].text,
      );
    }
    // The way to the nearest rift one may enter.
    const next = this.open()
      .filter((r) => this.allowed(r))
      .sort((a, b) => this.gap(a) - this.gap(b))[0];
    this.lead.set(
      next
        ? {
            rank: next.rank,
            far: Math.round(this.gap(next)),
            turn: this.towards(next),
          }
        : null,
    );
    this.track();
  }
  private towards(p: At) {
    return this.yaw + Math.PI - Math.atan2(p.x - this.at.x, p.z - this.at.z);
  }
  /** What is within reach out in the open. */
  private reach(): Act | null {
    const by = (p: At, d: number) => this.gap(p) < d;
    const who = this.people.find((p) => p.town < 0 && p.actor && by(p, 2.1));
    if (who) return { kind: 'hablar', who };
    const page = pages().findIndex((p, i) => by(p, 1.7) && !this.finds().has('n' + i));
    if (page >= 0) return { kind: 'pagina', page };
    const site = sites().find((s) => by(s, 8));
    if (site) {
      const key = siteKey(site);
      const [fx, fz] = [Math.sin(site.face), Math.cos(site.face)];
      const front = { x: site.x + fx * 2.2, z: site.z + fz * 2.2 };
      if (site.kind === 'mirador' && by(site, 3.6)) return { kind: 'mirador', site };
      if (site.kind === 'cueva' && by(front, 2) && !this.used('cv:' + site.rank))
        return { kind: 'cueva', site };
      if (site.kind === 'ruina' && !this.finds().has(key)) {
        if (by(site, 2.1)) return { kind: 'tablilla', site };
        const stone = stonesOf(site).findIndex((p) => by(p, 1.9));
        const list = this.touched.key === key ? this.touched.list : [];
        if (stone >= 0 && !list.includes(stone)) return { kind: 'piedra', site, stone };
      }
    }
    const source = this.near
      .filter((s) => !this.used(s.key) && by(s, s.kind === 'pesca' ? 5.6 : 1.8))
      .sort((a, b) => this.gap(a) - this.gap(b))[0];
    if (source) return { kind: 'fuente', source };
    // A monster at hand matters more than a tree.
    if (this.target()) return null;
    const prop = propsNear(this.at, 3)
      .filter((p) => p.r && !GONE.has(p.key) && by(p, p.r + 1.05))
      .sort((a, b) => this.gap(a) - a.r - this.gap(b) + b.r)[0];
    return prop ? { kind: 'talar', prop } : null;
  }
  /** The step of the tale, and the way to it when there is a place to go. */
  private track() {
    const save = this.game.save()!;
    const step = stepOf(save);
    if (!step) return this.quest.set(null);
    const need = needOf(step.goal);
    const at = this.whereIs(step.goal);
    const far = at && Math.round(this.gap(at));
    this.quest.set({
      text:
        step.text +
        (need > 1 ? ` (${taleOf(save).n}/${need})` : '') +
        (far && far > 6 ? `, a ${far}\u00a0m` : ''),
      turn: far && far > 6 ? this.towards(at) : null,
    });
  }
  private whereIs(g: Goal): At | undefined {
    switch (g.do) {
      case 'hablar':
        return PEOPLE.find((p) => p.name === g.who);
      case 'matar':
        return this.region() === g.rank ? undefined : REGIONS[g.rank];
      case 'recoger':
        return undefined;
      case 'llegar':
        return TOWNS[g.id];
      case 'unico':
        return UNIQUES[g.id];
      case 'cerrar':
        return this.open()
          .filter((r) => r.rank === g.id)
          .sort((a, b) => this.gap(a) - this.gap(b))[0];
      default:
        return sites().find(
          (s) => s.rank === g.id && s.kind === (g.do === 'mirar' ? 'mirador' : 'ruina'),
        );
    }
  }
  private target(): Beast | undefined {
    return [...this.beasts.values()]
      .filter((b) => b.actors.length && this.gap(b) < (b.g.unique === undefined ? 2.8 : 3.8))
      .sort((a, b) => this.gap(a) - this.gap(b))[0];
  }

  /* ---------- actions ---------- */
  protected strike() {
    if (this.busy()) return;
    this.dismount();
    const basic = CLASSES[this.game.save()!.hero.cls].basic;
    this.hero.play(basic === 'slash' ? 'attack' : basic);
    const b = this.target();
    if (b) this.engage(b, true);
  }
  private engage(b: Beast, first: boolean) {
    this.caught = true;
    this.dismount();
    this.release();
    const s = this.stage;
    const foe = b.actors[0];
    const at = foe.root.position.clone().add(new Vector3(0, foe.height * 0.6, 0));
    this.face = Math.atan2(b.x - this.at.x, b.z - this.at.z);
    if (first)
      this.later(140, () => {
        b.actors.forEach((a) => a.hit());
        s.slash(at, '#ffffff', 1.4);
        s.burst(at, '#ffd257', 22, 1.4);
        s.shake = 0.7;
      });
    else {
      foe.play('strike');
      this.say('¡Te han pillado!', '#ff4f6d');
      s.flash(at, '#ff4f6d', 3);
      s.shake = 0.7;
    }
    navigator.vibrate?.([30, 40, 60]);
    this.keep();
    this.later(520, () => this.veil.set(true));
    this.later(820, () => {
      const level = this.game.save()!.level;
      this.game.encounter.set(roamerFight(b.g, level, randomSeed(), first));
      void this.router.navigateByUrl('/combate');
    });
  }
  protected look(a: Act) {
    const shop = { herrero: 'hammer', alquimista: 'flask', taberna: 'mug' } as Record<
      string,
      string
    >;
    switch (a.kind) {
      case 'brecha':
        return { icon: 'portal', label: 'Brecha' };
      case 'cofre':
        return { icon: 'chest', label: 'Abrir' };
      case 'hablar':
        return { icon: 'scroll', label: 'Hablar' };
      case 'cristal':
        return { icon: 'gem', label: 'Viajar' };
      case 'tienda':
        return { icon: shop[a.house.kind] ?? 'house', label: 'Entrar' };
      case 'fuente':
        return a.source.kind === 'pesca'
          ? { icon: 'fish', label: 'Pescar' }
          : a.source.kind === 'veta' || a.source.kind === 'diamante'
            ? { icon: 'ore', label: 'Picar' }
            : { icon: 'leaf', label: 'Coger' };
      case 'talar':
        return stuffOf(a.prop) === 'madera'
          ? { icon: 'log', label: 'Talar' }
          : { icon: 'rock', label: 'Picar' };
      case 'pagina':
        return { icon: 'scroll', label: 'Leer' };
      case 'tablilla':
        return { icon: 'book', label: 'Leer' };
      case 'mirador':
        return { icon: 'tower', label: 'Subir' };
      case 'cueva':
        return { icon: 'portal', label: 'Entrar' };
      case 'piedra':
        return { icon: 'star', label: SYMBOLS[a.stone].name };
    }
  }
  protected use(a: Act) {
    if (this.busy()) return;
    this.release();
    this.dismount();
    switch (a.kind) {
      case 'fuente':
        this.collect(a.source);
        break;
      case 'talar':
        this.chop(a.prop);
        break;
      case 'pagina':
        this.read(a.page);
        break;
      case 'tablilla':
        this.note.set({
          title: 'Tablilla de piedra',
          text: RIDDLES[a.site.rank].text,
          more: 'Toca las cuatro piedras en ese orden.',
        });
        break;
      case 'piedra':
        this.touch(a.site, a.stone);
        break;
      case 'mirador':
        this.climb(a.site);
        break;
      case 'cueva':
        this.gate.set({
          ...a.site,
          key: 'cv:' + a.site.rank,
          until: new Date().setHours(24, 0, 0, 0),
        });
        break;
      case 'brecha':
        this.gate.set(a.rift);
        break;
      case 'cristal':
        this.atlas.set(true);
        break;
      case 'hablar':
        this.face = Math.atan2(a.who.x - this.at.x, a.who.z - this.at.z);
        this.talk.set({ who: a.who, chat: this.game.chat(a.who.name, a.who.lines), line: 0 });
        break;
      case 'tienda': {
        this.keep();
        if (a.house.kind === 'hogar') {
          void this.router.navigateByUrl('/casa');
          break;
        }
        const t = TOWNS[a.town];
        this.game.shop.set({
          key: `mundo:${a.town}:${a.house.kind}`,
          kind: a.house.kind as 'herrero' | 'alquimista' | 'taberna',
          name: t.name,
          pos: { lat: 0, lng: 0 },
          seed: a.town,
          rank: t.rank,
          until: 0,
        });
        void this.router.navigateByUrl('/tienda');
        break;
      }
      case 'cofre': {
        const { chest: c } = a;
        this.face = Math.atan2(c.x - this.at.x, c.z - this.at.z);
        this.caught = true;
        this.act.set(null);
        this.arm(null);
        this.hero.play('open');
        // The lid gives way to the hands.
        this.later(430, () => {
          const save = this.game.save()!;
          const loot = chestLoot(c.seed, c.rank, save.level, save.hero.cls, 'calma');
          this.game.use(c.key, c.until);
          this.game.openedChest();
          const overflow = this.game.collect(loot);
          const at = this.spot3(c);
          this.stage.burst(at, '#ffd257', 34, 1.4);
          this.stage.flash(at, '#ffe7a0', 2.4);
          debris(this.stage, at, '#ffd257', 14, 0.9, 0.05, true);
          this.later(850, () => {
            this.caught = false;
            this.arm();
            this.found.set({ title: 'Cofre abierto', loot, overflow });
          });
        });
      }
    }
  }
  protected listen(yes = true) {
    const t = this.talk();
    if (!t) return;
    if (yes && t.line < t.chat.lines.length - 1) return this.talk.set({ ...t, line: t.line + 1 });
    this.talk.set(null);
    this.game.heard(t.who.name, t.chat, yes);
    this.neighbours();
  }

  /* ---------- finds ---------- */
  private spot3(p: At, up = 0.6) {
    return new Vector3(p.x, heightAt(p.x, p.z) + up, p.z);
  }
  private collect(s: Source) {
    this.face = Math.atan2(s.x - this.at.x, s.z - this.at.z);
    if (s.kind === 'pesca') {
      this.fishing = 0;
      this.line.set({ source: s, at: 0, zone: 50, wide: 26, hits: 0, word: 'Espera…' });
      return;
    }
    const hard = s.kind === 'veta' || s.kind === 'diamante';
    const c = MATS[Object.keys(gathered(s, false, false))[0] as MatId].color;
    if (hard) {
      this.toil(s, 'pico', s.kind === 'diamante' ? 4 : 3, c, () => this.reap(s, 1));
      return;
    }
    this.caught = true;
    this.arm(null);
    this.hero.play('pick');
    this.later(470, () => {
      this.stage.burst(this.spot3(s), c, 22, 1);
      debris(this.stage, this.spot3(s), c, 10, 0.7, 0.05);
      this.reap(s, 1);
    });
    this.later(900, () => {
      this.caught = false;
      this.arm();
    });
  }
  private tools: Partial<Record<Tool, Rig>> = {};
  /** Puts a tool in the hand, or nothing at all. Without telling, the weapon goes back. */
  private arm(tool?: Tool | null) {
    const b = this.hero.rig.bones;
    b['armsR'].visible = b['armsL'].visible = b['shield'].visible = tool === undefined;
    for (const t of Object.values(this.tools)) t.root.visible = false;
    if (!tool) return;
    const t = (this.tools[tool] ??= buildTool(tool));
    b['handR'].add(t.root);
    t.root.visible = true;
  }
  /** Several blows on something that stands, and the prize with the last. */
  private toil(p: Prop | Source, tool: Tool, blows: number, color: string, end: () => void) {
    this.face = Math.atan2(p.x - this.at.x, p.z - this.at.z);
    this.caught = true;
    this.act.set(null);
    this.arm(tool);
    this.world.lift(p);
    const wood = tool === 'hacha';
    const near = Math.min(0.6, this.gap(p) * 0.4);
    const at = this.spot3(
      { x: p.x - Math.sin(this.face) * near, z: p.z - Math.cos(this.face) * near },
      wood ? 1.1 : 0.75,
    );
    const EVERY = 500;
    for (let i = 0; i < blows; i++) {
      this.later(i * EVERY, () => this.hero.play(wood ? 'chop' : 'mine'));
      this.later(i * EVERY + 300, () => {
        this.world.knock(p.key, this.face);
        debris(this.stage, at, color, 9, 0.85, 0.06);
        this.stage.burst(at, wood ? '#ffd9a0' : '#ffffff', 10, 0.8);
        if (!wood) this.stage.flash(at, '#fff2c0', 0.9);
        this.stage.shake = Math.max(this.stage.shake, 0.22);
        navigator.vibrate?.(18);
        if (i < blows - 1) return;
        end();
        this.world.fell(p.key, this.face);
        debris(this.stage, at, color, 18, 1.2, 0.09);
        if (wood)
          // The crown reaches the ground.
          this.later(860, () => {
            const d = { x: p.x + Math.sin(this.face) * 2.6, z: p.z + Math.cos(this.face) * 2.6 };
            debris(this.stage, this.spot3(d, 0.4), '#9ad85e', 16, 0.9, 0.08);
            this.stage.shake = Math.max(this.stage.shake, 0.35);
          });
      });
    }
    this.later(blows * EVERY + 120, () => {
      this.caught = false;
      this.arm();
    });
  }
  private chop(p: Prop) {
    const wood = stuffOf(p) === 'madera';
    this.toil(p, wood ? 'hacha' : 'pico', 3, wood ? '#c98a52' : '#aab2c8', () => {
      const got = felled(p, randomSeed());
      this.game.use(p.key, Date.now() + REGROW);
      GONE.add(p.key);
      this.bring(got);
    });
  }
  private reap(s: Source, skill: number) {
    const rain = weatherAt(s.rank, Date.now()).kind === 'lluvia';
    const got = gathered(s, isNight(Date.now()), rain, skill);
    this.game.use(s.key, s.until);
    this.act.set(null);
    this.near = this.near.filter((x) => x.key !== s.key);
    this.bring(got);
    this.slow = 9;
  }
  private bring(got: Partial<Record<MatId, number>>) {
    const list = Object.entries(got) as [MatId, number][];
    // The best of the lot gives the colour.
    this.game.notify(
      list.map(([m, n]) => `${MATS[m].name} ×${n}`).join(', '),
      MATS[list[list.length - 1][0]].color,
    );
    this.game.gather(got);
  }
  /** Moves the cork from side to side. */
  private fish(dt: number) {
    const f = this.line();
    if (!f) return;
    this.fishing += dt * (1.5 + f.hits * 0.75);
    this.line.set({ ...f, at: 50 + Math.sin(this.fishing * 2) * 48 });
  }
  protected pull() {
    const f = this.line();
    if (!f) return;
    const hit = Math.abs(f.at - f.zone) < f.wide / 2 + 1.5;
    navigator.vibrate?.(hit ? 25 : [20, 40, 20]);
    if (hit && f.hits < 2) {
      this.line.set({
        ...f,
        hits: f.hits + 1,
        zone: 22 + Math.random() * 56,
        wide: f.wide - 5,
        word: '¡Tira!',
      });
      return;
    }
    this.line.set(null);
    if (!hit && !f.hits) return this.say('Se ha escapado', '#8fc9ff');
    this.hero.play('cast');
    this.stage.burst(this.spot3(f.source, 0.3), '#d3f1ff', 26, 1);
    this.reap(f.source, hit ? 1 : f.hits / 3);
  }
  private read(i: number) {
    this.stage.burst(this.spot3(pages()[i]), '#ffe9b0', 24, 1);
    this.act.set(null);
    this.game.found('n' + i);
    const n = [...this.finds()].filter((f) => f[0] === 'n').length;
    this.slow = 9;
    this.note.set({
      ...DIARY[i],
      more:
        n === DIARY.length
          ? 'Era la última. Un lobo dorado te espera fuera del papel.'
          : `Página ${n} de ${DIARY.length}. Se guarda en tu diario.`,
    });
  }
  private touch(s: Site, i: number) {
    const key = siteKey(s);
    const list = [...(this.touched.key === key ? this.touched.list : []), i];
    this.touched = { key, list };
    this.act.set(null);
    this.world.light(s, list);
    this.stage.burst(this.spot3(stonesOf(s)[i], 3.6), SYMBOLS[i].color, 20, 1);
    if (list.length < 4) return;
    this.touched = { key, list: [] };
    if (list.join() !== RIDDLES[s.rank].order.join()) {
      this.stage.shake = 0.6;
      this.say('No era así', '#ff4f6d', 'Las piedras se apagan');
      this.later(500, () => this.world.light(s, []));
      return;
    }
    this.caught = true;
    this.stage.pillar(this.spot3(s, 0), '#ffe08a', 2.4);
    this.stage.shake = 0.8;
    this.game.found(key);
    this.later(1300, () => {
      this.caught = false;
      const { level, hero } = this.game.save()!;
      const rank = Math.min(5, s.rank + 1) as Rank;
      const loot = chestLoot(randomSeed(), rank, level, hero.cls, 'armas');
      loot.items = [rollItem(new Rng(randomSeed()), level, hero.cls, rank)];
      loot.essence += 15;
      this.found.set({ title: 'La ruina se abre', loot, overflow: this.game.collect(loot) });
      this.game.did({ do: 'ruina', id: s.rank });
    });
  }
  private climb(s: Site) {
    this.dismount();
    this.flight = { t: 0, site: s };
    this.act.set(null);
    const fresh = this.game.found(siteKey(s));
    this.game.did({ do: 'mirar', id: s.rank });
    this.say(
      REGIONS[s.rank].name,
      RANK_COLORS[s.rank],
      fresh ? 'Ya ves en el mapa todo lo que hay aquí' : 'Desde arriba todo parece fácil',
    );
  }
  protected cave(r: Rift) {
    return r.key.startsWith('cv');
  }

  /* ---------- mount and menu ---------- */
  protected saddle() {
    if (this.busy()) return;
    if (this.mounted()) return this.dismount();
    const m = mountOf(this.game.save()!);
    if (this.mount?.id !== m.id) {
      this.mount?.a.dispose();
      const a = buildMount(m);
      this.settle(a, 2);
      this.stage.scene.add(a.root);
      this.mount = { id: m.id, a };
    }
    this.mount.a.root.visible = true;
    this.hero.riding = true;
    this.mounted.set(true);
    this.stage.burst(this.spot3(this.at, 0.5), m.hue ?? '#bcd0ff', 26, 1.2);
  }
  private dismount() {
    if (!this.mounted()) return;
    this.mounted.set(false);
    this.hero.riding = false;
    this.mount!.a.root.visible = false;
    this.stage.burst(this.spot3(this.at, 0.5), '#bcd0ff', 16, 1);
  }
  protected show(tab: string) {
    if (this.busy()) return;
    this.release();
    this.keep();
    this.stage.paused = true;
    TONE.value.set(1, 1, 1);
    this.menu.set(tab);
  }
  protected shut() {
    this.menu.set(null);
    const { hero, equip } = this.game.save()!;
    if (equip !== this.worn) {
      this.worn = equip;
      const old = this.hero;
      this.hero = buildHunter(hero, equip);
      this.blobs.delete(old);
      this.wings!.root.removeFromParent();
      this.settle(this.hero, 1.5);
      this.stage.scene.add(this.hero.root);
      this.edge();
      this.tools = {};
      old.dispose();
    }
    if (this.mounted() && this.mount?.id !== mountOf(this.game.save()!).id) {
      this.dismount();
      this.stage.paused = false;
      this.saddle();
    }
    this.hero.riding = this.mounted();
    this.world.wake();
    this.stage.paused = false;
  }
  private worn = this.game.save()?.equip;
  private unedge?: () => void;
  private edge() {
    this.unedge?.();
    const { cls, look } = this.game.save()!.hero;
    this.unedge = edgeTrail(this.stage, this.hero, cls, look.aura);
  }
  protected allowed(r: Rift) {
    return canEnter(r.rank, this.game.save()!.level);
  }
  /** Another dungeon would be lost by entering this one. */
  protected halfway(r: Rift) {
    const run = this.game.run();
    return !!run && run.rift?.key !== r.key;
  }
  protected minutes(r: Rift) {
    return Math.max(1, Math.ceil((r.until - Date.now()) / 60_000));
  }
  protected enter(r: Rift) {
    this.keep();
    this.caught = true;
    if (this.game.run()?.rift?.key !== r.key)
      this.game.startRun(r.rank, { key: r.key, until: r.until });
    this.veil.set(true);
    this.later(320, () => void this.router.navigateByUrl('/mazmorra'));
  }
  protected travel(i: number) {
    this.atlas.set(false);
    this.caught = true;
    this.stage.pillar(this.hero.root.position, '#7fd4ff', 1.6);
    this.later(350, () => this.veil.set(true));
    this.later(700, () => {
      this.at = plaza(TOWNS[i]);
      this.face = 0;
      this.yaw = Math.PI * 0.98 + Math.PI;
      this.slow = 9;
      this.pose(1);
      this.keep();
      this.caught = false;
    });
    this.later(1000, () => this.veil.set(false));
  }
  protected home() {
    this.atlas.set(false);
    this.keep();
    void this.router.navigateByUrl('/');
  }
  private readonly keep = () => {
    this.saved = 0;
    if (this.game.save()) this.game.roam({ ...this.at, face: this.face });
  };

  /* ---------- controls ---------- */
  protected aim(e: PointerEvent, start = false) {
    const f = this.fingers;
    if (!start && f.size > 1 && f.has(e.pointerId)) {
      const gap = () => {
        const [a, b] = [...f.values()];
        return Math.hypot(a.x - b.x, a.y - b.y);
      };
      const old = gap();
      f.set(e.pointerId, { x: e.clientX, y: e.clientY });
      this.zoomBy((old + 40) / (gap() + 40));
      return;
    }
    if (start || f.has(e.pointerId)) f.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (start) {
      this.gaze = { x: e.clientX, y: e.clientY, id: e.pointerId };
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      return;
    }
    const g = this.gaze;
    if (!g || g.id !== e.pointerId) return;
    this.yaw -= (e.clientX - g.x) * 0.0075;
    this.pitch = Math.max(-0.05, Math.min(1.1, this.pitch + (e.clientY - g.y) * 0.004));
    [g.x, g.y] = [e.clientX, e.clientY];
  }
  protected drop(e: PointerEvent) {
    this.fingers.delete(e.pointerId);
    const [left] = this.fingers;
    this.gaze = left ? { ...left[1], id: left[0] } : null;
  }
  private zoomBy(k: number) {
    this.zoom = Math.max(0.6, Math.min(1.8, this.zoom * k));
    keepZoom(this.zoom);
  }
  private readonly wheel = (e: WheelEvent) => {
    e.preventDefault();
    this.zoomBy(e.deltaY > 0 ? 1.08 : 0.93);
  };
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
  private readonly key = (e: KeyboardEvent) => {
    const k = e.key.toLowerCase();
    if (e.type === 'keyup') {
      this.keys.delete(k);
      if (k === 'shift') this.dodge(false);
      return;
    }
    if (this.busy()) return;
    // The space bar would press whatever button had the focus.
    if (k === ' ') {
      e.preventDefault();
      if (!e.repeat) this.jump();
      return;
    }
    if (k === 'shift' && !e.repeat) this.dodge(true);
    this.keys.add(k);
  };

  /* ---------- maps ---------- */
  /** The painted map, with the lands not yet seen from their tower in the dark. */
  protected readonly picture = computed(() => {
    if (!this.atlas()) return '';
    const c = document.createElement('canvas');
    c.width = c.height = CHART;
    const g = c.getContext('2d')!;
    g.drawImage(chart!, 0, 0);
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = 'rgba(14, 16, 38, .74)';
    const seen = this.seen();
    const S = 4;
    for (let y = 0; y < CHART; y += S)
      for (let x = 0; x < CHART; x += S)
        if (!seen[regionAt((x / CHART - 0.5) * SPAN, (y / CHART - 0.5) * SPAN)])
          g.fillRect(x, y, S, S);
    return c.toDataURL();
  });
  protected pin(p: At) {
    return { left: `${(p.x / SPAN + 0.5) * 100}%`, top: `${(p.z / SPAN + 0.5) * 100}%` };
  }
  /** Small map, turned the way the camera looks. */
  private draw() {
    const g = this.mini().nativeElement.getContext('2d');
    if (!g || !chart) return;
    const S = 1.75;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, 208, 208);
    g.translate(104, 104);
    g.rotate(this.yaw);
    g.save();
    g.scale((S * SPAN) / CHART, (S * SPAN) / CHART);
    g.translate((-this.at.x / SPAN - 0.5) * CHART, (-this.at.z / SPAN - 0.5) * CHART);
    g.drawImage(chart, 0, 0);
    g.restore();
    const mark = (p: At, c: string, size: number, pinned = false) => {
      let [x, z] = [(p.x - this.at.x) * S, (p.z - this.at.z) * S];
      const d = Math.hypot(x, z);
      if (d > 88) {
        if (!pinned) return;
        [x, z] = [(x / d) * 88, (z / d) * 88];
      }
      g.beginPath();
      g.arc(x, z, size + 3, 0, 7);
      g.fillStyle = '#05060f';
      g.fill();
      g.beginPath();
      g.arc(x, z, size, 0, 7);
      g.fillStyle = c;
      g.fill();
    };
    for (const s of this.near) mark(s, s.kind === 'pesca' ? '#bfe6ff' : '#9cf07a', 2.5);
    TOWNS.forEach((t) => mark(t, '#7fd4ff', 7, this.gap(t) < 260));
    for (const s of sites()) if (s.kind === 'mirador') mark(s, '#ff8f6b', 5);
    for (const c of this.chests.values()) if (!this.used(c.c.key)) mark(c.c, '#ffc94a', 4);
    for (const b of this.beasts.values()) mark(b, '#ff4f6d', b.g.unique === undefined ? 4 : 8);
    for (const r of this.open()) mark(r, RANK_COLORS[r.rank], 6, this.gap(r) < 130);
    g.rotate(-this.face);
    g.beginPath();
    g.moveTo(0, 13);
    g.lineTo(9, -9);
    g.lineTo(0, -4);
    g.lineTo(-9, -9);
    g.closePath();
    g.lineWidth = 5;
    g.strokeStyle = '#05060f';
    g.stroke();
    g.fillStyle = '#fff';
    g.fill();
  }

  private say(text: string, color: string, more?: string) {
    const b = { text, color, more };
    this.banner.set(b);
    this.later(2100, () => this.banner() === b && this.banner.set(null));
  }
  private later(ms: number, fn: () => void) {
    const t = setTimeout(() => {
      this.timers.delete(t);
      fn();
    }, ms);
    this.timers.add(t);
  }
  ngOnDestroy() {
    this.timers.forEach(clearTimeout);
    removeEventListener('keydown', this.key);
    removeEventListener('keyup', this.key);
    removeEventListener('pagehide', this.keep);
    if (!this.caught) this.keep();
    [
      this.hero,
      ...[...this.beasts.values()].flatMap((b) => b.actors),
      ...[...this.spare.values()].flat(),
      ...this.people.map((p) => p.actor),
      ...this.pack.map((p) => p.a),
      this.mount?.a,
    ].forEach((a) => a?.dispose());
    this.chests.forEach((c) => c.rig.dispose());
    this.wings?.dispose();
    this.world?.dispose();
    this.stage?.dispose();
  }
}
