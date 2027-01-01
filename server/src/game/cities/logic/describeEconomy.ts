import { improveBuilding } from '../../buildings/logic/improveBuilding.ts';
import { describeFinishedBuildings } from '../../buildings/logic/upgrades.ts';
import { countItems, describeCraftPlaces, findNextItemTime } from '../../items/logic/orders.ts';
import { findNextChange } from '../../people/logic/practice.ts';
import { describePeople, describeWorkplaces, findFreePeople } from '../../people/logic/workforce.ts';
import { improveResearch } from '../../research/logic/improveResearch.ts';
import { describeStudyPlaces } from '../../research/logic/studies.ts';
import { describeStock } from '../../resources/logic/production.ts';
import type { GameRules } from '../../rules/types/ruleTypes.ts';
import { secondsUntil } from '../../shared/time.ts';
import type { CityState } from '../types/cityState.ts';
import type { CityEconomy } from '../types/cityTypes.ts';

/** What the player of a city sees of it. Each module describes its own part. */
export function describeEconomy(city: CityState, rules: GameRules, now: Date): CityEconomy {
  const { buildings, people, stock, research, modifiers, orders } = city;
  const ends = [
    ...[...buildings, ...research].map(({ finishedAt }) => finishedAt),
    ...buildings.flatMap(({ upgradeFinishedAt }) => upgradeFinishedAt ?? []),
    ...people.flatMap((person) => findNextChange(person, now, rules) ?? []),
  ];
  const waits = [...ends, ...orders.map((order) => findNextItemTime(order, now))]
    .map((end) => secondsUntil(end, now))
    .filter((wait) => wait > 0);
  return {
    people: describePeople(people, rules, now),
    freePeople: findFreePeople(people).length,
    buildings: describeFinishedBuildings(city, rules.trainingTypes, now),
    stock: describeStock(stock, buildings, modifiers, now),
    workplaces: describeWorkplaces(city, now),
    studyPlaces: describeStudyPlaces(city, rules.researchTypes, now),
    items: countItems(city, rules.itemTypes, now),
    craftPlaces: describeCraftPlaces(city, rules.itemTypes, now),
    researched: research.filter(({ finishedAt }) => finishedAt <= now).map((known) => known.research),
    buildingTypes: rules.buildingTypes.map((type) => improveBuilding(type, modifiers, now)),
    researchTypes: rules.researchTypes.map((type) => improveResearch(type, modifiers, now)),
    secondsToNextChange: waits.length > 0 ? Math.min(...waits) : null,
  };
}
