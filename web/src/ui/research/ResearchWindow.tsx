import { useState } from 'react';
import type { CityEconomy } from '../../api/economyApi.ts';
import { cancelResearch, type ResearchType, startResearch } from '../../api/researchApi.ts';
import type { GameWindowContentProps, HudGame } from '../hud/hudTypes.ts';
import { describeModifier } from '../modifiers/describeModifier.ts';
import { Cost } from '../resources/Cost.tsx';
import { ConfirmButton } from '../shared/ConfirmButton.tsx';
import { formatDuration } from '../shared/formatDuration.ts';
import { GameWindow } from '../shared/GameWindow.tsx';
import { Icon } from '../shared/Icon.tsx';
import { nameBuilding, nameOf } from '../shared/names.ts';
import { Problem } from '../shared/Problem.tsx';
import { GAME_PROBLEMS } from '../shared/problemTexts.ts';
import { ProgressBar } from '../shared/ProgressBar.tsx';
import { useEconomyRequest } from '../shared/useEconomyRequest.ts';
import { useNow } from '../shared/useNow.ts';
import { ResearchIcon } from './ResearchIcon.tsx';
import { findResearchState, type ResearchState } from './researchState.ts';
import { ResearchTreeView } from './ResearchTreeView.tsx';

export interface ResearchWindowProps extends GameWindowContentProps {
  /** Only shows what is studied in this building. Without it, shows everything. */
  buildingId?: string;
}

/** What the player has studied, and what they can study next. */
export function ResearchWindow({ game, buildingId, onClose }: ResearchWindowProps) {
  const { world, economy, updateEconomy } = game;
  const now = useNow(true);
  const { send, isWaiting, problem } = useEconomyRequest(updateEconomy);
  const [chosenId, setChosenId] = useState<string>();

  const place = economy?.studyPlaces.find((other) => other.buildingId === buildingId);
  // With what they cost and take for this player.
  const types = (place ?? economy ?? world).researchTypes;
  const states = new Map(economy && types.map((type) => [type.id, findResearchState(type, economy, now, place?.buildingId)]));
  const findFirst = (kind: ResearchState['kind']) => types.find(({ id }) => states.get(id)?.kind === kind);
  const chosen = types.find(({ id }) => id === chosenId) ?? findFirst('current') ?? findFirst('ready') ?? types[0];

  return (
    <GameWindow
      title={economy && place ? `Research: ${nameBuilding(economy.buildings, world.buildingTypes, place.buildingId)}` : 'Research'}
      subtitle="One at a time in each building"
      picture={<Icon name="research" />}
      isWide
      onClose={onClose}
    >
      {!economy && <p>Loading…</p>}
      {economy && chosen && (
        <>
          <ResearchTreeView types={types} states={states} now={now} chosenId={chosen.id} onChoose={setChosenId} />
          <ResearchCard
            key={chosen.id}
            type={chosen}
            state={states.get(chosen.id)!}
            game={game}
            economy={economy}
            now={now}
            isWaiting={isWaiting}
            problem={problem}
            onStart={(at) => void send(() => startResearch(at, chosen.id))}
            onCancel={(at) => void send(() => cancelResearch(at))}
          />
        </>
      )}
    </GameWindow>
  );
}

interface ResearchCardProps {
  type: ResearchType;
  state: ResearchState;
  game: HudGame;
  economy: CityEconomy;
  now: number;
  isWaiting: boolean;
  problem: string | undefined;
  onStart: (buildingId: string) => void;
  onCancel: (buildingId: string) => void;
}

/** Everything about the chosen research, and the way to start it. */
function ResearchCard(props: ResearchCardProps) {
  const { type: general, state, game, economy, now, isWaiting, problem, onStart, onCancel } = props;
  // Its building can make it cheaper or faster.
  const local = 'place' in state ? state.place.researchTypes.find(({ id }) => id === general.id) : undefined;
  const type = local ?? general;
  const { buildingTypes, resources, researchTypes } = game.world;
  const allowed = buildingTypes.filter(({ buildable, levels }) => buildable && levels[0]!.requires.includes(type.id));
  const building = nameOf(buildingTypes, type.studiedAt);
  const reason = describeObstacle(state, building, (id) => nameOf(researchTypes, id));
  return (
    <section className="card research-card" aria-live="polite">
      <ResearchIcon icon={type.icon} />
      <div>
        <h3>{type.name}</h3>
        {type.description && <p>{type.description}</p>}
        {type.modifiers.map((modifier, index) => (
          <p key={index} className="gain">
            {describeModifier(modifier, game.world)}
          </p>
        ))}
        {allowed.length > 0 && <p className="gain">Allows: {allowed.map(({ name }) => name).join(', ')}</p>}
      </div>
      <div className="research-action">
        {state.kind === 'done' && (
          <p className="done">
            <Icon name="check" />
            Researched
          </p>
        )}
        {state.kind === 'current' && (
          <>
            <p>{formatDuration((state.finishesAt - now) / 1000)} left</p>
            <ProgressBar
              label={type.name}
              max={state.totalSeconds}
              value={state.totalSeconds - (state.finishesAt - now) / 1000}
            />
            <ConfirmButton
              label="Cancel"
              warning="What you paid will be lost."
              confirm="Stop it"
              keep="Go on"
              disabled={isWaiting}
              onConfirm={() => onCancel(state.place.buildingId)}
            />
          </>
        )}
        {state.kind !== 'done' && state.kind !== 'current' && (
          <>
            <p>
              {building}
              {type.researchers > 0 && `, with ${type.researchers} ${type.researchers === 1 ? 'person' : 'people'}`}
            </p>
            {reason && <p className="is-missing">{reason}</p>}
            <div className="pay">
              <Cost cost={type.cost} seconds={type.researchSeconds} resources={resources} economy={economy} now={now} />
              <button
                type="button"
                className="button is-main"
                disabled={state.kind !== 'ready' || isWaiting}
                aria-label={`Research ${type.name}`}
                onClick={() => state.kind === 'ready' && onStart(state.place.buildingId)}
              >
                Research
              </button>
            </div>
          </>
        )}
        <Problem text={problem} />
      </div>
    </section>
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
