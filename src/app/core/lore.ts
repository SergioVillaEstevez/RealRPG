import { ARMS, NOUN, RANKS, WEAPON_NOUN } from './data';
import { ClassId, Item, MonsterId, Rank, Slot } from './models';

export interface Tale {
  epithet: string;
  kanji: string;
  text: string;
  /** Where hunters say they have met it. Flavour, not a rule of the map. */
  haunt: string;
  /** Written in the margin once enough of them have fallen. */
  secret: string;
}

/** [common creature, leader of its kind] */
export const TALES: Record<MonsterId, [Tale, Tale]> = {
  lobo: [
    {
      epithet: 'El que llega antes que el frío',
      kanji: '狼',
      text: 'Nació de la primera grieta que se abrió una noche de invierno. No aúlla: cuando la niebla se espesa sin motivo, ya te está rodeando.',
      haunt: 'Parques vacíos y calles con farolas rotas.',
      secret:
        'Nunca cruza un umbral con lumbre encendida. Los viejos dejaban una vela en la ventana, y no era por los difuntos.',
    },
    {
      epithet: 'Señor de la manada blanca',
      kanji: '牙',
      text: 'Cada diente azul es el recuerdo de un cazador que corrió. Dirige a los suyos sin un solo sonido y siempre ataca el último, cuando ya no te quedan fuerzas.',
      haunt: 'El corazón de las grietas heladas.',
      secret:
        'Tiene una cicatriz en el lomo con forma de mano. Alguien, una vez, consiguió acariciarlo.',
    },
  ],
  goblin: [
    {
      epithet: 'Ladrón de cosas pequeñas',
      kanji: '鬼',
      text: 'Roba llaves, monedas y zapatos sueltos. No entiende para qué sirven, pero sabe que los echarás de menos, y eso le basta.',
      haunt: 'Cerca de los mercados, al cierre.',
      secret:
        'Cuentan hasta siete. Si en su madriguera hay ocho cosas robadas, tiran una a la calle. Por eso a veces aparece lo que perdiste.',
    },
    {
      epithet: 'Rey de los bolsillos ajenos',
      kanji: '盗',
      text: 'Se coronó a sí mismo con una tapa de olla y nadie se atrevió a reír. Bajo esa capa robada hay un estratega que ha vaciado tres armerías del gremio.',
      haunt: 'Grietas que huelen a metal y a fruta pasada.',
      secret:
        'Sabe leer. En su trono apareció una copia de este códice, con su página corregida a mano.',
    },
  ],
  arana: [
    {
      epithet: 'La que teje con luz',
      kanji: '蛛',
      text: 'Su cuerpo es cristal vivo y su hilo corta como el vidrio. Teje entre las antenas de los tejados y espera a que el viento le traiga compañía.',
      haunt: 'Azoteas, puentes y pasos elevados.',
      secret:
        'Los cristales de su lomo guardan el último sonido que oyeron. Si acercas la oreja, algunos todavía ríen.',
    },
    {
      epithet: 'Madre de los mil hilos',
      kanji: '織',
      text: 'Dicen que las grietas no se abren solas: ella las cose desde el otro lado. Cada hilo rosa de su tela llega a una ciudad distinta.',
      haunt: 'Allí donde dos grietas se tocan.',
      secret: 'En el centro de su tela hay un hilo que no brilla. Lleva directo a tu calle.',
    },
  ],
  golem: [
    {
      epithet: 'La montaña que echó a andar',
      kanji: '岩',
      text: 'Alguien grabó una orden en su pecho hace mil años y luego olvidó cómo borrarla. No te odia. Solo estás en medio.',
      haunt: 'Plazas de piedra, murallas y canteras.',
      secret: 'La orden de su pecho por fin se ha traducido. Dice: «espérame aquí».',
    },
    {
      epithet: 'El horno que no se apaga',
      kanji: '核',
      text: 'En su interior late un trozo de estrella. La roca se le funde y se le vuelve a formar con cada paso, y el suelo que pisa no vuelve a enfriarse.',
      haunt: 'Grietas profundas, donde el aire tiembla.',
      secret:
        'Los herreros encienden la primera fragua de cada gremio con una brasa suya. Ninguno te dirá cómo la consiguió.',
    },
  ],
  orco: [
    {
      epithet: 'Hambre con hacha',
      kanji: '戦',
      text: 'Para su tribu, perder un combate es una vergüenza, pero no haberlo peleado es peor. Te mirará a los ojos antes del primer golpe: es su forma de saludar.',
      haunt: 'Descampados, obras y estadios vacíos.',
      secret:
        'Lleva en el cinturón un nudo por cada rival digno. Al caer, el último lo ata para ti.',
    },
    {
      epithet: 'Voz de los abuelos de hierro',
      kanji: '呪',
      text: 'Habla con los guerreros muertos de su clan y ellos le contestan. Cuando levanta el hacha, no la levanta solo.',
      haunt: 'Grietas con tambores al fondo.',
      secret: 'Los tambores no los toca nadie. Son los corazones de los que ya no están.',
    },
  ],
  espectro: [
    {
      epithet: 'Lo que queda de una promesa',
      kanji: '霊',
      text: 'Fue alguien que juró volver a casa. Olvidó el nombre, la cara y la casa, pero no el juramento, así que sigue andando.',
      haunt: 'Estaciones, a la hora del último tren.',
      secret:
        'Si dices en voz alta el nombre de tu calle, se detiene un instante. Quizá fuera la suya.',
    },
    {
      epithet: 'El que cobra las deudas',
      kanji: '死',
      text: 'Bajo la capucha no hay nadie, y eso es lo que más asusta: cada cazador ve en ese hueco una cara distinta. Su guadaña no corta la carne, corta el tiempo que te quedaba.',
      haunt: 'Grietas que se abren junto a relojes parados.',
      secret:
        'Siempre deja una vela sin apagar. Está esperando a que alguien le diga que ya puede descansar.',
    },
  ],
  caballero: [
    {
      epithet: 'Armadura sin dueño',
      kanji: '騎',
      text: 'Dentro no hay cuerpo, solo disciplina. Mantiene la guardia de un reino que se tragó la primera gran grieta y no sabe que perdió la guerra.',
      haunt: 'Castillos, iglesias y puertas antiguas.',
      secret:
        'Antes de atacar inclina el yelmo un dedo. Si le devuelves el saludo, su primer golpe apunta al suelo.',
    },
    {
      epithet: 'Espada del trono vacío',
      kanji: '将',
      text: 'Fue el mejor caballero de su mundo y aceptó el vacío para salvarlo. No lo salvó. Ahora manda sobre un ejército de armaduras que tampoco recuerdan por qué luchan.',
      haunt: 'La sala más honda de la mazmorra.',
      secret:
        'Su espada tiene un nombre grabado en la hoja, por el lado que solo ve quien la empuña. Es un nombre de niña.',
    },
  ],
  dragon: [
    {
      epithet: 'Tormenta que aún no sabe que lo es',
      kanji: '竜',
      text: 'Tiene doscientos años y es un cachorro. Quema por curiosidad, muerde por juego y guarda sus tesoros con una seriedad que daría ternura si no estuviera ardiendo todo.',
      haunt: 'Montes, torres y tejados altos.',
      secret:
        'Su tesoro favorito casi nunca es de oro. A una cría le encontraron debajo una pelota de playa.',
    },
    {
      epithet: 'El último amanecer',
      kanji: '龍',
      text: 'Las grietas no son puertas, son heridas, y las hizo él. Duerme al fondo de la más antigua con un ojo abierto, contando a los cazadores que se hacen fuertes.',
      haunt: 'Donde terminan todos los mapas.',
      secret: 'No quiere conquistar tu mundo. Huye de algo que está más abajo.',
    },
  ],
  jabali: [
    {
      epithet: 'La carretera cambia por él',
      kanji: '猪',
      text: 'Se rebozó en una veta de hierro cuando era un rayón y el metal creció con él. Embiste en línea recta porque nunca ha necesitado otra.',
      haunt: 'Lindes de bosque y caminos con las señales torcidas.',
      secret:
        'Le dan miedo las mariposas. Si una se le posa en el hocico, no se mueve hasta que se va.',
    },
    {
      epithet: 'El que borra los senderos',
      kanji: '牙',
      text: 'Los mapas de la pradera se rehacen cada primavera por su culpa. Lleva clavadas en el lomo las lanzas de cuatro generaciones y ninguna le estorba.',
      haunt: 'Claros con los árboles tumbados hacia el mismo lado.',
      secret: 'Una de las lanzas tiene un lazo azul. Siempre duerme sobre el otro costado.',
    },
  ],
  escorpion: [
    {
      epithet: 'La espera con pinzas',
      kanji: '蠍',
      text: 'Puede pasar un año inmóvil bajo la arena sin comer. No tiene paciencia: tiene un plan. El aguijón llega antes que el ruido.',
      haunt: 'Bajo las piedras planas del cañón.',
      secret:
        'Brilla en la oscuridad. Los contrabandistas lo usan de farol y rezan para que no despierte.',
    },
    {
      epithet: 'Reloj de arena y veneno',
      kanji: '毒',
      text: 'Cada gota de su aguijón tarda exactamente un minuto en hacer efecto. Se queda contigo ese minuto, por educación.',
      haunt: 'Donde la arena está demasiado lisa.',
      secret:
        'Su veneno, muy rebajado, cura el insomnio. Nadie se ha atrevido a decir quién lo probó.',
    },
  ],
  minotauro: [
    {
      epithet: 'El que perdió su laberinto',
      kanji: '牛',
      text: 'Nació para guardar una puerta. Un día la puerta desapareció y él salió a buscarla, hacha en mano. A todo el que encuentra le pregunta con el filo.',
      haunt: 'Cañones, túneles y calles sin salida.',
      secret: 'Nunca toma dos veces el mismo camino. Si lo sigues, acabas dibujando un laberinto.',
    },
    {
      epithet: 'Dueño de todos los pasillos',
      kanji: '迷',
      text: 'Construye las mazmorras por dentro mientras otros duermen. Se sabe de memoria cada esquina donde un cazador se ha rendido.',
      haunt: 'La sala que no sale en el plano.',
      secret: 'Deja siempre una salida abierta. Está orgulloso de que nadie la haya visto.',
    },
  ],
  serpiente: [
    {
      epithet: 'Río que muerde',
      kanji: '蛇',
      text: 'Por sus venas corre agua de deshielo. Cuando se enrosca, el aire se llena de escarcha, y cuando ataca se oye crujir un lago entero.',
      haunt: 'Lagos helados y fuentes que no gotean.',
      secret: 'Muda la piel una vez al año. Dentro de ella nunca hace frío.',
    },
    {
      epithet: 'La que duerme bajo el lago',
      kanji: '氷',
      text: 'El invierno no llega al valle: lo suelta ella al despertar. Su corona es el primer hielo que hubo en el mundo.',
      haunt: 'El fondo de lo que parece un lago tranquilo.',
      secret: 'Tararea. Las nanas de Villa Escarcha son trozos de su canción.',
    },
  ],
  ent: [
    {
      epithet: 'Bosque con hambre',
      kanji: '樹',
      text: 'Fue el árbol más viejo de una plaza hasta que una grieta se abrió entre sus raíces. Aún da sombra, pero ya no se queda quieto.',
      haunt: 'Marismas, parques viejos y cementerios.',
      secret:
        'En el tronco conserva un corazón grabado con dos iniciales. Lo protege con las ramas cuando pelea.',
    },
    {
      epithet: 'Donde empezó la marisma',
      kanji: '森',
      text: 'Todos los árboles de la marisma son dedos suyos. Cuando se levanta, el agua baja un palmo en toda la región.',
      haunt: 'El único sitio seco del pantano.',
      secret: 'Cada otoño deja caer una sola hoja verde. Quien la encuentra sueña con su casa.',
    },
  ],
  fenix: [
    {
      epithet: 'Ceniza que se acuerda',
      kanji: '凰',
      text: 'No renace del fuego: renace del recuerdo de haber ardido. Cada vez vuelve un poco más pequeño y un poco más furioso.',
      haunt: 'Chimeneas frías y cráteres.',
      secret: 'Si le hablas mientras se apaga, el siguiente te reconoce.',
    },
    {
      epithet: 'El día que no se puso el sol',
      kanji: '陽',
      text: 'Una tarde el sol tocó el horizonte y siguió bajando. Esto es lo que cayó. Desde entonces los días duran un segundo menos.',
      haunt: 'El centro del cráter más ancho.',
      secret: 'Está intentando volver a subir. Tú eres solo lo que tiene delante.',
    },
  ],
  demonio: [
    {
      epithet: 'Firma al pie del abismo',
      kanji: '魔',
      text: 'Cobra por contrato y siempre lee la letra pequeña en voz alta. No miente jamás. Por eso da tanto miedo oírle prometer.',
      haunt: 'Cruces de caminos y despachos con la luz encendida.',
      secret: 'Los cuernos le crecen con cada promesa rota de los demás.',
    },
    {
      epithet: 'Lo que espera debajo de todo',
      kanji: '王',
      text: 'Cuando el dragón huyó del fondo, este fue el motivo. No quiere tu alma, ni tu mundo. Quiere saber qué se siente al perder.',
      haunt: 'El último escalón.',
      secret: 'Guarda tu nombre escrito desde antes de que nacieras. Lo escribió con cuidado.',
    },
  ],
  murcielago: [
    {
      epithet: 'El que ve con la voz',
      kanji: '蝠',
      text: 'Grita y escucha cómo vuelve el grito. Así sabe dónde está la pared, dónde el techo y dónde tu cuello.',
      haunt: 'El techo de cualquier cueva. Mira arriba.',
      secret: 'Si cantas flojito, se queda quieto a escuchar. No le digas a nadie que lo sabes.',
    },
    {
      epithet: 'La que responde en la oscuridad',
      kanji: '響',
      text: 'Ningún eco es tuyo del todo: uno de cada tres es ella, que contesta. Cuando los tres suenan iguales, ya está detrás.',
      haunt: 'La última sala, la que no tiene salida.',
      secret: 'Conoce a cada una de sus crías por la voz. Son once mil.',
    },
  ],
  hongo: [
    {
      epithet: 'Lo que creció mientras dormías',
      kanji: '茸',
      text: 'De lejos parece una seta grande. De cerca también, hasta que saca los puños de la tierra y se sacude las hojas.',
      haunt: 'Bosques cerrados, siempre a la sombra.',
      secret: 'Camina solo de noche y despacio, para no pisar a las pequeñas.',
    },
    {
      epithet: 'El que piensa bajo tierra',
      kanji: '菌',
      text: 'Todas las setas del bosque son dedos de la misma mano. Él es la mano. Quien pisa una, se la ha estrechado sin querer.',
      haunt: 'En el centro de los corros de brujas.',
      secret: 'Lleva mil años intentando contar un chiste. Nadie se ha quedado al final.',
    },
  ],
  oso: [
    {
      epithet: 'La colina que respira',
      kanji: '熊',
      text: 'Duerme tanto que le crece un prado encima. Lo peor que puede hacer un viajero es sentarse a descansar en él.',
      haunt: 'El Bosque Hondo, donde no llega el sol.',
      secret: 'Los pájaros anidan en su lomo. Por ellos se despierta con tanto cuidado.',
    },
    {
      epithet: 'Más viejo que el camino',
      kanji: '森',
      text: 'El primer sendero de la pradera lo hizo él, yendo a beber. Todos los demás han ido detrás desde entonces.',
      haunt: 'Junto al árbol más grueso que encuentres.',
      secret: 'La cicatriz se la hizo un leñador. A su lado, desde entonces, nadie ha talado.',
    },
  ],
  lagarto: [
    {
      epithet: 'Sangre fría, lanza recta',
      kanji: '蜥',
      text: 'No odia a nadie: guarda un río y cobra por cruzarlo. El precio lo decide según el brillo de tus botas.',
      haunt: 'Selvas, orillas y el fondo de los valles.',
      secret: 'Al amanecer se ponen en fila al sol y nadie habla. Es sagrado. Es la siesta.',
    },
    {
      epithet: 'Corona de plumas y escamas',
      kanji: '翠',
      text: 'Ganó el tridente en un duelo de tres días en el que ninguno de los dos llegó a moverse. El otro parpadeó.',
      haunt: 'La piedra más alta de la Selva de Jade.',
      secret: 'Ha perdido la cola cuatro veces. Las tiene todas guardadas.',
    },
  ],
  yeti: [
    {
      epithet: 'Huellas que nadie sigue',
      kanji: '雪',
      text: 'Los guías borran sus pisadas con una rama para que no se sepa que existe. Él hace lo mismo con las de los guías.',
      haunt: 'El Pinar de la Luna y las cumbres.',
      secret: 'Colecciona guantes perdidos. No le vale ninguno.',
    },
    {
      epithet: 'Donde acaba el mapa',
      kanji: '嵐',
      text: 'Cuando la ventisca sopla hacia arriba, es que está tomando aire. Conviene estar lejos cuando lo suelte.',
      haunt: 'En medio de la nieve, sin esconderse.',
      secret: 'Los cuernos son de hielo y cada verano se le caen. Llora un poco.',
    },
  ],
  momia: [
    {
      epithet: 'Guardia sin relevo',
      kanji: '包',
      text: 'Le prometieron que el turno acabaría al amanecer. La arena cubrió la ventana y para él todavía es de noche.',
      haunt: 'Bajo las dunas, detrás de puertas selladas.',
      secret: 'Si le das las buenas noches y te vas, no te persigue.',
    },
    {
      epithet: 'El rey borrado de las piedras',
      kanji: '墓',
      text: 'Picaron su nombre en todas las paredes para que nadie lo recordara. Desde entonces lo pregunta a cada persona que ve.',
      haunt: 'Una cámara de oro que cambia de sitio.',
      secret: 'Su nombre está escrito dentro de las vendas, donde él no puede leerlo.',
    },
  ],
  gusano: [
    {
      epithet: 'Lo que mueve las dunas',
      kanji: '沙',
      text: 'La arena no la empuja el viento. Cuando una duna avanza contra el aire, camina en zigzag y no mires atrás.',
      haunt: 'El Mar de Dunas, a dos brazos de profundidad.',
      secret: 'Es ciego y le gusta la música. Los tambores lo llaman; una flauta lo duerme.',
    },
    {
      epithet: 'El hambre del desierto',
      kanji: '呑',
      text: 'Se tragó una caravana entera con sus campanillas. Cuando pasa por debajo, todavía se oyen.',
      haunt: 'Donde la arena no tiene ni una huella.',
      secret: 'El oasis está ahí porque un día se detuvo a descansar.',
    },
  ],
};
/** Wins needed to read the note in the margin: common creature, leader. */
export const SECRET_AT = [10, 3] as const;
export const killKey = (id: MonsterId, boss: boolean) => (boss ? id + '*' : id);

/** One story for each material: [rank][material], in the order of data.ts. */
export const SAGAS: string[][] = [
  [
    'Pasó por muchas manos antes que por las tuyas. Quien mira de cerca encuentra iniciales, muescas y una mancha que no sale.',
    'Hierro honrado, sin magia ni mentiras. Con piezas así se cerró la primera grieta, y casi nadie lo recuerda.',
    'Se entrega el primer día en el gremio, con un apretón de manos y un consejo: vuelve antes de que anochezca.',
  ],
  [
    'Acero plegado doce veces por herreros que no hablan mientras trabajan. Dicen que una palabra a destiempo lo quiebra.',
    'Lo templaron con savia de un bosque que creció dentro de una grieta. En primavera aún huele a lluvia.',
    'Diseño de la Vanguardia, los que entran primero. Llevan una línea clara en el borde para que los de atrás sepan adónde ir.',
  ],
  [
    'Se forjó de noche, con la fragua apagada, dentro de una cueva helada. Nunca se calienta del todo, ni en agosto.',
    'Los centinelas vigilaron la misma puerta cuarenta años seguidos. Cuando por fin se abrió, solo quedaba en pie su equipo.',
    'Cobalto sacado de los ojos de un gólem dormido. A oscuras deja una estela azul, como una idea que se escapa.',
  ],
  [
    'Existe un minuto en que no es de día ni de noche. En ese minuto, cada tarde durante un año, se dio un único martillazo.',
    'El metal no es de este lado. Vibra un poco al acercarse a una grieta, como quien reconoce el portal de su casa.',
    'Vidrio de volcán y silencio. Quien lo lleva cuenta que sus propios pasos dejan de sonar.',
  ],
  [
    'El rey dorado repartió su tesoro entre quienes se atrevieron a llevarle la contraria. Solo existen unas pocas piezas.',
    'Se ha roto tres veces en combate y tres veces ha amanecido entera, templada y con olor a ceniza.',
    'Bebe la luz de alrededor. A mediodía, su sombra es más oscura que las demás y tarda un poco en seguirte.',
  ],
  [
    'Perteneció a un monarca que se arrodilló una sola vez, para protegerte a ti, y aún no habías nacido. Las sombras lo reconocen.',
    'Lo soñó un herrero la noche en que el cielo se abrió. Lo hizo al despertar, sin planos, y no volvió a forjar nada más.',
    'Subió sola desde el fondo. No tiene marca de herrero, no tiene edad, y a veces está más cerca de donde la dejaste.',
  ],
];

type PieceId = ClassId | Exclude<Slot, 'arma'>;
/** What each silhouette is like, in the order of the nouns in data.ts. */
const PIECES: Record<PieceId, [string, string, string]> = {
  guerrero: [
    'Pesa como una promesa y se blande igual, con las dos manos y sin dudar.',
    'Más ancho que un escudo. No busca el hueco en la guardia: lo fabrica.',
    'Larga y limpia. Un solo filo, un solo pensamiento.',
  ],
  asesino: [
    'Gemelas exactas. La primera distrae y la segunda termina.',
    'Curvadas como dientes, entran fácil y salen con historia.',
    'Hoja adelantada, corte brutal. Las prefieren quienes pelean pegados a la pared.',
  ],
  mago: [
    'La madera recuerda cada hechizo. Los más viejos conjuran un instante antes que su dueño.',
    'Ligera y nerviosa. Traza el círculo en el aire sin que haga falta tiza.',
    'Sirve de apoyo en el camino y de tormenta al llegar.',
  ],
  tanque: [
    'La espada pregunta y la égida responde.',
    'No se diseñó para ganar combates, sino para que nadie los pierda detrás de ti.',
    'La pareja más antigua del gremio. Uno abre la puerta y el otro la cierra.',
  ],
  arquero: [
    'Sencillo, silencioso y sincero. Falla quien tira, nunca la cuerda.',
    'Más alto que quien lo usa. A su distancia, el miedo cambia de bando.',
    'Sus palas dobladas guardan el doble de rabia en la mitad de tamaño.',
  ],
  sanador: [
    'Corto y firme. Su luz cierra heridas y abre caminos.',
    'Guarda un rayo de cada amanecer. Nunca está oscuro del todo.',
    'Lo tallaron pastores que sabían contar a los suyos y volver a por el que falta.',
  ],
  casco: [
    'Abierto por delante: el enemigo tiene que verte la cara cuando pierde.',
    'La visera baja y ya solo se ven dos ojos encendidos.',
    'Cerrada del todo. Nadie sabe quién hay dentro, y prefieren no preguntar.',
  ],
  pecho: [
    'Va pegado al corazón y se nota que lo cuida.',
    'Placas que se solapan como tejas: la lluvia de golpes resbala.',
    'La pieza que todos miran primero, amigos y enemigos.',
  ],
  guantes: [
    'Dedo a dedo, para que apretar el puño sea ya una advertencia.',
    'Dejan la mano libre y el brazo a salvo.',
    'Cuando se te cae el arma, el combate no ha terminado.',
  ],
  botas: [
    'Han andado más que quien las lleva y todavía piden calle.',
    'Suben hasta la rodilla: puedes arrodillarte, pero solo para saltar.',
    'Finas y puntiagudas, de quien pelea como si bailara.',
  ],
  capa: [
    'Abriga, disimula y hace que cualquier esquina parezca una entrada triunfal.',
    'Cae pesada y despacio, como el telón al final de un combate.',
    'Quien la lleva no se esconde. Es la bandera de un ejército de una sola persona.',
  ],
  reliquia: [
    'Gira aunque nadie lo toque. Mejor no preguntarle hacia dónde.',
    'Te mira a ti y, cuando no, mira lo que se acerca.',
    'Late. Al cabo de unos días, late a tu ritmo.',
  ],
};

export const GIVES: Record<Slot, string> = {
  arma: 'Ataque',
  casco: 'Vida y defensa',
  pecho: 'Mucha vida y defensa',
  guantes: 'Defensa, ataque y crítico',
  botas: 'Vida, defensa y crítico',
  capa: 'Vida, defensa y crítico',
  reliquia: 'Ataque y mucho crítico',
};

const pieceId = (slot: Slot, cls: ClassId): PieceId => (slot === 'arma' ? cls : slot);
export const itemKey = (i: Pick<Item, 'slot' | 'rank' | 'variant' | 'cls'>, own: ClassId) =>
  `${pieceId(i.slot, i.cls ?? own)}-${i.rank}-${i.variant}`;
export const nounOf = (slot: Slot, cls: ClassId, form: number) =>
  (slot === 'arma' ? WEAPON_NOUN[cls] : NOUN[slot])[form];
export const formText = (slot: Slot, cls: ClassId, form: number) =>
  PIECES[pieceId(slot, cls)][form];

/* ---------- the book ---------- */
export type Page =
  | { kind: 'portada' | 'indice' }
  | { kind: 'monstruo'; id: MonsterId; boss: boolean }
  | { kind: 'equipo'; slot: Slot; cls?: ClassId; rank: Rank };

export const WEAPON_PAGES: { cls: ClassId; title: string }[] = [
  { cls: 'guerrero', title: 'Mandobles' },
  { cls: 'asesino', title: 'Dagas gemelas' },
  { cls: 'mago', title: 'Báculos' },
  { cls: 'tanque', title: 'Espada y escudo' },
  { cls: 'arquero', title: 'Arcos' },
  { cls: 'sanador', title: 'Cetros' },
];
export const ARMOR_PAGES: { slot: Exclude<Slot, 'arma'>; title: string }[] = [
  { slot: 'pecho', title: 'Armaduras' },
  { slot: 'casco', title: 'Cascos' },
  { slot: 'guantes', title: 'Guantes' },
  { slot: 'botas', title: 'Botas' },
  { slot: 'capa', title: 'Capas' },
  { slot: 'reliquia', title: 'Reliquias' },
];
const ranks = RANKS.map((_, i) => i as Rank);
export const PAGES: Page[] = [
  { kind: 'portada' },
  { kind: 'indice' },
  ...(Object.keys(TALES) as MonsterId[]).flatMap((id) =>
    [false, true].map((boss): Page => ({ kind: 'monstruo', id, boss })),
  ),
  ...(ARMS ? WEAPON_PAGES : []).flatMap(({ cls }) =>
    ranks.map((rank): Page => ({ kind: 'equipo', slot: 'arma', cls, rank })),
  ),
  ...ARMOR_PAGES.flatMap(({ slot }) => ranks.map((rank): Page => ({ kind: 'equipo', slot, rank }))),
];
/** Pieces in the whole game: 6 kinds, or 12 with the weapons, 6 ranks, 3 shapes and 3 materials. */
export const TOTAL_ITEMS = (ARMS ? 12 : 6) * 6 * 9;
export const TOTAL_MONSTERS = Object.keys(TALES).length * 2;
