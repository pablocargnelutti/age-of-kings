import { GameError } from '../../GameError.ts';
import type { Amounts } from '../types/resourceTypes.ts';

/** Takes a price out of a stock. It still has to be saved. */
export function pay(stock: Amounts, cost: Amounts): void {
  for (const [resource, price] of Object.entries(cost)) {
    if (stock[resource]! < price) throw new GameError('notEnoughResources');
    stock[resource]! -= price;
  }
}
