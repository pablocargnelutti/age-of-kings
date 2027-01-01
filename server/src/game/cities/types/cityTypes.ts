import type { Building, BuildingType, FinishedBuilding, GapRules } from '../../buildings/types/buildingTypes.ts';
import type { CraftPlace, ItemStock, ItemType } from '../../items/types/itemTypes.ts';
import type { MapPlace } from '../../map/types/mapTypes.ts';
import type { AttributeType } from '../../modifiers/types/modifierTypes.ts';
import type { PersonSummary, SkillRules, Workplace } from '../../people/types/peopleTypes.ts';
import type { ResearchType, StudyPlace } from '../../research/types/researchTypes.ts';
import type { ResourceType, StockItem } from '../../resources/types/resourceTypes.ts';
import type { TrainingType } from '../../training/types/trainingTypes.ts';

/** The numbers of `rules/cities.json`. */
export interface CityRules extends GapRules {
  /** The building that every city has from the beginning, on its center. */
  firstBuilding: BuildingType;
  /** Tiles between the center of a new city and the center of any other. */
  minDistanceBetweenCities: number;
  /** How many live in a new city. For now, it does not change. */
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
  /** Everybody who lives in the city, by name. */
  people: PersonSummary[];
  /** How many of them neither work, nor study, nor make items, nor are in a training. */
  freePeople: number;
  /** The finished buildings, with their level and what they have gained. */
  buildings: FinishedBuilding[];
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
  /** Every type of building with what the city has gained until now. */
  buildingTypes: BuildingType[];
  /** Every research with what the city has gained until now. The ones of a `StudyPlace` also have what that building gives. */
  researchTypes: ResearchType[];
  /** Until the next building, research, item or training is finished, or somebody reaches a level, which changes the rest, or `null` if there is none. */
  secondsToNextChange: number | null;
}

export interface CitiesSummary {
  /** As the rules describe them. The ones of each player are in their `CityEconomy`. */
  buildingTypes: BuildingType[];
  researchTypes: ResearchType[];
  resources: ResourceType[];
  itemTypes: ItemType[];
  skillRules: SkillRules;
  trainingTypes: TrainingType[];
  attributeTypes: AttributeType[];
  gapRules: GapRules;
  /** Id of the type that every city has on its center. It cannot be demolished. */
  firstBuilding: string;
  cities: City[];
}

export type CityProblem = 'worldFull' | 'noCity';
