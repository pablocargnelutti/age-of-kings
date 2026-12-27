import type { MapPlace } from '../map/mapTypes.ts';
import type { ResearchType } from '../research/researchTypes.ts';

/** How much there is of each resource, by its id. The ids are the ones of `rules/resources.json`. */
export type Amounts = Record<string, number>;

/** A resource that cities keep, as `rules/resources.json` describes it. What the map has is another list. */
export interface ResourceType {
  id: string;
  /** What players read. */
  name: string;
  /** Name of an icon of the web client, which has another one for the resources without it. */
  icon?: string;
  /** What a new city has. */
  startingAmount: number;
}

/** What people do in a building. */
export interface Work {
  /** Id of the resource that it adds to the stock of the city. */
  produces: string;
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
  /** Everybody who lives in a city. For now, it does not change. */
  people: number;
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

export interface City extends MapPlace {
  id: string;
  playerId: string;
  playerName: string;
  buildings: Building[];
}

/** The people and the resources of a city. Only its player can see them. */
export interface CityEconomy {
  people: number;
  /** The ones who neither work nor study. */
  freePeople: number;
  stock: StockItem[];
  /** The finished buildings where people can work. */
  workplaces: Workplace[];
  /** The finished buildings where something can be studied. */
  studyPlaces: StudyPlace[];
  /** Ids of the research that the player has finished. */
  researched: string[];
  /** Every type of building with what the player has gained with their research until now. */
  buildingTypes: BuildingType[];
  /** Until the next building or research is finished, which changes the rest, or `null` if there is none. */
  secondsToNextChange: number | null;
}

export interface StockItem {
  /** Id of the resource. */
  resource: string;
  amount: number;
  capacity: number;
  /** While there is room for it. */
  perMinute: number;
}

export interface Workplace {
  buildingId: string;
  /** Id of the resource. */
  produces: string;
  workers: number;
  maxWorkers: number;
  perMinute: number;
}

export interface StudyPlace {
  buildingId: string;
  /** Id of its `BuildingType`, which says what can be studied there. */
  buildingType: string;
  /** What is being studied now. */
  current: { research: string; secondsLeft: number } | null;
}

export interface CitiesSummary {
  /** As the rules describe them. The ones of each player are in their `CityEconomy`. */
  buildingTypes: BuildingType[];
  researchTypes: ResearchType[];
  resources: ResourceType[];
  gapRules: GapRules;
  /** Id of the type that every city has on its center. It cannot be demolished. */
  firstBuilding: string;
  cities: City[];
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

export type CityProblem =
  | 'worldFull'
  | 'noCity'
  | 'cannotBuildType'
  | 'notEnoughResources'
  | 'buildingNotFound'
  | 'cannotDemolish'
  | 'cannotWorkThere'
  | 'tooManyWorkers'
  | 'notEnoughPeople'
  | 'researchMissing'
  | 'cannotStudyThere'
  | 'alreadyStudying'
  | 'alreadyResearched'
  | 'notStudying'
  | SpotProblem;
