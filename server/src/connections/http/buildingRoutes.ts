import type { FastifyInstance } from 'fastify';
import type { Building, BuildingRequest } from '../../game/buildings/types/buildingTypes.ts';
import { type BuildingParams, buildingParamsSchema, type GameRoutesOptions } from './gameRoutes.ts';

const buildingBodySchema = {
  type: 'object',
  properties: {
    type: { type: 'string' },
    x: { type: 'integer' },
    y: { type: 'integer' },
    turn: { type: 'integer', minimum: 0, maximum: 3 },
  },
  required: ['type', 'x', 'y', 'turn'],
};

export async function buildingRoutes(server: FastifyInstance, { game: { buildings }, database }: GameRoutesOptions) {
  server.post<{ Body: BuildingRequest }>(
    '/cities/mine/buildings',
    { schema: { body: buildingBodySchema } },
    async (request, reply): Promise<Building> => {
      const building = await buildings.build(database, request.player, request.body);
      reply.code(201);
      return building;
    },
  );

  server.delete<{ Params: BuildingParams }>(
    '/cities/mine/buildings/:buildingId',
    { schema: { params: buildingParamsSchema } },
    async (request, reply) => {
      await buildings.demolish(database, request.player, request.params.buildingId);
      return reply.code(204).send();
    },
  );
}
