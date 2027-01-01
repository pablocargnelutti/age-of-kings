import type { BuildingType } from '../../api/buildingApi.ts';
import type { GameProblem } from '../../api/gameProblems.ts';
import type { Placement } from '../../map/buildings/BuildingPlacer.ts';
import { Icon } from '../shared/Icon.tsx';
import { nameOf } from '../shared/names.ts';
import { GAME_PROBLEMS } from '../shared/problemTexts.ts';

export interface PlacementBarProps {
  placement: Placement;
  buildingTypes: BuildingType[];
  /** Why it cannot be built there, if so. */
  problem: GameProblem | 'noAnswer' | undefined;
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
            GAME_PROBLEMS[problem]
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
        <Icon name="turnRight" />
      </button>
      <button type="button" title="Cancel (Esc)" aria-label="Cancel" onClick={onCancel}>
        <Icon name="close" />
      </button>
      {/* With a mouse, the click on the map is enough. */}
      <button
        type="button"
        className="place for-touch"
        aria-label="Build here"
        disabled={placement.problem !== undefined}
        onClick={onConfirm}
      >
        <Icon name="check" />
      </button>
    </section>
  );
}
