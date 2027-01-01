import { type BuildingLevel, type BuildingType, cancelUpgrade, upgradeBuilding } from '../../api/buildingApi.ts';
import type { CitiesSummary } from '../../api/cityApi.ts';
import { type CityEconomy, type FinishedBuilding, stockAt } from '../../api/economyApi.ts';
import { describeModifier } from '../modifiers/describeModifier.ts';
import { Cost } from '../resources/Cost.tsx';
import { ConfirmButton } from '../shared/ConfirmButton.tsx';
import { formatDuration } from '../shared/formatDuration.ts';
import { Icon } from '../shared/Icon.tsx';
import { nameOf } from '../shared/names.ts';
import { Problem } from '../shared/Problem.tsx';
import { GAME_PROBLEMS } from '../shared/problemTexts.ts';
import { ProgressBar } from '../shared/ProgressBar.tsx';
import { useEconomyRequest } from '../shared/useEconomyRequest.ts';
import { useNow } from '../shared/useNow.ts';

export interface UpgradeCardProps {
  building: FinishedBuilding;
  type: BuildingType;
  economy: CityEconomy;
  world: CitiesSummary;
  onEconomyChange: (economy: CityEconomy) => void;
}

/** What the next level of a building of the player gives and costs. Nothing if it can only have one. */
export function UpgradeCard({ building, type, economy, world, onEconomyChange }: UpgradeCardProps) {
  const { buildingId, level, upgrade, nextLevel: next } = building;
  const now = useNow(true);
  const { send, isWaiting, problem } = useEconomyRequest(onEconomyChange);
  if (type.levels.length === 1) return null;

  const obstacle = next && findUpgradeObstacle(next, economy, world.researchTypes, now);
  const secondsLeft = upgrade ? Math.max(0, (upgrade.finishesAt - now) / 1000) : 0;
  return (
    <section className="card">
      <h3>{upgrade || next ? `Upgrade to level ${level + 1}` : 'Highest level'}</h3>
      {!upgrade && !next && <p>This building cannot be improved any more.</p>}
      {next && (
        <ul className="gains">
          {next.modifiers.map((modifier, index) => (
            <li key={index}>
              <Icon name="up" />
              {describeModifier(modifier, world)}
            </li>
          ))}
          {nameUnlocked(next, world).map((name) => (
            <li key={name}>
              <Icon name="check" />
              Allows: {name}
            </li>
          ))}
        </ul>
      )}
      {upgrade && (
        <>
          <p>{formatDuration(secondsLeft)} left</p>
          <ProgressBar label="Upgrade" max={upgrade.totalSeconds} value={upgrade.totalSeconds - secondsLeft} />
          <ConfirmButton
            label="Cancel upgrade"
            warning="What you paid will be lost."
            confirm="Stop it"
            keep="Go on"
            disabled={isWaiting}
            onConfirm={() => void send(() => cancelUpgrade(buildingId))}
          />
        </>
      )}
      {!upgrade && next && (
        <>
          {obstacle && <p className="is-missing">{obstacle}</p>}
          <div className="pay">
            <Cost cost={next.cost} seconds={next.buildSeconds} resources={world.resources} economy={economy} now={now} />
            <button
              type="button"
              className="button is-main"
              disabled={isWaiting || obstacle !== undefined}
              onClick={() => void send(() => upgradeBuilding(buildingId))}
            >
              Upgrade
            </button>
          </div>
        </>
      )}
      <Problem text={problem} />
    </section>
  );
}

/** What a level allows to make, study and teach. */
function nameUnlocked({ unlocks }: BuildingLevel, world: CitiesSummary): string[] {
  return [
    ...unlocks.items.map((id) => nameOf(world.itemTypes, id)),
    ...unlocks.research.map((id) => nameOf(world.researchTypes, id)),
    ...unlocks.training.map((id) => nameOf(world.trainingTypes, id)),
  ];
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
