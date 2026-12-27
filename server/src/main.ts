import path from 'node:path';
import { loadConfig } from './config/config.ts';
import { createHttpServer } from './connections/http/httpServer.ts';
import { openDatabase } from './database/database.ts';
import { Cities } from './game/cities/Cities.ts';
import { readBuildingTypes, readCityRules, readResourceTypes } from './game/cities/cityFiles.ts';
import { loadMap } from './game/map/mapLoader.ts';
import { readResearchTypes } from './game/research/researchFiles.ts';

const config = loadConfig();
const map = await loadMap(config.mapsDirectory, config.mapId);
const buildingTypes = await readBuildingTypes(path.join(config.rulesDirectory, 'buildings.json'));
const resources = await readResourceTypes(path.join(config.rulesDirectory, 'resources.json'));
const cityRules = await readCityRules(path.join(config.rulesDirectory, 'cities.json'), buildingTypes);
const researchTypes = await readResearchTypes(path.join(config.rulesDirectory, 'research.json'));
const cities = new Cities(map, buildingTypes, resources, cityRules, researchTypes);
const database = await openDatabase(config.databaseUrl);
const server = createHttpServer({ map, cities, database, secureCookies: config.secureCookies, logger: true });

server.log.info(`Loaded map "${map.id}" (${map.width} x ${map.height} tiles, ${map.starts.length} places to start)`);
await server.listen({ host: config.host, port: config.port });
