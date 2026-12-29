import { improve, improveAmounts, improveAttributes, selectModifiers } from '../../modifiers/logic/modifiers.ts';
import type { TimedModifier } from '../../modifiers/types/modifierTypes.ts';
import type { ItemType } from '../types/itemTypes.ts';

/**
 * A type of item with everything that its city has gained until a moment. With `buildingId`, making it costs and takes
 * what it does in that building. It is the only place that applies modifiers to `rules/items.json`.
 */
export function improveItem(type: ItemType, modifiers: TimedModifier[], at: Date, buildingId?: string): ItemType {
  const { id, tags, madeAt } = type;
  const making = selectModifiers(modifiers, { item: id, building: madeAt, buildingId, tags }, at);
  // The items of a type are all the same, so what they are does not depend on where they were made.
  const own = selectModifiers(modifiers, { item: id, tags }, at);
  return {
    ...type,
    cost: improveAmounts(type.cost, making, 'craftCost'),
    craftSeconds: Math.max(1, Math.round(improve(type.craftSeconds, making, 'craftTime'))),
    attributes: improveAttributes(type.attributes, own),
  };
}
