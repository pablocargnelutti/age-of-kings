import type { GameProblem } from '../../api/gameProblems.ts';

/** Why the server rejected something. `noAnswer` is when the server did not say. */
export const GAME_PROBLEMS: Record<GameProblem | 'noAnswer', string> = {
  outsideMap: 'Outside the map',
  wrongTerrain: 'It cannot be built on this terrain',
  resourceInTheWay: 'There is a resource in the way',
  tooClose: 'Too close to another building',
  tooFar: 'Too far from your buildings',
  tooFarFromCenter: 'Too far from the center of your city',
  nothingToGather: 'There is nothing to gather nearby',
  notEnoughResources: 'You do not have enough resources',
  cannotWorkThere: 'Nobody can work there yet',
  tooManyWorkers: 'There is no room for more workers',
  notEnoughPeople: 'You have no more free people',
  researchMissing: 'You have to finish other research first',
  cannotStudyThere: 'It cannot be studied there',
  alreadyStudying: 'Something else is being studied there',
  alreadyResearched: 'You have already started this research',
  notStudying: 'Nothing is being studied there',
  cannotBuildType: 'This building cannot be built',
  buildingNotFound: 'This building is no longer there',
  cannotDemolish: 'The center of the city cannot be demolished',
  noCity: 'You have no city yet',
  worldFull: 'This world is full',
  noAnswer: 'The server did not answer. Try again',
};
