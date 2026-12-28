# RealRPG

RPG de acción para móvil que se juega caminando por tu propia ciudad. Hecho con Angular, three.js y MapLibre.

- **Tu personaje**: seis roles, chico o chica, cara (mandíbula, ojos, nariz, boca) y pelo configurables, y siete ranuras de equipo que se ven puestas en el modelo 3D.
- **Mapa real**: calles y comercios de OpenStreetMap. El supermercado es el herrero, la farmacia es el alquimista y los bares son tabernas. Si tu pueblo no los tiene en el mapa, aparece un comerciante ambulante.
- **En la calle**: monstruos, emboscadas al andar, cazadores rivales, cofres y grietas de incursión de rango E a S.
- **Mundo virtual**: un mundo abierto en 3D para jugar desde casa, con seis ciudades y seis regiones. Tiene historia por capítulos, encargos diarios, monturas, ruinas con acertijos, cuevas, día y noche, clima, pesca, tala, minería (también de diamantes) y plantas para fabricar pociones y equipo, y una casa propia. El cazador anda, corre, salta, rueda y planea; allí se lucha en tiempo real, tocando a un enemigo para fijarlo o con la vista libre, y se puede jugar con el móvil en vertical o en horizontal (también los menús); la calidad gráfica se adapta al teléfono o se elige en Opciones.
- **Especialidades**: a nivel 10 cada rol elige entre dos (`src/app/core/specs.ts`), como nigromante o domador, que luchan con lo que han vencido.
- **Campamentos**: tres por región, con guardias y un jefe; al vencerlos se abre su cofre. Se rehacen cada tres horas.
- **Espíritus**: al vencer a un monstruo se captura su espíritu para transformarse en él un rato, con sus habilidades. Cada punto del árbol alarga la transformación (`src/app/core/forms.ts`).
- **Jefes**: cambian dos veces durante el combate y aprenden golpes nuevos. Doce únicos en el mundo, seis de ellos colosos.
- **Teclado y mando**: en ordenador el juego ocupa toda la pantalla y se juega con teclado y ratón. Los mandos (PS5, PS4, Xbox) sirven en el ordenador y en el móvil, también para los menús (`src/app/ui/controls.ts`). La lista de botones está en Opciones.
- **Desde casa**: mazmorras en 3D de rango E a S, con mapa distinto cada vez, llave, puerta sellada, cofres y jefe. Se lucha allí mismo en tiempo real, igual que en el mundo abierto. Se pueden dejar a medias.
- **Árbol de habilidades**: tres ramas por rol (`src/app/core/skills.ts`), un punto por nivel y una habilidad activa nueva en cada rama.
- **Elementos**: fuego, hielo, rayo, veneno, luz y sombra (`src/app/core/elements.ts`). Cada monstruo tiene una debilidad y una resistencia; el herrero cambia el elemento de un arma.
- **Solo**: las incursiones se juegan con tres aliados controlados por el juego. Todavía no hay multijugador en línea.

## Desarrollo

```bash
npm install
npm start
npm test
npm run build
```

El GPS del navegador solo funciona con HTTPS o en `localhost`. Para probar sin salir de casa, elige "Probar en casa con joystick" en el mapa.

## Estructura

| Carpeta           | Contenido                                                             |
| ----------------- | --------------------------------------------------------------------- |
| `src/app/core`    | Reglas, combate, mundo, GPS y partida guardada. Sin gráficos.         |
| `src/app/art`     | Modelos 3D generados por código: cuerpo, equipo, monstruos y efectos. |
| `src/app/screens` | Pantallas: creación, inicio, mapa, combate, equipo y tiendas.         |

El mundo es determinista: `core/world.ts` calcula qué hay en cada calle a partir de la posición y la hora, así que dos jugadores en el mismo sitio ven lo mismo sin servidor.

La partida se guarda en `localStorage`. En Ajustes se puede exportar e importar.

## Publicar en Netlify

`netlify.toml` ya trae el comando, la carpeta y las rutas. En Netlify: _Add new site_, _Import an existing project_, GitHub, y elige este repositorio. Cada push publica una versión nueva.
