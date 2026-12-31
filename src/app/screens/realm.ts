import {
  AfterViewInit,
  Component,
  computed,
  effect,
  ElementRef,
  OnDestroy,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { Air, sound } from '../audio/sound';
import type { Fx } from '../audio/effects';
import type { Piece as Tune } from '../audio/score';
import { Euler, Mesh, MeshBasicMaterial, Quaternion, Sprite, Vector3 } from 'three';
import { Actor, turn } from '../art/actor';
import { buildHoard } from '../art/camp';
import { buildChest, glow } from '../art/dungeon-world';
import { buildHunter } from '../art/hunter';
import { Rig } from '../art/kit';
import { buildMount } from '../art/bound';
import { TONE } from '../art/kit';
import { LANDS } from '../art/lands';
import { FEET } from '../art/meadow';
import { bareHands, level, Pulse, QUALITY } from '../art/quality';
import { patiently, Toil } from '../art/toil';
import { summon } from '../art/vroid';
import { casts } from '../art/shade';
import { buildMonster } from '../art/monsters';
import { drawn } from '../art/sculpt';
import { chartOf, label, RealmWorld, SYMBOLS } from '../art/realm-world';
import { debris, warmUp } from '../art/spells';
import { Stage } from '../art/stage';
import { aura } from '../art/aura';
import { buildStele } from '../art/stele';
import { buildTool, Tool } from '../art/tools';
import { RAID_LEVEL, RANK_COLORS, RANKS } from '../core/data';
import {
  aim,
  MOST,
  Piece,
  PieceId,
  PIECE_IDS,
  PIECES,
  pointed,
  raiseAll,
  Spot,
} from '../core/build';
import { Estate } from '../art/build';
import { Body, RUN, SPRINT, WALK } from '../core/motion';
import type { Rival } from '../core/skirmish';
import { canEnter, CAVES, DUNGEONS } from '../core/dungeon';
import { canMake, felled, gathered, MAT_IDS, MATS } from '../core/craft';
import { away, FROM, LAST, legendFight, LEGENDS, markOf, ready, whoComes } from '../core/legends';
import { Encounter, Loot, MatId, Rank } from '../core/models';
import { mountOf } from '../core/mounts';
import { hourAt, isNight, WEATHER, weatherAt } from '../core/sky';
import {
  Chat,
  DIARY,
  doneOf,
  errandDay,
  errandsOn,
  facing,
  Goal,
  lostSpot,
  needOf,
  PEOPLE,
  RIDDLES,
  stepOf,
  taleOf,
} from '../core/tales';
import { SELF } from '../core/specs';
import { DARES, MASTERS, SCHOOLS, schoolOf } from '../core/fighters';
import {
  At,
  Cache,
  caches,
  CAMP,
  Camp,
  campChest,
  campEnds,
  camps,
  doorOf,
  GONE,
  guardsOf,
  GRAND,
  heightAt,
  LAND,
  House,
  OPEN,
  pages,
  plaza,
  Prop,
  propsNear,
  landAt,
  landName,
  regionAt,
  roadGap,
  REGROW,
  REGIONS,
  Rift,
  rifts,
  Roamer,
  masters,
  roamerFight,
  roamers,
  Site,
  siteKey,
  steles,
  SIZES,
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
  rankOf,
  GLASS,
  WOOD,
  JUNGLE,
  PINES,
  VALE,
  CRATER,
} from '../core/realm';
import { PEAKS, peakAt } from '../core/peaks';
import { randomSeed, Rng } from '../core/rng';
import { chestLoot, neighbour, pale, rollLoot } from '../core/rules';
import { CueKey } from '../ui/cue';
import { Cue } from '../ui/controls';
import type { Limb } from '../core/strings';
import { Icon } from '../ui/icon';
import { LootList } from '../ui/loot-list';
import { DuelBars, DuelPad } from '../ui/duel';
import { Recipes } from '../ui/recipes';
import { Satchel } from '../ui/satchel';
import { Arena, Band, Soul, Wisp } from './arena';
import { Gear } from './gear';
import { enterable } from '../core/inside';
import { Atlas, Flag } from './atlas';
import { Journal } from './journal';
import { Powers } from './powers';
import { Skills } from './skills';
import { Spirits } from './spirits';
import { Stable } from './stable';

/** Metres at which monsters are built, and at which they are forgotten. */
const NEAR = () => QUALITY[level()].crowd;
const FAR = () => NEAR() + 22;
/** Times the size of the lord of their kind that colossi have. */
const HUGE = 1.9;

interface Beast extends Band {
  g: Roamer;
  tag?: Sprite;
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
  | { kind: 'alma'; soul: Soul }
  | { kind: 'espiritu'; w: Wisp }
  | { kind: 'fuente'; source: Source }
  | { kind: 'talar'; prop: Prop }
  | { kind: 'pagina'; page: number }
  | { kind: 'mirador' | 'tablilla' | 'cueva' | 'cumbre'; site: Site }
  | { kind: 'piedra'; site: Site; stone: number }
  | { kind: 'brecha'; rift: Rift }
  | { kind: 'cofre'; chest: Cache }
  | { kind: 'tienda'; house: House; town: number }
  | { kind: 'hablar'; who: Person }
  | { kind: 'cristal' }
  | { kind: 'estela'; i: number }
  | { kind: 'obra'; piece: Piece; i: number };

const ZOOM = 'realrpg.zoom';
const [NEAREST, FARTHEST] = [0.32, 2.1];
/** With monsters or on a mount the camera never gets closer than this. */
const ROOMY = 0.6;
function zoomKept(): number {
  const z = Number(localStorage.getItem(ZOOM));
  return z >= NEAREST && z <= FARTHEST ? z : 1;
}
const keepZoom = (z: number) => localStorage.setItem(ZOOM, z.toFixed(2));

let chart: HTMLCanvasElement | undefined;
const flag = signal<Flag | null>(null);
const CHART = 1024;

/** The virtual world: walking from town to town, hunting, and looking for rifts. */
@Component({
  selector: 'app-realm',
  host: { '[class.telling]': '!!talk()' },
  imports: [
    CueKey,
    DuelBars,
    DuelPad,
    Gear,
    Icon,
    Atlas,
    Journal,
    LootList,
    Recipes,
    Satchel,
    Powers,
    Skills,
    Spirits,
    Stable,
  ],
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
      <div #layer class="layer" aria-hidden="true"></div>
      <div class="hurt" [class.on]="brawl()?.pain()"></div>

      <header>
        <div class="grow">
          <p class="row">
            <span class="rank" [style.--rc]="colors[region()]">{{ ranks[region()] }}</span>
            <b class="impact name">{{ place() }}</b>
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
            @if (trail(); as f) {
              <p class="goal small marked">
                <app-icon name="up" [size]="18" [style.transform]="'rotate(' + f.turn + 'rad)'" />
                <span>{{ f.name }} a {{ f.far }} m</span>
              </p>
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
          }
        </div>
        <button class="map" (click)="unfold()" aria-label="Abrir el mapa del mundo">
          <canvas #m width="208" height="208"></canvas>
        </button>
      </header>
      <div class="tools" [class.away]="building()">
        <button (click)="show('equipo')" aria-label="Menú: equipo, habilidades, monturas y diario">
          <app-icon name="menu" /><app-cue k="menu" />
        </button>
        <button (click)="openBag()" aria-label="Mochila: materiales y pociones">
          <app-icon name="bag" /><app-cue k="bag" />
        </button>
        <button
          class="mount"
          [class.on]="mounted()"
          (click)="saddle()"
          [attr.aria-label]="mounted() ? 'Bajar de la montura' : 'Llamar a la montura'"
        >
          <app-icon name="paw" /><app-cue k="mount" />
        </button>
        <button
          (click)="drink()"
          [disabled]="!potions() || hp() >= 1 || (duel()?.potionCd ?? 0) > 0"
          aria-label="Beber poción"
        >
          <app-icon name="potion" /><b class="num">{{ potions() }}</b
          ><app-cue k="potion" />
        </button>
        @if (!duel()) {
          <button
            class="view"
            [class.on]="posing()"
            (click)="portrait()"
            [attr.aria-label]="
              posing() ? 'Volver a la vista normal' : 'Ver a tu personaje de cerca'
            "
          >
            <app-icon name="camera" /><app-cue k="camera" />
          </button>
          <button
            class="view"
            (click)="spin()"
            [attr.aria-label]="
              controls.device() === 'touch' ? 'Girar la pantalla' : 'Pantalla completa'
            "
          >
            <app-icon [name]="controls.device() === 'touch' ? 'rotate' : 'full'" />
          </button>
        }
      </div>

      @if (omen(); as o) {
        <div class="omen" role="alert" [style.--c]="o.color">
          <i aria-hidden="true"></i>
          <p class="fore">{{ o.over }}</p>
          <h2 class="impact">{{ o.title }}</h2>
          <p class="more">{{ o.more }}</p>
          @if (o.voice) {
            <p class="voice">«{{ o.voice }}»</p>
          }
        </div>
      }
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
      @if (building(); as k) {
        <div class="yard">
          <div class="plan" aria-live="polite">
            @if (k === 'quitar') {
              <p>
                <b>Desmontar</b>
                {{
                  aimed() ? 'Recuperas todos los materiales.' : 'Acércate a lo que quieras quitar.'
                }}
              </p>
            } @else {
              <p>
                <b>{{ pieces[k].name }}</b> {{ wrong() || pieces[k].text }}
              </p>
              <p class="bill num">
                @for (n of bill(); track n.id) {
                  <span [class.short]="n.have < n.need" [attr.aria-label]="n.name"
                    ><app-icon [name]="n.icon" [size]="18" [style.color]="n.color" />{{ n.have }}/{{
                      n.need
                    }}</span
                  >
                }
                <span class="tally">{{ built() }}/{{ most }} piezas</span>
              </p>
            }
          </div>
          <div class="rack" #shelf>
            @for (p of kinds; track p) {
              <button
                [class.on]="p === k"
                [class.poor]="!affords()[p]"
                [attr.aria-pressed]="p === k"
                (click)="pick(p)"
              >
                <app-icon [name]="p === 'quitar' ? 'hammer' : pieces[p].icon" [size]="24" />
                <span>{{ p === 'quitar' ? 'Quitar' : pieces[p].name }}</span>
              </button>
            }
          </div>
        </div>
        <button class="act use" [class.idle]="!ready()" (click)="put()">
          <app-icon [name]="k === 'quitar' ? 'close' : 'hammer'" [size]="34" /><span>{{
            k === 'quitar' ? 'Quitar' : 'Colocar'
          }}</span
          ><app-cue k="use" />
        </button>
        <button class="aside spin" (click)="twist()" [disabled]="k === 'quitar'">
          <app-icon name="next" [size]="22" /><span>Girar</span><app-cue k="spin" />
        </button>
        <button class="aside leave" (click)="settleDown()">
          <app-icon name="check" [size]="22" /><span>Listo</span><app-cue k="menu" />
        </button>
      } @else if (act(); as a) {
        <button class="act use" (click)="use(a)">
          <app-icon [name]="look(a).icon" [size]="34" /><span>{{ look(a).label }}</span
          ><app-cue k="use" />
        </button>
      } @else {
        <button
          class="act"
          [class.near]="prey()"
          [class.ripe]="brawl()?.ripe()"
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

      @if (!building()) {
        <app-duel-pad [of]="this" [sky]="true" />
      }
      @if (fallen()) {
        <div class="over">
          <div class="win stack" role="dialog" aria-label="Has caído">
            <h1>Has caído</h1>
            @if (curse(); as c) {
              <p class="curse" [style.--c]="c.color">
                <b>La marca de {{ c.name }}</b> Durante 45 minutos ninguno de los Siete se cruzará
                contigo. Mientras la llevas, los monstruos de tu nivel o menos no se atreven a
                atacarte.
              </p>
            }
            <p>
              Pierdes un 5% de tu oro y despiertas, ya curado, en la ciudad más cercana que conoces.
            </p>
            @if (!curse()) {
              <p class="dim">
                Lo rojo del suelo es donde va a caer el golpe. Sal de ahí o rueda justo antes:
                evitas el daño y tu siguiente ataque es crítico.
              </p>
            }
            <button class="btn block" (click)="awaken()">Despertar</button>
          </div>
        </div>
      }

      @if (talk(); as t) {
        <i class="film" aria-hidden="true"></i>
        <div class="talk" role="dialog" [attr.aria-label]="t.who.name" (click)="listen()">
          <p class="impact">{{ t.who.name }}</p>
          <p class="line" aria-live="polite">
            <span>{{ said() }}</span><span class="rest" aria-hidden="true">{{ rest() }}</span>
          </p>
          @if (!last()) {
            <button class="btn slim">Sigue</button>
          } @else if (options(); as list) {
            <div class="replies">
              @for (o of list; track o[0]) {
                <button class="btn" (click)="reply(o[1]); $event.stopPropagation()">
                  {{ o[0] }}
                </button>
              }
            </div>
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
            <h1>
              {{
                deep(g)
                  ? 'Cueva de la montaña'
                  : cave(g)
                    ? 'Cueva escondida'
                    : 'Brecha de rango ' + ranks[g.rank]
              }}
            </h1>
            <p class="impact" [style.color]="colors[g.rank]">
              {{ (cave(g) ? caves : dungeons)[g.rank].name }}
            </p>
            <p class="dim">{{ (cave(g) ? caves : dungeons)[g.rank].text }}</p>
            @if (deep(g)) {
              <p style="color: var(--gold)">Baja mucho más que las demás, y guarda más cofres.</p>
            }
            @if (!allowed(g)) {
              <p>Te rechaza. Vuelve cuando seas nivel {{ levels[g.rank] - 3 }}.</p>
            } @else {
              @if (halfway(g)) {
                <p style="color: var(--gold)">
                  Tienes otra mazmorra a medias. Si entras aquí, la pierdes.
                </p>
              }
              <p>
                Suelta equipo de rango <b [style.color]="colors[g.rank]">{{ ranks[g.rank] }}</b>{{
                  g.rank < 5 ? '. Dicen que alguna vez, casi nunca, aparece algo de rango S.' : '.'
                }}
              </p>
              <p class="dim small">
                {{
                  cave(g)
                    ? 'Se vuelve a llenar cada día.'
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

      @if (satchel()) {
        <app-satchel
          [yard]="true"
          [rest]="duel()?.potionCd ?? 0"
          (drink)="drink()"
          (closed)="stow()"
          (build)="plan()"
        />
      }
      @if (bench(); as b) {
        <div class="over">
          <div class="win stack" role="dialog" [attr.aria-label]="b.name">
            <div class="row between">
              <h1>{{ b.name }}</h1>
              <button class="closer" (click)="bench.set(null)" aria-label="Cerrar">
                <app-icon name="close" />
              </button>
            </div>
            <app-recipes [shop]="b.shop" />
          </div>
        </div>
      }
      @if (menu(); as m) {
        <div class="menu">
          @switch (m) {
            @case ('equipo') {
              <app-gear />
            }
            @case ('habilidades') {
              @if (kit().quirk) {
                <app-powers />
              } @else {
                <app-skills />
              }
            }
            @case ('espiritus') {
              <app-spirits />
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
        <app-atlas
          [at]="at"
          [face]="face"
          [seen]="seen()"
          [known]="known()"
          [rifts]="charted()"
          [camps]="forts()"
          [uniques]="legends()"
          [masters]="schools()"
          [goal]="aimOf()"
          [flag]="flag()"
          (travel)="travel($event)"
          (flagged)="flag.set($event)"
          (closed)="fold()"
          (left)="home()"
        />
      }
      <div class="veil" [class.on]="veil()"></div>
    </div>
  `,
  styleUrls: ['./delve.css', './combat.css', './arena.css', './realm.css'],
})
export class Realm extends Arena implements AfterViewInit, OnDestroy {
  private readonly mini = viewChild.required<ElementRef<HTMLCanvasElement>>('m');

  protected readonly ranks = RANKS;
  protected readonly levels = RAID_LEVEL;
  protected readonly dungeons = DUNGEONS;
  protected readonly caves = CAVES;
  protected readonly towns = TOWNS;
  protected readonly known = computed(() => this.game.realm().towns);
  protected readonly region = signal<Rank>(0);
  /** The same, or the landscape inside it. */
  private readonly land = signal(0);
  protected readonly place = signal('');
  protected readonly lead = signal<{ rank: Rank; far: number; turn: number } | null>(null);
  protected readonly act = signal<Act | null>(null);
  protected readonly found = signal<{ title: string; loot: Loot; overflow: number } | null>(null);
  protected readonly gate = signal<Rift | null>(null);
  protected readonly talk = signal<{
    who: Person;
    chat: Chat;
    line: number;
    answer?: string;
  } | null>(null);
  protected readonly atlas = signal(false);
  /** What has been marked on the map, and the way to it. */
  protected readonly flag = flag;
  protected readonly trail = signal<{ name: string; far: number; turn: number } | null>(null);

  /* What is being put up. */
  protected readonly pieces = PIECES;
  protected readonly most = MOST;
  protected readonly kinds = [...PIECE_IDS, 'quitar'] as const;
  protected readonly building = signal<PieceId | 'quitar' | null>(null);
  /** Why it cannot go where one looks. */
  protected readonly wrong = signal('');
  /** There is something to take down at hand. */
  protected readonly aimed = signal(false);
  protected readonly bench = signal<{ shop: string; name: string } | null>(null);
  private estate!: Estate;
  private spotted: Spot | null = null;
  private doomed = -1;
  private turns = 0;
  protected readonly built = computed(() => this.game.save()?.built?.length ?? 0);
  protected readonly affords = computed(() => {
    const s = this.game.save()!;
    return {
      ...(Object.fromEntries(PIECE_IDS.map((k) => [k, canMake(s, PIECES[k].needs)])) as Record<
        PieceId,
        boolean
      >),
      quitar: this.built() > 0,
    };
  });
  protected readonly bill = computed(() => {
    const k = this.building();
    if (!k || k === 'quitar') return [];
    const { needs } = PIECES[k];
    const have = this.game.save()!.mats;
    return MAT_IDS.filter((m) => needs[m]).map((id) => ({
      id,
      ...MATS[id],
      need: needs[id]!,
      have: have?.[id] ?? 0,
    }));
  });
  protected readonly ready = computed(() => {
    const k = this.building();
    if (k === 'quitar') return this.aimed();
    return !!k && this.affords()[k] && !this.wrong();
  });
  protected readonly note = signal<{ title: string; text: string; more: string } | null>(null);
  protected readonly menu = signal<string | null>(null);
  protected readonly tabs = [
    { id: 'equipo', icon: 'bag', name: 'Equipo' },
    { id: 'habilidades', icon: 'tree', name: 'Poderes' },
    { id: 'espiritus', icon: 'spirit', name: 'Espíritus' },
    { id: 'monturas', icon: 'paw', name: 'Monturas' },
    { id: 'diario', icon: 'book', name: 'Diario' },
  ];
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
  protected readonly seen = computed(() => REGIONS.map((_, i) => !i || this.finds().has('m' + i)));
  protected readonly charted = computed(() => this.open().filter((r) => this.seen()[r.rank]));
  protected readonly forts = computed(() => {
    const used = this.game.save()?.used ?? {};
    return camps()
      .filter((c) => this.seen()[c.rank])
      .map((c) => ({ ...c, done: used[campChest(c)] > Date.now() }));
  });
  protected readonly open = signal<Rift[]>([]);
  protected readonly legends = computed(() => {
    const used = this.game.save()?.used ?? {};
    const mine = facing(this.game.save()!);
    return UNIQUES.filter(
      (u, i) => (i !== SELF || mine) && this.seen()[u.rank] && !(used[`ru:${i}`] > Date.now()),
    );
  });

  /** Where the masters train, those that have not been beaten today. */
  protected readonly schools = computed(() => {
    const used = this.game.save()?.used ?? {};
    return masters()
      .map((p, i) => ({ ...p, i }))
      .filter((p) => this.seen()[p.i] && !(used[`rx:${p.i}`] > Date.now()));
  });

  protected readonly ground = LAND;
  protected readonly body = new Body({ x: this.game.realm().x, z: this.game.realm().z });
  private world!: RealmWorld;
  private readonly beasts = new Map<string, Beast>();
  protected get bands() {
    return this.beasts;
  }
  /** Figures of monsters left behind, ready for the next ones. */
  private readonly spare = new Map<string, Actor[]>();
  private readonly people: Person[] = TOWNS.flatMap((t, town) =>
    t.folk.map((f) => ({ ...f, town })),
  );
  private readonly chests = new Map<
    string,
    { c: Cache; camp?: Camp; rig: Rig; halo: Mesh; open: number }
  >();
  /** The camp one is in, and whether its chest has been looked at. */
  private camp: { id: number; told: boolean } | null = null;
  private mount?: { id: string; a: Actor };
  private near: Source[] = [];
  /** Stones touched in the ruin at hand. */
  private touched: { key: string; list: number[] } = { key: '', list: [] };
  /** Looking around from a tower. */
  private flight: { t: number; site: Site } | null = null;
  private fishing = 0;
  private dark = isNight(Date.now());
  private pitch = 0.2;
  protected gaze: { x: number; y: number; id: number } | null = null;
  /** Fingers on the view: two of them bring the camera near or far. */
  private readonly fingers = new Map<number, { x: number; y: number }>();
  private zoom = zoomKept();
  /** Looking at the hunter from the front, and close. */
  protected readonly posing = signal(false);
  /** Where the view is turning to by itself. */
  private orbit: number | null = null;
  /** Seconds since the view was last moved by hand. */
  private idle = 9;
  /** Smoothed distance and width of the view. */
  /** `ring` is how much of a duel it shows: one, both fighters from the side. */
  private lens = { far: 6, fov: 48, ring: 0, film: 0, way: 0, x: 0, z: 0, gap: 1 };
  /** Monsters and people being made: they go before houses and camps. */
  private readonly brood = new Toil();
  private readonly pulse = new Pulse();
  private beatAt = 0;
  private spot = '';
  private clock = 0;
  protected override readonly packs = true;
  private slow = 9;
  private saved = 0;
  private frames = 0;

  constructor() {
    super();
    this.face = this.game.realm().face;
    this.yaw = this.face + Math.PI;
    // Two worlds at once are too much for a phone: this one waits.
    effect(() => {
      const on = !!this.game.scene() && this.game.loading() === null;
      untracked(() => {
        if (!this.stage || on === this.asleep) return;
        this.asleep = on;
        this.stage.paused = on || !!this.menu();
        if (!on) this.world.wake();
      });
    });
  }
  ngAfterViewInit() {
    this.game.setMode('virtual');
    const s = (this.stage = new Stage(this.canvas().nativeElement, { open: true, bloom: 0.22 }));
    s.camera.fov = 48;
    this.game.unearth();
    raiseAll(this.game.save()!.built ?? []);
    this.world = new RealmWorld(s, this.at);
    this.estate = new Estate(s, this.world.haze, this.game.save()!.hero.look.aura);
    this.settled();
    this.begin();
    warmUp(s);
    this.rehearse();
    chart ??= chartOf(CHART);
    s.beforeDraw = () => this.world.shine(this.dt, this.treading(), this.at);
    this.pose(1);
    s.onFrame = (dt) => this.frame(dt);
    const own = mountOf(this.game.save()!);
    drawn(own.monster, own.boss);
    if (this.game.loading() === null) this.arrived();
    this.canvas().nativeElement.parentElement!.addEventListener('wheel', this.wheel, {
      passive: false,
    });
  }
  /** The curtain goes up. */
  private arrived() {
    this.game.loading.set(null);
    if (this.controls.device() === 'keys')
      this.later(1800, () =>
        this.game.notify('Haz clic para mirar con el ratón. Esc lo suelta', '#8fc9ff'),
      );
    if (bareHands())
      this.later(4200, () =>
        this.game.notify(
          'Tu navegador no usa la tarjeta gráfica. Activa la aceleración por hardware en sus ajustes',
          '#ffb347',
        ),
      );
  }
  /** When it began to be built, and how much there was at most. */
  private readonly since = performance.now();
  private peak = 1;
  /** Behind the curtain: how much is left, and whether that is all. */
  private load(made: boolean) {
    const left =
      this.world.left(this.at) +
      this.people.filter((p) => !p.actor && this.gap(p) < NEAR() * 0.85).length +
      [...this.beasts.values()]
        .filter((b) => this.gap(b) < NEAR())
        .reduce((n, b) => n + b.enc.foes.length - b.actors.length, 0);
    this.peak = Math.max(this.peak, left);
    this.game.loading.set(0.62 + 0.38 * (1 - left / this.peak));
    const long = performance.now() - this.since;
    const all = this.frames > 8 && !made && !this.brood.busy && this.world.settled;
    if ((all && long > 1500) || long > 12_000) this.arrived();
  }
  protected respawn() {
    const r = this.game.realm();
    this.at = { x: r.x, z: r.z };
    this.face = r.face;
    this.yaw = Math.PI * 1.98;
    this.slow = 9;
    this.pose(1);
  }
  protected override shed() {
    // The tools were tied to the old figure.
    this.unarm();
  }
  protected apt() {
    return !!this.building() || !!this.act();
  }
  protected handy() {
    const a = this.act();
    if (a) this.use(a);
    return !!a;
  }
  pause() {
    if (this.building()) return this.settleDown();
    this.show('equipo');
  }
  override awaken() {
    super.awaken();
    this.later(400, () => this.curse.set(null));
  }
  protected override extra(c: Cue) {
    if (c === 'mount') this.saddle();
    if (c === 'map') this.unfold();
    if (c === 'camera') this.portrait();
  }
  protected override turnView(x: number, y: number) {
    const { keen, mark } = this.brawl()!;
    // Finer with the bow drawn, and finer still over somebody without a mouse.
    const k = !keen ? 1 : mark?.to && this.controls.device() !== 'keys' ? 0.36 : 0.6;
    this.yaw += x * k;
    const [low, top] = keen ? [-0.65, 0.8] : this.body.flying ? [-0.7, 1.25] : [-0.05, 1.1];
    this.pitch = Math.max(low, Math.min(top, this.pitch + y * k));
    this.idle = 0;
    this.orbit = null;
  }
  /** How the view was before aiming. */
  private level0: number | null = null;
  private readonly shoulder = new Vector3();
  /** Over the right shoulder, and which way it looks. */
  private gauge(yaw = this.yaw, pitch = this.pitch) {
    const { x, z } = this.at;
    const way = new Vector3(
      -Math.sin(yaw) * Math.cos(pitch),
      -Math.sin(pitch),
      -Math.cos(yaw) * Math.cos(pitch),
    );
    const out = this.stage.camera.aspect < 0.8 ? 0.32 : 0.8;
    this.shoulder.set(
      x + Math.cos(yaw) * out,
      this.body.y + this.hero.tall * 0.86,
      z - Math.sin(yaw) * out,
    );
    return way;
  }
  protected override sight() {
    const c = this.stage.camera;
    return { from: c.position.clone(), way: c.getWorldDirection(new Vector3()) };
  }
  protected override bend(to?: Rival) {
    this.level0 ??= this.pitch;
    this.orbit = null;
    this.gauge();
    const a = to && this.brawl()!.view(to);
    const at = a && this.spot3(to, a.tall * 0.6).sub(this.shoulder);
    const yaw = at && Math.atan2(-at.x, -at.z);
    const off =
      yaw === undefined ? 9 : Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw));
    // It only helps with whoever was already in front, or fixed.
    if (at && (to === this.fight.lock || Math.abs(off) < 0.5)) {
      this.yaw += off;
      this.pitch = Math.max(-0.65, Math.min(0.8, -Math.atan2(at.y, Math.hypot(at.x, at.z))));
    } else this.pitch = 0.04;
  }
  /** The view while aiming: close, over the shoulder, and closing in as the bow is drawn. */
  private over() {
    const s = this.stage;
    const draw = this.brawl()!.bow ?? 1;
    const way = this.gauge();
    const back = (s.camera.aspect < 0.8 ? 3.2 : 2.3) - draw * 0.35;
    let d = 0.3;
    const spot = (k: number) => this.shoulder.clone().addScaledVector(way, -k);
    while (d < back && !this.solid(spot(d + 0.25))) d += 0.15;
    const c = spot(Math.min(d, back));
    c.y = Math.max(c.y, heightAt(c.x, c.z) + 0.25);
    const q = 1 - Math.exp(-this.dt * 20);
    s.camera.position.lerp(c, q);
    s.look.lerp(c.clone().addScaledVector(way, 14), 1 - Math.exp(-this.dt * 26));
    this.lens.fov += (50 - draw * 11 - this.lens.fov) * (1 - Math.exp(-this.dt * 9));
    s.camera.fov = this.lens.fov;
    s.camera.updateProjectionMatrix();
  }
  protected forget() {
    this.act.set(null);
  }
  protected override won(b: Band) {
    (b as Beast).tag?.removeFromParent();
    const { legend, master, school } = (b as Beast).g;
    if (master !== undefined) {
      const { name, bow } = MASTERS[master];
      this.later(1300, () => this.say(name, SCHOOLS[school!].color, bow));
    }
    if (legend === undefined) return;
    this.event = null;
    const { name, color, boon } = LEGENDS[legend];
    sound.fx('legendario', { late: 1.4 });
    this.later(1400, () =>
      this.announce({
        over: 'Ha caído',
        title: name,
        more: `Su poder es tuyo: ${boon.name}`,
        color,
      }),
    );
  }
  protected soil() {
    const { x, z } = this.at;
    const wet = heightAt(x, z) < WATER + 0.05;
    // In the grass there is no dust to raise.
    return {
      dust: wet ? '#d9f4ff' : LANDS[this.land()].path,
      bare: wet || roadGap(x, z) < 2.6,
      step: this.underfoot(wet),
    };
  }
  private underfoot(wet: boolean): Fx {
    if (this.mounted()) return 'casco';
    if (wet) return 'agua';
    const { x, z } = this.at;
    if (townAt(x, z) >= 0) return 'piedra';
    const land = this.land();
    const rank = rankOf(land);
    if (rank === 1) return 'nieve';
    if (rank === 2 || rank === 4) return 'arena';
    return rank === 5 || land === GLASS ? 'piedra' : 'hierba';
  }
  protected mood(): { piece: Tune; air: Air } {
    const now = Date.now();
    const { x, z } = this.at;
    const land = this.land();
    const rank = rankOf(land);
    const dark = isNight(now);
    const town = townAt(x, z, 6) >= 0;
    const { kind, k } = weatherAt(this.region(), now);
    const rain = kind === 'lluvia' ? k : 0;
    // Only where something grows is there somebody to sing.
    const green = rank === 0 || rank === 3 ? 1 : rank === 1 ? 0.25 : 0;
    const wood = land === WOOD || land === JUNGLE || land === PINES;
    // A shore is heard from a few steps away.
    const wet = [0, 1, 2, 3, 4, 5].some(
      (i) => heightAt(x + Math.sin(i * 1.05) * 9, z + Math.cos(i * 1.05) * 9) < WATER,
    );
    const air: Air = {
      viento: (rank === 1 ? 1 : rank === 2 || rank > 3 ? 0.8 : 0.4) + this.body.high * 0.02,
      lluvia: rain,
      truenos: rain > 0.6 ? 1 : 0,
      agua: wet ? 0.8 : land === VALE ? 0.4 : 0,
      pajaros: dark || rain > 0.4 ? 0 : green * (wood ? 1.6 : 1),
      grillos: dark && rain < 0.4 ? green : 0,
      noche: dark && wood ? 1.5 : dark ? green * 0.6 : 0,
      gente: town && !dark ? 1 : 0,
      crujidos: rank === 5 || land === CRATER ? 0.8 : 0,
    };
    if (this.event) return { piece: 'leyenda', air: { viento: 1.4, crujidos: 1 } };
    if (town) return { piece: 'ciudad', air };
    if (rank === 1) return { piece: 'nieve', air };
    if (rank === 2) return { piece: 'desierto', air };
    if (rank > 3) return { piece: 'paramo', air };
    return { piece: dark ? 'noche' : 'campo', air };
  }
  /** Where the phone can, figures also cast their own shadow. */
  protected override settle(a: Actor, size: number) {
    const spot = super.settle(a, size);
    casts(a.root, a.rig.skin.ink);
    a.rig.skin.u.uShade.value = Math.max(2.3, a.height * 1.35);
    if (QUALITY[level()].shadow) (spot.material as MeshBasicMaterial).opacity = 0.5;
    return spot;
  }

  /* ---------- every frame ---------- */
  protected busy() {
    return (
      this.fallen() ||
      this.game.loading() !== null ||
      !!this.game.levelUp() ||
      !!this.note() ||
      !!this.line() ||
      !!this.menu() ||
      !!this.flight ||
      this.caught ||
      !!this.found() ||
      !!this.gate() ||
      !!this.talk() ||
      !!this.game.scene() ||
      this.atlas() ||
      this.satchel() ||
      !!this.bench()
    );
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
  /** Seconds since the last frame, however slow time goes. */
  private real = 0;
  private frame(real: number) {
    this.real = Math.min(0.1, real);
    const dt = this.tempo(real);
    const now = performance.now();
    // The first seconds, while everything is being built, do not count.
    if (this.frames > 150) {
      const less = this.pulse.beat(now - this.beatAt);
      if (less === 'nivel') this.world.tune();
      if (less) this.stage.sharpness(QUALITY[level()].pixels * this.pulse.share);
    }
    this.beatAt = now;
    if (this.frames++ === 3) this.veil.set(false);
    const hidden = this.game.loading() !== null;
    const busy = this.busy();
    this.cue(dt, busy);
    if (this.talk() && this.typed() < this.words().length) {
      this.pen += real * 48;
      this.typed.set(Math.floor(this.pen));
      sound.fx('habla');
    }
    this.walk(dt, busy);
    this.survive(dt, busy);
    this.clash(dt, busy);
    this.slow += dt;
    let busyHands = false;
    if (this.slow > 0.8) {
      if (!hidden) this.omens(this.slow, busy);
      if (!hidden) this.dares(this.slow, busy);
      this.slow = 0;
      this.survey();
    } else if (this.errands.size) {
      const [key, build] = [...this.errands][0];
      this.errands.delete(key);
      build();
      busyHands = true;
    }
    this.haunted(dt);
    // One heavy thing per frame: a town, a monster or a person.
    const made = busyHands || (this.frames > 4 && this.raise());
    for (const b of this.beasts.values()) this.think(b, dt, busy);
    this.follow(dt);
    this.fish(dt);
    for (const p of this.people) {
      if (!p.actor) continue;
      const far = this.gap(p);
      const edge = NEAR() * 0.9;
      p.actor.root.visible = far < edge;
      this.emerge(p.actor, far, edge, dt);
      if (far > edge) continue;
      const told = this.talk()?.who === p;
      // Whoever talks also turns a little to the camera.
      const to =
        far < 5 ? Math.atan2(this.at.x - p.x, this.at.z - p.z) + (told ? this.side * 0.6 : 0) : 0;
      if (far < 5) p.actor.root.rotation.y = turn(p.actor.root.rotation.y, to, dt * 5);
      p.actor.update(dt);
      // Names keep a similar size on screen, near or far.
      const eye = this.stage.camera.position.distanceTo(p.actor.root.position);
      p.tag!.scale.setScalar(2.1 * Math.max(0.2, Math.min(1, eye / 9)));
      p.tag!.visible = !told;
      if (p.sign) p.sign.s.visible = !told;
      p.sign?.s.position.setY(2.75 + Math.sin(performance.now() / 260) * 0.08);
    }
    for (const c of this.chests.values()) {
      const shut = !this.used(c.c.key);
      c.open += ((shut ? 0 : 1) - c.open) * Math.min(1, dt * 7);
      c.rig.bones['lid'].rotation.x = -1.9 * c.open;
      const held = !!c.camp && shut && this.guards(c.camp) > 0;
      if (c.camp) c.rig.bones['chains'].visible = held;
      c.halo.visible = shut && !held;
      const seen = c.rig.skin.u.uFade;
      seen.value = Math.min(1, seen.value + dt * 1.6);
      c.halo.scale.setScalar(seen.value);
    }
    this.hero.update(dt);
    // Everything at once behind the curtain; later, a few milliseconds in each frame.
    const rush = this.frames < 5 || hidden;
    const spare = rush ? 1e4 : this.brood.busy || made ? 1.2 : 3.5;
    this.brood.run(rush ? 1e4 : 2.6);
    this.world.update(dt, this.at, this.frames < 2 ? 0 : spare);
    if (hidden) this.load(made);
    this.pose(1 - Math.exp(-real * 9));
    this.stage.camera.lookAt(this.stage.look);
    this.stage.camera.updateMatrixWorld();
    this.brawl()!.draw();
    this.clock += dt;
    if (this.clock > 0.1 && !hidden) {
      this.clock = 0;
      this.sense();
      this.draw();
    }
    this.saved += dt;
    if (this.saved > 15 && !busy) this.keep();
  }
  private asleep = false;
  /** Where the camera is from whoever talks. */
  private side = 0;
  /** Seconds without fighting nor anything to look at, and the scene that is due once calm. */
  private calm = 0;
  private cue(dt: number, busy: boolean) {
    if (this.frames < 90 || busy || this.duel() || this.haul() || this.souls.length) this.calm = 0;
    else if ((this.calm += dt) > 1.4) {
      this.calm = -1;
      if (!this.game.cue()) return;
      this.release();
      this.unhold();
      this.keep();
    }
  }
  /** Close to whoever is talking, a little to one side. */
  private close(k: number) {
    const s = this.stage;
    const { who } = this.talk()!;
    const y = who.actor?.root.position.y ?? heightAt(who.x, who.z);
    const a = Math.atan2(this.at.x - who.x, this.at.z - who.z);
    const tall = s.camera.aspect < 0.8;
    const size = who.actor ? who.actor.root.scale.y / who.actor.size : 1;
    const spot = (turn: number, d: number) =>
      new Vector3(who.x + Math.sin(a + turn) * d, y + 1.62 * size, who.z + Math.cos(a + turn) * d);
    // Whichever side is not inside a wall.
    const turn = [0.62, -0.62, 0.3, -0.3].find((t) => !this.solid(spot(t, 2.1))) ?? 0.62;
    this.side = turn;
    const near = 1 - Math.exp(-this.dt * 7);
    s.camera.position.lerp(spot(turn, tall ? 2.3 : 1.9), k === 1 ? 1 : near);
    // The words are below on a phone held upright, so the face goes up.
    s.look.lerp(new Vector3(who.x, y + (tall ? 1.24 : 1.42) * size, who.z), k === 1 ? 1 : near);
    if (Math.abs(this.lens.fov - 40) > 0.05) {
      this.lens.fov += (40 - this.lens.fov) * near;
      s.camera.fov = this.lens.fov;
      s.camera.updateProjectionMatrix();
    }
  }
  private pose(k: number) {
    const s = this.stage;
    const { x, z } = this.at;
    const { y, speed } = this.body;
    this.plant();
    if (this.mount && this.mounted()) {
      const [up, on] = mountOf(this.game.save()!).seat;
      this.mount.a.root.position.set(x, y, z);
      const m = this.mount.a;
      m.root.rotation.y = this.face;
      // On the back of the mount, wherever its steps take it.
      const [k, high] = [m.root.scale.y, m.rig.rest['bodyPos'][1]];
      const back = m.rig.bones['torso'];
      const seat = back.localToWorld(new Vector3(0, up / k - high, on / k));
      const tip = back.getWorldQuaternion(new Quaternion());
      const lie = new Euler().setFromQuaternion(tip, 'YXZ');
      const { root, rig } = this.hero;
      const sit = rig.rest['bodyPos'][1] - 0.09;
      root.rotation.set(lie.x * 0.45, this.face, lie.z * 0.8, 'YXZ');
      root.position.copy(seat).sub(new Vector3(0, sit, 0).applyEuler(root.rotation));
    }
    if (this.flight) return this.fly(k);
    if (this.talk()) return this.close(k);
    if (this.brawl()!.keen) {
      this.over();
      return;
    }
    if (this.level0 !== null) {
      this.pitch = this.level0;
      this.level0 = null;
    }
    const { sprinting, flying, boost, high: over } = this.body;
    const riding = this.mounted();
    // Close and low when walking; it opens up with speed and in the air.
    const pace = Math.min(1, Math.max(0, (speed - WALK) / (SPRINT - WALK)));
    const foe = riding || flying ? undefined : this.rival();
    const locked = !!foe && foe === this.fight.lock;
    // To build, a little further and from higher up.
    const yard = !!this.building();
    const asked = this.posing() ? 0.42 : yard ? Math.max(1.3, this.zoom) : this.zoom;
    const zoom = foe || riding || flying || this.shape() ? Math.max(ROOMY, asked) : asked;
    // Colossi do not fit in the usual view.
    const high = foe ? (this.brawl()!.view(foe)?.tall ?? 2) : 0;
    const want =
      (5.1 +
        pace * (flying ? 0.7 : 2) +
        (riding ? 2.6 : 0) +
        (flying ? 0.7 : 0) +
        (this.shape() ? this.hero.tall * 0.5 : 0) +
        (foe
          ? 0.9 +
            (foe.foe.boss ? 1.9 + Math.max(0, high - 3.2) * 1.15 : 0) +
            (locked ? 0.5 - this.lens.ring * 2 : 0)
          : 0)) *
        zoom +
      Math.max(0, 0.62 - s.camera.aspect) * 6 * Math.min(1, zoom);
    const slow = 1 - Math.exp(-this.dt * 2.6);
    this.lens.far += (want - this.lens.far) * (k === 1 ? 1 : slow);
    const film = this.stagey();
    const fov = 47 - film * 7 + pace * 5 + (sprinting ? 4 : 0) + (flying ? 4 : 0) + (boost ? 9 : 0);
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
    let pitch = yard ? Math.max(0.42, this.pitch) : this.pitch;
    let far = room(pitch);
    // With little room it looks from higher up.
    for (let p = pitch + 0.1; far < Math.min(4.2, most) && p < 1.45; p += 0.1) {
      const d = room(p);
      if (d > far + 0.3) [far, pitch] = [d, p];
    }
    if (far < Math.min(1.5, most - 0.1)) [far, pitch] = [6, 1];
    const c = spotAt(pitch, far);
    c.y = Math.max(c.y, heightAt(c.x, c.z) + 0.6);
    // It keeps up with who flies, or they would be a dot far ahead.
    if (flying)
      c.add(
        new Vector3(this.body.vx, this.body.vy, this.body.vz).multiplyScalar(0.11 * (1 - k) * 0.8),
      );
    const { lens } = this;
    if (film > 0.01) {
      // From the side of the two of them, low and close.
      // As far as it takes to have both in it, with some air around.
      const wide = Math.max(0.5, Math.min(1.4, s.camera.aspect));
      const d = Math.max(3, (lens.gap + 1.7) / (0.73 * wide));
      const at = new Vector3(lens.x + Math.sin(lens.way) * d, 0, lens.z + Math.cos(lens.way) * d);
      at.y = Math.max(y + 0.95, heightAt(at.x, at.z) + 0.5);
      if (!this.solid(at)) c.lerp(at, film);
    }
    s.camera.position.lerp(c, film > 0.5 ? Math.max(k, 1 - Math.exp(-this.real * 9)) : k);
    const look = new Vector3(x, y + (riding ? 2.1 : 1.35), z);
    // Looks a little ahead of the way, or between the hunter and the foe.
    if (foe)
      look.lerp(
        new Vector3(foe.x, heightAt(foe.x, foe.z) + Math.max(1.3, high * 0.45), foe.z),
        locked ? 0.42 : 0.2,
      );
    else
      look.add(
        new Vector3(this.body.vx, flying ? this.body.vy : 0, this.body.vz).multiplyScalar(0.1),
      );
    if (film > 0.01)
      look.lerp(
        // Upright, the buttons take the lower half.
        new Vector3(lens.x, y + 1.05 - Math.max(0, 1 - s.camera.aspect) * 1.1, lens.z),
        film,
      );
    s.look.lerp(look, Math.min(1, k * 1.3));
  }
  /** The end of a fight has a view of its own: how much of it there is now, from 0 to 1. */
  private stagey() {
    const { lens } = this;
    const to = this.gaze ? null : this.brawl()!.scene;
    if (to) {
      const { x, z } = this.at;
      const line = Math.atan2(to.x - x, to.z - z);
      if (lens.film < 0.02) {
        // It stays on the side of the line where it already was.
        const own = Math.sin(this.yaw - line) >= 0 ? 1 : -1;
        lens.way = line + own * 1.75;
        lens.film = 0.02;
      }
      // It goes round them slowly while it lasts.
      lens.way += Math.sign(Math.sin(lens.way - line) || 1) * -0.22 * this.real;
      // Where the body is, that may have gone further than whoever it was.
      const hip = this.brawl()!.view(to)?.rig.bones['body'];
      const o = hip ? hip.getWorldPosition(new Vector3()) : to;
      const gap = Math.min(7, Math.hypot(o.x - x, o.z - z));
      const n = lens.film < 0.1 ? 1 : 1 - Math.exp(-this.real * 11);
      lens.x += ((x + o.x) / 2 - lens.x) * n;
      lens.z += ((z + o.z) / 2 - lens.z) * n;
      lens.gap += (gap - lens.gap) * n;
      this.yaw = turn(this.yaw, lens.way, this.real * 2.2);
    }
    lens.film += ((to ? 1 : 0) - lens.film) * (1 - Math.exp(-this.real * (to ? 7 : 3)));
    if (!to && lens.film < 0.02) lens.film = 0;
    return lens.film;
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
      const tall = SIZES[h.kind][2];
      if (p.y > tall + 0.3 || Math.abs(ox) > 6 || Math.abs(oz) > 6) return false;
      if (h.kind === 'torre' || h.kind === 'molino') return Math.hypot(ox, oz) < h.w + 0.2;
      const [c, s] = [Math.cos(h.face), Math.sin(h.face)];
      const [ax, az] = [Math.abs(ox * c - oz * s), ox * s + oz * c];
      // Stalls and the like are small: only the camera inside them is a bother.
      if (h.w < 1.5) return ax < h.w && Math.abs(az) < h.d;
      // At the door of a shop the awning is overhead, and does not count.
      const under = Math.hypot(this.at.x - doorOf(h).x, this.at.z - doorOf(h).z) < 2.2;
      if (p.y > tall - 2.9) return ax < h.w * 1.22 + 0.2 && Math.abs(az) < h.d * 1.3 + 0.2;
      const porch = OPEN.includes(h.kind) && p.y > 1.8 && !under ? 1.25 : 0.12;
      return ax < h.w * 1.04 + 0.12 && az > -h.d * 1.04 - 0.12 && az < h.d + porch;
    });
  }
  private walk(dt: number, busy: boolean) {
    const b = this.body;
    if (this.flight && (this.flight.t += dt) > 5.5) this.leave(this.flight.site);
    const mount = this.mounted() ? this.mount : undefined;
    const { x, l } = this.steer(dt, busy, mount ? mountOf(this.game.save()!).speed : 0);
    const v = b.speed;
    // The camera drifts behind when walking to a side, so one thumb is enough.
    this.idle += this.gaze || this.brawl()!.keen ? -this.idle : dt;
    // Walking or fighting ends the portrait.
    if (this.posing() && (l > 0.15 || this.fight.active)) this.portrait();
    if (this.gaze) this.orbit = null;
    if (this.orbit !== null) {
      this.yaw = turn(this.yaw, this.orbit, dt * 5);
      if (Math.abs(Math.sin((this.yaw - this.orbit) / 2)) < 0.01) this.orbit = null;
    }
    if (!this.gaze && l > 0.15) {
      const hand = this.controls.device() === 'touch';
      if (!this.fight.lock && hand) this.yaw -= x * dt * (0.7 + Math.min(1, v / RUN) * 0.45);
      if (hand && this.idle > 2.5)
        this.pitch += ((b.flying ? 0.4 : 0.17) - this.pitch) * Math.min(1, dt * 0.5);
    }
    const foe = !busy && !mount && !b.flying ? this.rival() : undefined;
    const fixed = !!foe && foe === this.fight.lock;
    // Hand to hand it opens to a side, or a back would hide every blow. It does so little by
    // little, and does not come and go with each step.
    const near = fixed && !!foe!.school && this.gap(foe!) < (this.lens.ring > 0.3 ? 4.6 : 3.2);
    this.lens.ring += ((near ? 1 : 0) - this.lens.ring) * (1 - Math.exp(-dt * 1.8));
    if (foe && this.idle > (fixed ? 0.35 : 1.5)) {
      // Over the shoulder, or the hunter would hide the foe.
      const side = fixed ? 0.36 + this.lens.ring * 0.6 : 0;
      const to = Math.atan2(this.at.x - foe.x, this.at.z - foe.z) + side;
      // Fixed, the view stays behind the hunter; otherwise it only helps a little.
      if (this.gap(foe) > 0.8) this.yaw = turn(this.yaw, to, dt * (fixed ? 5 : 0.6));
      if (fixed) this.pitch += (0.3 - this.lens.ring * 0.1 - this.pitch) * Math.min(1, dt * 1.5);
    }

    if (!mount) return;
    const m = mount.a;
    const spin = Math.atan2(Math.sin(this.face - this.course), Math.cos(this.face - this.course));
    this.course = this.face;
    const before = m.gait?.phase ?? 0;
    m.tread(b.free < 0.3 ? v * 0.12 : v, dt, spin / Math.max(dt, 1e-3));
    m.air = !b.aloft ? null : b.vy > 0 ? 'sube' : 'baja';
    m.update(dt);
    if (level() === 'alta' || level() === 'ultra')
      this.stage.rush = b.sprinting && !b.aloft ? Math.max(0, m.gait!.run - 1.2) : 0;
    const beat = Math.floor(before / Math.PI) !== Math.floor(m.gait!.phase / Math.PI);
    if (beat && !b.aloft)
      for (const late of [0, 0.09]) sound.fx('casco', { late, k: 0.5 + Math.min(0.6, v / 20) });
    if (beat && !b.aloft && m.gait!.run > 1.3) this.kick(v);
  }
  /** Where the mount was heading. */
  private course = 0;
  /** What the paws throw back at a gallop: dust from the roads, and grass elsewhere. */
  private kick(v: number) {
    const { dust, bare } = this.soil();
    const back = this.face + Math.PI;
    const at = new Vector3(
      this.at.x + Math.sin(back) * 0.7,
      this.body.y + 0.15,
      this.at.z + Math.cos(back) * 0.7,
    );
    if (bare) for (const s of [-0.5, 0.5]) this.puff(at, dust, 0.5 + v * 0.035, back + s);
    else debris(this.stage, at, LANDS[this.land()].grass, 5, 0.75, 0.07);
  }
  /** From the top of a tower one leaves flying. */
  private leave(s: Site) {
    this.flight = null;
    this.face = s.face;
    this.yaw = s.face + Math.PI;
    this.body.place({ x: s.x + Math.sin(s.face) * 3.6, z: s.z + Math.cos(s.face) * 3.6 }, 13.5);
    [this.body.vx, this.body.vz] = [Math.sin(s.face) * 6, Math.cos(s.face) * 6];
    this.body.soar();
    this.game.notify('¡Vuelas! Sube, baja y acelera con los botones', '#7fd4ff');
  }
  private used(key: string) {
    return (this.game.save()?.used[key] ?? 0) > Date.now();
  }

  /** Who and what is around now. */
  /** What the last look around found missing: chests and stones, built one in each frame. */
  private readonly errands = new Map<string, () => void>();
  private survey() {
    const now = Date.now();
    this.errands.clear();
    const mine = facing(this.game.save()!);
    const list = roamers(this.at, FAR() - 6, now).filter(
      (g) => !this.used(g.key) && (g.unique !== SELF || mine),
    );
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
          enc: roamerFight(g, this.level(), randomSeed()),
          foes: [],
          gone: 0,
        });
    }
    for (const [k, b] of this.beasts)
      if (
        this.gap(b) > FAR() ||
        (!b.g.until && b.state !== 'caza') ||
        (this.used(k) && performance.now() - b.gone > 3600)
      ) {
        this.fight.remove(k);
        b.actors.forEach((a) => {
          a.root.visible = false;
          a.rise();
          // Made to look like the player as dressed that time.
          if (b.g.school || b.g.unique === SELF || b.g.legend !== undefined) return a.dispose();
          const id = b.g.monster + (this.lord(b.g) ? '*' : '');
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
    steles().forEach((s, i) => {
      const own = this.stones.get(i);
      if (this.gap(s) > 74) {
        if (own) {
          own.rig.dispose();
          own.halo.removeFromParent();
          this.stones.delete(i);
        }
        return;
      }
      if (own || this.gap(s) > 64) return;
      this.errands.set('stele' + i, () => {
        const { color } = LEGENDS[i];
        const rig = buildStele(color);
        const y = heightAt(s.x, s.z) - 0.05;
        rig.root.position.set(s.x, y, s.z);
        rig.root.rotation.y = s.face;
        casts(rig.root, rig.skin.ink);
        const halo = glow(color, 3.4);
        halo.position.set(s.x, y + 0.14, s.z);
        this.stage.scene.add(rig.root, halo);
        rig.skin.outdoors(this.world.haze);
        rig.skin.u.uFade.value = 0;
        this.stones.set(i, { rig, halo });
      });
    });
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
      this.errands.set(c.key, () => {
        const rig = buildChest(c.rank > 2, RANK_COLORS[c.rank]);
        const y = heightAt(c.x, c.z);
        rig.root.position.set(c.x, y, c.z);
        rig.root.rotation.y = c.seed % 6;
        casts(rig.root, rig.skin.ink);
        rig.skin.u.uShade.value = 0.6;
        const halo = glow('#ffd98a', 2.6);
        halo.position.set(c.x, y + 0.12, c.z);
        this.stage.scene.add(rig.root, halo);
        rig.skin.outdoors(this.world.haze);
        rig.skin.u.uFade.value = 0;
        this.chests.set(c.key, { c, rig, halo, open: 0 });
      });
    }
    for (const [k, c] of this.chests)
      if (this.gap(c.c) > 70) {
        c.rig.dispose();
        c.halo.removeFromParent();
        this.chests.delete(k);
      }
    for (const camp of camps()) {
      const key = campChest(camp);
      if (this.gap(camp) > 60 || this.chests.has(key) || this.used(key)) continue;
      this.errands.set(key, () => this.hoard(camp, key, campEnds(now)));
    }
  }
  /** Guards of a camp still standing. */
  private guards(c: Camp): number {
    return guardsOf(c, campEnds(Date.now())).filter((g) => !this.used(g.key)).length;
  }
  private hoard(camp: Camp, key: string, until: number) {
    const { x, z } = camp.chest;
    const rig = buildHoard(camp.rank);
    const y = heightAt(x, z);
    rig.root.position.set(x, y + 0.1, z);
    rig.root.rotation.y = Math.atan2(camp.x - x, camp.z - z);
    rig.root.scale.setScalar(1.25);
    casts(rig.root, rig.skin.ink);
    rig.skin.u.uShade.value = 0.8;
    const halo = glow(RANK_COLORS[Math.min(5, camp.rank + 1)], 4.4);
    halo.position.set(x, y + 0.2, z);
    this.stage.scene.add(rig.root, halo);
    const c = { key, x, z, until, rank: camp.rank, seed: Math.floor(until / 6e4) + camp.id * 7919 };
    rig.skin.outdoors(this.world.haze);
    rig.skin.u.uFade.value = 0;
    this.chests.set(key, { c, camp, rig, halo, open: 0 });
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
    if (this.call()) return true;
    // The last one is still being made.
    if (this.brood.busy) return false;
    const lives = (p: Person) => neighbour(p.name, 12 + (p.rank ?? TOWNS[p.town].rank) * 7);
    const who = this.people.find(
      (p) => !p.actor && this.gap(p) < NEAR() * 0.85 && summon(lives(p).hero.look),
    );
    if (who) {
      const h = lives(who);
      const a = (who.actor = patiently(() => buildHunter(h.hero, h.equip)));
      a.rig.skin.outdoors(this.world.haze);
      a.rig.skin.u.uFade.value = 0;
      a.root.scale.setScalar(a.size * h.size);
      this.settle(a, 1.5);
      this.brood.add(this.world.finish(a.rig));
      a.root.position.set(who.x, who.town < 0 ? heightAt(who.x, who.z) : 0.04, who.z);
      const tag = (who.tag = label(who.name, '#ffffff', 0.62));
      tag.position.y = 2.25;
      a.root.add(tag);
      this.stage.scene.add(a.root);
      return true;
    }
    const need = [...this.beasts.values()]
      .filter((b) => b.actors.length < b.enc.foes.length && this.gap(b) < NEAR() * 1.3)
      // Those of a bit further away are sent for already.
      .filter(
        (b) =>
          this.gap(b) < NEAR() &&
          (b.g.school
            ? summon(b.enc.foes[b.actors.length].hunter!.hero.look)
            : b.g.unique === SELF || drawn(b.g.monster, this.lord(b.g))),
      )
      .sort((a, b) => this.gap(a) - this.gap(b))[0];
    if (!need) return false;
    const unique = need.g.unique !== undefined;
    const lord = this.lord(need.g);
    const mirror = need.g.unique === SELF;
    const seven = need.g.legend;
    const person = need.enc.foes[need.actors.length].hunter;
    const pool =
      person || mirror || seven !== undefined
        ? undefined
        : this.spare.get(need.g.monster + (lord ? '*' : ''));
    const old = pool?.pop();
    const a =
      old ??
      patiently(() =>
        person
          ? buildHunter(person.hero, person.equip)
          : mirror
            ? this.reflection()
            : buildMonster(need.g.monster, lord),
      );
    a.rig.skin.outdoors(this.world.haze);
    a.rig.skin.u.uFade.value = 0;
    if (!old) {
      this.settle(a, person ? 1.5 : lord && !mirror ? 3 : 1.9);
      this.brood.add(this.world.finish(a.rig));
      this.stage.scene.add(a.root);
    }
    const huge = unique && UNIQUES[need.g.unique!].huge;
    a.root.scale.setScalar(
      a.size *
        (person
          ? need.g.master === undefined
            ? 1
            : 1.07
          : huge
            ? HUGE
            : mirror
              ? 1.12
              : unique
                ? 1.3
                : need.g.chief
                  ? 0.9
                  : 1),
    );
    need.actors.push(a);
    if (need.actors.length === need.enc.foes.length)
      need.foes = this.fight.add(
        need.g.key,
        need.enc,
        need.actors.map((_, k) => this.beside(need, k)),
      );
    if (seven !== undefined) {
      const { size, color } = LEGENDS[seven];
      a.root.scale.setScalar(a.size * size);
      const { u } = a.rig.skin;
      u.uRimA.value.set(color);
      u.uHue.value.set(color);
      u.uTinge.value = 0.3;
    }
    if (need.g.master !== undefined && !need.tag) {
      need.tag = label(need.enc.title, SCHOOLS[need.g.school!].color, 0.95);
      this.stage.scene.add(need.tag);
    }
    if (unique && !need.tag) {
      need.tag = label(UNIQUES[need.g.unique!].name, '#ff8094', 1.25);
      this.stage.scene.add(need.tag);
    }
    return !old;
  }

  /** Figures come out of the haze little by little, and go back into it. */
  private emerge(a: Actor, far: number, edge: number, dt: number) {
    const u = a.rig.skin.u.uFade;
    u.value = Math.min(Math.max(0, Math.min(1, (edge - far) / 10)), u.value + dt * 1.8);
  }
  /** The player, with the same clothes and somebody else inside. */
  private reflection(): Actor {
    const { hero, equip } = this.game.save()!;
    return buildHunter({ ...hero, look: pale(hero.look) }, { ...equip, casco: undefined });
  }
  /** Built as the lord of its kind. */
  private lord(g: Roamer) {
    return g.unique !== undefined || g.legend !== undefined || !!g.chief;
  }
  private think(b: Beast, dt: number, busy: boolean) {
    const far = this.gap(b);
    const seven = b.g.legend !== undefined;
    const unique = b.g.unique !== undefined || seven;
    // The mark of one of the Seven frightens whatever is weaker than its bearer.
    const shy = this.marked && !unique && (b.enc.foes[0]?.level ?? 99) <= this.level();
    // The masters wait to be asked; whoever has come looking for a fight does not.
    const sight =
      seven || b.g.dare ? 40 : unique ? 12 : shy ? 0 : b.g.master !== undefined ? 4 : 7.5;
    b.daze -= dt;
    // Nobody else dares to come in while one of them is here.
    if (this.event && !seven) b.daze = Math.max(b.daze, 1.5);
    let speed = 0;
    if (!busy && b.foes.length && !b.gone) {
      // Those that have been hit join the fight, wherever they were.
      if (b.state !== 'caza' && b.foes.some((r) => r.awake)) this.rouse(b.g.key, b);
      const home = Math.hypot(b.x - b.g.x, b.z - b.g.z);
      // Towns are safe: nobody hunts inside them.
      const safe = townAt(this.at.x, this.at.z, 3) >= 0;
      if (b.state !== 'caza' && b.daze <= 0 && far < sight && home < 10 && !safe) {
        this.rouse(b.g.key, b);
      } else if (seven && (far > 46 || safe)) {
        return this.fade(b);
      } else if (b.state === 'caza' && !seven && (home > 30 || far > 24 || safe)) {
        this.tire(b.g.key, b);
        b.daze = 2.5;
      }
      if (b.state === 'caza') {
        // The fight moves them now.
        const up = b.foes.filter((r) => r.hp > 0);
        if (up.length)
          [b.x, b.z] = [
            up.reduce((s, r) => s + r.x, 0) / up.length,
            up.reduce((s, r) => s + r.z, 0) / up.length,
          ];
      } else if (b.state === 'vuelta') {
        b.goal = { x: b.g.x, z: b.g.z };
        speed = 3.2;
        if (home < 0.6) b.state = 'calma';
      } else if (b.enc.foes.length > 1 && b.enc.foes[0].school) {
        // Two of them do not walk about: they train with each other.
        b.goal = { x: b.x, z: b.z };
        b.bout ??= { t: 1, who: 0, path: '', given: 0 };
      } else if (Math.hypot(b.goal.x - b.x, b.goal.z - b.z) < 0.4) {
        b.wait -= dt;
        if (b.wait < 0) {
          b.wait = 1 + Math.random() * 3;
          const a = Math.random() * Math.PI * 2;
          const d = b.g.camp === undefined ? 4 : 1.6;
          b.goal = { x: b.g.x + Math.cos(a) * d, z: b.g.z + Math.sin(a) * d };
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
    const shown = far < NEAR() + 8;
    b.actors.forEach((a) => {
      a.root.visible = shown;
      this.emerge(a, far, NEAR() + 7, dt);
    });
    if (shown) this.parade(b, moved, busy, dt);
    // Its name is already at the top of the screen.
    if (b.tag) b.tag.visible = b.state !== 'caza';
    b.tag?.position.set(b.x, heightAt(b.x, b.z) + (b.actors[0]?.tall ?? 2) + 0.9, b.z);
  }
  protected override shout(b: Beast) {
    super.shout(b);
    if (b.g.legend !== undefined) return void (this.stage.shake = 1.2);
    if (b.g.school) {
      const s = SCHOOLS[b.g.school];
      const m = b.g.master === undefined ? undefined : MASTERS[b.g.master];
      if (m) this.say(m.name, s.color, m.hail);
      else if (!b.g.dare) this.say(s.name, s.color, 'Pelean como tú. Mira sus manos');
      return;
    }
    if (b.g.unique !== undefined) {
      const { name, huge } = UNIQUES[b.g.unique];
      this.say(
        name,
        '#ff4f6d',
        b.g.unique === SELF ? 'El Primero' : huge ? 'Coloso' : 'Monstruo único',
      );
      this.stage.shake = 0.9;
    }
  }

  /* ---------- those who come looking for a fight ---------- */
  /** Seconds walking about until the next one: the first does not take long. */
  private bored = 30;
  private dares(dt: number, busy: boolean) {
    if (busy || this.event || this.fight.active || this.shape() || this.building()) return;
    if (townAt(this.at.x, this.at.z, 18) >= 0 || this.body.aloft || this.mounted()) return;
    if ((this.bored -= dt) > 0) return;
    this.bored = 12;
    const spot = this.before(15, 12);
    if (!spot) return;
    this.bored = 110 + Math.random() * 110;
    const rng = new Rng(randomSeed());
    const rank = regionAt(this.at.x, this.at.z);
    const school = schoolOf(rng, rank);
    const key = 'rd:' + Math.floor(Date.now() / 1000);
    const until = Date.now() + 60_000;
    const g: Roamer = { ...spot, key, until: until + 9e8, monster: 'goblin', count: 1, rank, school, dare: true }; // prettier-ignore
    const enc = { ...roamerFight(g, this.level(), randomSeed()), spotUntil: until };
    const face = Math.atan2(this.at.x - spot.x, this.at.z - spot.z);
    this.beasts.set(key, {
      ...{ g, actors: [], ...spot, face, state: 'calma', goal: { ...spot }, wait: 99 },
      ...{ daze: 2.6, enc, foes: [], gone: 0 },
    });
    sound.fx('aviso', { rate: 0.7 });
    this.say(enc.title, SCHOOLS[school].color, rng.pick(DARES));
  }
  /** Free ground in front of the view, or as near to that as there is. */
  private before(...far: number[]): At | undefined {
    return [0, 0.5, -0.5, 1.1, -1.1, 1.8, -1.8, 3.1]
      .flatMap((a) => far.map((d) => [this.yaw + Math.PI + a, d]))
      .map(([a, d]) => ({ x: this.at.x + Math.sin(a) * d, z: this.at.z + Math.cos(a) * d }))
      .find((p) => {
        const free = wander(p, 0.01, 0, 1.4);
        return Math.hypot(free.x - p.x, free.z - p.z) < 0.3 && townAt(p.x, p.z, 6) < 0;
      });
  }

  /* ---------- the Seven ---------- */
  /** The great words that cross the screen when one of them is about. */
  protected readonly omen = signal<{
    over: string;
    title: string;
    more: string;
    color: string;
    voice?: string;
  } | null>(null);
  /** The one that is here now. */
  private event: { key: string; i: number; t: number } | null = null;
  private readonly stones = new Map<number, { rig: Rig; halo: Mesh }>();
  /** Seconds walking about since the last time that they could have come. */
  private stroll = 0;
  private marked = false;
  /** What is said to whoever has just fallen before one of them. */
  protected readonly curse = signal<{ name: string; color: string } | null>(null);
  private announce(o: {
    over: string;
    title: string;
    more: string;
    color: string;
    voice?: string;
  }) {
    this.omen.set(o);
    this.later(4600, () => this.omen() === o && this.omen.set(null));
  }
  /** Now and then, when least expected, one of them comes. */
  private omens(dt: number, busy: boolean) {
    const now = Date.now();
    const save = this.game.save()!;
    this.marked = markOf(save, now) !== null;
    if (this.event && !this.beasts.has(this.event.key)) this.event = null;
    if (busy || this.event || this.fight.active || this.shape() || this.building()) return;
    if (townAt(this.at.x, this.at.z, 24) >= 0 || this.body.aloft) return;
    this.stroll += dt;
    if (this.stroll < 100 || Math.random() > dt / 360) return;
    const i = whoComes(save, now, isNight(now), new Rng(randomSeed()));
    this.stroll = 0;
    if (i !== null) this.summon(i);
  }
  /** One of the Seven, before the hunter. */
  private summon(i: number) {
    const spot = this.before(13, 10);
    if (!spot) return false;
    const { name, title, voice, color, monster } = LEGENDS[i];
    const key = 'lg:' + i;
    const until = Date.now() + 60_000;
    const g: Roamer = { ...spot, key, until: until + 9e8, monster, count: 1, rank: 5, legend: i };
    this.dismount();
    this.beasts.set(key, {
      g,
      actors: [],
      ...spot,
      face: Math.atan2(this.at.x - spot.x, this.at.z - spot.z),
      state: 'calma',
      goal: { ...spot },
      wait: 99,
      daze: 4.2,
      enc: legendFight(i, this.level(), randomSeed(), key, until),
      foes: [],
      gone: 0,
    });
    this.event = { key, i, t: 0 };
    this.controls.buzz([80, 60, 80, 60, 200]);
    sound.fx('leyenda');
    sound.fx('bramido', { late: 2.6 });
    this.stage.shake = 1;
    this.announce({ over: 'Evento legendario', title: name, more: title, color, voice });
    const at = new Vector3(spot.x, heightAt(spot.x, spot.z), spot.z);
    for (let n = 0; n < 4; n++)
      this.later(300 + n * 620, () => {
        this.stage.pillar(at, color, 1.6 + n * 0.7);
        this.stage.shockwave(at, color, 1.4 + n * 0.6);
        this.stage.shake = Math.max(this.stage.shake, 0.5 + n * 0.2);
      });
    return true;
  }
  /** The air around while one of them is here, and the light of the steles. */
  private haunted(dt: number) {
    const e = this.event;
    this.world.omen(e ? LEGENDS[e.i].color : null);
    for (const [i, s] of this.stones) {
      const { u } = s.rig.skin;
      u.uFade.value = Math.min(1, u.uFade.value + dt * 1.4);
      const t = performance.now() / 1000 + i;
      s.rig.bones['orb'].rotation.y = t * 0.8;
      s.rig.bones['orb'].position.y = 2.75 + Math.sin(t * 1.3) * 0.09;
      s.halo.scale.setScalar(u.uFade.value * (0.85 + Math.sin(t * 1.7) * 0.12));
    }
    if (!e) return;
    const b = this.beasts.get(e.key);
    if (!b?.actors.length || b.gone) return;
    e.t -= dt;
    if (e.t > 0) return;
    e.t = 0.55;
    const { color, size } = LEGENDS[e.i];
    aura(this.stage, b.actors[0].root.position, color, size * 0.95, 0.8);
  }
  /** It loses interest: it will not be back for some time. */
  private fade(b: Beast) {
    const { color, name } = LEGENDS[b.g.legend!];
    this.fight.remove(b.g.key);
    const here = !!this.event;
    b.actors.forEach((a) => {
      this.stage.burst(a.root.position.clone().setY(a.root.position.y + 1), color, 40, 2);
      a.dispose();
    });
    this.beasts.delete(b.g.key);
    this.event = null;
    // After a defeat it is only going back to wherever it sleeps.
    if (!here) return;
    this.game.lostLegend();
    this.say(`${name} se desvanece`, color, 'Te ha perdido el rastro');
  }
  /** Reads it the first time; from then on, whoever is written there can be called. */
  private stele(i: number) {
    const l = LEGENDS[i];
    if (this.game.found('e' + i)) {
      this.stage.pillar(this.spot3(steles()[i], 0), l.color, 2);
      sound.fx('piedras', { rate: 0.6 });
      return this.note.set({
        title: l.name,
        text: `«${l.verse}» ${l.tell}`,
        more: `Al pie hay una letra grabada: ${l.letter}. Vuelve a tocar la estela para desafiarle.`,
      });
    }
    const save = this.game.save()!;
    const wait = Math.ceil(away(save, Date.now()) / 60_000);
    if (this.level() < FROM)
      return this.say('La piedra calla', l.color, `Vuelve con nivel ${FROM}`);
    if (i === LAST && !ready(save))
      return this.say('Falta algo', l.color, 'Vence a los otros seis, o di la palabra');
    if (wait)
      return this.say(
        this.marked ? 'Llevas su marca' : 'La piedra está fría',
        l.color,
        `Ninguno de los Siete acudirá en ${wait} min`,
      );
    if (!this.summon(i)) this.say('Aquí no cabe', l.color, 'Busca un claro');
  }
  protected override lose(enc: Encounter) {
    super.lose(enc);
    if (enc.legend === undefined) return;
    this.curse.set(LEGENDS[enc.legend]);
    this.event = null;
  }

  /** What is within reach, and what this place is called. */
  private sense() {
    const by = (p: At, d: number) => this.gap(p) < d;
    const town = townAt(this.at.x, this.at.z);
    let act: Act | null = null;
    const rift = this.open().find((r) => by(r, 2.6));
    const chest = [...this.chests.values()].find(
      (c) => !this.used(c.c.key) && by(c.c, c.camp ? 2.4 : 1.7),
    );
    const soul = this.feel();
    const w = this.wisp();
    const held = chest?.camp ? this.guards(chest.camp) : 0;
    this.enterCamp(!!chest && held > 0, held);
    if (this.body.aloft || this.fight.active || this.building()) act = null;
    else if (w) act = { kind: 'espiritu', w };
    else if (soul) act = { kind: 'alma', soul };
    else if (this.brawl()!.hot) act = null;
    else if (rift) act = { kind: 'brecha', rift };
    else if (chest && !held) act = { kind: 'cofre', chest: chest.c };
    else if (town < 0) act = this.reach();
    else if (town >= 0) {
      const who = this.people.find((p) => p.town === town && by(p, 2.1));
      const house = TOWNS[town].houses.find((h) => enterable(h) && by(doorOf(h), 1.7));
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
              : a.kind === 'espiritu'
                ? a.w.s.key + a.w.x
                : a.kind === 'alma'
                  ? a.soul.s.key + a.soul.left
                  : a.kind === 'fuente'
                    ? a.source.key
                    : a.kind === 'talar'
                      ? a.prop.key
                      : a.kind === 'pagina'
                        ? a.page
                        : a.kind === 'estela'
                          ? a.i + '' + this.finds().has('e' + a.i)
                          : 'site' in a
                            ? siteKey(a.site) + (a.kind === 'piedra' ? a.stone : '')
                            : a.kind === 'obra'
                              ? a.i + a.piece.k
                              : a.kind === 'tienda'
                                ? a.house.x
                                : '');
    if (id(this.act()) !== id(act)) this.act.set(act);

    const region = regionAt(this.at.x, this.at.z);
    const land = landAt(this.at.x, this.at.z);
    const peak = PEAKS[peakAt(this.at.x, this.at.z, -12)];
    const name = town >= 0 ? TOWNS[town].name : (peak ?? landName(land)).name;
    this.region.set(region);
    this.land.set(land);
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
            : (peak ?? landName(land)).text,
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
    const f = this.flag();
    if (f && this.gap(f) < 7) {
      this.flag.set(null);
      this.game.notify(`Has llegado: ${f.name}`, '#ff9aaa');
    }
    this.trail.set(
      f && this.gap(f) >= 7
        ? { name: f.name, far: Math.round(this.gap(f)), turn: this.towards(f) }
        : null,
    );
  }
  /** Says where one has just walked into, and why a chest does not open. */
  private enterCamp(locked: boolean, left: number) {
    const c = camps().find((c) => this.gap(c) < CAMP + (this.camp?.id === c.id ? 6 : 1));
    if (c?.id !== this.camp?.id) {
      this.camp = c ? { id: c.id, told: false } : null;
      if (c)
        this.say(
          c.name,
          RANK_COLORS[c.rank],
          this.used(campChest(c)) ? 'Ya está saqueado' : 'Vence a los guardias y abre su cofre',
        );
    }
    if (!locked || !this.camp || this.camp.told || this.fight.active) return;
    this.camp.told = true;
    this.say(
      'Cofre encadenado',
      '#ffc94a',
      left === 1 ? 'Queda 1 grupo de guardias' : `Quedan ${left} grupos de guardias`,
    );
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
    const stele = steles().findIndex((s) => by(s, 2.4));
    if (stele >= 0) return { kind: 'estela', i: stele };
    const site = sites().find((s) => by(s, 8));
    if (site) {
      const key = siteKey(site);
      const [fx, fz] = [Math.sin(site.face), Math.cos(site.face)];
      const out = 2.2 * (site.kind === 'cueva' && site.peak !== undefined ? GRAND : 1);
      const front = { x: site.x + fx * out, z: site.z + fz * out };
      if (site.kind === 'mirador' && by(site, 3.6)) return { kind: 'mirador', site };
      if (site.kind === 'cueva' && by(front, 2) && !this.used('cv:' + site.rank + (site.n ?? '')))
        return { kind: 'cueva', site };
      if (site.kind === 'cumbre' && by(site, 3) && !this.finds().has(key))
        return { kind: 'cumbre', site };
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
    if (this.prey()) return null;
    const mine = this.game.save()!.built ?? [];
    const i = mine
      .map((p, i) => ({ i, d: this.gap(p) - PIECES[p.k].r }))
      .filter(({ i, d }) => d < 1.2 && this.useful(mine[i]))
      .sort((a, b) => a.d - b.d)[0]?.i;
    if (i !== undefined) return { kind: 'obra', piece: mine[i], i };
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

  /* ---------- actions ---------- */
  protected look(a: Act) {
    const shop = { herrero: 'hammer', alquimista: 'flask', taberna: 'mug' } as Record<
      string,
      string
    >;
    switch (a.kind) {
      case 'alma':
        return this.soulLook();
      case 'espiritu':
        return { icon: 'spirit', label: 'Capturar' };
      case 'brecha':
        return { icon: 'portal', label: 'Brecha' };
      case 'cofre':
        return { icon: 'chest', label: 'Abrir' };
      case 'hablar':
        return { icon: 'scroll', label: 'Hablar' };
      case 'cristal':
        return { icon: 'gem', label: 'Viajar' };
      case 'obra':
        return {
          icon: PIECES[a.piece.k].icon,
          label: { hoguera: 'Descansar', huerto: 'Coger', taller: 'Forjar', caldero: 'Mezclar' }[
            a.piece.k as 'hoguera'
          ],
        };
      case 'tienda':
        return { icon: shop[a.house.kind] ?? 'door', label: 'Entrar' };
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
      case 'estela':
        return this.finds().has('e' + a.i)
          ? { icon: 'crown', label: 'Desafiar' }
          : { icon: 'book', label: 'Leer' };
      case 'tablilla':
        return { icon: 'book', label: 'Leer' };
      case 'mirador':
        return { icon: 'tower', label: 'Subir' };
      case 'cueva':
        return { icon: 'portal', label: 'Entrar' };
      case 'cumbre':
        return { icon: 'crown', label: 'Conquistar' };
      case 'piedra':
        return { icon: 'star', label: SYMBOLS[a.stone].name };
    }
  }
  protected use(a: Act) {
    if (this.busy()) return;
    this.release();
    this.dismount();
    if (a.kind === 'espiritu') return this.capture(a.w);
    if (a.kind !== 'alma') this.unshape();
    switch (a.kind) {
      case 'alma':
        this.raiseSoul(a.soul);
        break;
      case 'fuente':
        this.collect(a.source);
        break;
      case 'talar':
        this.chop(a.prop);
        break;
      case 'pagina':
        this.read(a.page);
        break;
      case 'estela':
        this.stele(a.i);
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
      case 'cumbre':
        this.conquer(a.site);
        break;
      case 'cueva':
        // From now on it is on the map.
        if (this.game.found(siteKey(a.site)))
          this.game.notify('Cueva apuntada en tu mapa', '#9ff0d8');
        this.gate.set({
          ...a.site,
          key: 'cv:' + a.site.rank + (a.site.n ?? ''),
          until: new Date().setHours(24, 0, 0, 0),
        });
        break;
      case 'brecha':
        this.gate.set(a.rift);
        sound.fx('portal', { k: 0.7 });
        break;
      case 'cristal':
        this.unfold();
        break;
      case 'obra':
        this.work(a.piece, a.i);
        break;
      case 'hablar':
        this.face = Math.atan2(a.who.x - this.at.x, a.who.z - this.at.z);
        this.talk.set({ who: a.who, chat: this.game.chat(a.who.name, a.who.lines), line: 0 });
        this.write();
        if (a.who.actor)
          a.who.actor.root.rotation.y = Math.atan2(this.at.x - a.who.x, this.at.z - a.who.z);
        break;
      case 'tienda': {
        this.keep();
        this.game.visit.set({ town: a.town, house: TOWNS[a.town].houses.indexOf(a.house) });
        void this.router.navigateByUrl('/dentro');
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
          const camp = this.chests.get(c.key)?.camp;
          const rank = Math.min(5, c.rank + (camp ? 1 : 0)) as Rank;
          const loot = chestLoot(c.seed, rank, save.level, save.hero.cls, 'calma');
          if (camp) {
            loot.items = [rollLoot(new Rng(c.seed), save.level, save.hero.cls, rank)];
            loot.gold = Math.round(loot.gold * 2.2);
            loot.essence += 10 + c.rank * 4;
            loot.potions += 1;
            this.game.sacked();
            this.stage.pillar(this.spot3(c, 0), RANK_COLORS[rank], 2.2);
            this.stage.shake = 0.7;
          }
          this.game.use(c.key, c.until);
          this.game.openedChest();
          const overflow = this.game.collect(loot);
          const at = this.spot3(c);
          this.stage.burst(at, '#ffd257', 34, 1.4);
          this.stage.flash(at, '#ffe7a0', 2.4);
          sound.fx('cofre');
          if (camp) sound.fx('raro', { late: 0.7 });
          debris(this.stage, at, '#ffd257', 14, 0.9, 0.05, true);
          this.later(850, () => {
            this.caught = false;
            this.arm();
            this.found.set({
              title: camp ? 'El tesoro del campamento' : 'Cofre abierto',
              loot,
              overflow,
            });
          });
        });
      }
    }
  }
  /** What is being said, written letter by letter. */
  private pen = 0;
  private readonly typed = signal(0);
  protected readonly words = computed(() => {
    const t = this.talk();
    return t ? (t.answer ?? t.chat.lines[t.line]) : '';
  });
  protected readonly said = computed(() => this.words().slice(0, this.typed()));
  protected readonly rest = computed(() => this.words().slice(this.typed()));
  protected readonly last = computed(() => {
    const t = this.talk();
    return !!t && t.line >= t.chat.lines.length - 1;
  });
  /** What can be answered now. */
  protected readonly options = computed(() => {
    const t = this.talk();
    if (!t || t.answer || !this.last() || t.chat.kind !== 'cuento') return undefined;
    return t.chat.replies;
  });
  private write() {
    this.pen = 0;
    this.typed.set(0);
  }
  protected reply(answer: string) {
    this.talk.update((t) => t && { ...t, answer });
    this.write();
  }
  protected listen(yes = true) {
    const t = this.talk();
    if (!t) return;
    // The first touch completes the words, the next one goes on.
    if (yes && this.typed() < this.words().length) {
      this.pen = 1e4;
      return this.typed.set(this.words().length);
    }
    if (yes && !this.last()) {
      this.talk.set({ ...t, line: t.line + 1 });
      return this.write();
    }
    if (this.options()) return;
    this.talk.set(null);
    this.game.heard(t.who.name, t.chat, yes);
    this.neighbours();
  }

  /* ---------- finds ---------- */
  private collect(s: Source) {
    this.face = Math.atan2(s.x - this.at.x, s.z - this.at.z);
    if (s.kind === 'pesca') {
      this.fishing = 0;
      sound.fx('salpica', { k: 0.6 });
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
        this.controls.buzz(18);
        sound.fx(wood ? 'hachazo' : 'picazo');
        if (i < blows - 1) return;
        if (wood) sound.fx('tala');
        else sound.fx('rompe');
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
    sound.fx('recoge');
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
    this.controls.buzz(hit ? 25 : [20, 40, 20]);
    sound.fx(hit ? 'salpica' : 'niega');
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
    sound.fx('pagina');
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
    sound.fx('piedras', { rate: [1, 1.19, 1.5, 1.78][i] ?? 1 });
    this.stage.burst(this.spot3(stonesOf(s)[i], 3.6), SYMBOLS[i].color, 20, 1);
    if (list.length < 4) return;
    this.touched = { key, list: [] };
    if (list.join() !== RIDDLES[s.rank].order.join()) {
      this.stage.shake = 0.6;
      this.say('No era así', '#ff4f6d', 'Las piedras se apagan');
      sound.fx('niega');
      this.later(500, () => this.world.light(s, []));
      return;
    }
    this.caught = true;
    this.stage.pillar(this.spot3(s, 0), '#ffe08a', 2.4);
    this.stage.shake = 0.8;
    this.game.found(key);
    sound.fx('seismo');
    sound.fx('legendario', { late: 0.7 });
    this.later(1300, () => {
      this.caught = false;
      const { level, hero } = this.game.save()!;
      const rank = Math.min(5, s.rank + 1) as Rank;
      const loot = chestLoot(randomSeed(), rank, level, hero.cls, 'armas');
      loot.items = [rollLoot(new Rng(randomSeed()), level, hero.cls, rank)];
      loot.essence += 15;
      this.found.set({ title: 'La ruina se abre', loot, overflow: this.game.collect(loot) });
      this.game.did({ do: 'ruina', id: s.rank });
    });
  }
  /** The first time on the top of a mountain. */
  private conquer(s: Site) {
    const peak = PEAKS[s.peak!];
    this.act.set(null);
    if (!this.game.found(siteKey(s))) return;
    const done = PEAKS.filter((_, i) => this.finds().has('k' + i)).length;
    this.caught = true;
    this.stage.pillar(this.spot3(s, 0), '#ffe08a', 2.6);
    this.stage.shake = 0.5;
    sound.fx('legendario', { late: 0.3 });
    this.say(peak.name, '#ffd257', `Cumbre ${done} de ${PEAKS.length}`);
    this.later(1500, () => {
      this.caught = false;
      const { level, hero } = this.game.save()!;
      const rank = Math.min(5, s.rank + 1) as Rank;
      const loot = chestLoot(randomSeed(), rank, level, hero.cls, 'armas');
      loot.essence += 10 + (peak.high > 100 ? 15 : 0);
      this.found.set({ title: 'Cumbre conquistada', loot, overflow: this.game.collect(loot) });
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
  /* ---------- building ---------- */
  /** What has something to give when one comes near. */
  private useful(p: Piece) {
    if (p.k === 'hoguera') return this.hp() < 1;
    return (
      p.k === 'taller' || p.k === 'caldero' || (p.k === 'huerto' && !((p.t ?? 0) > Date.now()))
    );
  }
  private work(p: Piece, i: number) {
    this.face = Math.atan2(p.x - this.at.x, p.z - this.at.z);
    if (p.k === 'taller') return this.bench.set({ shop: 'herrero', name: 'Taller' });
    if (p.k === 'caldero') return this.bench.set({ shop: 'alquimista', name: 'Caldero' });
    this.act.set(null);
    if (p.k === 'hoguera') {
      this.vitals();
      this.game.rest();
      this.vitals();
      this.stage.burst(this.spot3(this.at, 1), '#ffb04c', 26, 1.1);
      return this.game.notify('Descansas junto al fuego. Vida al máximo', '#ffb04c');
    }
    const got = this.game.harvest(i);
    if (!got) return;
    this.hero.play('open');
    this.settled();
    this.stage.burst(this.spot3(p, 0.4), '#8fe06a', 24, 1);
    this.game.notify(
      Object.entries(got)
        .map(([m, n]) => `+${n} ${MATS[m as MatId].name}`)
        .join(' · '),
      '#9cf07a',
    );
  }
  /** From the bag to the work. */
  protected plan() {
    this.stow();
    if (this.busy()) return;
    if (this.fight.active) return this.game.notify('Termina antes el combate', 'var(--blood)');
    this.dismount();
    this.unshape(true);
    if (this.posing()) this.portrait();
    this.act.set(null);
    this.turns = 0;
    this.building.set('hoguera');
  }
  protected settleDown() {
    this.building.set(null);
    this.spotted = null;
    this.estate.aim(null);
  }
  protected pick(k: PieceId | 'quitar') {
    this.building.set(k);
    this.wrong.set('');
    queueMicrotask(() => {
      const i = this.kinds.indexOf(k);
      this.shelf()?.nativeElement.children[i]?.scrollIntoView({
        inline: 'center',
        block: 'nearest',
      });
    });
  }
  private readonly shelf = viewChild<ElementRef<HTMLElement>>('shelf');
  private step(d: number) {
    const n = this.kinds.length;
    this.pick(this.kinds[(this.kinds.indexOf(this.building()!) + d + n) % n]);
  }
  protected twist() {
    this.turns = (this.turns + 1) % 4;
  }
  /** The world, once more, with what stands in it now. */
  private settled() {
    const all = this.game.save()!.built ?? [];
    raiseAll(all);
    this.estate.set(all);
    const soft = all.filter((p) => PIECES[p.k].shape !== 'lado' && p.k !== 'techo');
    this.world.mow(soft.map((p) => ({ x: p.x, z: p.z, r: PIECES[p.k].r || 1.5 })));
  }
  protected put() {
    const k = this.building();
    if (!k || this.busy()) return;
    if (k === 'quitar') {
      const p = this.game.save()!.built?.[this.doomed];
      if (!p) return;
      this.game.raze(this.doomed);
      debris(this.stage, new Vector3(p.x, p.y + 0.8, p.z), '#c99a62', 14, 1, 0.09);
      this.settled();
      return;
    }
    const s = this.spotted;
    if (!s) return;
    if (s.no) return this.game.notify(s.no, 'var(--blood)');
    if (!this.game.build(s)) return this.game.notify('Te faltan materiales', 'var(--blood)');
    this.hero.play('open');
    this.controls.buzz(18);
    const at = new Vector3(s.x, s.y + 0.3, s.z);
    this.stage.burst(at, '#ffd98a', 22, 1.2);
    for (let i = 0; i < 6; i++) this.puff(at, '#d8c19a', 1, i * 1.05);
    this.settled();
  }
  /** Keeps up what one has built, and shows where the next piece goes. */
  private survive(dt: number, busy: boolean) {
    this.estate.update(dt, this.at);
    const k = this.building();
    if (!k || busy) return;
    if (this.fight.active || this.mounted()) return this.settleDown();
    const all = this.game.save()!.built ?? [];
    if (k === 'quitar') {
      this.spotted = null;
      this.doomed = pointed(this.at, this.face, all);
      this.aimed.set(this.doomed >= 0);
      return this.estate.aim(all[this.doomed] ?? null, '#ff5470');
    }
    this.spotted = aim(k, this.at, this.face, this.turns, all);
    this.wrong.set(this.spotted.no ?? '');
    this.estate.aim(this.spotted, this.ready() ? '#6dffb0' : '#ff5470');
  }
  protected override swings() {
    return !this.building();
  }
  override strike(limb: Limb = 'p') {
    if (!this.building()) super.strike(limb);
    else if (limb === 'p') this.put();
  }
  protected override perform(c: Cue) {
    if (!this.building() || this.busy()) return super.perform(c);
    if (c === 'use') this.put();
    else if (c === 'spin') this.twist();
    else if (c === 'one' || c === 'two') this.step(c === 'one' ? -1 : 1);
    else if (c === 'menu') this.settleDown();
    else if (c === 'jump' || c === 'potion' || c === 'bag') super.perform(c);
  }

  protected cave(r: Rift) {
    return r.key.startsWith('cv');
  }
  /** Those of the mountains go further down. */
  protected deep(r: Rift) {
    return this.cave(r) && Number(r.key.slice(4)) >= 10;
  }

  /* ---------- mount and menu ---------- */
  protected saddle() {
    if (this.busy()) return;
    if (this.mounted()) return this.dismount();
    if (this.body.flying)
      return this.game.notify('Baja al suelo para llamar a tu montura', '#7fd4ff');
    this.unshape(true);
    const m = mountOf(this.game.save()!);
    if (!drawn(m.monster, m.boss)) return void this.later(80, () => this.saddle());
    if (this.mount?.id !== m.id) {
      this.mount?.a.dispose();
      const a = buildMount(m);
      this.settle(a, 2);
      this.stage.scene.add(a.root);
      this.mount = { id: m.id, a };
    }
    this.mount.a.root.visible = true;
    this.hero.horse = this.mount.a;
    this.course = this.face;
    this.mounted.set(true);
    this.mount.a.free();
    this.mount.a.play('roar');
    sound.fx('silba');
    this.stage.burst(this.spot3(this.at, 0.5), m.hue ?? '#bcd0ff', 26, 1.2);
  }
  protected override dismount() {
    if (!this.mounted()) return;
    this.mounted.set(false);
    this.stage.rush = 0;
    this.hero.horse = null;
    this.hero.root.rotation.set(0, this.face, 0);
    this.mount!.a.root.visible = false;
    this.stage.burst(this.spot3(this.at, 0.5), '#bcd0ff', 16, 1);
  }
  protected show(tab: string) {
    if (this.busy()) return;
    this.release();
    this.unhold();
    this.unshape(true);
    this.vitals();
    this.keep();
    this.leash(true);
    this.stage.paused = true;
    TONE.value.set(1, 1, 1);
    this.menu.set(tab);
  }
  protected override openBag() {
    this.settleDown();
    super.openBag();
  }
  protected shut() {
    this.menu.set(null);
    this.redress();
    if (this.mounted() && this.mount?.id !== mountOf(this.game.save()!).id) {
      this.dismount();
      this.stage.paused = false;
      this.saddle();
    }
    this.hero.horse = this.mounted() ? this.mount!.a : null;
    this.muster();
    this.renew();
    this.world.wake();
    this.stage.paused = false;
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
      this.game.startRun(r.rank, { key: r.key, until: r.until }, this.cave(r), this.deep(r));
    this.veil.set(true);
    this.later(320, () => void this.router.navigateByUrl('/mazmorra'));
  }
  protected travel(i: number) {
    this.fold();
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
    this.fold();
    this.keep();
    void this.router.navigateByUrl('/');
  }
  protected readonly keep = () => {
    this.saved = 0;
    // Whoever has fallen already wakes up somewhere else.
    if (!this.game.save() || this.fight?.down) return;
    // Nobody wakes up at the bottom of a lake for having flown over it.
    if (LAND.height(this.at.x, this.at.z) > WATER - 0.4) this.dry = { ...this.at };
    this.game.roam({ ...(this.dry ?? this.at), face: this.face });
  };
  private dry?: At;

  /* ---------- controls ---------- */
  protected aim(e: PointerEvent, start = false) {
    // The mouse has its own way when it is held.
    if (document.pointerLockElement) return;
    const f = this.fingers;
    if (!start && f.size > 1 && f.has(e.pointerId)) {
      const gap = () => {
        const [a, b] = [...f.values()];
        return Math.hypot(a.x - b.x, a.y - b.y);
      };
      const slant = () => {
        const [a, b] = [...f.values()];
        return Math.atan2(b.y - a.y, b.x - a.x);
      };
      const [old, was] = [gap(), slant()];
      f.set(e.pointerId, { x: e.clientX, y: e.clientY });
      this.zoomBy((old + 40) / (gap() + 40));
      // Twisting both fingers turns the view.
      const d = slant() - was;
      this.yaw += Math.atan2(Math.sin(d), Math.cos(d));
      return;
    }
    if (start || f.has(e.pointerId)) f.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (start) {
      this.gaze = { x: e.clientX, y: e.clientY, id: e.pointerId };
      this.press(e, f.size < 2);
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      return;
    }
    const g = this.gaze;
    if (!g || g.id !== e.pointerId) return;
    // A finger that only touches does not move the view.
    if (this.pressing(e)) return;
    this.turnView((g.x - e.clientX) * 0.0075, (e.clientY - g.y) * 0.004);
    [g.x, g.y] = [e.clientX, e.clientY];
  }
  protected drop(e: PointerEvent) {
    this.lift(e);
    this.fingers.delete(e.pointerId);
    const [left] = this.fingers;
    this.gaze = left ? { ...left[1], id: left[0] } : null;
  }
  /** To the front of the hunter, or back behind. */
  protected portrait() {
    const on = !this.posing();
    if (on && this.busy()) return;
    if (on) this.dismount();
    this.posing.set(on);
    this.orbit = this.face + (on ? 0.35 : Math.PI);
    this.pitch = on ? 0.06 : 0.2;
  }
  /** Turns the screen of the phone, where the browser lets a page do it. */
  protected async spin() {
    const wide = innerWidth > innerHeight;
    const had = !!document.fullscreenElement;
    if (this.controls.device() !== 'touch') {
      if (had) return document.exitFullscreen();
      return document.documentElement.requestFullscreen?.().catch(() => {});
    }
    try {
      if (!had) await document.documentElement.requestFullscreen();
      const o = screen.orientation as ScreenOrientation & { lock(to: string): Promise<void> };
      await o.lock(wide ? 'portrait' : 'landscape');
    } catch {
      if (!had && document.fullscreenElement) void document.exitFullscreen();
      this.game.notify('Gira el móvil. Si no cambia, quita el bloqueo de giro', '#8fc9ff');
    }
  }
  private zoomBy(k: number) {
    if (this.posing()) {
      this.zoom = 0.42;
      this.posing.set(false);
    }
    this.zoom = Math.max(NEAREST, Math.min(FARTHEST, this.zoom * k));
    keepZoom(this.zoom);
  }
  private readonly wheel = (e: WheelEvent) => {
    e.preventDefault();
    this.zoomBy(e.deltaY > 0 ? 1.08 : 0.93);
  };

  /* ---------- maps ---------- */
  protected unfold() {
    if (this.busy()) return;
    this.release();
    this.unhold();
    this.keep();
    this.leash(true);
    this.stage.paused = true;
    this.atlas.set(true);
    sound.fx('pagina');
  }
  protected fold() {
    this.atlas.set(false);
    this.stage.paused = false;
  }
  /** Where the tale goes on. */
  protected aimOf(): At | undefined {
    const step = stepOf(this.game.save()!);
    return step && this.whereIs(step.goal);
  }
  /** Small map, turned the way the camera looks. */
  private draw() {
    const g = this.mini().nativeElement.getContext('2d');
    if (!g || !chart) return;
    const S = 1.35;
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
    TOWNS.forEach((t) => mark(t, '#7fd4ff', 7, this.gap(t) < 420));
    for (const s of sites()) {
      if (s.kind === 'mirador') mark(s, '#ff8f6b', 5);
      if (s.kind === 'cumbre' && !this.finds().has(siteKey(s))) mark(s, '#ffd257', 5);
    }
    for (const c of camps())
      if (this.gap(c) < 90) mark(c, this.used(campChest(c)) ? '#8b8fa8' : '#ffb347', 6);
    for (const p of this.game.save()?.built ?? [])
      if (p.k === 'tienda' || p.k === 'hoguera')
        mark(p, '#ffe9b8', 5, p.k === 'tienda' && this.gap(p) < 420);
    for (const c of this.chests.values()) if (!this.used(c.c.key)) mark(c.c, '#ffc94a', 4);
    for (const b of this.beasts.values())
      mark(
        b,
        b.g.school ? SCHOOLS[b.g.school].color : '#ff4f6d',
        b.g.unique === undefined && b.g.master === undefined ? 4 : 8,
      );
    if (this.flag()) mark(this.flag()!, '#ff7d92', 7, true);
    for (const r of this.open()) mark(r, RANK_COLORS[r.rank], 6, this.gap(r) < 220);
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

  ngOnDestroy() {
    this.quit();
    [...[...this.spare.values()].flat(), ...this.people.map((p) => p.actor), this.mount?.a].forEach(
      (a) => a?.dispose(),
    );
    this.chests.forEach((c) => c.rig.dispose());
    this.stones.forEach((s) => s.rig.dispose());
    this.estate?.dispose();
    this.world?.dispose();
    this.stage?.dispose();
  }
}
