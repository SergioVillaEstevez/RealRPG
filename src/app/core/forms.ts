import { MONSTERS, Skill } from './data';
import { ElementId } from './elements';
import { Derived, Encounter, MonsterId, Rank, Save, Spirit } from './models';
import { Kit, spent } from './skills';
import { SELF, shadowKey } from './specs';

/**
 * Turning into a monster: whose spirit stays when it falls, how long the shape lasts and what
 * can be done with it.
 */
export interface Form {
  /** What it is good at, in a few words. */
  text: string;
  element?: ElementId;
  /** Strikes from close by; the others throw what they have. */
  melee: boolean;
  /** Times the speed on foot. */
  pace: number;
  atk: number;
  /** Damage it takes, of the normal amount. */
  taken: number;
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
): Skill => ({ name, color, anim, mult, hits, cd, mana: cd * 2.5, level: 1, text, ...more });
const u = (
  name: string,
  color: string,
  anim: Skill['anim'],
  mult: number,
  hits: number,
  text: string,
  more: Partial<Skill> = {},
) => k(name, color, anim, mult, hits, 0, text, { element: true, ...more });

export const FORMS: Record<MonsterId, Form> = {
  lobo: {
    text: 'Corre más que nadie',
    element: 'hielo',
    melee: true,
    pace: 1.45,
    atk: 1.1,
    taken: 0.9,
    skills: [
      k('Dentellada', '#8fe6ff', 'slash', 3, 2, 4, 'Salta al cuello con dos mordiscos.'),
      k('Aullido helado', '#bff3ff', 'cast', 2.2, 3, 7, 'El frío deja quieto al enemigo.', {
        stun: 1.4,
      }),
    ],
    ultimate: u('Luna de la manada', '#8fe6ff', 'slash', 12, 8, 'Ocho lobos de niebla a la vez.'),
  },
  goblin: {
    text: 'Pequeño, rápido y tramposo',
    element: 'veneno',
    melee: true,
    pace: 1.25,
    atk: 1.05,
    taken: 0.95,
    skills: [
      k('Puñalada sucia', '#9be85a', 'slash', 3.2, 4, 4, 'Cuatro cortes con veneno.', {
        element: true,
      }),
      k('Saco de bombas', '#ffb347', 'cast', 3.4, 3, 7, 'Tira lo que ha robado.'),
    ],
    ultimate: u('Hora del saqueo', '#ffd257', 'slash', 11.5, 10, 'Diez golpes y ninguno limpio.'),
  },
  arana: {
    text: 'Atrapa y envenena',
    element: 'veneno',
    melee: true,
    pace: 1.15,
    atk: 1.05,
    taken: 0.85,
    skills: [
      k('Tela de cristal', '#d6f7ff', 'shoot', 1.8, 2, 6, 'Deja pegado al enemigo.', { stun: 2 }),
      k('Lluvia de agujas', '#9be85a', 'shoot', 3.6, 6, 7, 'Cristales envenenados desde arriba.', {
        element: true,
      }),
    ],
    ultimate: u('Nido de mil hilos', '#ff8fe0', 'cast', 12, 6, 'Los hilos se cierran.', {
      stun: 1.5,
    }),
  },
  golem: {
    text: 'Casi nada le hace daño',
    melee: true,
    pace: 0.9,
    atk: 1.2,
    taken: 0.5,
    skills: [
      k('Puño de cantera', '#c9b08a', 'slash', 3.4, 1, 5, 'Un golpe que hunde el suelo.', {
        stun: 0.8,
      }),
      k('Piel de granito', '#aab6d0', 'cast', 0, 0, 9, 'Una capa más de piedra.', { shield: 0.4 }),
    ],
    ultimate: u('Se cae la montaña', '#ffb067', 'slash', 13, 3, 'Todo lo de arriba, abajo.', {
      stun: 1.5,
    }),
  },
  orco: {
    text: 'Pega fuerte y se cura',
    melee: true,
    pace: 1.05,
    atk: 1.3,
    taken: 0.8,
    skills: [
      k('Hachazo bruto', '#ff7a4c', 'slash', 3.8, 1, 5, 'Sin técnica ninguna.'),
      k('Tambores de guerra', '#ff4f6d', 'cast', 0, 0, 10, 'Te curas y te proteges.', {
        heal: 0.18,
        shield: 0.18,
      }),
    ],
    ultimate: u('Horda roja', '#ff4f6d', 'slash', 13, 6, 'Los abuelos bajan a ayudar.'),
  },
  espectro: {
    text: 'Ataca de lejos y roba vida',
    element: 'sombra',
    melee: false,
    pace: 1.15,
    atk: 1.15,
    taken: 0.85,
    skills: [
      k('Manos frías', '#a48bff', 'cast', 3, 4, 4, 'Las almas buscan solas.', { heal: 0.06 }),
      k('Pozo sin fondo', '#6d4bff', 'cast', 3.6, 3, 8, 'El suelo se abre bajo todos.', {
        stun: 0.8,
      }),
    ],
    ultimate: u('Cobro final', '#b4ff3d', 'slash', 12.5, 5, 'La guadaña pasa cinco veces.', {
      heal: 0.2,
    }),
  },
  caballero: {
    text: 'Espada y disciplina',
    element: 'sombra',
    melee: true,
    pace: 1.05,
    atk: 1.25,
    taken: 0.7,
    skills: [
      k('Corte del juramento', '#8fb4ff', 'slash', 3.6, 3, 5, 'Tres tajos sin hueco.'),
      k('Filo del vacío', '#7a5cff', 'cast', 3.4, 1, 7, 'Una onda que cruza el campo.'),
    ],
    ultimate: u('Por un reino vacío', '#8fb4ff', 'slash', 13.5, 7, 'Siete espadas, una orden.'),
  },
  dragon: {
    text: 'Fuego y miedo',
    element: 'fuego',
    melee: false,
    pace: 1.1,
    atk: 1.35,
    taken: 0.65,
    skills: [
      k('Llamarada', '#ff7a2e', 'cast', 4, 5, 5, 'Aliento de fuego continuo.', { element: true }),
      k('Caen brasas', '#ffb04c', 'cast', 4.2, 3, 8, 'Tres rocas ardiendo.', { element: true }),
    ],
    ultimate: u('El último amanecer', '#ff5a2e', 'cast', 15, 6, 'No queda nada que quemar.'),
  },
  jabali: {
    text: 'Nada lo detiene',
    melee: true,
    pace: 1.4,
    atk: 1.15,
    taken: 0.65,
    skills: [
      k('Carga de hierro', '#ffc27a', 'slash', 3.4, 1, 4, 'En línea recta, como siempre.', {
        stun: 0.7,
      }),
      k('Remover la tierra', '#b9905a', 'slash', 3, 3, 7, 'Levanta el suelo a tu alrededor.'),
    ],
    ultimate: u('Borrar el sendero', '#ffc27a', 'slash', 12.5, 4, 'Donde había camino, no hay.', {
      stun: 1.2,
    }),
  },
  escorpion: {
    text: 'Paciencia y veneno',
    element: 'veneno',
    melee: true,
    pace: 1.15,
    atk: 1.15,
    taken: 0.7,
    skills: [
      k('Aguijón', '#c6ff4a', 'shoot', 3.8, 1, 5, 'Un solo pinchazo. Basta.', { element: true }),
      k('Pinzas', '#ff9a5c', 'slash', 3, 2, 6, 'Agarra y no suelta.', { stun: 1.6 }),
    ],
    ultimate: u('Último minuto', '#c6ff4a', 'slash', 12, 8, 'El veneno hace el resto.'),
  },
  minotauro: {
    text: 'El hacha más pesada',
    melee: true,
    pace: 1.15,
    atk: 1.4,
    taken: 0.7,
    skills: [
      k('Hacha de laberinto', '#ff8a5c', 'slash', 4.2, 1, 5, 'De arriba abajo.'),
      k('Pisada de toro', '#ffc27a', 'slash', 3.2, 2, 8, 'Tiemblan las paredes.', { stun: 1 }),
    ],
    ultimate: u('Sin salida', '#ff5a3c', 'slash', 14, 5, 'Cinco vueltas del hacha.'),
  },
  serpiente: {
    text: 'Hielo que se enrosca',
    element: 'hielo',
    melee: false,
    pace: 1.2,
    atk: 1.15,
    taken: 0.8,
    skills: [
      k('Colmillo glacial', '#8fe6ff', 'cast', 3.4, 2, 5, 'Lanzas de hielo del suelo.', {
        element: true,
      }),
      k('Muda', '#cdf6ff', 'cast', 0, 0, 10, 'Deja atrás las heridas.', { heal: 0.25 }),
    ],
    ultimate: u('Invierno entero', '#8fe6ff', 'cast', 12.5, 6, 'El valle vuelve a helarse.', {
      stun: 1.6,
    }),
  },
  ent: {
    text: 'Echa raíces y cura',
    melee: true,
    pace: 0.9,
    atk: 1.2,
    taken: 0.55,
    skills: [
      k('Raíces', '#8fd05a', 'slash', 2.8, 3, 6, 'Salen de debajo y sujetan.', { stun: 1.5 }),
      k('Savia', '#7fe08a', 'cast', 0, 0, 9, 'La vida sube por el tronco.', { heal: 0.3 }),
    ],
    ultimate: u('El bosque se levanta', '#8fd05a', 'cast', 12, 6, 'Todos a la vez.', { heal: 0.2 }),
  },
  fenix: {
    text: 'Vuela alto y quema desde lejos',
    element: 'fuego',
    melee: false,
    pace: 1.4,
    atk: 1.2,
    taken: 0.85,
    skills: [
      k('Plumas ardientes', '#ff9a3c', 'shoot', 3.6, 6, 4, 'Seis plumas, seis incendios.', {
        element: true,
      }),
      k('Renacer', '#ffe27a', 'cast', 0, 0, 11, 'De la ceniza, otra vez.', {
        heal: 0.28,
        shield: 0.1,
      }),
    ],
    ultimate: u('Caída del sol', '#ff7a2e', 'cast', 14, 5, 'El día se acaba aquí.', { heal: 0.15 }),
  },
  demonio: {
    text: 'Poder a cambio de nada bueno',
    element: 'sombra',
    melee: true,
    pace: 1.2,
    atk: 1.45,
    taken: 0.75,
    skills: [
      k('Garra del pacto', '#ff4f8a', 'slash', 4, 3, 5, 'Se queda con parte de la vida.', {
        heal: 0.06,
      }),
      k('Cláusula de fuego', '#c04bff', 'cast', 4.2, 3, 8, 'La letra pequeña arde.', {
        element: true,
      }),
    ],
    ultimate: u('Fin del contrato', '#ff3b6d', 'cast', 16, 7, 'Se lo lleva todo.'),
  },
  murcielago: {
    text: 'Vuela a oscuras y bebe vida',
    element: 'sombra',
    melee: true,
    pace: 1.4,
    atk: 1.05,
    taken: 0.95,
    skills: [
      k('Colmillo doble', '#ff6f8a', 'slash', 3, 2, 4, 'Muerde y se cura.', { heal: 0.05 }),
      k('Chillido', '#d6b8ff', 'cast', 2.2, 3, 7, 'Un sonido que tumba.', { stun: 1.4 }),
    ],
    ultimate: u('La colonia despierta', '#b48cff', 'slash', 12, 9, 'Son miles.', { heal: 0.12 }),
  },
  hongo: {
    text: 'Aguanta y llena el aire de esporas',
    element: 'veneno',
    melee: false,
    pace: 0.95,
    atk: 1.1,
    taken: 0.7,
    skills: [
      k('Nube de esporas', '#b6ff6a', 'cast', 3.4, 4, 5, 'Respirar ya es mala idea.', {
        element: true,
      }),
      k('Echar raíces', '#8fe0a0', 'cast', 0, 0, 9, 'Quieto, sano y tranquilo.', {
        heal: 0.2,
        shield: 0.15,
      }),
    ],
    ultimate: u('Corro de brujas', '#d08bff', 'cast', 12, 6, 'El círculo se cierra.', {
      stun: 1.2,
    }),
  },
  oso: {
    text: 'Mucha vida y zarpas enormes',
    melee: true,
    pace: 1.15,
    atk: 1.25,
    taken: 0.65,
    skills: [
      k('Zarpazo de musgo', '#ffb96a', 'slash', 3.6, 2, 4, 'Dos manos, cuatro surcos.'),
      k('Siesta de invierno', '#9cd07a', 'cast', 0, 0, 10, 'Un sueño corto que cura.', {
        heal: 0.24,
      }),
    ],
    ultimate: u('El bosque ruge', '#ff9a4c', 'slash', 13, 5, 'Hasta los árboles se apartan.', {
      stun: 1.2,
    }),
  },
  lagarto: {
    text: 'Lanza larga y pies ligeros',
    element: 'veneno',
    melee: true,
    pace: 1.3,
    atk: 1.2,
    taken: 0.9,
    skills: [
      k('Lanza de caña', '#7fe0a0', 'slash', 3.5, 3, 4, 'Tres estocadas seguidas.'),
      k('Dardos de la selva', '#c6ff5a', 'shoot', 3.4, 5, 7, 'Untados con algo verde.', {
        element: true,
      }),
    ],
    ultimate: u('Danza del cacique', '#ffb02e', 'slash', 12.5, 9, 'Nadie ve la lanza volver.'),
  },
  yeti: {
    text: 'Puños de hielo y piel gruesa',
    element: 'hielo',
    melee: true,
    pace: 1,
    atk: 1.3,
    taken: 0.65,
    skills: [
      k('Puño de ventisca', '#9fe4ff', 'slash', 3.8, 1, 5, 'Frío y peso a la vez.', { stun: 1 }),
      k('Bola de alud', '#eaf8ff', 'shoot', 3.8, 1, 7, 'Empieza pequeña.', { element: true }),
    ],
    ultimate: u('Se rompe la cumbre', '#bff0ff', 'cast', 13.5, 4, 'Media montaña cuesta abajo.', {
      stun: 1.5,
    }),
  },
  momia: {
    text: 'Maldice y no se cansa',
    element: 'sombra',
    melee: true,
    pace: 1.05,
    atk: 1.25,
    taken: 0.75,
    skills: [
      k('Hoja curva', '#ffd98a', 'slash', 3.6, 3, 4, 'El filo va por fuera.'),
      k('Vendas vivas', '#eadcb0', 'shoot', 2.4, 2, 7, 'Atan y aprietan.', { stun: 1.8 }),
    ],
    ultimate: u('Tormenta del faraón', '#ffc94a', 'cast', 13, 6, 'La arena recuerda a su rey.'),
  },
  gusano: {
    text: 'Se hunde, sale y se lo traga todo',
    melee: true,
    pace: 1.1,
    atk: 1.4,
    taken: 0.75,
    skills: [
      k('Fauces', '#ffb070', 'slash', 4.2, 1, 5, 'Un solo bocado.'),
      k('Géiser de arena', '#e8c48f', 'cast', 3.8, 3, 7, 'El suelo salta por los aires.', {
        stun: 0.8,
      }),
    ],
    ultimate: u('Bajo tus pies', '#ff8a4c', 'cast', 14.5, 3, 'Sale justo donde estabas.', {
      stun: 1.2,
    }),
  },
};
export const MONSTER_IDS = Object.keys(FORMS) as MonsterId[];

/** Captures of the same spirit that still make the bond stronger. */
export const MAX_BOND = 5;
export const bondOf = (s: Pick<Spirit, 'n'>) => Math.min(MAX_BOND, s.n);
/** Seconds of rest between one shape and the next. */
export const FORM_REST = 45;
/** Seconds a shape lasts: every point spent in the tree adds one. */
export const formTime = (save: Pick<Save, 'skills'>, s: Pick<Spirit, 'n'>) =>
  15 + spent(save.skills ?? {}) + (bondOf(s) - 1) * 3;

/** The spirit a group leaves behind, if it would add anything. Lords always leave theirs. */
export function spiritOf(save: Save, enc: Encounter, luck: number): Omit<Spirit, 'n'> | null {
  const foe = enc.foes[enc.foes.length - 1];
  if (!foe?.monster || enc.unique === SELF || enc.legend !== undefined) return null;
  const key = shadowKey(foe.monster, foe.boss, enc.unique);
  const own = save.spirits?.find((s) => s.key === key);
  if (own && own.n >= MAX_BOND && own.rank >= enc.rank) return null;
  // The first of each kind never gets away.
  if (own && !foe.boss && luck > 0.35) return null;
  return { key, monster: foe.monster, boss: foe.boss, name: foe.name, rank: enc.rank };
}
/** The list after a capture: the same spirit binds tighter instead of coming twice. */
export function captured(list: Spirit[], s: Omit<Spirit, 'n'>): Spirit[] {
  const own = list.find((o) => o.key === s.key);
  if (!own) return [...list, { ...s, n: 1 }];
  const rank = Math.max(own.rank, s.rank) as Rank;
  return list.map((o) => (o === own ? { ...o, rank, n: Math.min(MAX_BOND, o.n + 1) } : o));
}
export const formOf = (save: Pick<Save, 'spirits' | 'form'>): Spirit | undefined =>
  save.spirits?.find((s) => s.key === save.form) ?? save.spirits?.[save.spirits.length - 1];

/** How strong one is in that shape. */
export function formPower(s: Spirit): number {
  const lord = s.key[0] === 'u' ? 1.25 : s.boss ? 1.15 : 1;
  return FORMS[s.monster].atk * lord * (1 + s.rank * 0.02 + (bondOf(s) - 1) * 0.04);
}
export const formStats = (me: Derived, s: Spirit): Derived => ({
  ...me,
  atk: Math.round(me.atk * formPower(s)),
});
export function formKit(kit: Kit, s: Spirit): Kit {
  const f = FORMS[s.monster];
  return {
    ...kit,
    element: f.element ?? kit.element,
    skills: f.skills,
    ultimate: f.ultimate,
  };
}
export const formName = (s: Spirit) =>
  s.key[0] === 'u' ? s.name : s.boss ? MONSTERS[s.monster].boss : MONSTERS[s.monster].name;
