import type { Skill } from './data';
import type { ElementId } from './elements';
import type { Save } from './models';
import type { Bonus } from './skills';
import type { Evasion } from './styles';

/**
 * The gift one is born with: it takes the place of the weapon. Each has its blows, four
 * techniques that come with the levels, a last resort, something it is good for at home, and a
 * price.
 */
export type QuirkId =
  | 'titan'
  | 'remolino'
  | 'centella'
  | 'luna'
  | 'detonar'
  | 'ceniza'
  | 'llama'
  | 'escarcha'
  | 'trueno'
  | 'raiz'
  | 'umbra'
  | 'vector'
  | 'alba';
/**
 * How a gift behaves by itself, besides its techniques:
 * - limite: every blow lets out a little more of it, up to more than the body can stand.
 * - sudor: it warms up, and once warm the last blow of a chain blows up.
 * - ruina: what it touches goes on falling apart, and passes it on.
 * - clones: others like oneself fight alongside.
 * - ojo: an eye that opens, and before it everybody is slow.
 * - ilusion: now and then, whoever was hit was not there.
 * - coraza: left alone for a while, it covers the body again.
 */
export type Trait = 'limite' | 'sudor' | 'ruina' | 'clones' | 'ojo' | 'ilusion' | 'coraza';
/** What it wears while it is let loose. */
export type Guise = 'alas' | 'colas' | 'aros' | 'puas' | 'astas' | 'sol' | 'tambores';
/** The gift let loose: from which level, for how long, and what it leaves behind. */
export const LOOSE_LEVEL = 8;
export const LOOSE_TIME = 22;
export interface Quirk {
  id: QuirkId;
  name: string;
  /** What kind of gift it is, in three or four words. */
  kind: string;
  text: string;
  color: string;
  icon: string;
  element?: ElementId;
  /** Its blows leave the hand instead of landing with it. */
  far: boolean;
  dodge: Evasion;
  trait: { kind: Trait; name: string; text: string };
  /** Let loose for a while. */
  mode: { name: string; text: string; guise: Guise };
  /** What it does for whoever works the land, and what it costs. */
  home: string;
  price: string;
  fx: Partial<Bonus>;
  skills: [Skill, Skill, Skill, Skill];
  ultimate: Skill;
}
type Move = Omit<Skill, 'color' | 'level' | 'anim'> & { anim?: Skill['anim'] };
/** Levels at which each technique is understood. */
const COMES = [1, 1, 5, 10];
const gift = (
  q: Omit<Quirk, 'skills' | 'ultimate'>,
  moves: [Move, Move, Move, Move],
  last: Move,
): Quirk => {
  const anim = q.far ? ('cast' as const) : ('slash' as const);
  const known = (m: Move, level: number): Skill => ({ anim, ...m, color: q.color, level });
  return {
    ...q,
    skills: moves.map((m, i) => known(m, COMES[i])) as Quirk['skills'],
    ultimate: known(last, 1),
  };
};

export const QUIRKS: Quirk[] = [
  gift(
    {
      ...{ id: 'titan', name: 'Pulso de titán', kind: 'Fuerza descomunal', icon: 'fist' },
      text: 'Tu cuerpo guarda la fuerza de cien hombres y la suelta de golpe. El aire también cuenta como puño.',
      color: '#ffb52e',
      far: false,
      dodge: 'rueda',
      trait: {
        kind: 'limite',
        name: 'Tanto por ciento',
        text: 'Cada golpe suelta un poco más de tu fuerza. Si pasas de lo que aguantas, pegas más pero te rompes; al 100% la siguiente técnica es descomunal.',
      },
      mode: {
        name: 'Todo a la vez',
        text: 'La fuerza corre por el cuerpo entero en vez de por un puño.',
        guise: 'aros',
      },
      home: 'Levantas el arado con una mano y dejas el campo labrado de una pasada.',
      price: 'Si sueltas demasiada, el primero en romperse eres tú.',
      fx: { atk: 0.12, critDmg: 0.2 },
    },
    [
      {
        name: 'Onda de nudillos',
        text: 'Un puñetazo al aire. Lo que golpea es el aire.',
        ...{ mult: 2.6, hits: 1, cd: 6, mana: 22, stun: 0.6 },
      },
      {
        name: 'Cien impactos',
        text: 'Ocho golpes en un suspiro, y el último lleva los otros siete dentro.',
        ...{ mult: 3.2, hits: 8, cd: 9, mana: 28 },
      },
      {
        name: 'Palmada sísmica',
        text: 'Das una palmada y el suelo contesta. Aturde a los que estén cerca.',
        ...{ mult: 3, hits: 2, cd: 10, mana: 32, stun: 1.2 },
      },
      {
        name: 'Piel de montaña',
        text: 'Aprietas los dientes y nada entra. Un escudo del 30% de tu vida.',
        ...{ mult: 0, hits: 0, cd: 16, mana: 30, shield: 0.3 },
      },
    ],
    {
      name: 'Un golpe por todos',
      text: 'Todo lo que tienes, en un solo puño.',
      ...{ mult: 8.6, hits: 1, cd: 0, mana: 0, stun: 1.4 },
    },
  ),
  gift(
    {
      ...{ id: 'remolino', name: 'Mil yoes', kind: 'Clones y energía pura', icon: 'hunter' },
      text: 'Te divides y ninguno es de mentira. Y lo que os sobra de energía lo hacéis girar en la palma.',
      color: '#3d7bff',
      far: false,
      dodge: 'clon',
      trait: {
        kind: 'clones',
        name: 'Somos muchos',
        text: 'Si esquivas justo a tiempo aparece otro tú que pelea a tu lado y distrae a los monstruos.',
      },
      mode: {
        name: 'Manto de brasas',
        text: 'Lo que duerme dentro de ti sale a ver quién grita.',
        guise: 'colas',
      },
      home: 'Sois doce para un solo campo. Antes de comer está labrado y regado.',
      price: 'Cuando se van, todo su cansancio vuelve a ti de golpe.',
      fx: { hp: 0.1, mana: 0.25 },
    },
    [
      {
        name: 'Somos legión',
        text: 'Tres más como tú salen corriendo hacia el enemigo. Aguantan nueve segundos o un golpe.',
        ...{ mult: 0, hits: 0, cd: 14, mana: 30, clones: 3 },
      },
      {
        name: 'Espiral en la palma',
        text: 'Energía que da vueltas sobre sí misma. La llevas hasta su pecho y la sueltas ahí.',
        ...{ mult: 3.4, hits: 4, cd: 7, mana: 26, stun: 0.6 },
      },
      {
        name: 'Patio de recreo',
        text: 'Uno lo levanta, otro lo recibe y el resto hace cola.',
        ...{ mult: 3.8, hits: 8, cd: 10, mana: 32 },
      },
      {
        name: 'Espiral mayor',
        text: 'La misma, entre dos, y del tamaño de un carro.',
        ...{ mult: 5.4, hits: 5, cd: 15, mana: 44, stun: 0.8 },
      },
    ],
    {
      name: 'Espiral de los mil filos',
      text: 'Gira tan deprisa que canta. Lo que toca se queda sin forma.',
      ...{ mult: 9, hits: 8, cd: 0, mana: 0, stun: 1 },
    },
  ),
  gift(
    {
      ...{
        id: 'centella',
        name: 'Ojo de tormenta',
        kind: 'Rayo en la mano y un ojo que lee',
        icon: 'eye',
      },
      text: 'Ves el golpe antes de que lo piensen, y tu respuesta ya chisporrotea entre los dedos.',
      color: '#6f9bff',
      element: 'rayo',
      far: false,
      dodge: 'sombra',
      trait: {
        kind: 'ojo',
        name: 'El ojo abierto',
        text: 'Esquiva justo a tiempo, o llena el ojo a golpes y esquiva: todos se mueven a cámara lenta y tus golpes buscan el punto débil.',
      },
      mode: {
        name: 'Marca de tormenta',
        text: 'La nube se te mete bajo la piel y pide salir.',
        guise: 'tambores',
      },
      home: 'Miras el surco y sabes dónde quiere caer cada semilla.',
      price: 'Cada vez que lo abres, luego ves un poco peor de lejos.',
      fx: { crit: 0.08, critDmg: 0.15 },
    },
    [
      {
        name: 'Mano que canta',
        text: 'Aprietas el rayo hasta que chilla y cruzas con el brazo por delante.',
        ...{ mult: 3.6, hits: 1, cd: 7, mana: 26, element: true },
      },
      {
        name: 'Corriente en el suelo',
        text: 'La mano a tierra. Lo demás lo hace el suelo. Aturde.',
        ...{ mult: 2.8, hits: 4, cd: 10, mana: 30, stun: 1.4, element: true, anim: 'cast' },
      },
      {
        name: 'Lanza sin fin',
        text: 'El rayo se alarga hasta donde haga falta.',
        ...{ mult: 3.8, hits: 2, cd: 9, mana: 30, element: true, anim: 'cast' },
      },
      {
        name: 'Serpiente del cielo',
        text: 'La llamas y baja con la boca abierta.',
        ...{ mult: 5.4, hits: 4, cd: 15, mana: 44, element: true, anim: 'cast' },
      },
    ],
    {
      name: 'Lo que vio el ojo',
      text: 'Un solo rayo, y ya sabías dónde iba a caer.',
      ...{ mult: 9.2, hits: 5, cd: 0, mana: 0, element: true },
    },
  ),
  gift(
    {
      ...{ id: 'luna', name: 'Luna roja', kind: 'Ilusiones, cuervos y fuego negro', icon: 'moon' },
      text: 'Quien te mira a los ojos ya está dentro. Lo que ve ahí lo decides tú.',
      color: '#ff3048',
      element: 'sombra',
      far: true,
      dodge: 'sombra',
      trait: {
        kind: 'ilusion',
        name: 'Nunca estuviste ahí',
        text: 'Cada catorce segundos, el golpe que iba a darte atraviesa una bandada de cuervos.',
      },
      mode: {
        name: 'Eclipse',
        text: 'El cielo se queda sin permiso para brillar.',
        guise: 'alas',
      },
      home: 'Los cuervos aran el campo de noche. Los vecinos dicen que es el viento.',
      price: 'El que inventa pesadillas para otros duerme poco.',
      fx: { skill: 0.14, elem: 0.1 },
    },
    [
      {
        name: 'Fuego que no se apaga',
        text: 'Negro, sin humo y sin prisa. Arde doce segundos aunque te vayas.',
        ...{ mult: 2.8, hits: 3, cd: 10, mana: 30, ember: 12 },
      },
      {
        name: 'Bandada roja',
        text: 'Se deshace el abrigo y lo que vuela tiene pico.',
        ...{ mult: 3.4, hits: 7, cd: 8, mana: 28, element: true },
      },
      {
        name: 'Mírame',
        text: 'Un parpadeo. Para él han pasado horas. Aturde.',
        ...{ mult: 2, hits: 1, cd: 12, mana: 34, stun: 2.4, element: true },
      },
      {
        name: 'Espejo de plumas',
        text: 'Donde estabas hay plumas. Escudo del 30% de tu vida.',
        ...{ mult: 0, hits: 0, cd: 15, mana: 28, shield: 0.3 },
      },
    ],
    {
      name: 'Tres noches en un segundo',
      text: 'La luna se abre y no hay otro sitio donde mirar.',
      ...{ mult: 8.8, hits: 6, cd: 0, mana: 0, stun: 2.2, ember: 8, element: true },
    },
  ),
  gift(
    {
      ...{
        id: 'detonar',
        name: 'Sudor de pólvora',
        kind: 'Explosiones en las palmas',
        icon: 'star',
      },
      text: 'Te sudan las manos, y lo que sudas explota. Cuanto más te enfadas, mejor.',
      color: '#ff8a1e',
      element: 'fuego',
      far: false,
      dodge: 'rueda',
      trait: {
        kind: 'sudor',
        name: 'En caliente',
        text: 'Cuanto más dura la pelea, más sudas. En caliente, el último golpe de la cadena revienta a todos los de alrededor.',
      },
      mode: {
        name: 'Mecha corta',
        text: 'Ahora sudas por todas partes.',
        guise: 'sol',
      },
      home: 'Dos palmadas y la tierra queda del revés. Los topos se han mudado.',
      price: 'Las muñecas duelen, y el invierno se te hace larguísimo.',
      fx: { atk: 0.1, crit: 0.05 },
    },
    [
      {
        name: 'Palmada corta',
        text: 'Lo que hay delante de tu mano deja de estarlo.',
        ...{ mult: 3, hits: 1, cd: 5, mana: 22, stun: 0.5, element: true },
      },
      {
        name: 'Traca',
        text: 'Siete seguidas, y a la última la llamas por tu nombre.',
        ...{ mult: 3.8, hits: 7, cd: 9, mana: 30, element: true },
      },
      {
        name: 'Fogonazo',
        text: 'Mucha luz y mala idea. Aturde a los que estén cerca.',
        ...{ mult: 2.2, hits: 1, cd: 11, mana: 30, stun: 1.8, element: true, anim: 'cast' },
      },
      {
        name: 'Cohete humano',
        text: 'Las dos manos hacia atrás y tú hacia delante.',
        ...{ mult: 5.4, hits: 2, cd: 14, mana: 42, stun: 0.7, element: true },
      },
    ],
    {
      name: 'Fin de fiesta',
      text: 'Das vueltas en el aire hasta que el aire se harta.',
      ...{ mult: 9.4, hits: 5, cd: 0, mana: 0, element: true },
    },
  ),
  gift(
    {
      ...{ id: 'ceniza', name: 'Tacto de ceniza', kind: 'Lo que tocas se deshace', icon: 'skull' },
      text: 'No golpeas: apoyas la mano. El resto es cuestión de segundos.',
      color: '#b7a3c6',
      far: false,
      dodge: 'rueda',
      trait: {
        kind: 'ruina',
        name: 'Contagio',
        text: 'Cada golpe deja una grieta que sigue creciendo sola. Cuando uno cae, sus grietas pasan a los de al lado.',
      },
      mode: {
        name: 'Que no quede nada',
        text: 'Ya no hace falta que toques. Basta con que estés.',
        guise: 'astas',
      },
      home: 'Piedras, raíces y tocones: pasas la mano y es tierra buena.',
      price: 'Llevas guantes siempre. Hace años que no acaricias a un gato.',
      fx: { skill: 0.1, critDmg: 0.2 },
    },
    [
      {
        name: 'La mano quieta',
        text: 'La apoyas un momento. Suficiente.',
        ...{ mult: 3, hits: 3, cd: 6, mana: 22 },
      },
      {
        name: 'Grieta que corre',
        text: 'Tocas el suelo y el suelo se lo cuenta a los demás.',
        ...{ mult: 3.4, hits: 4, cd: 9, mana: 30, stun: 0.7, anim: 'cast' },
      },
      {
        name: 'Lo que era tuyo',
        text: 'Su polvo te sirve. Recuperas el 18% de tu vida.',
        ...{ mult: 2.4, hits: 3, cd: 13, mana: 34, heal: 0.18 },
      },
      {
        name: 'Barrio entero',
        text: 'Había casas. Había calles.',
        ...{ mult: 5.4, hits: 4, cd: 15, mana: 44, anim: 'cast' },
      },
    ],
    {
      name: 'Nada en pie',
      text: 'Pones las dos manos.',
      ...{ mult: 9.2, hits: 7, cd: 0, mana: 0, stun: 1, anim: 'cast' },
    },
  ),
  gift(
    {
      ...{ id: 'llama', name: 'Corazón de fragua', kind: 'Fuego en las manos', icon: 'flame' },
      text: 'Tu sudor arde. Lo lanzas, lo empujas y vuelas con él.',
      color: '#ff6a2e',
      element: 'fuego',
      far: true,
      dodge: 'rueda',
      trait: {
        kind: 'sudor',
        name: 'Brasa viva',
        text: 'Cuanto más peleas, más calientas. En caliente, el último golpe de la cadena estalla.',
      },
      mode: {
        name: 'Horno abierto',
        text: 'Dejas la puerta de la fragua abierta.',
        guise: 'sol',
      },
      home: 'Una chispa a la tierra y las malas hierbas son ceniza que abona.',
      price: 'Con lluvia te cuesta. Y siempre hueles un poco a humo.',
      fx: { elem: 0.25, skill: 0.08 },
    },
    [
      {
        name: 'Aliento de fragua',
        text: 'Un chorro de fuego que no se corta hasta que tú quieres.',
        ...{ mult: 3.2, hits: 5, cd: 7, mana: 26, element: true },
      },
      {
        name: 'Lluvia de ascuas',
        text: 'Lo que tiras hacia arriba baja multiplicado.',
        ...{ mult: 3.4, hits: 4, cd: 10, mana: 32, element: true },
      },
      {
        name: 'Estallido corto',
        text: 'Abres la mano a un palmo. Lo de delante sale volando.',
        ...{ mult: 3.6, hits: 1, cd: 9, mana: 30, stun: 0.9, element: true },
      },
      {
        name: 'Sol de bolsillo',
        text: 'Lo guardas entre las manos hasta que ya no cabe.',
        ...{ mult: 5.4, hits: 3, cd: 15, mana: 44, element: true },
      },
    ],
    {
      name: 'Mediodía',
      text: 'Durante un segundo hay dos soles.',
      ...{ mult: 9, hits: 6, cd: 0, mana: 0, element: true },
    },
  ),
  gift(
    {
      ...{ id: 'escarcha', name: 'Sangre de invierno', kind: 'Hielo a voluntad', icon: 'snow' },
      text: 'Donde pisas hay hielo si quieres que lo haya. Muros, lanzas y cárceles.',
      color: '#6fd8ff',
      element: 'hielo',
      far: true,
      dodge: 'rueda',
      trait: {
        kind: 'coraza',
        name: 'Segunda piel',
        text: 'Si pasas unos segundos sin que te toquen, el hielo te vuelve a cubrir.',
      },
      mode: {
        name: 'Cero absoluto',
        text: 'Hasta el aire cruje a tu lado.',
        guise: 'puas',
      },
      home: 'Una helada fina que se deshace en agua. El campo entero, regado.',
      price: 'Si abusas, tardas horas en volver a sentir los dedos.',
      fx: { elem: 0.2, def: 0.1 },
    },
    [
      {
        name: 'Lanza de carámbano',
        text: 'Recta, fría y muy larga.',
        ...{ mult: 3, hits: 1, cd: 6, mana: 22, element: true },
      },
      {
        name: 'Cárcel blanca',
        text: 'El hielo sube por las piernas y ya no hay quien se mueva.',
        ...{ mult: 2.4, hits: 3, cd: 11, mana: 34, stun: 1.8, element: true },
      },
      {
        name: 'Muro de escarcha',
        text: 'Levantas una pared entre tú y lo que viene. Escudo del 28% de tu vida.',
        ...{ mult: 0, hits: 0, cd: 15, mana: 28, shield: 0.28 },
      },
      {
        name: 'Granizo negro',
        text: 'Cae a la vez en todas partes.',
        ...{ mult: 4.8, hits: 6, cd: 14, mana: 42, element: true },
      },
    ],
    {
      name: 'La noche más larga',
      text: 'Todo se queda quieto y blanco.',
      ...{ mult: 8.2, hits: 5, cd: 0, mana: 0, stun: 2, element: true },
    },
  ),
  gift(
    {
      ...{ id: 'trueno', name: 'Paso de tormenta', kind: 'Rayo y velocidad', icon: 'bolt' },
      text: 'Eres más rápido que tu propio ruido. Cuando llega el trueno, tú ya has pegado.',
      color: '#ffe14a',
      element: 'rayo',
      far: false,
      dodge: 'sombra',
      trait: {
        kind: 'limite',
        name: 'Carrerilla',
        text: 'Cada golpe te acelera. Si corres más de lo que aguantas te haces daño; al 100% la siguiente técnica revienta.',
      },
      mode: {
        name: 'Más que el ruido',
        text: 'Ya no te oyen llegar ni irte.',
        guise: 'tambores',
      },
      home: 'Siembras el campo tan deprisa que las gallinas ni se enteran.',
      price: 'Te mueres de hambre. A todas horas.',
      fx: { haste: 0.14, crit: 0.06 },
    },
    [
      {
        name: 'Relámpago de ida',
        text: 'Cruzas al enemigo antes de que te vea salir.',
        ...{ mult: 3, hits: 1, cd: 5, mana: 20, element: true },
      },
      {
        name: 'Diez pasos',
        text: 'Diez golpes desde diez sitios.',
        ...{ mult: 3.6, hits: 10, cd: 10, mana: 32, element: true },
      },
      {
        name: 'Jaula de chispas',
        text: 'Lo encierras corriendo a su alrededor.',
        ...{ mult: 2.6, hits: 4, cd: 11, mana: 32, stun: 1.4, element: true },
      },
      {
        name: 'Trueno en el puño',
        text: 'Lo guardas toda la carrera y lo sueltas al final.',
        ...{ mult: 5.2, hits: 1, cd: 13, mana: 40, stun: 0.8, element: true },
      },
    ],
    {
      name: 'Cielo partido',
      text: 'La tormenta entera cae donde tú señalas.',
      ...{ mult: 8.4, hits: 7, cd: 0, mana: 0, element: true, anim: 'cast' },
    },
  ),
  gift(
    {
      ...{ id: 'raiz', name: 'Voz verde', kind: 'Mandas en lo que crece', icon: 'leaf' },
      text: 'Las raíces te escuchan. Las zarzas también, y ellas tienen peor genio.',
      color: '#6fdc5a',
      element: 'veneno',
      far: true,
      dodge: 'rueda',
      trait: {
        kind: 'ruina',
        name: 'Semillas',
        text: 'Cada golpe planta una semilla que les chupa la vida y te la da. Al caer, brotan en el de al lado.',
      },
      mode: {
        name: 'Bosque en pie',
        text: 'Te sale la madera por dentro.',
        guise: 'astas',
      },
      home: 'Hablas bajito al surco y lo sembrado crece media jornada de golpe.',
      price: 'En la nieve y en la arena casi nadie te contesta.',
      fx: { leech: 0.012, hp: 0.12 },
    },
    [
      {
        name: 'Zarza que agarra',
        text: 'Sale del suelo, se enrosca y aprieta.',
        ...{ mult: 2.6, hits: 3, cd: 7, mana: 24, stun: 1, element: true },
      },
      {
        name: 'Espinas al vuelo',
        text: 'Una rosa entera, sin la flor.',
        ...{ mult: 3.2, hits: 6, cd: 8, mana: 28, element: true },
      },
      {
        name: 'Savia vieja',
        text: 'La tierra te presta un poco de lo suyo. Recuperas el 32% de tu vida.',
        ...{ mult: 0, hits: 0, cd: 18, mana: 34, heal: 0.32 },
      },
      {
        name: 'Bosque de golpe',
        text: 'Donde no había nada ahora hay cien años de árboles.',
        ...{ mult: 5, hits: 4, cd: 15, mana: 42, stun: 0.8, element: true },
      },
    ],
    {
      name: 'La tierra se acuerda',
      text: 'Todo lo que un día creció aquí se levanta contigo.',
      ...{ mult: 8, hits: 6, cd: 0, mana: 0, heal: 0.2, element: true },
    },
  ),
  gift(
    {
      ...{ id: 'umbra', name: 'Segunda sombra', kind: 'Una sombra con vida', icon: 'spirit' },
      text: 'Tu sombra no te imita: te acompaña. Tiene manos, hambre y buena puntería.',
      color: '#a06bff',
      element: 'sombra',
      far: false,
      dodge: 'clon',
      trait: {
        kind: 'clones',
        name: 'No voy solo',
        text: 'Si esquivas justo a tiempo, tu sombra se levanta y pelea un rato a tu lado.',
      },
      mode: {
        name: 'Medianoche',
        text: 'Os cambiáis el sitio: ahora manda ella.',
        guise: 'alas',
      },
      home: 'Ella trabaja un lado del campo y tú el otro. Nadie se fija en una sombra.',
      price: 'De noche crece, y no siempre obedece a la primera.',
      fx: { skill: 0.12, counter: 0.2 },
    },
    [
      {
        name: 'Garra negra',
        text: 'La mano es suya. La intención, tuya.',
        ...{ mult: 3, hits: 2, cd: 6, mana: 22, element: true },
      },
      {
        name: 'Bandada',
        text: 'Se parte en cuervos y vuelven todos por el mismo sitio.',
        ...{ mult: 3.4, hits: 6, cd: 9, mana: 30, element: true, anim: 'cast' },
      },
      {
        name: 'Manto',
        text: 'Te envuelve. Un escudo del 26% de tu vida.',
        ...{ mult: 0, hits: 0, cd: 14, mana: 26, shield: 0.26 },
      },
      {
        name: 'Boca del suelo',
        text: 'Se abre debajo de ellos. Mastica.',
        ...{ mult: 5, hits: 3, cd: 14, mana: 42, stun: 1, element: true, anim: 'cast' },
      },
    ],
    {
      name: 'Banquete',
      text: 'Le das permiso.',
      ...{ mult: 8.8, hits: 8, cd: 0, mana: 0, element: true, anim: 'cast' },
    },
  ),
  gift(
    {
      ...{ id: 'vector', name: 'Mano invisible', kind: 'Mueves sin tocar', icon: 'wave' },
      text: 'Lo que pesa deja de pesar, y lo que no pesaba cae como una torre.',
      color: '#ff7ad1',
      far: true,
      dodge: 'clon',
      trait: {
        kind: 'ilusion',
        name: 'Freno',
        text: 'Cada cierto tiempo, el golpe que iba a darte se queda quieto en el aire.',
      },
      mode: {
        name: 'Sin suelo',
        text: 'Nada pesa salvo lo que tú digas.',
        guise: 'aros',
      },
      home: 'Las herramientas trabajan solas mientras tú miras las nubes.',
      price: 'Cuanto más levantas, más se te revuelve el estómago.',
      fx: { cdr: 0.1, mana: 0.2 },
    },
    [
      {
        name: 'Empujón',
        text: 'Nadie le ha tocado, y aun así sale despedido.',
        ...{ mult: 2.8, hits: 1, cd: 5, mana: 20, stun: 0.6 },
      },
      {
        name: 'Lluvia de cosas',
        text: 'Piedras, cubos, una silla. Todo lo que había por ahí.',
        ...{ mult: 3.4, hits: 7, cd: 9, mana: 30 },
      },
      {
        name: 'Peso de campana',
        text: 'De pronto llevan encima una campana que no se ve.',
        ...{ mult: 3, hits: 2, cd: 11, mana: 34, stun: 1.5 },
      },
      {
        name: 'Punto cero',
        text: 'Todo cae hacia el mismo sitio, también de lado.',
        ...{ mult: 5, hits: 4, cd: 14, mana: 42 },
      },
    ],
    {
      name: 'El cielo pesa',
      text: 'Bajas la mano y baja todo lo demás.',
      ...{ mult: 8.6, hits: 3, cd: 0, mana: 0, stun: 1.6 },
    },
  ),
  gift(
    {
      ...{ id: 'alba', name: 'Primera luz', kind: 'Luz que cura y quema', icon: 'sun' },
      text: 'Guardas la luz de la mañana. Cura a quien la necesita y ciega a quien la merece.',
      color: '#ffd76b',
      element: 'luz',
      far: true,
      dodge: 'destello',
      trait: {
        kind: 'coraza',
        name: 'Promesa',
        text: 'Si pasas unos segundos sin que te toquen, la luz te vuelve a cubrir.',
      },
      mode: {
        name: 'Pleno día',
        text: 'No queda sitio para una sola sombra.',
        guise: 'sol',
      },
      home: 'Le das al campo una mañana de más. Lo agradece.',
      price: 'Al anochecer te quedas a oscuras por dentro.',
      fx: { heal: 0.2, elem: 0.15, hp: 0.06 },
    },
    [
      {
        name: 'Rayo del alba',
        text: 'Una línea de luz, recta como una promesa.',
        ...{ mult: 3, hits: 2, cd: 6, mana: 22, element: true },
      },
      {
        name: 'Manos cálidas',
        text: 'Cierra lo que estaba abierto. Recuperas el 30% de tu vida.',
        ...{ mult: 0, hits: 0, cd: 15, mana: 32, heal: 0.3 },
      },
      {
        name: 'Ceguera',
        text: 'Demasiada luz es otra forma de oscuridad. Aturde.',
        ...{ mult: 2.4, hits: 1, cd: 10, mana: 30, stun: 1.8, element: true },
      },
      {
        name: 'Columnas del día',
        text: 'El sol pone los pies en el suelo.',
        ...{ mult: 5, hits: 4, cd: 14, mana: 42, element: true },
      },
    ],
    {
      name: 'Que amanezca',
      text: 'Y amanece.',
      ...{ mult: 7.8, hits: 5, cd: 0, mana: 0, heal: 0.25, element: true },
    },
  ),
];
export const QUIRK_IDS = QUIRKS.map((q) => q.id);
/** The gift of whoever plays, as long as there is no weapon in the way. */
export const quirkOf = (s: Pick<Save, 'quirk'>): Quirk | undefined =>
  QUIRKS.find((q) => q.id === s.quirk);

/* ---------- mastery ---------- */
/** What practice improves: each technique, the last resort and the body that has to stand them. */
export interface Study {
  id: string;
  name: string;
  icon: string;
  max: number;
  /** What each step gives. */
  text: string;
  fx?: Partial<Bonus>;
}
export const BODY: Study[] = [
  { id: 'fuerza', name: 'Fuerza', icon: 'fist', max: 10, text: '+3% de ataque', fx: { atk: 0.03 } },
  { id: 'aguante', name: 'Aguante', icon: 'heart', max: 10, text: '+4% de vida', fx: { hp: 0.04 } },
  {
    id: 'control',
    name: 'Control',
    icon: 'eye',
    max: 8,
    text: '+6% de energía y 2% menos de espera',
    fx: { mana: 0.06, cdr: 0.02 },
  },
  {
    id: 'reflejos',
    name: 'Reflejos',
    icon: 'dodge',
    max: 8,
    text: '+1,5% de crítico y de velocidad',
    fx: { crit: 0.015, haste: 0.015 },
  },
];
/** Steps of a technique, and what each adds to its damage, its shield or its cure. */
export const STEPS = 5;
export const STEP = 0.12;
export type Mastery = Record<string, number>;
export const studies = (q: Quirk): Study[] => [
  ...q.skills.map((s, i) => ({
    ...{ id: 't' + i, name: s.name, icon: q.icon, max: STEPS },
    text: s.mult ? '+12% de daño' : '+12% de efecto',
  })),
  { id: 'ult', name: q.ultimate.name, icon: 'crown', max: STEPS, text: '+12% de daño' },
  { id: 'sellos', name: 'Sellos', icon: 'scroll', max: STEPS, text: '+10% a tus artes' },
  ...BODY,
];
export const learnt = (m: Mastery | undefined, id: string) => Math.max(0, m?.[id] ?? 0);
/** One point for each level. */
export const pointsFor = (level: number, m?: Mastery) =>
  Math.max(0, level - Object.values(m ?? {}).reduce((a, n) => a + n, 0));
export function canStudy(q: Quirk, level: number, m: Mastery | undefined, id: string): boolean {
  const s = studies(q).find((x) => x.id === id);
  if (!s || !pointsFor(level, m) || learnt(m, id) >= s.max) return false;
  return id[0] !== 't' || level >= (q.skills[+id[1]]?.level ?? 1);
}
/** What the gift and its practice add to the body. */
export function quirkFx(s: Pick<Save, 'quirk' | 'mastery'>): Partial<Bonus>[] {
  const q = quirkOf(s);
  if (!q) return [];
  return [
    q.fx,
    ...BODY.map((b) =>
      Object.fromEntries(Object.entries(b.fx!).map(([k, v]) => [k, v * learnt(s.mastery, b.id)])),
    ),
  ];
}
const better = (s: Skill, n: number): Skill => ({
  ...s,
  mult: s.mult * (1 + STEP * n),
  // From the third step on, one more comes.
  ...(s.clones && { clones: s.clones + Math.floor(n / 3) }),
  ...(s.heal && { heal: s.heal * (1 + STEP * n) }),
  ...(s.shield && { shield: s.shield * (1 + STEP * n) }),
});
/** The two techniques at hand and the last resort, as good as they have become. */
export function movesOf(s: Pick<Save, 'quirk' | 'mastery' | 'moves'>): {
  skills: [Skill, Skill];
  ultimate: Skill;
} {
  const q = quirkOf(s)!;
  const [a, b] = handOf(s);
  const get = (i: number) => better(q.skills[i], learnt(s.mastery, 't' + i));
  return { skills: [get(a), get(b)], ultimate: better(q.ultimate, learnt(s.mastery, 'ult')) };
}
/** Which two are at hand: always two different ones. */
export function handOf(s: Pick<Save, 'moves'>): [number, number] {
  const ok = (n: number | undefined) => n !== undefined && n >= 0 && n < 4;
  const a = ok(s.moves?.[0]) ? s.moves![0] : 0;
  const b = ok(s.moves?.[1]) && s.moves![1] !== a ? s.moves![1] : a === 1 ? 0 : 1;
  return [a, b];
}
