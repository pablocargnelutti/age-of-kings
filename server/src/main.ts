import { loadConfig } from './config/config.ts';
import { createHttpServer } from './connections/http/httpServer.ts';
import { openDatabase } from './database/database.ts';
import { Game } from './game/Game.ts';
import { loadMap } from './game/map/GameMap.ts';
import { readGameRules } from './game/rules/gameRules.ts';

const config = loadConfig();
const map = await loadMap(config.mapsDirectory, config.mapId);
const game = new Game(map, await readGameRules(config.rulesDirectory));
const database = await openDatabase(config.databaseUrl);
const server = createHttpServer({ game, database, secureCookies: config.secureCookies, logger: true });

server.log.info(`Loaded map "${map.id}" (${map.width} x ${map.height} tiles, ${map.starts.length} places to start)`);
await server.listen({ host: config.host, port: config.port });
