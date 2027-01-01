import { type Amounts, type CityEconomy, type CraftPlace, stockAt } from '../../api/economyApi.ts';
import type { ItemType } from '../../api/itemApi.ts';
import { nameOf } from '../shared/names.ts';
import { GAME_PROBLEMS } from '../shared/problemTexts.ts';

/** What the server accepts in one order. */
const LARGEST_ORDER = 1000;

export function multiplyCost(cost: Amounts, amount: number): Amounts {
  return Object.fromEntries(Object.entries(cost).map(([resource, price]) => [resource, price * amount]));
}

/** How many items the city can pay now. */
export function countAffordable({ cost }: ItemType, economy: CityEconomy, now: number): number {
  const limits = Object.entries(cost)
    .filter(([, price]) => price > 0)
    .map(([resource, price]) => Math.floor(stockAt(economy, resource, now) / price));
  return Math.min(LARGEST_ORDER, ...limits);
}

/** Why an item cannot be made now in a building, or `undefined` if it can. The server checks it again. */
export function findCraftObstacle(
  type: ItemType,
  place: CraftPlace,
  economy: CityEconomy,
  researchTypes: { id: string; name: string }[],
  now: number,
): string | undefined {
  const level = economy.buildings.find(({ buildingId }) => buildingId === place.buildingId)?.level ?? 1;
  if (level < type.buildingLevel) return `Needs level ${type.buildingLevel} of the building`;
  const missing = type.requires.filter((id) => !economy.researched.includes(id));
  if (missing.length > 0) return `Needs ${missing.map((id) => nameOf(researchTypes, id)).join(', ')}`;
  if (place.current) return GAME_PROBLEMS.alreadyMaking;
  if (countAffordable(type, economy, now) < 1) return GAME_PROBLEMS.notEnoughResources;
  if (economy.freePeople < type.crafters) return GAME_PROBLEMS.notEnoughPeople;
  return undefined;
}
