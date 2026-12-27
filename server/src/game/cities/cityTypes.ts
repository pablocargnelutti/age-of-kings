import type { MapPlace } from '../map/mapTypes.ts';

/** A kind of building, as `rules/buildings.json` describes it. */
export interface BuildingType {
  id: string;
  /** Tiles it takes up. */
  size: { x: number; y: number };
  /** Ids of the terrains where it can stand. */
  terrains: string[];
}

/** The numbers of `rules/cities.json`. */
export interface CityRules {
  /** The building that every city has from the beginning, on its center. */
  firstBuilding: BuildingType;
  /** Tiles between the center of a new city and the center of any other. */
  minDistanceBetweenCities: number;
}

export interface Building {
  id: string;
  /** Id of its `BuildingType`. */
  type: string;
  /** The tile of its corner with the lowest x and y. */
  x: number;
  y: number;
}

export interface City extends MapPlace {
  id: string;
  playerId: string;
  playerName: string;
  buildings: Building[];
}

export interface CitiesSummary {
  buildingTypes: BuildingType[];
  cities: City[];
}

export type CityProblem = 'worldFull';
