import { ClassId, Hero, Look } from '../core/models';

/** Face pieces the player can choose, shared by the illustration and the 3D head. */
interface EyeShape {
  name: string;
  /** Half width, height of the lid, depth below it, height of the outer corner. */
  w: number;
  up: number;
  low: number;
  out: number;
  /** Iris radius. */
  iris: number;
}
export const EYE_SHAPES: EyeShape[] = [
  { name: 'Afilados', w: 36, up: -15, low: 9, out: -6, iris: 15 },
  { name: 'Felinos', w: 37, up: -16, low: 8, out: -13, iris: 14.5 },
  { name: 'Grandes', w: 35, up: -22, low: 13, out: -5, iris: 18 },
  { name: 'Serenos', w: 37, up: -11, low: 9, out: -2, iris: 14 },
  { name: 'Redondos', w: 31, up: -20, low: 13, out: -3, iris: 16 },
  { name: 'Caídos', w: 35, up: -15, low: 11, out: 5, iris: 15 },
];
export interface NoseShape {
  name: string;
  /** Multipliers of length, projection and width, and a hump on the bridge. */
  len: number;
  out: number;
  wide: number;
  hump: number;
}
export const NOSE_SHAPES: NoseShape[] = [
  { name: 'Recta', len: 1, out: 1, wide: 1, hump: 0 },
  { name: 'Fina', len: 1.04, out: 0.95, wide: 0.68, hump: 0 },
  { name: 'Pequeña', len: 0.78, out: 0.68, wide: 0.8, hump: -0.0015 },
  { name: 'Aguileña', len: 1.1, out: 1.2, wide: 0.95, hump: 0.005 },
  { name: 'Ancha', len: 1, out: 0.95, wide: 1.6, hump: 0 },
];
export const MOUTH_SHAPES = [
  'Seria',
  'Sonrisa',
  'Media sonrisa',
  'Pequeña',
  'Carnosa',
  'Colmillo',
  'Riendo',
  'Desafiante',
];
interface Mood {
  name: string;
  /** Shift of the inner and outer ends of the brow; `one` raises only one of them. */
  inner: number;
  outer: number;
  one: number;
  /** How open each lid is, and how much the outer corner moves. */
  lid: number;
  low: number;
  slant: number;
}
export const MOODS: Mood[] = [
  { name: 'Frío', inner: 5, outer: 1, one: 0, lid: 0.84, low: 1, slant: -1 },
  { name: 'Confiado', inner: 4, outer: 0, one: 13, lid: 0.92, low: 0.9, slant: -2 },
  { name: 'Feroz', inner: 13, outer: -7, one: 0, lid: 0.94, low: 0.82, slant: -5 },
  { name: 'Alegre', inner: -7, outer: -6, one: 0, lid: 1.14, low: 0.92, slant: 0 },
  { name: 'Sereno', inner: -2, outer: 2, one: 0, lid: 0.7, low: 1, slant: 2 },
  { name: 'Triste', inner: -9, outer: 5, one: 0, lid: 0.96, low: 1.05, slant: 5 },
];
export const MARKS = [
  'Ninguno',
  'Cicatriz en el ojo',
  'Corte',
  'Lunar',
  'Pecas',
  'Tirita',
  'Marcas de aura',
  'Pintura de guerra',
];
/** Hunters from before expressions existed get the one of their class. */
const BY_CLASS: Record<ClassId, number> = {
  guerrero: 1,
  asesino: 0,
  mago: 1,
  sanador: 4,
  tanque: 2,
  arquero: 3,
};
export const faceOf = (h: Hero): Look => ({ ...h.look, mood: h.look.mood ?? BY_CLASS[h.cls] });
