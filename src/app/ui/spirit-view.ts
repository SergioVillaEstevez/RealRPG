import {
  AfterViewInit,
  Component,
  effect,
  ElementRef,
  input,
  OnDestroy,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { Vector3 } from 'three';
import type { Actor } from '../art/actor';
import { buildSpirit, lookOf } from '../art/spirit';
import { Stage } from '../art/stage';
import { patiently } from '../art/toil';
import { bring } from '../art/vroid';
import { birth, brand, lash, mantle, omen, Scene, trace, wonder } from '../art/wonders';
import { sound } from '../audio/sound';
import { blowsOf, FORMS } from '../core/forms';
import type { WarriorId } from '../core/models';
import { MOVES } from '../core/strings';

/** What it does when it is touched, by the names of the blows. */
const SHOW = ['directo', 'cruzado', 'gancho', 'circular', 'reves', 'demoledor'].map((id) =>
  MOVES.findIndex((m) => m.id === id),
);

/** A spirit on stage: its picture until it can move, and then itself. Drag to turn, touch to see it fight. */
@Component({
  selector: 'app-spirit-view',
  template: `
    <img [src]="'espiritus/' + id() + '.webp'" alt="" [class.gone]="live()" />
    <div
      class="scene"
      [class.live]="live()"
      (pointerdown)="down($event)"
      (pointermove)="move($event)"
      (pointerup)="up()"
      (pointercancel)="drag = null"
    >
      <canvas #c></canvas>
    </div>
  `,
  styles: `
    :host {
      display: block;
      position: absolute;
      inset: 0;
      overflow: hidden;
    }
    img {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      object-position: 50% 45%;
      transition: opacity 0.35s;
    }
    .gone {
      opacity: 0;
    }
    .scene {
      touch-action: pan-y;
      cursor: grab;
      opacity: 0;
      transition: opacity 0.35s;
    }
    .live {
      opacity: 1;
    }
  `,
})
export class SpiritView implements AfterViewInit, OnDestroy {
  readonly id = input.required<WarriorId>();
  /** It comes in with everything it has. */
  readonly enter = input(false);
  protected readonly live = signal(false);
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('c');
  private stage?: Stage;
  private actor?: Actor;
  private job?: Generator<void>;
  private turn = -0.3;
  private spin = 0;
  private far = 6.6;
  protected drag: { x: number; turn: number; moved: boolean } | null = null;
  private readonly timers = new Set<ReturnType<typeof setTimeout>>();
  private gone = false;

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => void this.call(id));
    });
  }
  ngAfterViewInit() {
    const s = (this.stage = new Stage(this.canvas().nativeElement, {
      aura: FORMS[this.id()].color,
    }));
    s.camera.position.set(0, 1.5, this.far + 1.6);
    s.look.set(0, 1.15, 0);
    s.onFrame = (dt) => this.frame(s, dt);
    void this.call(this.id());
  }
  private frame(s: Stage, dt: number) {
    const a = this.actor;
    if (!a) return;
    if (this.job) {
      for (const end = performance.now() + 9; performance.now() < end;)
        if (this.job.next().done) {
          this.job = undefined;
          this.arrive(s, a);
          break;
        }
      return;
    }
    // Narrow screens need to look from further away.
    const wide = Math.min(1, s.camera.aspect / 0.8);
    const want = (this.far * Math.max(1, a.tall / 2)) / Math.max(0.62, wide);
    s.camera.position.z += (want - s.camera.position.z) * (1 - Math.exp(-dt * 3));
    if (!this.drag) this.spin *= 1 - Math.min(1, dt * 3);
    this.turn += this.spin * dt;
    a.root.rotation.y = this.turn;
    a.update(dt);
  }
  private async call(id: WarriorId) {
    if (!this.stage) return;
    this.timers.forEach(clearTimeout);
    this.timers.clear();
    this.live.set(false);
    this.job = undefined;
    this.actor?.dispose();
    this.actor = undefined;
    if (!(await bring(lookOf(id))) || this.gone || this.id() !== id || this.actor) return;
    this.actor = patiently(() => buildSpirit({ id }));
    this.actor.alert = true;
    this.job = this.actor.rig.toil();
  }
  private arrive(s: Stage, a: Actor) {
    const f = FORMS[this.id()];
    a.root.rotation.y = this.turn;
    s.scene.add(a.root);
    s.setAura(f.color);
    a.snap();
    this.live.set(true);
    if (!this.enter()) return;
    a.root.visible = false;
    omen(s, f, this.scene());
    this.later(420, () => {
      a.root.visible = true;
      a.play('swap');
      birth(s, f, this.scene());
      sound.fx('definitiva', { k: 0.7 });
      this.later(1250, () => this.power(2));
    });
  }
  private later(ms: number, fn: () => void) {
    const t = setTimeout(() => {
      this.timers.delete(t);
      if (!this.gone) fn();
    }, ms);
    this.timers.add(t);
  }
  private scene(): Scene {
    const at = (r: number, y: number) =>
      new Vector3(Math.sin(this.turn) * r, y, Math.cos(this.turn) * r);
    const o = { me: at(0, 1), foot: at(0, 0), foe: at(1.5, 1), base: at(1.5, 0) };
    return { ...o, later: (ms, fn) => this.later(ms, fn) };
  }
  /** One of its two powers, or the great one. */
  power(i: 0 | 1 | 2) {
    const { stage: s, actor: a } = this;
    if (!s || !a || this.job) return;
    const f = FORMS[this.id()];
    const k = [...f.skills, f.ultimate][i];
    const o = this.scene();
    a.play((['cast', 'nova', 'slam'] as const)[i]);
    sound.fx(i === 2 ? 'definitiva' : 'carga', { k: 0.6 });
    if (i === 2) wonder(s, f, o);
    else if (!k.mult) mantle(s, f, o);
    else lash(s, f, o, this.turn, k.hits);
  }
  /** Its blows, one after another. */
  private show() {
    if (this.job || !this.actor || !this.stage) return;
    this.timers.forEach(clearTimeout);
    this.timers.clear();
    const f = FORMS[this.id()];
    const steps = blowsOf(this.id());
    let at = 0;
    SHOW.forEach((m, i) => {
      const great = i === SHOW.length - 1;
      this.later(at, () => this.actor!.play('attack', m));
      this.later(at + steps[m].at! * 1000, () => {
        const o = this.scene();
        trace(this.stage!, f, o.me, this.turn, i, great);
        if (great) brand(this.stage!, f, o.foe, o.base, true, 0.9);
        sound.fx(great ? 'mazazo' : 'golpeo', { k: 0.6 });
      });
      at += Math.max(steps[m].cd, steps[m].at! + 0.18) * 1000;
    });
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
  ngOnDestroy() {
    this.gone = true;
    this.timers.forEach(clearTimeout);
    this.actor?.dispose();
    this.stage?.dispose();
  }
}
