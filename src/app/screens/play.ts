import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { GameService } from '../core/game.service';
import { TOWER_LEVEL } from '../core/tower';
import { Icon } from '../ui/icon';

/** Where to play today: the virtual world, the real street or a single dungeon. */
@Component({
  selector: 'app-play',
  imports: [Icon, RouterLink],
  template: `
    <div class="screen list">
      <span class="kanji" aria-hidden="true">冒険</span>
      <h1>¿Dónde juegas?</h1>
      <a class="mode virtual" routerLink="/mundo">
        <app-icon name="wing" [size]="44" />
        <span>
          <b class="impact">Mundo virtual</b>
          <span>Desde casa. Seis regiones con historia, encargos, monturas y brechas.</span>
        </span>
      </a>
      <a class="mode real" routerLink="/mapa">
        <app-icon name="map" [size]="44" />
        <span>
          <b class="impact">Vida real</b>
          <span>En la calle. Tu pueblo es el mapa y te mueves andando.</span>
        </span>
      </a>
      <a class="mode deep" routerLink="/mazmorra">
        <app-icon name="crown" [size]="36" />
        <span>
          <b class="impact">{{ game.run() ? 'Seguir mazmorra' : 'Mazmorra suelta' }}</b>
          <span>{{
            game.run() ? 'Tienes una a medias.' : 'Desde casa. Directo a la acción.'
          }}</span>
        </span>
      </a>
      <a class="mode rise" routerLink="/torre">
        <app-icon name="tower" [size]="36" />
        <span>
          <b class="impact">Torre del Primero</b>
          <span>{{ tower() }}</span>
        </span>
      </a>
      <p class="small dim">El personaje, el equipo y el nivel son los mismos en todos los modos.</p>
    </div>
  `,
  styles: `
    .list {
      display: grid;
      grid-template-rows: auto 1.3fr 1.3fr 1fr 1fr auto;
      gap: 12px;
      padding: calc(22px + env(safe-area-inset-top)) 18px calc(var(--nav) + 16px);
      overflow: auto;
      isolation: isolate;
      background: radial-gradient(120% 50% at 50% 0, #221a4a, transparent), var(--void);
    }
    .kanji {
      top: 0;
      right: 6px;
      font-size: 6.5rem;
      opacity: 0.14;
    }
    .mode {
      position: relative;
      isolation: isolate;
      overflow: hidden;
      display: flex;
      align-items: end;
      gap: 14px;
      min-height: 108px;
      padding: 16px 20px 18px;
      color: #fff;
      text-decoration: none;
      clip-path: polygon(
        20px 0,
        100% 0,
        100% calc(100% - 20px),
        calc(100% - 20px) 100%,
        0 100%,
        0 20px
      );
    }
    .mode:active {
      transform: translate(2px, 2px);
    }
    .mode > span {
      display: grid;
      gap: 4px;
      line-height: 1.25;
      text-shadow: 0 1px 4px rgba(0, 0, 0, 0.75);
    }
    .mode b {
      font-size: 1.5rem;
      line-height: 1.1;
      transform: skewX(-8deg);
      transform-origin: left bottom;
      text-shadow: 3px 3px 0 rgba(5, 6, 20, 0.7);
    }
    /* Each one is a small landscape: sky, sun and hills. */
    .virtual {
      background:
        linear-gradient(0deg, rgba(4, 10, 30, 0.72), transparent 62%),
        radial-gradient(
          circle at 82% 24%,
          #fff 0 16px,
          rgba(255, 255, 255, 0.35) 17px 28px,
          transparent 29px
        ),
        radial-gradient(90% 60% at 12% 112%, #4fae49 0 99%, transparent),
        radial-gradient(100% 70% at 92% 118%, #2f8a4c 0 99%, transparent),
        linear-gradient(180deg, #2f86ea, #b5def5 72%);
    }
    .real {
      background:
        linear-gradient(0deg, rgba(8, 4, 30, 0.78), transparent 66%),
        repeating-linear-gradient(68deg, transparent 0 46px, rgba(255, 214, 120, 0.75) 46px 50px),
        repeating-linear-gradient(-24deg, transparent 0 62px, rgba(180, 160, 255, 0.55) 62px 65px),
        linear-gradient(120deg, #3a2a7c, #14204e);
    }
    .deep {
      background:
        linear-gradient(0deg, rgba(10, 4, 8, 0.6), transparent 70%),
        radial-gradient(70% 130% at 84% 100%, #ff9a3c, #7c2c20 45%, transparent 75%), #1a0d14;
    }
    .rise {
      background:
        linear-gradient(0deg, rgba(8, 6, 26, 0.7), transparent 72%),
        linear-gradient(180deg, #2a2160, #a0507a 70%, #f0a066);
    }
    .rise::before {
      content: '';
      position: absolute;
      z-index: -1;
      right: 5%;
      bottom: 0;
      width: 84px;
      height: 96%;
      background: #0c0e26;
      clip-path: polygon(
        50% 0,
        60% 22%,
        70% 24%,
        68% 54%,
        86% 57%,
        84% 100%,
        16% 100%,
        14% 57%,
        32% 54%,
        30% 24%,
        40% 22%
      );
    }
    .deep b,
    .rise b {
      font-size: 1.25rem;
    }
    @media (max-height: 520px) and (orientation: landscape),
      (min-width: 900px) and (orientation: landscape) {
      .list {
        grid-template: auto minmax(0, 1fr) auto / 1.2fr 1.2fr 1fr 1fr;
        padding: 18px var(--right) calc(12px + env(safe-area-inset-bottom)) var(--left);
      }
      h1,
      .small {
        grid-column: 1 / -1;
      }
      .mode {
        flex-direction: column;
        align-items: start;
        justify-content: end;
        gap: 8px;
        padding: 14px 16px 16px;
      }
      .mode b,
      .deep b,
      .rise b {
        font-size: 1.25rem;
      }
    }
  `,
})
export class Play {
  protected readonly game = inject(GameService);
  protected readonly tower = computed(() => {
    const { best, floor } = this.game.tower();
    if (this.game.save()!.level < TOWER_LEVEL) return `Se abre en el nivel ${TOWER_LEVEL}.`;
    if (floor) return `Te esperan en el piso ${floor}.`;
    return best ? `Tu récord: piso ${best}.` : 'Sin techo. Reglas nuevas cada semana.';
  });
}
