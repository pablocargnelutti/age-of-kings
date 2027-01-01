import { Buildings } from './buildings/Buildings.ts';
import { Cities } from './cities/Cities.ts';
import { Items } from './items/Items.ts';
import type { GameMap } from './map/GameMap.ts';
import { People } from './people/People.ts';
import { Research } from './research/Research.ts';
import { checkGameRules } from './rules/gameRules.ts';
import type { GameRules } from './rules/types/ruleTypes.ts';
import { Training } from './training/Training.ts';

/** Everything that players can do, by module. */
export class Game {
  readonly map: GameMap;
  readonly cities: Cities;
  readonly buildings: Buildings;
  readonly people: People;
  readonly research: Research;
  readonly items: Items;
  readonly training: Training;

  /** Fails if the rules do not make sense together, or with the map. */
  constructor(map: GameMap, rules: GameRules) {
    const world = { map, rules };
    checkGameRules(world);
    this.map = map;
    this.cities = new Cities(world);
    this.buildings = new Buildings(world);
    this.people = new People(world);
    this.research = new Research(world);
    this.items = new Items(world);
    this.training = new Training(world);
  }
}
