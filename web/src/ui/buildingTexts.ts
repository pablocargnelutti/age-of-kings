import type { CityProblem } from '../api/cityApi.ts';

const BUILDING_NAMES: Record<string, string> = {
  townCenter: 'Town center',
  house: 'House',
  workshop: 'Workshop',
  farm: 'Farm',
  lumberCamp: 'Lumber camp',
  watchtower: 'Watchtower',
};

/** A type without a name shows its id. */
export function buildingName(typeId: string): string {
  return BUILDING_NAMES[typeId] ?? typeId;
}

/** Why something about a building cannot be done. `noAnswer` is when the server did not say. */
export const BUILDING_PROBLEMS: Record<CityProblem | 'noAnswer', string> = {
  outsideMap: 'Outside the map',
  wrongTerrain: 'It cannot be built on this terrain',
  resourceInTheWay: 'There is a resource in the way',
  tooClose: 'Too close to another building',
  tooFar: 'Too far from your buildings',
  tooFarFromCenter: 'Too far from the center of your city',
  nothingToGather: 'There are no trees nearby',
  notEnoughResources: 'You do not have enough resources',
  cannotWorkThere: 'Nobody can work there yet',
  tooManyWorkers: 'There is no room for more workers',
  notEnoughPeople: 'You have no more free people',
  cannotBuildType: 'This building cannot be built',
  buildingNotFound: 'This building is no longer there',
  cannotDemolish: 'The center of the city cannot be demolished',
  noCity: 'You have no city yet',
  worldFull: 'This world is full',
  noAnswer: 'The server did not answer. Try again',
};
