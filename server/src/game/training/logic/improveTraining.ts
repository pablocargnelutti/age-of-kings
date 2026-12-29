import { improve, improveAmounts, selectModifiers } from '../../modifiers/logic/modifiers.ts';
import type { TimedModifier } from '../../modifiers/types/modifierTypes.ts';
import type { TrainingType } from '../types/trainingTypes.ts';

/**
 * A training of a building with everything that it and its city have gained until a moment.
 * It is the only place that applies modifiers to `rules/training.json`.
 */
export function improveTraining(type: TrainingType, modifiers: TimedModifier[], at: Date, buildingId: string): TrainingType {
  const active = selectModifiers(modifiers, { training: type.id, building: type.taughtAt, buildingId, tags: [] }, at);
  return {
    ...type,
    cost: improveAmounts(type.cost, active, 'trainingCost'),
    trainingSeconds: Math.max(1, Math.round(improve(type.trainingSeconds, active, 'trainingTime'))),
    places: Math.max(1, Math.round(improve(type.places, active, 'trainingPlaces'))),
  };
}
