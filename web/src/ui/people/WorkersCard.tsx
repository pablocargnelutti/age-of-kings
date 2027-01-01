import { useState } from 'react';
import type { CitiesSummary } from '../../api/cityApi.ts';
import type { CityEconomy, Person, Workplace } from '../../api/economyApi.ts';
import { assignPerson } from '../../api/peopleApi.ts';
import { describePerformance } from '../modifiers/describeModifier.ts';
import { Icon } from '../shared/Icon.tsx';
import { nameBuilding, nameOf } from '../shared/names.ts';
import { Problem } from '../shared/Problem.tsx';
import { useEconomyRequest } from '../shared/useEconomyRequest.ts';
import { PersonPicture } from './PersonPicture.tsx';
import { findLevel, findPossibleWorkers, findWorkers } from './personState.ts';

export interface WorkersCardProps {
  workplace: Workplace;
  /** Id of the skill that they use here. */
  skill: string | undefined;
  economy: CityEconomy;
  world: CitiesSummary;
  onEconomyChange: (economy: CityEconomy) => void;
}

/** Who works in a building of the player. The player chooses each person, also among those who work in another building. */
export function WorkersCard({ workplace, skill, economy, world, onEconomyChange }: WorkersCardProps) {
  const { buildingId, produces, maxWorkers, typeMaxWorkers } = workplace;
  const { send, isWaiting, problem } = useEconomyRequest(onEconomyChange);
  const [isChoosing, setIsChoosing] = useState(false);
  const workers = findWorkers(economy.people, buildingId);
  const possible = findPossibleWorkers(economy.people, buildingId, skill);
  const busy = economy.people.length - workers.length - possible.length;
  const isFull = workers.length >= maxWorkers;
  const resource = nameOf(world.resources, produces);

  /** How good they are here, and what they hold. */
  const describe = (person: Person) => {
    const rank = skill === undefined ? undefined : world.skillRules.levels[findLevel(person, skill) - 1];
    const tool = person.tool === null ? undefined : nameOf(world.itemTypes, person.tool);
    const level = rank && [rank.name, describePerformance(rank.modifiers)].filter(Boolean).join(' ');
    return [level, tool].filter(Boolean).join(', ');
  };

  return (
    <section className="card workers">
      <h3 role="status">
        Workers
        <span>
          {workers.length} / {maxWorkers}
        </span>
      </h3>
      <ul className="rows">
        {workers.map((person) => (
          <li key={person.id}>
            <PersonPicture id={person.id} />
            <div>
              <strong>{person.name}</strong>
              <small>{describe(person)}</small>
            </div>
            <button
              type="button"
              className="row-button"
              aria-label={`Take ${person.name} out`}
              disabled={isWaiting}
              onClick={() => void send(() => assignPerson(person.id, null))}
            >
              <Icon name="close" />
            </button>
          </li>
        ))}
      </ul>
      {(!isFull || isChoosing) && (
        <button type="button" className="add-row" aria-expanded={isChoosing} onClick={() => setIsChoosing(!isChoosing)}>
          <span className="add-sign">{isChoosing ? <Icon name="up" /> : '+'}</span>
          <span>
            <strong>{isChoosing ? 'Done' : 'Choose people'}</strong>
            <small>{isFull ? 'There is no place left here' : maxWorkers - workers.length === 1 ? '1 place left' : `${maxWorkers - workers.length} places left`}</small>
          </span>
        </button>
      )}
      {maxWorkers < typeMaxWorkers && <p>There is not enough {resource.toLowerCase()} around for more workers.</p>}
      <Problem text={problem} />
      {isChoosing && (
        <>
          <ul className="rows">
            {possible.map((person) => {
              const from = person.task && nameBuilding(economy.buildings, world.buildingTypes, person.task.buildingId);
              return (
                <li key={person.id}>
                  <PersonPicture id={person.id} />
                  <div>
                    <strong>{person.name}</strong>
                    <small>{describe(person)}</small>
                    <small className={from ? 'is-leaving' : 'is-free'}>{from ? `Leaves ${from}` : 'Free'}</small>
                  </div>
                  <button
                    type="button"
                    className="row-button is-add"
                    aria-label={from ? `Bring ${person.name} from ${from}` : `Put ${person.name} to work`}
                    disabled={isFull || isWaiting}
                    onClick={() => void send(() => assignPerson(person.id, buildingId))}
                  >
                    +
                  </button>
                </li>
              );
            })}
          </ul>
          {busy > 0 && <p>{busy} more cannot leave what they are doing.</p>}
        </>
      )}
    </section>
  );
}
