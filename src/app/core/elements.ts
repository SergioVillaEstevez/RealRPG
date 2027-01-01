import { Item, MonsterId } from './models';
import { hash } from './rng';

export type ElementId = 'fuego' | 'hielo' | 'rayo' | 'veneno' | 'luz' | 'sombra';

export const ELEMENTS: Record<
  ElementId,
  { name: string; color: string; icon: string; status: string; text: string }
> = {
  fuego: {
    name: 'Fuego',
    color: '#ff6a2b',
    icon: 'flame',
    status: 'Arde',
    text: 'Tus golpes pueden quemar al enemigo durante 3 segundos.',
  },
  hielo: {
    name: 'Hielo',
    color: '#6fdcff',
    icon: 'snow',
    status: 'Congelado',
    text: 'Tus golpes pueden congelar al enemigo e interrumpir su ataque.',
  },
  rayo: {
    name: 'Rayo',
    color: '#ffe14d',
    icon: 'bolt',
    status: 'Descarga',
    text: 'Tus golpes pueden soltar un rayo extra que también carga tu definitiva.',
  },
  veneno: {
    name: 'Veneno',
    color: '#8dff3f',
    icon: 'drop',
    status: 'Envenenado',
    text: 'Tus golpes acumulan veneno, hasta 5 dosis a la vez.',
  },
  luz: {
    name: 'Luz',
    color: '#fff2b0',
    icon: 'sun',
    status: 'Bendición',
    text: 'Tus golpes te devuelven parte del daño como vida.',
  },
  sombra: {
    name: 'Sombra',
    color: '#a24dff',
    icon: 'moon',
    status: 'Eco oscuro',
    text: 'Tus críticos duelen más y una sombra puede repetir el golpe.',
  },
};
/** Colour of the plain blows of a weapon: bare steel, unless it has an element. */
export const blowColor = (el?: ElementId | null) =>
  !el ? '#cfe6ff' : el === 'sombra' ? '#ff3358' : ELEMENTS[el].color;

export const ELEMENT_IDS = Object.keys(ELEMENTS) as ElementId[];

/** Damage multiplier: 1.3 against a weakness, 0.8 against a resistance. */
export const AFFINITY: Record<MonsterId, { weak: ElementId; resist: ElementId }> = {
  lobo: { weak: 'fuego', resist: 'hielo' },
  goblin: { weak: 'rayo', resist: 'veneno' },
  arana: { weak: 'hielo', resist: 'veneno' },
  golem: { weak: 'veneno', resist: 'rayo' },
  orco: { weak: 'hielo', resist: 'fuego' },
  espectro: { weak: 'luz', resist: 'sombra' },
  caballero: { weak: 'rayo', resist: 'sombra' },
  dragon: { weak: 'sombra', resist: 'fuego' },
  jabali: { weak: 'fuego', resist: 'rayo' },
  escorpion: { weak: 'hielo', resist: 'veneno' },
  minotauro: { weak: 'veneno', resist: 'fuego' },
  serpiente: { weak: 'fuego', resist: 'hielo' },
  ent: { weak: 'fuego', resist: 'veneno' },
  fenix: { weak: 'hielo', resist: 'fuego' },
  demonio: { weak: 'luz', resist: 'sombra' },
  murcielago: { weak: 'luz', resist: 'sombra' },
  hongo: { weak: 'fuego', resist: 'veneno' },
  oso: { weak: 'veneno', resist: 'hielo' },
  lagarto: { weak: 'hielo', resist: 'veneno' },
  yeti: { weak: 'fuego', resist: 'hielo' },
  momia: { weak: 'fuego', resist: 'sombra' },
  gusano: { weak: 'hielo', resist: 'rayo' },
};

/**
 * Every weapon carries an element except the starter one. It comes from the id,
 * so weapons saved before elements existed have one too; the smith can change it.
 */
export function elementOf(item: Item | undefined): ElementId | undefined {
  if (!item || item.slot !== 'arma') return undefined;
  if (item.element) return item.element;
  if (!item.id || item.id.startsWith('inicio-')) return undefined;
  return ELEMENT_IDS[hash(item.id) % ELEMENT_IDS.length];
}

/** What a monster throws is made of, if it is of anything in particular. */
export const BREATH: Partial<Record<MonsterId, ElementId>> = {
  lobo: 'hielo',
  goblin: 'veneno',
  arana: 'veneno',
  espectro: 'sombra',
  caballero: 'sombra',
  dragon: 'fuego',
  escorpion: 'veneno',
  serpiente: 'hielo',
  fenix: 'fuego',
  demonio: 'sombra',
  murcielago: 'sombra',
  hongo: 'veneno',
  lagarto: 'veneno',
  yeti: 'hielo',
  momia: 'sombra',
};
