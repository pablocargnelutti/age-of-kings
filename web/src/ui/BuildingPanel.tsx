import { useEffect, useState } from 'react';
import type { BuildingType } from '../api/cityApi.ts';
import type { PlacedBuilding } from '../map/CityModels.ts';
import { buildingName } from './buildingTexts.ts';
import { formatDuration } from './formatDuration.ts';

export interface BuildingPanelProps extends PlacedBuilding {
  buildingTypes: BuildingType[];
  onClose: () => void;
}

/** What the player can see about the selected building. */
export function BuildingPanel({ building, city, buildingTypes, onClose }: BuildingPanelProps) {
  const secondsLeft = useSecondsUntil(building.finishesAt);
  const type = buildingTypes.find(({ id }) => id === building.type);
  return (
    <section className="selection-panel" aria-label="Selected building">
      <button type="button" aria-label="Close" onClick={onClose}>
        ×
      </button>
      <h2>{buildingName(building.type)}</h2>
      {type && secondsLeft > 0 && (
        <>
          <p>Under construction: {formatDuration(secondsLeft)} left</p>
          <progress aria-label="Construction" max={type.buildSeconds} value={type.buildSeconds - secondsLeft} />
        </>
      )}
      <p>City of {city.playerName}</p>
      <p>
        Tile {building.x}, {building.y}
      </p>
    </section>
  );
}

/** Counts down once per second, and stops at 0. */
function useSecondsUntil(time: number): number {
  const [now, setNow] = useState(Date.now);
  const isOver = now >= time;
  useEffect(() => {
    if (isOver) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [isOver]);
  return Math.max(0, (time - now) / 1000);
}
