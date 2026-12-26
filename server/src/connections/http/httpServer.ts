import compress from '@fastify/compress';
import Fastify from 'fastify';
import type { GameMap } from '../../game/map/GameMap.ts';
import { mapRoutes } from './mapRoutes.ts';

export interface HttpServerOptions {
  map: GameMap;
  logger?: boolean;
}

export function createHttpServer({ map, logger = false }: HttpServerOptions) {
  const server = Fastify({ logger });

  server.register(compress);
  server.register(mapRoutes, { prefix: '/api/map', map });

  return server;
}
