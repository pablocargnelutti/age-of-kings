import { improve, improveAmounts, selectModifiers } from '../../modifiers/logic/modifiers.ts';
import type { TimedModifier } from '../../modifiers/types/modifierTypes.ts';
import type { ResearchType } from '../types/researchTypes.ts';

/**
 * A research with everything that its city has gained until a moment. With `buildingId`, also with what only that
 * building has. It is the only place that applies modifiers to `rules/research.json`.
 */
export function improveResearch(type: ResearchType, modifiers: TimedModifier[], at: Date, buildingId?: string): ResearchType {
  const active = selectModifiers(modifiers, { research: type.id, building: type.studiedAt, buildingId, tags: [] }, at);
  return {
    ...type,
    cost: improveAmounts(type.cost, active, 'researchCost'),
    researchSeconds: Math.round(improve(type.researchSeconds, active, 'researchTime')),
  };
}
