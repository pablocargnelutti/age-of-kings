import type { FastifyInstance } from 'fastify';
import type { CityEconomy } from '../../game/cities/types/cityTypes.ts';
import { type BuildingParams, buildingParamsSchema, type GameRoutesOptions } from './gameRoutes.ts';

const workersBodySchema = {
  type: 'object',
  // The biggest number that the database keeps.
  properties: { workers: { type: 'integer', minimum: 0, maximum: 2_147_483_647 } },
  required: ['workers'],
};

export async function peopleRoutes(server: FastifyInstance, { game: { people }, database }: GameRoutesOptions) {
  server.put<{ Params: BuildingParams; Body: { workers: number } }>(
    '/cities/mine/buildings/:buildingId/workers',
    { schema: { params: buildingParamsSchema, body: workersBodySchema } },
    async (request): Promise<CityEconomy> =>
      people.assignWorkers(database, request.player, request.params.buildingId, request.body.workers),
  );
}
