import type { FastifyInstance } from 'fastify';
import type { CityEconomy } from '../../game/cities/types/cityTypes.ts';
import {
  type BuildingParams,
  buildingParamsSchema,
  type GameRoutesOptions,
  type PersonParams,
  personParamsSchema,
} from './gameRoutes.ts';

const trainingBodySchema = {
  type: 'object',
  properties: { training: { type: 'string' }, personId: { type: 'string', format: 'uuid' } },
  required: ['training', 'personId'],
};

export async function trainingRoutes(server: FastifyInstance, { game: { training }, database }: GameRoutesOptions) {
  server.post<{ Params: BuildingParams; Body: { training: string; personId: string } }>(
    '/cities/mine/buildings/:buildingId/training',
    { schema: { params: buildingParamsSchema, body: trainingBodySchema } },
    async ({ player, params, body }): Promise<CityEconomy> =>
      training.start(database, player, params.buildingId, body.training, body.personId),
  );

  server.delete<{ Params: PersonParams }>(
    '/cities/mine/people/:personId/training',
    { schema: { params: personParamsSchema } },
    async (request): Promise<CityEconomy> => training.cancel(database, request.player, request.params.personId),
  );
}
