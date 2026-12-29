import type { PrismaClient } from '../../database/database.ts';
import { describeEconomy } from '../cities/logic/describeEconomy.ts';
import { findCity, openCity, saveProgress } from '../cities/tables/ownCity.ts';
import type { CityEconomy } from '../cities/types/cityTypes.ts';
import { findBuildingLevel } from '../buildings/logic/upgrades.ts';
import { GameError } from '../GameError.ts';
import { rankPeople } from '../people/logic/choosePeople.ts';
import { findPerformanceModifiers, measureTaskSeconds } from '../people/logic/skills.ts';
import { findFreePeople } from '../people/logic/workforce.ts';
import { startTask, stopTasksAt } from '../people/tables/peopleTable.ts';
import type { Player } from '../players/types/playerTypes.ts';
import { pay } from '../resources/logic/payment.ts';
import type { World } from '../rules/types/ruleTypes.ts';
import { addSeconds } from '../shared/time.ts';
import { improveResearch } from './logic/improveResearch.ts';
import { findStudy, isResearched } from './logic/studies.ts';
import { deleteStudy, savePlayerResearch } from './tables/researchTable.ts';

/** What players study in the buildings of their city. */
export class Research {
  private readonly world: World;

  constructor(world: World) {
    this.world = world;
  }

  /** Starts to study something in a building, with the best people for it. It is finished when its time passes, like a construction. */
  async start(
    database: PrismaClient,
    player: Player,
    buildingId: string,
    researchId: string,
    now = new Date(),
  ): Promise<CityEconomy> {
    const { rules } = this.world;
    const type = rules.researchTypes.find(({ id }) => id === researchId);
    return database.$transaction(async (transaction) => {
      const city = await openCity(this.world, transaction, player, now);
      const building = city.buildings.find(({ id }) => id === buildingId);
      if (!building) throw new GameError('buildingNotFound');
      if (type?.studiedAt !== building.type.id || building.finishedAt > now) throw new GameError('cannotStudyThere');
      if (findBuildingLevel(building, now) < type.buildingLevel) throw new GameError('buildingLevelTooLow');
      if (city.research.some(({ research }) => research === researchId)) throw new GameError('alreadyResearched');
      if (findStudy(city.research, buildingId, now)) throw new GameError('alreadyStudying');
      if (!isResearched(type.requires, city.research, now)) throw new GameError('researchMissing');
      const researchers = rankPeople(findFreePeople(city.people), type.skill, rules).slice(0, type.researchers);
      if (researchers.length < type.researchers) throw new GameError('notEnoughPeople');

      const { cost, researchSeconds } = improveResearch(type, city.modifiers, now, buildingId);
      pay(city.stock, cost);
      await saveProgress(transaction, city);
      const gained = findPerformanceModifiers(city.modifiers, building, now);
      const finishedAt = addSeconds(now, measureTaskSeconds(researchSeconds, researchers, type.skill, rules, gained));
      await savePlayerResearch(transaction, player, { research: type.id, buildingId, startedAt: now, finishedAt });
      await startTask(transaction, researchers, {
        kind: 'research',
        buildingId,
        skill: type.skill ?? null,
        training: null,
        startedAt: now,
        endsAt: finishedAt,
      });
      return describeEconomy(await findCity(this.world, transaction, player, now), rules, now);
    });
  }

  /** Stops what is being studied in a building. What was paid does not come back. */
  async cancel(database: PrismaClient, player: Player, buildingId: string, now = new Date()): Promise<CityEconomy> {
    return database.$transaction(async (transaction) => {
      const city = await openCity(this.world, transaction, player, now);
      if (!city.buildings.some(({ id }) => id === buildingId)) throw new GameError('buildingNotFound');
      if (!(await deleteStudy(transaction, buildingId, now))) throw new GameError('notStudying');
      // They keep what they practised until now.
      await saveProgress(transaction, city);
      await stopTasksAt(transaction, buildingId, 'research');
      return describeEconomy(await findCity(this.world, transaction, player, now), this.world.rules, now);
    });
  }
}
