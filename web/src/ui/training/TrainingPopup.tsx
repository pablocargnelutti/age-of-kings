import { useState } from 'react';
import type { CityEconomy, FinishedBuilding } from '../../api/economyApi.ts';
import { cancelTraining, startTraining, type TrainingType } from '../../api/trainingApi.ts';
import { HudPopup } from '../hud/HudPopup.tsx';
import type { HudGame, HudPopupProps } from '../hud/hudTypes.ts';
import { describePerformance } from '../modifiers/describeModifier.ts';
import { PersonPicture } from '../people/PersonPicture.tsx';
import { Cost } from '../resources/Cost.tsx';
import { formatDuration } from '../shared/formatDuration.ts';
import { nameBuilding, nameOf } from '../shared/names.ts';
import { useEconomyRequest } from '../shared/useEconomyRequest.ts';
import { useNow } from '../shared/useNow.ts';
import { findCandidates, findTrainees, findTrainingObstacle } from './trainingState.ts';

/** What people can learn in a building of the player, and who is learning it. */
export function TrainingPopup({ game, buildingId, onClose }: HudPopupProps & { buildingId: string }) {
  const { world, economy, updateEconomy } = game;
  const now = useNow(true);
  const { send, isWaiting, problem } = useEconomyRequest(updateEconomy);
  const building = economy?.buildings.find((other) => other.buildingId === buildingId);
  if (!economy || !building) return null;

  const name = nameBuilding(economy.buildings, world.buildingTypes, buildingId);
  return (
    <HudPopup title={`Train people: ${name}, level ${building.level}`} onClose={onClose}>
      {problem && (
        <p role="alert" className="research-problem">
          {problem}
        </p>
      )}
      <ul className="research-list">
        {building.trainingTypes.map((type) => (
          <TrainingCard
            key={type.id}
            type={type}
            building={building}
            game={game}
            economy={economy}
            now={now}
            isWaiting={isWaiting}
            onStart={(personId) => void send(() => startTraining(buildingId, type.id, personId))}
            onCancel={(personId) => void send(() => cancelTraining(personId))}
          />
        ))}
      </ul>
    </HudPopup>
  );
}

interface TrainingCardProps {
  type: TrainingType;
  building: FinishedBuilding;
  game: HudGame;
  economy: CityEconomy;
  now: number;
  isWaiting: boolean;
  onStart: (personId: string) => void;
  onCancel: (personId: string) => void;
}

function TrainingCard({ type, building, game, economy, now, isWaiting, onStart, onCancel }: TrainingCardProps) {
  const { resources, researchTypes, skillRules } = game.world;
  const [chosen, setChosen] = useState('');
  const trainees = findTrainees(economy.people, building.buildingId, type.id);
  const candidates = findCandidates(type, economy.people);
  // Whoever was chosen may have begun it already.
  const person = candidates.find(({ id }) => id === chosen) ?? candidates[0];
  const obstacle = findTrainingObstacle(type, building, economy, researchTypes, now);
  const from = skillRules.levels[type.fromLevel - 1]!;
  const to = skillRules.levels[type.toLevel - 1]!;
  const gain = describePerformance(to.modifiers);
  return (
    <li className={`research-card${building.level < type.buildingLevel ? ' is-locked' : ''}`}>
      <h3>{type.name}</h3>
      {type.description && <p>{type.description}</p>}
      <p>
        {nameOf(skillRules.skills, type.skill)}: from {from.name} to {to.name}
        {gain && ` (${gain})`}
      </p>
      <Cost cost={type.cost} resources={resources} economy={economy} now={now} />
      <p>
        {formatDuration(type.trainingSeconds)}, {trainees.length} / {type.places} places
      </p>
      {trainees.length > 0 && (
        <ul className="trainees">
          {trainees.map(({ id, name, task }) => (
            <li key={id}>
              <PersonPicture id={id} />
              <span>
                <strong>{name}</strong>
                <br />
                {formatDuration(Math.max(0, ((task?.finishesAt ?? now) - now) / 1000))} left
              </span>
              <button
                type="button"
                className="secondary"
                aria-label={`Take ${name} out`}
                title="What you paid will be lost"
                disabled={isWaiting}
                onClick={() => onCancel(id)}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      {obstacle && <p className="is-missing">{obstacle}</p>}
      {!obstacle && person && (
        <select aria-label={`Who learns ${type.name}`} value={person.id} onChange={(event) => setChosen(event.target.value)}>
          {candidates.map(({ id, name, task }) => (
            <option key={id} value={id}>
              {name}
              {task && ` (${nameBuilding(economy.buildings, game.world.buildingTypes, task.buildingId)})`}
            </option>
          ))}
        </select>
      )}
      <button
        type="button"
        disabled={obstacle !== undefined || isWaiting}
        aria-label={person ? `Train ${person.name}: ${type.name}` : `Train: ${type.name}`}
        onClick={() => person && onStart(person.id)}
      >
        Train
      </button>
    </li>
  );
}
