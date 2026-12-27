# Age of Kings

An online multiplayer strategy game played in the browser.

- `server/`: Node.js server. It owns the map and the rules of the game.
- `web/`: browser client, with Vite and React. three.js draws the map.

[docs/architecture.md](docs/architecture.md), in Spanish, says where each part of the code goes and why. Read it before adding code.

## Run the game

Requires Node.js 22.18 or newer, which runs TypeScript without a build step. To start the server and the web client together:

```sh
node start.mjs
```

The first time, it also installs the dependencies. Ctrl+C stops both.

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

Then open http://localhost:5173. Controls of the map:

- Drag to move it, and use the wheel or two fingers to zoom.
- Turn it a quarter with the two round arrows, or with the keys Q and E.
- Tap a tile to see what it is. Tiles that nobody can cross do not answer.
- Tap the minimap to go to that place. Its white frame is what the screen shows.

The server listens on http://127.0.0.1:3000 and plays `map1`. Set `MAP_ID`, `HOST` or `PORT` to change that,
for example `MAP_ID=map2 npm run dev`.

| Request | Answer |
|---|---|
| `GET /api/map` | Name, size, terrains, passabilities and resources of the map |
| `GET /api/map/overview` | Terrain and passability of the whole map, reduced to 256 tiles per side at most |
| `GET /api/map/chunks/:chunkX/:chunkY` | Terrain, passability, resources and elevation of 50 x 50 tiles |

In both folders, `npm test` runs the tests and `npm run typecheck` checks the types.

## Server folders

```
server/
  src/
    main.ts        Starts everything
    config/        Settings
    connections/   How clients talk to the server. No game rules here
    game/          Rules and state of the game. Knows nothing about connections
      map/
    users/         Accounts and sessions
  maps/            One folder per map
  test/
```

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
| `GroundShape.ts` | Shape of the ground: hills, and mountains on the `mountain` tiles |
| `MountainRelief.ts` | The relief of real mountains, carved in big planes |
| `brushTextures.ts` | Brush strokes that give everything its painted look |
| `groundMaterial.ts` | Colors of the ground, and where there is grass, bare earth, rock, snow or sand |
| `Water.ts` | Colors of the water, its net of light and its foam |
| `Sun.ts` | Sunlight and shadows |
| `resourceMeshes.ts` | Where trees and rocks go, and their material |
| `natureModels.ts` | Shape and colors of trees and rocks |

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
