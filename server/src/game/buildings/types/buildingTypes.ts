import type { MapPlace } from '../../map/types/mapTypes.ts';
import type { Amounts } from '../../resources/types/resourceTypes.ts';

/** What people do in a building. */
export interface Work {
  /** Id of the resource that it adds to the stock of the city. */
  produces: string;
  /** Id of the skill that its workers practise, and that makes them better at it. */
  skill?: string;
  maxWorkers: number;
  perMinuteWithOneWorker: number;
  /** With 1, all workers add the same. The smaller it is, the less each extra worker adds. */
  workerExponent: number;
  /** Only in buildings that take a resource from the map around them. They need one tile of it for each worker. */
  gathers?: {
    /** Id of a resource of the map. */
    mapResource: string;
    /** Tiles from its edges, also diagonally. */
    reach: number;
  };
}

/** What it takes to give a building one more level. */
export interface Upgrade {
  /** Ids of the research that the player has to finish before. */
  requires: string[];
  cost: Amounts;
  /** Real seconds that it takes, without the effects of research. */
  buildSeconds: number;
}

/** A kind of building, as `rules/buildings.json` describes it. */
export interface BuildingType {
  id: string;
  /** What players read. */
  name: string;
  /** Name of a 3D model of the web client. Several types can share one. */
  model: string;
  /** Whether players can build it. The first building of a city is given, not built. */
  buildable: boolean;
  /** Tiles it takes up, before turning it. */
  size: { x: number; y: number };
  /** Ids of the terrains where it can stand. */
  terrains: string[];
  /** Real seconds that it takes to build, without the effects of research. */
  buildSeconds: number;
  /** Ids of the research that the player has to finish before building it. */
  requires: string[];
  /** What the city pays when it starts to build it. */
  cost: Amounts;
  /** What the city can keep thanks to it. */
  storage: Amounts;
  /** Only in buildings where people work. */
  work?: Work;
  /**
   * Only in buildings that can stand away from the others: tiles from the center of the city to their middle.
   * The city does not grow from them.
   */
  maxDistanceFromCenter?: number;
  /** How to reach each level after the first one: 2, 3... Without any, it only has one. */
  upgrades: Upgrade[];
}

/** How far a new building has to be from the others, in free tiles between their edges, also diagonally. */
export interface GapRules {
  /** To any other building. */
  minGapBetweenBuildings: number;
  /** To the closest building of the same city. */
  maxGapBetweenBuildings: number;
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
  /** What its whole construction takes, or took. */
  buildSeconds: number;
}

/** A building as the database keeps it. */
export interface SavedBuilding extends BuildingRequest {
  id: string;
  createdAt: Date;
  finishedAt: Date;
}

/** The level of a building as the database keeps it. */
export interface UpgradeState {
  /** The one that it has, or the one that it is being upgraded to. */
  level: number;
  upgradeStartedAt: Date | null;
  upgradeFinishedAt: Date | null;
}

/** What the player sees of the level of a finished building. */
export interface FinishedBuilding {
  buildingId: string;
  /** Id of its `BuildingType`. */
  buildingType: string;
  level: number;
  /** While it is being upgraded to the next level. */
  upgrade: { secondsLeft: number; totalSeconds: number } | null;
}

/** The tiles that a building covers. */
export interface Footprint extends MapPlace {
  width: number;
  height: number;
}

/** The land that a building takes up, and whose it is. */
export interface PlacedFootprint extends Footprint {
  cityId: string;
  type: BuildingType;
}

/** Why a building cannot stand on a spot. */
export type SpotProblem =
  | 'outsideMap'
  | 'wrongTerrain'
  | 'resourceInTheWay'
  | 'nothingToGather'
  | 'tooClose'
  | 'tooFar'
  | 'tooFarFromCenter';

/** Why something about a building cannot be done. */
export type BuildingProblem =
  | 'cannotBuildType'
  | 'buildingNotFound'
  | 'cannotDemolish'
  | 'cannotUpgrade'
  | 'alreadyUpgrading'
  | 'notUpgrading'
  | SpotProblem;
