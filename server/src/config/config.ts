import path from 'node:path';

export interface Config {
  host: string;
  port: number;
  mapsDirectory: string;
  /** Name of the folder inside `mapsDirectory` that holds the map to play. */
  mapId: string;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const port = Number(env.PORT ?? 3000);
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error(`PORT must be a number between 0 and 65535, got "${env.PORT}"`);
  }

  return {
    host: env.HOST ?? '127.0.0.1',
    port,
    mapsDirectory: path.resolve(import.meta.dirname, '../../maps'),
    mapId: env.MAP_ID ?? 'map1',
  };
}
