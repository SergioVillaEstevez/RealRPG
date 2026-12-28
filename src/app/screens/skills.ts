import {
  AfterViewInit,
  Component,
  computed,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { formOf, formTime } from '../core/forms';
import { SPEC_LEVEL } from '../core/specs';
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

const H = 560;
/** Bottom to top, so the tree grows from the class emblem. */
const TIER_Y = [440, 354, 256, 158, 62];
const ROOT = { x: 50, y: 524 };
const at = (n: TreeNode) => ({ x: 17.5 + n.branch * 32.5 + n.side * 8.2, y: TIER_Y[n.tier] });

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
          <div class="slots">
            @for (k of equipped(); track $index) {
              <button [style.--c]="k.skill.color" (click)="choosing.set($any($index))">
                <app-icon [name]="k.icon" />
                <span class="clip">{{ k.skill.name }}</span>
                <span class="small dim">Cambiar</span>
              </button>
            }
          </div>
          <a class="path" routerLink="/especialidad" [style.--c]="game.spec()?.color ?? '#8f6bff'">
            <app-icon [name]="game.spec()?.icon ?? (s.level < min ? 'lock' : 'star')" />
            <b class="grow">{{
              game.spec()?.name ??
                (s.level < min ? 'Especialidad en nivel ' + min : 'Elige tu especialidad')
            }}</b>
            <app-icon name="next" [size]="18" />
          </a>
          <div class="names">
            @for (b of tree(); track b.name) {
              <p class="head" [style.color]="b.color">{{ b.name }}</p>
            }
          </div>
        </header>

        <div class="scroll" #scroll>
          <div class="tree" [style.height.px]="height">
            @for (b of tree(); track b.name; let i = $index) {
              <i
                class="beam"
                [style.--c]="b.color"
                [style.left.%]="17.5 + i * 32.5"
                [style.opacity]="0.12 + progress(i) * 0.5"
              ></i>
            }
            <svg [attr.viewBox]="'0 0 100 ' + height" preserveAspectRatio="none" aria-hidden="true">
              @for (l of links(); track l.id) {
                <path [attr.d]="l.d" />
                @if (l.on) {
                  <path class="on" [attr.d]="l.d" [style.stroke]="l.color" />
                  <path class="flow" [attr.d]="l.d" />
                }
              }
            </svg>
            @for (n of nodes(); track n.id) {
              <button
                class="node"
                [class]="n.kind"
                [class.got]="n.rank"
                [class.open]="n.open"
                [class.sel]="picked()?.id === n.id"
                [style.--c]="n.color"
                [style.left.%]="n.x"
                [style.top.px]="n.y"
                (click)="selected.set(n.id)"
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
            <div class="root" [style.top.px]="root.y" [style.--c]="s.hero.look.aura">
              <span class="shape head">{{ role() }}</span>
            </div>
          </div>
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
            @if (n.rank >= n.max) {
              <p class="small" style="color: var(--life)">
                {{ n.skill ? 'Aprendida. Elígela arriba en uno de tus dos huecos.' : 'Al máximo.' }}
              </p>
            } @else {
              <button class="btn block" [disabled]="!n.can" (click)="learn(n)">
                @if (n.missing) {
                  Gasta {{ n.missing }} más en {{ tree()[n.branch].name }}
                } @else if (!points()) {
                  Sube de nivel para ganar un punto
                } @else {
                  {{ n.rank ? 'Mejorar' : 'Aprender' }}
                }
              </button>
            }
          } @else {
            <p>
              Ganas un punto por nivel. Cada punto gastado suma 1 s a tu transformación, que ahora
              dura {{ span() }} s.
            </p>
            @if (used()) {
              <button class="btn ghost block" [disabled]="s.gold < cost()" (click)="game.respec()">
                Recuperar todos los puntos <app-icon name="coin" [size]="18" />{{ cost() }}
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
    .names {
      display: grid;
      grid-template-columns: 1fr 1fr 1fr;
      margin: 0 -6px;
      text-align: center;
      font-size: 0.9375rem;
    }
    .scroll {
      flex: 1;
      min-height: 0;
      overflow: hidden auto;
      overscroll-behavior: contain;
    }
    .tree {
      position: relative;
    }
    svg {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
    }
    path {
      fill: none;
      stroke: #3a4270;
      stroke-width: 2px;
      vector-effect: non-scaling-stroke;
    }
    path.on {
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
      top: 0;
      bottom: 90px;
      width: 128px;
      margin-left: -64px;
      background: radial-gradient(closest-side, var(--c), transparent);
      transition: opacity 0.4s;
    }
    .node {
      --s: 46px;
      position: absolute;
      width: 52px;
      height: 60px;
      margin: -26px 0 0 -26px;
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
    }
    .maestria {
      --s: 70px;
      width: 72px;
      height: 84px;
      margin: -35px 0 0 -36px;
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
      left: 50%;
      margin: -46px 0 0 -39px;
      filter: drop-shadow(0 0 12px var(--c));
      font-size: 0.8125rem;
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
    }
    @media (max-height: 520px) and (orientation: landscape),
      (min-width: 900px) and (orientation: landscape) {
      /* The tree on the right from top to bottom; on the left, what the chosen node does. */
      .page {
        display: grid;
        grid-template: auto auto auto minmax(0, 1fr) / minmax(0, 1fr) minmax(0, 1.05fr);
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
      header > .names {
        grid-area: 1 / 2;
        margin: 0;
        align-self: center;
      }
      .scroll {
        grid-area: 2 / 2 / -1;
      }
      .slots {
        margin: 8px 0;
      }
      .slots button {
        padding-inline: 12px;
      }
      .path {
        margin-bottom: 8px;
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
  private readonly scroll = viewChild<ElementRef<HTMLElement>>('scroll');
  protected readonly height = H;
  protected readonly min = SPEC_LEVEL;
  protected readonly root = ROOT;
  protected readonly selected = signal<string | null>(null);
  protected readonly choosing = signal<0 | 1 | null>(null);
  protected readonly points = this.game.skillPoints;
  protected readonly span = computed(() => {
    const s = this.game.save()!;
    return formTime(s, formOf(s) ?? { n: 1 });
  });

  private readonly cls = computed(() => this.game.save()!.hero.cls);
  protected readonly role = computed(() => className(this.cls(), this.game.save()!.hero.look.body));
  protected readonly tree = computed(() => TREES[this.cls()]);
  protected readonly used = computed(() => Object.keys(this.game.learned()).length);
  protected readonly cost = computed(() => respecCost(this.game.save()!.level));
  protected readonly known = computed(() => knownSkills(this.cls(), this.game.learned()));
  protected readonly equipped = computed(() =>
    equippedSkills(this.cls(), this.game.learned(), this.game.save()!.loadout),
  );
  protected readonly nodes = computed(() => {
    const l = this.game.learned();
    const level = this.game.save()!.level;
    return this.tree().flatMap((b) =>
      b.nodes.map((n) => {
        const rank = l[n.id] ?? 0;
        const can = canLearn(this.cls(), level, n, l);
        return {
          ...n,
          ...at(n),
          rank,
          can,
          color: b.color,
          open: can && !rank,
          missing: missing(this.cls(), n, l),
          pips: Array.from({ length: n.max }, (_, i) => i < rank),
        };
      }),
    );
  });
  protected readonly picked = computed(() => this.nodes().find((n) => n.id === this.selected()));
  protected readonly links = computed(() => {
    const all = this.nodes();
    return all.flatMap((n) => {
      const from = n.tier
        ? all.filter((m) => m.branch === n.branch && m.tier === n.tier - 1)
        : [ROOT];
      return from.map((m, i) => {
        const mid = (m.y + n.y) / 2;
        return {
          id: n.id + i,
          color: n.color,
          on: n.rank > 0 && (!('rank' in m) || (m.rank as number) > 0),
          d: `M${m.x} ${m.y}C${m.x} ${mid} ${n.x} ${mid} ${n.x} ${n.y}`,
        };
      });
    });
  });

  ngAfterViewInit() {
    const el = this.scroll()?.nativeElement;
    if (el) el.scrollTop = el.scrollHeight;
  }
  protected progress(branch: number) {
    const own = this.nodes().filter((n) => n.branch === branch);
    return own.reduce((a, n) => a + n.rank, 0) / own.reduce((a, n) => a + n.max, 0);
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
    if (n.skill) this.game.setSkill(1, n.id);
  }
  protected choose(id: string) {
    this.game.setSkill(this.choosing()!, id);
    this.choosing.set(null);
  }
}
