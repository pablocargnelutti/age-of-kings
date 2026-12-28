import type { FastifyInstance } from 'fastify';
import type { CityEconomy } from '../../game/cities/types/cityTypes.ts';
import { type BuildingParams, buildingParamsSchema, type GameRoutesOptions } from './gameRoutes.ts';

const makeBodySchema = {
  type: 'object',
  properties: { item: { type: 'string' }, amount: { type: 'integer', minimum: 1, maximum: 1000 } },
  required: ['item', 'amount'],
};

export async function itemRoutes(server: FastifyInstance, { game: { items }, database }: GameRoutesOptions) {
  server.post<{ Params: BuildingParams; Body: { item: string; amount: number } }>(
    '/cities/mine/buildings/:buildingId/items',
    { schema: { params: buildingParamsSchema, body: makeBodySchema } },
    async (request): Promise<CityEconomy> =>
      items.make(database, request.player, request.params.buildingId, request.body.item, request.body.amount),
  );

  server.delete<{ Params: BuildingParams }>(
    '/cities/mine/buildings/:buildingId/items',
    { schema: { params: buildingParamsSchema } },
    async (request): Promise<CityEconomy> => items.cancel(database, request.player, request.params.buildingId),
  );
}
