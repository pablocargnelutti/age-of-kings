import type { Building, BuildingType, GapRules } from '../../buildings/types/buildingTypes.ts';
import type { CraftPlace, ItemStock, ItemType } from '../../items/types/itemTypes.ts';
import type { MapPlace } from '../../map/types/mapTypes.ts';
import type { Workplace } from '../../people/types/peopleTypes.ts';
import type { ResearchType, StudyPlace } from '../../research/types/researchTypes.ts';
import type { ResourceType, StockItem } from '../../resources/types/resourceTypes.ts';

/** The numbers of `rules/cities.json`. */
export interface CityRules extends GapRules {
  /** The building that every city has from the beginning, on its center. */
  firstBuilding: BuildingType;
  /** Tiles between the center of a new city and the center of any other. */
  minDistanceBetweenCities: number;
  /** Everybody who lives in a city. For now, it does not change. */
  people: number;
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
  /** The ones who neither work, nor study, nor make items. */
  freePeople: number;
  stock: StockItem[];
  /** The finished buildings where people can work. */
  workplaces: Workplace[];
  /** The finished buildings where something can be studied. */
  studyPlaces: StudyPlace[];
  /** How many finished items the city has of each type, also of the ones it has none of. */
  items: ItemStock[];
  /** The finished buildings where items can be made. */
  craftPlaces: CraftPlace[];
  /** Ids of the research that the player has finished. */
  researched: string[];
  /** Every type of building with what the player has gained with their research until now. */
  buildingTypes: BuildingType[];
  /** Until the next building, research or item is finished, which changes the rest, or `null` if there is none. */
  secondsToNextChange: number | null;
}

export interface CitiesSummary {
  /** As the rules describe them. The ones of each player are in their `CityEconomy`. */
  buildingTypes: BuildingType[];
  researchTypes: ResearchType[];
  resources: ResourceType[];
  itemTypes: ItemType[];
  gapRules: GapRules;
  /** Id of the type that every city has on its center. It cannot be demolished. */
  firstBuilding: string;
  cities: City[];
}

export type CityProblem = 'worldFull' | 'noCity';
