import { Component, computed, inject } from '@angular/core';
import { GameService } from '../core/game.service';
import { album } from '../core/scenes';
import { SIGNS } from '../core/tales';

/** The scenes of the tale already seen, to see them again. */
@Component({
  selector: 'app-album',
  template: `
    @if (scenes().length) {
      <h3>Volver a ver</h3>
      <div class="reel">
        @for (s of scenes(); track s.id) {
          <button (click)="game.scene.set(s.id)">
            <span aria-hidden="true">{{ s.chapter === undefined ? '冠' : signs[s.chapter] }}</span>
            <b>{{ s.name }}</b>
          </button>
        }
      </div>
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: 9px;
      min-width: 0;
    }
    h3 {
      font-size: 1rem;
    }
    .reel {
      display: flex;
      gap: 8px;
      overflow-x: auto;
      scrollbar-width: none;
      padding-bottom: 2px;
    }
    button {
      position: relative;
      flex: none;
      display: grid;
      align-content: end;
      width: 128px;
      height: 92px;
      padding: 9px 12px;
      overflow: hidden;
      isolation: isolate;
      text-align: left;
      font-size: 0.9375rem;
      line-height: 1.15;
      color: #fff;
      background: linear-gradient(150deg, #4a1030, #0b0a1c 80%);
      clip-path: polygon(12px 0, 100% 0, calc(100% - 12px) 100%, 0 100%);
    }
    span {
      position: absolute;
      top: -10px;
      right: 2px;
      z-index: -1;
      font-size: 4.25rem;
      line-height: 1;
      color: #ff3358;
      opacity: 0.75;
    }
  `,
})
export class Album {
  protected readonly game = inject(GameService);
  protected readonly signs = SIGNS;
  protected readonly scenes = computed(() => album(this.game.save()!));
}
