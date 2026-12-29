import { useState } from 'react';
import type { CityEconomy } from '../../api/economyApi.ts';
import { cancelResearch, type ResearchType, startResearch } from '../../api/researchApi.ts';
import { HudPopup } from '../hud/HudPopup.tsx';
import type { HudGame, HudPopupProps } from '../hud/hudTypes.ts';
import { describeModifier } from '../modifiers/describeModifier.ts';
import { Cost } from '../resources/Cost.tsx';
import { formatDuration } from '../shared/formatDuration.ts';
import { nameOf } from '../shared/names.ts';
import { GAME_PROBLEMS } from '../shared/problemTexts.ts';
import { useEconomyRequest } from '../shared/useEconomyRequest.ts';
import { useNow } from '../shared/useNow.ts';
import { ResearchIcon } from './ResearchIcon.tsx';
import { arrangeInSteps, findResearchState, type ResearchState } from './researchState.ts';

export interface ResearchPopupProps extends HudPopupProps {
  /** Only shows what is studied in this building. Without it, shows everything. */
  buildingId?: string;
}

/** What the player has studied, and what they can study next. */
export function ResearchPopup({ game, buildingId, onClose }: ResearchPopupProps) {
  const { world, economy, updateEconomy } = game;
  const now = useNow(true);
  const { send, isWaiting, problem } = useEconomyRequest(updateEconomy);

  const place = economy?.studyPlaces.find((other) => other.buildingId === buildingId);
  // With what they cost and take for this player.
  const types = (place ?? economy ?? world).researchTypes;
  // In a single building, the steps before it would not be there.
  const steps = place ? [types] : arrangeInSteps(types);
  const title = place ? `Research: ${nameOf(world.buildingTypes, place.buildingType)}` : 'Research';

  return (
    <HudPopup title={title} onClose={onClose}>
      {problem && (
        <p role="alert" className="research-problem">
          {problem}
        </p>
      )}
      {!economy && <p>Loading…</p>}
      {economy && (
        <ol className="research-steps">
          {steps.map((step) => (
            <li key={step[0]!.id}>
              <ul className="research-list">
                {step.map((type) => (
                  <ResearchCard
                    key={type.id}
                    type={type}
                    state={findResearchState(type, economy, now, place?.buildingId)}
                    game={game}
                    economy={economy}
                    now={now}
                    isWaiting={isWaiting}
                    onStart={(at) => void send(() => startResearch(at, type.id))}
                    onCancel={(at) => void send(() => cancelResearch(at))}
                  />
                ))}
              </ul>
            </li>
          ))}
        </ol>
      )}
    </HudPopup>
  );
}

interface ResearchCardProps {
  type: ResearchType;
  state: ResearchState;
  game: HudGame;
  economy: CityEconomy;
  now: number;
  isWaiting: boolean;
  onStart: (buildingId: string) => void;
  onCancel: (buildingId: string) => void;
}

function ResearchCard({ type: general, state, game, economy, now, isWaiting, onStart, onCancel }: ResearchCardProps) {
  // Its building can make it cheaper or faster.
  const local = 'place' in state ? state.place.researchTypes.find(({ id }) => id === general.id) : undefined;
  const type = local ?? general;
  const { buildingTypes, resources, researchTypes } = game.world;
  const allowed = buildingTypes.filter(({ buildable, levels }) => buildable && levels[0]!.requires.includes(type.id));
  const reason = describeObstacle(state, nameOf(buildingTypes, type.studiedAt), (id) => nameOf(researchTypes, id));
  const isLocked = state.kind === 'missingResearch' || state.kind === 'missingBuilding' || state.kind === 'lowBuilding';
  return (
    <li className={`research-card is-${state.kind}${isLocked ? ' is-locked' : ''}`}>
      <h3>
        <ResearchIcon icon={type.icon} />
        {type.name}
      </h3>
      {type.description && <p>{type.description}</p>}
      <ul className="gains">
        {type.modifiers.map((modifier, index) => (
          <li key={index}>{describeModifier(modifier, game.world)}</li>
        ))}
        {allowed.map(({ id, name }) => (
          <li key={id}>Allows: {name}</li>
        ))}
      </ul>
      {state.kind !== 'done' && state.kind !== 'current' && (
        <>
          <Cost cost={type.cost} resources={resources} economy={economy} now={now} />
          <p>
            {formatDuration(type.researchSeconds)}
            {type.researchers > 0 && `, ${type.researchers} ${type.researchers === 1 ? 'person' : 'people'}`}
            {`, ${nameOf(buildingTypes, type.studiedAt)}`}
          </p>
          {reason && <p className="is-missing">{reason}</p>}
          <button
            type="button"
            disabled={state.kind !== 'ready' || isWaiting}
            aria-label={`Research ${type.name}`}
            onClick={() => state.kind === 'ready' && onStart(state.place.buildingId)}
          >
            Research
          </button>
        </>
      )}
      {state.kind === 'current' && (
        <CurrentResearch
          type={type}
          totalSeconds={state.totalSeconds}
          secondsLeft={Math.max(0, (state.finishesAt - now) / 1000)}
          isWaiting={isWaiting}
          onCancel={() => onCancel(state.place.buildingId)}
        />
      )}
      {state.kind === 'done' && <p className="done">✓ Researched</p>}
    </li>
  );
}

/** Cancelling asks for confirmation, because what was paid does not come back. */
function CurrentResearch(props: {
  type: ResearchType;
  totalSeconds: number;
  secondsLeft: number;
  isWaiting: boolean;
  onCancel: () => void;
}) {
  const { type, totalSeconds, secondsLeft, isWaiting, onCancel } = props;
  const [isAsking, setIsAsking] = useState(false);
  return (
    <>
      <p>{formatDuration(secondsLeft)} left</p>
      <progress aria-label={type.name} max={totalSeconds} value={totalSeconds - secondsLeft} />
      {isAsking && <p role="alert">What you paid will be lost.</p>}
      <div className="actions">
        <button
          type="button"
          className={isAsking ? 'danger' : 'secondary'}
          disabled={isWaiting}
          onClick={() => (isAsking ? onCancel() : setIsAsking(true))}
        >
          {isAsking ? 'Stop it' : 'Cancel'}
        </button>
        {isAsking && (
          <button type="button" className="secondary" onClick={() => setIsAsking(false)}>
            Go on
          </button>
        )}
      </div>
    </>
  );
}

/** Why it cannot be studied now, or `undefined` if it can. */
function describeObstacle(state: ResearchState, building: string, nameResearch: (id: string) => string) {
  switch (state.kind) {
    case 'missingResearch':
      return `Needs ${state.missing.map(nameResearch).join(', ')}`;
    case 'missingBuilding':
      return `Needs a finished building: ${building}`;
    case 'lowBuilding':
      return `Needs level ${state.level}: ${building}`;
    case 'busyBuilding':
      return `Something else is being studied: ${building}`;
    case 'missingResources':
      return GAME_PROBLEMS.notEnoughResources;
    case 'missingPeople':
      return GAME_PROBLEMS.notEnoughPeople;
    default:
      return undefined;
  }
}
