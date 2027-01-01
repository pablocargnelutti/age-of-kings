import { useState } from 'react';
import type { Building } from '../../api/buildingApi.ts';
import type { CitiesSummary } from '../../api/cityApi.ts';
import type { CityEconomy } from '../../api/economyApi.ts';
import { formatDuration } from '../shared/formatDuration.ts';
import { Icon, type IconName } from '../shared/Icon.tsx';
import { ProgressBar } from '../shared/ProgressBar.tsx';
import { useNow } from '../shared/useNow.ts';
import { type Activity, findActivities } from './findActivities.ts';

const ICONS: Record<Activity['kind'], IconName> = {
  building: 'build',
  research: 'research',
  craft: 'hammer',
  training: 'teach',
};

export interface ProgressPanelProps {
  economy: CityEconomy;
  /** The ones of the player. */
  buildings: Building[];
  world: CitiesSummary;
  onOpenBuilding: (buildingId: string) => void;
}

/** Everything that is being built, studied, made or learnt. Each one opens the building where it happens. */
export function ProgressPanel({ economy, buildings, world, onOpenBuilding }: ProgressPanelProps) {
  const now = useNow(true);
  // On a phone it would cover the city.
  const [isOpen, setIsOpen] = useState(() => window.matchMedia('(width >= 960px)').matches);
  const activities = findActivities(economy, buildings, world, now);
  if (activities.length === 0) return null;
  return (
    <details className="progress-panel panel" open={isOpen} onToggle={(event) => setIsOpen(event.currentTarget.open)}>
      <summary>
        In progress <span>{activities.length}</span>
      </summary>
      <ul>
        {activities.map(({ key, kind, text, buildingId, finishesAt, totalSeconds }) => {
          const secondsLeft = (finishesAt - now) / 1000;
          return (
            <li key={key}>
              <button type="button" onClick={() => onOpenBuilding(buildingId)}>
                <Icon name={ICONS[kind]} />
                <span>
                  <strong>{text}</strong>
                  <small>{formatDuration(secondsLeft)}</small>
                  <ProgressBar label={text} max={totalSeconds} value={totalSeconds - secondsLeft} />
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </details>
  );
}
