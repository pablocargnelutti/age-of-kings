import type { CityBuilding } from '../../cities/types/cityState.ts';
import type { PlayerResearch, ResearchType } from '../../research/types/researchTypes.ts';
import type { Amounts } from '../../resources/types/resourceTypes.ts';
import type { Attributes, Modifier, Subject, TimedModifier } from '../types/modifierTypes.ts';

/** The attributes that the code of the game uses. `rules/attributes.json` can add others. */
export const BUILT_IN_ATTRIBUTES = [
  'production',
  'storage',
  'maxWorkers',
  'buildCost',
  'buildTime',
  'craftCost',
  'craftTime',
  'researchCost',
  'researchTime',
  'trainingCost',
  'trainingTime',
  'trainingPlaces',
  'performance',
] as const;

export type BuiltInAttribute = (typeof BUILT_IN_ATTRIBUTES)[number];

/** Everything that a city gains with its research and with the levels of its buildings, each one from its moment. */
export function findCityModifiers(
  researchTypes: ResearchType[],
  known: PlayerResearch[],
  buildings: Pick<CityBuilding, 'id' | 'type' | 'finishedAt' | 'level' | 'upgradeFinishedAt'>[],
): TimedModifier[] {
  const fromResearch = known.flatMap(({ research, finishedAt }) => {
    // Research that is no longer in the rules changes nothing.
    const modifiers = researchTypes.find(({ id }) => id === research)?.modifiers ?? [];
    return modifiers.map((modifier): TimedModifier => ({ modifier, since: finishedAt }));
  });
  const fromLevels = buildings.flatMap(({ id, type, finishedAt, level, upgradeFinishedAt }) =>
    type.levels.slice(0, level).flatMap(({ modifiers }, index) => {
      const isLast = index === level - 1;
      const since = isLast && upgradeFinishedAt ? upgradeFinishedAt : finishedAt;
      return modifiers.map((modifier): TimedModifier =>
        modifier.scope === 'city' ? { modifier, since } : { modifier, since, buildingId: id },
      );
    }),
  );
  return [...fromResearch, ...fromLevels];
}

/** The modifiers that change something at a moment. */
export function selectModifiers(modifiers: TimedModifier[], subject: Subject, at: Date): Modifier[] {
  return modifiers
    .filter(({ since, buildingId }) => since <= at && (buildingId === undefined || buildingId === subject.buildingId))
    .map(({ modifier }) => modifier)
    .filter((modifier) => isFor(modifier, subject));
}

/** Whether a modifier is for something, without looking at whether it has the attribute. */
export function isFor({ target = {} }: Modifier, subject: Subject): boolean {
  const { tag, ...ids } = target;
  if (tag !== undefined && !subject.tags.includes(tag)) return false;
  return Object.entries(ids).every(([key, id]) => subject[key as keyof typeof ids] === id);
}

/** What a modifier can be limited to, besides its target. */
interface Detail {
  resource?: string;
  skill?: string;
}

/**
 * The value of an attribute with the modifiers that `selectModifiers` found. First it adds every `amount`, and then
 * the total of every `percent`. It is never less than 0.
 */
export function improve(base: number, modifiers: Modifier[], attribute: string, detail: Detail = {}): number {
  let amount = base;
  let percent = 100;
  for (const modifier of modifiers) {
    if (modifier.attribute !== attribute) continue;
    if (modifier.resource !== undefined && modifier.resource !== detail.resource) continue;
    if (modifier.skill !== undefined && modifier.skill !== detail.skill) continue;
    amount += modifier.amount ?? 0;
    percent += modifier.percent ?? 0;
  }
  return Math.max(0, amount) * (Math.max(0, percent) / 100);
}

/** Like `improve`, for each resource. The result has no decimals. */
export function improveAmounts(amounts: Amounts, modifiers: Modifier[], attribute: BuiltInAttribute): Amounts {
  return Object.fromEntries(
    Object.entries(amounts).map(([resource, amount]) => [
      resource,
      Math.round(improve(amount, modifiers, attribute, { resource })),
    ]),
  );
}

/** Like `improve`, for each attribute of `rules/attributes.json` that something has. The result has two decimals at most. */
export function improveAttributes(attributes: Attributes, modifiers: Modifier[]): Attributes {
  return Object.fromEntries(
    Object.entries(attributes).map(([id, value]) => [id, Math.round(improve(value, modifiers, id) * 100) / 100]),
  );
}
