import type { CityState } from '../../cities/types/cityState.ts';
import { secondsUntil } from '../../shared/time.ts';
import { improveTraining } from '../../training/logic/improveTraining.ts';
import type { TrainingType } from '../../training/types/trainingTypes.ts';
import type { FinishedBuilding, UpgradeState } from '../types/buildingTypes.ts';
import { improveBuilding } from './improveBuilding.ts';

export function isUpgrading({ upgradeFinishedAt }: UpgradeState, now: Date): boolean {
  return upgradeFinishedAt !== null && upgradeFinishedAt > now;
}

/** The level that a building has at a moment. During an upgrade, it is still the one before. */
export function findBuildingLevel(building: UpgradeState, now: Date): number {
  return isUpgrading(building, now) ? building.level - 1 : building.level;
}

export function describeFinishedBuildings(
  { buildings, modifiers }: CityState,
  trainingTypes: TrainingType[],
  now: Date,
): FinishedBuilding[] {
  return buildings.flatMap((building): FinishedBuilding[] => {
    const { id, type, finishedAt, upgradeStartedAt, upgradeFinishedAt } = building;
    if (finishedAt > now) return [];
    const upgrade = isUpgrading(building, now)
      ? {
          secondsLeft: secondsUntil(upgradeFinishedAt!, now),
          totalSeconds: secondsUntil(upgradeFinishedAt!, upgradeStartedAt!),
        }
      : null;
    const level = findBuildingLevel(building, now);
    const { attributes, levels } = improveBuilding(type, modifiers, now, id);
    const taught = trainingTypes.filter(({ taughtAt }) => taughtAt === type.id);
    return [
      {
        buildingId: id,
        buildingType: type.id,
        level,
        upgrade,
        nextLevel: levels[level] ?? null,
        attributes,
        trainingTypes: taught.map((training) => improveTraining(training, modifiers, now, id)),
      },
    ];
  });
}
