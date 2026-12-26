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
  end
  api -- HTTP --> connections
```

Las flechas dicen quién usa a quién. `users/` no aparece porque todavía está vacía.

| Regla | Estado |
|---|---|
| Hay dos proyectos: `server/`, en Node, y `web/`, con TypeScript, Vite y React. three.js dibuja el mapa. | Decidido |
| Todo el código va en inglés: carpetas, archivos, nombres, comentarios, mensajes de error y tests. | Decidido |
| En el repositorio solo entra código oficial, no pruebas de concepto. | Decidido |
| El server también usa TypeScript. Node lo ejecuta directamente, sin compilar. | En uso |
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
    users/           Cuentas y sesiones (vacía por ahora)
  maps/              Un mapa por carpeta: map1, map2...
  test/
```

| Carpeta | Qué hace | Qué no hace | Puede importar |
|---|---|---|---|
| `main.ts` | Lee los ajustes, carga el mapa y abre el server | Reglas ni respuestas a clientes | Todas |
| `config/` | Lee y comprueba las variables de entorno | Reglas del juego | Ninguna |
| `connections/` | Recibe el pedido, comprueba su forma, llama a quien sabe y responde | Decidir reglas | `game/`, `users/` |
| `game/` | Decide qué pasa en el juego | Saber de HTTP, de contraseñas o de quién está conectado | Ninguna |
| `users/` | Sabe quién es cada persona y si inició sesión | Saber de ciudades, recursos o ataques | Ninguna |

Las filas de `main.ts`, `config/`, `connections/` y `game/` están **en uso**. Lo de `users/` es **sugerencia**, porque todavía no tiene código.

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

Lo nuevo sigue los mismos pasos. Cuando haya cuentas, `connections/` le preguntará a `users/` quién hace el pedido y le pasará a `game/` solo el id del jugador (**sugerencia**).

### Cómo crece `game/`

**Sugerencia.** Una carpeta por tema del juego, al lado de `map/`, con el nombre que usaría un jugador: `cities/`, `people/`, `research/`, `trade/`, `combat/`.

- La carpeta se crea cuando se programa ese tema, no antes.
- Un tema puede usar a otro, pero no en círculo. Si `cities/` usa `map/`, `map/` no usa `cities/`.
- Los números que ajustan el juego, como tiempos y costos, van en JSON y no dentro del código. Que todo sea configurable con JSON está **decidido**; en qué carpeta van esos archivos falta definirlo.

## 3. El web

```
web/
  src/
    main.tsx         Arranca la página
    api/             Los pedidos al server
    ui/              Pantallas y menús, con React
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
- **Tests:** van en `test/`, con el nombre de lo que prueban (`mapLoader.test.ts`). Toda regla nueva de `game/` lleva el suyo (**sugerencia**).

## 5. Pasos para agregar algo

**Sugerencia.** Ejemplo: construir una casa.

1. Definir las reglas en el documento de su tema.
2. Programar la regla y su test en `server/src/game/`.
3. Agregar el pedido en `server/src/connections/http/`, en un archivo por tema, como `mapRoutes.ts`.
4. Agregar la función que lo llama en `web/src/api/`.
5. Mostrarlo en `web/src/ui/`, en `web/src/map/` o en los dos.
6. Ejecutar `npm test` y `npm run typecheck` en `server/` y en `web/`.
7. Si cambió la estructura, actualizar este documento.

## 6. Lo que falta definir

No frena nada de lo que ya funciona. Cada punto se decide cuando haga falta y se anota aquí.

| Tema | Cuándo hará falta |
|---|---|
| Dónde se guardan las partidas y las cuentas (base de datos) | Al programar lo primero que no se pueda perder si el server se reinicia |
| Cómo avisa el server al web sin que este pregunte, por ejemplo de un ataque. Iría en `connections/`, al lado de `http/` | Al programar lo primero que cambie solo en pantalla |
| Cómo avanza el tiempo del juego | Al programar construcciones o viajes |
| Cómo se inicia sesión | Al empezar `users/` |
| En qué carpeta van los JSON con las reglas de una partida | Al programar la primera regla con números |
