import { useState } from 'react';
import { type BuildingType, cancelUpgrade, type Upgrade, upgradeBuilding } from '../../api/buildingApi.ts';
import { type CityEconomy, type FinishedBuilding, type ResourceType, stockAt } from '../../api/economyApi.ts';
import { Cost } from '../resources/Cost.tsx';
import { formatDuration } from '../shared/formatDuration.ts';
import { nameOf } from '../shared/names.ts';
import { GAME_PROBLEMS } from '../shared/problemTexts.ts';
import { useEconomyRequest } from '../shared/useEconomyRequest.ts';
import { useNow } from '../shared/useNow.ts';

export interface UpgradeStatusProps {
  building: FinishedBuilding;
  /** With the effects of the research of the player. */
  type: BuildingType;
  economy: CityEconomy;
  resources: ResourceType[];
  researchTypes: { id: string; name: string }[];
  onEconomyChange: (economy: CityEconomy) => void;
}

/** The level of a building of the player, and the way to give it the next one. Nothing if it can only have one. */
export function UpgradeStatus(props: UpgradeStatusProps) {
  const { building, type, economy, resources, researchTypes, onEconomyChange } = props;
  const { buildingId, level, upgrade } = building;
  const now = useNow(true);
  const [isAsking, setIsAsking] = useState(false);
  const { send, isWaiting, problem } = useEconomyRequest(onEconomyChange);
  if (type.upgrades.length === 0) return null;

  const next = type.upgrades[level - 1];
  const obstacle = next && findUpgradeObstacle(next, economy, researchTypes, now);
  const secondsLeft = upgrade ? Math.max(0, (upgrade.finishesAt - now) / 1000) : 0;
  const run = (request: () => Promise<CityEconomy>) => {
    setIsAsking(false);
    void send(request);
  };
  return (
    <div className="upgrade">
      <p>
        <strong>
          Level {level} of {type.upgrades.length + 1}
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
          <p>{formatDuration(next.buildSeconds)}</p>
          <Cost cost={next.cost} resources={resources} economy={economy} now={now} />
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

/** Why a building cannot be upgraded now, or `undefined` if it can. The server checks it again. */
function findUpgradeObstacle(
  { requires, cost }: Upgrade,
  economy: CityEconomy,
  researchTypes: { id: string; name: string }[],
  now: number,
): string | undefined {
  const missing = requires.filter((id) => !economy.researched.includes(id));
  if (missing.length > 0) return `Needs ${missing.map((id) => nameOf(researchTypes, id)).join(', ')}`;
  const isMissing = ([resource, price]: [string, number]) => stockAt(economy, resource, now) < price;
  return Object.entries(cost).some(isMissing) ? GAME_PROBLEMS.notEnoughResources : undefined;
}
