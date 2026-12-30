import { ARMS } from './data';
import { MatId, Save } from './models';
import { type Prop, type Source, stuffOf, rankOf } from './realm';
import { Rng } from './rng';

export const MATS: Record<MatId, { name: string; icon: string; color: string; from: string }> = {
  madera: { name: 'Madera', icon: 'log', color: '#e0a468', from: 'Talando cualquier árbol' },
  piedra: { name: 'Piedra', icon: 'rock', color: '#b9c2dc', from: 'Picando cualquier roca' },
  hierba: {
    name: 'Hierba clara',
    icon: 'leaf',
    color: '#8fe06a',
    from: 'Matas de puntas brillantes',
  },
  escudo: {
    name: 'Hoja de escudo',
    icon: 'ward',
    color: '#5fd0ff',
    from: 'Plantas azules de hoja ancha',
  },
  flor: {
    name: 'Flor de luna',
    icon: 'star',
    color: '#c9a2ff',
    from: 'Flores violetas. De noche dan el doble',
  },
  hierro: {
    name: 'Mena de hierro',
    icon: 'ore',
    color: '#ffb070',
    from: 'Rocas con vetas naranjas',
  },
  cristal: {
    name: 'Cristal de maná',
    icon: 'gem',
    color: '#7fdcff',
    from: 'Rocas con cristales azules',
  },
  diamante: {
    name: 'Diamante',
    icon: 'gem',
    color: '#e6fbff',
    from: 'Rocas blancas que brillan. Hay pocas',
  },
  pez: { name: 'Pez plateado', icon: 'fish', color: '#cfe4f5', from: 'Círculos en el agua' },
  dorado: {
    name: 'Pez dorado',
    icon: 'fish',
    color: '#ffd257',
    from: 'Círculos en el agua. Pica más si llueve',
  },
};
export const MAT_IDS = Object.keys(MATS) as MatId[];
type Bill = Partial<Record<MatId, number>>;

/** What comes out of a plant, a vein or the water. `skill` goes from 0 to 1 and only fishing uses it. */
export function gathered(s: Source, night: boolean, rain: boolean, skill = 1): Bill {
  const rng = new Rng(s.seed);
  const more = s.rank >= 3 ? 1 : 0;
  switch (s.kind) {
    case 'planta':
      return s.rare ? { flor: night ? 2 : 1, hierba: 1 } : { hierba: rng.int(1, 2) + more };
    case 'escudo':
      return { escudo: rng.int(1, 2) + more };
    case 'diamante':
      return { diamante: s.rare ? 2 : 1, piedra: rng.int(1, 2) };
    case 'veta':
      return s.rare ? { cristal: 1, hierro: 1 } : { hierro: rng.int(1, 2) + more };
    case 'pesca': {
      const luck = (s.rare ? 0.6 : 0.12) + (rain ? 0.3 : 0);
      return rng.next() < luck * skill ? { dorado: 1 } : { pez: skill > 0.8 ? 2 : 1 };
    }
  }
}

/** What a tree or a rock leaves behind. */
export function felled(p: Prop, seed: number): Bill {
  const rng = new Rng(seed);
  const n = rng.int(2, 3) + (rankOf(p.region) >= 3 ? 1 : 0);
  if (stuffOf(p) === 'madera') return { madera: n };
  return {
    piedra: n,
    ...(rng.next() < 0.14 && { hierro: 1 }),
    ...(rankOf(p.region) >= 4 && rng.next() < 0.04 && { diamante: 1 }),
  };
}

export interface Recipe {
  id: string;
  /** `campo` is anywhere: in the bag. */
  shop: 'herrero' | 'alquimista' | 'taberna' | 'campo';
  /** Made in a shop, but also anywhere. */
  hand?: boolean;
  name: string;
  text: string;
  icon: string;
  needs: Bill;
}
export const BREW = 20 * 60_000;
export const RECIPES: Recipe[] = [
  {
    id: 'pieza',
    shop: 'herrero',
    name: 'Pieza de taller',
    text: 'Equipo de tu nivel, de rango C o mejor.',
    icon: 'shield',
    needs: { hierro: 8, cristal: 2 },
  },
  {
    id: 'hoja',
    shop: 'herrero',
    name: 'Arma de maná',
    text: 'Un arma para ti, de rango B o mejor.',
    icon: 'sword',
    needs: { hierro: 12, cristal: 6 },
  },
  {
    id: 'filo',
    shop: 'herrero',
    name: 'Arma de diamante',
    text: 'Un arma para ti, de rango A o mejor.',
    icon: 'sword',
    needs: { madera: 10, hierro: 10, diamante: 5 },
  },
  {
    id: 'coraza',
    shop: 'herrero',
    name: 'Pechera de diamante',
    text: 'Una pechera de tu nivel, de rango A o mejor.',
    icon: 'shield',
    needs: { piedra: 14, hierro: 10, diamante: 4 },
  },
  {
    id: 'fundir',
    shop: 'herrero',
    name: 'Fundir mena',
    text: 'La convierte en 6 de esencia.',
    icon: 'gem',
    needs: { hierro: 3 },
  },
  {
    id: 'pocion',
    shop: 'alquimista',
    name: 'Poción de vida',
    text: 'Igual que las que se compran.',
    icon: 'potion',
    hand: true,
    needs: { hierba: 2 },
  },
  {
    id: 'guarda',
    shop: 'alquimista',
    name: 'Poción protectora',
    text: 'Durante 20 minutos, empiezas ante cada enemigo con un escudo del 20% de tu vida.',
    icon: 'ward',
    hand: true,
    needs: { escudo: 2, hierba: 1 },
  },
  {
    id: 'hoguera',
    shop: 'campo',
    name: 'Descanso rápido',
    text: 'Un fuego pequeño que se apaga: recuperas toda la vida.',
    icon: 'flame',
    needs: { madera: 4, piedra: 2 },
  },
  {
    id: 'furia',
    shop: 'alquimista',
    name: 'Elixir de furia',
    text: '12% más de ataque durante 20 minutos.',
    icon: 'flame',
    needs: { hierba: 3, flor: 1 },
  },
  {
    id: 'piedra',
    shop: 'alquimista',
    name: 'Tónico de piedra',
    text: '18% más de defensa durante 20 minutos.',
    icon: 'shield',
    needs: { hierba: 3, cristal: 1 },
  },
  {
    id: 'asado',
    shop: 'taberna',
    name: 'Pescado asado',
    text: 'Vida al máximo y 10% más de experiencia durante 20 minutos.',
    icon: 'fish',
    needs: { pez: 2 },
  },
  {
    id: 'festin',
    shop: 'taberna',
    name: 'Festín dorado',
    text: 'Lo mismo durante una hora, y además 12% más de ataque 20 minutos.',
    icon: 'mug',
    needs: { dorado: 1, pez: 1, hierba: 2 },
  },
];
export const madeAt = (shop: string) =>
  RECIPES.filter((r) => r.shop === shop || (shop === 'campo' && r.hand)).filter(
    (r) => ARMS || (r.id !== 'hoja' && r.id !== 'filo'),
  );
export const canMake = (s: Pick<Save, 'mats'>, needs: Bill) =>
  MAT_IDS.every((m) => (s.mats?.[m] ?? 0) >= (needs[m] ?? 0));
export const added = (have: Bill | undefined, more: Bill, sign = 1): Bill => {
  const out = { ...have };
  for (const m of MAT_IDS) if (more[m]) out[m] = Math.max(0, (out[m] ?? 0) + sign * more[m]!);
  return out;
};
