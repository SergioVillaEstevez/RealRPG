import {
  AfterViewInit,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { formOf, formTime } from '../core/forms';
import { ClassId } from '../core/models';
import { SPEC_LEVEL, specOf } from '../core/specs';
import { EVASIONS, nextRole, ROLES, rolesDue, rolesOf, STYLES } from '../core/styles';
import { className, Skill } from '../core/data';
import { GameService } from '../core/game.service';
import { respecCost } from '../core/rules';
import {
  canLearn,
  describe,
  equippedSkills,
  knownSkills,
  missing,
  TREES,
  TreeNode,
} from '../core/skills';
import { Icon } from '../ui/icon';

/** Metres of the wheel, in px: where each arm keeps its emblem and its tiers. */
const SIZE = 1560;
const EMBLEM = 196;
const TIER = [322, 408, 506, 604, 702];
/** To the side of the arm and away from the base. */
const spot = (n: TreeNode) => ({ u: (n.branch - 1) * 117 + n.side * 29, r: TIER[n.tier] });
/** The same place on the board, whose arms open like the hours of a clock. */
const place = (u: number, r: number, arm: number) => {
  const a = (arm * Math.PI) / 3;
  return {
    x: SIZE / 2 + u * Math.cos(a) + r * Math.sin(a),
    y: SIZE / 2 + u * Math.sin(a) - r * Math.cos(a),
  };
};
const curve = (u: number, a: number, v: number, b: number) =>
  `M${u} ${-a}C${u} ${-(a + b) / 2} ${v} ${-(a + b) / 2} ${v} ${-b}`;

@Component({
  selector: 'app-skills',
  imports: [Icon, RouterLink],
  template: `
    @if (game.save(); as s) {
      <div class="screen page">
        <header>
          <div class="row between">
            <h1>Habilidades</h1>
            <p class="pts num" [class.some]="points()">
              {{ points() }} <span class="small">{{ points() === 1 ? 'punto' : 'puntos' }}</span>
            </p>
          </div>
          <div class="roles" role="tablist">
            @for (a of arms(); track a.c) {
              <button
                role="tab"
                [attr.aria-selected]="focus() === a.c"
                [class.on]="focus() === a.c"
                [class.hand]="s.hero.cls === a.c"
                [style.--c]="a.color"
                (click)="go(a.c)"
                [class.asleep]="!a.awake"
                [attr.aria-label]="a.name + ', ' + (a.awake ? a.spent + ' puntos' : 'dormida')"
              >
                <app-icon [name]="a.awake || due() ? a.icon : 'lock'" [size]="24" />
                @if (!a.awake && due()) {
                  <b class="num call">!</b>
                }
                @if (a.spent) {
                  <b class="num">{{ a.spent }}</b>
                }
              </button>
            }
            <button
              class="all"
              [class.on]="!focus()"
              (click)="go(null)"
              aria-label="Ver el árbol entero"
            >
              <app-icon name="tree" [size]="24" />
            </button>
          </div>
          <div class="slots">
            @for (k of equipped(); track $index) {
              <button [style.--c]="k.skill.color" (click)="choosing.set($any($index))">
                <app-icon [name]="k.icon" />
                <span class="clip">{{ k.skill.name }}</span>
                <span class="small dim">Cambiar</span>
              </button>
            }
          </div>
          <div class="ways">
            <a class="path" routerLink="/poderes" [style.--c]="game.quirk()?.color ?? '#ff7ad1'">
              <app-icon [name]="game.quirk()?.icon ?? 'star'" />
              <b class="grow">{{
                game.quirk() ? 'Tu poder: ' + game.quirk()!.name : 'Despierta un poder'
              }}</b>
              <app-icon name="next" [size]="18" />
            </a>
            <a
              class="path"
              routerLink="/especialidad"
              [queryParams]="{ rol: role() }"
              [style.--c]="spec()?.color ?? '#8f6bff'"
            >
              <app-icon [name]="spec()?.icon ?? (s.level < min ? 'lock' : 'star')" />
              <b class="grow">{{
                spec()?.name ??
                  (s.level < min ? 'Especialidad en nivel ' + min : 'Especialidad de ' + name())
              }}</b>
              <app-icon name="next" [size]="18" />
            </a>
            @if (s.level >= 40) {
              <a
                class="path"
                routerLink="/monarca"
                [style.--c]="game.monarch()?.color ?? '#c9962e'"
              >
                <app-icon name="crown" />
                <b class="grow">{{
                  game.monarch()?.name ?? (s.monarch ? 'Elige tu trono' : 'El trono vacío')
                }}</b>
                <app-icon name="next" [size]="18" />
              </a>
            }
          </div>
        </header>

        <div
          class="view"
          #view
          [class.far]="!focus()"
          (pointerdown)="down($event)"
          (pointermove)="drag($event)"
          (pointerup)="up()"
          (pointercancel)="up()"
          (wheel)="roll($event)"
        >
          <div
            class="board"
            [class.still]="!!grip"
            [style.--a]="turn() + 'deg'"
            [style.transform]="where()"
          >
            @for (a of arms(); track a.c; let i = $index) {
              <button
                class="beam"
                tabindex="-1"
                aria-hidden="true"
                [style.--c]="a.color"
                [style.transform]="'rotate(' + i * 60 + 'deg)'"
                [style.opacity]="0.2 + 0.5 * a.done"
                (click)="go(a.c)"
              ></button>
            }
            <svg [attr.viewBox]="'0 0 ' + size + ' ' + size" aria-hidden="true">
              @for (l of links(); track l.id) {
                <g [attr.transform]="l.turn">
                  <path [attr.d]="l.d" />
                  @if (l.on) {
                    <path class="on" [attr.d]="l.d" [style.stroke]="l.color" />
                    <path class="flow" [attr.d]="l.d" />
                  }
                </g>
              }
            </svg>
            @for (n of nodes(); track n.id) {
              <button
                class="node"
                [class]="n.kind"
                [class.asleep]="!n.awake"
                [class.got]="n.rank"
                [class.open]="n.open"
                [class.sel]="picked()?.id === n.id"
                [style.--c]="n.color"
                [style.left.px]="n.x"
                [style.top.px]="n.y"
                [tabindex]="focus() === n.cls ? 0 : -1"
                (click)="pick(n)"
                (focus)="near(n)"
                [attr.aria-label]="n.name + ', ' + n.rank + ' de ' + n.max"
              >
                <span class="shape"
                  ><app-icon [name]="n.icon" [size]="n.kind === 'pasiva' ? 22 : 30"
                /></span>
                <span class="pips">
                  @for (p of n.pips; track $index) {
                    <i [class.on]="p"></i>
                  }
                </span>
              </button>
            }
            @for (a of arms(); track a.c) {
              <button
                class="root"
                [style.left.px]="a.x"
                [style.top.px]="a.y"
                [style.--c]="a.color"
                [class.asleep]="!a.awake"
                (click)="go(a.c)"
              >
                <span class="shape"
                  ><app-icon [name]="a.awake ? a.icon : 'lock'" [size]="34"
                /></span>
                <b class="head">{{ a.name }}</b>
              </button>
            }
            <button class="root base" [style.--c]="s.hero.look.aura" (click)="go(null)">
              <span class="shape impact num">{{ s.level }}</span>
              <b class="head">Base</b>
            </button>
          </div>
          @if (focus()) {
            <div class="names" [style.translate.px]="pan().x">
              @for (b of branches(); track b.name) {
                <p class="head" [style.color]="b.color">{{ b.name }}</p>
              }
            </div>
          }
        </div>

        <div class="info win">
          @if (picked(); as n) {
            <div class="row between">
              <h2 class="grow" [style.color]="n.color">{{ n.name }}</h2>
              <span class="num dim">{{ n.rank }} / {{ n.max }}</span>
            </div>
            @if (n.skill; as k) {
              <p>{{ k.text }}</p>
              <p class="dim small">{{ facts(k) }}</p>
            } @else {
              @for (t of lines(n); track t) {
                <p>{{ t }}</p>
              }
            }
            @if (!n.awake) {
              <p class="small dim">Despierta esta clase para gastar puntos en ella.</p>
            } @else if (n.rank >= n.max) {
              <p class="small" style="color: var(--life)">
                {{ n.skill ? 'Aprendida. Elígela arriba en uno de tus dos huecos.' : 'Al máximo.' }}
              </p>
            } @else {
              <button class="btn block" [disabled]="!n.can" (click)="learn(n)">
                @if (n.missing) {
                  Gasta {{ n.missing }} más en {{ branchOf(n) }}
                } @else if (!points()) {
                  Sube de nivel para ganar un punto
                } @else {
                  {{ n.rank ? 'Mejorar' : 'Aprender' }}
                }
              </button>
            }
          } @else {
            @if (focus()) {
              <h2 [style.color]="style().color">{{ name() }}: {{ style().arm.toLowerCase() }}</h2>
              <p>{{ style().text }}</p>
              @if (asleep()) {
                @if (due()) {
                  <button class="btn gold block" (click)="wake()">Despertar esta clase</button>
                  <p class="small dim">Puedes elegir una. Su arma aparecerá en tu mochila.</p>
                } @else {
                  <p class="row">
                    <app-icon name="lock" /> Dormida. En el nivel {{ next() }} podrás elegir otra
                    clase.
                  </p>
                }
              }
              <p class="small dim">{{ evasion().label }}: {{ evasion().text }}</p>
            } @else {
              <p>
                Un solo árbol para todas las armas. Ganas un punto por nivel y lo gastas en el
                camino que quieras: lo pasivo cuenta siempre y las habilidades salen del arma que
                lleves.
              </p>
              <p class="small dim">Tu transformación dura {{ span() }} s: uno más por punto.</p>
            }
            @if (used() && !asleep()) {
              <button class="btn ghost block" [disabled]="s.gold < cost()" (click)="game.respec()">
                Recuperar los puntos <app-icon name="coin" [size]="18" />{{ cost() }}
              </button>
            }
          }
        </div>

        @if (choosing() !== null) {
          <div class="sheet-bg" (click)="choosing.set(null)">
            <div class="sheet win stack" role="dialog" (click)="$event.stopPropagation()">
              <h2>Botón {{ choosing()! + 1 }}</h2>
              @for (k of known(); track k.id) {
                <button
                  class="row opt"
                  [class.on]="equipped()[choosing()!].id === k.id"
                  [style.--c]="k.skill.color"
                  (click)="choose(k.id)"
                >
                  <app-icon [name]="k.icon" [size]="28" />
                  <span class="grow">
                    <b class="head">{{ k.skill.name }}</b>
                    <span class="small">{{ k.skill.text }}</span>
                    <span class="small dim">{{ facts(k.skill) }}</span>
                  </span>
                </button>
              }
              @if (known().length < 5) {
                <p class="dim small">Cada rama del árbol esconde otra habilidad.</p>
              }
            </div>
          </div>
        }
      </div>
    }
  `,
  styles: `
    .page {
      display: flex;
      flex-direction: column;
      padding-bottom: var(--nav);
      background: radial-gradient(90% 60% at 50% 78%, #2b2160, transparent 75%), var(--void);
    }
    header {
      position: relative;
      isolation: isolate;
      padding: calc(14px + env(safe-area-inset-top)) 16px 0;
    }
    h1 {
      font-size: 1.625rem;
    }
    .pts {
      font: 400 1.5rem/1.1 var(--impact);
      color: var(--dim);
    }
    .asleep {
      filter: grayscale(0.85) brightness(0.62);
    }
    .roles .asleep.on {
      filter: grayscale(0.5);
    }
    .pts.some {
      color: var(--gold);
    }
    .slots {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
      margin: 10px 0;
    }
    .slots button {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      gap: 0 9px;
      align-items: center;
      text-align: left;
      padding: 6px 10px;
      min-height: 48px;
      padding: 7px 18px;
      background:
        linear-gradient(90deg, var(--c) 0 5px, transparent 5px),
        linear-gradient(100deg, color-mix(in srgb, var(--c) 45%, #0b0d1c), #141a38);
      clip-path: polygon(10px 0, 100% 0, calc(100% - 10px) 100%, 0 100%);
      font: 500 0.9375rem/1.2 var(--head);
    }
    .slots app-icon {
      grid-row: span 2;
      color: var(--c);
    }
    .path {
      display: flex;
      align-items: center;
      gap: 10px;
      min-height: 46px;
      margin-bottom: 10px;
      padding: 0 18px;
      color: #fff;
      text-decoration: none;
      background: linear-gradient(100deg, color-mix(in srgb, var(--c) 70%, #0b0d1c), #1a1f42);
      clip-path: polygon(10px 0, 100% 0, calc(100% - 10px) 100%, 0 100%);
    }
    .roles {
      display: flex;
      justify-content: space-between;
      margin: 10px 0 0;
    }
    .roles button {
      --c: #8fa0d8;
      position: relative;
      width: 44px;
      height: 44px;
      display: grid;
      place-items: center;
      border-radius: 50%;
      color: color-mix(in srgb, var(--c) 70%, #fff);
      background: color-mix(in srgb, var(--c) 22%, #0b0d1c);
      box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--c) 55%, #0b0d1c);
    }
    .roles .on {
      color: #0b0d1c;
      background: var(--c);
      box-shadow: 0 0 14px var(--c);
    }
    /* The weapon in hand. */
    .roles .hand::before {
      content: '';
      position: absolute;
      inset: -4px;
      border: 2px solid #fff;
      border-radius: 50%;
    }
    .roles b {
      position: absolute;
      right: -5px;
      bottom: -4px;
      min-width: 20px;
      padding: 2px 4px;
      font-size: 0.75rem;
      line-height: 1.1;
      color: #fff;
      background: #05060f;
      border-radius: 9px;
    }
    .names {
      position: absolute;
      top: 0;
      left: calc(50% - 175px);
      width: 350px;
      display: grid;
      grid-template-columns: 1fr 1fr 1fr;
      padding: 6px 0 14px;
      text-align: center;
      font-size: 0.9375rem;
      text-shadow:
        0 0 5px #0a0b1c,
        0 0 5px #0a0b1c;
      pointer-events: none;
    }
    .view {
      position: relative;
      flex: 1;
      min-height: 0;
      /* Not even the focus may scroll it: the wheel moves by itself. */
      overflow: clip;
      touch-action: none;
      user-select: none;
    }
    .board {
      position: absolute;
      left: 50%;
      top: 50%;
      width: 1560px;
      height: 1560px;
      margin: -780px 0 0 -780px;
      transition: transform 0.7s cubic-bezier(0.3, 0.9, 0.25, 1);
      will-change: transform;
    }
    .board.still {
      transition: none;
    }
    svg {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      pointer-events: none;
    }
    svg g {
      transform-origin: 780px 780px;
    }
    path {
      fill: none;
      stroke: #3a4270;
      stroke-width: 2px;
      vector-effect: non-scaling-stroke;
    }
    .far path {
      stroke-width: 1px;
    }
    path.on,
    .far path.on {
      stroke-width: 4px;
    }
    path.flow {
      stroke: #fff;
      stroke-width: 2px;
      stroke-dasharray: 5 26;
      animation: flow 1.1s linear infinite;
    }
    @keyframes flow {
      to {
        stroke-dashoffset: -31;
      }
    }
    .beam {
      position: absolute;
      left: 580px;
      top: 20px;
      width: 400px;
      height: 700px;
      transform-origin: 200px 760px;
      background: radial-gradient(closest-side, var(--c), transparent);
    }
    .view:not(.far) .beam,
    .far .node {
      pointer-events: none;
    }
    .node,
    .root {
      /* Upright whatever the wheel does. */
      rotate: calc(-1 * var(--a));
      transition: rotate 0.7s cubic-bezier(0.3, 0.9, 0.25, 1);
    }
    .node {
      --s: 46px;
      position: absolute;
      width: 52px;
      height: 60px;
      margin: -23px 0 0 -26px;
      transform-origin: 26px 23px;
      display: grid;
      justify-items: center;
      align-content: start;
      color: #7782ab;
    }
    .activa {
      --s: 62px;
      width: 64px;
      height: 76px;
      margin: -31px 0 0 -32px;
      transform-origin: 32px 31px;
    }
    .maestria {
      --s: 70px;
      width: 72px;
      height: 84px;
      margin: -35px 0 0 -36px;
      transform-origin: 36px 35px;
    }
    .shape {
      position: relative;
      display: grid;
      place-items: center;
      width: var(--s);
      height: var(--s);
      z-index: 0;
    }
    .shape::before,
    .shape::after {
      content: '';
      position: absolute;
      inset: 0;
      z-index: -1;
      background: #46508a;
      clip-path: var(--clip);
    }
    .shape::after {
      inset: 2px;
      background: #11142b;
    }
    .pasiva {
      --clip: polygon(50% 0, 100% 50%, 50% 100%, 0 50%);
    }
    .activa,
    .root {
      --clip: polygon(50% 0, 94% 25%, 94% 75%, 50% 100%, 6% 75%, 6% 25%);
    }
    .maestria {
      --clip: polygon(
        50% 0,
        63% 18%,
        85% 15%,
        82% 37%,
        100% 50%,
        82% 63%,
        85% 85%,
        63% 82%,
        50% 100%,
        37% 82%,
        15% 85%,
        18% 63%,
        0 50%,
        18% 37%,
        15% 15%,
        37% 18%
      );
    }
    .node.open {
      color: var(--c);
    }
    .node.open .shape::before {
      background: var(--c);
      animation: call 1.1s infinite alternate;
    }
    @keyframes call {
      from {
        opacity: 0.45;
      }
    }
    .far .node {
      scale: 1.5;
    }
    .far .pips {
      visibility: hidden;
    }
    .node.got {
      color: #fff;
      filter: drop-shadow(0 0 9px var(--c));
    }
    .node.got .shape::before {
      background: var(--c);
    }
    .node.got .shape::after {
      background: radial-gradient(
        circle at 50% 30%,
        color-mix(in srgb, var(--c) 75%, #fff),
        color-mix(in srgb, var(--c) 45%, #0b0d1c) 75%
      );
    }
    .node.sel .shape {
      scale: 1.14;
    }
    .node.sel .shape::before {
      background: #fff;
      animation: none;
      opacity: 1;
    }
    .pips {
      display: flex;
      gap: 3px;
      margin-top: 1px;
    }
    .pasiva .pips {
      margin-top: 2px;
    }
    .pips i {
      width: 7px;
      height: 7px;
      rotate: 45deg;
      background: #333b66;
    }
    .pips .on {
      background: var(--c);
    }
    .root {
      --s: 78px;
      position: absolute;
      width: 110px;
      margin: -39px 0 0 -55px;
      transform-origin: 55px 39px;
      display: grid;
      justify-items: center;
      color: #fff;
      filter: drop-shadow(0 0 12px var(--c));
      font-size: 0.9375rem;
      transition:
        rotate 0.7s cubic-bezier(0.3, 0.9, 0.25, 1),
        scale 0.7s;
    }
    .root .shape::after {
      background: color-mix(in srgb, var(--c) 38%, #0b0d1c);
    }
    .far .root {
      scale: 2.3;
    }
    .far .root b {
      display: none;
    }
    .base {
      --s: 92px;
      left: 780px;
      top: 780px;
      margin-top: -46px;
      transform-origin: 55px 46px;
      font-size: 0.9375rem;
    }
    .base .shape {
      font-size: 2rem;
    }
    .root .shape::before {
      background: var(--c);
    }
    .info {
      margin: 0 10px 8px;
      padding: 13px 16px;
      display: grid;
      gap: 7px;
      min-height: 176px;
      align-content: center;
    }
    .opt {
      text-align: left;
      padding: 12px 18px;
      background: linear-gradient(90deg, var(--c) 0 5px, transparent 5px), #1a2146;
      clip-path: polygon(12px 0, 100% 0, calc(100% - 12px) 100%, 0 100%);
    }
    .opt .grow {
      display: grid;
    }
    .opt app-icon {
      color: var(--c);
    }
    .opt.on {
      background:
        linear-gradient(90deg, var(--c) 0 5px, transparent 5px),
        color-mix(in srgb, var(--c) 34%, #0b0d1c);
    }
    @media (prefers-reduced-motion: reduce) {
      .flow,
      .node .shape::before {
        animation: none !important;
      }
      .board,
      .node,
      .root {
        transition: none;
      }
    }
    @media (max-height: 520px) and (orientation: landscape),
      (min-width: 900px) and (orientation: landscape) {
      /* The tree on the right from top to bottom; on the left, what the chosen node does. */
      .page {
        display: grid;
        grid-template: auto auto auto auto minmax(0, 1fr) / minmax(0, 1fr) minmax(0, 1.05fr);
        column-gap: 14px;
        padding: 12px var(--right) 0 var(--left);
      }
      header {
        display: contents;
      }
      header > *,
      .info {
        grid-column: 1;
      }
      .view {
        grid-area: 1 / 2 / -1;
      }
      .roles {
        margin-top: 6px;
        justify-content: flex-start;
        gap: 9px;
      }
      .roles button {
        width: 38px;
        height: 38px;
      }
      .slots {
        margin: 8px 0;
      }
      .slots button {
        padding-inline: 12px;
      }
      .ways {
        display: flex;
        gap: 8px;
      }
      .path {
        flex: 1;
        min-width: 0;
        margin-bottom: 8px;
        padding: 4px 14px;
        font-size: 0.9375rem;
        line-height: 1.15;
      }
      .info {
        margin: 0 0 calc(10px + env(safe-area-inset-bottom));
        min-height: 0;
        overflow: auto;
        grid-template-columns: minmax(0, 1fr);
        align-content: safe center;
      }
      .info .btn {
        white-space: normal;
        padding-block: 6px;
      }
      h1 {
        font-size: 1.375rem;
      }
      .pts {
        white-space: nowrap;
        font-size: 1.25rem;
      }
    }
  `,
})
export class Skills implements AfterViewInit {
  protected readonly game = inject(GameService);
  private readonly view = viewChild<ElementRef<HTMLElement>>('view');
  protected readonly size = SIZE;
  protected readonly min = SPEC_LEVEL;
  protected readonly selected = signal<string | null>(null);
  protected readonly choosing = signal<0 | 1 | null>(null);
  protected readonly points = this.game.skillPoints;
  protected readonly span = computed(() => {
    const s = this.game.save()!;
    return formTime(s, formOf(s) ?? { id: 'rhaz', n: 1 });
  });

  /* ---------- where one is looking ---------- */
  /** The arm that points up, or nothing to see them all. */
  protected readonly focus = signal<ClassId | null>(null);
  protected readonly turn = signal(0);
  /** `y` is how far from the base the middle of the window is. */
  protected readonly pan = signal({ x: 0, y: 0 });
  private readonly room = signal({ w: 375, h: 330 });
  protected grip: { x: number; y: number; far: boolean } | null = null;
  protected readonly where = computed(() => {
    const { w, h } = this.room();
    const spin = ` rotate(${this.turn()}deg)`;
    if (!this.focus()) return `scale(${Math.min(w, h, 700) / (SIZE - 20)})` + spin;
    const { x, y } = this.pan();
    return `translate(${x}px, ${y}px)` + spin;
  });

  protected readonly role = computed(() => this.focus() ?? this.game.save()!.hero.cls);
  protected readonly name = computed(() => this.called(this.role()));
  protected readonly style = computed(() => STYLES[this.role()]);
  protected readonly evasion = computed(() => EVASIONS[this.style().dodge]);
  protected readonly branches = computed(() => TREES[this.role()]);
  protected readonly spec = computed(() => specOf(this.role(), this.game.save()!.specs));
  protected readonly used = computed(() => Object.keys(this.game.learned()).length);
  protected readonly cost = computed(() => respecCost(this.game.save()!.level));
  protected readonly known = computed(() => knownSkills(this.role(), this.game.learned()));
  protected readonly equipped = computed(() =>
    equippedSkills(this.role(), this.game.learned(), this.game.save()!.loadouts?.[this.role()]),
  );
  /** Roles that have been awakened, and whether another one can be now. */
  private readonly awake = computed(() => rolesOf(this.game.save()!));
  protected readonly due = computed(() => rolesDue(this.game.save()!));
  protected readonly next = computed(() => nextRole(this.game.save()!));
  protected readonly asleep = computed(() => !this.awake().includes(this.role()));
  protected wake() {
    if (!this.game.rouse(this.role())) return;
    navigator.vibrate?.(30);
    this.game.notify(`${this.name()}: tu arma está en la mochila`, this.style().color);
  }
  protected readonly nodes = computed(() => {
    const l = this.game.learned();
    const level = this.game.save()!.level;
    return ROLES.flatMap((c, arm) =>
      TREES[c].flatMap((b) =>
        b.nodes.map((n) => {
          const rank = l[n.id] ?? 0;
          const awake = this.awake().includes(c);
          const can = awake && canLearn(level, n, l);
          const { u, r } = spot(n);
          return {
            ...n,
            ...place(u, r, arm),
            u,
            r,
            arm,
            rank,
            can,
            awake,
            color: b.color,
            open: can && !rank,
            missing: missing(n, l),
            pips: Array.from({ length: n.max }, (_, i) => i < rank),
          };
        }),
      ),
    );
  });
  protected readonly arms = computed(() =>
    ROLES.map((c, i) => {
      const own = this.nodes().filter((n) => n.cls === c);
      const spent = own.reduce((a, n) => a + n.rank, 0);
      const { icon, color } = STYLES[c];
      const done = Math.min(1, spent / 24);
      const awake = this.awake().includes(c);
      return { c, icon, color, spent, done, awake, name: this.called(c), ...place(0, EMBLEM, i) };
    }),
  );
  protected readonly picked = computed(() => this.nodes().find((n) => n.id === this.selected()));
  protected readonly links = computed(() => {
    const all = this.nodes();
    const way = (arm: number) => `rotate(${arm * 60}) translate(${SIZE / 2} ${SIZE / 2})`;
    return [
      ...this.arms().map((a, i) => ({
        id: a.c,
        color: a.color,
        on: a.spent > 0,
        turn: way(i),
        d: curve(0, 40, 0, EMBLEM - 36),
      })),
      ...all.flatMap((n) =>
        (n.tier
          ? all.filter((m) => m.cls === n.cls && m.branch === n.branch && m.tier === n.tier - 1)
          : [{ u: 0, r: EMBLEM, rank: 1 }]
        ).map((m, i) => ({
          id: n.id + i,
          color: n.color,
          on: n.rank > 0 && m.rank > 0,
          turn: way(n.arm),
          d: curve(m.u, m.r, n.u, n.r),
        })),
      ),
    ];
  });

  constructor() {
    const el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const watch = new ResizeObserver(() => this.measure());
    watch.observe(el);
    inject(DestroyRef).onDestroy(() => watch.disconnect());
  }
  private measure() {
    const el = this.view()?.nativeElement;
    if (!el?.clientHeight) return;
    this.room.set({ w: el.clientWidth, h: el.clientHeight });
    if (this.focus()) this.look(this.pan().x, this.pan().y);
  }
  ngAfterViewInit() {
    const { cls } = this.game.save()!.hero;
    // First the whole of it, for a moment.
    setTimeout(() => {
      this.measure();
      this.go(cls);
    }, 420);
  }
  private called(c: ClassId) {
    return className(c, this.game.save()!.hero.look.body);
  }

  /* ---------- moving around ---------- */
  protected go(c: ClassId | null) {
    if (this.picked() && this.picked()!.cls !== c) this.selected.set(null);
    this.focus.set(c);
    if (!c) return;
    // The shortest way round.
    const to = -60 * ROLES.indexOf(c);
    const now = this.turn();
    this.turn.set(now + ((((to - now) % 360) + 540) % 360) - 180);
    this.look(0, EMBLEM - 62 + this.room().h / 2);
  }
  private look(x: number, y: number) {
    const spare = Math.max(30, 190 - this.room().w / 2);
    this.pan.set({
      x: Math.max(-spare, Math.min(spare, x)),
      y: Math.max(0, Math.min(TIER[4], y)),
    });
  }
  protected down(e: PointerEvent) {
    this.grip = this.focus() ? { x: e.clientX, y: e.clientY, far: false } : null;
  }
  protected drag(e: PointerEvent) {
    const g = this.grip;
    if (!g) return;
    const [dx, dy] = [e.clientX - g.x, e.clientY - g.y];
    if (!g.far && Math.hypot(dx, dy) < 8) return;
    // From here on it is not a tap on a node.
    if (!g.far) (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    this.grip = { x: e.clientX, y: e.clientY, far: true };
    this.look(this.pan().x + dx, this.pan().y + dy);
  }
  protected up() {
    this.grip = null;
  }
  protected roll(e: WheelEvent) {
    e.preventDefault();
    if (this.focus()) this.look(this.pan().x, this.pan().y - e.deltaY * 0.6);
  }
  /** Brings a node inside the window, for those who walk with the keys. */
  protected near(n: { u: number; r: number; cls: ClassId }) {
    if (this.focus() !== n.cls) return;
    const half = this.room().h / 2 - 60;
    const { x, y } = this.pan();
    this.look(x, Math.max(n.r - half, Math.min(n.r + half, y)));
  }
  protected pick(n: { id: string; u: number; r: number; cls: ClassId }) {
    this.selected.set(n.id);
    this.near(n);
  }

  /* ---------- what it says ---------- */
  protected branchOf(n: TreeNode) {
    return TREES[n.cls][n.branch].name;
  }
  protected lines(n: TreeNode & { rank: number }): string[] {
    const now = describe(n.fx!, Math.max(1, n.rank));
    return n.rank && n.rank < n.max
      ? [...now, ...describe(n.fx!, n.rank + 1).map((t) => 'Siguiente: ' + t)]
      : now;
  }
  protected facts(k: Skill): string {
    const list = [
      k.mult
        ? `Daño ${Math.round(k.mult * 100)}%${k.hits > 1 ? ' en ' + k.hits + ' golpes' : ''}`
        : '',
      k.heal ? `Cura ${Math.round(k.heal * 100)}%` : '',
      k.shield ? `Escudo ${Math.round(k.shield * 100)}%` : '',
      k.stun ? `Aturde ${k.stun.toLocaleString('es')} s` : '',
      `${k.mana} de maná`,
      `cada ${k.cd.toLocaleString('es')} s`,
    ];
    return list.filter(Boolean).join(' · ');
  }
  protected learn(n: TreeNode) {
    if (!this.game.learn(n.id)) return;
    navigator.vibrate?.(20);
    // A new skill goes straight to the second button the first time.
    if (n.skill) this.game.setSkill(1, n.id, n.cls);
  }
  protected choose(id: string) {
    this.game.setSkill(this.choosing()!, id, this.role());
    this.choosing.set(null);
  }
}
