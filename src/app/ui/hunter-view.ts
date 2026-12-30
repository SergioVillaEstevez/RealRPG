import {
  AfterViewInit,
  Component,
  effect,
  ElementRef,
  input,
  OnDestroy,
  untracked,
  viewChild,
} from '@angular/core';
import { Actor, Anim } from '../art/actor';
import { aura } from '../art/aura';
import { buildHunter } from '../art/hunter';
import { buildRegalia, Regalia } from '../art/monarch';
import { MonarchId, MONARCHS } from '../core/monarch';
import { holdOf, STYLES } from '../core/styles';
import { Stage } from '../art/stage';
import { bring, isHere } from '../art/vroid';
import { Hero, Item, Slot } from '../core/models';

/** The player on stage. Rebuilds when look or gear changes; drag to turn. */
@Component({
  selector: 'app-hunter-view',
  template: `<div
    class="scene"
    (pointerdown)="down($event)"
    (pointermove)="move($event)"
    (pointerup)="up()"
    (pointercancel)="up()"
  >
    <canvas #c></canvas>
  </div>`,
  styles: `
    :host {
      display: block;
      position: absolute;
      inset: 0;
    }
    .scene {
      touch-action: pan-y;
      cursor: grab;
    }
  `,
})
export class HunterView implements AfterViewInit, OnDestroy {
  readonly hero = input.required<Hero>();
  readonly equip = input.required<Partial<Record<Slot, Item>>>();
  /** Camera distance and the height it aims at. */
  readonly distance = input(6.4);
  readonly aim = input(0.82);
  /** Dressed as one of the monarchs. */
  readonly monarch = input<MonarchId | null>(null);
  private robe?: Regalia;
  private flare = 0;
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('c');
  private stage?: Stage;
  private actor?: Actor;
  private spin = 0;
  private turn = -0.18;
  private drag: { x: number; turn: number; moved: boolean } | null = null;

  constructor() {
    effect(() => {
      const hero = this.hero(),
        equip = this.equip();
      untracked(() => this.rebuild(hero, equip));
    });
    effect(() => {
      const id = this.monarch();
      untracked(() => this.enrobe(id));
    });
  }
  ngAfterViewInit() {
    const s = (this.stage = new Stage(this.canvas().nativeElement, {
      aura: this.hero().look.aura,
    }));
    s.camera.position.set(0, 1.3, this.distance());
    s.onFrame = (dt) => {
      const d = this.distance();
      const k = 1 - Math.exp(-dt * 6);
      s.camera.position.z += (d - s.camera.position.z) * k;
      s.camera.position.y += (this.aim() + 0.35 - s.camera.position.y) * k;
      s.look.y += (this.aim() - s.look.y) * k;
      if (!this.actor) return;
      if (!this.drag) this.spin *= 1 - Math.min(1, dt * 3);
      this.turn += this.spin * dt;
      this.actor.root.rotation.y = this.turn;
      this.actor.update(dt);
      const id = this.monarch();
      if (!this.robe || !id) return;
      this.robe.wear(this.actor);
      this.robe.update(dt);
      this.flare -= dt;
      if (this.flare > 0) return;
      this.flare = 0.5;
      aura(s, this.actor.root.position, MONARCHS.find((m) => m.id === id)!.color, 0.72, 0.75);
    };
    this.rebuild(this.hero(), this.equip());
    this.enrobe(this.monarch());
  }
  play(a: Anim) {
    this.actor?.play(a);
  }
  private readonly timers = new Set<ReturnType<typeof setTimeout>>();
  /** All the blows it knows with what it has in hand, one after another. */
  show() {
    this.timers.forEach(clearTimeout);
    this.timers.clear();
    let at = 0;
    STYLES[holdOf({ hero: this.hero(), equip: this.equip() })].steps.forEach((s, i) => {
      this.timers.add(setTimeout(() => this.actor?.play('attack', i), at));
      at += s.cd * 1000;
    });
  }
  private enrobe(id: MonarchId | null) {
    if (!this.stage) return;
    this.robe?.dispose();
    this.robe = id ? buildRegalia(id) : undefined;
    this.stage.setAura(MONARCHS.find((m) => m.id === id)?.color ?? this.hero().look.aura);
  }
  private rebuild(hero: Hero, equip: Partial<Record<Slot, Item>>) {
    if (!this.stage) return;
    if (!isHere(hero.look)) {
      // The one before stays until the pieces arrive.
      void bring(hero.look).then((ok) => {
        if (ok && !this.gone && this.hero() === hero) this.rebuild(hero, this.equip());
      });
      return;
    }
    this.robe?.loosen();
    this.actor?.dispose();
    this.stage.setAura(hero.look.aura);
    this.actor = buildHunter(hero, equip);
    this.actor.root.rotation.y = this.turn;
    this.stage.scene.add(this.actor.root);
  }

  protected down(e: PointerEvent) {
    this.drag = { x: e.clientX, turn: this.turn, moved: false };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }
  protected move(e: PointerEvent) {
    if (!this.drag) return;
    const next = this.drag.turn + (e.clientX - this.drag.x) * 0.011;
    if (Math.abs(e.clientX - this.drag.x) > 6) this.drag.moved = true;
    this.spin = (next - this.turn) * 22;
    this.turn = next;
  }
  protected up() {
    if (this.drag && !this.drag.moved) this.show();
    this.drag = null;
  }
  private gone = false;
  ngOnDestroy() {
    this.gone = true;
    this.timers.forEach(clearTimeout);
    this.robe?.dispose();
    this.actor?.dispose();
    this.stage?.dispose();
  }
}
