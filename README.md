# Age of Kings

An online multiplayer strategy game played in the browser.

- `server/`: Node.js server. It owns the map and the rules of the game.
- `web/`: browser client, with Vite and React. three.js draws the map.

[docs/architecture.md](docs/architecture.md), in Spanish, says where each part of the code goes and why. Read it before adding code.

## Run the game

Requires Node.js 22.18 or newer, which runs TypeScript without a build step. It also needs PostgreSQL, where the accounts and the
players are saved. With [Docker](https://docs.docker.com/get-started/get-docker/), this starts it, and it will start again
with Docker from then on:

```sh
docker compose up -d
```

Without Docker, install PostgreSQL yourself, copy `server/.env.example` to `server/.env` and write your user and password
in `DATABASE_URL`. The database itself is created by the next step.

To start the server and the web client together:

```sh
node start.mjs
```

It also installs the dependencies and updates the tables of the database when needed. Ctrl+C stops both.

To start them separately, use one terminal for each part:

```sh
cd server
npm install
npm run dev
```

```sh
cd web
npm install
npm run dev
```

Then open http://localhost:5173 and create an account. Controls of the map:

- Drag to move it, and use the wheel or two fingers to zoom.
- Turn it a quarter with the two round arrows, or with the keys Q and E.
- Tap a tile or a building to see what it is. Tiles that nobody can cross do not answer.
- Go back to your city with the house, or with the key H.
- Open the buildings with their button at the bottom, or with the key B. Choose one, move it over the map and click to build it.
  On a touch screen, tap the place and then ✓. Turn it with ⟳ or with the key R, and cancel with × or with Escape.
- Choose who works in a farm or a lumber camp with “Choose people”, in the window that opens when you tap it. Whoever works in
  another building leaves it. The bar at the top says what your city has, what it makes per minute and how many people are free.
- Point at a resource of that bar, or tap it, to see where it comes from. The list on the left has everything that is going on, with
  the time left. Each row opens its building.
- See everybody who lives in your city with the button at the bottom or with the key P: what they know, where they work and the tool
  that they hold. Change their work and their tool there.
- Upgrade a building, or train people in it, from the window that opens when you tap it.
- Open the research with its button at the bottom, or with the key T. The window of a building where something is studied
  also opens its own.
- Make tools and weapons with “Make items”, in the window of a building where something is made. See all of yours in the
  inventory, with its button at the bottom or with the key I.
- Demolish a building of yours, or cancel its construction, from the window that opens when you tap it.
- Tap the minimap to go to that place. Its white frame is what the screen shows.

The server listens on http://127.0.0.1:3100 and plays `map1`. Set `MAP_ID`, `HOST` or `PORT` to change that,
for example `MAP_ID=map2 npm run dev`. Settings can also be written in `server/.env`; `server/.env.example` has them all.

| Request | Answer |
|---|---|
| `POST /api/accounts` | Creates an account and its player, and signs in |
| `POST /api/session` | Signs in |
| `GET /api/session` | The player who is signed in, or `null` |
| `DELETE /api/session` | Signs out |
| `PUT /api/cities/mine` | Gives the player their city the first time. After that, it changes nothing |
| `POST /api/cities/mine/buildings` | Starts a building: `{ "type": "house", "x": 140, "y": 88, "turn": 0 }`. Answers with it, or with the problem |
| `DELETE /api/cities/mine/buildings/:buildingId` | Demolishes a building, or cancels its construction. The center of the city stays |
| `GET /api/cities/mine/economy` | People, food, wood, buildings with their level, research and items of the player. Nobody else can see them |
| `PUT /api/cities/mine/buildings/:buildingId/workers` | Changes how many people work in a building: `{ "workers": 3 }`. Answers with the new economy, or with the problem |
| `PUT /api/cities/mine/people/:personId/work` | Puts somebody to work in a building: `{ "buildingId": "..." }`. With `null`, they are free. Answers with the new economy, or with the problem |
| `PUT /api/cities/mine/people/:personId/tool` | Gives somebody a tool of the inventory: `{ "item": "axe" }`. With `null`, they give theirs back |
| `POST /api/cities/mine/buildings/:buildingId/upgrade` | Starts to give a building its next level. Answers with the new economy, or with the problem |
| `DELETE /api/cities/mine/buildings/:buildingId/upgrade` | Stops the upgrade. What was paid is lost |
| `POST /api/cities/mine/buildings/:buildingId/training` | Puts somebody in a training: `{ "training": "farmingBasics", "personId": "..." }`. Answers with the new economy, or with the problem |
| `DELETE /api/cities/mine/people/:personId/training` | Takes somebody out of their training. What was paid is lost |
| `POST /api/cities/mine/buildings/:buildingId/research` | Starts to study something there: `{ "research": "basicTools" }`. Answers with the new economy, or with the problem |
| `DELETE /api/cities/mine/buildings/:buildingId/research` | Stops what is being studied there. What was paid is lost |
| `POST /api/cities/mine/buildings/:buildingId/items` | Starts to make items there: `{ "item": "axe", "amount": 3 }`. Answers with the new economy, or with the problem |
| `DELETE /api/cities/mine/buildings/:buildingId/items` | Stops what is being made there. The items that were not started are paid back |
| `GET /api/cities` | The types of buildings, of research, of items and of training, the skills, and every city with its owner and its buildings |
| `GET /api/map` | Name, size, terrains, passabilities and resources of the map |
| `GET /api/map/overview` | Terrain and passability of the whole map, reduced to 256 tiles per side at most |
| `GET /api/map/chunks/:chunkX/:chunkY` | Terrain, passability, resources and elevation of 50 x 50 tiles |

The requests about the map and the cities answer 401 to whoever is not signed in.

In both folders, `npm test` runs the tests and `npm run typecheck` checks the types. The tests of the server need
PostgreSQL running, and use their own databases, whose names start with `age_of_kings_test_`.

## Accounts and database

`server/prisma/schema.prisma` describes the tables. After changing it, run `npm run new-migration` in `server/`: it writes
the SQL that updates the tables without losing what is saved. Commit that file too.

There are no emails yet, so a forgotten password is changed from the server:

```sh
cd server
npm run set-password -- ana@example.com
```

## Server folders

```
server/
  src/
    main.ts        Starts everything
    config/        Settings
    connections/   How clients talk to the server. No game rules here
    game/          Rules and state of the game. Knows nothing about connections
      map/         The map that is being played
      players/     Who each person is inside the world
      cities/      Where cities appear, and how they are at each moment
      buildings/   Building, demolishing, and where it is possible
      resources/   What a city keeps, makes and pays
      people/      Who lives in a city, what they know, hold and do
      research/    What each player has studied, and what they gain with it
      items/       What is made in the buildings, and the inventory
      training/    What people learn in the buildings
      modifiers/   What improves the attributes of things, and how it adds up
      rules/       Reads the files of `rules/` and checks that they fit together
      shared/      Helpers that belong to no module
    users/         Accounts, passwords and sessions
    database/      Opens the database
    commands/      Tasks for whoever runs the server
  prisma/          Tables of the database and their changes
  maps/            One folder per map
  rules/           Numbers of the game, in JSON
  test/
```

Each module of `game/` has its use cases in the main file, such as `buildings/Buildings.ts`, and the rest in the folders
`logic/`, `tables/`, `files/` and `types/`. `docs/architecture.md` says what goes in each one.

## Web folders

```
web/
  src/
    main.tsx       Starts the page
    api/           Requests to the server
    assets/        Downloaded files. CREDITS.md says where they come from
    map/           The 3D map, with three.js. Knows nothing about React
    ui/            The interface, with React
  test/
```

The browser asks only for the chunks around the view.

The ground of each chunk is calculated in a web worker (`ground.worker.ts`), so the map keeps moving meanwhile.
A frame is drawn only when something changed. Add `?fps` to the address of the page to see how smooth it is.

The game has a stylized look: big, slightly exaggerated shapes, bright colors and textures that seem painted.
Files that decide how the map looks, in `web/src/map/`:

| File | What it decides |
|---|---|
| `ground/GroundShape.ts` | Shape of the ground: hills, and mountains on the `mountain` tiles |
| `ground/MountainRelief.ts` | The relief of real mountains, carved in big planes |
| `shared/brushTextures.ts` | Brush strokes that give everything its painted look |
| `ground/groundMaterial.ts` | Colors of the ground, and where there is grass, bare earth, rock, snow or sand |
| `buildings/paving.ts` | Where the stone path of a city goes. `groundMaterial.ts` draws its stones |
| `ground/Water.ts` | Colors of the water, its net of light and its foam |
| `view/Sun.ts` | Sunlight and shadows |
| `nature/ResourceModels.ts` | Where trees and rocks go, and their material |
| `nature/natureModels.ts` | Shape and colors of trees and rocks |
| `buildings/buildingModels.ts` | Shape and colors of each building, and the scaffold around it while it is built |
| `buildings/buildingParts.ts` | What buildings share: roofs, windows, doors and colors |
| `items/itemModels.ts` | Shape and colors of each item, for its picture |
| `buildings/CityModels.ts` | Where buildings go, and how they rise during the construction |

The ground follows `passability.png`, so what players see is what they can cross. At the center of each tile:

- Water is drawn only where ships can cross.
- Rock is drawn only where nobody can cross, and mountains rise only there.
- A pass through a mountain is a low and gentle path of earth and gravel. The mountain around it is lower,
  so that it does not hide the pass from any of the four sides of the view.

The exact heights are only visual. The rules of the game use the tiles of the server.

## Maps

Each folder in `server/maps/` is a complete map. One pixel is one tile, and every image of a map has the same size.

| File | Contents |
|---|---|
| `map.json` | Name, layer files and elevation range |
| `terrain.png` | Kind of ground, with the colors of `maps/terrains.json` |
| `passability.png` | Who can cross each tile, with the colors of `maps/passability.json` |
| `resources.png` | What can be gathered, with the colors of `maps/resources.json` |
| `starts.json` | Tiles where the city of a new player can appear |
| `elevation.png` | Optional. Grayscale: black is the lowest point and white the highest |

Colors of `passability.png`:

| Color | Who can cross |
|---|---|
| `#000000` black | Nobody |
| `#00C000` green | People on foot |
| `#0000FF` blue | Ships |
| `#FFFF00` yellow | Both |

It has to match the terrain. `maps/terrains.json` says what each terrain accepts: for example, `water` is only for
ships, and `mountain` blocks the way except where a pass is painted green. The server refuses to start if a pixel
does not match, and says which one.

Without `elevation.png`, each tile uses the elevation of its terrain. Colors are shared by all maps, so a color
always means the same thing. Save images as PNG and paint without soft edges: the server refuses to start
if a color is not on the list, and says which pixel has it.

`starts.json` is a list like `[{ "x": 137, "y": 88 }]`. Each entry is the tile of the center of a city, counted from the
top left corner of the image. The first building has to fit around it: the server refuses to start if it does not,
and says which tile is wrong. A map holds as many players as starts it has, as long as they are far enough from each other.

## Rules

The numbers of the game are in `server/rules/`. Change them and restart the server.

| File | Contents |
|---|---|
| `buildings.json` | Types of buildings: `name` for the players, `model`, size in tiles, terrains where they can stand, whether players can build them (`buildable`), and all their `levels`. Optional: `storage`, `work`, `maxDistanceFromCenter`, `tags` and `attributes` |
| `research.json` | What players can study: `name` for the players, `studiedAt` with the building, and `researchSeconds` in real time. Optional: `description`, `icon`, `requires`, `cost`, `researchers`, `skill` and `modifiers` |
| `resources.json` | What cities keep: `name` for the players, `startingAmount` of a new city and, optionally, `icon` |
| `items.json` | What is made in the buildings: `name` for the players, `madeAt` with the building, and `craftSeconds` in real time for each one. Optional: `description`, `model`, `requires`, `cost`, `crafters`, `skill`, `tags`, `attributes` and `modifiers` |
| `skills.json` | What people can be good at (`skills`), and the `levels` of all of them |
| `training.json` | What people can learn in a building |
| `attributes.json` | Attributes that things can have besides the ones of the game, such as `defense`: `id` and `name` |
| `names.json` | Names that new people can have |
| `cities.json` | `firstBuilding` and `people`, which every city has from the beginning, and `minDistanceBetweenCities`, in tiles between centers. `minGapBetweenBuildings` and `maxGapBetweenBuildings`, in free tiles between edges |

- A player gets their city the first time they enter the game, in one of the free starts, by chance. A start is
  free if every city is at least `minDistanceBetweenCities` away and nobody has built there. If none is free, the player can only look around.
- Changes do not move the cities that already exist, nor the end of a construction that has already started.
- A building needs `minGapBetweenBuildings` free tiles to any other, and `maxGapBetweenBuildings` at most to one of the same city.
- `storage` is what the city can keep once the building is finished. Its resources are the ones of `resources.json`.
- `work` says what people do in a building. It makes `perMinuteWithOneWorker` × workers ^ `workerExponent` per minute:
  with 3 and 0.85, one person makes 3, four make 9.7 and eight make 17.6. With an exponent of 1, all of them add the same.
- `gathers`, inside `work`, is for buildings that need a resource of the map: one tile of it for each worker, at `reach`
  free tiles at most, on the terrains where the building can stand. For now, what is gathered does not run out.
- A building with `maxDistanceFromCenter` can stand away from the others, at that many tiles from the center of the city.
  The city does not grow from it.
- After changing these numbers, what a city makes is calculated with the new ones since the last time that the player built,
  demolished or moved workers.
- `model` is the name of a 3D model of `web/src/map/buildings/buildingModels.ts`: `townCenter`, `house`, `workshop`, `farm`,
  `lumberCamp` or `watchtower`. Several buildings can share one. A building whose model does not exist cannot be chosen,
  and the list of buildings and the tests of the web client say so.
- `requires` is always a list of ids of `research.json`, which have to be finished before. Buildings that already exist keep working.
- `icon`, in `resources.json`, is the name of an icon of `web/src/ui/resources/ResourceIcon.tsx`: `wheat` or `log`. Without it, a resource shows a sack.

### Levels of a building

`levels` has every level that a building can reach. The first one is for building it, and the others for upgrading it:

```json
"levels": [
  { "requires": ["basicTools"], "cost": { "wood": 60 }, "buildSeconds": 180 },
  {
    "cost": { "wood": 100 },
    "buildSeconds": 240,
    "modifiers": [{ "attribute": "craftTime", "percent": -10 }],
    "unlocks": { "items": ["sickle"], "training": ["craftingPractice"] }
  }
]
```

- `buildSeconds` is in real time. `cost` is what the city pays at the beginning. `cost` and `requires` are optional.
- `modifiers` are what the level improves, added to what the levels before it already gave. The building goes on with its
  old level until the new one is finished.
- `unlocks` has the `items`, `research` and `training` that need that level. The files of those things say in which building
  they are made, studied or taught. What is in no level is allowed from the first one.

### Modifiers

Everything that improves something is written in the same way, in a list called `modifiers`. The game applies them on its own:

```json
{ "attribute": "defense", "percent": 10, "target": { "building": "watchtower" } }
```

| Property | What it says |
|---|---|
| `attribute` | What changes: one of the table below, or an id of `attributes.json` |
| `percent` or `amount` | How much. `-5` in `percent` is 5 % less, and `2` in `amount` is two more. Only one of them |
| `target` | Optional. What it changes: `building`, `item`, `research` or `training` with an id, or `tag` with one of the `tags` of buildings and items. With several, all of them have to match. Without it, everything that has the attribute |
| `resource` | Optional. The only resource that changes, in `production`, `storage` and the costs |
| `skill` | Optional. The only skill that changes, in `performance` |
| `scope` | Only in levels. Without it, a level changes its own building and what happens there. With `"city"`, the whole city |

| `attribute` | What it is |
|---|---|
| `production` | What people make in a building |
| `storage` | What the city can keep in a building |
| `maxWorkers` | How many people can work in a building |
| `buildCost`, `buildTime` | What a building and its levels cost, and how long they take |
| `craftCost`, `craftTime` | The same for making items |
| `researchCost`, `researchTime` | The same for research |
| `trainingCost`, `trainingTime`, `trainingPlaces` | The same for a training, and how many people can be in it at once |
| `performance` | How much people do in a skill. Only with `percent` |

| Where | Who gains it |
|---|---|
| A research | The player, once it is finished |
| A level of a building | That building, or the city with `scope` |
| An item | Whoever holds it. Only `performance`. People can hold the items that have some |
| A level of `skills.json` | Whoever has it, in that skill. Only `performance` |

- The ones that change the same thing add up: 20 % and 20 % are 40 %. The amounts are added before the percents:
  a defense of 50 with 10 more and 10 % is 66. Costs, times, storage and people have no decimals.
- What has already started, such as a construction or a research, does not change.
- For a new attribute, add it to `attributes.json` and give it to buildings or items with `"attributes": { "defense": 50 }`.
  Players see it with its modifiers. Something without the attribute does not gain it from a modifier, but it can start with 0.
  What the attribute does in the game needs code: `defense` does nothing yet, because there is no combat.
- The server refuses to start if a modifier names something unknown, or if it could never change anything.

### Research

A research looks like this one. It is studied in any finished building of the type `studiedAt`, one at a time in each:

```json
{
  "id": "beekeeping",
  "name": "Beekeeping",
  "description": "Bees that stay at home.",
  "icon": "book",
  "studiedAt": "workshop",
  "requires": ["basicTools"],
  "cost": { "food": 50 },
  "researchSeconds": 120,
  "researchers": 2,
  "modifiers": [{ "attribute": "production", "resource": "food", "percent": 10 }]
}
```

- `researchers` are the free people that it occupies until it is finished.
- What it allows is not here: each level of a building says in its own `requires` which research it needs.
- `modifiers` are what the player gains. Without them, it only serves as a requirement.
- `icon` is the name of an icon of `web/src/ui/research/ResearchIcon.tsx`: `hammer`, `wheat`, `axe`, `saw`, `chest`, `tower` or
  `book`. Without it, a research shows a scroll.
- The server refuses to start if something can never be studied, for example because two of them need each other.

### Items

An item looks like this one:

```json
{
  "id": "hammer",
  "name": "Hammer",
  "description": "Everything looks like a nail.",
  "model": "axe",
  "madeAt": "workshop",
  "requires": ["carpentry"],
  "cost": { "wood": 20, "food": 5 },
  "craftSeconds": 120,
  "crafters": 1
}
```

- `madeAt` is the id of any building of `buildings.json`. All the finished ones of that type can make it, without changing anything else.
- `cost` is what each one costs. The player pays for all of them when they ask for them.
- `crafters` are the free people that it occupies until the last one is made. A building makes one order at a time, and it
  can study something meanwhile.
- `requires` is a list of ids of `research.json`.
- `model` is the name of a model of `web/src/map/items/itemModels.ts`: `axe`, `sickle`, `shovel`, `pickaxe`, `spear`, `sword`, `bow`
  or `shield`. Its picture is drawn from it. Without it, an item shows a crate.
- `modifiers` are only for what people can hold: `[{ "attribute": "performance", "skill": "farming", "percent": 25 }]` makes whoever
  holds it do 25 % more in that skill.
- `skill` is what the crafters practise. The better they are, the less each item takes. A research can have it too.

### People

In `skills.json`, each level has the `minutes` of practice that it takes, counted from the beginning, and its `modifiers`.
The first one needs 0. `work` in a building has a `skill`: its workers practise it, and with 20 % more in all of them, the building
makes 20 % more. What the level and the tool of a person give is added up.

A training looks like this one:

```json
{
  "id": "farmingPractice",
  "name": "Farming for apprentices",
  "skill": "farming",
  "fromLevel": 2,
  "toLevel": 3,
  "taughtAt": "farm",
  "cost": { "food": 60 },
  "trainingSeconds": 900,
  "places": 3
}
```

- `fromLevel` is the level that a person needs to begin, and `toLevel` the one that they have at the end. The first level is 1.
- The level that the building needs is in the `unlocks` of its `levels`, in `buildings.json`.
- `cost` is for each person, and `places` is how many can be in it at once in each building.
- Optional: `description`, `requires`, `cost` and `fromLevel`, which is 1 without it.

### A new building

A new building that makes a new resource only needs these files. First, the resource in `resources.json`:

```json
{ "id": "honey", "name": "Honey", "startingAmount": 0 }
```

And then the building in `buildings.json`:

```json
{
  "id": "apiary",
  "name": "Apiary",
  "model": "workshop",
  "buildable": true,
  "size": { "x": 3, "y": 3 },
  "terrains": ["valley"],
  "storage": { "honey": 50 },
  "work": { "produces": "honey", "maxWorkers": 4, "perMinuteWithOneWorker": 5, "workerExponent": 1 },
  "levels": [
    { "cost": { "wood": 10 }, "buildSeconds": 60 },
    { "cost": { "wood": 40 }, "buildSeconds": 120, "modifiers": [{ "attribute": "production", "percent": 20 }] }
  ]
}
```

The `id` is what the database saves, so changing it takes away the buildings that already exist. The `name` can change at any time.
