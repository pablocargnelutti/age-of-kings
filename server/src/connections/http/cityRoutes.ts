import type { FastifyInstance } from 'fastify';
import type { CitiesSummary, CityEconomy } from '../../game/cities/types/cityTypes.ts';
import type { GameRoutesOptions } from './gameRoutes.ts';

export async function cityRoutes(server: FastifyInstance, { game: { cities }, database }: GameRoutesOptions) {
  server.get('/cities', async (): Promise<CitiesSummary> => cities.getSummary(database));

  // Repeating it changes nothing: only the first time creates the city.
  server.put('/cities/mine', async (request, reply) => {
    await cities.settle(database, request.player);
    return reply.code(204).send();
  });

  server.get(
    '/cities/mine/economy',
    async (request): Promise<CityEconomy> => cities.getEconomy(database, request.player),
  );
}
