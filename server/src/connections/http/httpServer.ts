import compress from '@fastify/compress';
import cookie from '@fastify/cookie';
import Fastify, { type FastifyInstance } from 'fastify';
import type { PrismaClient } from '../../database/database.ts';
import type { Game } from '../../game/Game.ts';
import { buildingRoutes } from './buildingRoutes.ts';
import { cityRoutes } from './cityRoutes.ts';
import { answerGameErrors } from './gameErrors.ts';
import { itemRoutes } from './itemRoutes.ts';
import { mapRoutes } from './mapRoutes.ts';
import { peopleRoutes } from './peopleRoutes.ts';
import { PlayerSession } from './playerSession.ts';
import { researchRoutes } from './researchRoutes.ts';
import { sessionRoutes } from './sessionRoutes.ts';
import { trainingRoutes } from './trainingRoutes.ts';

export interface HttpServerOptions {
  game: Game;
  database: PrismaClient;
  secureCookies: boolean;
  logger?: boolean;
}

export function createHttpServer({ game, database, secureCookies, logger = false }: HttpServerOptions) {
  const server = Fastify({ logger });
  const session = new PlayerSession(database, secureCookies);

  server.register(compress);
  server.register(cookie);
  server.register(sessionRoutes, { prefix: '/api', database, session });

  // Everything about the game goes in here, where only players who signed in can enter.
  server.register(async (players: FastifyInstance) => {
    session.requirePlayer(players);
    answerGameErrors(players);
    players.register(mapRoutes, { prefix: '/api/map', map: game.map });
    for (const routes of [cityRoutes, buildingRoutes, peopleRoutes, researchRoutes, itemRoutes, trainingRoutes]) {
      players.register(routes, { prefix: '/api', game, database });
    }
  });

  return server;
}
