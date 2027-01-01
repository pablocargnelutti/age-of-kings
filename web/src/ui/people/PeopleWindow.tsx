import { useState } from 'react';
import type { CitiesSummary } from '../../api/cityApi.ts';
import type { CityEconomy, Person } from '../../api/economyApi.ts';
import { assignPerson, giveTool } from '../../api/peopleApi.ts';
import { cancelTraining } from '../../api/trainingApi.ts';
import type { GameWindowContentProps } from '../hud/hudTypes.ts';
import { getItemPictures } from '../items/getItemPictures.ts';
import { describeModifier, describePerformance } from '../modifiers/describeModifier.ts';
import { ConfirmButton } from '../shared/ConfirmButton.tsx';
import { formatDuration } from '../shared/formatDuration.ts';
import { GameWindow } from '../shared/GameWindow.tsx';
import { Icon } from '../shared/Icon.tsx';
import { nameBuilding, nameOf } from '../shared/names.ts';
import { Problem } from '../shared/Problem.tsx';
import { ProgressBar } from '../shared/ProgressBar.tsx';
import { useEconomyRequest } from '../shared/useEconomyRequest.ts';
import { useNow } from '../shared/useNow.ts';
import { PersonPicture } from './PersonPicture.tsx';
import { canMove, findBestSkill, findSkillProgress } from './personState.ts';

const FILTERS = [
  { id: 'all', label: 'All', accepts: () => true },
  { id: 'free', label: 'Free', accepts: ({ task }: Person) => !task },
  { id: 'working', label: 'Working', accepts: ({ task }: Person) => task?.kind === 'work' },
  { id: 'busy', label: 'Busy', accepts: (person: Person) => !canMove(person) },
];

/** Everybody who lives in the city, and everything about the chosen one. */
export function PeopleWindow({ game: { world, assets, economy, updateEconomy }, onClose }: GameWindowContentProps) {
  const now = useNow(true);
  const { send, isWaiting, problem } = useEconomyRequest(updateEconomy);
  const [pictures] = useState(() => getItemPictures(world.itemTypes, assets));
  const [filterId, setFilterId] = useState('all');
  /** On a phone, somebody is shown only after choosing them. */
  const [chosenId, setChosenId] = useState<string>();

  const people = economy?.people ?? [];
  const filter = FILTERS.find(({ id }) => id === filterId)!;
  const listed = people.filter(filter.accepts);
  const shown = people.find(({ id }) => id === chosenId) ?? listed[0];
  return (
    <GameWindow
      title="People"
      subtitle={economy && `${people.length} people, ${economy.freePeople} free`}
      picture={<Icon name="people" />}
      onClose={onClose}
    >
      {!economy && <p>Loading…</p>}
      {economy && (
        <div className={`people${chosenId === undefined ? '' : ' has-chosen'}`}>
          <div className="people-list">
            <div className="tabs" role="group" aria-label="Show">
              {FILTERS.map(({ id, label, accepts }) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={id === filterId}
                  onClick={() => {
                    setFilterId(id);
                    setChosenId(undefined);
                  }}
                >
                  {label} {people.filter(accepts).length}
                </button>
              ))}
            </div>
            {listed.length === 0 && <p>There is nobody here now.</p>}
            <ul className="rows">
              {listed.map((person) => {
                const { skill, level } = findBestSkill(person, world.skillRules);
                return (
                  <li key={person.id}>
                    <button
                      type="button"
                      className="person-row"
                      aria-pressed={person === shown}
                      onClick={() => setChosenId(person.id)}
                    >
                      <PersonPicture id={person.id} />
                      <span className="person-name">
                        <strong>{person.name}</strong>
                        <small className={person.task ? undefined : 'is-free'}>{describeTask(person, world, economy, now)}</small>
                      </span>
                      <span className="person-skill">
                        {level > 1 && (
                          <>
                            {world.skillRules.levels[level - 1]!.name}
                            <small>{nameOf(world.skillRules.skills, skill)}</small>
                          </>
                        )}
                      </span>
                      <span className="slot" title={person.tool === null ? 'No tool' : nameOf(world.itemTypes, person.tool)}>
                        {person.tool !== null && <img src={pictures.get(person.tool)} alt="" />}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
          {shown && (
            <PersonCard
              key={shown.id}
              person={shown}
              world={world}
              economy={economy}
              pictures={pictures}
              now={now}
              isWaiting={isWaiting}
              problem={problem}
              onWork={(buildingId) => void send(() => assignPerson(shown.id, buildingId))}
              onTool={(item) => void send(() => giveTool(shown.id, item))}
              onCancelTraining={() => void send(() => cancelTraining(shown.id))}
              onBack={() => setChosenId(undefined)}
            />
          )}
        </div>
      )}
    </GameWindow>
  );
}

interface PersonCardProps {
  person: Person;
  world: CitiesSummary;
  economy: CityEconomy;
  /** Of each item. */
  pictures: Map<string, string>;
  now: number;
  isWaiting: boolean;
  problem: string | undefined;
  onWork: (buildingId: string | null) => void;
  onTool: (item: string | null) => void;
  onCancelTraining: () => void;
  onBack: () => void;
}

/** What somebody does, what they hold and what they know. */
function PersonCard(props: PersonCardProps) {
  const { person, world, economy, pictures, now, isWaiting, problem, onWork, onTool, onCancelTraining, onBack } = props;
  const { task, tool } = person;
  const nameOfBuilding = (id: string) => nameBuilding(economy.buildings, world.buildingTypes, id);
  const tools = world.itemTypes.filter(({ id, modifiers }) => modifiers.length > 0 && (id === tool || countLeft(economy, id) > 0));
  return (
    <section className="card person-card">
      <button type="button" className="button people-back" onClick={onBack}>
        Back to everybody
      </button>
      <header>
        <PersonPicture id={person.id} />
        <div>
          <h3>{person.name}</h3>
          <p className={task ? undefined : 'is-free'}>{describeTask(person, world, economy, now)}</p>
        </div>
      </header>
      <Problem text={problem} />
      {task?.finishesAt !== undefined && task.totalSeconds !== null && (
        <ProgressBar
          label={`What ${person.name} is doing`}
          max={task.totalSeconds}
          value={task.totalSeconds - (task.finishesAt - now) / 1000}
        />
      )}
      {task?.kind === 'training' && (
        <ConfirmButton
          label="Leave the training"
          warning="What you paid will be lost."
          confirm="Leave it"
          keep="Go on"
          disabled={isWaiting}
          onConfirm={onCancelTraining}
        />
      )}
      {canMove(person) && (
        <label>
          <h4>Work</h4>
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
        <h4>Tool</h4>
        <span className="tool">
          <span className="slot">{tool !== null && <img src={pictures.get(tool)} alt="" />}</span>
          <select
            aria-label={`Tool of ${person.name}`}
            disabled={isWaiting || tools.length === 0}
            value={tool ?? ''}
            onChange={(event) => onTool(event.target.value || null)}
          >
            <option value="">{tools.length === 0 ? 'None in the inventory' : 'None'}</option>
            {tools.map(({ id, name, modifiers }) => (
              <option key={id} value={id}>
                {name}: {modifiers.map((modifier) => describeModifier(modifier, world)).join(', ')}
              </option>
            ))}
          </select>
        </span>
      </label>
      <h4>Experience</h4>
      <ul className="skills">
        {world.skillRules.skills.map(({ id, name }) => {
          const { rank, progress } = findSkillProgress(person, id, world.skillRules, economy, now);
          const gain = describePerformance(rank.modifiers);
          return (
            <li key={id}>
              <p className="between">
                <span>{name}</span>
                <span>
                  <strong>{rank.name}</strong> {gain && <span className="gain">{gain}</span>}
                </span>
              </p>
              <ProgressBar label={`${name} of ${person.name}, until the next level`} max={1} value={progress} />
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** How many of an item nobody is holding. */
function countLeft({ items }: CityEconomy, id: string): number {
  const stock = items.find(({ item }) => item === id);
  return stock ? stock.amount - stock.inUse : 0;
}

function describeTask({ task }: Person, world: CitiesSummary, economy: CityEconomy, now: number): string {
  if (!task) return 'Free';
  const building = nameBuilding(economy.buildings, world.buildingTypes, task.buildingId);
  const left = task.finishesAt === undefined ? '' : `, ${formatDuration((task.finishesAt - now) / 1000)} left`;
  switch (task.kind) {
    case 'work':
      return `Works: ${building}`;
    case 'research':
      return `Researches: ${building}${left}`;
    case 'craft':
      return `Makes items: ${building}${left}`;
    case 'training':
      return `Learns: ${nameOf(world.trainingTypes, task.training ?? '')}${left}`;
  }
}
