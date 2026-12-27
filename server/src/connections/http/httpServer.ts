import compress from '@fastify/compress';
import cookie from '@fastify/cookie';
import Fastify, { type FastifyInstance } from 'fastify';
import type { PrismaClient } from '../../database/database.ts';
import type { GameMap } from '../../game/map/GameMap.ts';
import type { Cities } from '../../game/cities/Cities.ts';
import { cityRoutes } from './cityRoutes.ts';
import { mapRoutes } from './mapRoutes.ts';
import { PlayerSession } from './playerSession.ts';
import { sessionRoutes } from './sessionRoutes.ts';

export interface HttpServerOptions {
  map: GameMap;
  cities: Cities;
  database: PrismaClient;
  secureCookies: boolean;
  logger?: boolean;
}

export function createHttpServer({ map, cities, database, secureCookies, logger = false }: HttpServerOptions) {
  const server = Fastify({ logger });
  const session = new PlayerSession(database, secureCookies);

  server.register(compress);
  server.register(cookie);
  server.register(sessionRoutes, { prefix: '/api', database, session });

  // Everything about the game goes in here, where only players who signed in can enter.
  server.register(async (game: FastifyInstance) => {
    session.requirePlayer(game);
    game.register(mapRoutes, { prefix: '/api/map', map });
    game.register(cityRoutes, { prefix: '/api', cities, database });
  });

  return server;
}
