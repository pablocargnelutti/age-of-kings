import type { CityProblem } from '../api/cityApi.ts';

const BUILDING_NAMES: Record<string, string> = {
  townCenter: 'Town center',
  house: 'House',
  workshop: 'Workshop',
  farm: 'Farm',
  watchtower: 'Watchtower',
};

/** A type without a name shows its id. */
export function buildingName(typeId: string): string {
  return BUILDING_NAMES[typeId] ?? typeId;
}

/** Why a building cannot be built. `noAnswer` is when the server did not say. */
export const BUILD_PROBLEMS: Record<CityProblem | 'noAnswer', string> = {
  outsideMap: 'Outside the map',
  wrongTerrain: 'It cannot be built on this terrain',
  resourceInTheWay: 'There is a resource in the way',
  tooClose: 'Too close to another building',
  tooFar: 'Too far from your buildings',
  cannotBuildType: 'This building cannot be built',
  noCity: 'You have no city yet',
  worldFull: 'This world is full',
  noAnswer: 'The server did not answer. Try again',
};
