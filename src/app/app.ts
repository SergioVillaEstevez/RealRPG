import { Component, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { RANK_COLORS, RANKS } from './core/data';
import { GameService } from './core/game.service';
import { GeoService } from './core/geo.service';
import { zoneAt } from './core/world';
import { hunterRank } from './core/rules';
import { Icon } from './ui/icon';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Icon],
  template: `
    <router-outlet />

    @if (!bare()) {
      <nav>
        <a routerLink="/" routerLinkActive="on" [routerLinkActiveOptions]="{ exact: true }"
          ><app-icon name="hunter" />Cazador</a
        >
        <a routerLink="/mapa" routerLinkActive="on"><app-icon name="map" [size]="26" />Mapa</a>
        <a routerLink="/habilidades" routerLinkActive="on"
          ><app-icon name="tree" />Habilidades
          @if (game.skillPoints(); as n) {
            <b class="dot num">{{ n }}</b>
          }
        </a>
        <a routerLink="/equipo" routerLinkActive="on"><app-icon name="bag" />Equipo</a>
      </nav>
    }

    @if (game.toast(); as t) {
      <div class="toast head" role="status" [style.color]="t.color ?? 'var(--ink)'">
        {{ t.text }}
      </div>
    }

    @if (game.levelUp(); as l) {
      @if (!fighting()) {
        <div class="up" (click)="game.levelUp.set(null)">
          <div class="win stack" role="dialog" aria-label="Subida de nivel">
            <p class="dim">Has subido al nivel</p>
            <p class="big num">{{ l }}</p>
            @if (newRank(); as r) {
              <p class="row" style="justify-content: center">
                Nuevo rango <span class="rank" [style.--rc]="r.color">{{ r.name }}</span>
              </p>
            }
            <p>
              Tienes {{ game.save()?.points }} puntos de atributos y {{ game.skillPoints() }} de
              habilidad.
            </p>
            <button class="btn gold block" routerLink="/habilidades">Árbol de habilidades</button>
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
      padding: 0 4px env(safe-area-inset-bottom);
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      background: linear-gradient(180deg, rgba(10, 12, 28, 0.86), #07070f);
      border-top: 1px solid var(--line);
    }
    nav a {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 3px;
      color: var(--dim);
      text-decoration: none;
      font: 500 0.875rem/1 var(--head);
      position: relative;
    }
    nav a.on {
      color: var(--ink);
    }
    nav a.on::before {
      content: '';
      position: absolute;
      top: -1px;
      width: 56px;
      height: 2px;
      background: var(--system);
    }
    .dot {
      position: absolute;
      top: 6px;
      left: calc(50% + 12px);
      min-width: 18px;
      padding: 3px 4px;
      text-align: center;
      background: var(--gold);
      color: #211603;
      font-size: 0.75rem;
      line-height: 1;
    }
    .toast {
      position: absolute;
      z-index: 60;
      left: 16px;
      right: 16px;
      top: calc(76px + env(safe-area-inset-top));
      margin: auto;
      width: fit-content;
      padding: 10px 18px;
      background: rgba(8, 10, 24, 0.95);
      border: 1px solid var(--line);
      text-align: center;
      animation: rise 0.2s;
      pointer-events: none;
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
    .big {
      font-size: 5rem;
      line-height: 1;
      font-weight: 700;
      color: var(--system);
      text-shadow: 0 0 26px rgba(88, 199, 255, 0.6);
    }
    @keyframes open {
      from {
        transform: scaleY(0.05);
        opacity: 0;
      }
    }
  `,
})
export class App {
  protected readonly game = inject(GameService);
  private readonly geo = inject(GeoService);
  private readonly router = inject(Router);
  protected readonly bare = signal(true);
  protected readonly fighting = signal(false);
  protected readonly newRank = computed(() => {
    const l = this.game.levelUp();
    if (!l || hunterRank(l) === hunterRank(l - 1)) return null;
    return { name: RANKS[hunterRank(l)], color: RANK_COLORS[hunterRank(l)] };
  });

  constructor() {
    // Walking counts on every screen, not only on the map.
    this.geo.onWalk = (m) => {
      const pos = this.geo.pos();
      if (pos && this.game.save()) this.game.walked(m, zoneAt(pos));
    };
    this.router.events.subscribe((e) => {
      if (!(e instanceof NavigationEnd)) return;
      this.bare.set(!!this.router.routerState.snapshot.root.firstChild?.data['bare']);
      this.fighting.set(e.urlAfterRedirects.startsWith('/combate'));
    });
  }
}
