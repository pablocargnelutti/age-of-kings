import type { UpgradeState } from '../../buildings/types/buildingTypes.ts';
import type { CraftOrder, ItemAmounts } from '../../items/types/itemTypes.ts';
import type { MapPlace } from '../../map/types/mapTypes.ts';
import type { TimedModifier } from '../../modifiers/types/modifierTypes.ts';
import type { Person } from '../../people/types/peopleTypes.ts';
import type { PlayerResearch } from '../../research/types/researchTypes.ts';
import type { Amounts, StockBuilding } from '../../resources/types/resourceTypes.ts';

/** The city of a player at a moment, with its stock and the experience of its people already counted. It never leaves the server. */
export interface CityState extends MapPlace {
  id: string;
  stock: Amounts;
  /** The moment that `stock` and `people` are from. */
  countedAt: Date;
  buildings: CityBuilding[];
  people: Person[];
  /** What its player has studied, also what is not finished yet. */
  research: PlayerResearch[];
  /** What its research and the levels of its buildings change, also what is not finished yet. */
  modifiers: TimedModifier[];
  /** The finished items, without the ones of `orders`. */
  items: ItemAmounts;
  /** What its buildings are making, also what is already finished but still not in `items`. */
  orders: CraftOrder[];
}

export interface CityBuilding extends StockBuilding, UpgradeState {
  workerLimit: number;
}
