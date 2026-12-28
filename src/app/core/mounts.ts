import { MonsterId, Save } from './models';

export interface Mount {
  id: string;
  name: string;
  text: string;
  how: string;
  monster: MonsterId;
  boss: boolean;
  /** Recoloured with this. */
  hue?: string;
  scale: number;
  /** Where one sits, once scaled: height and distance forward. */
  seat: [number, number];
  /** Times the speed on foot. */
  speed: number;
}
export const MOUNTS: Mount[] = [
  {
    id: 'lobo',
    name: 'Lobo gris',
    text: 'Te siguió hasta la puerta de la ciudad y ya no se fue.',
    how: 'Tuyo desde el principio',
    monster: 'lobo',
    boss: false,
    scale: 1.45,
    seat: [1.22, -0.05],
    speed: 1.7,
  },
  {
    id: 'colmillo',
    name: 'Colmillo Blanco',
    text: 'No obedece a nadie. A ti te acompaña.',
    how: 'Vence a Colmillo Blanco en la Pradera del Alba',
    monster: 'lobo',
    boss: true,
    hue: '#eef4ff',
    scale: 1.5,
    seat: [1.4, -0.05],
    speed: 1.9,
  },
  {
    id: 'vidriera',
    name: 'Cría de Vidriera',
    text: 'Ocho patas y ninguna pregunta.',
    how: 'Vence a Vidriera, la Tejedora, en el Valle de Escarcha',
    monster: 'arana',
    boss: true,
    hue: '#8fdcff',
    scale: 1.1,
    seat: [1.05, -0.25],
    speed: 2,
  },
  {
    id: 'alba',
    name: 'Lobo del Alba',
    text: 'Solo se deja ver por quien ha leído el diario entero.',
    how: 'Encuentra las doce páginas del diario',
    monster: 'lobo',
    boss: true,
    hue: '#ffc85a',
    scale: 1.5,
    seat: [1.4, -0.05],
    speed: 2.15,
  },
  {
    id: 'ignaroth',
    name: 'Hijo de Ignaroth',
    text: 'Aún no vuela lejos. Tampoco le hace falta.',
    how: 'Vence a Ignaroth en las Tierras de Ceniza',
    monster: 'dragon',
    boss: true,
    scale: 1,
    seat: [1.5, -0.1],
    speed: 2.35,
  },
];
/** The mount each unique monster leaves, by its index. */
export const MOUNT_OF: Record<number, string> = { 0: 'colmillo', 1: 'vidriera', 4: 'ignaroth' };
export const stableOf = (s: Pick<Save, 'mounts'>) =>
  MOUNTS.filter((m) => m.id === 'lobo' || s.mounts?.includes(m.id));
export const mountOf = (s: Pick<Save, 'mounts' | 'mount'>) => {
  const own = stableOf(s);
  return own.find((m) => m.id === s.mount) ?? own[own.length - 1];
};
