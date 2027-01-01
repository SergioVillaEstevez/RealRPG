import { Skill } from './data';
import { ELEMENTS, ElementId } from './elements';
import { Derived, Save, Spirit, WarriorId } from './models';
import { Kit, spent } from './skills';
import { Move, MOVES } from './strings';
import type { Evasion } from './styles';

/**
 * Turning into a spirit: who each of them is, how it fights and how long it stays. They fight with
 * the same two buttons as the hunter, but each gives its own blows, at its own pace.
 */
export interface Form {
  id: WarriorId;
  name: string;
  title: string;
  element: ElementId;
  /** Five for a legend, six for a myth. */
  stars: 5 | 6;
  color: string;
  /** What is behind it when it comes. */
  dark: string;
  text: string;
  /** How it is played, in a few words. */
  way: string;
  /** Times the speed on foot, the strength of the hunter and the damage that it takes. */
  pace: number;
  atk: number;
  taken: number;
  /** Times that its blows last, and the least that the quickest of them takes to land. */
  tempo: number;
  heft: number;
  /** Metres that it reaches further than a person. */
  reach: number;
  /** Light blows do not stop it. */
  firm?: boolean;
  dodge: Evasion;
  skills: [Skill, Skill];
  ultimate: Skill;
}
const k = (
  name: string,
  color: string,
  anim: Skill['anim'],
  mult: number,
  hits: number,
  cd: number,
  text: string,
  more: Partial<Skill> = {},
): Skill => ({
  ...{ name, color, anim, mult, hits, cd, text },
  ...{ mana: Math.round(cd * 2.2), level: 1, element: true, ...more },
});

export const FORMS: Record<WarriorId, Form> = {
  rhaz: {
    id: 'rhaz',
    name: 'Rhaz',
    title: 'Corazón del Volcán',
    element: 'fuego',
    stars: 5,
    color: '#ff7a24',
    dark: '#1a0808',
    text: 'Un titán de roca con un horno detrás de los dientes. Va lento, pero cada golpe parte el suelo.',
    way: 'Lento y enorme. Los golpes flojos no lo paran.',
    pace: 0.95,
    atk: 1.45,
    taken: 0.6,
    tempo: 1.3,
    heft: 0.22,
    reach: 0.75,
    firm: true,
    dodge: 'rueda',
    skills: [
      k('Puño de magma', '#ff7a24', 'slash', 4.4, 1, 5, 'Un mazazo que deja el suelo ardiendo.', {
        ember: 5,
        feat: 'tumba',
      }),
      k('Piel de basalto', '#ffb067', 'cast', 0, 0, 11, 'Ocho segundos en los que nada le corta un golpe.', { firm: 8, shield: 0.45 }), // prettier-ignore
    ],
    ultimate: k('Erupción', '#ff5a1a', 'slash', 15, 5, 0, 'Salta, cae y abre tres volcanes.', {
      ember: 8,
      stun: 1.2,
      feat: 'alza',
    }),
  },
  nivara: {
    id: 'nivara',
    name: 'Nivara',
    title: 'Luna de Invierno',
    element: 'hielo',
    stars: 5,
    color: '#6fdcff',
    dark: '#0b1a30',
    text: 'Un ciervo espectral con la luna a la espalda. Pelea bailando y congela todo lo que rodea.',
    way: 'Vueltas amplias que alcanzan a todos y los dejan quietos.',
    pace: 1.15,
    atk: 1.3,
    taken: 0.82,
    tempo: 1.08,
    heft: 0.18,
    reach: 0.55,
    dodge: 'rueda',
    skills: [
      k('Media luna', '#6fdcff', 'slash', 3.6, 3, 5, 'Una patada en círculo que escarcha.', {
        stun: 1,
      }),
      k('Paso de nieve', '#bff3ff', 'cast', 0, 0, 9, 'Se aparta y deja un reflejo de hielo que estalla.', { double: true, shield: 0.15 }), // prettier-ignore
    ],
    ultimate: k('Bosque helado', '#8fe6ff', 'cast', 13.5, 4, 0, 'Levanta un bosque de cristales.', {
      stun: 2.6,
    }),
  },
  zharek: {
    id: 'zharek',
    name: 'Zharek',
    title: 'Colmillo del Trueno',
    element: 'rayo',
    stars: 5,
    color: '#ffd93d',
    dark: '#12122c',
    text: 'Un lobo que lleva a la espalda los tambores de la tormenta. El más rápido: encadena zarpazos.',
    way: 'El más rápido de todos. No sueltes el botón de pegar.',
    pace: 1.4,
    atk: 1.28,
    taken: 0.88,
    tempo: 0.9,
    heft: 0.1,
    reach: 0.4,
    dodge: 'rueda',
    skills: [
      k('Zarpazo doble', '#ffd93d', 'slash', 3.4, 2, 3.5, 'Dos cortes en un parpadeo.'),
      k('Tambor de guerra', '#ffe98a', 'cast', 0, 0, 12, 'Siete segundos en los que cada golpe trae un rayo.', { storm: 7 }), // prettier-ignore
    ],
    ultimate: k('Caza del trueno', '#ffe14d', 'slash', 14, 7, 0, 'Salta, y el cielo cae con él.', {
      stun: 1.2,
    }),
  },
  vespera: {
    id: 'vespera',
    name: 'Véspera',
    title: 'Reina del Aguijón',
    element: 'veneno',
    stars: 5,
    color: '#9dff3f',
    dark: '#081a10',
    text: 'Mitad mantis, mitad avispa, con dos guadañas a la espalda y cola de escorpión.',
    way: 'Patadas en el aire y veneno que se acumula.',
    pace: 1.25,
    atk: 1.3,
    taken: 0.85,
    tempo: 1,
    heft: 0.13,
    reach: 0.5,
    dodge: 'rueda',
    skills: [
      k('Guadañas', '#9dff3f', 'slash', 3.6, 2, 4.5, 'Dos cortes que envenenan.'),
      k('Vuelo de avispa', '#c8ff7a', 'slash', 4.2, 6, 8, 'Seis patadas en el aire sin caer.', {
        feat: 'lanza',
      }),
    ],
    ultimate: k('Beso de la reina', '#8dff3f', 'cast', 14, 6, 0, 'El aguijón estalla en ácido.', {
      stun: 1,
    }),
  },
  solarion: {
    id: 'solarion',
    name: 'Solarion',
    title: 'Juramento del Alba',
    element: 'luz',
    stars: 6,
    color: '#ffd97a',
    dark: '#121c4a',
    text: 'Una armadura sin nadie dentro: solo luz y un ojo de sol. Nunca toca el suelo.',
    way: 'Se cura mientras pega, y sus alas devuelven lo que le lanzan.',
    pace: 1.2,
    atk: 1.6,
    taken: 0.62,
    tempo: 1.1,
    heft: 0.18,
    reach: 0.7,
    dodge: 'destello',
    skills: [
      k('Palma del alba', '#ffd97a', 'cast', 4.6, 1, 5, 'Empuja con un muro de luz.', {
        heal: 0.08,
        feat: 'lanza',
      }),
      k('Seis alas de espadas', '#fff2b0', 'cast', 0, 0, 12, 'Cuatro segundos en los que las plumas paran y devuelven.', { oath: 4 }), // prettier-ignore
    ],
    ultimate: k('Amanecer', '#ffe9a8', 'cast', 18, 6, 0, 'Un sol nace delante de él.', {
      heal: 0.25,
      stun: 1.4,
    }),
  },
  korvus: {
    id: 'korvus',
    name: 'Korvus',
    title: 'Rey de la Medianoche',
    element: 'sombra',
    stars: 6,
    color: '#b77bff',
    dark: '#130a26',
    text: 'Un cuervo de humo que guarda un corazón robado entre las costillas. Pelea con guadaña.',
    way: 'Cortes anchos de guadaña que roban vida.',
    pace: 1.25,
    atk: 1.7,
    taken: 0.72,
    tempo: 1.15,
    heft: 0.2,
    reach: 1,
    dodge: 'sombra',
    skills: [
      k('Siega', '#b77bff', 'slash', 4.4, 1, 5, 'Un corte ancho que roba vida.', { drain: 0.35 }),
      k('Plumas negras', '#8f5bff', 'slash', 3.8, 3, 7, 'Se deshace y aparece detrás.', {
        behind: true,
      }),
    ],
    ultimate: k('Noche sin fin', '#a24dff', 'slash', 19, 9, 0, 'Una bandada lo cubre todo.', {
      stun: 1.6,
      drain: 0.12,
    }),
  },
};
export const WARRIOR_IDS = Object.keys(FORMS) as WarriorId[];

/** Times that the same one can come and still make it stronger. */
export const MAX_LEVEL = 6;
export const levelOf = (s: Pick<Spirit, 'n'>) => Math.min(MAX_LEVEL, s.n);
/** Seconds of rest between one shape and the next. */
export const FORM_REST = 40;
/** Seconds a shape lasts: every point spent in the tree adds one. */
export const formTime = (save: Pick<Save, 'skills'>, s: Spirit) =>
  (FORMS[s.id].stars === 6 ? 35 : 30) + spent(save.skills ?? {}) + (levelOf(s) - 1) * 6;

/** The one at hand: the one chosen, or the last that came. */
export const formOf = (save: Pick<Save, 'spirits' | 'form'>): Spirit | undefined =>
  save.spirits?.find((s) => s.id === save.form) ?? save.spirits?.at(-1);

/** How strong one is in that shape. */
export const formPower = (s: Spirit) => FORMS[s.id].atk * (1 + (levelOf(s) - 1) * 0.09);
export const formStats = (me: Derived, s: Spirit): Derived => ({
  ...me,
  atk: Math.round(me.atk * formPower(s)),
});
/** Its skills hit harder with every level. */
const better = (o: Skill, s: Spirit): Skill =>
  o.mult ? { ...o, mult: o.mult * (1 + (levelOf(s) - 1) * 0.05) } : o;
export function formKit(kit: Kit, s: Spirit): Kit {
  const f = FORMS[s.id];
  return {
    bonus: kit.bonus,
    pets: kit.pets,
    fists: true,
    element: f.element,
    dodge: f.dodge,
    skills: [better(f.skills[0], s), better(f.skills[1], s)],
    ultimate: better(f.ultimate, s),
  };
}

const made = new Map<WarriorId, Move[]>();
/** Every blow of the hunter, as that one gives it: what it takes longer, it hits harder. */
export function blowsOf(id: WarriorId): Move[] {
  let l = made.get(id);
  if (l) return l;
  const { tempo, heft, reach, element } = FORMS[id];
  l = MOVES.map((m) => {
    const at = Math.max((m.at ?? 0.15) * tempo, heft);
    const cd = m.cd * tempo + (at - (m.at ?? 0.15) * tempo);
    // Winter turns around and catches everybody.
    const half = (m.half ?? 0.9) + (element === 'hielo' || element === 'sombra' ? 0.45 : 0.15);
    return {
      ...m,
      ...{ at, cd, mult: (m.mult * cd) / m.cd, reach: (m.reach ?? 2.1) + reach },
      ...{ half: Math.min(Math.PI, half), ...(m.gap && { gap: m.gap * tempo }) },
    };
  });
  made.set(id, l);
  return l;
}
export const formColor = (s: Spirit) => ELEMENTS[FORMS[s.id].element].color;
