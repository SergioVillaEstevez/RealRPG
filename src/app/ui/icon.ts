import { Component, computed, inject, input } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';

/** 24x24 line icons drawn for the game. */
export const ICONS: Record<string, string> = {
  bow: 'M6 3c9 1 14 6 15 15M6 3l15 15M3 21L15 9M15 9h-4M15 9v4M3 21v-4M3 21h4',
  sword: 'M20 3l-1 5-9 9-3-3 9-9zM5 12l7 7M8 16l-4 4M3 19l2 2',
  swords: 'M4 3l1 4 11 11M20 3l-1 4L8 18M15 21l6-6M9 21l-6-6M18 18l3 3M6 18l-3 3',
  fist: 'M5 11V8a2 2 0 0 1 4 0V6a2 2 0 0 1 4 0v1a2 2 0 0 1 4 0v2a2 2 0 0 1 3 2v4c0 4-3 6-7 6s-8-2-8-6zM9 8v4M13 7v5M17 9v3M5 12h9c2 0 2 3 0 3h-3',
  kick: 'M8 2v11l-1 3v5h13v-2c0-2-2-3-4-3l-4-2V2M7 17h13M12 6h-4M12 9h-4M2 6h3M1 10h4M2 14h3',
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
  jump: 'M12 3l6 7h-4v5h-4v-5H6zM4 19c5 3 11 3 16 0',
  bolt: 'M13 2L5 13h6l-1 9 9-12h-6z',
  wish: 'M12 1.500c1 6.500 4 9.500 10.500 10.500C16 13 13 16 12 22.500 11 16 8 13 1.500 12 8 11 11 8 12 1.500z',
  star: 'M12 2l2.500 7H22l-6 4.500L18.500 21 12 16.500 5.500 21 8 13.500 2 9h7.500z',
  scroll: 'M6 3h12v15a3 3 0 0 1-3 3H6a3 3 0 0 0 3-3V3M9 8h6M9 12h6M15 21a3 3 0 0 1-3-3',
  wave: 'M2 15c4 0 4-9 10-9 5 0 7 4 5 7-2 2-5 0-4-2M2 20c3 0 4-2 7-2s4 2 7 2 4-2 6-2',
  up: 'M12 4l7 8h-4v8H9v-8H5z',
  gear: 'M12 8.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7zM12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3',
  close: 'M5 5l14 14M19 5L5 19',
  back: 'M15 4l-8 8 8 8',
  walk: 'M13 4.500a1.500 1.500 0 1 0 0-.1M12 8l-3 3v3M12 8l1 6-3 7M13 14l3 7M12 8l3 3h3',
  flame:
    'M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 2 3 4 1-2 2-5 1-9zM12 20c-2 0-3-2-2-4l2-2 2 2c1 2 0 4-2 4z',
  snow: 'M12 2v20M3.500 7l17 10M20.500 7l-17 10M9.500 4L12 6.500 14.500 4M9.500 20l2.500-2.500 2.500 2.500',
  drop: 'M12 2c4 6 6 9 6 12a6 6 0 0 1-12 0c0-3 2-6 6-12zM9 14a3 3 0 0 0 3 3',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 1v4M12 19v4M1 12h4M19 12h4M4.500 4.500l2.500 2.500M17 17l2.500 2.500M19.500 4.500L17 7M7 17l-2.500 2.500',
  moon: 'M15 3a9.500 9.500 0 1 0 6 13A8 8 0 0 1 15 3z',
  heart:
    'M12 21L4 12.500C1 9 3 4 7.500 4c2 0 3.500 1 4.500 3 1-2 2.500-3 4.500-3C21 4 23 9 20 12.500z',
  shield: 'M12 2l8 3v7c0 5-3 8-8 10-5-2-8-5-8-10V5zM12 6v12M8 11h8',
  skull:
    'M12 2a8 8 0 0 0-8 8c0 3 1 5 3 6v5h10v-5c2-1 3-3 3-6a8 8 0 0 0-8-8zM8 10v2M16 10v2M12 13v2M10 18v3M14 18v3',
  sound:
    'M4 9.500h3.500L12 5.500v13L7.500 14.500H4zM15 9c1.700 1.700 1.700 4.300 0 6M17.500 6.500c3.300 3.300 3.300 7.700 0 11',
  eye: 'M1.500 12S5 5 12 5s10.500 7 10.500 7S19 19 12 19 1.500 12 1.500 12zM12 9v6',
  wing: 'M3 20C3 10 9 4 21 3c-1 4-3 6-6 7 2 0 3 0 4-.5-1 3-4 5-7 5 1 .5 2 .5 3 .5-2 3-7 5-12 5z',
  crown: 'M3 18L2 6l6 5 4-8 4 8 6-5-1 12zM4 21h16',
  tree: 'M12 22v-8M12 14L5 9M12 14l7-5M5 9V6M19 9V6M12 14V5M12 5l-2-2 2-2 2 2zM5 6L3 4l2-2 2 2zM19 6l-2-2 2-2 2 2z',
  book: 'M12 6c-2-2-5-3-9-3v15c4 0 7 1 9 3 2-2 5-3 9-3V3c-4 0-7 1-9 3zM12 6v15M6 8l3 1M6 12l3 1M18 8l-3 1M18 12l-3 1',
  check: 'M4 12l6 6L20 6',
  next: 'M9 4l8 8-8 8',
  tent: 'M12 4L2 20h20zM12 4l-2-2M12 4l2-2M12 11l-4 9M12 11l4 9',
  spirit: 'M12 2c-4 0-7 3-7 8v11l3-3 2 3 2-3 2 3 2-3 3 3V10c0-5-3-8-7-8zM9 9v3M15 9v3',
  full: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  pad: 'M7 7h10c3 0 5 4 5 9 0 3-3 3-5 0H7c-2 3-5 3-5 0 0-5 2-9 5-9zM8 9.500v4M6 11.500h4M16 10h.01M18 13h.01',
  camera: 'M3 8h4l2-3h6l2 3h4v12H3zM12 10a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
  rotate:
    'M8 3h8v18H8zM3 9c-1 4 0 8 3 11M3 9L1.5 12M3 9l3 1.500M21 15c1-4 0-8-3-11M21 15l1.500-3M21 15l-3-1.500',
  paw: 'M12 11c-3 0-6 4-6 7 0 2 2 3 4 2l2-.5 2 .5c2 1 4 0 4-2 0-3-3-7-6-7zM5 8v3M9 4v3M15 4v3M19 8v3',
  floor: 'M2 14l10-6 10 6-10 6zM7 11l10 6M12 8l0 0M17 11L7 17',
  wall: 'M3 5h18v14H3zM3 10h18M3 14.500h18M9 5v5M15 10v4.500M9 14.500V19M15 5v0',
  door: 'M5 21V4h14v17M3 21h18M9 21V8h6v13M13 14.500h.01',
  fence: 'M5 21V7l2-3 2 3v14M15 21V7l2-3 2 3v14M2 11h20M2 16h20',
  flag: 'M6 22V2M6 3h13l-4 5 4 5H6M3 22h6',
  leaf: 'M4 20C4 9 10 4 20 4c0 10-5 16-13 16M4 20l9-9',
  ore: 'M3 19l3-9 6-5 7 4 2 10zM9 14l3-4 3 4-3 3z',
  log: 'M7 6h11a4 6 0 0 1 0 12H7M7 6a4 6 0 1 0 0 12 4 6 0 0 0 0-12zM7 10a1.300 2 0 1 0 0 4 1.300 2 0 0 0 0-4zM12 9h5M13 14h6',
  rock: 'M3 18l2-8 5-5 7 2 4 6-1 5zM10 5l1 6 6-4M11 11l-6-1M11 11l3 7M11 11l10 2',
  ward: 'M12 2c6 3 8 6 8 10s-3 8-8 10c-5-2-8-6-8-10s2-7 8-10zM12 6v16M12 12l4-3M12 16l4-3M12 12L8 9M12 16l-4-3',
  fish: 'M2 12c4-6 11-6 15 0-4 6-11 6-15 0zM17 12l5-5v10zM6.500 11v1',
  house: 'M3 11l9-8 9 8M5 10v11h14V10M10 21v-6h4v6',
  tower: 'M7 21l1-12h8l1 12zM6 9V4h3v2h2V4h2v2h2V4h3v5zM11 21v-4h2v4',
  menu: 'M4 6h16M4 12h16M4 18h16',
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
