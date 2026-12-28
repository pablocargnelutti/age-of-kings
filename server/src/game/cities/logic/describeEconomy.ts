import { improveBuilding } from '../../buildings/logic/improveBuilding.ts';
import { countFreePeople, describeWorkplaces } from '../../people/logic/workforce.ts';
import { describeStudyPlaces } from '../../research/logic/studies.ts';
import { describeStock } from '../../resources/logic/production.ts';
import type { GameRules } from '../../rules/types/ruleTypes.ts';
import { secondsUntil } from '../../shared/time.ts';
import type { CityState } from '../types/cityState.ts';
import type { CityEconomy } from '../types/cityTypes.ts';

/** What the player of a city sees of it. Each module describes its own part. */
export function describeEconomy(city: CityState, rules: GameRules, now: Date): CityEconomy {
  const { buildings, stock, research, effects } = city;
  const waits = [...buildings, ...research]
    .map(({ finishedAt }) => secondsUntil(finishedAt, now))
    .filter((wait) => wait > 0);
  return {
    people: rules.cities.people,
    freePeople: countFreePeople(city, rules, now),
    stock: describeStock(stock, buildings, effects, now),
    workplaces: describeWorkplaces(city, now),
    studyPlaces: describeStudyPlaces(city, rules.researchTypes, now),
    researched: research.filter(({ finishedAt }) => finishedAt <= now).map((known) => known.research),
    buildingTypes: rules.buildingTypes.map((type) => improveBuilding(type, effects, now)),
    secondsToNextChange: waits.length > 0 ? Math.min(...waits) : null,
  };
}
