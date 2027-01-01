import { useState } from 'react';
import { type BuildingLevel, type BuildingType, cancelUpgrade, upgradeBuilding } from '../../api/buildingApi.ts';
import type { CitiesSummary } from '../../api/cityApi.ts';
import { type CityEconomy, type FinishedBuilding, stockAt } from '../../api/economyApi.ts';
import { describeModifier } from '../modifiers/describeModifier.ts';
import { Cost } from '../resources/Cost.tsx';
import { formatDuration } from '../shared/formatDuration.ts';
import { nameOf } from '../shared/names.ts';
import { GAME_PROBLEMS } from '../shared/problemTexts.ts';
import { useEconomyRequest } from '../shared/useEconomyRequest.ts';
import { useNow } from '../shared/useNow.ts';

export interface UpgradeStatusProps {
  building: FinishedBuilding;
  type: BuildingType;
  economy: CityEconomy;
  world: CitiesSummary;
  onEconomyChange: (economy: CityEconomy) => void;
}

/** The level of a building of the player, and the way to give it the next one. Nothing if it can only have one. */
export function UpgradeStatus(props: UpgradeStatusProps) {
  const { building, type, economy, world, onEconomyChange } = props;
  const { buildingId, level, upgrade, nextLevel: next } = building;
  const now = useNow(true);
  const [isAsking, setIsAsking] = useState(false);
  const { send, isWaiting, problem } = useEconomyRequest(onEconomyChange);
  if (type.levels.length === 1) return null;

  const obstacle = next && findUpgradeObstacle(next, economy, world.researchTypes, now);
  const secondsLeft = upgrade ? Math.max(0, (upgrade.finishesAt - now) / 1000) : 0;
  const run = (request: () => Promise<CityEconomy>) => {
    setIsAsking(false);
    void send(request);
  };
  return (
    <div className="upgrade">
      <p>
        <strong>
          Level {level} of {type.levels.length}
        </strong>
      </p>
      {upgrade && (
        <>
          <p>
            Level {level + 1} in {formatDuration(secondsLeft)}
          </p>
          <progress aria-label="Upgrade" max={upgrade.totalSeconds} value={upgrade.totalSeconds - secondsLeft} />
        </>
      )}
      {!upgrade && next && isAsking && (
        <>
          <p>Level {level + 1}:</p>
          <ul className="gains">
            {describeGains(next, world).map((gain) => (
              <li key={gain}>{gain}</li>
            ))}
          </ul>
          <p>{formatDuration(next.buildSeconds)}</p>
          <Cost cost={next.cost} resources={world.resources} economy={economy} now={now} />
          {obstacle && <p className="is-missing">{obstacle}</p>}
        </>
      )}
      {upgrade && isAsking && <p role="alert">What you paid will be lost.</p>}
      {problem && <p role="alert">{problem}</p>}
      {(upgrade || next) && (
        <div className="actions">
          {!isAsking && (
            <button type="button" disabled={isWaiting} onClick={() => setIsAsking(true)}>
              {upgrade ? 'Cancel upgrade' : 'Upgrade'}
            </button>
          )}
          {isAsking && upgrade && (
            <button type="button" className="danger" disabled={isWaiting} onClick={() => run(() => cancelUpgrade(buildingId))}>
              Stop it
            </button>
          )}
          {isAsking && !upgrade && (
            <button
              type="button"
              className="confirm"
              disabled={isWaiting || obstacle !== undefined}
              onClick={() => run(() => upgradeBuilding(buildingId))}
            >
              To level {level + 1}
            </button>
          )}
          {isAsking && (
            <button type="button" onClick={() => setIsAsking(false)}>
              Back
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** What a level improves and allows. */
function describeGains({ modifiers, unlocks }: BuildingLevel, world: CitiesSummary): string[] {
  const allowed = [
    ...unlocks.items.map((id) => nameOf(world.itemTypes, id)),
    ...unlocks.research.map((id) => nameOf(world.researchTypes, id)),
    ...unlocks.training.map((id) => nameOf(world.trainingTypes, id)),
  ];
  return [...modifiers.map((modifier) => describeModifier(modifier, world)), ...allowed.map((name) => `Allows: ${name}`)];
}

/** Why a building cannot be upgraded now, or `undefined` if it can. The server checks it again. */
function findUpgradeObstacle(
  { requires, cost }: BuildingLevel,
  economy: CityEconomy,
  researchTypes: { id: string; name: string }[],
  now: number,
): string | undefined {
  const missing = requires.filter((id) => !economy.researched.includes(id));
  if (missing.length > 0) return `Needs ${missing.map((id) => nameOf(researchTypes, id)).join(', ')}`;
  const isMissing = ([resource, price]: [string, number]) => stockAt(economy, resource, now) < price;
  return Object.entries(cost).some(isMissing) ? GAME_PROBLEMS.notEnoughResources : undefined;
}
