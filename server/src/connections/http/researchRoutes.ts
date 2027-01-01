import type { FastifyInstance } from 'fastify';
import type { CityEconomy } from '../../game/cities/types/cityTypes.ts';
import { type BuildingParams, buildingParamsSchema, type GameRoutesOptions } from './gameRoutes.ts';

const researchBodySchema = {
  type: 'object',
  properties: { research: { type: 'string' } },
  required: ['research'],
};

export async function researchRoutes(server: FastifyInstance, { game: { research }, database }: GameRoutesOptions) {
  server.post<{ Params: BuildingParams; Body: { research: string } }>(
    '/cities/mine/buildings/:buildingId/research',
    { schema: { params: buildingParamsSchema, body: researchBodySchema } },
    async (request): Promise<CityEconomy> =>
      research.start(database, request.player, request.params.buildingId, request.body.research),
  );

  server.delete<{ Params: BuildingParams }>(
    '/cities/mine/buildings/:buildingId/research',
    { schema: { params: buildingParamsSchema } },
    async (request): Promise<CityEconomy> =>
      research.cancel(database, request.player, request.params.buildingId),
  );
}
