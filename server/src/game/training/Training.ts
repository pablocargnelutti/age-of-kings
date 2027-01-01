import type { PrismaClient } from '../../database/database.ts';
import { findBuildingLevel } from '../buildings/logic/upgrades.ts';
import { describeEconomy } from '../cities/logic/describeEconomy.ts';
import { findCity, openCity, saveProgress } from '../cities/tables/ownCity.ts';
import type { CityEconomy } from '../cities/types/cityTypes.ts';
import { GameError } from '../GameError.ts';
import { findPersonLevel } from '../people/logic/skills.ts';
import { startTask, stopTask } from '../people/tables/peopleTable.ts';
import type { Player } from '../players/types/playerTypes.ts';
import { isResearched } from '../research/logic/studies.ts';
import { pay } from '../resources/logic/payment.ts';
import type { World } from '../rules/types/ruleTypes.ts';
import { addSeconds } from '../shared/time.ts';
import { improveTraining } from './logic/improveTraining.ts';

/** The courses that people take in the buildings of their city. */
export class Training {
  private readonly world: World;

  constructor(world: World) {
    this.world = world;
  }

  /** Puts somebody in a training of a building. If they were working, they leave their work. */
  async start(
    database: PrismaClient,
    player: Player,
    buildingId: string,
    trainingId: string,
    personId: string,
    now = new Date(),
  ): Promise<CityEconomy> {
    const { rules } = this.world;
    const type = rules.trainingTypes.find(({ id }) => id === trainingId);
    return database.$transaction(async (transaction) => {
      const city = await openCity(this.world, transaction, player, now);
      const building = city.buildings.find(({ id }) => id === buildingId);
      if (!building) throw new GameError('buildingNotFound');
      if (type?.taughtAt !== building.type.id || building.finishedAt > now) throw new GameError('cannotTrainThere');
      if (findBuildingLevel(building, now) < type.buildingLevel) throw new GameError('buildingLevelTooLow');
      if (!isResearched(type.requires, city.research, now)) throw new GameError('researchMissing');

      const person = city.people.find(({ id }) => id === personId);
      if (!person) throw new GameError('personNotFound');
      if (person.task && person.task.kind !== 'work') throw new GameError('personBusy');
      const level = findPersonLevel(person, type.skill, rules);
      if (level < type.fromLevel) throw new GameError('notSkilledEnough');
      if (level >= type.toLevel) throw new GameError('alreadyTrained');
      const { cost, trainingSeconds, places } = improveTraining(type, city.modifiers, now, buildingId);
      const isInIt = ({ task }: typeof person) => task?.buildingId === buildingId && task.training === type.id;
      if (city.people.filter(isInIt).length >= places) throw new GameError('noPlaceLeft');

      pay(city.stock, cost);
      await saveProgress(transaction, city);
      await startTask(transaction, [person], {
        kind: 'training',
        buildingId,
        skill: null,
        training: type.id,
        startedAt: now,
        endsAt: addSeconds(now, trainingSeconds),
      });
      return describeEconomy(await findCity(this.world, transaction, player, now), rules, now);
    });
  }

  /** Takes somebody out of their training. They learn nothing, and what was paid does not come back. */
  async cancel(database: PrismaClient, player: Player, personId: string, now = new Date()): Promise<CityEconomy> {
    return database.$transaction(async (transaction) => {
      const city = await openCity(this.world, transaction, player, now);
      const person = city.people.find(({ id }) => id === personId);
      if (!person) throw new GameError('personNotFound');
      if (person.task?.kind !== 'training') throw new GameError('notTraining');
      await stopTask(transaction, [person]);
      return describeEconomy(await findCity(this.world, transaction, player, now), this.world.rules, now);
    });
  }
}
