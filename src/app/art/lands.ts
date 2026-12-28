/** Colours of each region. */
interface Land {
  ground: string;
  shade: string;
  path: string;
  /** Top of the sky, and the horizon everything fades into. */
  sky: string;
  haze: string;
  cloud: string;
  water: string;
  grass: string;
}
export const LANDS: Land[] = [
  {
    ground: '#86cf57',
    shade: '#63b04c',
    path: '#dcb981',
    sky: '#2f86ea',
    haze: '#b5def5',
    cloud: '#ffffff',
    water: '#3fa7e6',
    grass: '#a4e264',
  },
  {
    ground: '#dbe9f6',
    shade: '#b4cdea',
    path: '#a9b6cf',
    sky: '#4f86d6',
    haze: '#c8def2',
    cloud: '#f4faff',
    water: '#7cc6ee',
    grass: '#c2dcf0',
  },
  {
    ground: '#dd8d55',
    shade: '#c26c42',
    path: '#efc08a',
    sky: '#e8703c',
    haze: '#f5cb94',
    cloud: '#fff0d2',
    water: '#4fa6a0',
    grass: '#e6b04c',
  },
  {
    ground: '#4f9270',
    shade: '#36705f',
    path: '#8d8a62',
    sky: '#1f6470',
    haze: '#86cdb4',
    cloud: '#c6f5de',
    water: '#2f8f86',
    grass: '#6cc88c',
  },
  {
    ground: '#75606a',
    shade: '#574652',
    path: '#a88a7c',
    sky: '#48202f',
    haze: '#de7d4c',
    cloud: '#f2a56c',
    water: '#ff6a24',
    grass: '#94685c',
  },
  {
    ground: '#7565b6',
    shade: '#57499a',
    path: '#a89ad8',
    sky: '#170e42',
    haze: '#8a62d0',
    cloud: '#c39cf2',
    water: '#6a3fd8',
    grass: '#a98cf0',
  },
];
