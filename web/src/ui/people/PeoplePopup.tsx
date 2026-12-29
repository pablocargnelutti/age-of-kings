import type { CitiesSummary } from '../../api/cityApi.ts';
import type { CityEconomy, Person } from '../../api/economyApi.ts';
import { assignPerson, giveTool } from '../../api/peopleApi.ts';
import { cancelTraining } from '../../api/trainingApi.ts';
import { HudPopup } from '../hud/HudPopup.tsx';
import type { HudPopupProps } from '../hud/hudTypes.ts';
import { describeModifier, describePerformance } from '../modifiers/describeModifier.ts';
import { formatDuration } from '../shared/formatDuration.ts';
import { nameBuilding, nameOf } from '../shared/names.ts';
import { useEconomyRequest } from '../shared/useEconomyRequest.ts';
import { useNow } from '../shared/useNow.ts';
import { PersonPicture } from './PersonPicture.tsx';
import { canMove, findSkillProgress } from './personState.ts';

/** Everybody who lives in the city: what they do, what they hold and what they know. */
export function PeoplePopup({ game: { world, economy, updateEconomy }, onClose }: HudPopupProps) {
  const now = useNow(true);
  const { send, isWaiting, problem } = useEconomyRequest(updateEconomy);
  return (
    <HudPopup title="People" onClose={onClose}>
      {problem && (
        <p role="alert" className="research-problem">
          {problem}
        </p>
      )}
      {!economy && <p>Loading…</p>}
      {economy && (
        <ul className="person-list">
          {economy.people.map((person) => (
            <PersonCard
              key={person.id}
              person={person}
              world={world}
              economy={economy}
              now={now}
              isWaiting={isWaiting}
              onWork={(buildingId) => void send(() => assignPerson(person.id, buildingId))}
              onTool={(item) => void send(() => giveTool(person.id, item))}
              onCancelTraining={() => void send(() => cancelTraining(person.id))}
            />
          ))}
        </ul>
      )}
    </HudPopup>
  );
}

interface PersonCardProps {
  person: Person;
  world: CitiesSummary;
  economy: CityEconomy;
  now: number;
  isWaiting: boolean;
  onWork: (buildingId: string | null) => void;
  onTool: (item: string | null) => void;
  onCancelTraining: () => void;
}

function PersonCard(props: PersonCardProps) {
  const { person, world, economy, now, isWaiting, onWork, onTool, onCancelTraining } = props;
  const { task } = person;
  const nameOfBuilding = (id: string) => nameBuilding(economy.buildings, world.buildingTypes, id);
  const tools = world.itemTypes.filter(({ id, modifiers }) => modifiers.length > 0 && (id === person.tool || countLeft(economy, id) > 0));
  return (
    <li className="person-card">
      <header>
        <PersonPicture id={person.id} />
        <div>
          <h3>{person.name}</h3>
          {task && !canMove(person) && <p>{describeTask(task, world, nameOfBuilding(task.buildingId))}</p>}
        </div>
      </header>
      {task?.finishesAt !== undefined && task.totalSeconds !== null && (
        <TaskProgress name={person.name} secondsLeft={(task.finishesAt - now) / 1000} totalSeconds={task.totalSeconds} />
      )}
      {task?.kind === 'training' && (
        <button type="button" className="secondary" disabled={isWaiting} onClick={onCancelTraining}>
          Leave the training
        </button>
      )}
      {canMove(person) && (
        <label>
          Work
          <select
            aria-label={`Work of ${person.name}`}
            disabled={isWaiting}
            value={task?.buildingId ?? ''}
            onChange={(event) => onWork(event.target.value || null)}
          >
            <option value="">Free</option>
            {economy.workplaces.map(({ buildingId, workers, maxWorkers }) => (
              <option key={buildingId} value={buildingId} disabled={workers >= maxWorkers && buildingId !== task?.buildingId}>
                {nameOfBuilding(buildingId)} ({workers} / {maxWorkers})
              </option>
            ))}
          </select>
        </label>
      )}
      <label>
        Tool
        <select
          aria-label={`Tool of ${person.name}`}
          disabled={isWaiting || tools.length === 0}
          value={person.tool ?? ''}
          onChange={(event) => onTool(event.target.value || null)}
        >
          <option value="">{tools.length === 0 ? 'None in the inventory' : 'None'}</option>
          {tools.map(({ id, name, modifiers }) => (
            <option key={id} value={id}>
              {name}: {modifiers.map((modifier) => describeModifier(modifier, world)).join(', ')}
            </option>
          ))}
        </select>
      </label>
      <ul className="skills">
        {world.skillRules.skills.map(({ id, name }) => {
          const { rank, progress } = findSkillProgress(person, id, world.skillRules, economy, now);
          const gain = describePerformance(rank.modifiers);
          return (
            <li key={id} className={progress === 0 && !gain ? 'is-new' : undefined}>
              <span>{name}</span>
              <span>
                {rank.name}
                {gain && ` ${gain}`}
              </span>
              <progress aria-label={`${name} of ${person.name}, until the next level`} max={1} value={progress} />
            </li>
          );
        })}
      </ul>
    </li>
  );
}

function TaskProgress({ name, secondsLeft, totalSeconds }: { name: string; secondsLeft: number; totalSeconds: number }) {
  const left = Math.max(0, secondsLeft);
  return (
    <div>
      <p>{formatDuration(left)} left</p>
      <progress aria-label={`What ${name} is doing`} max={totalSeconds} value={totalSeconds - left} />
    </div>
  );
}

/** How many of an item nobody is holding. */
function countLeft({ items }: CityEconomy, id: string): number {
  const stock = items.find(({ item }) => item === id);
  return stock ? stock.amount - stock.inUse : 0;
}

function describeTask({ kind, training }: NonNullable<Person['task']>, world: CitiesSummary, building: string): string {
  switch (kind) {
    case 'work':
      return `Working: ${building}`;
    case 'research':
      return `Researching: ${building}`;
    case 'craft':
      return `Making items: ${building}`;
    case 'training':
      return `Learning: ${nameOf(world.trainingTypes, training ?? '')}`;
  }
}
