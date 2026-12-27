import type { PlacedBuilding } from '../map/CityModels.ts';

const BUILDING_NAMES: Record<string, string> = {
  townCenter: 'Town center',
};

/** What the player can see about the selected building. */
export function BuildingPanel({ building, city, onClose }: PlacedBuilding & { onClose: () => void }) {
  return (
    <section className="selection-panel" aria-label="Selected building">
      <button type="button" aria-label="Close" onClick={onClose}>
        ×
      </button>
      <h2>{BUILDING_NAMES[building.type] ?? building.type}</h2>
      <p>City of {city.playerName}</p>
      <p>
        Tile {city.x}, {city.y}
      </p>
    </section>
  );
}
