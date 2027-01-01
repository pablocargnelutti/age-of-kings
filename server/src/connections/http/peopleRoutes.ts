import type { FastifyInstance } from 'fastify';
import type { CityEconomy } from '../../game/cities/types/cityTypes.ts';
import {
  type BuildingParams,
  buildingParamsSchema,
  type GameRoutesOptions,
  type PersonParams,
  personParamsSchema,
} from './gameRoutes.ts';

const workersBodySchema = {
  type: 'object',
  // The biggest number that the database keeps.
  properties: { workers: { type: 'integer', minimum: 0, maximum: 2_147_483_647 } },
  required: ['workers'],
};

const workBodySchema = {
  type: 'object',
  properties: { buildingId: { type: ['string', 'null'], format: 'uuid' } },
  required: ['buildingId'],
};

const toolBodySchema = {
  type: 'object',
  properties: { item: { type: ['string', 'null'] } },
  required: ['item'],
};

export async function peopleRoutes(server: FastifyInstance, { game: { people }, database }: GameRoutesOptions) {
  server.put<{ Params: BuildingParams; Body: { workers: number } }>(
    '/cities/mine/buildings/:buildingId/workers',
    { schema: { params: buildingParamsSchema, body: workersBodySchema } },
    async (request): Promise<CityEconomy> =>
      people.assignWorkers(database, request.player, request.params.buildingId, request.body.workers),
  );

  server.put<{ Params: PersonParams; Body: { buildingId: string | null } }>(
    '/cities/mine/people/:personId/work',
    { schema: { params: personParamsSchema, body: workBodySchema } },
    async (request): Promise<CityEconomy> =>
      people.assignPerson(database, request.player, request.params.personId, request.body.buildingId),
  );

  server.put<{ Params: PersonParams; Body: { item: string | null } }>(
    '/cities/mine/people/:personId/tool',
    { schema: { params: personParamsSchema, body: toolBodySchema } },
    async (request): Promise<CityEconomy> =>
      people.giveTool(database, request.player, request.params.personId, request.body.item),
  );
}
