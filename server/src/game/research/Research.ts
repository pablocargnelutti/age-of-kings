import type { PrismaClient } from '../../database/database.ts';
import { describeEconomy } from '../cities/logic/describeEconomy.ts';
import { findCity, openCity, saveStock } from '../cities/tables/ownCity.ts';
import type { CityEconomy } from '../cities/types/cityTypes.ts';
import { GameError } from '../GameError.ts';
import { countFreePeople } from '../people/logic/workforce.ts';
import type { Player } from '../players/types/playerTypes.ts';
import { pay } from '../resources/logic/payment.ts';
import type { World } from '../rules/types/ruleTypes.ts';
import { addSeconds } from '../shared/time.ts';
import { findStudy, isResearched } from './logic/studies.ts';
import { deleteStudy, savePlayerResearch } from './tables/researchTable.ts';

/** What players study in the buildings of their city. */
export class Research {
  private readonly world: World;

  constructor(world: World) {
    this.world = world;
  }

  /** Starts to study something in a building. It is finished when its time passes, like a construction. */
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
      if (city.research.some(({ research }) => research === researchId)) throw new GameError('alreadyResearched');
      if (findStudy(city.research, buildingId, now)) throw new GameError('alreadyStudying');
      if (!isResearched(type.requires, city.research, now)) throw new GameError('researchMissing');
      if (type.researchers > countFreePeople(city, rules, now)) throw new GameError('notEnoughPeople');

      pay(city.stock, type.cost);
      await saveStock(transaction, city);
      const finishedAt = addSeconds(now, type.researchSeconds);
      await savePlayerResearch(transaction, player, { research: type.id, buildingId, finishedAt });
      return describeEconomy(await findCity(this.world, transaction, player, now), rules, now);
    });
  }

  /** Stops what is being studied in a building. What was paid does not come back. */
  async cancel(database: PrismaClient, player: Player, buildingId: string, now = new Date()): Promise<CityEconomy> {
    return database.$transaction(async (transaction) => {
      const city = await openCity(this.world, transaction, player, now);
      if (!city.buildings.some(({ id }) => id === buildingId)) throw new GameError('buildingNotFound');
      if (!(await deleteStudy(transaction, buildingId, now))) throw new GameError('notStudying');
      return describeEconomy(await findCity(this.world, transaction, player, now), this.world.rules, now);
    });
  }
}
