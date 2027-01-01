import { useState } from 'react';
import type { CitiesSummary } from '../../api/cityApi.ts';
import type { CityEconomy, Person, Workplace } from '../../api/economyApi.ts';
import { assignPerson } from '../../api/peopleApi.ts';
import { describePerformance } from '../modifiers/describeModifier.ts';
import { formatRate } from '../resources/formatRate.ts';
import { nameBuilding, nameOf } from '../shared/names.ts';
import { useEconomyRequest } from '../shared/useEconomyRequest.ts';
import { PersonPicture } from './PersonPicture.tsx';
import { findLevel, findPossibleWorkers, findWorkers } from './personState.ts';

export interface WorkerControlsProps {
  workplace: Workplace;
  /** Id of the skill that they use here. */
  skill: string | undefined;
  economy: CityEconomy;
  world: CitiesSummary;
  onEconomyChange: (economy: CityEconomy) => void;
}

/** Who works in a building of the player. The player chooses each person, also among those who work in another building. */
export function WorkerControls({ workplace, skill, economy, world, onEconomyChange }: WorkerControlsProps) {
  const { buildingId, produces, maxWorkers, typeMaxWorkers, perMinute } = workplace;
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
    <div className="workers">
      <p role="status">
        <strong>
          {workers.length} / {maxWorkers}
        </strong>{' '}
        workers
      </p>
      <p>
        {resource}: +{formatRate(perMinute)} per minute
      </p>
      {workers.length > 0 && (
        <ul className="trainees">
          {workers.map((person) => (
            <li key={person.id}>
              <PersonPicture id={person.id} />
              <span>
                <strong>{person.name}</strong>
                <small>{describe(person)}</small>
              </span>
              <button
                type="button"
                className="secondary"
                aria-label={`Take ${person.name} out`}
                disabled={isWaiting}
                onClick={() => void send(() => assignPerson(person.id, null))}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      {maxWorkers < typeMaxWorkers && <p>There is not enough {resource.toLowerCase()} around for more workers.</p>}
      {problem && <p role="alert">{problem}</p>}
      <div className="actions">
        <button type="button" aria-expanded={isChoosing} onClick={() => setIsChoosing(!isChoosing)}>
          {isChoosing ? 'Done' : 'Choose people'}
        </button>
      </div>
      {isChoosing && (
        <>
          <p>{isFull ? 'There is no place left here.' : `${economy.freePeople} of ${economy.people.length} people are free`}</p>
          <ul className="trainees">
            {possible.map((person) => {
              const from = person.task && nameBuilding(economy.buildings, world.buildingTypes, person.task.buildingId);
              return (
                <li key={person.id}>
                  <PersonPicture id={person.id} />
                  <span>
                    <strong>{person.name}</strong>
                    <small>{describe(person)}</small>
                    <small className={from ? 'leaves' : undefined}>{from ? `Leaves ${from}` : 'Free'}</small>
                  </span>
                  <button
                    type="button"
                    className="add"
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
    </div>
  );
}
