import {
  AfterViewInit,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  OnDestroy,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import type { Fx } from '../audio/effects';
import { type Hear, sound } from '../audio/sound';
import { takeOf } from '../audio/takes';
import { beastsOf, Diorama, folkOf } from '../art/diorama';
import { bringMonsters } from '../art/sculpt';
import { Stage } from '../art/stage';
import { bring } from '../art/vroid';
import { GameService } from '../core/game.service';
import { Scene, sceneOf } from '../core/scenes';
import { SIGNS } from '../core/tales';

/** Tells one scene of the tale: title, views in 3D with the player in them, and decisions. */
@Component({
  selector: 'app-scene',
  host: { role: 'dialog', '[attr.aria-label]': 'scene().name', '(click)': 'next()' },
  template: `
    <div class="view"><canvas #c></canvas></div>
    <i class="film top"></i>
    <i class="film low"></i>
    @if (cut(); as n) {
      @for (k of [n]; track k) {
        <i class="wipe"></i>
      }
    }

    @if (title()) {
      <div class="title">
        <span class="kanji" aria-hidden="true">{{ sign() }}</span>
        @if (scene().chapter !== undefined) {
          <p class="over">Capítulo {{ scene().chapter! + 1 }}</p>
        } @else {
          <p class="over">La corona partida</p>
        }
        <h1 class="impact">{{ scene().name }}</h1>
      </div>
    } @else if (asking()) {
      <div class="ask">
        <h2 class="impact">{{ scene().ask!.text }}</h2>
        @for (o of scene().ask!.options; track o.to) {
          <button class="btn block" (click)="choose(o.to); $event.stopPropagation()">
            {{ o.text }}
          </button>
        }
      </div>
    } @else {
      <div class="words" aria-live="polite">
        @if (shot().who; as w) {
          <p class="who impact">{{ w }}</p>
        }
        <p class="said" [class.voice]="shot().who">
          <span>{{ said() }}</span><span class="rest" aria-hidden="true">{{ rest() }}</span>
        </p>
      </div>
    }
    @if (!asking()) {
      <div class="foot">
        <button class="btn ghost slim skip" (click)="skip(); $event.stopPropagation()">
          Saltar
        </button>
        <button class="btn slim">Sigue</button>
      </div>
    }
  `,
  styles: `
    :host {
      position: absolute;
      inset: 0;
      z-index: 72;
      overflow: hidden;
      isolation: isolate;
      background: #04040c;
      color: #fff;
      touch-action: manipulation;
      animation: in 0.4s both;
    }
    .view {
      position: absolute;
      inset: 0;
    }
    .view canvas {
      display: block;
      width: 100%;
      height: 100%;
    }
    .film {
      position: absolute;
      left: -5%;
      width: 110%;
      background: #04040c;
    }
    .top {
      top: 0;
      height: calc(5.5% + env(safe-area-inset-top));
      clip-path: polygon(0 0, 100% 0, 100% 70%, 0 100%);
    }
    .low {
      bottom: 0;
      height: 34%;
      background: linear-gradient(180deg, transparent, rgba(4, 4, 12, 0.86) 34%, #04040c 78%);
    }
    /* A band of shadow that crosses between two views. */
    .wipe {
      position: absolute;
      inset: -10% -60%;
      background: linear-gradient(90deg, transparent, #04040c 12% 88%, transparent);
      clip-path: polygon(18% 0, 100% 0, 82% 100%, 0 100%);
      animation: wipe 0.55s cubic-bezier(0.5, 0, 0.3, 1) both;
      pointer-events: none;
    }
    .words {
      position: absolute;
      inset: auto 24px calc(92px + env(safe-area-inset-bottom));
      max-width: 640px;
      margin: 0 auto;
      min-height: 6.2em;
    }
    .who {
      margin-bottom: 6px;
      color: #ffd257;
      font-size: 1.125rem;
      transform: skewX(-8deg);
      transform-origin: left;
    }
    .said {
      font-size: 1.25rem;
      line-height: 1.42;
      text-wrap: pretty;
      text-shadow: 0 2px 6px #000;
    }
    .rest {
      visibility: hidden;
    }
    .foot {
      position: absolute;
      inset: auto 20px calc(24px + env(safe-area-inset-bottom));
      display: flex;
      justify-content: space-between;
      max-width: 660px;
      margin: 0 auto;
    }
    .title {
      position: absolute;
      inset: 0;
      display: grid;
      align-content: center;
      justify-items: center;
      gap: 6px;
      padding: 0 24px 60px;
      text-align: center;
      isolation: isolate;
      background: rgba(4, 4, 12, 0.62);
    }
    .title .kanji {
      position: absolute;
      top: 50%;
      left: 50%;
      right: auto;
      z-index: -1;
      font-size: min(76vw, 60vh);
      line-height: 1;
      translate: -50% -58%;
      color: #ff3358;
      opacity: 0.85;
      animation: stamp 0.5s cubic-bezier(0.2, 1.3, 0.4, 1) both;
    }
    .title h1 {
      font-size: clamp(2rem, 9vw, 3.75rem);
      line-height: 1.08;
      text-wrap: balance;
      transform: skewX(-8deg);
      text-shadow:
        4px 4px 0 #04040c,
        0 0 26px #04040c;
    }
    .title .over {
      font: 700 1.125rem/1.2 var(--head);
      text-shadow: 0 0 10px #04040c;
    }
    .ask {
      position: absolute;
      inset: auto 22px calc(34px + env(safe-area-inset-bottom));
      display: grid;
      gap: 12px;
      max-width: 520px;
      margin: 0 auto;
    }
    .ask h2 {
      text-align: center;
      font-size: 1.5rem;
      text-shadow: 0 2px 8px #000;
    }
    @media (max-height: 520px) and (orientation: landscape) {
      .words {
        inset: auto 90px calc(20px + env(safe-area-inset-bottom));
        min-height: 5.4em;
      }
      .foot {
        inset: auto calc(20px + env(safe-area-inset-right)) calc(16px + env(safe-area-inset-bottom))
          calc(20px + env(safe-area-inset-left));
        max-width: none;
      }
      .words {
        max-width: calc(100% - 330px);
      }
      .ask {
        inset-block-end: 16px;
      }
    }
    @keyframes in {
      from {
        opacity: 0;
      }
    }
    @keyframes wipe {
      from {
        transform: translateX(-85%);
      }
      to {
        transform: translateX(85%);
      }
    }
    @keyframes stamp {
      from {
        scale: 1.7;
        opacity: 0;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .wipe,
      .title .kanji {
        animation: none;
        opacity: 0;
      }
      .title .kanji {
        opacity: 0.85;
      }
    }
  `,
})
export class SceneView implements AfterViewInit, OnDestroy {
  readonly id = input.required<string>();
  /** Over; with the answer, when there was something to decide. */
  readonly done = output<string | undefined>();
  private readonly game = inject(GameService);
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('c');
  protected readonly scene = computed<Scene>(() => sceneOf(this.id())!);
  /** -1 is the title. */
  private readonly at = signal(-1);
  protected readonly title = computed(() => this.at() < 0);
  protected readonly asking = computed(() => this.at() >= this.scene().shots.length);
  protected readonly shot = computed(
    () => this.scene().shots[Math.max(0, Math.min(this.at(), this.scene().shots.length - 1))],
  );
  protected readonly sign = computed(() => SIGNS[this.scene().chapter ?? -1] ?? '冠');
  private readonly chars = signal(0);
  protected readonly said = computed(() => this.shot().text.slice(0, this.chars()));
  protected readonly rest = computed(() => this.shot().text.slice(this.chars()));
  protected readonly cut = signal(0);
  private stage?: Stage;
  private set?: Diorama;
  /** With all the figures it needs at hand. */
  private ready = false;
  private seen = '';
  private heard = '';
  private written = 0;
  private busy = false;
  private timer?: ReturnType<typeof setTimeout>;

  constructor() {
    // Another scene in the same place: the endings follow the decision.
    effect(() => {
      this.id();
      untracked(() => {
        this.at.set(-1);
        this.heard = '';
        const { shots } = this.scene();
        sound.need(
          'titulo',
          ...shots.flatMap((_, i) => takeOf(this.scene(), i).cues.map((c) => c[0])),
        );
        sound.fx('titulo');
        if (this.ready) this.view();
      });
    });
  }
  ngAfterViewInit() {
    const { hero, equip } = this.game.save()!;
    this.stage = new Stage(this.canvas().nativeElement, { open: true, bloom: 0.3 });
    this.set = new Diorama(this.stage, hero, equip);
    const { shots } = this.scene();
    void Promise.all([
      bringMonsters(shots.flatMap((s) => beastsOf(s.at))),
      ...[hero.look, ...shots.flatMap((s) => folkOf(s.at))].map(bring),
    ]).then(() => !this.gone && this.raise());
  }
  private gone = false;
  private raise() {
    this.ready = true;
    this.stage!.onFrame = (dt) => {
      this.set!.frame(dt);
      this.play(dt);
      if (this.at() < 0 || this.chars() >= this.shot().text.length) return;
      if (this.shot().who) sound.fx('habla', { rate: 0.72 });
      this.written += dt * 46;
      this.chars.set(Math.floor(this.written));
    };
    this.view();
  }
  /** What is still to be heard in this view, by the time at which it comes. */
  private cues: { fx: Fx; t: number; how: Hear & { every?: number } }[] = [];
  /** The sound of the place, and of what happens in it. */
  private hear() {
    const i = Math.max(0, Math.min(this.at(), this.scene().shots.length - 1));
    const { air, piece, cues } = takeOf(this.scene(), i);
    sound.air(air);
    sound.score(piece);
    // Under the title only the place is heard.
    this.cues = this.at() < 0 ? [] : cues.map(([fx, t, how = {}]) => ({ fx, t, how }));
  }
  private play(dt: number) {
    this.cues = this.cues.filter((c) => {
      if ((c.t -= dt) > 0) return true;
      const { every, ...how } = c.how;
      sound.fx(c.fx, how);
      c.t += every ?? 0;
      return !!every;
    });
  }
  /** Puts the camera where the words are. */
  private view() {
    const s = this.shot();
    this.written = 0;
    this.chars.set(0);
    const key = s.at + (s.view ?? 0);
    if (key + this.title() !== this.heard) this.hear();
    this.heard = key + this.title();
    if (key === this.seen) return;
    this.seen = key;
    this.set!.show(s.at, s.view);
    if (this.at() < 0 || !s.hit) return;
    const { look } = this.stage!;
    if (s.hit === 'tinta') this.stage!.punch(look, '#ff3358', { flare: 1.5, lines: 1 });
    if (s.hit === 'luz') this.stage!.flash(look, '#fff3d0', 5);
    if (s.hit === 'golpe') {
      this.stage!.shake = 1;
      this.stage!.punch(look, '#ffffff', { smear: 0.9, lines: 1 });
    }
  }
  protected next() {
    if (this.busy || this.asking()) return;
    // The first touch completes the words, the next one goes on.
    if (!this.title() && this.chars() < this.shot().text.length) {
      this.written = 1e4;
      return this.chars.set(this.shot().text.length);
    }
    const { shots, ask } = this.scene();
    const to = this.at() + 1;
    if (to >= shots.length) return ask ? this.at.set(to) : this.end();
    const [a, b] = [this.shot(), shots[to]];
    const same = a.at === b.at && (a.view ?? 0) === (b.view ?? 0);
    if (same) {
      this.at.set(to);
      return this.view();
    }
    // Under the flash nobody sees how the place is built.
    this.busy = true;
    this.cut.update((n) => n + 1);
    this.timer = setTimeout(() => {
      this.busy = false;
      this.at.set(to);
      this.view();
    }, 230);
  }
  protected skip() {
    if (this.busy) return;
    // What has to be decided cannot be skipped.
    if (this.scene().ask) {
      this.at.set(this.scene().shots.length - 1);
      this.view();
      return this.at.set(this.scene().shots.length);
    }
    this.end();
  }
  protected choose(to: string) {
    this.done.emit(to);
  }
  private end() {
    this.done.emit(undefined);
  }
  ngOnDestroy() {
    this.gone = true;
    clearTimeout(this.timer);
    this.set?.dispose();
    this.stage?.dispose();
  }
}
