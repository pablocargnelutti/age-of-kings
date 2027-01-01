import type { BuildingType } from '../../buildings/types/buildingTypes.ts';
import type { CityRules } from '../../cities/types/cityTypes.ts';
import type { ItemType } from '../../items/types/itemTypes.ts';
import type { GameMap } from '../../map/GameMap.ts';
import type { AttributeType } from '../../modifiers/types/modifierTypes.ts';
import type { SkillRules } from '../../people/types/peopleTypes.ts';
import type { ResearchType } from '../../research/types/researchTypes.ts';
import type { ResourceType } from '../../resources/types/resourceTypes.ts';
import type { TrainingType } from '../../training/types/trainingTypes.ts';

/** The numbers of the game, as the files of `rules/` describe them. */
export interface GameRules {
  buildingTypes: BuildingType[];
  resources: ResourceType[];
  researchTypes: ResearchType[];
  itemTypes: ItemType[];
  cities: CityRules;
  skills: SkillRules;
  trainingTypes: TrainingType[];
  /** The ones that are not built in. */
  attributeTypes: AttributeType[];
  /** The ones that new people can have. */
  names: string[];
}

/** What does not change while the server is running. */
export interface World {
  map: GameMap;
  rules: GameRules;
}
