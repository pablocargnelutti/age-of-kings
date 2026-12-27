# Estructura de la aplicación

Este documento dice dónde va cada parte del código de Age of Kings, para que siempre se haga igual. Se lee antes de programar y se actualiza en el mismo pull request que cambie la estructura.

Cada regla lleva un estado:

- **Decidido:** lo pidió o lo eligió Pablo.
- **En uso:** lo eligió Claude y el código ya lo cumple.
- **Sugerencia:** lo propone Claude para lo que todavía no existe.

Cómo arrancar el juego y cómo se pinta un mapa está en el [README](../README.md).

## 1. Las dos partes

```mermaid
flowchart LR
  subgraph web [web: navegador]
    ui[ui: menús con React] --> map[map: mapa con three.js]
    ui --> api[api: pedidos al server]
    map --> api
  end
  subgraph server [server: Node]
    connections --> game
    connections --> users
    game --> database
    users --> database
  end
  api -- HTTP --> connections
```

Las flechas dicen quién usa a quién.

| Regla | Estado |
|---|---|
| Hay dos proyectos: `server/`, en Node, y `web/`, con TypeScript, Vite y React. three.js dibuja el mapa. | Decidido |
| Todo el código va en inglés: carpetas, archivos, nombres, comentarios, mensajes de error y tests. | Decidido |
| En el repositorio solo entra código oficial, no pruebas de concepto. | Decidido |
| El server también usa TypeScript. Node lo ejecuta directamente, sin compilar. | En uso |
| Los datos se guardan en PostgreSQL, con Prisma. | Decidido |
| Se entra con email y contraseña, y hay que entrar para ver el mapa. | Decidido |
| El server manda. El web muestra y pide, pero nunca decide una regla del juego. | Sugerencia |

Por ejemplo, el web puede dejar tocar solo las casillas transitables, porque así es más cómodo. Pero cuando tocar una casilla sirva para mover gente, el server tiene que comprobar de nuevo que se pueda pasar. El navegador de un jugador se puede modificar; el server, no.

## 2. El server

Pablo pidió que se entienda al leerlo y que la lógica del juego, los usuarios y las conexiones estén bien separados. Los nombres y el reparto de las carpetas los eligió Claude.

```
server/
  src/
    main.ts          Arranca todo y une las partes
    config/          Ajustes: puerto, dirección, mapa que se juega
    connections/     Cómo hablan los clientes con el server
      http/
    game/            Reglas y estado del juego
      map/
      players/       Quién es cada uno dentro del mundo
      cities/        Dónde aparecen las ciudades, sus edificios, su gente y lo que producen
      research/      Qué estudió cada jugador y qué gana con eso
      files/         Lee los JSON que preparan el juego
    users/           Cuentas, contraseñas y sesiones
    database/        Abre la base de datos
    commands/        Tareas de quien administra el server
  prisma/            Las tablas y sus cambios
  maps/              Un mapa por carpeta: map1, map2...
  rules/             Los números del juego, en JSON
  test/
```

| Carpeta | Qué hace | Qué no hace | Puede importar |
|---|---|---|---|
| `main.ts` | Lee los ajustes, carga el mapa y las reglas, abre la base de datos y abre el server | Reglas ni respuestas a clientes | Todas |
| `config/` | Lee y comprueba las variables de entorno | Reglas del juego | Ninguna |
| `connections/` | Recibe el pedido, comprueba su forma, llama a quien sabe y responde | Decidir reglas | `game/`, `users/`, `database/` |
| `game/` | Decide qué pasa en el juego | Saber de HTTP, de contraseñas o de quién está conectado | `database/` |
| `users/` | Sabe quién es cada persona y si inició sesión | Saber de jugadores, ciudades o ataques | `database/` |
| `database/` | Abre la base de datos | Saber qué significan los datos | Ninguna |
| `commands/` | Tareas que se ejecutan a mano, como cambiar una contraseña olvidada | Decidir reglas | Todas |

Todo esto está **en uso**.

### Dónde pongo algo nuevo

Pregunta: ¿seguiría existiendo si el juego se jugara sin internet y con una sola persona?

- **Sí:** va en `game/`. Por ejemplo, cuánto tarda en construirse una casa.
- **No, porque trata de quién eres:** va en `users/`. Por ejemplo, cambiar la contraseña.
- **No, porque trata de cómo llega el mensaje:** va en `connections/`. Por ejemplo, responder 404.

### Un pedido de principio a fin

Así funciona hoy cuando el web pide un trozo del mapa:

1. El web llama a `GET /api/map/chunks/2/3`.
2. `connections/http/mapRoutes.ts` comprueba que 2 y 3 sean números enteros. Si no lo son, responde 400.
3. Le pide el trozo a `game/map/GameMap.ts`, que no sabe que hay un cliente.
4. `GameMap` devuelve el trozo, o `undefined` si queda fuera del mapa.
5. `mapRoutes.ts` lo envía, o responde 404.

Antes del paso 2, `connections/` comprueba quién hace el pedido, como se explica abajo. Lo nuevo sigue los mismos pasos.

### Cuentas y jugadores

La **cuenta** es quién eres: email y contraseña. El **jugador** es quién eres dentro del mundo. Que estén separados está **decidido**; lo demás de esta sección está **en uso**.

- **El juego solo conoce al jugador.** Una ciudad es de un jugador, nunca de una cuenta. `game/` recibe el id de la cuenta una sola vez, al crear el jugador, y no sabe qué hay detrás. Así, agregar otra forma de entrar no toca el juego.
- **La sesión se comprueba en un solo lugar.** `PlayerSession.ts` lee la cookie, le pregunta a `users/` de qué cuenta es, busca su jugador y lo deja en `request.player`.
- **Las rutas del juego se registran dentro del grupo protegido de `httpServer.ts`.** Quien no entró recibe 401, sin escribir nada más en cada ruta.
- **Hoy hay un jugador por cuenta**, porque hay un solo mundo. Si algún día hay varios, cambia la tabla `players` y no la cuenta.
- **Las contraseñas y las sesiones se guardan como un resumen** que no se puede deshacer. Quien lea la base de datos no puede entrar con lo que ve.

### Ciudades

**En uso.**

- **La ciudad se crea la primera vez que el jugador entra al juego**, con `PUT /api/cities/mine`. Repetirlo no cambia nada. Así también la reciben las cuentas que ya existían.
- **Los lugares posibles los dice cada mapa**, en `starts.json`. `Cities.ts` elige uno libre al azar.
- **Las ciudades se fundan de a una.** Un candado en la base de datos evita que dos jugadores reciban el mismo lugar.
- **Se construye con `POST /api/cities/mine/buildings`.** `placement.ts` comprueba el terreno y las distancias. El mismo candado evita que dos pedidos a la vez ocupen el mismo lugar.
- **Una construcción guarda cuándo termina.** Está "construyendo" hasta que pasa esa hora; nadie tiene que cambiarla después, y sigue aunque el server esté apagado. El server envía los segundos que faltan, porque el reloj del navegador puede estar mal.
- **Demoler y cancelar una construcción son lo mismo:** `DELETE /api/cities/mine/buildings/:id` borra el edificio. El centro no se puede borrar.
- **La vereda no se guarda ni pasa por el server.** Es solo dibujo: el web la calcula a partir de los edificios, en `web/src/map/paving.ts`.
- **Una ciudad pertenece a un mapa.** Si el server cambia de mapa, cada jugador recibe otra ciudad, y las anteriores quedan guardadas.

### Personas y producción

**En uso.** Las reglas las aceptó Pablo; la forma de programarlas la eligió Claude.

- **Nada se ejecuta cada minuto.** La ciudad guarda cuánto tenía y a qué hora. `production.ts` calcula lo que tiene ahora cuando alguien pregunta, y por eso se produce también con el juego cerrado o el server apagado.
- **Antes de cambiar algo que afecta la producción se guarda lo producido hasta ese momento**, con `saveStock`. Hoy pasa al construir, al demoler y al asignar gente. Lo nuevo que la cambie tiene que hacer lo mismo.
- **Un edificio en construcción no produce ni guarda.** El cálculo separa el tiempo de antes y de después de que se termina.
- **Cada cambio bloquea la fila de su ciudad**, para que dos pedidos a la vez no gasten la misma madera ni usen a la misma persona.
- **La gente no se guarda una por una.** Cada edificio guarda cuántos trabajan en él; los libres son el resto.
- **Los recursos que existen son los de `rules/resources.json`**. Son otra lista que la de `maps/resources.json`, que dice qué hay en el mapa.
- **Solo el dueño ve su economía.** Va en `GET /api/cities/mine/economy`, aparte de `GET /api/cities`, que ven todos.
- **El web cuenta solo los segundos.** El server envía la cantidad, la producción y la capacidad, y el web suma. Vuelve a preguntar cuando se termina un edificio.

### Investigaciones

Que se estudien en los edificios, que estén en un JSON aparte y que cada edificio diga qué investigaciones necesita está **decidido**. La forma de programarlas está **en uso**.

- **`research.json` dice qué se estudia, dónde, qué cuesta y qué mejora.** Lo que hace falta para construir un edificio va en `requires`, dentro de `buildings.json`.
- **Lo estudiado es del jugador, no de una ciudad.** Está en la tabla `player_research`.
- **`cities/` usa `research/`, y nunca al revés.** `research/` sabe qué estudió cada jugador y calcula los efectos. `cities/` comprueba el edificio, cobra y ocupa a la gente.
- **Una investigación guarda cuándo termina**, igual que una construcción. Hasta entonces ocupa a su gente y no da efectos.
- **El cálculo de los recursos separa el tiempo de antes y de después de cada mejora**, también si el jugador no estaba.
- **`checkResearch.ts` recorre el árbol al arrancar.** Si algo no se puede alcanzar nunca, el server no arranca y dice qué es.
- **`improveBuilding.ts` es el único lugar que aplica los efectos.** Recibe un tipo de edificio y devuelve el mismo con los valores mejorados en un momento dado. Quien necesite el costo, el tiempo, la producción, la capacidad o la gente de un edificio usa ese resultado, no el de las reglas.
- **El web recibe los edificios ya mejorados**, en la economía del jugador. No calcula ningún efecto.
- **Un tipo de efecto nuevo sí necesita código:** se agrega en `researchTypes.ts` y en `researchFiles.ts`, y se aplica en `improveBuilding.ts`.

### Los archivos de configuración

Que las configuraciones estén en archivos fáciles de cambiar está **decidido**. Las carpetas están **en uso**.

- **`maps/`** tiene lo que depende del mapa, como los lugares de inicio.
- **`rules/`** tiene los números que valen para cualquier mapa, con un archivo por tema: `buildings.json`, `research.json`, `resources.json`, `cities.json`.
- **Un edificio o un recurso nuevo no necesita código** (**decidido**). Su nombre, su modelo y lo que produce están en el JSON. El código no pregunta nunca por el id de un edificio: pregunta por sus propiedades. Lo mismo vale para una investigación nueva. Solo hace falta programar un modelo o un icono que todavía no exista.
- **Los tests usan sus propias reglas**, en `test/rules/`. Así, cambiar un número del juego no rompe ningún test. Uno solo comprueba que las de `rules/` sean válidas.
- **Se leen al arrancar.** Si algo está mal, el server no arranca y dice el archivo y el dato.
- **`game/files/` los lee** y comprueba la forma de cada dato. Qué significan lo sabe la carpeta de cada tema.

### La base de datos

**En uso.**

- **Todas las tablas están en `prisma/schema.prisma`**, agrupadas por la carpeta que las usa.
- **Cada tema lee y escribe solo sus tablas.** Si `cities/` necesita algo de un jugador, se lo pide a `players/`.
- **Lo que tiene que pasar todo junto va en una transacción.** Las funciones reciben `database` como primer dato, y sirve igual una transacción. Por ejemplo, la cuenta y su jugador se crean juntos o no se crea ninguno.
- **Las tablas cambian con migraciones.** Se edita `schema.prisma`, se ejecuta `npm run new-migration` y se sube el archivo SQL que aparece en `prisma/migrations/`. Una migración que ya está en `main` no se modifica: se agrega otra.
- **Se usa Prisma 7.** La versión 8 salió en diciembre de 2026, está reescrita y todavía le faltan funciones que el juego puede necesitar.

### Cómo crece `game/`

**Sugerencia.** Una carpeta por tema del juego, al lado de `map/`, con el nombre que usaría un jugador: `cities/`, `people/`, `research/`, `trade/`, `combat/`.

- Ya existen `map/`, `players/`, `cities/` y `research/`. `files/` no es un tema: ayuda a los demás.
- La carpeta se crea cuando se programa ese tema, no antes.
- Un tema puede usar a otro, pero no en círculo. Si `cities/` usa `map/`, `map/` no usa `cities/`.
- Los números que ajustan el juego, como tiempos y costos, van en `rules/` y no dentro del código. Que todo sea configurable con JSON está **decidido**.

## 3. El web

```
web/
  src/
    main.tsx         Arranca la página
    api/             Los pedidos al server
    ui/              Pantallas y menús, con React
      hud/           La barra de opciones del juego y sus popups
    map/             El mapa 3D, con three.js
    assets/          Archivos descargados. CREDITS.md dice de dónde salen
  test/
```

| Carpeta | Qué hace | Qué no hace | Puede importar |
|---|---|---|---|
| `api/` | Es la única que le pide datos al server | Dibujar | Solo los tipos del server |
| `ui/` | Textos, botones, menús y avisos | Usar three.js | `api/`, `map/` |
| `map/` | Dibuja el mapa y mueve la cámara | Usar React | `api/`, `assets/` |

Todo esto está **en uso**.

- **`ui/` y `map/` se hablan por un solo lugar.** `App.tsx` espera a que estén listos el relieve y las pinceladas; después, `MapView.tsx` crea `MapScene` y le pasa funciones para enterarse de lo que ocurre, como `onConnectionChange`. Lo nuevo que el mapa tenga que avisar a los menús va por el mismo camino.
- **Cada opción del juego es un botón del HUD.** Para sumar una, como comercio, se escribe su popup en `ui/hud/` y se agrega a `hudOptions.tsx`. Solo entran las que ya funcionan (**decidido**).
- **Algunas reglas se repiten en el web para responder al instante.** `placementRules.ts` pinta el edificio en verde o en rojo mientras se mueve. Si cambia la regla en `game/cities/placement.ts` o en `production.ts`, se cambia ahí también. El server siempre la comprueba de nuevo.
- **Todo pedido del juego usa `requestAsPlayer`, de `api/http.ts`.** Si la sesión terminó, avisa a `App.tsx` y vuelve la pantalla para entrar.
- **El server dice qué salió mal con un código, como `nameTaken`, y `ui/` pone el texto.**
- **Los tipos de los datos se escriben una vez, en el server.** `api/` los importa y los reparte al resto del web. Si el server cambia un dato, `npm run typecheck` señala qué se rompió en el web. Del server se importan solo tipos, nunca código que se ejecute.
- **El aspecto es estilizado** (**decidido**): formas grandes y algo exageradas, colores vivos y texturas que parecen pintadas, sin ser infantil. Las texturas y los modelos del mapa se hacen por código en `map/`; no se usan fotos.
- **Los cálculos pesados van en un worker**, como `ground.worker.ts`, para que el mapa no se trabe.
- **Todo archivo descargado se anota en `CREDITS.md`**, con su origen y su licencia.

## 4. Cómo se escribe

**En uso**, salvo donde se indica.

- **Un archivo, un tema.** El nombre dice qué hay dentro sin tener que abrirlo.
- **Nombres de archivo:** si contiene una clase o un componente de React, lleva su nombre (`GameMap.ts`, `MapView.tsx`). Si contiene funciones o tipos, empieza en minúscula (`mapLoader.ts`, `mapTypes.ts`). Queda una excepción: `resourceMeshes.ts` contiene la clase `ResourceModels`.
- **Carpetas:** en minúscula.
- **Comentarios:** explican el porqué o una unidad de medida, no repiten lo que dice el código.
- **Errores de quien prepara el juego**, como un mapa mal pintado: el server no arranca y dice el archivo y el píxel.
- **Errores de un cliente**, como pedir algo que no existe: el server responde con el código HTTP que corresponde y sigue funcionando.
- **Tests:** van en `test/`, con el nombre de lo que prueban (`mapLoader.test.ts`). Toda regla nueva de `game/` lleva el suyo (**sugerencia**). Los que usan la base de datos van contra un PostgreSQL de verdad, en una base aparte que se vacía sola. Cada archivo de test que la necesita usa la suya, porque corren a la vez: `openTestDatabase('cities')`.

## 5. Pasos para agregar algo

**Sugerencia.** Ejemplo: construir una casa.

1. Definir las reglas en el documento de su tema.
2. Programar la regla y su test en `server/src/game/`.
3. Si hay que guardar datos, agregar la tabla en `server/prisma/schema.prisma` y ejecutar `npm run new-migration`.
4. Agregar el pedido en `server/src/connections/http/`, en un archivo por tema, como `mapRoutes.ts`, y registrarlo en el grupo protegido de `httpServer.ts`.
5. Agregar la función que lo llama en `web/src/api/`.
6. Mostrarlo en `web/src/ui/`, en `web/src/map/` o en los dos.
7. Ejecutar `npm test` y `npm run typecheck` en `server/` y en `web/`.
8. Si cambió la estructura, actualizar este documento.

## 6. Lo que falta definir

No frena nada de lo que ya funciona. Cada punto se decide cuando haga falta y se anota aquí.

| Tema | Cuándo hará falta |
|---|---|
| Cómo avisa el server al web sin que este pregunte, por ejemplo de un ataque. Iría en `connections/`, al lado de `http/` | Al programar lo primero que cambie solo en pantalla |
| Cómo avanza el tiempo en lo que ocurre a una hora, como la llegada de un viaje | Al programar lo primero de eso |
| Confirmar el email y recuperar la contraseña por correo. Hace falta un servicio de envío | Antes de publicar el juego |
| Dónde se publica, con HTTPS y copias de la base de datos | Antes de publicar el juego |
| Cómo se entera el web de una ciudad o un edificio nuevo de otro jugador sin recargar la página | Al resolver cómo avisa el server |
