import { sound } from './audio/sound';
import type { Piece } from './audio/score';
import { Component, computed, effect, inject, signal } from '@angular/core';
import {
  NavigationCancel,
  NavigationEnd,
  NavigationError,
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import { ARMS, RANK_COLORS, RANKS } from './core/data';
import { GameService } from './core/game.service';
import { GeoService } from './core/geo.service';
import { zoneAt } from './core/world';
import { hunterRank } from './core/rules';
import { rolesDue } from './core/styles';
import { Controls } from './ui/controls';
import { Icon } from './ui/icon';
import { Loading } from './ui/loading';
import { SceneView } from './ui/scene';

/** Music of the screens that have no world of their own; those that have one choose theirs. */
const OWN = /^\/(mundo|dentro|mazmorra|combate|torre)/;
const PLACES: [RegExp, Piece][] = [
  [/^\/mapa/, 'campo'],
  [/^\/tienda/, 'ciudad'],
  [/^\/(monarca|especialidad)/, 'historia'],
];

@Component({
  selector: 'app-root',
  host: { '[class.railed]': '!bare() && !game.scene()' },
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Icon, Loading, SceneView],
  template: `
    <router-outlet />

    @if (!bare() && !game.scene()) {
      <nav>
        @for (t of tabs(); track t.to) {
          <a
            [routerLink]="t.to"
            routerLinkActive="on"
            [routerLinkActiveOptions]="{ exact: t.to === '/' }"
            [style.--c]="t.color"
          >
            <i class="slab"></i>
            <span class="sign" aria-hidden="true">{{ t.kanji }}</span>
            <span class="gem"><app-icon [name]="t.icon" [size]="28" /></span>
            <span class="tag">{{ t.label }}</span>
            @if (t.to === '/habilidades' && game.skillPoints()) {
              <b class="dot num">{{ game.skillPoints() }}</b>
            }
            @if (t.to === '/misiones' && rewards()) {
              <b class="dot num">{{ rewards() }}</b>
            }
          </a>
        }
      </nav>
    }

    @if (game.toast(); as t) {
      <div class="toast head" role="status" [style.color]="t.color ?? 'var(--ink)'">
        {{ t.text }}
      </div>
    }

    @if (news(); as n) {
      <div class="feat" role="status" [style.--c]="n.color">
        <span class="hex"><app-icon [name]="n.icon" [size]="28" /></span>
        <div>
          <p class="over">{{ n.over }}</p>
          <p class="impact">{{ n.title }}</p>
        </div>
      </div>
    }

    @if (loading()) {
      <app-loading animate.leave="bye" />
    }

    @if (scene(); as id) {
      @defer (on immediate) {
        <app-scene [id]="id" (done)="told($event)" />
      } @placeholder {
        <div class="dark"></div>
      } @loading {
        <div class="dark"></div>
      } @error {
        <div class="dark">
          <p>No se ha podido cargar la escena. Revisa la conexión.</p>
          <button class="btn" (click)="told()">Seguir jugando</button>
        </div>
      }
    }

    @if (game.levelUp(); as l) {
      @if (!fighting() && !game.scene() && !loading()) {
        <div class="up" (click)="game.levelUp.set(null)">
          <i class="rush"></i>
          <span class="kanji" aria-hidden="true">覚醒</span>
          <div class="win stack" role="dialog" aria-label="Subida de nivel">
            <p class="impact lead">¡Subes de nivel!</p>
            <p class="big">{{ l }}</p>
            @if (newRank(); as r) {
              <p class="row" style="justify-content: center">
                Nuevo rango <span class="rank" [style.--rc]="r.color">{{ r.name }}</span>
              </p>
            }
            <p>
              Tienes {{ game.save()?.points }} puntos de atributos y {{ game.skillPoints() }} de
              habilidad.
            </p>
            @if (due()) {
              <p style="color: var(--gold)">Puedes despertar otra clase y llevarte su arma.</p>
            }
            <button class="btn gold block" routerLink="/habilidades">
              {{
                due()
                  ? 'Elegir clase nueva'
                  : game.quirk()
                    ? 'Mejorar tu poder'
                    : 'Árbol de habilidades'
              }}
            </button>
            <button class="btn block" routerLink="/" [queryParams]="{ ver: 'atributos' }">
              Repartir atributos
            </button>
            <button class="btn ghost block">Seguir</button>
          </div>
        </div>
      }
    }
  `,
  styles: `
    nav {
      position: absolute;
      inset: auto 0 0;
      z-index: 20;
      height: var(--nav);
      padding: 0 6px env(safe-area-inset-bottom);
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      gap: 2px;
      isolation: isolate;
    }
    /* Blade-shaped base, higher in the middle, with a lit edge. */
    nav::before,
    nav::after {
      content: '';
      position: absolute;
      inset: 12px 0 0;
      z-index: -2;
      background: linear-gradient(90deg, var(--violet), var(--system) 50%, var(--violet));
      clip-path: polygon(0 12px, 22% 12px, 26% 0, 74% 0, 78% 12px, 100% 12px, 100% 100%, 0 100%);
    }
    nav::after {
      inset: 14.5px 0 0;
      background:
        linear-gradient(180deg, transparent 40%, #090a16 90%),
        radial-gradient(circle, rgba(130, 160, 255, 0.2) 1.1px, transparent 1.5px) 0 0 / 7px 7px,
        linear-gradient(180deg, #1b2350, #0b0d1e);
    }
    nav a {
      position: relative;
      display: grid;
      justify-items: center;
      align-content: end;
      padding-bottom: 8px;
      color: #b4bfe4;
      text-decoration: none;
      -webkit-user-drag: none;
    }
    .slab {
      position: absolute;
      inset: 14px -2px 0;
      z-index: -1;
      background: linear-gradient(
        180deg,
        color-mix(in srgb, var(--c) 75%, transparent),
        transparent
      );
      clip-path: polygon(20% 0, 100% 0, 80% 100%, 0 100%);
      transform: scaleY(0);
      transform-origin: bottom;
      transition: transform 0.22s cubic-bezier(0.2, 1, 0.3, 1);
    }
    .sign {
      position: absolute;
      left: 50%;
      bottom: 2px;
      margin-left: -0.5em;
      font: 400 4.25rem/1 var(--impact);
      z-index: -1;
      color: #fff;
      opacity: 0;
      transition: opacity 0.2s;
    }
    .gem {
      position: relative;
      isolation: isolate;
      display: grid;
      place-items: center;
      width: 46px;
      height: 40px;
      transition: transform 0.25s cubic-bezier(0.3, 1.7, 0.5, 1);
    }
    .gem::before,
    .gem::after {
      content: '';
      position: absolute;
      left: 50%;
      top: 50%;
      width: 38px;
      height: 38px;
      margin: -19px;
      z-index: -1;
      rotate: 45deg;
      scale: 0;
      background: linear-gradient(135deg, #fff, var(--c) 45%);
      transition: scale 0.25s cubic-bezier(0.3, 1.7, 0.5, 1);
    }
    .gem::before {
      z-index: -2;
      background: #05060f;
      box-shadow: 0 0 18px var(--c);
    }
    .tag {
      font: 700 0.8125rem/1.1 var(--head);
    }
    .on {
      color: #fff;
    }
    .on .slab {
      transform: none;
    }
    .on .sign {
      opacity: 0.2;
    }
    .on .gem {
      color: #07070f;
      transform: translateY(-11px);
    }
    .on .gem::after {
      scale: 1;
    }
    .on .gem::before {
      scale: 1.2;
    }
    nav a:active .gem {
      transform: translateY(-5px) scale(0.92);
    }
    .dot {
      position: absolute;
      top: 13px;
      left: calc(50% + 12px);
      min-width: 22px;
      padding: 4px 6px;
      text-align: center;
      background: var(--gold);
      color: #211603;
      font-size: 0.8125rem;
      line-height: 1;
      clip-path: polygon(5px 0, 100% 0, calc(100% - 5px) 100%, 0 100%);
    }
    .on .dot {
      top: 2px;
      left: calc(50% + 18px);
    }
    .dark {
      position: absolute;
      inset: 0;
      z-index: 72;
      display: grid;
      place-content: center;
      justify-items: center;
      gap: 16px;
      padding: 24px;
      text-align: center;
      background: #04040c;
    }
    .toast {
      position: absolute;
      z-index: 60;
      left: 16px;
      right: 16px;
      top: calc(76px + env(safe-area-inset-top));
      margin: auto;
      width: fit-content;
      padding: 12px 26px;
      background: linear-gradient(90deg, #1c2660, #0b0d1e);
      clip-path: polygon(14px 0, 100% 0, calc(100% - 14px) 100%, 0 100%);
      text-align: center;
      animation: rise 0.2s;
      pointer-events: none;
    }
    .feat {
      position: absolute;
      z-index: 58;
      left: 14px;
      right: 14px;
      top: calc(14px + env(safe-area-inset-top));
      display: flex;
      align-items: center;
      gap: 14px;
      padding: 12px 22px 12px 18px;
      background:
        linear-gradient(
          112deg,
          transparent 72%,
          rgba(255, 255, 255, 0.14) 72.4% 80%,
          transparent 80.4%
        ),
        linear-gradient(90deg, color-mix(in srgb, var(--c) 42%, #14183a), #10132c 75%);
      clip-path: polygon(14px 0, 100% 0, calc(100% - 14px) 100%, 0 100%);
      pointer-events: none;
      animation: slash 3.4s both;
    }
    .feat .over {
      font: 700 0.9375rem/1.2 var(--head);
      color: var(--c);
    }
    .feat .impact {
      font-size: 1.125rem;
      line-height: 1.2;
    }
    .hex {
      flex: none;
      width: 50px;
      height: 54px;
      display: grid;
      place-items: center;
      color: #150e06;
      background: linear-gradient(140deg, #fff, var(--c) 45%);
      clip-path: polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%);
    }
    @keyframes slash {
      0% {
        transform: translateX(-110%);
      }
      9%,
      90% {
        transform: none;
        opacity: 1;
      }
      100% {
        transform: translateY(-30px);
        opacity: 0;
      }
    }
    .up {
      position: absolute;
      inset: 0;
      z-index: 70;
      display: grid;
      place-items: center;
      padding: 24px;
      background: rgba(4, 4, 14, 0.76);
      animation: fade 0.2s;
    }
    .up .win {
      width: min(100%, 340px);
      text-align: center;
      padding: 26px 22px;
      animation: open 0.35s cubic-bezier(0.2, 1, 0.3, 1);
    }
    .up {
      isolation: isolate;
      overflow: hidden;
    }
    .up .rush {
      color: rgba(140, 200, 255, 0.4);
      animation: burst 0.5s cubic-bezier(0.1, 1, 0.3, 1);
    }
    .up .kanji {
      top: 6%;
      font-size: 9rem;
      white-space: nowrap;
    }
    .lead {
      font-size: 1.375rem;
      transform: skewX(-8deg);
    }
    .big {
      font: 400 5.5rem/1 var(--impact);
      transform: skewX(-8deg);
      color: #fff;
      text-shadow:
        4px 4px 0 #2a7dff,
        0 0 30px var(--system);
    }
    @keyframes burst {
      from {
        transform: scale(2.2);
        opacity: 0;
      }
    }
    @keyframes open {
      from {
        transform: scaleY(0.05);
        opacity: 0;
      }
    }
    @media (max-height: 520px) and (orientation: landscape),
      (min-width: 900px) and (orientation: landscape) {
      nav {
        inset: 0 auto 0 0;
        width: var(--rail);
        height: auto;
        padding: 6px 0 6px env(safe-area-inset-left);
        grid-template: repeat(5, minmax(0, 1fr)) / 1fr;
      }
      nav::before,
      nav::after {
        inset: 0;
        background: linear-gradient(180deg, var(--violet), var(--system) 50%, var(--violet));
        clip-path: polygon(
          0 0,
          calc(100% - 8px) 0,
          calc(100% - 8px) 20%,
          100% 25%,
          100% 75%,
          calc(100% - 8px) 80%,
          calc(100% - 8px) 100%,
          0 100%
        );
      }
      nav::after {
        inset: 0 2.5px 0 0;
        background:
          radial-gradient(circle, rgba(130, 160, 255, 0.2) 1.1px, transparent 1.5px) 0 0 / 7px 7px,
          linear-gradient(90deg, #0b0d1e, #1b2350);
      }
      nav a {
        align-content: center;
        padding: 0 6px 0 0;
      }
      .slab {
        inset: 1px 3px 1px 0;
        background: linear-gradient(
          90deg,
          transparent,
          color-mix(in srgb, var(--c) 75%, transparent)
        );
        clip-path: polygon(0 0, 100% 0, calc(100% - 10px) 100%, 0 100%);
        transform: scaleX(0);
        transform-origin: left;
      }
      .on .slab {
        transform: none;
      }
      .sign {
        bottom: auto;
        top: 0;
      }
      .gem {
        height: 34px;
      }
      .gem::before,
      .gem::after {
        width: 26px;
        height: 26px;
        margin: -13px;
      }
      .on .gem {
        transform: translateY(-4px) scale(0.88);
      }
      nav a:active .gem {
        transform: scale(0.86);
      }
      .tag {
        font-size: 0.75rem;
      }
      .dot,
      .on .dot {
        top: 0;
        left: calc(50% + 10px);
      }
      .toast,
      .feat {
        left: calc(var(--rail) + 16px);
        max-width: 460px;
        margin: 0 auto;
      }
      .toast {
        top: 14px;
      }
      .up {
        padding: 10px var(--right) 10px var(--left);
      }
      .up .win {
        width: min(100%, 600px);
        max-height: 100%;
        overflow: auto;
        padding: 20px 24px;
        grid-template-columns: 1fr 1.25fr;
        column-gap: 22px;
        align-items: center;
      }
      .up .win > * {
        grid-column: 2;
      }
      .up .win > .lead {
        grid-area: 1 / 1;
      }
      .up .win > .big {
        grid-area: 2 / 1 / span 2;
      }
      .up .win > .row {
        grid-area: 4 / 1;
      }
    }
  `,
})
export class App {
  protected readonly game = inject(GameService);
  private readonly geo = inject(GeoService);
  private readonly router = inject(Router);
  /** The second tab goes back to wherever one last played. */
  protected readonly tabs = computed(() => [
    {
      to: '/',
      label: this.game.quirk() ? 'Héroe' : 'Cazador',
      icon: 'hunter',
      kanji: '狩',
      color: '#58c7ff',
    },
    this.game.save()?.mode === 'real'
      ? { to: '/mapa', label: 'Mapa', icon: 'map', kanji: '地', color: '#4fe08f' }
      : { to: '/jugar', label: 'Jugar', icon: 'portal', kanji: '遊', color: '#4fe08f' },
    { to: '/misiones', label: 'Misiones', icon: 'scroll', kanji: '任', color: '#ff6b84' },
    {
      to: '/habilidades',
      label: this.game.quirk() ? 'Poderes' : 'Habilidades',
      icon: 'tree',
      kanji: '技',
      color: '#a07bff',
    },
    { to: '/equipo', label: 'Equipo', icon: 'bag', kanji: '装', color: '#ffb84d' },
  ]);
  protected readonly bare = signal(true);
  private readonly url = signal('/');
  protected readonly loading = computed(() => this.game.loading() !== null);
  /** Never two worlds being built at once. */
  protected readonly scene = computed(() => (this.loading() ? null : this.game.scene()));
  protected readonly fighting = signal(false);
  protected readonly newRank = computed(() => {
    const l = this.game.levelUp();
    if (!l || hunterRank(l) === hunterRank(l - 1)) return null;
    return { name: RANKS[hunterRank(l)], color: RANK_COLORS[hunterRank(l)] };
  });

  protected readonly due = computed(
    () =>
      ARMS && rolesDue(this.game.save()!) && !(this.game.quirk() && !this.game.save()!.equip.arma),
  );
  protected readonly rewards = computed(() =>
    Object.values(this.game.waiting()).reduce((a, n) => a + n, 0),
  );
  /** One at a time, and never over a fight or another window. */
  protected readonly news = computed(() =>
    this.fighting() ||
    this.loading() ||
    this.game.scene() ||
    this.game.levelUp() ||
    this.game.toast()
      ? null
      : this.game.news()[0],
  );

  constructor() {
    // From the first moment: a gamepad also starts the game.
    inject(Controls);
    sound.listen();
    effect(() => {
      const t = this.game.toast();
      if (t) sound.fx('avisa');
    });
    effect(() => {
      if (this.game.levelUp()) sound.fx('nivel');
    });
    effect(() => {
      if (this.news()) sound.fx('logro');
    });
    // A scene of the tale has its own music, and afterwards comes back that of the place.
    effect(() => {
      const told = !!this.scene();
      const url = this.url();
      // Each scene brings its own.
      if (told) return;
      if (!OWN.test(url)) {
        sound.air({});
        sound.score(PLACES.find(([r]) => r.test(url))?.[1] ?? 'hogar');
      }
    });
    effect((done) => {
      const n = this.news();
      if (!n) return;
      const t = setTimeout(() => this.game.news.update((l) => l.filter((x) => x !== n)), 3400);
      done(() => clearTimeout(t));
    });
    // Walking counts on every screen, not only on the map.
    this.geo.onWalk = (m) => {
      const pos = this.geo.pos();
      if (pos && this.game.save()) this.game.walked(m, zoneAt(pos));
    };
    this.router.events.subscribe((e) => {
      const lost = e instanceof NavigationCancel || e instanceof NavigationError;
      if (lost || (e instanceof NavigationEnd && !e.urlAfterRedirects.startsWith('/mundo')))
        this.game.loading.set(null);
      if (!(e instanceof NavigationEnd)) return;
      this.url.set(e.urlAfterRedirects);
      this.bare.set(!!this.router.routerState.snapshot.root.firstChild?.data['bare']);
      this.fighting.set(e.urlAfterRedirects.startsWith('/combate'));
    });
  }
  protected told(answer?: string) {
    this.game.told(answer);
    if (!this.game.newborn || this.game.scene()) return;
    // The tale is told: one opens the eyes already in the world.
    this.game.newborn = false;
    this.game.loading.set(0);
    void this.router.navigateByUrl('/mundo');
  }
}
