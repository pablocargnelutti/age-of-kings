import type { FastifyInstance } from 'fastify';
import type { PrismaClient } from '../../database/database.ts';
import { CityError, type Cities } from '../../game/cities/Cities.ts';
import type { Building, BuildingRequest, CitiesSummary, CityEconomy, CityProblem } from '../../game/cities/cityTypes.ts';
import type { CityProblemAnswer } from './cityAnswers.ts';

const PROBLEM_STATUS: Record<CityProblem, number> = {
  worldFull: 409,
  noCity: 409,
  cannotBuildType: 400,
  notEnoughResources: 409,
  buildingNotFound: 404,
  cannotDemolish: 409,
  cannotWorkThere: 409,
  tooManyWorkers: 409,
  notEnoughPeople: 409,
  researchMissing: 409,
  cannotStudyThere: 409,
  alreadyStudying: 409,
  alreadyResearched: 409,
  notStudying: 409,
  outsideMap: 400,
  wrongTerrain: 409,
  resourceInTheWay: 409,
  tooClose: 409,
  tooFar: 409,
  tooFarFromCenter: 409,
  nothingToGather: 409,
};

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

const buildingParamsSchema = {
  type: 'object',
  properties: { buildingId: { type: 'string', format: 'uuid' } },
  required: ['buildingId'],
};

const workersBodySchema = {
  type: 'object',
  // The biggest number that the database keeps.
  properties: { workers: { type: 'integer', minimum: 0, maximum: 2_147_483_647 } },
  required: ['workers'],
};

const researchBodySchema = {
  type: 'object',
  properties: { research: { type: 'string' } },
  required: ['research'],
};

export interface CityRoutesOptions {
  cities: Cities;
  database: PrismaClient;
}

export async function cityRoutes(server: FastifyInstance, { cities, database }: CityRoutesOptions) {
  server.setErrorHandler((error, _request, reply) => {
    if (!(error instanceof CityError)) throw error;
    const answer: CityProblemAnswer = { problem: error.problem };
    return reply.code(PROBLEM_STATUS[error.problem]).send(answer);
  });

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

  server.post<{ Body: BuildingRequest }>(
    '/cities/mine/buildings',
    { schema: { body: buildingBodySchema } },
    async (request, reply): Promise<Building> => {
      const building = await cities.build(database, request.player, request.body);
      reply.code(201);
      return building;
    },
  );

  server.delete<{ Params: { buildingId: string } }>(
    '/cities/mine/buildings/:buildingId',
    { schema: { params: buildingParamsSchema } },
    async (request, reply) => {
      await cities.demolish(database, request.player, request.params.buildingId);
      return reply.code(204).send();
    },
  );

  server.put<{ Params: { buildingId: string }; Body: { workers: number } }>(
    '/cities/mine/buildings/:buildingId/workers',
    { schema: { params: buildingParamsSchema, body: workersBodySchema } },
    async (request): Promise<CityEconomy> =>
      cities.assignWorkers(database, request.player, request.params.buildingId, request.body.workers),
  );

  server.post<{ Params: { buildingId: string }; Body: { research: string } }>(
    '/cities/mine/buildings/:buildingId/research',
    { schema: { params: buildingParamsSchema, body: researchBodySchema } },
    async (request): Promise<CityEconomy> =>
      cities.startResearch(database, request.player, request.params.buildingId, request.body.research),
  );

  server.delete<{ Params: { buildingId: string } }>(
    '/cities/mine/buildings/:buildingId/research',
    { schema: { params: buildingParamsSchema } },
    async (request): Promise<CityEconomy> =>
      cities.cancelResearch(database, request.player, request.params.buildingId),
  );
}
