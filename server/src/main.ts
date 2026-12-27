import { loadConfig } from './config/config.ts';
import { createHttpServer } from './connections/http/httpServer.ts';
import { openDatabase } from './database/database.ts';
import { loadMap } from './game/map/mapLoader.ts';

const config = loadConfig();
const map = await loadMap(config.mapsDirectory, config.mapId);
const database = await openDatabase(config.databaseUrl);
const server = createHttpServer({ map, database, secureCookies: config.secureCookies, logger: true });

server.log.info(`Loaded map "${map.id}" (${map.width} x ${map.height} tiles)`);
await server.listen({ host: config.host, port: config.port });
