import type { PrismaClient } from '../../database/database.ts';
import { saveWorkers } from '../buildings/tables/buildingTable.ts';
import { describeEconomy } from '../cities/logic/describeEconomy.ts';
import { openCity, saveStock } from '../cities/tables/ownCity.ts';
import type { CityEconomy } from '../cities/types/cityTypes.ts';
import { GameError } from '../GameError.ts';
import type { Player } from '../players/types/playerTypes.ts';
import type { World } from '../rules/types/ruleTypes.ts';
import { countFreePeople } from './logic/workforce.ts';

/** What players do with the people of their city. */
export class People {
  private readonly world: World;

  constructor(world: World) {
    this.world = world;
  }

  /** Changes how many people work in a building. They stop or start at once. */
  async assignWorkers(
    database: PrismaClient,
    player: Player,
    buildingId: string,
    workers: number,
    now = new Date(),
  ): Promise<CityEconomy> {
    const { rules } = this.world;
    return database.$transaction(async (transaction) => {
      const city = await openCity(this.world, transaction, player, now);
      const building = city.buildings.find(({ id }) => id === buildingId);
      if (!building) throw new GameError('buildingNotFound');
      if (!building.type.work || building.finishedAt > now) throw new GameError('cannotWorkThere');
      if (workers > building.workerLimit) throw new GameError('tooManyWorkers');
      // Taking people out is always possible, even if the rules now give fewer people to the city.
      if (workers > building.workers + countFreePeople(city, rules, now)) throw new GameError('notEnoughPeople');

      // Until now, the ones who made the stock were the workers of before.
      await saveStock(transaction, city);
      await saveWorkers(transaction, buildingId, workers);
      building.workers = workers;
      return describeEconomy(city, rules, now);
    });
  }
}
