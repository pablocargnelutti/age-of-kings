import type { CityState } from '../../cities/types/cityState.ts';
import { secondsUntil } from '../../shared/time.ts';
import type { PlayerResearch, ResearchType, StudyPlace } from '../types/researchTypes.ts';

/** Whether a player has finished all this research. */
export function isResearched(required: string[], known: PlayerResearch[], now: Date): boolean {
  return required.every((id) => known.some(({ research, finishedAt }) => research === id && finishedAt <= now));
}

/** What is being studied in a building. */
export function findStudy(known: PlayerResearch[], buildingId: string, now: Date): PlayerResearch | undefined {
  return known.find((study) => study.buildingId === buildingId && study.finishedAt > now);
}

/** The finished buildings of a city where something can be studied. */
export function describeStudyPlaces(city: CityState, researchTypes: ResearchType[], now: Date): StudyPlace[] {
  return city.buildings.flatMap(({ id, type, finishedAt }): StudyPlace[] => {
    if (finishedAt > now || !researchTypes.some(({ studiedAt }) => studiedAt === type.id)) return [];
    const study = findStudy(city.research, id, now);
    const current = study
      ? {
          research: study.research,
          secondsLeft: secondsUntil(study.finishedAt, now),
          totalSeconds: secondsUntil(study.finishedAt, study.startedAt),
        }
      : null;
    return [{ buildingId: id, buildingType: type.id, current }];
  });
}
