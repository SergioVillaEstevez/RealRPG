import { Component, computed, inject, input } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';

/** 24x24 line icons drawn for the game. */
export const ICONS: Record<string, string> = {
  sword: 'M20 3l-1 5-9 9-3-3 9-9zM5 12l7 7M8 16l-4 4M3 19l2 2',
  swords: 'M4 3l1 4 11 11M20 3l-1 4L8 18M15 21l6-6M9 21l-6-6M18 18l3 3M6 18l-3 3',
  hunter:
    'M12 3c-4 0-6 3-6 7v4l3 2v3l3 2 3-2v-3l3-2v-4c0-4-2-7-6-7zM8.5 11.5l2.5 1M15.5 11.5l-2.5 1M12 3v5',
  map: 'M12 21s7-6.5 7-11.5A7 7 0 0 0 5 9.500C5 14.500 12 21 12 21zM12 6.500l2.500 3-2.500 3-2.500-3z',
  bag: 'M5 9h14l1 11H4zM8 9V7a4 4 0 0 1 8 0v2M9 13h6',
  potion: 'M9 3h6M10 3v5l-5 9a3 3 0 0 0 3 4h8a3 3 0 0 0 3-4l-5-9V3M7 15h10',
  coin: 'M12 3l7 4v10l-7 4-7-4V7zM12 8v8M9.500 10.500L12 8l2.500 2.500',
  gem: 'M7 4h10l4 5-9 11L3 9zM3 9h18M9 9l3 11 3-11M9 9l1.500-5M15 9l-1.500-5',
  hammer: 'M4 8l5-5 6 3-2 2 2 2-3 3-2-2-2 2zM12 11l8 8-2 2-8-8',
  flask: 'M12 3v18M3 12h18M7 7l10 10M17 7L7 17',
  mug: 'M5 7h11v12a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2zM16 10h2a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2h-2M8 11v6M12.500 11v6M5 7c0-3 3-4 5-3 2-2 6 0 6 3',
  chest: 'M4 10c0-4 2-5 4-5h8c2 0 4 1 4 5v9H4zM4 11h6M14 11h6M10 9h4v5h-4z',
  portal:
    'M12 2c4 3 6 6 6 10s-2 7-6 10c-4-3-6-6-6-10s2-7 6-10zM12 7c2 1.500 3 3 3 5s-1 3.500-3 5c-2-1.500-3-3-3-5s1-3.500 3-5z',
  dodge: 'M4 8h9M2 12h8M4 16h9M13 5l7 7-7 7',
  bolt: 'M13 2L5 13h6l-1 9 9-12h-6z',
  star: 'M12 2l2.500 7H22l-6 4.500L18.500 21 12 16.500 5.500 21 8 13.500 2 9h7.500z',
  scroll: 'M6 3h12v15a3 3 0 0 1-3 3H6a3 3 0 0 0 3-3V3M9 8h6M9 12h6M15 21a3 3 0 0 1-3-3',
  up: 'M12 4l7 8h-4v8H9v-8H5z',
  gear: 'M12 8.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7zM12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3',
  close: 'M5 5l14 14M19 5L5 19',
  back: 'M15 4l-8 8 8 8',
  walk: 'M13 4.500a1.500 1.500 0 1 0 0-.1M12 8l-3 3v3M12 8l1 6-3 7M13 14l3 7M12 8l3 3h3',
  lock: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3',
};

export const iconSvg = (name: string, size = 24) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="square" stroke-linejoin="miter" aria-hidden="true"><path d="${ICONS[name]}"/></svg>`;

@Component({
  selector: 'app-icon',
  template: '<span [innerHTML]="html()"></span>',
  styles: ':host,span{display:inline-flex;flex:none}',
})
export class Icon {
  private readonly safe = inject(DomSanitizer);
  readonly name = input.required<string>();
  readonly size = input(22);
  // Built only from the constant table above.
  protected readonly html = computed(() =>
    this.safe.bypassSecurityTrustHtml(iconSvg(this.name(), this.size())),
  );
}
