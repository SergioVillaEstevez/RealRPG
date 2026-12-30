import type { Spell } from '../art/spells';
import type { ElementId } from '../core/elements';
import type { Rival } from '../core/skirmish';
import type { Hold } from '../core/styles';
import type { Fx } from './effects';
import type { Piece } from './score';

/** Which noise belongs to each thing of the game. */
export const SWING: Record<Hold, Fx> = {
  guerrero: 'tajo',
  tanque: 'mandoble',
  asesino: 'daga',
  punos: 'golpeo',
  mago: 'orbe',
  arquero: 'arco',
  sanador: 'luz',
};
export const POWER: Record<ElementId, Fx> = {
  fuego: 'fuego',
  hielo: 'hielo',
  rayo: 'rayo',
  veneno: 'veneno',
  luz: 'bendicion',
  sombra: 'vacio',
};
const SPELLS: Record<Spell, Fx> = {
  quake: 'seismo',
  blades: 'filos',
  cut: 'filos',
  wave: 'filos',
  ice: 'hielo',
  meteor: 'fuego',
  void: 'vacio',
  holy: 'bendicion',
  ward: 'nova',
  heal: 'bendicion',
  arrows: 'arco',
  pierce: 'filos',
  wind: 'filos',
  souls: 'vacio',
  breath: 'fuego',
  fists: 'golpeo',
  palm: 'nova',
  storm: 'rayo',
  roots: 'seismo',
  sphere: 'nova',
  spark: 'rayo',
  crows: 'sombra',
  black: 'fuego',
  gaze: 'vacio',
  blast: 'estallido',
  decay: 'seismo',
  serpent: 'bramido',
  gale: 'filos',
  bubble: 'hielo',
  legion: 'parpadeo',
};
export const spellSound = (s: Spell): Fx => SPELLS[s];

/** The blow that lands: how hard it is, and with what. */
export const landing = (hold: Hold, heavy: boolean, crit: boolean): Fx =>
  crit ? 'critico' : heavy ? 'mazazo' : hold === 'punos' ? 'punyo' : 'impacto';

/** Music of a fight, by who is in it. */
export function battle(up: Pick<Rival, 'trait' | 'foe'>[]): Piece {
  if (up.some((r) => r.trait)) return 'leyenda';
  return up.some((r) => r.foe.boss) ? 'jefe' : 'combate';
}
/** From none to one: how many there are, and how little life is left. */
export const heatOf = (n: number, hp: number) => Math.min(1, (n - 1) * 0.2 + (1 - hp) * 0.6);
