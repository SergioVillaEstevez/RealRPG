import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { THEMES } from '../art/dungeon-world';
import { RAID_LEVEL, RANK_COLORS, RANKS } from '../core/data';
import { canEnter, dungeonLevel, DUNGEONS } from '../core/dungeon';
import { GameService } from '../core/game.service';
import { Rank } from '../core/models';
import { Icon } from '../ui/icon';
import { Delve } from './delve';

/** Choice of dungeon, or the one already being explored. */
@Component({
  selector: 'app-dungeon',
  imports: [Delve, Icon, RouterLink],
  template: `
    @if (game.run()) {
      <app-delve />
    } @else {
      <div class="screen list">
        <span class="kanji" aria-hidden="true">迷宮</span>
        <header class="row between">
          <h1>Mazmorras</h1>
          <a class="closer" routerLink="/" aria-label="Volver"><app-icon name="back" /></a>
        </header>
        <p class="dim">
          Se juegan desde casa. El mapa cambia cada vez y puedes salir y seguir más tarde.
        </p>
        @for (d of list(); track d.name; let i = $index) {
          <button
            class="gate"
            [style.--c]="d.lamp"
            [style.--w]="d.wall"
            [disabled]="!d.open"
            (click)="game.startRun(d.rank)"
          >
            <i class="mouth"><app-icon [name]="d.open ? 'portal' : 'lock'" [size]="34" /></i>
            <span class="grow">
              <span class="row">
                <span class="rank" [style.--rc]="d.color">{{ d.letter }}</span>
                <span class="num small">{{
                  d.open ? 'Nivel ' + d.level : 'Desde el nivel ' + d.from
                }}</span>
              </span>
              <b class="impact">{{ d.name }}</b>
              <span class="dim small">{{ d.text }}</span>
            </span>
          </button>
        }
      </div>
    }
  `,
  styles: `
    .list {
      overflow: auto;
      overscroll-behavior: contain;
      display: grid;
      align-content: start;
      grid-auto-rows: max-content;
      gap: 12px;
      padding: calc(18px + env(safe-area-inset-top)) 18px calc(24px + env(safe-area-inset-bottom));
      background: radial-gradient(120% 50% at 50% 0, #221a4a, transparent), var(--void);
      isolation: isolate;
    }
    .kanji {
      top: 0;
      right: 6px;
      font-size: 7.5rem;
    }
    .closer {
      display: grid;
      place-items: center;
      width: 48px;
      height: 48px;
      color: var(--ink);
    }
    .gate {
      position: relative;
      isolation: isolate;
      display: flex;
      align-items: center;
      gap: 14px;
      min-height: 104px;
      padding: 12px 18px 12px 14px;
      text-align: left;
      clip-path: polygon(
        16px 0,
        100% 0,
        100% calc(100% - 16px),
        calc(100% - 16px) 100%,
        0 100%,
        0 16px
      );
      background:
        linear-gradient(
          112deg,
          transparent 70%,
          color-mix(in srgb, var(--c) 26%, transparent) 70.3%
        ),
        linear-gradient(100deg, color-mix(in srgb, var(--w) 62%, #0a0916), #0f0f22 80%);
      box-shadow: inset 0 3px 0 var(--c);
    }
    .gate:active:not(:disabled) {
      transform: translate(2px, 2px);
    }
    .gate:disabled {
      filter: saturate(0.25) brightness(0.72);
    }
    .gate .grow {
      display: grid;
      gap: 3px;
    }
    .gate b {
      font-size: 1.1875rem;
      line-height: 1.15;
      transform: skewX(-8deg);
      transform-origin: left bottom;
      text-shadow: 2px 2px 0 #05060f;
    }
    .mouth {
      flex: none;
      display: grid;
      place-items: center;
      width: 66px;
      height: 78px;
      color: #fff;
      border-radius: 33px 33px 0 0;
      background: radial-gradient(circle at 50% 62%, var(--c), #06060f 76%);
      box-shadow:
        0 0 0 3px #05060f,
        0 0 0 5px color-mix(in srgb, var(--c) 60%, #1c1a30);
    }
    @media (max-height: 520px) and (orientation: landscape),
      (min-width: 900px) and (orientation: landscape) {
      .list {
        grid-template-columns: 1fr 1fr;
        padding: 14px var(--right) calc(16px + env(safe-area-inset-bottom)) var(--left);
      }
      header,
      .list > p {
        grid-column: 1 / -1;
      }
    }
  `,
})
export class Dungeon {
  protected readonly game = inject(GameService);
  protected readonly list = computed(() => {
    const level = this.game.save()?.level ?? 1;
    return DUNGEONS.map((d, i) => ({
      ...d,
      rank: i as Rank,
      letter: RANKS[i],
      color: RANK_COLORS[i],
      lamp: THEMES[i].lamp,
      wall: THEMES[i].wall,
      level: dungeonLevel(i as Rank, level),
      from: RAID_LEVEL[i] - 3,
      open: canEnter(i as Rank, level),
    }));
  });
}
