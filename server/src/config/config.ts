import { existsSync } from 'node:fs';
import path from 'node:path';

export interface Config {
  host: string;
  port: number;
  mapsDirectory: string;
  /** Folder of the JSON files with the numbers of the game. */
  rulesDirectory: string;
  /** Name of the folder inside `mapsDirectory` that holds the map to play. */
  mapId: string;
  databaseUrl: string;
  /** Whether browsers only send the session cookie over HTTPS. */
  secureCookies: boolean;
}

/** The database of `compose.yaml`. */
const DEVELOPMENT_DATABASE_URL = 'postgresql://postgres:postgres@localhost:5432/age_of_kings';

export function loadConfig(env: NodeJS.ProcessEnv = readEnvironment()): Config {
  const port = Number(env.PORT ?? 3100);
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error(`PORT must be a number between 0 and 65535, got "${env.PORT}"`);
  }

  const inProduction = env.NODE_ENV === 'production';
  if (inProduction && !env.DATABASE_URL) {
    throw new Error('DATABASE_URL is required in production');
  }

  return {
    host: env.HOST ?? '127.0.0.1',
    port,
    mapsDirectory: path.resolve(import.meta.dirname, '../../maps'),
    rulesDirectory: path.resolve(import.meta.dirname, '../../rules'),
    mapId: env.MAP_ID ?? 'map1',
    databaseUrl: env.DATABASE_URL ?? DEVELOPMENT_DATABASE_URL,
    secureCookies: inProduction,
  };
}

/** The variables of the system, plus those of `server/.env` that the system does not set. */
function readEnvironment(): NodeJS.ProcessEnv {
  const file = path.resolve(import.meta.dirname, '../../.env');
  if (existsSync(file)) process.loadEnvFile(file);
  return process.env;
}
