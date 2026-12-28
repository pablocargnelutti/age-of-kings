import type { BuildingType } from '../../buildings/types/buildingTypes.ts';
import type { CityRules } from '../../cities/types/cityTypes.ts';
import type { ItemType } from '../../items/types/itemTypes.ts';
import type { GameMap } from '../../map/GameMap.ts';
import type { ResearchType } from '../../research/types/researchTypes.ts';
import type { ResourceType } from '../../resources/types/resourceTypes.ts';

/** The numbers of the game, as the files of `rules/` describe them. */
export interface GameRules {
  buildingTypes: BuildingType[];
  resources: ResourceType[];
  researchTypes: ResearchType[];
  itemTypes: ItemType[];
  cities: CityRules;
}

/** What does not change while the server is running. */
export interface World {
  map: GameMap;
  rules: GameRules;
}
