import type { FastifyInstance } from 'fastify';
import type { PrismaClient } from '../../database/database.ts';
import { CityError, type Cities } from '../../game/cities/Cities.ts';
import type { CitiesSummary, CityProblem } from '../../game/cities/cityTypes.ts';
import type { CityProblemAnswer } from './cityAnswers.ts';

const PROBLEM_STATUS: Record<CityProblem, number> = {
  worldFull: 409,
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
}
