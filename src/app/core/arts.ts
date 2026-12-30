import type { Skill } from './data';
import type { ElementId } from './elements';
import type { Save } from './models';
import type { QuirkId } from './quirks';

/**
 * What everybody can learn, whatever the gift: the breath of the body takes the nature of
 * something, and the hands give it shape with signs. One is born close to one nature; later comes
 * a second one, and of the two together, a third that is neither.
 */
export type NatureId = 'fuego' | 'viento' | 'rayo' | 'tierra' | 'agua';
export interface Nature {
  id: NatureId;
  name: string;
  icon: string;
  color: string;
  /** What happens to a leaf held between the hands. */
  leaf: string;
  arts: [Skill, Skill];
}
type Art = Omit<Skill, 'color' | 'level' | 'anim' | 'own'>;
const art = (color: string, level: number, own: ElementId | null, a: Art): Skill => ({
  ...a,
  ...{ color, level, own, anim: 'cast' },
  ...(own && { element: true }),
});
/** Level of each art of the first nature, of those of the second, and of the mixture. */
export const SECOND = 10;
export const FUSION = 14;
const nature = (
  id: NatureId,
  name: string,
  icon: string,
  color: string,
  own: ElementId | null,
  leaf: string,
  a: Art,
  b: Art,
): Nature => ({
  ...{ id, name, icon, color, leaf },
  arts: [art(color, 2, own, a), art(color, 7, own, b)],
});
export const NATURES: Nature[] = [
  nature(
    ...([
      'fuego',
      'Fuego',
      'flame',
      '#ff6a2e',
      'fuego',
      'La hoja se enciende por el borde.',
    ] as const),
    {
      name: 'Bola de horno',
      text: 'Llenas el pecho y soplas. Lo que sale rueda.',
      ...{ mult: 3.6, hits: 1, cd: 11, mana: 28, signs: 3 },
    },
    {
      name: 'Dragón de brasas',
      text: 'Sale de tu boca y ya no eres tú quien lo lleva.',
      ...{ mult: 5.2, hits: 4, cd: 17, mana: 42, signs: 5 },
    },
  ),
  nature(
    ...([
      'viento',
      'Viento',
      'wing',
      '#8df0c8',
      null,
      'La hoja se parte en dos sin un ruido.',
    ] as const),
    {
      name: 'Guadañas de aire',
      text: 'No se ven. Se ve lo que cortan.',
      ...{ mult: 3.4, hits: 5, cd: 10, mana: 26, signs: 3 },
    },
    {
      name: 'Ojo del huracán',
      text: 'Fuera todo vuela. Dentro no se mueve nada, tampoco ellos.',
      ...{ mult: 4.8, hits: 6, cd: 17, mana: 42, stun: 1.2, signs: 4 },
    },
  ),
  nature(
    ...(['rayo', 'Rayo', 'bolt', '#ffd42e', 'rayo', 'La hoja se arruga como un puño.'] as const),
    {
      name: 'Jabalina de trueno',
      text: 'Se lanza antes de oírla.',
      ...{ mult: 3.5, hits: 2, cd: 10, mana: 26, signs: 3 },
    },
    {
      name: 'Bestia de tormenta',
      text: 'Corre por el suelo con cuatro patas de luz.',
      ...{ mult: 5, hits: 5, cd: 17, mana: 42, signs: 4 },
    },
  ),
  nature(
    ...([
      'tierra',
      'Tierra',
      'rock',
      '#b9865a',
      null,
      'La hoja se vuelve polvo entre los dedos.',
    ] as const),
    {
      name: 'Muralla que sube',
      text: 'La tierra se pone de pie delante de ti. Escudo del 24% de tu vida.',
      ...{ mult: 1.6, hits: 1, cd: 13, mana: 28, shield: 0.24, signs: 2 },
    },
    {
      name: 'Puño de la montaña',
      text: 'Llevaba mil años cerrado.',
      ...{ mult: 5.2, hits: 1, cd: 17, mana: 42, stun: 1.2, signs: 4 },
    },
  ),
  nature(
    ...(['agua', 'Agua', 'drop', '#2c7dff', null, 'La hoja se empapa y gotea.'] as const),
    {
      name: 'Celda de agua',
      text: 'Una gota en la que cabe alguien. Aturde.',
      ...{ mult: 2.6, hits: 3, cd: 13, mana: 30, stun: 1.8, signs: 3 },
    },
    {
      name: 'Dragón de marea',
      text: 'Se levanta del charco más pequeño.',
      ...{ mult: 5.2, hits: 4, cd: 17, mana: 42, signs: 5 },
    },
  ),
];
export const natureOf = (id?: NatureId) => NATURES.find((n) => n.id === id);

/** Two natures at once: each pair gives something of its own. */
export interface Fusion {
  of: [NatureId, NatureId];
  name: string;
  art: Skill;
}
const mix = (
  a: NatureId,
  b: NatureId,
  name: string,
  color: string,
  own: ElementId | null,
  k: Art,
): Fusion => ({ of: [a, b], name, art: art(color, FUSION, own, { ...k, signs: 6 }) });
const BIG = { cd: 20, mana: 50 };
export const FUSIONS: Fusion[] = [
  mix('fuego', 'viento', 'Calor', '#ff7a2e', 'fuego', {
    name: 'Aire que quema',
    text: 'El viento se lleva el fuego de paseo.',
    ...{ mult: 6.4, hits: 7, ...BIG },
  }),
  mix('fuego', 'rayo', 'Plasma', '#ff5fd0', 'rayo', {
    name: 'Cuarto estado',
    text: 'Ni llama ni rayo: lo que hay cuando se pelean.',
    ...{ mult: 6.6, hits: 3, ...BIG },
  }),
  mix('fuego', 'tierra', 'Lava', '#ff5a1c', 'fuego', {
    name: 'La sangre del monte',
    text: 'El suelo se abre y lo de dentro quería salir.',
    ...{ mult: 6.4, hits: 5, ember: 6, ...BIG },
  }),
  mix('fuego', 'agua', 'Vapor', '#ff9fb4', null, {
    name: 'Niebla que hierve',
    text: 'No se ve nada, y duele por todas partes.',
    ...{ mult: 6, hits: 8, stun: 1, ...BIG },
  }),
  mix('viento', 'rayo', 'Imán', '#9d8cff', null, {
    name: 'Polo opuesto',
    text: 'Todo el hierro del lugar recuerda adónde iba.',
    ...{ mult: 6, hits: 5, stun: 1.2, ...BIG },
  }),
  mix('viento', 'tierra', 'Arena', '#c4a878', null, {
    name: 'Tumba de arena',
    text: 'Se cierra despacio. Luego, de golpe.',
    ...{ mult: 6.2, hits: 4, stun: 1.6, ...BIG },
  }),
  mix('viento', 'agua', 'Hielo', '#7fe0ff', 'hielo', {
    name: 'Mil agujas de escarcha',
    text: 'Cada gota encuentra su punta.',
    ...{ mult: 6.4, hits: 9, ...BIG },
  }),
  mix('rayo', 'tierra', 'Estallido', '#ffb02e', 'fuego', {
    name: 'Barro vivo',
    text: 'Le das forma de pájaro, y el pájaro no sabe que es una bomba.',
    ...{ mult: 6.8, hits: 4, ...BIG },
  }),
  mix('rayo', 'agua', 'Tempestad', '#5f8dff', 'rayo', {
    name: 'Lluvia con dientes',
    text: 'Primero moja. Después muerde.',
    ...{ mult: 6.4, hits: 9, ...BIG },
  }),
  mix('tierra', 'agua', 'Madera', '#79c65a', 'veneno', {
    name: 'El bosque se levanta',
    text: 'Raíces, troncos y ramas, con mucha prisa.',
    ...{ mult: 6.2, hits: 5, stun: 1, heal: 0.12, ...BIG },
  }),
];
export const fusionOf = (a?: NatureId, b?: NatureId) =>
  FUSIONS.find((f) => a !== b && f.of.includes(a!) && f.of.includes(b!));

/** The nature that each gift is born close to. */
export const NATURAL: Record<QuirkId, NatureId> = {
  titan: 'tierra',
  remolino: 'viento',
  centella: 'fuego',
  luna: 'fuego',
  detonar: 'fuego',
  ceniza: 'tierra',
  llama: 'fuego',
  escarcha: 'agua',
  trueno: 'rayo',
  raiz: 'agua',
  umbra: 'viento',
  vector: 'viento',
  alba: 'rayo',
};
/** What one knows: the natures, and which art is at hand. */
export interface Arts {
  a: NatureId;
  b?: NatureId;
  hand?: ArtId;
}
export type ArtId = 'a0' | 'a1' | 'b0' | 'b1' | 'mix';
type Owner = Pick<Save, 'quirk' | 'arts' | 'mastery' | 'level'>;
export const artsOf = (s: Pick<Save, 'quirk' | 'arts'>): Arts | undefined =>
  s.quirk && (s.arts ?? { a: NATURAL[s.quirk] });
/** Everything within reach some day, with the level at which it comes. */
export function scrolls(
  s: Pick<Save, 'quirk' | 'arts'>,
): { id: ArtId; from: string; art: Skill }[] {
  const own = artsOf(s);
  if (!own) return [];
  const [a, b] = [natureOf(own.a)!, natureOf(own.b)];
  const two = b?.arts.map((k) => ({ ...k, level: Math.max(k.level, SECOND) }));
  const both = fusionOf(own.a, own.b);
  return [
    ...a.arts.map((k, i) => ({ id: ('a' + i) as ArtId, from: a.name, art: k })),
    ...(two ?? []).map((k, i) => ({ id: ('b' + i) as ArtId, from: b!.name, art: k })),
    ...(both ? [{ id: 'mix' as const, from: both.name, art: both.art }] : []),
  ];
}
/** The one that comes out of the hands now, if any has been learnt. */
export function artOf(s: Owner): Skill | undefined {
  const own = artsOf(s);
  const known = scrolls(s).filter((k) => s.level >= k.art.level);
  const it = known.find((k) => k.id === own?.hand) ?? known[0];
  if (!it) return undefined;
  const up = 1 + 0.1 * Math.max(0, s.mastery?.['sellos'] ?? 0);
  return {
    ...it.art,
    mult: it.art.mult * up,
    ...(it.art.shield && { shield: it.art.shield * up }),
  };
}
