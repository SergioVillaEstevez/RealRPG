import { Component, inject, input } from '@angular/core';
import { Controls, Cue } from './controls';

/** The key or button that does the same as the one on the screen. Nothing on a phone. */
@Component({
  selector: 'app-cue',
  template: `
    @if (controls.device() !== 'touch') {
      <kbd aria-hidden="true">{{ controls.name(k()) }}</kbd>
    }
  `,
  styles: `
    :host {
      display: contents;
    }
    kbd {
      position: var(--cue-at, absolute);
      z-index: 2;
      left: 50%;
      top: var(--cue, -9px);
      transform: var(--cue-move, translateX(-50%));
      min-width: 22px;
      padding: 3px 5px;
      font: 700 0.6875rem/1.1 var(--head);
      text-align: center;
      white-space: nowrap;
      color: #10132c;
      background: #eef4ff;
      border: 2px solid #05060f;
      border-radius: 6px;
      pointer-events: none;
    }
  `,
})
export class CueKey {
  protected readonly controls = inject(Controls);
  readonly k = input.required<Cue>();
}
