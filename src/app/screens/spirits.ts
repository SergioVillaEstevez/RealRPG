import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { ELEMENTS } from '../core/elements';
import { formOf, FORMS, formTime, levelOf, MAX_LEVEL, WARRIOR_IDS } from '../core/forms';
import { GameService } from '../core/game.service';
import type { WarriorId } from '../core/models';
import { CROWN } from '../core/monarch';
import { Icon } from '../ui/icon';
import { SpiritView } from '../ui/spirit-view';
import { SIGNS, Wishes } from './wishes';

/** The spirits: who they are, how they fight, and which one comes when it is called. */
@Component({
  selector: 'app-spirits',
  imports: [Icon, SpiritView, Wishes],
  template: `
    <div class="hold">
      <div class="page" [style.--c]="now().color">
        <header class="row">
          <h1 class="grow">Espíritus</h1>
          <span class="gems num" aria-label="Gemas"
            ><app-icon name="wish" [size]="20" />{{
              (game.save()!.gems ?? 0).toLocaleString('es')
            }}</span
          >
        </header>
        <button class="btn gold wishes" (click)="asking.set(true)">
          <app-icon name="wish" [size]="22" />Pedir deseos
          @if (game.gift()) {
            <b class="dot">Gemas de hoy</b>
          }
        </button>
        <div class="faces">
          @for (f of list(); track f.id) {
            <button
              [class.on]="f.id === now().id"
              [class.none]="!f.level"
              [style.--c]="f.color"
              (click)="seen.set(f.id)"
              [attr.aria-label]="f.name + (f.level ? '' : ', aún no lo tienes')"
            >
              <img [src]="'espiritus/' + f.id + (f.level ? '-cara.webp' : '-figura.webp')" alt="" />
              @if (f.level) {
                <b class="num">{{ f.level }}</b>
              }
              @if (f.used) {
                <i class="used"></i>
              }
            </button>
          }
        </div>
        <div class="show">
          <span class="kanji" aria-hidden="true">{{ signs[now().element] }}</span>
          @if (!asking()) {
            <app-spirit-view [id]="now().id" />
          }
          <div class="who">
            <p class="stars" [class.myth]="now().stars === 6">{{ '★'.repeat(now().stars) }}</p>
            <p class="impact name">{{ now().name }}</p>
            <p class="title">{{ now().title }}</p>
          </div>
        </div>
        <div class="info">
          <p>{{ now().text }} {{ now().way }}</p>
          <p class="row facts">
            <span [style.color]="now().el.color"
              ><app-icon [name]="now().el.icon" [size]="18" />{{ now().el.name }}</span
            >
            <span class="num">{{ now().time }} s transformado</span>
            <span class="pips" [attr.aria-label]="'Nivel ' + now().level + ' de ' + max">
              @for (p of pips; track p) {
                <i [class.full]="p <= now().level"></i>
              }
            </span>
          </p>
          <div class="powers">
            @for (k of now().powers; track k.name) {
              <button (click)="view()?.power($any($index))">
                <b>{{ k.name }}</b>
                <span class="small">{{ k.text }}</span>
              </button>
            }
          </div>
          @if (!now().level) {
            <button class="btn ghost block" (click)="asking.set(true)">
              Conseguirlo con deseos
            </button>
          } @else if (now().used) {
            <p class="ready">Es quien viene cuando pulsas el botón de transformarte.</p>
          } @else {
            <button class="btn block" (click)="game.become(now().id)">
              Transformarme en {{ now().name }}
            </button>
          }
          @if (game.monarch(); as m) {
            <button
              class="crown"
              [class.on]="game.save()!.form === crown"
              (click)="game.become(crown)"
              [attr.aria-pressed]="game.save()!.form === crown"
            >
              <app-icon name="crown" [size]="40" [style.color]="m.color" />
              <span>
                <b class="impact">{{ m.name }}</b>
                <span class="small">{{ m.power }}</span>
              </span>
            </button>
          }
        </div>
      </div>
    </div>
    @if (asking()) {
      <app-wishes (closed)="asking.set(false)" />
    }
  `,
  styles: `
    :host {
      display: block;
      height: 100%;
    }
    .hold {
      height: 100%;
    }
    .page {
      height: 100%;
      overflow: auto;
      display: grid;
      grid-auto-rows: max-content;
      grid-template-columns: minmax(0, 1fr);
      gap: 12px;
      padding: calc(18px + env(safe-area-inset-top)) 16px calc(var(--nav) + 20px);
      background: radial-gradient(
        120% 46% at 50% 38%,
        color-mix(in srgb, var(--c) 26%, transparent),
        transparent
      );
    }
    .gems {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 1.125rem;
      font-weight: 700;
      color: #ffc3e6;
    }
    .dot {
      padding: 4px 8px;
      font-size: 0.8125rem;
      color: #fff;
      background: #c3247d;
    }
    .faces {
      display: grid;
      grid-template-columns: repeat(6, minmax(0, 1fr));
      gap: 6px;
      max-width: 460px;
    }
    .faces button {
      position: relative;
      aspect-ratio: 1;
      padding: 2px;
      background: color-mix(in srgb, var(--c) 40%, #11142c);
      clip-path: polygon(16% 0, 100% 0, 84% 100%, 0 100%);
    }
    .faces .on {
      background: var(--c);
      padding: 3px;
    }
    .faces img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      clip-path: polygon(16% 0, 100% 0, 84% 100%, 0 100%);
    }
    .faces .none {
      background: color-mix(in srgb, var(--c) 62%, #11142c);
    }
    .none img {
      filter: brightness(0);
      scale: 2;
      transform-origin: 50% 32%;
      clip-path: none;
      object-fit: contain;
    }
    .faces b {
      position: absolute;
      left: 12%;
      bottom: 4px;
      padding: 1px 6px;
      font-size: 0.8125rem;
      background: #05060fe0;
    }
    .used {
      position: absolute;
      right: 5px;
      top: 6px;
      width: 12px;
      height: 12px;
      rotate: 45deg;
      background: #fff;
      outline: 2px solid #05060f;
    }
    .show {
      position: relative;
      isolation: isolate;
      height: min(56vh, 480px);
      margin: 0 -16px;
      overflow: hidden;
    }
    .show .kanji {
      z-index: 1;
      right: 10px;
      top: 4px;
      font-size: 6.5rem;
      color: var(--c);
      opacity: 0.4;
    }
    .who {
      position: absolute;
      inset: auto 0 0;
      display: grid;
      gap: 4px;
      padding: 40px 16px 10px;
      background: linear-gradient(transparent, #070816d9);
      pointer-events: none;
    }
    .stars {
      color: #ffc93d;
      letter-spacing: 2px;
      line-height: 1;
    }
    .myth {
      background: linear-gradient(90deg, #ff7ad9, #8fe6ff 55%, #ffe27a);
      background-clip: text;
      color: transparent;
      justify-self: start;
    }
    .name {
      font-size: 2.25rem;
      line-height: 1.05;
    }
    .title {
      font: 700 1.0625rem/1.2 var(--head);
      color: color-mix(in srgb, var(--c) 60%, #fff);
    }
    .info {
      display: grid;
      gap: 12px;
      align-content: start;
    }
    .facts {
      flex-wrap: wrap;
      gap: 6px 16px;
    }
    .facts span:first-child {
      display: inline-flex;
      gap: 5px;
      align-items: center;
    }
    .pips {
      display: flex;
      gap: 7px;
    }
    .pips i {
      width: 10px;
      height: 10px;
      rotate: 45deg;
      background: #0b1024;
      outline: 1px solid var(--c);
    }
    .pips .full {
      background: var(--c);
    }
    .powers {
      display: grid;
      gap: 6px;
    }
    .powers button {
      display: grid;
      gap: 2px;
      min-height: 52px;
      align-content: center;
      padding: 8px 14px;
      text-align: left;
      line-height: 1.3;
      background: color-mix(in srgb, var(--c) 14%, #10142f);
      border-left: 4px solid var(--c);
    }
    .powers b {
      font: 700 1.0625rem/1.2 var(--head);
      color: color-mix(in srgb, var(--c) 55%, #fff);
    }
    .ready {
      color: color-mix(in srgb, var(--c) 55%, #fff);
    }
    .crown {
      display: grid;
      grid-template-columns: auto 1fr;
      align-items: center;
      gap: 14px;
      padding: 10px 16px;
      text-align: left;
      background: linear-gradient(100deg, #1f3a6a, #131a36 70%);
    }
    .crown.on {
      background: linear-gradient(100deg, #2ba0c8, #1a2a5c 75%);
    }
    .crown > span {
      display: grid;
      gap: 3px;
    }
    @media (max-height: 520px) and (orientation: landscape),
      (min-width: 900px) and (orientation: landscape) {
      .page {
        grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
        grid-template-rows: auto auto auto 1fr;
        column-gap: 20px;
        padding: 14px var(--right) 20px var(--left);
      }
      .page > * {
        grid-column: 2;
      }
      .page > .show {
        grid-area: 1 / 1 / 5 / 2;
        position: sticky;
        top: 0;
        height: calc(100cqh - 34px);
        margin: 0;
      }
      .hold {
        container-type: size;
      }
    }
  `,
})
export class Spirits {
  protected readonly game = inject(GameService);
  protected readonly crown = CROWN;
  protected readonly signs = SIGNS;
  protected readonly max = MAX_LEVEL;
  protected readonly pips = Array.from({ length: MAX_LEVEL }, (_, i) => i + 1);
  protected readonly view = viewChild(SpiritView);
  protected readonly asking = signal(false);
  protected readonly seen = signal<WarriorId | null>(null);
  protected readonly list = computed(() => {
    const save = this.game.save()!;
    const used = save.form === CROWN ? undefined : formOf(save);
    return WARRIOR_IDS.map((id) => {
      const own = save.spirits?.find((s) => s.id === id);
      const f = FORMS[id];
      return {
        ...f,
        el: ELEMENTS[f.element],
        level: own ? levelOf(own) : 0,
        time: formTime(save, own ?? { id, n: 1 }),
        powers: [...f.skills, f.ultimate],
        used: used?.id === id,
      };
    });
  });
  protected readonly now = computed(() => {
    const l = this.list();
    return l.find((f) => f.id === this.seen()) ?? l.find((f) => f.used) ?? l[0];
  });
}
