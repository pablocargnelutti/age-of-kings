import type { BuildingType, CityProblem } from '../api/cityApi.ts';
import type { Placement } from '../map/BuildingPlacer.ts';
import { BUILDING_PROBLEMS } from './buildingTexts.ts';
import { nameOf } from './names.ts';

export interface PlacementBarProps {
  placement: Placement;
  buildingTypes: BuildingType[];
  /** Why it cannot be built there, if so. */
  problem: CityProblem | 'noAnswer' | undefined;
  onTurn: () => void;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Takes the place of the HUD while the player looks for a place for a building. */
export function PlacementBar({ placement, buildingTypes, problem, onTurn, onConfirm, onCancel }: PlacementBarProps) {
  return (
    <section className="placement-bar" aria-label="New building">
      <div>
        <h2>{nameOf(buildingTypes, placement.type)}</h2>
        <p role="status" className={problem ? 'is-problem' : undefined}>
          {problem ? (
            BUILDING_PROBLEMS[problem]
          ) : (
            <>
              {placement.workerLimit !== undefined && `Workers: up to ${placement.workerLimit}. `}
              <span className="for-mouse">Click to build it here</span>
              <span className="for-touch">Tap a place, and then ✓</span>
            </>
          )}
        </p>
      </div>
      <button type="button" title="Turn the building (R)" aria-label="Turn the building" onClick={onTurn}>
        ⟳
      </button>
      <button type="button" title="Cancel (Esc)" aria-label="Cancel" onClick={onCancel}>
        ×
      </button>
      {/* With a mouse, the click on the map is enough. */}
      <button
        type="button"
        className="confirm for-touch"
        aria-label="Build here"
        disabled={placement.problem !== undefined}
        onClick={onConfirm}
      >
        ✓
      </button>
    </section>
  );
}
