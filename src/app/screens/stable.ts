import { Component, computed, inject } from '@angular/core';
import { mountImage } from '../art/thumbs';
import { GameService } from '../core/game.service';
import { mountOf, MOUNTS, stableOf } from '../core/mounts';
import { Icon } from '../ui/icon';

/** Mounts of the player, and how to get the rest. */
@Component({
  selector: 'app-stable',
  imports: [Icon],
  template: `
    <div class="page">
      <h1>Monturas</h1>
      @for (m of list(); track m.id) {
        <button [class.on]="m.on" [disabled]="!m.own" (click)="game.ride(m.id)">
          <img [src]="m.img" alt="" [class.dark]="!m.own" />
          <span>
            <b class="impact">{{ m.own ? m.name : '???' }}</b>
            <span>{{ m.own ? m.text : m.how }}</span>
            @if (m.own) {
              <span class="small speed">
                <app-icon [name]="m.on ? 'check' : 'dodge'" [size]="16" />
                {{ m.on ? 'La llevas ahora. ' : '' }}Corre {{ m.speed.toLocaleString('es') }} veces
                más que tú
              </span>
            }
          </span>
        </button>
      }
    </div>
  `,
  styles: `
    .page {
      height: 100%;
      overflow: auto;
      display: grid;
      grid-auto-rows: max-content;
      gap: 12px;
      padding: calc(18px + env(safe-area-inset-top)) 16px calc(var(--nav) + 20px);
    }
    button {
      display: grid;
      grid-template-columns: 112px 1fr;
      align-items: center;
      gap: 12px;
      padding: 8px 18px 8px 8px;
      text-align: left;
      color: #fff;
      background: linear-gradient(100deg, #26306a, #141833 70%);
      clip-path: polygon(
        14px 0,
        100% 0,
        100% calc(100% - 14px),
        calc(100% - 14px) 100%,
        0 100%,
        0 14px
      );
    }
    button.on {
      background: linear-gradient(100deg, #2b7fb8, #1a2150 75%);
    }
    button:disabled {
      opacity: 1;
      background: #10132a;
    }
    img {
      width: 112px;
      height: 112px;
      object-fit: contain;
    }
    .dark {
      filter: brightness(0) opacity(0.6);
    }
    span {
      display: grid;
      gap: 4px;
      line-height: 1.3;
    }
    b {
      font-size: 1.1875rem;
      line-height: 1.1;
    }
    .speed {
      display: block;
    }
    .speed app-icon {
      vertical-align: -3px;
    }
    @media (max-height: 520px) and (orientation: landscape),
      (min-width: 900px) and (orientation: landscape) {
      .page {
        grid-template-columns: 1fr 1fr;
        padding: 14px var(--right) 20px var(--left);
      }
      h1 {
        grid-column: 1 / -1;
      }
      button {
        grid-template-columns: 92px 1fr;
      }
      img {
        width: 92px;
        height: 92px;
      }
    }
  `,
})
export class Stable {
  protected readonly game = inject(GameService);
  protected readonly list = computed(() => {
    const s = this.game.save()!;
    const own = stableOf(s);
    const now = mountOf(s).id;
    return MOUNTS.map((m) => ({
      ...m,
      own: own.includes(m),
      on: m.id === now,
      img: mountImage(m),
    }));
  });
}
