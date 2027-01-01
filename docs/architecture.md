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
      Game.ts        Junta todos los módulos
      GameError.ts   Todo lo que el juego puede rechazar
      map/           El mapa que se juega
      players/       Quién es cada uno dentro del mundo
      cities/        Dónde aparecen las ciudades y cómo están en cada momento
      buildings/     Construir, demoler y dónde se puede
      resources/     Lo que la ciudad guarda, produce y paga
      people/        Quién vive en la ciudad, qué sabe, qué lleva y qué hace
      research/      Qué estudió cada jugador y qué gana con eso
      items/         Lo que se fabrica en los edificios y el inventario
      training/      Lo que la gente aprende en los edificios
      modifiers/     Lo que mejora los atributos de las cosas y cómo se suma
      rules/         Lee todas las reglas y comprueba que encajen entre sí
      shared/        Ayudas que no son de ningún módulo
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

### Cómo es un módulo

Cada carpeta de `game/` es un **módulo**. Que el archivo principal esté a la vista y el resto en carpetas está **decidido**. Los nombres de las carpetas están **en uso**.

```
buildings/
  Buildings.ts       Los casos de uso: construir y demoler
  logic/             Cálculos y comprobaciones
  tables/            Lee y escribe en la base de datos
  files/             Lee su JSON
  types/             La forma de sus datos
```

Para saber qué se puede hacer en un módulo, alcanza con abrir su archivo principal. Cada función es un caso de uso y se lee como una lista de pasos: abrir la ciudad, comprobar, cobrar, guardar y responder.

| Parte | Qué hace | Qué puede importar, de cualquier módulo |
|---|---|---|
| Archivo principal | Coordina los pasos de lo que pide un jugador | Todas las carpetas, pero no otro archivo principal |
| `tables/` | Guarda y busca datos | `tables/`, `logic/`, `types/` y `database/` |
| `logic/` | Calcula con los datos que recibe. No toca la base de datos | `logic/` y `types/` |
| `files/` | Lee los JSON y comprueba la forma de cada dato | `files/` y `types/` |
| `types/` | Solo tipos | `types/` |

- **Un caso de uso puede tocar varios módulos.** Construir usa `buildings/`, `cities/`, `people/`, `research/` y `resources/`. El caso de uso va en el módulo de lo que el jugador quiere hacer, y toma de los demás las piezas que necesita.
- **Lo que dos módulos necesitan va en una carpeta de uno de ellos**, nunca en un archivo principal. Por ejemplo, `pay` está en `resources/logic/payment.ts`, y lo usan construir e investigar.
- **Una carpeta se crea solo si hace falta.** `resources/` no tiene archivo principal porque todavía no hay nada que un jugador pida sobre los recursos.
- **Tres cosas las puede usar cualquiera:** `GameError.ts`, `shared/` y `map/GameMap.ts`, que es el mapa en memoria y no depende de ningún módulo.
- **`test/structure.test.ts` comprueba todo esto.** Si un archivo va donde no corresponde o importa lo que no debe, el test falla y dice cuál es.

### Un caso que toca varios módulos

Cuando un jugador construye una casa:

1. `connections/http/buildingRoutes.ts` comprueba la forma del pedido y llama a `game.buildings.build`.
2. `Buildings.ts` comprueba el terreno con `buildings/logic/placement.ts`.
3. Abre la ciudad con `openCity`, de `cities/tables/ownCity.ts`. Hasta terminar, nadie más puede cambiarla.
4. Pregunta a `research/logic/studies.ts` si el jugador investigó lo necesario.
5. Cobra con `resources/logic/payment.ts` y guarda lo que queda.
6. Guarda el edificio con `buildings/tables/buildingTable.ts` y responde.

Si algo no se puede, cualquier paso lanza un `GameError` y no se guarda nada.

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
- **Los lugares posibles los dice cada mapa**, en `starts.json`. `cities/Cities.ts` elige uno libre al azar.
- **Las ciudades se fundan de a una.** Un candado en la base de datos evita que dos jugadores reciban el mismo lugar.
- **Se construye con `POST /api/cities/mine/buildings`.** `buildings/logic/placement.ts` comprueba el terreno y las distancias. El mismo candado evita que dos pedidos a la vez ocupen el mismo lugar.
- **Una construcción guarda cuándo termina.** Está "construyendo" hasta que pasa esa hora; nadie tiene que cambiarla después, y sigue aunque el server esté apagado. El server envía los segundos que faltan, porque el reloj del navegador puede estar mal.
- **Demoler y cancelar una construcción son lo mismo:** `DELETE /api/cities/mine/buildings/:id` borra el edificio. El centro no se puede borrar.
- **La vereda no se guarda ni pasa por el server.** Es solo dibujo: el web la calcula a partir de los edificios, en `web/src/map/buildings/paving.ts`.
- **Una ciudad pertenece a un mapa.** Si el server cambia de mapa, cada jugador recibe otra ciudad, y las anteriores quedan guardadas.

### Personas y producción

**En uso.** Las reglas las aceptó Pablo; la forma de programarlas la eligió Claude.

- **Nada se ejecuta cada minuto.** La ciudad guarda cuánto tenía y a qué hora. `resources/logic/production.ts` calcula lo que tiene ahora cuando alguien pregunta, y por eso se produce también con el juego cerrado o el server apagado.
- **Antes de cambiar algo que afecta la producción se guarda lo producido hasta ese momento**, con `saveProgress`, de `cities/tables/ownCity.ts`. También guarda lo que aprendió la gente. Hoy pasa al construir, demoler, asignar gente, dar una herramienta, fabricar, investigar y capacitar. Lo nuevo que la cambie tiene que hacer lo mismo.
- **Un edificio en construcción no produce ni guarda.** El cálculo separa el tiempo de antes y de después de que se termina.
- **Cada cambio bloquea la fila de su ciudad**, para que dos pedidos a la vez no gasten la misma madera ni usen a la misma persona.
- **Cada persona se guarda** (**decidido**), en la tabla `people`, con lo que hace y lo que lleva. Quien no tiene ninguna tarea está libre. Ver [Gente, experiencia y capacitación](#gente-experiencia-y-capacitación).
- **Los recursos que existen son los de `rules/resources.json`**. Son otra lista que la de `maps/resources.json`, que dice qué hay en el mapa.
- **Solo el dueño ve su economía.** Va en `GET /api/cities/mine/economy`, aparte de `GET /api/cities`, que ven todos.
- **El web cuenta solo los segundos.** El server envía la cantidad, la producción y la capacidad, y el web suma. Vuelve a preguntar cuando se termina un edificio.

### Gente, experiencia y capacitación

Que el jugador conozca a su gente, que cada persona tenga experiencia en campos que están en un JSON, que lleve herramientas y que los edificios capaciten según su nivel está **decidido**. La forma de programarlo está **en uso**.

- **Una persona hace una sola cosa a la vez:** trabajar, investigar, fabricar o capacitarse. `people/tables/peopleTable.ts` es el único lugar que empieza y termina una tarea.
- **La experiencia son minutos de práctica**, en la tabla `person_experience`. El nivel no se guarda: sale de los minutos y de `skills.json`.
- **`cities/logic/advanceCity.ts` calcula lo que pasó desde la última vez.** Parte el tiempo cada vez que algo cambia solo: una obra o una capacitación que termina, o alguien que sube de nivel. Así, cada parte se calcula con lo que rendía cada uno en ese momento.
- **`people/logic/skills.ts` es el único lugar que dice cuánto rinde alguien**, con su nivel, su herramienta y lo que gana en el edificio donde está.
- **Una herramienta en uso sigue contando en `countItem`.** Las que se pueden dar son las que tiene la ciudad menos las que alguien lleva.
- **El juego elige a los mejores** cuando el jugador pide una cantidad, y para investigar y fabricar. Está en `people/logic/choosePeople.ts`.
- **Un edificio guarda el nivel al que va**, y cuándo termina la mejora. Quien necesite el nivel usa `findBuildingLevel`, de `buildings/logic/upgrades.ts`.

### Investigaciones

Que se estudien en los edificios, que estén en un JSON aparte y que cada edificio diga qué investigaciones necesita está **decidido**. La forma de programarlas está **en uso**.

- **`research.json` dice qué se estudia, dónde, qué cuesta y qué mejora.** Lo que hace falta para construir un edificio va en el `requires` de su primer nivel, dentro de `buildings.json`.
- **Lo estudiado es del jugador, no de una ciudad.** Está en la tabla `player_research`.
- **`Research.ts` empieza y cancela los estudios.** Lo que gana el jugador son modificadores, como se explica abajo.
- **Una investigación guarda cuándo termina**, igual que una construcción. Hasta entonces ocupa a su gente y no mejora nada.
- **El cálculo de los recursos separa el tiempo de antes y de después de cada mejora**, también si el jugador no estaba.
- **`rules/logic/checkResearch.ts` recorre el árbol al arrancar.** Si algo no se puede alcanzar nunca, el server no arranca y dice qué es.

### Niveles y modificadores

Que el JSON de cada edificio tenga todos sus niveles, con lo que cuesta y permite cada uno, y que las mejoras de cualquier cosa se escriban con un mismo modificador que el juego aplica solo está **decidido**. El formato y la forma de programarlo están **en uso**. El [README](../README.md#levels-of-a-building) explica cada propiedad.

- **`levels` tiene todos los niveles, y el primero es construir el edificio.** Cada uno dice qué cuesta, qué investigaciones necesita, qué mejora (`modifiers`) y qué permite (`unlocks`).
- **El nivel que necesita un objeto, una investigación o una capacitación se escribe solo en `unlocks`.** Al arrancar, `rules/logic/unlocks.ts` lo pasa a cada uno como `buildingLevel`, y el resto del código usa ese dato.
- **Un modificador dice qué atributo cambia, cuánto y a qué.** Lo usan igual las investigaciones, los niveles de edificio, las herramientas y los niveles de experiencia.
- **`modifiers/logic/modifiers.ts` es el único lugar que hace la cuenta.** `findCityModifiers` junta lo que tiene una ciudad, cada cosa desde su momento; `selectModifiers` deja lo que vale para algo, e `improve` lo suma.
- **Cada módulo tiene una función que devuelve lo suyo ya mejorado:** `improveBuilding`, `improveItem`, `improveResearch` e `improveTraining`. Quien necesite un costo, un tiempo o cualquier otro número usa ese resultado, no el de las reglas.
- **El web recibe todo ya mejorado**, en la economía del jugador. No calcula ninguna mejora; solo las describe, en `web/src/ui/modifiers/`.
- **Un atributo nuevo, como la defensa, se agrega en `attributes.json`** y los modificadores ya lo cambian y el jugador lo ve. Que haga algo en el juego sí necesita código, que lee el valor ya mejorado.
- **Un atributo que usa el código se agrega en `BUILT_IN_ATTRIBUTES`**, en la función que mejora ese tipo de cosa, en `rules/logic/checkModifiers.ts` y en el texto de `describeModifier.ts`.
- **`checkModifiers.ts` no deja arrancar el server con un modificador que no cambia nada**, por ejemplo la producción de un edificio donde nadie trabaja.

### Objetos

Que el JSON de los objetos diga dónde se fabrican y cuánto cuestan está **decidido**. La forma de programarlos está **en uso**.

- **`items.json` lo dice todo.** El edificio no sabe qué se fabrica en él: cualquiera sirve si un objeto lo nombra en `madeAt`.
- **Un pedido guarda cuándo empezó y cuánto tarda cada objeto**, en la tabla `craft_orders`. `items/logic/orders.ts` calcula cuántos hay listos, y por eso avanza con el juego cerrado.
- **Los objetos terminados de un pedido pasan a `city_items` al cerrarlo**: al empezar otro, cancelar o demoler. Hasta entonces, el inventario suma los dos. Quien necesite saber cuántos hay usa `countItems`.
- **Un pedido ocupa a su gente** hasta el último objeto, igual que una investigación.
- **La imagen de cada objeto sale de un modelo 3D** hecho por código, con la misma pintura y la misma luz que el mapa.

### Los archivos de configuración

Que las configuraciones estén en archivos fáciles de cambiar está **decidido**. Las carpetas están **en uso**.

- **`maps/`** tiene lo que depende del mapa, como los lugares de inicio.
- **`rules/`** tiene los números que valen para cualquier mapa, con un archivo por tema: `buildings.json`, `research.json`, `resources.json`, `items.json`, `attributes.json`, `cities.json`, `skills.json`, `training.json`, `names.json`.
- **Un edificio o un recurso nuevo no necesita código** (**decidido**). Su nombre, su modelo y lo que produce están en el JSON. El código no pregunta nunca por el id de un edificio: pregunta por sus propiedades. Lo mismo vale para una investigación, un objeto, un campo de experiencia o una capacitación nuevos. Solo hace falta programar un modelo o un icono que todavía no exista.
- **Los tests usan sus propias reglas**, en `test/rules/`. Así, cambiar un número del juego no rompe ningún test. Uno solo comprueba que las de `rules/` sean válidas.
- **Se leen al arrancar.** Si algo está mal, el server no arranca y dice el archivo y el dato.
- **Cada módulo lee su JSON**, en su carpeta `files/`, con las funciones de `game/shared/jsonFile.ts`. `game/rules/` los junta y comprueba lo que depende de más de uno, por ejemplo que un edificio no pida una investigación que no existe.

### La base de datos

**En uso.**

- **Todas las tablas están en `prisma/schema.prisma`**, agrupadas por la carpeta que las usa.
- **Cada módulo escribe solo en sus tablas**, desde su carpeta `tables/`. Si otro necesita guardar algo ahí, usa esa función. Una consulta sí puede traer juntos datos de varias tablas, como la ciudad con sus edificios.
- **Lo que tiene que pasar todo junto va en una transacción.** Las funciones reciben `database` como primer dato, y sirve igual una transacción. Por ejemplo, la cuenta y su jugador se crean juntos o no se crea ninguno.
- **Las tablas cambian con migraciones.** Se edita `schema.prisma`, se ejecuta `npm run new-migration` y se sube el archivo SQL que aparece en `prisma/migrations/`. Una migración que ya está en `main` no se modifica: se agrega otra.
- **Se usa Prisma 7.** La versión 8 salió en diciembre de 2026, está reescrita y todavía le faltan funciones que el juego puede necesitar.

### Cómo crece `game/`

**Sugerencia.** Un módulo por tema del juego, con el nombre que usaría un jugador. Los próximos pueden ser `trade/` o `combat/`.

- El módulo se crea cuando se programa ese tema, no antes.
- Se escribe su archivo principal, se agrega a `Game.ts` y se registran sus rutas en `httpServer.ts`.
- Lo que puede rechazar va en su `types/` y se suma a `GameProblem`, en `GameError.ts`. TypeScript señala entonces dónde falta el código HTTP y el texto para el jugador.
- Si su parte de la ciudad se ve en la pantalla, la describe una función de su `logic/`, y `cities/logic/describeEconomy.ts` la junta con las demás.
- Los números que ajustan el juego, como tiempos y costos, van en `rules/` y no dentro del código. Que todo sea configurable con JSON está **decidido**.

## 3. El web

```
web/
  src/
    main.tsx         Arranca la página
    api/             Los pedidos al server, un archivo por módulo
    ui/              Pantallas y menús, con React
      App.tsx        Decide qué pantalla se ve
      Game.tsx       Carga el mundo
      MapView.tsx    El mapa con los menús encima
      session/       Entrar y salir
      hud/           La barra de opciones del juego
      progress/      La lista de todo lo que está en marcha
      cities/  buildings/  people/  research/  resources/  items/  modifiers/  training/
      map/           La casilla elegida
      shared/        Lo que usan varios: la ventana, los botones, los iconos, los tiempos y los textos de error
      styles/        El aspecto de toda la interfaz
    map/             El mapa 3D, con three.js
      MapScene.ts    Une todo lo que se dibuja
      ground/        El suelo y el agua
      nature/        Árboles y piedras
      buildings/     Edificios, vereda y dónde se puede construir
      items/         Modelos e imágenes de los objetos
      view/          Cámara, sol, minimapa y toques
      shared/        Texturas, materiales y lo que usan varios
    assets/          Archivos descargados. CREDITS.md dice de dónde salen
  test/
```

| Carpeta | Qué hace | Qué no hace | Puede importar |
|---|---|---|---|
| `api/` | Es la única que le pide datos al server | Dibujar | Solo los tipos del server |
| `ui/` | Textos, botones, menús y avisos | Usar three.js | `api/`, `map/`, `assets/` |
| `map/` | Dibuja el mapa y mueve la cámara | Usar React | `api/`, `assets/` |

Todo esto está **en uso**.

- **Los módulos se llaman igual que en el server.** Lo de investigaciones está en `server/src/game/research/`, `web/src/api/researchApi.ts` y `web/src/ui/research/`.
- **`ui/` y `map/` se hablan por un solo lugar.** `App.tsx` espera a que estén listos el relieve y las pinceladas; después, `MapView.tsx` crea `MapScene` y le pasa funciones para enterarse de lo que ocurre, como `onConnectionChange`. Lo nuevo que el mapa tenga que avisar a los menús va por el mismo camino.
- **Cada opción del juego es un botón del HUD.** Para sumar una, como comercio, se escribe su ventana en la carpeta de su módulo, dentro de `ui/`, y se agrega a `hudOptions.tsx`. Solo entran las que ya funcionan (**decidido**).
- **El aspecto de la interfaz es de pergamino y madera** (**decidido**). [interface-style.md](interface-style.md) dice qué pieza usar para cada cosa. Toda ventana usa `ui/shared/GameWindow.tsx`, y los colores salen de `ui/styles/theme.css`.
- **Algunas reglas se repiten en el web para responder al instante.** `placementRules.ts` pinta el edificio en verde o en rojo mientras se mueve. Si cambia la regla en `game/buildings/logic/placement.ts` o en `game/people/logic/workerLimit.ts`, se cambia ahí también. El server siempre la comprueba de nuevo.
- **Todo pedido del juego usa `requestAsPlayer`, de `api/http.ts`.** Si la sesión terminó, avisa a `App.tsx` y vuelve la pantalla para entrar.
- **Los pedidos que responden con la economía usan `requestEconomy`, de `api/economyApi.ts`.** Salen de a uno, en orden, para que una respuesta vieja no llegue última y muestre libre a gente que ya trabaja.
- **El server dice qué salió mal con un código, como `nameTaken`, y `ui/` pone el texto.** Los del juego están en `ui/shared/problemTexts.ts`.
- **Los tipos de los datos se escriben una vez, en el server.** `api/` los importa y los reparte al resto del web. Si el server cambia un dato, `npm run typecheck` señala qué se rompió en el web. Del server se importan solo tipos, nunca código que se ejecute.
- **El aspecto es estilizado** (**decidido**): formas grandes y algo exageradas, colores vivos y texturas que parecen pintadas, sin ser infantil. Las texturas y los modelos del mapa se hacen por código en `map/`; no se usan fotos.
- **Los cálculos pesados van en un worker**, como `ground.worker.ts`, para que el mapa no se trabe.
- **Todo archivo descargado se anota en `CREDITS.md`**, con su origen y su licencia.

## 4. Cómo se escribe

**En uso**, salvo donde se indica.

- **Un archivo, un tema.** El nombre dice qué hay dentro sin tener que abrirlo.
- **Nombres de archivo:** si contiene una clase o un componente de React, lleva su nombre (`GameMap.ts`, `MapView.tsx`). Si contiene funciones o tipos, empieza en minúscula (`placement.ts`, `mapTypes.ts`).
- **Carpetas:** en minúscula.
- **Comentarios:** explican el porqué o una unidad de medida, no repiten lo que dice el código.
- **Errores de quien prepara el juego**, como un mapa mal pintado: el server no arranca y dice el archivo y el píxel.
- **Errores de un cliente**, como pedir algo que no existe: el server responde con el código HTTP que corresponde y sigue funcionando.
- **Tests:** van en `test/`, con el nombre de lo que prueban (`mapLoader.test.ts`). Toda regla nueva de `game/` lleva el suyo (**sugerencia**). Los que usan la base de datos van contra un PostgreSQL de verdad, en una base aparte que se vacía sola. Cada archivo de test que la necesita usa la suya, porque corren a la vez: `openTestDatabase('cities')`.

## 5. Pasos para agregar algo

**Sugerencia.** Ejemplo: construir una casa.

1. Definir las reglas en el documento de su tema.
2. Programar la regla y su test en su módulo de `server/src/game/`: el cálculo en `logic/` y los pasos en el archivo principal.
3. Si hay que guardar datos, agregar la tabla en `server/prisma/schema.prisma` y ejecutar `npm run new-migration`. Leerla y escribirla va en `tables/`.
4. Agregar el pedido en `server/src/connections/http/`, en un archivo por módulo, como `buildingRoutes.ts`, y registrarlo en el grupo protegido de `httpServer.ts`.
5. Agregar la función que lo llama en `web/src/api/`, en el archivo de su módulo.
6. Mostrarlo en la carpeta de su módulo en `web/src/ui/`, en `web/src/map/` o en los dos.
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
