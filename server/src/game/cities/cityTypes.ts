import type { MapPlace } from '../map/mapTypes.ts';

/** A kind of building, as `rules/buildings.json` describes it. */
export interface BuildingType {
  id: string;
  /** Whether players can build it. The first building of a city is given, not built. */
  buildable: boolean;
  /** Tiles it takes up, before turning it. */
  size: { x: number; y: number };
  /** Ids of the terrains where it can stand. */
  terrains: string[];
  /** Real seconds that it takes to build. */
  buildSeconds: number;
}

/** How far a new building has to be from the others, in free tiles between their edges, also diagonally. */
export interface GapRules {
  /** To any other building. */
  minGapBetweenBuildings: number;
  /** To the closest building of the same city. */
  maxGapBetweenBuildings: number;
}

/** The numbers of `rules/cities.json`. */
export interface CityRules extends GapRules {
  /** The building that every city has from the beginning, on its center. */
  firstBuilding: BuildingType;
  /** Tiles between the center of a new city and the center of any other. */
  minDistanceBetweenCities: number;
}

/** Where a building stands: the tile of its corner with the lowest x and y, and its direction. */
export interface BuildingSpot extends MapPlace {
  /** Quarters of a turn, clockwise seen from above: 0, 1, 2 or 3. */
  turn: number;
}

/** What a player asks for when they build. */
export interface BuildingRequest extends BuildingSpot {
  /** Id of its `BuildingType`. */
  type: string;
}

export interface Building extends BuildingRequest {
  id: string;
  /** Until it is finished. It is 0 when it already is. */
  secondsLeft: number;
}

export interface City extends MapPlace {
  id: string;
  playerId: string;
  playerName: string;
  buildings: Building[];
}

export interface CitiesSummary {
  buildingTypes: BuildingType[];
  gapRules: GapRules;
  /** Id of the type that every city has on its center. It cannot be demolished. */
  firstBuilding: string;
  cities: City[];
}

/** Why a building cannot stand on a spot. */
export type SpotProblem = 'outsideMap' | 'wrongTerrain' | 'resourceInTheWay' | 'tooClose' | 'tooFar';

export type CityProblem = 'worldFull' | 'noCity' | 'cannotBuildType' | 'buildingNotFound' | 'cannotDemolish' | SpotProblem;
