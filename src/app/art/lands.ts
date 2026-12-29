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
    ground: '#7c9a4c',
    shade: '#5b7d3f',
    path: '#b29872',
    sky: '#2f6fc4',
    haze: '#b9d2e6',
    cloud: '#ffffff',
    water: '#2c7a94',
    grass: '#93ad55',
  },
  {
    ground: '#dde7f0',
    shade: '#b7c8dc',
    path: '#8d929f',
    sky: '#4577ba',
    haze: '#c9dae9',
    cloud: '#f6faff',
    water: '#3f8ba8',
    grass: '#b9cad2',
  },
  {
    ground: '#c58a5e',
    shade: '#a56a46',
    path: '#d9b48a',
    sky: '#4a86b8',
    haze: '#e4c6a2',
    cloud: '#fff0dc',
    water: '#3f8580',
    grass: '#c3a356',
  },
  {
    ground: '#557f5c',
    shade: '#3b6350',
    path: '#7a7356',
    sky: '#3a7480',
    haze: '#9cc3b2',
    cloud: '#d8eee2',
    water: '#2a6a60',
    grass: '#6fa377',
  },
  {
    ground: '#5e5156',
    shade: '#433a40',
    path: '#8a7a72',
    sky: '#4b2c38',
    haze: '#bd7a5a',
    cloud: '#d89c7a',
    water: '#ff6a24',
    grass: '#7d655c',
  },
  {
    ground: '#696194',
    shade: '#4c467a',
    path: '#958bb5',
    sky: '#1b1546',
    haze: '#7a68ad',
    cloud: '#b3a2dc',
    water: '#5a48b8',
    grass: '#9186c2',
  },
];
