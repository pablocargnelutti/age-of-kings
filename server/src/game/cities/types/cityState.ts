import type { CraftOrder, ItemAmounts } from '../../items/types/itemTypes.ts';
import type { MapPlace } from '../../map/types/mapTypes.ts';
import type { PlayerResearch, TimedEffect } from '../../research/types/researchTypes.ts';
import type { Amounts, StockBuilding } from '../../resources/types/resourceTypes.ts';

/** The city of a player at a moment, with its stock already counted. It never leaves the server. */
export interface CityState extends MapPlace {
  id: string;
  stock: Amounts;
  /** The moment that `stock` is from. */
  countedAt: Date;
  buildings: CityBuilding[];
  /** What its player has studied, also what is not finished yet. */
  research: PlayerResearch[];
  effects: TimedEffect[];
  /** The finished items, without the ones of `orders`. */
  items: ItemAmounts;
  /** What its buildings are making, also what is already finished but still not in `items`. */
  orders: CraftOrder[];
}

export interface CityBuilding extends StockBuilding {
  id: string;
  workerLimit: number;
}
