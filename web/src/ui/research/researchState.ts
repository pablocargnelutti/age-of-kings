import { type CityEconomy, stockAt, type StudyPlace } from '../../api/economyApi.ts';
import type { ResearchType } from '../../api/researchApi.ts';

/** What a player can do about a research now. The server checks it again. */
export type ResearchState =
  | { kind: 'done' }
  | { kind: 'current'; place: StudyPlace; finishesAt: number; totalSeconds: number }
  /** Ids of the research that has to be finished before. */
  | { kind: 'missingResearch'; missing: string[] }
  | { kind: 'missingBuilding' }
  /** `level` is the one that the building needs. */
  | { kind: 'lowBuilding'; level: number }
  | { kind: 'busyBuilding' }
  | { kind: 'missingResources' }
  | { kind: 'missingPeople' }
  /** `place` is where it would be studied. */
  | { kind: 'ready'; place: StudyPlace };

/** With `buildingId`, it can only be studied in that building. */
export function findResearchState(
  type: ResearchType,
  economy: CityEconomy,
  now: number,
  buildingId?: string,
): ResearchState {
  if (economy.researched.includes(type.id)) return { kind: 'done' };
  for (const place of economy.studyPlaces) {
    const { current } = place;
    if (current?.research === type.id) {
      return { kind: 'current', place, finishesAt: current.finishesAt, totalSeconds: current.totalSeconds };
    }
  }

  const missing = type.requires.filter((id) => !economy.researched.includes(id));
  if (missing.length > 0) return { kind: 'missingResearch', missing };

  const places = economy.studyPlaces.filter(
    (place) => place.buildingType === type.studiedAt && (buildingId === undefined || place.buildingId === buildingId),
  );
  if (places.length === 0) return { kind: 'missingBuilding' };
  const levelOf = (id: string) => economy.buildings.find((building) => building.buildingId === id)?.level ?? 1;
  const ready = places.filter((place) => levelOf(place.buildingId) >= type.buildingLevel);
  if (ready.length === 0) return { kind: 'lowBuilding', level: type.buildingLevel };
  const place = ready.find(({ current }) => !current);
  if (!place) return { kind: 'busyBuilding' };

  const isMissing = ([resource, price]: [string, number]) => stockAt(economy, resource, now) < price;
  // The building can make it cheaper.
  const { cost } = place.researchTypes.find(({ id }) => id === type.id) ?? type;
  if (Object.entries(cost).some(isMissing)) return { kind: 'missingResources' };
  if (economy.freePeople < type.researchers) return { kind: 'missingPeople' };
  return { kind: 'ready', place };
}

/** Puts the research in steps: each one only needs what is in the steps before it. */
export function arrangeInSteps(types: ResearchType[]): ResearchType[][] {
  const steps: ResearchType[][] = [];
  const placed = new Set<string>();
  let left = types;
  while (left.length > 0) {
    const step = left.filter(({ requires }) => requires.every((id) => placed.has(id)));
    // The server does not start with rules like that, but this must never go on forever.
    if (step.length === 0) return [...steps, left];
    steps.push(step);
    for (const { id } of step) placed.add(id);
    left = left.filter((type) => !step.includes(type));
  }
  return steps;
}
