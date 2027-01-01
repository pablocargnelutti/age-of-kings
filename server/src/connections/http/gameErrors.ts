import type { FastifyInstance } from 'fastify';
import { GameError, type GameProblem } from '../../game/GameError.ts';
import type { GameProblemAnswer } from './gameTypes.ts';

const PROBLEM_STATUS: Record<GameProblem, number> = {
  // cities
  worldFull: 409,
  noCity: 409,
  // buildings
  cannotBuildType: 400,
  buildingNotFound: 404,
  cannotDemolish: 409,
  cannotUpgrade: 409,
  alreadyUpgrading: 409,
  notUpgrading: 409,
  outsideMap: 400,
  wrongTerrain: 409,
  resourceInTheWay: 409,
  nothingToGather: 409,
  tooClose: 409,
  tooFar: 409,
  tooFarFromCenter: 409,
  // resources
  notEnoughResources: 409,
  // people
  cannotWorkThere: 409,
  tooManyWorkers: 409,
  notEnoughPeople: 409,
  personNotFound: 404,
  personBusy: 409,
  notATool: 409,
  noToolLeft: 409,
  // research
  researchMissing: 409,
  cannotStudyThere: 409,
  alreadyStudying: 409,
  alreadyResearched: 409,
  notStudying: 409,
  // items
  cannotMakeThere: 409,
  alreadyMaking: 409,
  notMaking: 409,
  // training
  cannotTrainThere: 409,
  buildingLevelTooLow: 409,
  notSkilledEnough: 409,
  alreadyTrained: 409,
  noPlaceLeft: 409,
  notTraining: 409,
};

/** Makes every route of `server` answer with the problem when the game rejects something. */
export function answerGameErrors(server: FastifyInstance): void {
  server.setErrorHandler((error, _request, reply) => {
    if (!(error instanceof GameError)) throw error;
    const answer: GameProblemAnswer = { problem: error.problem };
    return reply.code(PROBLEM_STATUS[error.problem]).send(answer);
  });
}
